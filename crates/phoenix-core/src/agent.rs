//! What the session manager needs from an agent, whichever CLI drives it.

use crate::container::{Contained, not_started};
use crate::recorder::now_ms;
use crate::vault::VaultKey;
use phoenix_adapter_acp::{AcpProgram, AcpSession};
use phoenix_adapter_claude::{
    Answer, BrokerLink, ClaudeCli, ClaudeHistory, ClaudeSession, Instructions, NewerModels,
    PermissionMode, ServerReach, SessionConfig, SessionOutput, ToolServer,
};
use phoenix_adapter_codex::{
    ApprovalPolicy, ClientTool, CodexCli, CodexSession, Sandbox, ThreadFork, ThreadSettings,
};
use phoenix_adapter_gemini::{GeminiCli, GeminiSession};
use phoenix_local::{ChatConfig, ChatOutput, ChatSession};
use phoenix_permission::{ANSWER_TIMEOUT, UNWATCHED_ANSWER_TIMEOUT};
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, BROWSER_KEY_VARIABLE, COMPUTER_KEY_VARIABLE,
    CONTAINED_VARIABLE, CodexAccess, CodexApproval, CodexWriteScope, DocumentTool, EventKind,
    MEMORY_KEY_VARIABLE, MemoryTool, NoteAnswer, PHONE_VARIABLE, PLAN_KEY_VARIABLE,
    PROPOSE_SETTINGS_TOOL, PlanTool, QuotaWindow, ROOM_KEY_VARIABLE, RoomTool, SESSION_VARIABLE,
    SETUP_VARIABLE, SPOKEN_VARIABLE, SUGGEST_AGENT_TOOL, SUGGEST_SKILL_TOOL,
    SUGGEST_SKILLS_FROM_TOOL, SUGGEST_SKILLS_VARIABLE, SpokenChat, THREADS_VARIABLE, ThreadTool,
    UNWATCHED_VARIABLE, USE_BROWSER_TOOL, USE_COMPUTER_TOOL, USE_PHONE_TOOL, USE_SKILL_TOOL,
    VAULT_KEY_VARIABLE, VAULT_WRITE_VARIABLE, WEATHER_TOOL, propose_settings_description,
    propose_settings_schema, suggest_agent_description, suggest_agent_schema,
    suggest_skill_description, suggest_skill_schema, suggest_skills_from_description,
    suggest_skills_from_schema, use_browser_description, use_browser_schema,
    use_computer_description, use_computer_schema, use_phone_description, use_phone_schema,
    use_skill_description, use_skill_schema, weather_description, weather_schema,
};
use serde_json::Value;
use std::fmt;
use std::future::Future;
use std::path::PathBuf;
use std::time::{Duration, SystemTime};
use tokio::time::timeout;

/// How far back a model must have been used to be offered although the CLI
/// does not list it. Longer ago, it may have been retired.
const MODEL_USE_WINDOW: Duration = Duration::from_secs(14 * 24 * 60 * 60);

/// The longest a session waits to learn which models are new.
const LEARNING_TIMEOUT: Duration = Duration::from_secs(8);

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LaunchRequest {
    /// The user's answer to whether the session gets a note in the vault.
    pub note: Option<NoteAnswer>,
    /// The user speaks to it, and may hear its answers.
    pub spoken: Option<SpokenChat>,
    /// Where the user wants the conversation summed up, in tokens; the core
    /// fills it in.
    pub compact_at: Option<u32>,
    pub agent: AgentKind,
    /// The Phoenix session the agent runs for.
    pub session_id: String,
    pub cwd: PathBuf,
    /// The agent's own session id, to continue an earlier session.
    pub resume: Option<String>,
    /// Where to branch off an earlier session of the agent; stands in place
    /// of `resume`.
    pub fork: Option<AgentFork>,
    /// The model the user chose; `None` leaves the choice to the CLI.
    pub model: Option<String>,
    /// How hard it works, in the CLI's own word; `None` leaves that to the
    /// CLI too.
    pub effort: Option<String>,
    /// The user's rules, read by the agent with its system prompt.
    pub instructions: Option<String>,
    /// How far Codex may go unasked; means nothing to the other agents.
    pub codex: CodexAccess,
    /// Set where it runs in a container; the core fills it in.
    pub contained: Option<Contained>,
    /// Where a local model is and what was said to it before; the core fills
    /// it in from its own list and record, for no other agent.
    pub local: Option<ChatConfig>,
    /// The program of a plugin's agent; the core fills it in, for no other.
    pub plugin: Option<AcpProgram>,
    /// Set when the agent may read the user's vault.
    pub vault: Option<VaultKey>,
    /// The session's key to the plan's tools, for an agent that calls them
    /// through the helper.
    pub plan_key: Option<String>,
    /// Set when the agent is given the memory's tools: the session's key to
    /// them.
    pub memory_key: Option<String>,
    /// Set when the agent is given the tools for its project's room: the
    /// session's key to them.
    pub room_key: Option<String>,
    /// Set when the agent is given the tool for other programs' windows: the
    /// session's key to it.
    pub computer_key: Option<String>,
    /// The way to the tool for a browser of its own; `None` leaves it out.
    pub browser_key: Option<String>,
    /// The agent is given the tool that shows the user a skill.
    pub suggest_skills: bool,
    /// The agent is given the tools that show the user an agent, and the
    /// skills at an address.
    pub sets_up: bool,
    /// Whether the agent gets the tools for threads.
    pub starts_threads: bool,
    /// Whether a phone of the user's is there for the agent to work on.
    pub uses_phone: bool,
    /// Set for a run of a routine, which nobody watches. It gets none of the
    /// tools above.
    pub unwatched: Option<Unwatched>,
    /// The MCP servers the agent is given beside Phoenix's own; the core
    /// fills them in.
    pub tool_servers: Vec<ToolServer>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Unwatched {
    pub routine_id: String,
    /// What it may still cost, in millionths of a dollar; `None` where the
    /// user set no limit, and once the run is over and only they go on with it.
    pub spending_left_micro_usd: Option<u64>,
}

/// A place in one of the agent's own sessions, which stays as it is.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AgentFork {
    pub agent_session_id: String,
    /// The agent's name for the last turn to come along; the session as far
    /// as it has come without one.
    pub through_turn: Option<String>,
}

/// Why an agent's models cannot be listed.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ModelsError {
    NotReady(AgentState),
    /// The CLI runs but gave no list Phoenix can read.
    NoAnswer,
}

#[derive(Debug)]
pub enum AgentOutput {
    Event(EventKind),
    /// All of the reply so far; it is recorded once it is complete.
    Typing(String),
    /// The agent asks in its own stream whether a tool call may run, and
    /// waits for the answer.
    Approval(AgentApproval),
    /// The agent calls one of Phoenix's own tools in its stream.
    OwnTool(OwnToolCall),
    /// The agent's stream can no longer be trusted.
    Halted(String),
    /// Text for the journal.
    Diagnostic(String),
}

/// A tool call the agent is waiting on. Dropping it unanswered must refuse
/// the call.
pub struct AgentApproval {
    pub tool_use_id: Option<String>,
    pub tool: String,
    pub input: Value,
    reply: Box<dyn FnOnce(bool) + Send>,
}

impl AgentApproval {
    /// `reply` hands the decision to the agent.
    pub fn new(
        tool_use_id: Option<String>,
        tool: String,
        input: Value,
        reply: impl FnOnce(bool) + Send + 'static,
    ) -> Self {
        Self {
            tool_use_id,
            tool,
            input,
            reply: Box::new(reply),
        }
    }

    pub fn answer(self, allow: bool) {
        (self.reply)(allow);
    }
}

