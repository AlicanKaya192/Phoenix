//! The session manager: starts sessions, routes messages to them and
//! settles the permission questions their agents raise.

use crate::agent::{AgentLauncher, LaunchRequest};
use crate::awake::{AwakeCounter, KeepAwake};
use crate::recorder::Recorder;
use crate::secret;
use crate::session::{AgentIds, Command, SessionContext, lock, new_id, run_session};
use phoenix_adapter_claude::is_session_id;
use phoenix_permission::{
    AnswerError, Approvals, CODEX_COMMAND_TOOL, CommandRule, DenyReason, FileMode, Policy,
    Resolution, RuleDecision, RuleError, ShellMode, ToolCall, Unanswered, Verdict,
};
use phoenix_protocol::{
    AgentKind, AgentReport, AgentState, CommandRuleConfig, Decision, DecisionSource, Delivery,
    Event, EventKind, PermissionConfig, Risk, SessionSummary,
};
use phoenix_store::StoreError;
use serde_json::Value;
use std::collections::{BTreeMap, BTreeSet, HashMap, HashSet};
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::sync::{broadcast, mpsc};
use tokio::task::JoinHandle;

const COMMAND_BUFFER: usize = 64;
/// A helper may ask before the session has seen the agent's first line.
const SESSION_LOOKUP_ATTEMPTS: u32 = 20;
const SESSION_LOOKUP_PAUSE: Duration = Duration::from_millis(100);
/// How long stopping everything waits for one session's agent to go.
const STOP_WAIT: Duration = Duration::from_secs(5);
/// The store's name for the permission settings.
const PERMISSION_SETTINGS: &str = "permission_settings";
/// The store's name for the agent CLI's sessions the user put in the list.
const LISTED_AGENT_SESSIONS: &str = "listed_agent_sessions";

#[derive(Debug, thiserror::Error)]
pub enum CoreError {
    #[error("no session with this id is running")]
    UnknownSession,
    #[error("the agent cannot be started: {0:?}")]
    AgentNotReady(AgentState),
    #[error("a command rule is not valid: {0}")]
    InvalidRule(#[from] RuleError),
    #[error("not a session id the agent CLI would give")]
    InvalidAgentSessionId,
    #[error(transparent)]
    Store(#[from] StoreError),
}

/// What the user has chosen in the security settings.
#[derive(Debug, Clone, Default)]
pub struct PermissionSettings {
    pub shell_mode: ShellMode,
    pub file_mode: FileMode,
    pub rules: Vec<CommandRule>,
}

impl PermissionSettings {
    /// Compiles the rules; one invalid rule refuses the whole set.
    fn from_config(config: &PermissionConfig) -> Result<Self, RuleError> {
        let rules = config
            .rules
            .iter()
            .map(|rule| CommandRule::new(&rule.pattern, rule.decision))
            .collect::<Result<_, _>>()?;
        Ok(Self {
            shell_mode: config.shell_mode,
            file_mode: config.file_mode,
            rules,
        })
    }

    fn to_config(&self) -> PermissionConfig {
        PermissionConfig {
            shell_mode: self.shell_mode,
            file_mode: self.file_mode,
            rules: self
                .rules
                .iter()
                .map(|rule| CommandRuleConfig {
                    pattern: rule.pattern().to_owned(),
                    decision: rule.decision(),
                })
                .collect(),
        }
    }

    /// The saved settings. Settings that cannot be read fall back to the
    /// defaults, which ask the most.
    fn load(recorder: &Recorder) -> Self {
        recorder
            .setting(PERMISSION_SETTINGS)
            .ok()
            .flatten()
            .and_then(|saved| serde_json::from_str::<PermissionConfig>(&saved).ok())
            .and_then(|config| Self::from_config(&config).ok())
            .unwrap_or_default()
    }
}

/// What became of a command that asked for secrets.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SecretRun {
    pub ran: bool,
    /// The command's output with the values masked, or why it did not run.
    pub output: String,
}

impl SecretRun {
    fn not_run(reason: &str) -> Self {
        Self {
            ran: false,
            output: reason.to_owned(),
        }
    }
}

/// What a secret request's fingerprint is taken over, beside its input.
const SECRET_REQUEST: &str = "run_with_secret";

/// The values the user gives for one secret request; `None` declines it.
type SecretAnswer = Option<BTreeMap<String, String>>;

/// The answer the agent's helper gets.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BrokerAnswer {
    pub allow: bool,
    pub message: String,
}

