//! Agents in containers: whether new sessions get one, where they may go
//! from there, and how each CLI reaches its model.
//!
//! It is off in a new installation and lets out to nothing but the model.

use crate::agent::LaunchRequest;
use crate::mcp::NoVault;
use crate::recorder::Recorder;
use crate::session::{lock, new_id};
use phoenix_adapter_claude::BrokerLink;
use phoenix_box::{
    BoxConfig, Cli, Docker, DockerState, Helper, ModelApi, ModelKey, Rules, RunningBox, SignIn,
    host_name,
};
use phoenix_protocol::{
    AgentKind, AgentState, CodexWriteScope, ContainedAgent, ContainerEngine, ContainerImage,
    ContainerProblem, ContainerRefusal, ContainerReply, ContainerRequest, ContainerSignIn,
    ContainerState, Event, EventKind, MOST_CONTAINER_HOSTS, SecretText,
};
use phoenix_store::{SecretVault, StoreError, VALUE_LIMIT};
use serde::{Deserialize, Serialize};
use std::env;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::Duration;

/// The store's name for the switch, the names and the entries of the keys.
pub(crate) const CONTAINERS: &str = "containers";
/// The agents whose CLI works in a container. Gemini's permission gate is a
/// set of files of this computer, and a plugin's program is its maker's.
pub(crate) const CONTAINED_AGENTS: [AgentKind; 2] = [AgentKind::Claude, AgentKind::Codex];
/// How long a container waits for the user to sign in.
const TIME_TO_SIGN_IN: Duration = Duration::from_secs(15 * 60);

/// Why a request of the window changed nothing.
#[derive(Debug, thiserror::Error)]
pub enum ContainerFault {
    #[error("refused: {0:?}")]
    Refused(ContainerRefusal),
    #[error(transparent)]
    Store(#[from] StoreError),
}

impl From<ContainerRefusal> for ContainerFault {
    fn from(refusal: ContainerRefusal) -> Self {
        Self::Refused(refusal)
    }
}

/// What a session in a container is started with.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Contained {
    pub image: String,
    pub sign_in: SignIn,
    /// Set where the key stays outside.
    pub key: Option<SecretText>,
    pub allowed: Vec<String>,
    /// The port of this computer where a test answers for the provider.
    model_port: Option<u16>,
}

impl Contained {
    pub fn rules(&self, agent: AgentKind) -> Rules {
        let key = self.key.clone().zip(model_api(agent));
        Rules {
            allowed: self.allowed.clone(),
            provider: match self.sign_in {
                SignIn::Key => Vec::new(),
                SignIn::Own => provider(agent).iter().map(|&it| it.to_owned()).collect(),
            },
            model: key.map(|(SecretText(key), api)| {
                let key = ModelKey::new(api, key);
                match self.model_port {
                    Some(port) => key.on_this_computer(port),
                    None => key,
                }
            }),
            ..Rules::default()
        }
    }

    /// The container for the session of `request`, whose agent reaches the
    /// core through `broker`; an error where Docker cannot open it.
    pub(crate) async fn place(
        &self,
        request: &LaunchRequest,
        broker: &BrokerLink,
    ) -> Result<(Docker, BoxConfig), AgentState> {
        let stopped = |problem| AgentState::ContainerNotReady { problem };
        let docker = ready_docker()
            .await
            .map_err(|_| stopped(ContainerProblem::NoEngine))?;
        if !docker.has_image(&self.image).await {
            return Err(stopped(ContainerProblem::ImageMissing));
        }
        let (cli, _) = cli_of(request.agent).ok_or(stopped(ContainerProblem::NotThisAgent))?;
        let may_not_write = request.agent == AgentKind::Codex
            && request.codex.write_scope == CodexWriteScope::ReadOnly;
        let config = BoxConfig {
            cli,
            image: self.image.clone(),
            folder: request.cwd.clone(),
            is_read_only: may_not_write,
            sign_in: self.sign_in,
            instructions: None,
            rules: Rules {
                helper: Helper {
                    program: broker.program.clone(),
                    environment: broker.environment.clone(),
                },
                ..self.rules(request.agent)
            },
        };
        Ok((docker, config))
    }
}