impl fmt::Debug for AgentApproval {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("AgentApproval")
            .field("tool_use_id", &self.tool_use_id)
            .field("tool", &self.tool)
            .field("input", &self.input)
            .finish_non_exhaustive()
    }
}

/// Hands an agent whether its call did what it asked, and the text for it.
/// Whether it was done, what is said to the agent, and a PNG in base64.
type ToolReply = Box<dyn FnOnce(bool, &str, Option<&str>) + Send>;

/// A call of a tool of Phoenix's own. Dropping it unanswered must tell the
/// agent that nothing was done.
pub struct OwnToolCall {
    /// The tool's bare name.
    pub tool: String,
    pub input: Value,
    reply: ToolReply,
}

impl OwnToolCall {
    pub fn new(
        tool: String,
        input: Value,
        reply: impl FnOnce(bool, &str) + Send + 'static,
    ) -> Self {
        Self::taking_pictures(tool, input, move |done, text, _| reply(done, text))
    }

    /// One whose agent can also be handed a picture, as a PNG in base64.
    pub fn taking_pictures(
        tool: String,
        input: Value,
        reply: impl FnOnce(bool, &str, Option<&str>) + Send + 'static,
    ) -> Self {
        Self {
            tool,
            input,
            reply: Box::new(reply),
        }
    }

    pub fn answer(self, done: bool, text: &str) {
        (self.reply)(done, text, None);
    }

    pub fn answer_with_picture(self, done: bool, text: &str, picture: Option<&str>) {
        (self.reply)(done, text, picture);
    }
}

impl fmt::Debug for OwnToolCall {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("OwnToolCall")
            .field("tool", &self.tool)
            .field("input", &self.input)
            .finish_non_exhaustive()
    }
}

/// One running agent process.
/// What the user would write to have a conversation summed up; Claude Code
/// takes it as it stands.
pub(crate) const COMPACT: &str = "/compact";

/// The agents that sum a conversation up when told to.
pub fn can_compact(agent: AgentKind) -> bool {
    matches!(agent, AgentKind::Claude | AgentKind::Codex)
}

/// The agents that can work by themselves with nothing to hold what they spend.
pub(crate) fn runs_unlimited(agent: AgentKind) -> bool {
    // Which local model it would be is found out in a chat only.
    // Nor would a plugin's agent have to ask before it does anything.
    agent.takes_tools()
}

/// The agents whose program says what it has spent. A limit holds only for
/// these.
pub(crate) fn tells_spending(agent: AgentKind) -> bool {
    match agent {
        AgentKind::Claude => true,
        AgentKind::Codex | AgentKind::Gemini | AgentKind::Local | AgentKind::Plugin => false,
    }
}

pub trait AgentSession: Send + 'static {
    fn send_user_message(&mut self, text: &str) -> impl Future<Output = Result<(), String>> + Send;
    /// The same with pictures, each a PNG as base64. Refused by an agent that
    /// takes none.
    fn send_with_pictures(
        &mut self,
        text: &str,
        pictures: &[String],
    ) -> impl Future<Output = Result<(), String>> + Send {
        async move {
            if pictures.is_empty() {
                return self.send_user_message(text).await;
            }
            Err("this agent takes no pictures".to_owned())
        }
    }
    /// The next output; `None` once the agent has exited. Must be safe to
    /// drop while it waits.
    fn next_output(&mut self) -> impl Future<Output = Option<AgentOutput>> + Send;
    /// Asks the agent what fills its context; what it says comes as an
    /// output. Nothing happens for one that cannot tell.
    fn measure_context(&mut self) -> impl Future<Output = Result<(), String>> + Send {
        std::future::ready(Ok(()))
    }
    /// Has the agent sum the conversation up, in a turn of its own. Only
    /// asked of an agent that `can_compact`.
    fn compact(&mut self) -> impl Future<Output = Result<(), String>> + Send {
        std::future::ready(Err("this agent cannot compact".to_owned()))
    }
    fn stop(&mut self) -> impl Future<Output = ()> + Send;
    /// What the agent had said when `stop` cut it off and `next_output` has
    /// not given; asked once, after `stop`.
    fn last_words(&mut self) -> Vec<EventKind> {
        Vec::new()
    }
    /// The agent's process; `None` when it has exited or is none.
    fn process_id(&self) -> Option<u32>;
    /// Suspends the agent and everything it started, until `resume`.
    fn suspend(&mut self) -> Result<(), String>;
    fn resume(&mut self) -> Result<(), String>;
    /// How long the agent may stay suspended in the middle of a call and
    /// still wait for Phoenix's answer to it; `None` when it always waits.
    fn suspension_limit(&self) -> Option<Duration>;
}

pub trait AgentLauncher: Send + Sync + 'static {
    type Session: AgentSession;

    /// Whether each agent this launcher starts could be started now;
    /// starts nothing.
    fn status(&self) -> impl Future<Output = Vec<AgentReport>> + Send;

    /// The models `agent`'s own CLI offers now; no turn is started.
    fn models(
        &self,
        agent: AgentKind,
    ) -> impl Future<Output = Result<Vec<AgentModel>, ModelsError>> + Send;

    /// How much of the quota of each of `agents` is used now; no turn is
    /// started and no other agent's CLI is asked. An agent that does not say
    /// is left out.
    fn usage(
        &self,
        _agents: &[AgentKind],
        _utc_offset_mins: i32,
    ) -> impl Future<Output = Vec<(AgentKind, Vec<QuotaWindow>)>> + Send {
        std::future::ready(Vec::new())
    }

    /// Starts the agent the request names, or says why it cannot be
    /// started. An agent this launcher does not start counts as missing.
    fn launch(
        &self,
        request: &LaunchRequest,
    ) -> impl Future<Output = Result<Self::Session, AgentState>> + Send;

    /// Asks a model of `agent` one thing, outside every session and without
    /// any tool. `None` when it gives no answer, or its tools cannot be left
    /// out.
    fn answer(
        &self,
        _agent: AgentKind,
        _model: &str,
        _question: &str,
    ) -> impl Future<Output = Option<Answer>> + Send {
        async { None }
    }
}

/// The longest one question may take, with the start of the CLI.
const QUESTION_TIMEOUT: Duration = Duration::from_secs(120);

/// What `session` says to a single question, and its end. It was started
/// without tools: one that asks for a tool all the same is refused by being
/// dropped, and nothing it says counts.
async fn only_answer<S: AgentSession>(mut session: S, question: &str) -> Option<Answer> {
    let answer = tokio::time::timeout(QUESTION_TIMEOUT, words_of(&mut session, question)).await;
    session.stop().await;
    answer.ok().flatten()
}

async fn words_of<S: AgentSession>(session: &mut S, question: &str) -> Option<Answer> {
    session.send_user_message(question).await.ok()?;
    let mut said = Vec::new();
    let mut models = Vec::new();
    loop {
        match session.next_output().await? {
            AgentOutput::Event(EventKind::AssistantText { text }) => said.push(text),
            AgentOutput::Event(EventKind::TokensSpent { models: spent, .. }) => models = spent,
            AgentOutput::Event(EventKind::TurnFinished { is_error, .. }) => {
                let text = said.join("\n\n").trim().to_owned();
                return (!is_error && !text.is_empty()).then_some(Answer { text, models });
            }
            AgentOutput::Event(EventKind::ToolStarted { .. })
            | AgentOutput::Approval(_)
            | AgentOutput::OwnTool(_)
            | AgentOutput::Halted(_) => return None,
            AgentOutput::Event(_) | AgentOutput::Typing(_) | AgentOutput::Diagnostic(_) => {}
        }
    }
}