impl BrokerAnswer {
    fn allowed(message: &str) -> Self {
        Self {
            allow: true,
            message: message.to_owned(),
        }
    }

    fn denied(message: &str) -> Self {
        Self {
            allow: false,
            message: message.to_owned(),
        }
    }
}

struct SessionEntry {
    commands: mpsc::Sender<Command>,
    task: Option<JoinHandle<()>>,
    cwd: PathBuf,
    /// What the user allowed "for this session".
    granted_rules: Vec<CommandRule>,
    granted_tools: HashSet<String>,
}

pub struct Core<L: AgentLauncher> {
    launcher: Arc<L>,
    recorder: Arc<Recorder>,
    awake: Arc<AwakeCounter>,
    shared: Arc<Shared>,
    secrets: Approvals<SecretAnswer>,
    /// Held while the listed sessions are read and written back, so two
    /// additions at once cannot lose one.
    listing: Mutex<()>,
}

/// What the core shares with its running sessions: the sessions and the
/// permission questions their agents raise. An agent that asks in its own
/// stream (Codex) is answered from the session, through the same path as
/// a question from the helper.
pub(crate) struct Shared {
    recorder: Arc<Recorder>,
    approvals: Approvals,
    settings: Mutex<PermissionSettings>,
    sessions: Mutex<HashMap<String, SessionEntry>>,
    agent_ids: Arc<Mutex<AgentIds>>,
    /// Phoenix's own folders, closed to every tool in every mode.
    protected_paths: Vec<PathBuf>,
}

impl<L: AgentLauncher> Core<L> {
    pub fn new(launcher: L, recorder: Recorder, keep_awake: impl KeepAwake) -> Self {
        let settings = PermissionSettings::load(&recorder);
        let recorder = Arc::new(recorder);
        Self {
            launcher: Arc::new(launcher),
            recorder: Arc::clone(&recorder),
            awake: Arc::new(AwakeCounter::new(keep_awake)),
            shared: Arc::new(Shared {
                recorder,
                approvals: Approvals::default(),
                settings: Mutex::new(settings),
                sessions: Mutex::new(HashMap::new()),
                agent_ids: Arc::new(Mutex::new(AgentIds::default())),
                protected_paths: Vec::new(),
            }),
            secrets: Approvals::default(),
            listing: Mutex::new(()),
        }
    }

    /// Closes `paths` (Phoenix's data folder) to every tool, whatever the
    /// settings say. Called before any session starts.
    pub fn protecting(mut self, paths: Vec<PathBuf>) -> Self {
        Arc::get_mut(&mut self.shared)
            .expect("protected paths are set before any session starts")
            .protected_paths = paths;
        self
    }

    /// Whether a session of each agent could be started now, and if not,
    /// why.
    pub async fn agent_status(&self) -> Vec<AgentReport> {
        self.launcher.status().await
    }

    /// Applies settings for this run only; nothing is saved.
    pub fn set_permission_settings(&self, settings: PermissionSettings) {
        *lock(&self.shared.settings) = settings;
    }

    pub fn permission_config(&self) -> PermissionConfig {
        lock(&self.shared.settings).to_config()
    }

    /// Saves the settings, then applies them to the next tool call. Nothing
    /// changes when a rule is not valid or the settings cannot be saved.
    pub fn save_permission_config(&self, config: PermissionConfig) -> Result<(), CoreError> {
        let settings = PermissionSettings::from_config(&config)?;
        let saved =
            serde_json::to_string(&settings.to_config()).expect("permission settings serialise");
        self.recorder.set_setting(PERMISSION_SETTINGS, &saved)?;
        *lock(&self.shared.settings) = settings;
        Ok(())
    }