/// The state of an agent whose container did not start.
pub(crate) fn not_started() -> AgentState {
    AgentState::ContainerNotReady {
        problem: ContainerProblem::NotStarted,
    }
}

fn model_api(agent: AgentKind) -> Option<ModelApi> {
    match agent {
        AgentKind::Claude => Some(ModelApi::Anthropic),
        AgentKind::Codex => Some(ModelApi::OpenAi),
        _ => None,
    }
}

/// Where a CLI that is signed in by itself goes: to its models and to where
/// its sign-in is renewed.
fn provider(agent: AgentKind) -> &'static [&'static str] {
    match agent {
        AgentKind::Claude => &[
            "api.anthropic.com",
            "claude.ai",
            "claude.com",
            "console.anthropic.com",
            "platform.claude.com",
        ],
        AgentKind::Codex => &["api.openai.com", "auth.openai.com", "chatgpt.com"],
        _ => &[],
    }
}

/// The CLI in the version Phoenix was tried with.
pub(crate) fn cli_of(agent: AgentKind) -> Option<(Cli, String)> {
    match agent {
        AgentKind::Claude => Some((
            Cli::CLAUDE,
            phoenix_adapter_claude::NEWEST_KNOWN.to_string(),
        )),
        AgentKind::Codex => Some((Cli::CODEX, phoenix_adapter_codex::NEWEST_KNOWN.to_string())),
        _ => None,
    }
}

/// Whether the session began in a container; it goes on where it began,
/// because what was said is kept there.
pub(crate) fn is_contained(record: &[Event]) -> bool {
    let is_so = |event: &Event| matches!(event.kind, EventKind::InContainer);
    record.iter().any(is_so)
}