/// Launches the `claude` CLI. The CLI always runs in its manual mode: what
/// may run unasked is decided by Phoenix's own policy, at the hook.
#[derive(Clone)]
pub struct ClaudeLauncher {
    pub broker: BrokerLink,
    /// The model to ask for; `None` leaves the choice to the CLI.
    pub model: Option<String>,
    pub load_user_settings: bool,
    /// Where the text of the instructions waits for the CLI to read it;
    /// inside a folder closed to agents.
    pub instructions_folder: PathBuf,
    /// The CLI's transcripts, which name the models the account has used.
    pub history: ClaudeHistory,
    /// Learnt with the list of models, and told to every session.
    pub newer: NewerModels,
}

impl ClaudeLauncher {
    /// Empty when the transcripts cannot be read: the CLI's own list is
    /// then all there is to offer.
    async fn models_used_lately(&self) -> Vec<String> {
        let history = self.history.clone();
        let since = SystemTime::now()
            .checked_sub(MODEL_USE_WINDOW)
            .unwrap_or(SystemTime::UNIX_EPOCH);
        let reading = tokio::task::spawn_blocking(move || history.models_used_since(since));
        reading.await.ok().and_then(Result::ok).unwrap_or_default()
    }

    /// Finds out which short names stand for a newer model than the CLI
    /// takes them for. Only the very first session waits for it.
    pub async fn learn_newer_models(&self) {
        if self.newer.is_unknown() {
            // Without an answer the CLI's own meaning stands.
            let _ = timeout(LEARNING_TIMEOUT, self.models(AgentKind::Claude)).await;
        } else if self.newer.is_old() {
            let launcher = self.clone();
            tokio::spawn(async move { launcher.models(AgentKind::Claude).await });
        }
    }

    /// What the CLI is started with for this request.
    pub fn config_for(&self, request: &LaunchRequest) -> SessionConfig {
        let fork = request.fork.as_ref();
        SessionConfig {
            compact_at: request.compact_at,
            cwd: request.cwd.clone(),
            model: request.model.clone().or_else(|| self.model.clone()),
            newer: self.newer.clone(),
            effort: request.effort.clone(),
            permission_mode: PermissionMode::Manual,
            // The CLI branches a session off its end only; the core asks for
            // no turn of it.
            resume: fork
                .map(|fork| fork.agent_session_id.clone())
                .or_else(|| request.resume.clone()),
            fork: fork.is_some(),
            load_user_settings: self.load_user_settings,
            instructions: request.instructions.clone().map(|text| Instructions {
                text,
                folder: self.instructions_folder.clone(),
            }),
            broker: broker_for(&self.broker, request),
            tool_servers: request.tool_servers.clone(),
            spending_limit_micro_usd: request
                .unwatched
                .as_ref()
                .and_then(|run| run.spending_left_micro_usd),
            answer_wait: if request.unwatched.is_some() {
                UNWATCHED_ANSWER_TIMEOUT
            } else {
                ANSWER_TIMEOUT
            },
        }
    }
}

/// The helper as a stand-in for one of the user's MCP servers. It is told
/// the session and none of the keys to what is Phoenix's own.
fn stand_in(broker: &BrokerLink, session_id: &str) -> BrokerLink {
    let mut broker = broker.clone();
    let session = (SESSION_VARIABLE.to_owned(), session_id.to_owned());
    broker.environment.push(session);
    broker
}

/// The helper as the agent of `request` gets it: it speaks for this session
/// and opens what the session may use.
fn broker_for(broker: &BrokerLink, request: &LaunchRequest) -> BrokerLink {
    let mut broker = stand_in(broker, &request.session_id);
    let mut tell = |name: &str, value: &str| {
        let variable = (name.to_owned(), value.to_owned());
        broker.environment.push(variable);
    };
    if let Some(key) = &request.plan_key {
        tell(PLAN_KEY_VARIABLE, key);
    }
    if let Some(key) = &request.memory_key {
        tell(MEMORY_KEY_VARIABLE, key);
    }
    if let Some(key) = &request.room_key {
        tell(ROOM_KEY_VARIABLE, key);
    }
    if let Some(key) = &request.computer_key {
        tell(COMPUTER_KEY_VARIABLE, key);
    }
    if let Some(key) = &request.browser_key {
        tell(BROWSER_KEY_VARIABLE, key);
    }
    if request.spoken.is_some() {
        tell(SPOKEN_VARIABLE, "1");
    }
    if request.suggest_skills {
        tell(SUGGEST_SKILLS_VARIABLE, "1");
    }
    if request.sets_up {
        tell(SETUP_VARIABLE, "1");
    }
    if request.starts_threads {
        tell(THREADS_VARIABLE, "1");
    }
    if request.uses_phone {
        tell(PHONE_VARIABLE, "1");
    }
    if request.unwatched.is_some() {
        tell(UNWATCHED_VARIABLE, "1");
    }
    if request.contained.is_some() {
        tell(CONTAINED_VARIABLE, "1");
    }
    if let Some(vault) = &request.vault {
        tell(VAULT_KEY_VARIABLE, &vault.key);
        if vault.may_write {
            tell(VAULT_WRITE_VARIABLE, "1");
        }
    }
    broker
}

impl AgentLauncher for ClaudeLauncher {
    type Session = ClaudeSession;

    async fn status(&self) -> Vec<AgentReport> {
        vec![match ClaudeCli::locate() {
            Some(cli) => cli.report().await,
            None => missing(AgentKind::Claude),
        }]
    }

    async fn models(&self, agent: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        let cli = ClaudeCli::locate()
            .filter(|_| agent == AgentKind::Claude)
            .ok_or(ModelsError::NotReady(AgentState::CliMissing))?;
        ready(cli.state().await)?;
        cli.models(&self.models_used_lately().await, &self.newer)
            .await
            .ok_or(ModelsError::NoAnswer)
    }

    async fn usage(
        &self,
        agents: &[AgentKind],
        utc_offset_mins: i32,
    ) -> Vec<(AgentKind, Vec<QuotaWindow>)> {
        let is_asked = agents.contains(&AgentKind::Claude);
        let Some(cli) = ClaudeCli::locate().filter(|_| is_asked) else {
            return Vec::new();
        };
        let windows = cli.usage(now_ms(), utc_offset_mins).await;
        vec![(AgentKind::Claude, windows)]
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<ClaudeSession, AgentState> {
        if request.agent != AgentKind::Claude {
            return Err(AgentState::CliMissing);
        }
        let config = self.config_for(request);
        if let Some(contained) = &request.contained {
            let (docker, place) = contained.place(request, &config.broker).await?;
            return ClaudeSession::start_in(docker, place, &config)
                .await
                .map_err(|_| not_started());
        }
        let cli = ClaudeCli::locate().ok_or(AgentState::CliMissing)?;
        self.learn_newer_models().await;
        ClaudeSession::start(&cli, &config)
            .await
            .map_err(|error| match error {
                phoenix_adapter_claude::AdapterError::NotReady(state) => state,
                _ => AgentState::CliMissing,
            })
    }

    async fn answer(&self, agent: AgentKind, model: &str, question: &str) -> Option<Answer> {
        let cli = ClaudeCli::locate().filter(|_| agent == AgentKind::Claude)?;
        ready(cli.state().await).ok()?;
        cli.answer(model, question).await.ok()
    }
}

impl AgentSession for ClaudeSession {
    async fn send_with_pictures(&mut self, text: &str, pictures: &[String]) -> Result<(), String> {
        ClaudeSession::send_with_pictures(self, text, pictures)
            .await
            .map_err(|error| error.to_string())
    }

    async fn measure_context(&mut self) -> Result<(), String> {
        ClaudeSession::measure_context(self)
            .await
            .map_err(|error| error.to_string())
    }

    async fn compact(&mut self) -> Result<(), String> {
        ClaudeSession::send_user_message(self, COMPACT)
            .await
            .map_err(|error| error.to_string())
    }