    /// Starts `agent` in `cwd` and hands it the first message.
    pub async fn start_session(
        &self,
        agent: AgentKind,
        cwd: PathBuf,
        prompt: String,
    ) -> Result<String, CoreError> {
        let session_id = new_id();
        self.launch_session(agent, &session_id, cwd, None, prompt)
            .await?;
        Ok(session_id)
    }

    /// Starts an agent for `session_id`, fresh or continuing the agent's
    /// own earlier session, and hands it `prompt`.
    async fn launch_session(
        &self,
        agent: AgentKind,
        session_id: &str,
        cwd: PathBuf,
        resume: Option<String>,
        prompt: String,
    ) -> Result<(), CoreError> {
        let request = LaunchRequest {
            agent,
            session_id: session_id.to_owned(),
            cwd: cwd.clone(),
            resume,
        };
        let process = self
            .launcher
            .launch(&request)
            .await
            .map_err(CoreError::AgentNotReady)?;
        let (commands, receiver) = mpsc::channel(COMMAND_BUFFER);
        let context = SessionContext {
            agent,
            session_id: session_id.to_owned(),
            cwd: cwd.clone(),
            launcher: Arc::clone(&self.launcher),
            recorder: Arc::clone(&self.recorder),
            awake: Arc::clone(&self.awake),
            agent_ids: Arc::clone(&self.shared.agent_ids),
            shared: Arc::clone(&self.shared),
        };
        let task = tokio::spawn(run_session(context, process, prompt, receiver));
        lock(&self.shared.sessions).insert(
            session_id.to_owned(),
            SessionEntry {
                commands,
                task: Some(task),
                cwd,
                granted_rules: Vec::new(),
                granted_tools: HashSet::new(),
            },
        );
        Ok(())
    }

    /// Sends a message to a session. A session from the history that is
    /// no longer running is continued where its agent left off.
    pub async fn send_message(
        &self,
        session_id: &str,
        text: String,
        delivery: Delivery,
    ) -> Result<(), CoreError> {
        let command = Command::Send {
            text: text.clone(),
            delivery,
        };
        match self.command(session_id, command).await {
            Err(CoreError::UnknownSession) => self.resume_session(session_id, text).await,
            outcome => outcome,
        }
    }

    /// Continues a stored session: same agent, same folder, the agent's
    /// own session id.
    async fn resume_session(&self, session_id: &str, text: String) -> Result<(), CoreError> {
        let started = self
            .recorder
            .events_after(session_id, 0)?
            .into_iter()
            .rev()
            .find_map(|event| match event.kind {
                EventKind::SessionStarted {
                    agent,
                    agent_session_id: Some(agent_session_id),
                    cwd,
                    ..
                } => Some((agent, agent_session_id, cwd)),
                _ => None,
            });
        let (agent, agent_session_id, cwd) = started.ok_or(CoreError::UnknownSession)?;
        self.launch_session(
            agent,
            session_id,
            PathBuf::from(cwd),
            Some(agent_session_id),
            text,
        )
        .await
    }

    pub async fn stop_session(&self, session_id: &str) -> Result<(), CoreError> {
        self.command(session_id, Command::Stop).await
    }

    async fn command(&self, session_id: &str, command: Command) -> Result<(), CoreError> {
        let commands = lock(&self.shared.sessions)
            .get(session_id)
            .map(|entry| entry.commands.clone())
            .ok_or(CoreError::UnknownSession)?;
        // A closed channel means the session has already ended.
        commands
            .send(command)
            .await
            .map_err(|_| CoreError::UnknownSession)
    }