/// The instructions with a word about where the agent is: it would take what
/// is closed for something that broke.
pub(crate) fn with_told(
    instructions: Option<String>,
    contained: Option<&Contained>,
) -> Option<String> {
    let Some(contained) = contained else {
        return instructions;
    };
    let reach = if contained.allowed.is_empty() {
        "Nothing on the internet can be reached, package registries included.".to_owned()
    } else {
        let names = contained.allowed.join(", ");
        format!("On the internet only these can be reached: {names}.")
    };
    let told = format!(
        "You run in a Linux container on the user's computer. Of their files you see the project \
         folder alone; .git/config, .git/hooks, .claude, .codex and .gemini in it are read-only, \
         and in a worktree git does not find its repository. {reach} The user can change that in \
         Phoenix's settings; do not try to get around it."
    );
    Some(match instructions {
        Some(before) => format!("{before}\n\n{told}"),
        None => told,
    })
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
struct Kept {
    on: bool,
    hosts: Vec<String>,
    agents: Vec<KeptAgent>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
struct KeptAgent {
    agent: AgentKind,
    sign_in: ContainerSignIn,
    /// The credential store's entry of the key.
    entry: Option<String>,
}

impl Kept {
    fn of(&self, agent: AgentKind) -> KeptAgent {
        let known = self.agents.iter().find(|kept| kept.agent == agent);
        known.cloned().unwrap_or(KeptAgent {
            agent,
            sign_in: ContainerSignIn::default(),
            entry: None,
        })
    }

    fn put(&mut self, now: KeptAgent) {
        self.agents.retain(|kept| kept.agent != now.agent);
        self.agents.push(now);
    }
}

/// One image that is being made, or was not.
#[derive(Debug, Clone)]
struct Building {
    agent: AgentKind,
    is_over: bool,
    line: String,
}

pub struct Containers {
    recorder: Arc<Recorder>,
    vault: Arc<dyn SecretVault>,
    kept: Mutex<Kept>,
    building: Arc<Mutex<Vec<Building>>>,
    model_port: Option<u16>,
}

impl Containers {
    /// Has requests with a key go to `port` of this computer. For tests,
    /// which have no provider.
    pub(crate) fn ask_models_at(&mut self, port: u16) {
        self.model_port = Some(port);
    }

    pub(crate) fn new(recorder: Arc<Recorder>) -> Self {
        let saved = recorder.setting(CONTAINERS).ok().flatten();
        let kept = saved
            .and_then(|saved| serde_json::from_str(&saved).ok())
            .unwrap_or_default();
        Self {
            recorder,
            vault: Arc::new(NoVault),
            kept: Mutex::new(kept),
            building: Arc::default(),
            model_port: None,
        }
    }

    pub(crate) fn set_vault(&mut self, vault: Arc<dyn SecretVault>) {
        self.vault = vault;
    }

    pub fn is_on(&self) -> bool {
        lock(&self.kept).on
    }

    /// Answers the window.
    pub async fn answer(&self, request: ContainerRequest) -> Result<ContainerReply, StoreError> {
        let done = match request {
            ContainerRequest::Look => Ok(()),
            ContainerRequest::Switch { on } => self.switch(on),
            ContainerRequest::AllowHost { host } => self.allow(&host),
            ContainerRequest::ForgetHost { host } => self.forget(&host),
            ContainerRequest::ChooseSignIn { agent, sign_in } => {
                self.choose_sign_in(agent, sign_in)
            }
            ContainerRequest::SaveKey { agent, key } => self.save_key(agent, &key),
            ContainerRequest::RemoveKey { agent } => self.remove_key(agent),
            ContainerRequest::Build { agent } => self.build(agent).await,
            ContainerRequest::Clear => self.clear().await,
            ContainerRequest::SignIn { agent } => {
                // An empty one: the container is only there to type in.
                let folder = env::temp_dir().join("phoenix-sign-in");
                match self.sign_in(agent, &folder).await {
                    Ok(container) => return Ok(ContainerReply::SignInReady { container }),
                    Err(fault) => Err(fault),
                }
            }
        };
        match done {
            Ok(()) => Ok(ContainerReply::State {
                state: self.state().await,
            }),
            Err(ContainerFault::Refused(refusal)) => Ok(ContainerReply::Refused { refusal }),
            Err(ContainerFault::Store(error)) => Err(error),
        }
    }

    pub async fn state(&self) -> ContainerState {
        let engine = engine(Docker::state().await);
        let kept = lock(&self.kept).clone();
        let mut agents = Vec::new();
        for agent in CONTAINED_AGENTS {
            let of_agent = kept.of(agent);
            let image = self.image(agent, engine).await;
            let signed_in = if of_agent.sign_in == ContainerSignIn::Own
                && engine == ContainerEngine::Ready
                && image == ContainerImage::Ready
            {
                is_signed_in(agent).await
            } else {
                None
            };
            agents.push(ContainedAgent {
                agent,
                image,
                sign_in: of_agent.sign_in,
                has_key: of_agent.entry.is_some(),
                signed_in,
            });
        }
        ContainerState {
            on: kept.on,
            engine,
            hosts: kept.hosts,
            agents,
        }
    }

    async fn image(&self, agent: AgentKind, engine: ContainerEngine) -> ContainerImage {
        let at_work = lock(&self.building)
            .iter()
            .find(|it| it.agent == agent)
            .cloned();
        if let Some(Building { line, is_over, .. }) = at_work {
            return if is_over {
                ContainerImage::Failed { line }
            } else {
                ContainerImage::Building { line }
            };
        }
        let is_there = match (cli_of(agent), Docker::locate()) {
            (Some((cli, version)), Some(docker)) if engine == ContainerEngine::Ready => {
                docker.has_image(&cli.image(&version)).await
            }
            _ => false,
        };
        if is_there {
            ContainerImage::Ready
        } else {
            ContainerImage::Missing
        }
    }

    pub fn switch(&self, on: bool) -> Result<(), ContainerFault> {
        self.keep(|kept| {
            kept.on = on;
            Ok(())
        })
    }

    pub fn allow(&self, host: &str) -> Result<(), ContainerFault> {
        let host = host_name(host).ok_or(ContainerRefusal::BadHost)?;
        self.keep(|kept| {
            if kept.hosts.contains(&host) {
                return Ok(());
            }
            if kept.hosts.len() >= MOST_CONTAINER_HOSTS {
                return Err(ContainerRefusal::TooManyHosts);
            }
            kept.hosts.push(host);
            Ok(())
        })
    }

    pub fn forget(&self, host: &str) -> Result<(), ContainerFault> {
        self.keep(|kept| {
            kept.hosts.retain(|known| known != host);
            Ok(())
        })
    }

    pub fn choose_sign_in(
        &self,
        agent: AgentKind,
        sign_in: ContainerSignIn,
    ) -> Result<(), ContainerFault> {
        cli_of(agent).ok_or(ContainerRefusal::NotThisAgent)?;
        self.keep(|kept| {
            let of_agent = kept.of(agent);
            kept.put(KeptAgent {
                sign_in,
                ..of_agent
            });
            Ok(())
        })
    }

    /// Keeps the key in the system's credential store; one there was goes.
    pub fn save_key(&self, agent: AgentKind, key: &SecretText) -> Result<(), ContainerFault> {
        cli_of(agent).ok_or(ContainerRefusal::NotThisAgent)?;
        let key = key.0.trim();
        // It goes into a header, where nothing else may stand.
        let is_key = !key.is_empty()
            && key.len() <= VALUE_LIMIT
            && key.bytes().all(|byte| byte.is_ascii_graphic());
        if !is_key {
            return Err(ContainerRefusal::BadKey.into());
        }
        let entry = format!("container-key-{}", new_id());
        self.vault
            .save(&entry, &SecretText(key.to_owned()))
            .map_err(|_| ContainerRefusal::VaultFailed)?;
        let kept = self.change_entry(agent, Some(entry.clone()));
        if kept.is_err() {
            let _ = self.vault.remove(&entry);
        }
        kept
    }

    pub fn remove_key(&self, agent: AgentKind) -> Result<(), ContainerFault> {
        self.change_entry(agent, None)
    }

    fn change_entry(&self, agent: AgentKind, entry: Option<String>) -> Result<(), ContainerFault> {
        let mut before = None;
        self.keep(|kept| {
            let of_agent = kept.of(agent);
            before.clone_from(&of_agent.entry);
            kept.put(KeptAgent { entry, ..of_agent });
            Ok(())
        })?;
        if let Some(entry) = before {
            // What the store would not give up is of no use to anyone.
            let _ = self.vault.remove(&entry);
        }
        Ok(())
    }

    /// Has the agent's image made, and returns at once.
    pub async fn build(&self, agent: AgentKind) -> Result<(), ContainerFault> {
        let (cli, version) = cli_of(agent).ok_or(ContainerRefusal::NotThisAgent)?;
        let docker = ready_docker().await?;
        {
            let mut building = lock(&self.building);
            if building.iter().any(|it| it.agent == agent && !it.is_over) {
                return Ok(());
            }
            building.retain(|it| it.agent != agent);
            building.push(Building {
                agent,
                is_over: false,
                line: String::new(),
            });
        }
        let building = Arc::clone(&self.building);
        tokio::spawn(async move {
            let (image, recipe) = (cli.image(&version), cli.recipe(&version));
            let note = |line: &str| {
                let line = line.trim();
                let mut building = lock(&building);
                let this = building.iter_mut().find(|it| it.agent == agent);
                if let Some(this) = this.filter(|_| !line.is_empty()) {
                    line.clone_into(&mut this.line);
                }
            };
            let is_made = docker.build(&image, &recipe, note).await.unwrap_or(false);
            let mut building = lock(&building);
            if is_made {
                building.retain(|it| it.agent != agent);
            } else if let Some(this) = building.iter_mut().find(|it| it.agent == agent) {
                this.is_over = true;
            }
        });
        Ok(())
    }

    /// Opens a container for the CLI's own sign-in, which stays for as long
    /// as somebody may be typing there; its name.
    pub async fn sign_in(&self, agent: AgentKind, folder: &Path) -> Result<String, ContainerFault> {
        let docker = ready_docker().await?;
        let config = self.empty_box(agent, folder)?;
        if !docker.has_image(&config.image).await {
            return Err(ContainerRefusal::ImageMissing.into());
        }
        let open = RunningBox::start(docker, config)
            .await
            .map_err(|_| ContainerRefusal::EngineFailed)?;
        let name = open.name().to_owned();
        tokio::spawn(async move {
            tokio::time::sleep(TIME_TO_SIGN_IN).await;
            drop(open);
        });
        Ok(name)
    }

    /// One in which no agent runs: it sees an empty folder and may reach the
    /// provider alone.
    fn empty_box(&self, agent: AgentKind, folder: &Path) -> Result<BoxConfig, ContainerFault> {
        let (cli, version) = cli_of(agent).ok_or(ContainerRefusal::NotThisAgent)?;
        std::fs::create_dir_all(folder).map_err(|_| ContainerRefusal::EngineFailed)?;
        let contained = Contained {
            image: cli.image(&version),
            sign_in: SignIn::Own,
            key: None,
            allowed: Vec::new(),
            model_port: None,
        };
        Ok(BoxConfig {
            cli,
            image: contained.image.clone(),
            folder: PathBuf::from(folder),
            is_read_only: true,
            sign_in: SignIn::Own,
            instructions: None,
            rules: contained.rules(agent),
        })
    }

    pub async fn clear(&self) -> Result<(), ContainerFault> {
        let docker = ready_docker().await?;
        lock(&self.building).retain(|it| !it.is_over);
        if docker.clear().await {
            Ok(())
        } else {
            Err(ContainerRefusal::EngineFailed.into())
        }
    }

    /// What a session of `agent` is started with, or what stands in the way.
    pub(crate) fn contain(&self, agent: AgentKind) -> Result<Contained, ContainerProblem> {
        let (cli, version) = cli_of(agent).ok_or(ContainerProblem::NotThisAgent)?;
        let kept = lock(&self.kept).clone();
        let of_agent = kept.of(agent);
        let (sign_in, key) = match of_agent.sign_in {
            ContainerSignIn::Own => (SignIn::Own, None),
            ContainerSignIn::Key => {
                let entry = of_agent.entry.ok_or(ContainerProblem::SignInMissing)?;
                let key = self.vault.load(&entry).ok().flatten();
                (
                    SignIn::Key,
                    Some(key.ok_or(ContainerProblem::SignInMissing)?),
                )
            }
        };
        Ok(Contained {
            image: cli.image(&version),
            sign_in,
            key,
            allowed: kept.hosts,
            model_port: self.model_port,
        })
    }

    fn keep(
        &self,
        change: impl FnOnce(&mut Kept) -> Result<(), ContainerRefusal>,
    ) -> Result<(), ContainerFault> {
        let mut kept = lock(&self.kept);
        let mut now = kept.clone();
        change(&mut now)?;
        let written = serde_json::to_string(&now).expect("settings serialise");
        self.recorder.set_setting(CONTAINERS, &written)?;
        *kept = now;
        Ok(())
    }
}

fn engine(state: DockerState) -> ContainerEngine {
    match state {
        DockerState::Missing => ContainerEngine::Missing,
        DockerState::NotRunning => ContainerEngine::NotRunning,
        DockerState::WindowsContainers => ContainerEngine::WindowsContainers,
        DockerState::Ready => ContainerEngine::Ready,
    }
}

async fn ready_docker() -> Result<Docker, ContainerRefusal> {
    let docker = Docker::locate().ok_or(ContainerRefusal::NoEngine)?;
    if Docker::state().await == DockerState::Ready {
        Ok(docker)
    } else {
        Err(ContainerRefusal::NoEngine)
    }
}

/// Whether the CLI in the container says that somebody is signed in; `None`
/// when it says nothing.
async fn is_signed_in(agent: AgentKind) -> Option<bool> {
    let (cli, version) = cli_of(agent)?;
    let question: &[&str] = match agent {
        AgentKind::Claude => &["claude", "auth", "status"],
        _ => &["codex", "login", "status"],
    };
    Docker::locate()?
        .succeeds_in(cli, &cli.image(&version), question)
        .await
}

#[cfg(test)]
mod tests;