    async fn send_user_message(&mut self, text: &str) -> Result<(), String> {
        ClaudeSession::send_user_message(self, text)
            .await
            .map_err(|error| error.to_string())
    }

    async fn next_output(&mut self) -> Option<AgentOutput> {
        Some(match ClaudeSession::next_output(self).await? {
            SessionOutput::Event(event) => AgentOutput::Event(event),
            SessionOutput::Halted(error) => AgentOutput::Halted(error.to_string()),
            SessionOutput::Diagnostic(line) => AgentOutput::Diagnostic(line),
        })
    }

    async fn stop(&mut self) {
        ClaudeSession::stop(self).await;
    }

    fn process_id(&self) -> Option<u32> {
        ClaudeSession::process_id(self)
    }

    fn suspend(&mut self) -> Result<(), String> {
        ClaudeSession::suspend(self).map_err(|error| error.to_string())
    }

    fn resume(&mut self) -> Result<(), String> {
        ClaudeSession::resume(self).map_err(|error| error.to_string())
    }

    /// The hook's time runs on while the CLI is suspended, and a call whose
    /// hook ran out of time runs unasked if the user's own settings allow
    /// it (seen with 2.1.332). So Phoenix's answer, at the latest after its
    /// own timeout, must be in time however late in the hook the suspension
    /// came.
    fn suspension_limit(&self) -> Option<Duration> {
        Some(ClaudeSession::suspension_limit(self))
    }
}

/// Launches `codex app-server`. Codex asks for its approvals in its own
/// stream; each one is decided by Phoenix's policy like a Claude tool call.
#[derive(Debug, Clone, Default)]
pub struct CodexLauncher {
    /// The program to run; `None` looks for `codex` in `PATH`.
    pub program: Option<PathBuf>,
    /// The helper, which stands in for the user's MCP servers.
    pub broker: BrokerLink,
}

impl CodexLauncher {
    fn servers(&self, request: &LaunchRequest) -> Vec<phoenix_adapter_codex::GivenServer> {
        use phoenix_adapter_codex::{GivenServer, ServerReach as Reach};
        let given = request.tool_servers.iter().map(|server| GivenServer {
            name: server.name.clone(),
            reach: match &server.reach {
                ServerReach::Helper { arguments } => {
                    let broker = stand_in(&self.broker, &request.session_id);
                    Reach::Helper {
                        program: broker.program,
                        arguments: arguments.clone(),
                        environment: broker.environment,
                    }
                }
                ServerReach::Address { url, .. } => Reach::Address { url: url.clone() },
            },
        });
        given.collect()
    }

    fn cli(&self) -> Option<CodexCli> {
        match &self.program {
            Some(program) => Some(CodexCli::at(program)),
            None => CodexCli::locate(),
        }
    }
}

/// The user's choice in Codex's own terms. `untrusted` is the only policy
/// under which every file change and command was seen to ask (T1).
fn thread_settings(access: CodexAccess) -> ThreadSettings {
    ThreadSettings {
        approval_policy: match access.approval {
            CodexApproval::EveryAction => ApprovalPolicy::Untrusted,
            CodexApproval::WhenNeeded => ApprovalPolicy::OnRequest,
            CodexApproval::Never => ApprovalPolicy::Never,
        },
        sandbox: match access.write_scope {
            CodexWriteScope::ReadOnly => Sandbox::ReadOnly,
            CodexWriteScope::ProjectFolder => Sandbox::WorkspaceWrite,
            CodexWriteScope::Everywhere => Sandbox::DangerFullAccess,
        },
        only_words: false,
    }
}

/// Codex gets a tool of the plan in its own conversation; the helper is not
/// needed, and the call cannot come from anywhere but the session's agent.
fn client_tool(tool: PlanTool) -> ClientTool {
    ClientTool {
        name: tool.name(),
        description: tool.description(),
        input_schema: tool.input_schema(),
    }
}

/// The same for a tool of the memory.
fn memory_client_tool(tool: MemoryTool) -> ClientTool {
    ClientTool {
        name: tool.name(),
        description: tool.description(),
        input_schema: tool.input_schema(),
    }
}

/// The same for a tool of the room.
fn room_client_tool(tool: RoomTool) -> ClientTool {
    ClientTool {
        name: tool.name(),
        description: tool.description(),
        input_schema: tool.input_schema(),
    }
}

/// The same for a tool for threads.
fn thread_client_tool(tool: ThreadTool) -> ClientTool {
    ClientTool {
        name: tool.name(),
        description: tool.description(),
        input_schema: tool.input_schema(),
    }
}

/// The same for a tool for documents.
fn document_client_tool(tool: DocumentTool) -> ClientTool {
    ClientTool {
        name: tool.name(),
        description: tool.description(),
        input_schema: tool.input_schema(),
    }
}

/// Phoenix's tools that Codex calls in its own conversation.
fn client_tools(request: &LaunchRequest) -> Vec<ClientTool> {
    let settings = ClientTool {
        name: PROPOSE_SETTINGS_TOOL,
        description: propose_settings_description(),
        input_schema: propose_settings_schema(),
    };
    let skill = ClientTool {
        name: USE_SKILL_TOOL,
        description: use_skill_description(),
        input_schema: use_skill_schema(),
    };
    let suggest = request.suggest_skills.then(|| ClientTool {
        name: SUGGEST_SKILL_TOOL,
        description: suggest_skill_description(),
        input_schema: suggest_skill_schema(),
    });
    let setup = request.sets_up.then(|| {
        [
            ClientTool {
                name: SUGGEST_AGENT_TOOL,
                description: suggest_agent_description(),
                input_schema: suggest_agent_schema(),
            },
            ClientTool {
                name: SUGGEST_SKILLS_FROM_TOOL,
                description: suggest_skills_from_description(),
                input_schema: suggest_skills_from_schema(),
            },
        ]
    });
    let weather = request.spoken.is_some().then(|| ClientTool {
        name: WEATHER_TOOL,
        description: weather_description(),
        input_schema: weather_schema(),
    });
    let computer = request.computer_key.is_some().then(|| ClientTool {
        name: USE_COMPUTER_TOOL,
        description: use_computer_description(),
        input_schema: use_computer_schema(),
    });
    let browser = request.browser_key.is_some().then(|| ClientTool {
        name: USE_BROWSER_TOOL,
        description: use_browser_description(),
        input_schema: use_browser_schema(),
    });
    let phone = request.uses_phone.then(|| ClientTool {
        name: USE_PHONE_TOOL,
        description: use_phone_description(),
        input_schema: use_phone_schema(),
    });
    let memory = request.memory_key.is_some().then_some(MemoryTool::ALL);
    let room = request.room_key.is_some().then_some(RoomTool::ALL);
    let threads = request.starts_threads.then_some(ThreadTool::ALL);
    PlanTool::ALL
        .into_iter()
        .map(client_tool)
        .chain([settings, skill])
        .chain(suggest)
        .chain(setup.into_iter().flatten())
        .chain(weather)
        .chain(computer)
        .chain(browser)
        .chain(phone)
        .chain(memory.into_iter().flatten().map(memory_client_tool))
        .chain(room.into_iter().flatten().map(room_client_tool))
        .chain(threads.into_iter().flatten().map(thread_client_tool))
        .chain(DocumentTool::ALL.map(document_client_tool))
        .collect()
}

impl AgentLauncher for CodexLauncher {
    type Session = CodexSession;

    async fn status(&self) -> Vec<AgentReport> {
        vec![match self.cli() {
            Some(cli) => cli.report().await,
            None => missing(AgentKind::Codex),
        }]
    }