    /// Stops every session and waits until their agents are gone, so no
    /// agent process outlives the core.
    pub async fn stop_all_sessions(&self) {
        let running: Vec<(mpsc::Sender<Command>, Option<JoinHandle<()>>)> =
            lock(&self.shared.sessions)
                .values_mut()
                .map(|entry| (entry.commands.clone(), entry.task.take()))
                .collect();
        for (commands, task) in running {
            // A closed channel means the session has already ended.
            let _ = commands.send(Command::Stop).await;
            if let Some(task) = task {
                let _ = tokio::time::timeout(STOP_WAIT, task).await;
            }
        }
    }

    /// The agent CLI's sessions the user put in Phoenix's list.
    pub fn listed_agent_sessions(&self) -> Result<BTreeSet<String>, CoreError> {
        Ok(self
            .recorder
            .setting(LISTED_AGENT_SESSIONS)?
            .and_then(|saved| serde_json::from_str(&saved).ok())
            .unwrap_or_default())
    }

    /// Adds sessions to the list; what was listed before stays.
    pub fn add_listed_agent_sessions(&self, ids: &[String]) -> Result<(), CoreError> {
        if !ids.iter().all(|id| is_session_id(id)) {
            return Err(CoreError::InvalidAgentSessionId);
        }
        let _listing = lock(&self.listing);
        let mut listed = self.listed_agent_sessions()?;
        listed.extend(ids.iter().cloned());
        let saved = serde_json::to_string(&listed).expect("session ids serialise");
        self.recorder.set_setting(LISTED_AGENT_SESSIONS, &saved)?;
        Ok(())
    }

    pub fn events_after(&self, session_id: &str, after_seq: u64) -> Result<Vec<Event>, CoreError> {
        Ok(self.recorder.events_after(session_id, after_seq)?)
    }

    pub fn sessions(&self) -> Result<Vec<SessionSummary>, CoreError> {
        Ok(self.recorder.sessions()?)
    }

    pub fn subscribe(&self) -> broadcast::Receiver<Event> {
        self.recorder.subscribe()
    }

    /// The user's answer to a permission request shown in the window.
    pub fn answer_permission(
        &self,
        request_id: &str,
        fingerprint: &str,
        decision: Decision,
    ) -> Result<(), AnswerError> {
        let resolution = Resolution {
            decision,
            source: DecisionSource::Desktop,
        };
        self.shared
            .approvals
            .answer(request_id, fingerprint, resolution)
    }

    /// Runs `command` in the session's folder with secret values the user
    /// gives under `names`. The values reach that command's process only.
    pub async fn run_with_secret(
        &self,
        session_id: &str,
        command: &str,
        names: &[String],
    ) -> SecretRun {
        if names.is_empty() || !names.iter().all(|name| secret::is_variable_name(name)) {
            return SecretRun::not_run("Refused: secret names must be environment variable names.");
        }
        let Some(cwd) = lock(&self.shared.sessions)
            .get(session_id)
            .map(|entry| entry.cwd.clone())
        else {
            return SecretRun::not_run("Refused: no such running session.");
        };
        let ticket = self.secrets.open(
            SECRET_REQUEST,
            &serde_json::json!({ "command": command, "names": names }),
        );
        let request_id = ticket.request_id.clone();
        let asked = EventKind::SecretRequested {
            request_id: request_id.clone(),
            fingerprint: ticket.fingerprint.clone(),
            command: command.to_owned(),
            names: names.to_vec(),
        };
        if self.recorder.record(session_id, &asked).is_err() {
            return SecretRun::not_run("Refused: the request could not be recorded.");
        }
        let (values, source) = match self.secrets.wait(ticket).await {
            Ok(values) => (values, DecisionSource::Desktop),
            Err(Unanswered::TimedOut) => (None, DecisionSource::Timeout),
            Err(Unanswered::Dropped) => (None, DecisionSource::Error),
        };
        // Every name must have a value; a partial answer is not an answer.
        // Only the names asked for reach the command: another name, such as
        // PATH, would change what the command runs.
        let values = values
            .filter(|values| names.iter().all(|name| values.contains_key(name)))
            .map(|mut values| {
                values.retain(|name, _| names.contains(name));
                values
            });
        let resolved = EventKind::SecretResolved {
            request_id,
            given: values.is_some(),
            source,
        };
        if self.recorder.record(session_id, &resolved).is_err() {
            return SecretRun::not_run("Refused: the answer could not be recorded.");
        }
        match values {
            Some(values) => SecretRun {
                ran: true,
                output: secret::run(&cwd, command, &values).await,
            },
            None => {
                SecretRun::not_run("The user did not give the secret; the command did not run.")
            }
        }
    }