    async fn models(&self, agent: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        let cli = self
            .cli()
            .filter(|_| agent == AgentKind::Codex)
            .ok_or(ModelsError::NotReady(AgentState::CliMissing))?;
        ready(cli.state().await)?;
        cli.models().await.ok_or(ModelsError::NoAnswer)
    }

    async fn usage(
        &self,
        agents: &[AgentKind],
        _utc_offset_mins: i32,
    ) -> Vec<(AgentKind, Vec<QuotaWindow>)> {
        let is_asked = agents.contains(&AgentKind::Codex);
        match self.cli().filter(|_| is_asked) {
            Some(cli) if ready(cli.state().await).is_ok() => {
                vec![(AgentKind::Codex, cli.usage().await)]
            }
            _ => Vec::new(),
        }
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<CodexSession, AgentState> {
        if request.agent != AgentKind::Codex {
            return Err(AgentState::CliMissing);
        }
        let config = phoenix_adapter_codex::SessionConfig {
            compact_at: request.compact_at,
            cwd: request.cwd.clone(),
            thread: thread_settings(request.codex),
            model: request.model.clone(),
            effort: request.effort.clone(),
            resume: request.resume.clone(),
            fork: request.fork.clone().map(|fork| ThreadFork {
                thread_id: fork.agent_session_id,
                last_turn_id: fork.through_turn,
            }),
            instructions: request.instructions.clone(),
            tools: client_tools(request),
            servers: self.servers(request),
        };
        if let Some(contained) = &request.contained {
            let broker = broker_for(&self.broker, request);
            let (docker, place) = contained.place(request, &broker).await?;
            return CodexSession::start_in(docker, place, &config)
                .await
                .map_err(|_| not_started());
        }
        let cli = self.cli().ok_or(AgentState::CliMissing)?;
        CodexSession::start(&cli, &config)
            .await
            .map_err(|error| match error {
                phoenix_adapter_codex::AdapterError::NotReady(state) => state,
                _ => AgentState::CliMissing,
            })
    }

    async fn answer(&self, agent: AgentKind, model: &str, question: &str) -> Option<Answer> {
        let cli = self.cli().filter(|_| agent == AgentKind::Codex)?;
        let config = phoenix_adapter_codex::SessionConfig {
            compact_at: None,
            // As Claude: whoever could put instructions there could replace
            // the CLI itself.
            cwd: cli.program().parent()?.to_owned(),
            thread: ThreadSettings {
                approval_policy: ApprovalPolicy::Untrusted,
                sandbox: Sandbox::ReadOnly,
                only_words: true,
            },
            model: Some(model.to_owned()),
            effort: None,
            resume: None,
            fork: None,
            instructions: None,
            tools: Vec::new(),
            servers: Vec::new(),
        };
        let session = CodexSession::start(&cli, &config).await.ok()?;
        only_answer(session, question).await
    }
}

impl AgentSession for CodexSession {
    async fn send_with_pictures(&mut self, text: &str, pictures: &[String]) -> Result<(), String> {
        CodexSession::send_with_pictures(self, text, pictures).map_err(|error| error.to_string())
    }

    async fn compact(&mut self) -> Result<(), String> {
        CodexSession::compact(self).map_err(|error| error.to_string())
    }

    async fn send_user_message(&mut self, text: &str) -> Result<(), String> {
        CodexSession::send_user_message(self, text).map_err(|error| error.to_string())
    }

    async fn next_output(&mut self) -> Option<AgentOutput> {
        use phoenix_adapter_codex::SessionOutput as Output;
        Some(match CodexSession::next_output(self).await? {
            Output::Event(event) => AgentOutput::Event(event),
            Output::Approval(pending) => AgentOutput::Approval(AgentApproval::new(
                Some(pending.tool_use_id().to_owned()),
                pending.tool().to_owned(),
                pending.input().clone(),
                move |allow| pending.answer(allow),
            )),
            Output::ToolCall(pending) => AgentOutput::OwnTool(OwnToolCall::taking_pictures(
                pending.tool().to_owned(),
                pending.input().clone(),
                move |done, text, picture| pending.answer(done, text, picture),
            )),
            Output::Halted(error) => AgentOutput::Halted(error.to_string()),
            Output::Diagnostic(line) => AgentOutput::Diagnostic(line),
        })
    }

    async fn stop(&mut self) {
        CodexSession::stop(self).await;
    }

    fn process_id(&self) -> Option<u32> {
        CodexSession::process_id(self)
    }

    fn suspend(&mut self) -> Result<(), String> {
        CodexSession::suspend(self).map_err(|error| error.to_string())
    }

    fn resume(&mut self) -> Result<(), String> {
        CodexSession::resume(self).map_err(|error| error.to_string())
    }

    /// Codex waits for the answer to its request without a limit.
    fn suspension_limit(&self) -> Option<Duration> {
        None
    }
}

/// Launches `agy acp`. Like Codex it asks for its approvals in its own
/// stream, once the settings it is started with make it ask about every call.
#[derive(Debug, Clone)]
pub struct GeminiLauncher {
    /// The program to run; `None` looks for the installed one.
    pub cli: Option<GeminiCli>,
    /// Where those settings are written; inside a folder closed to agents.
    pub policy_folder: PathBuf,
    /// The helper with Phoenix's own tools.
    pub broker: BrokerLink,
}

impl GeminiLauncher {
    fn servers(&self, request: &LaunchRequest) -> Vec<phoenix_adapter_gemini::GivenServer> {
        use phoenix_adapter_gemini::{GivenServer, Helper, ServerReach as Reach};
        let given = request.tool_servers.iter().map(|server| GivenServer {
            name: server.name.clone(),
            reach: match &server.reach {
                ServerReach::Helper { arguments } => {
                    let broker = stand_in(&self.broker, &request.session_id);
                    Reach::Helper(Helper {
                        program: broker.program,
                        arguments: arguments.clone(),
                        environment: broker.environment,
                    })
                }
                ServerReach::Address { url, .. } => Reach::Address { url: url.clone() },
            },
        });
        given.collect()
    }

    fn cli(&self) -> Option<GeminiCli> {
        self.cli.clone().or_else(GeminiCli::locate)
    }
}

impl AgentLauncher for GeminiLauncher {
    type Session = GeminiSession;

    async fn status(&self) -> Vec<AgentReport> {
        vec![match self.cli() {
            Some(cli) => cli.report().await,
            None => missing(AgentKind::Gemini),
        }]
    }

    async fn models(&self, agent: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        let cli = self
            .cli()
            .filter(|_| agent == AgentKind::Gemini)
            .ok_or(ModelsError::NotReady(AgentState::CliMissing))?;
        ready(cli.state().await)?;
        cli.models(&self.policy_folder)
            .await
            .ok_or(ModelsError::NoAnswer)
    }

    async fn usage(
        &self,
        agents: &[AgentKind],
        _utc_offset_mins: i32,
    ) -> Vec<(AgentKind, Vec<QuotaWindow>)> {
        let is_asked = agents.contains(&AgentKind::Gemini);
        match self.cli().filter(|_| is_asked) {
            Some(cli) if ready(cli.state().await).is_ok() => {
                vec![(AgentKind::Gemini, cli.usage().await)]
            }
            _ => Vec::new(),
        }
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<GeminiSession, AgentState> {
        // The CLI branches a session only at its end.
        if request.agent != AgentKind::Gemini || request.fork.is_some() {
            return Err(AgentState::CliMissing);
        }
        let cli = self.cli().ok_or(AgentState::CliMissing)?;
        let broker = broker_for(&self.broker, request);
        let config = phoenix_adapter_gemini::SessionConfig {
            cwd: request.cwd.clone(),
            policy_folder: self.policy_folder.clone(),
            model: request.model.clone(),
            effort: request.effort.clone(),
            resume: request.resume.clone(),
            instructions: request.instructions.clone(),
            helper: Some(phoenix_adapter_gemini::Helper {
                program: broker.program,
                arguments: vec!["mcp".to_owned()],
                environment: broker.environment,
            }),
            servers: self.servers(request),
        };
        GeminiSession::start(&cli, &config)
            .await
            .map_err(|error| match error {
                phoenix_adapter_gemini::AdapterError::NotReady(state) => state,
                error => {
                    eprintln!("phoenixd: {error}");
                    AgentState::CliMissing
                }
            })
    }

    /// The gate makes the CLI ask before every tool, and each is refused.
    async fn answer(&self, agent: AgentKind, model: &str, question: &str) -> Option<Answer> {
        let cli = self.cli().filter(|_| agent == AgentKind::Gemini)?;
        let config = phoenix_adapter_gemini::SessionConfig {
            cwd: cli.program().parent()?.to_owned(),
            policy_folder: self.policy_folder.clone(),
            model: Some(model.to_owned()),
            effort: None,
            resume: None,
            instructions: None,
            helper: None,
            servers: Vec::new(),
        };
        let session = GeminiSession::start(&cli, &config).await.ok()?;
        only_answer(session, question).await
    }
}

impl AgentSession for GeminiSession {
    async fn send_with_pictures(&mut self, text: &str, pictures: &[String]) -> Result<(), String> {
        GeminiSession::send_with_pictures(self, text, pictures).map_err(|error| error.to_string())
    }

    async fn send_user_message(&mut self, text: &str) -> Result<(), String> {
        GeminiSession::send_user_message(self, text).map_err(|error| error.to_string())
    }

    async fn next_output(&mut self) -> Option<AgentOutput> {
        use phoenix_adapter_gemini::SessionOutput as Output;
        Some(match GeminiSession::next_output(self).await? {
            Output::Event(event) => AgentOutput::Event(event),
            Output::Typing(text) => AgentOutput::Typing(text),
            Output::Approval(pending) => AgentOutput::Approval(AgentApproval::new(
                Some(pending.tool_use_id().to_owned()),
                pending.tool().to_owned(),
                pending.input().clone(),
                move |allow| pending.answer(allow),
            )),
            Output::Halted(error) => AgentOutput::Halted(error.to_string()),
            Output::Diagnostic(line) => AgentOutput::Diagnostic(line),
        })
    }

    async fn stop(&mut self) {
        GeminiSession::stop(self).await;
    }

    fn process_id(&self) -> Option<u32> {
        GeminiSession::process_id(self)
    }

    fn suspend(&mut self) -> Result<(), String> {
        GeminiSession::suspend(self).map_err(|error| error.to_string())
    }

    fn resume(&mut self) -> Result<(), String> {
        GeminiSession::resume(self).map_err(|error| error.to_string())
    }

    /// The CLI waits for the answer to its request without a limit.
    fn suspension_limit(&self) -> Option<Duration> {
        None
    }
}

/// Opens the conversation with the local model the core allowed; `None` when
/// it allowed none.
fn open_chat(request: &LaunchRequest) -> Option<ChatSession> {
    let config = request.local.clone()?;
    Some(ChatSession::start(
        config,
        &request.session_id,
        &request.cwd,
        request.instructions.clone(),
    ))
}

/// Starts the agent of the plugin the core named; no branch of an earlier
/// session, which the protocol does not know.
fn open_plugin(request: &LaunchRequest) -> Result<AcpSession, AgentState> {
    let program = request.plugin.as_ref().filter(|_| request.fork.is_none());
    let started = AcpSession::start(
        program.ok_or(AgentState::CliMissing)?,
        &request.cwd,
        request.resume.clone(),
        request.instructions.clone(),
    );
    started.map_err(|error| {
        eprintln!("phoenixd: {error}");
        AgentState::CliMissing
    })
}

impl AgentSession for AcpSession {
    async fn send_with_pictures(&mut self, text: &str, pictures: &[String]) -> Result<(), String> {
        self.send(text, pictures).map_err(|error| error.to_string())
    }

    async fn send_user_message(&mut self, text: &str) -> Result<(), String> {
        self.send(text, &[]).map_err(|error| error.to_string())
    }

    async fn next_output(&mut self) -> Option<AgentOutput> {
        use phoenix_adapter_acp::SessionOutput as Output;
        Some(match AcpSession::next_output(self).await? {
            Output::Event(event) => AgentOutput::Event(event),
            Output::Typing(text) => AgentOutput::Typing(text),
            Output::Approval(pending) => AgentOutput::Approval(AgentApproval::new(
                Some(pending.tool_use_id().to_owned()),
                pending.tool().to_owned(),
                pending.input().clone(),
                move |allow| pending.answer(allow),
            )),
            Output::Halted(error) => AgentOutput::Halted(error.to_string()),
            Output::Diagnostic(line) => AgentOutput::Diagnostic(line),
        })
    }

    async fn stop(&mut self) {
        AcpSession::stop(self).await;
    }

    fn process_id(&self) -> Option<u32> {
        AcpSession::process_id(self)
    }

    fn suspend(&mut self) -> Result<(), String> {
        AcpSession::suspend(self).map_err(|error| error.to_string())
    }

    fn resume(&mut self) -> Result<(), String> {
        AcpSession::resume(self).map_err(|error| error.to_string())
    }

    /// How long its program waits for an answer is not known; most wait
    /// without a limit.
    fn suspension_limit(&self) -> Option<Duration> {
        None
    }
}

impl AgentSession for ChatSession {
    async fn send_user_message(&mut self, text: &str) -> Result<(), String> {
        ChatSession::send_user_message(self, text)
    }

    async fn next_output(&mut self) -> Option<AgentOutput> {
        Some(match ChatSession::next_output(self).await? {
            ChatOutput::Event(event) => AgentOutput::Event(event),
            ChatOutput::Typing(text) => AgentOutput::Typing(text),
        })
    }

    async fn stop(&mut self) {
        ChatSession::stop(self).await;
    }

    fn last_words(&mut self) -> Vec<EventKind> {
        ChatSession::last_words(self)
    }

    /// The model runs in its server, which Phoenix did not start.
    fn process_id(&self) -> Option<u32> {
        None
    }

    fn suspend(&mut self) -> Result<(), String> {
        self.set_paused(true);
        Ok(())
    }

    fn resume(&mut self) -> Result<(), String> {
        self.set_paused(false);
        Ok(())
    }

    fn suspension_limit(&self) -> Option<Duration> {
        None
    }
}

fn ready(state: AgentState) -> Result<(), ModelsError> {
    match state {
        AgentState::Ready | AgentState::VersionUntested { .. } => Ok(()),
        state => Err(ModelsError::NotReady(state)),
    }
}

fn missing(agent: AgentKind) -> AgentReport {
    AgentReport {
        agent,
        state: AgentState::CliMissing,
        version: None,
        pays_by_use: None,
    }
}

/// Starts each agent with its own launcher; a local model needs none.
pub struct Launchers<C, X, G = GeminiLauncher> {
    pub claude: C,
    pub codex: X,
    pub gemini: G,
}

/// A session of any launcher of [`Launchers`], or with a local model.
pub enum EitherSession<C, X, G> {
    Claude(C),
    Codex(X),
    Gemini(G),
    Local(ChatSession),
    Plugin(Box<AcpSession>),
}

impl<C: AgentLauncher, X: AgentLauncher, G: AgentLauncher> AgentLauncher for Launchers<C, X, G> {
    type Session = EitherSession<C::Session, X::Session, G::Session>;