    /// The window's answer to a secret request; `None` declines it.
    pub fn answer_secret(
        &self,
        request_id: &str,
        fingerprint: &str,
        values: Option<BTreeMap<String, String>>,
    ) -> Result<(), AnswerError> {
        self.secrets.answer(request_id, fingerprint, values)
    }

    /// Decides one tool call for the agent's helper. Everything that is not
    /// clearly allowed is either asked or refused; an unknown session, a
    /// store that cannot record the question and an unanswered question
    /// all end in a refusal.
    pub async fn ask_permission(
        &self,
        agent_session_id: Option<&str>,
        tool_use_id: Option<String>,
        tool: &str,
        input: &Value,
    ) -> BrokerAnswer {
        self.shared
            .ask_permission(agent_session_id, tool_use_id, tool, input)
            .await
    }
}

impl Shared {
    async fn ask_permission(
        &self,
        agent_session_id: Option<&str>,
        tool_use_id: Option<String>,
        tool: &str,
        input: &Value,
    ) -> BrokerAnswer {
        let Some(session_id) = self
            .session_of_agent(agent_session_id, tool_use_id.as_deref())
            .await
        else {
            return BrokerAnswer::denied("Phoenix does not know this session.");
        };
        self.decide(&session_id, tool_use_id, tool, input).await
    }

    /// Decides one tool call of a known session: by the settings, or by
    /// asking the user and waiting for the answer or the timeout.
    pub(crate) async fn decide(
        &self,
        session_id: &str,
        tool_use_id: Option<String>,
        tool: &str,
        input: &Value,
    ) -> BrokerAnswer {
        let call = ToolCall { tool, input };
        let request =
            |request_id: String, fingerprint: String, risk| EventKind::PermissionRequested {
                request_id,
                fingerprint,
                tool_use_id: tool_use_id.clone(),
                tool: tool.to_owned(),
                input: input.clone(),
                risk,
            };
        match self.verdict(session_id, call) {
            Verdict::Allow => {
                let asked = request(new_id(), String::new(), Risk::Normal);
                // Nothing an agent does may go unrecorded, so a call that
                // cannot be recorded does not run.
                match self.record_rule_decision(session_id, &asked, Decision::AllowOnce) {
                    Ok(()) => BrokerAnswer::allowed("Allowed by the user's settings."),
                    Err(_) => BrokerAnswer::denied("Refused: the decision could not be recorded."),
                }
            }
            Verdict::Deny(reason) => {
                let asked = request(new_id(), String::new(), Risk::Normal);
                // Refused whether or not the refusal could be recorded.
                let _ = self.record_rule_decision(session_id, &asked, Decision::Deny);
                BrokerAnswer::denied(match reason {
                    DenyReason::Floor => "Refused: agents may not touch sign-in files.",
                    DenyReason::UserRule => "Refused by a rule the user wrote.",
                })
            }
            Verdict::Ask(risk) => {
                let ticket = self.approvals.open(tool, input);
                let request_id = ticket.request_id.clone();
                let asked = request(request_id.clone(), ticket.fingerprint.clone(), risk);
                if self.recorder.record(session_id, &asked).is_err() {
                    return BrokerAnswer::denied("Refused: the question could not be recorded.");
                }
                let resolution = self.approvals.resolution(ticket).await;
                let resolved = EventKind::PermissionResolved {
                    request_id,
                    decision: resolution.decision,
                    source: resolution.source,
                };
                if self.recorder.record(session_id, &resolved).is_err() {
                    return BrokerAnswer::denied("Refused: the answer could not be recorded.");
                }
                if resolution.decision == Decision::AllowForSession && risk == Risk::Normal {
                    self.grant_for_session(session_id, call);
                }
                match (resolution.decision, resolution.source) {
                    (Decision::Deny, DecisionSource::Timeout) => {
                        BrokerAnswer::denied("Refused: nobody answered in time.")
                    }
                    (Decision::Deny, _) => BrokerAnswer::denied("The user said no."),
                    (Decision::AllowOnce | Decision::AllowForSession, _) => {
                        BrokerAnswer::allowed("The user said yes.")
                    }
                }
            }
        }
    }