    /// The agents are asked at once; Claude is reported first.
    async fn status(&self) -> Vec<AgentReport> {
        let (claude, codex, gemini) = tokio::join!(
            self.claude.status(),
            self.codex.status(),
            self.gemini.status()
        );
        claude.into_iter().chain(codex).chain(gemini).collect()
    }

    async fn models(&self, agent: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        match agent {
            AgentKind::Claude => self.claude.models(agent).await,
            AgentKind::Codex => self.codex.models(agent).await,
            AgentKind::Gemini => self.gemini.models(agent).await,
            // They have lists of their own; see `LocalModels` and `Plugins`.
            AgentKind::Local | AgentKind::Plugin => Err(ModelsError::NoAnswer),
        }
    }

    async fn usage(
        &self,
        agents: &[AgentKind],
        utc_offset_mins: i32,
    ) -> Vec<(AgentKind, Vec<QuotaWindow>)> {
        let (claude, codex, gemini) = tokio::join!(
            self.claude.usage(agents, utc_offset_mins),
            self.codex.usage(agents, utc_offset_mins),
            self.gemini.usage(agents, utc_offset_mins)
        );
        claude.into_iter().chain(codex).chain(gemini).collect()
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<Self::Session, AgentState> {
        match request.agent {
            AgentKind::Claude => self.claude.launch(request).await.map(EitherSession::Claude),
            AgentKind::Codex => self.codex.launch(request).await.map(EitherSession::Codex),
            AgentKind::Gemini => self.gemini.launch(request).await.map(EitherSession::Gemini),
            AgentKind::Local => open_chat(request)
                .map(EitherSession::Local)
                .ok_or(AgentState::CliMissing),
            AgentKind::Plugin => open_plugin(request)
                .map(Box::new)
                .map(EitherSession::Plugin),
        }
    }

    async fn answer(&self, agent: AgentKind, model: &str, question: &str) -> Option<Answer> {
        match agent {
            AgentKind::Claude => self.claude.answer(agent, model, question).await,
            AgentKind::Codex => self.codex.answer(agent, model, question).await,
            AgentKind::Gemini => self.gemini.answer(agent, model, question).await,
            AgentKind::Local | AgentKind::Plugin => None,
        }
    }
}

impl<C: AgentSession, X: AgentSession, G: AgentSession> AgentSession for EitherSession<C, X, G> {
    async fn send_user_message(&mut self, text: &str) -> Result<(), String> {
        match self {
            Self::Claude(session) => session.send_user_message(text).await,
            Self::Codex(session) => session.send_user_message(text).await,
            Self::Gemini(session) => session.send_user_message(text).await,
            Self::Local(session) => AgentSession::send_user_message(session, text).await,
            Self::Plugin(session) => AgentSession::send_user_message(&mut **session, text).await,
        }
    }

    async fn send_with_pictures(&mut self, text: &str, pictures: &[String]) -> Result<(), String> {
        match self {
            Self::Claude(session) => session.send_with_pictures(text, pictures).await,
            Self::Codex(session) => session.send_with_pictures(text, pictures).await,
            Self::Gemini(session) => session.send_with_pictures(text, pictures).await,
            Self::Local(session) => AgentSession::send_with_pictures(session, text, pictures).await,
            Self::Plugin(session) => {
                AgentSession::send_with_pictures(&mut **session, text, pictures).await
            }
        }
    }

    async fn measure_context(&mut self) -> Result<(), String> {
        match self {
            Self::Claude(session) => session.measure_context().await,
            Self::Codex(session) => session.measure_context().await,
            Self::Gemini(session) => session.measure_context().await,
            Self::Local(session) => session.measure_context().await,
            Self::Plugin(session) => AgentSession::measure_context(&mut **session).await,
        }
    }

    async fn compact(&mut self) -> Result<(), String> {
        match self {
            Self::Claude(session) => session.compact().await,
            Self::Codex(session) => session.compact().await,
            Self::Gemini(session) => session.compact().await,
            Self::Local(session) => session.compact().await,
            Self::Plugin(session) => AgentSession::compact(&mut **session).await,
        }
    }

    async fn next_output(&mut self) -> Option<AgentOutput> {
        match self {
            Self::Claude(session) => session.next_output().await,
            Self::Codex(session) => session.next_output().await,
            Self::Gemini(session) => session.next_output().await,
            Self::Local(session) => AgentSession::next_output(session).await,
            Self::Plugin(session) => AgentSession::next_output(&mut **session).await,
        }
    }

    async fn stop(&mut self) {
        match self {
            Self::Claude(session) => session.stop().await,
            Self::Codex(session) => session.stop().await,
            Self::Gemini(session) => session.stop().await,
            Self::Local(session) => session.stop().await,
            Self::Plugin(session) => AgentSession::stop(&mut **session).await,
        }
    }

    fn last_words(&mut self) -> Vec<EventKind> {
        match self {
            Self::Claude(session) => session.last_words(),
            Self::Codex(session) => session.last_words(),
            Self::Gemini(session) => session.last_words(),
            Self::Local(session) => session.last_words(),
            Self::Plugin(session) => AgentSession::last_words(&mut **session),
        }
    }

    fn process_id(&self) -> Option<u32> {
        match self {
            Self::Claude(session) => session.process_id(),
            Self::Codex(session) => session.process_id(),
            Self::Gemini(session) => session.process_id(),
            Self::Local(session) => session.process_id(),
            Self::Plugin(session) => AgentSession::process_id(&**session),
        }
    }

    fn suspend(&mut self) -> Result<(), String> {
        match self {
            Self::Claude(session) => session.suspend(),
            Self::Codex(session) => session.suspend(),
            Self::Gemini(session) => session.suspend(),
            Self::Local(session) => session.suspend(),
            Self::Plugin(session) => AgentSession::suspend(&mut **session),
        }
    }

    fn resume(&mut self) -> Result<(), String> {
        match self {
            Self::Claude(session) => session.resume(),
            Self::Codex(session) => session.resume(),
            Self::Gemini(session) => session.resume(),
            Self::Local(session) => session.resume(),
            Self::Plugin(session) => AgentSession::resume(&mut **session),
        }
    }