    /// Records a decision made by the settings alone, as a request that was
    /// settled at once.
    fn record_rule_decision(
        &self,
        session_id: &str,
        asked: &EventKind,
        decision: Decision,
    ) -> Result<(), StoreError> {
        let EventKind::PermissionRequested { request_id, .. } = asked else {
            return Ok(());
        };
        let resolved = EventKind::PermissionResolved {
            request_id: request_id.clone(),
            decision,
            source: DecisionSource::Rule,
        };
        self.recorder.record(session_id, asked)?;
        self.recorder.record(session_id, &resolved)?;
        Ok(())
    }

    fn verdict(&self, session_id: &str, call: ToolCall<'_>) -> Verdict {
        let settings = lock(&self.settings).clone();
        let sessions = lock(&self.sessions);
        let Some(entry) = sessions.get(session_id) else {
            return Verdict::Ask(Risk::Normal);
        };
        let mut rules = settings.rules;
        rules.extend(entry.granted_rules.iter().cloned());
        let policy = Policy {
            shell_mode: settings.shell_mode,
            file_mode: settings.file_mode,
            project_root: entry.cwd.clone(),
            rules,
            protected_paths: self.protected_paths.clone(),
        };
        match policy.evaluate(call) {
            Verdict::Ask(Risk::Normal) if entry.granted_tools.contains(call.tool) => Verdict::Allow,
            verdict => verdict,
        }
    }

    /// Remembers "yes, and don't ask again in this session": for a shell
    /// command the program it starts with, for any other tool the tool.
    /// Codex starts every command through the same shell, so its first word
    /// would allow every later command: there the answer counts once.
    fn grant_for_session(&self, session_id: &str, call: ToolCall<'_>) {
        if call.tool == CODEX_COMMAND_TOOL {
            return;
        }
        let mut sessions = lock(&self.sessions);
        let Some(entry) = sessions.get_mut(session_id) else {
            return;
        };
        match call.input["command"]
            .as_str()
            .and_then(|command| command.split_whitespace().next())
        {
            Some(program) => {
                if let Ok(rule) = CommandRule::new(&format!("{program} *"), RuleDecision::Allow) {
                    entry.granted_rules.push(rule);
                }
            }
            None => {
                entry.granted_tools.insert(call.tool.to_owned());
            }
        }
    }

    /// Finds the session by the agent's own session id or, failing that,
    /// by a tool call the agent has announced.
    async fn session_of_agent(
        &self,
        agent_session_id: Option<&str>,
        tool_use_id: Option<&str>,
    ) -> Option<String> {
        for _ in 0..SESSION_LOOKUP_ATTEMPTS {
            let found = {
                let ids = lock(&self.agent_ids);
                agent_session_id
                    .and_then(|id| ids.sessions.get(id))
                    .or_else(|| tool_use_id.and_then(|id| ids.tool_uses.get(id)))
                    .cloned()
            };
            if let Some(session_id) = found {
                return Some(session_id);
            }
            tokio::time::sleep(SESSION_LOOKUP_PAUSE).await;
        }
        None
    }
}