    fn suspension_limit(&self) -> Option<Duration> {
        match self {
            Self::Claude(session) => session.suspension_limit(),
            Self::Codex(session) => session.suspension_limit(),
            Self::Gemini(session) => session.suspension_limit(),
            Self::Local(session) => session.suspension_limit(),
            Self::Plugin(session) => AgentSession::suspension_limit(&**session),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_adapter_claude::HOOK_TIMEOUT;

    fn request(agent: AgentKind) -> LaunchRequest {
        LaunchRequest {
            compact_at: None,
            note: None,
            spoken: None,
            agent,
            session_id: "oturum-1".to_owned(),
            cwd: PathBuf::from("."),
            resume: None,
            fork: None,
            model: None,
            effort: None,
            instructions: None,
            codex: CodexAccess::default(),
            contained: None,
            local: None,
            plugin: None,
            vault: None,
            plan_key: None,
            memory_key: None,
            room_key: None,
            computer_key: None,
            browser_key: None,
            suggest_skills: false,
            sets_up: false,
            starts_threads: false,
            uses_phone: false,
            unwatched: None,
            tool_servers: Vec::new(),
        }
    }

    fn claude_launcher() -> ClaudeLauncher {
        ClaudeLauncher {
            broker: BrokerLink {
                program: PathBuf::from("phoenix-broker"),
                environment: Vec::new(),
            },
            model: None,
            load_user_settings: false,
            instructions_folder: PathBuf::from("kullanilmaz"),
            history: ClaudeHistory::new(PathBuf::from("kullanilmaz")),
            newer: NewerModels::default(),
        }
    }

    #[test]
    fn weather_is_offered_to_whom_the_user_speaks_with_and_to_nobody_else() {
        let broker = BrokerLink {
            program: PathBuf::from("phoenix-broker"),
            environment: Vec::new(),
        };
        let mut request = request(AgentKind::Codex);
        let offered = |request: &LaunchRequest| {
            let named = client_tools(request)
                .iter()
                .any(|tool| tool.name == WEATHER_TOOL);
            let environment = broker_for(&broker, request).environment;
            let told = environment.iter().any(|(name, _)| name == SPOKEN_VARIABLE);
            (named, told)
        };
        assert_eq!(offered(&request), (false, false));
        request.spoken = Some(SpokenChat::default());
        assert_eq!(offered(&request), (true, true));
    }

    #[test]
    fn tools_that_set_phoenix_up_are_offered_only_where_the_core_says_so() {
        let broker = BrokerLink {
            program: PathBuf::from("phoenix-broker"),
            environment: Vec::new(),
        };
        let offered = |sets_up| {
            let request = LaunchRequest {
                sets_up,
                ..request(AgentKind::Codex)
            };
            let tools = client_tools(&request);
            let named = |wanted| tools.iter().any(|tool| tool.name == wanted);
            let environment = broker_for(&broker, &request).environment;
            [
                named(SUGGEST_AGENT_TOOL),
                named(SUGGEST_SKILLS_FROM_TOOL),
                environment.iter().any(|(name, _)| name == SETUP_VARIABLE),
            ]
        };
        assert_eq!(offered(false), [false; 3]);
        assert_eq!(offered(true), [true; 3]);
    }

    #[test]
    fn claude_goes_on_in_the_same_conversation_unless_it_is_branched() {
        let started = |resume: Option<&str>, fork: Option<&str>| {
            let config = claude_launcher().config_for(&LaunchRequest {
                resume: resume.map(str::to_owned),
                fork: fork.map(|id| AgentFork {
                    agent_session_id: id.to_owned(),
                    through_turn: None,
                }),
                ..request(AgentKind::Claude)
            });
            (config.resume, config.fork)
        };

        assert_eq!(started(None, None), (None, false));
        assert_eq!(started(Some("c-1"), None), (Some("c-1".to_owned()), false));
        assert_eq!(started(None, Some("c-1")), (Some("c-1".to_owned()), true));
    }

    #[tokio::test]
    async fn launcher_does_not_start_an_agent_it_is_not_for() {
        let claude = claude_launcher();
        let codex = CodexLauncher {
            program: Some(PathBuf::from("kullanilmaz")),
            ..CodexLauncher::default()
        };

        let codex_by_claude = claude.launch(&request(AgentKind::Codex)).await;
        let claude_by_codex = codex.launch(&request(AgentKind::Claude)).await;

        assert!(matches!(codex_by_claude, Err(AgentState::CliMissing)));
        assert!(matches!(claude_by_codex, Err(AgentState::CliMissing)));
    }

    #[test]
    fn each_choice_of_the_user_becomes_the_codex_setting_it_was_measured_with() {
        let policy = |approval| {
            thread_settings(CodexAccess {
                approval,
                ..CodexAccess::default()
            })
            .approval_policy
        };
        let sandbox = |write_scope| {
            thread_settings(CodexAccess {
                write_scope,
                ..CodexAccess::default()
            })
            .sandbox
        };

        assert_eq!(
            thread_settings(CodexAccess::default()),
            ThreadSettings::default()
        );
        assert_eq!(
            policy(CodexApproval::EveryAction),
            ApprovalPolicy::Untrusted
        );
        assert_eq!(policy(CodexApproval::WhenNeeded), ApprovalPolicy::OnRequest);
        assert_eq!(policy(CodexApproval::Never), ApprovalPolicy::Never);
        assert_eq!(sandbox(CodexWriteScope::ReadOnly), Sandbox::ReadOnly);
        assert_eq!(
            sandbox(CodexWriteScope::ProjectFolder),
            Sandbox::WorkspaceWrite
        );
        assert_eq!(
            sandbox(CodexWriteScope::Everywhere),
            Sandbox::DangerFullAccess
        );
    }

    #[test]
    fn helper_learns_the_session_it_speaks_for_and_keeps_its_way_to_the_core() {
        let launcher = ClaudeLauncher {
            broker: BrokerLink {
                program: PathBuf::from("phoenix-broker"),
                environment: vec![(
                    "PHOENIX_BROKER_ADDRESS".to_owned(),
                    "127.0.0.1:1".to_owned(),
                )],
            },
            model: None,
            load_user_settings: false,
            instructions_folder: PathBuf::from("kullanilmaz"),
            history: ClaudeHistory::new(PathBuf::from("kullanilmaz")),
            newer: NewerModels::default(),
        };

        let broker = broker_for(&launcher.broker, &request(AgentKind::Claude));

        assert_eq!(
            broker.environment,
            [
                (
                    "PHOENIX_BROKER_ADDRESS".to_owned(),
                    "127.0.0.1:1".to_owned()
                ),
                (SESSION_VARIABLE.to_owned(), "oturum-1".to_owned()),
            ]
        );

        let names_with = |may_write| -> Vec<String> {
            let vault = VaultKey {
                key: "anahtar".to_owned(),
                may_write,
            };
            let broker = broker_for(
                &launcher.broker,
                &LaunchRequest {
                    vault: Some(vault),
                    ..request(AgentKind::Claude)
                },
            );
            let added = broker.environment.into_iter().skip(2);
            added.map(|(name, _)| name).collect()
        };
        assert_eq!(names_with(false), [VAULT_KEY_VARIABLE]);
        assert_eq!(names_with(true), [VAULT_KEY_VARIABLE, VAULT_WRITE_VARIABLE]);

        let with_a_plan = broker_for(
            &launcher.broker,
            &LaunchRequest {
                plan_key: Some("plan-anahtari".to_owned()),
                ..request(AgentKind::Claude)
            },
        );
        assert_eq!(
            with_a_plan.environment[2],
            (PLAN_KEY_VARIABLE.to_owned(), "plan-anahtari".to_owned())
        );
    }

    /// A call asked just before the suspension is answered when the whole
    /// answer time has passed; the hook must still wait then.
    #[test]
    fn hook_waits_longer_than_the_latest_answer_of_any_session_takes() {
        assert!(ANSWER_TIMEOUT < UNWATCHED_ANSWER_TIMEOUT);
        assert!(UNWATCHED_ANSWER_TIMEOUT < HOOK_TIMEOUT);
    }

    #[test]
    fn run_nobody_watches_is_held_to_its_limit_and_waits_for_hours() {
        let launcher = claude_launcher();
        let run = LaunchRequest {
            unwatched: Some(Unwatched {
                routine_id: "r".to_owned(),
                spending_left_micro_usd: Some(1_500_000),
            }),
            ..request(AgentKind::Claude)
        };
        let config = launcher.config_for(&run);
        assert_eq!(config.spending_limit_micro_usd, Some(1_500_000));
        assert_eq!(config.answer_wait, UNWATCHED_ANSWER_TIMEOUT);
        let told = (UNWATCHED_VARIABLE.to_owned(), "1".to_owned());
        assert!(config.broker.environment.contains(&told));

        let watched = launcher.config_for(&request(AgentKind::Claude));
        assert_eq!(watched.spending_limit_micro_usd, None);
        assert_eq!(watched.answer_wait, ANSWER_TIMEOUT);
        assert!(!watched.broker.environment.contains(&told));
    }

    /// An agent paused in the evening goes on in the morning.
    #[test]
    fn claude_may_stay_suspended_overnight() {
        const NIGHT: Duration = Duration::from_secs(16 * 60 * 60);
        assert!(HOOK_TIMEOUT - ANSWER_TIMEOUT > NIGHT);
    }
}
