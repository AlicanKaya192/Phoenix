//! One running `claude` process: started with the permission broker wired
//! in, fed user messages, read as normalised events.

use crate::cli::ClaudeCli;
use crate::context;
use crate::instructions::InstructionFile;
use crate::models::DEFAULT_MODEL;
use crate::newer::NewerModels;
use crate::servers::{HelperCommand, ToolServer, mcp_config, shell_command};
use crate::steps;
use crate::translate::{StreamError, StreamTranslator};
use phoenix_box::{BoxConfig, BoxError, Docker, Note, RunningBox, SignIn, outside};
use phoenix_platform::{OutputLines, ProcessGroup, next_until_exit};
use phoenix_protocol::{AgentState, EventKind};
use serde_json::{Value, json};
use std::io;
use std::path::PathBuf;
use std::process::Stdio;
use std::time::Duration;
use tokio::io::{AsyncRead, AsyncWriteExt};
use tokio::process::{Child, ChildStdin, Command};
use tokio::sync::mpsc;

/// Name of the MCP server and tool the CLI asks for permission.
pub const BROKER_SERVER: &str = "phoenix";
pub const APPROVE_TOOL: &str = "approve";
const OUTPUT_BUFFER: usize = 256;
/// The CLI's own tools for the internet.
const WEB_TOOLS: &str = "WebSearch,WebFetch";
/// What a CLI in a container is given for a key; the real one is put in on
/// the way.
const NO_KEY: &str = "outside";
/// Where the tools of a call name a file.
const PATHS: &[&str] = &["file_path", "notebook_path", "path"];
const MICROS: u64 = 1_000_000;
/// Longer than the broker waits for an answer, so the broker's refusal
/// always arrives before the CLI gives up on the hook. The time runs on
/// while the CLI is suspended, so it also bounds how long that may last.
/// The broker keeps its own, much shorter limit on an unanswered call.
pub const HOOK_TIMEOUT: Duration = Duration::from_secs(24 * 60 * 60);

#[derive(Debug, thiserror::Error)]
pub enum AdapterError {
    /// The CLI is missing or too old; no process was started.
    #[error("the claude CLI cannot be driven: {0:?}")]
    NotReady(AgentState),
    #[error("the claude process could not be started: {0}")]
    Spawn(#[source] io::Error),
    /// The CLI is not started without the rules it was to follow.
    #[error("the agent's instructions could not be written: {0}")]
    Instructions(#[source] io::Error),
    #[error("the claude process no longer accepts input: {0}")]
    Input(#[source] io::Error),
    #[error("the agent's container could not be started: {0}")]
    Contained(#[from] BoxError),
}

/// The CLI's own permission modes that Phoenix offers.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PermissionMode {
    Manual,
    AcceptEdits,
    Plan,
}

impl PermissionMode {
    fn as_flag(self) -> &'static str {
        match self {
            Self::Manual => "manual",
            Self::AcceptEdits => "acceptEdits",
            Self::Plan => "plan",
        }
    }
}

/// The helper program through which the CLI reaches the permission broker.
///
/// The CLI starts it twice: as a `PreToolUse` hook that sees every tool
/// call, and as the MCP server whose tool answers permission prompts.
#[derive(Debug, Clone, Default)]
pub struct BrokerLink {
    pub program: PathBuf,
    /// How the helper finds the core. The agent's own tools inherit these
    /// too, so they must only allow asking, never answering.
    pub environment: Vec<(String, String)>,
}

#[derive(Debug, Clone)]
pub struct SessionConfig {
    /// Where the CLI sums the conversation up, in tokens; `None` leaves it to
    /// the CLI and the user's own settings of it.
    pub compact_at: Option<u32>,
    pub cwd: PathBuf,
    pub model: Option<String>,
    /// What the short names of models are to mean.
    pub newer: NewerModels,
    /// One of the efforts the CLI lists for the model.
    pub effort: Option<String>,
    pub permission_mode: PermissionMode,
    /// The CLI's own session id, to continue an earlier session.
    pub resume: Option<String>,
    /// Go on in a copy of that session under an id of its own, as far as it
    /// has come, and leave the session as it is.
    pub fork: bool,
    /// Whether the user's own settings, hooks and instructions load, as
    /// they do when the user runs the CLI directly. Off only for runs that
    /// must not depend on, or write to, the user's setup.
    pub load_user_settings: bool,
    /// Added to the CLI's own system prompt.
    pub instructions: Option<Instructions>,
    pub broker: BrokerLink,
    /// Given to the session beside `broker`.
    pub tool_servers: Vec<ToolServer>,
    /// The CLI stops by itself once it has spent this many millionths of a
    /// dollar.
    pub spending_limit_micro_usd: Option<u64>,
    /// The longest Phoenix takes to answer whether a call may run.
    pub answer_wait: Duration,
}

#[derive(Debug, Clone)]
pub struct Instructions {
    pub text: String,
    /// A folder no agent may touch; the text stays there while the CLI runs.
    pub folder: PathBuf,
}

#[derive(Debug)]
pub enum SessionOutput {
    Event(EventKind),
    /// The stream can no longer be trusted; the process has been stopped.
    Halted(StreamError),
    /// Text the CLI wrote outside its event stream, for the journal.
    Diagnostic(String),
}

pub struct ClaudeSession {
    child: Child,
    /// Where the CLI runs, if not on this computer itself.
    contained: Option<RunningBox>,
    /// The CLI and what it starts, to suspend them together; `None` where
    /// that is not possible.
    group: Option<ProcessGroup>,
    stdin: ChildStdin,
    output: mpsc::Receiver<SessionOutput>,
    agent_state: AgentState,
    answer_wait: Duration,
    /// Kept for as long as the CLI may read it.
    _instructions: Option<InstructionFile>,
}

impl ClaudeSession {
    /// Starts the CLI unless its version gate refuses.
    pub async fn start(cli: &ClaudeCli, config: &SessionConfig) -> Result<Self, AdapterError> {
        let agent_state = cli.state().await;
        if !matches!(
            agent_state,
            AgentState::Ready | AgentState::VersionUntested { .. }
        ) {
            return Err(AdapterError::NotReady(agent_state));
        }
        let instructions = written(config)?;
        let mut command = command(&Place::Here(cli), config);
        if let Some(file) = &instructions {
            command.arg("--append-system-prompt-file").arg(file.path());
        }
        Self::open(command, None, agent_state, config, instructions)
    }

    /// Starts the CLI in a container made from `place`. Its image holds a
    /// version that was tried, so the CLI is not asked for it.
    pub async fn start_in(
        docker: Docker,
        mut place: BoxConfig,
        config: &SessionConfig,
    ) -> Result<Self, AdapterError> {
        let instructions = written(config)?;
        place.instructions = instructions.as_ref().map(|file| file.path().to_owned());
        let sign_in = place.sign_in;
        let is_shut = place.rules.allowed.is_empty();
        let contained = RunningBox::start(docker, place).await?;
        let mut command = command(&Place::Contained(&contained, sign_in), config);
        if instructions.is_some() {
            command
                .arg("--append-system-prompt-file")
                .arg(contained.instructions());
        }
        // They could reach nothing, and the agent would try all the same.
        if is_shut {
            command.args(["--disallowedTools", WEB_TOOLS]);
        }
        let state = AgentState::Ready;
        Self::open(command, Some(contained), state, config, instructions)
    }

    fn open(
        mut command: Command,
        mut contained: Option<RunningBox>,
        agent_state: AgentState,
        config: &SessionConfig,
        instructions: Option<InstructionFile>,
    ) -> Result<Self, AdapterError> {
        let mut child = command.spawn().map_err(AdapterError::Spawn)?;
        let group = match child.id() {
            Some(pid) => ProcessGroup::let_go(pid).map_err(AdapterError::Spawn)?,
            None => None,
        };
        let stdin = child.stdin.take().expect("stdin is piped");
        let stdout = child.stdout.take().expect("stdout is piped");
        let stderr = child.stderr.take().expect("stderr is piped");
        let (sender, output) = mpsc::channel(OUTPUT_BUFFER);
        if let Some(notes) = contained.as_mut().and_then(RunningBox::notes) {
            tokio::spawn(forward_notes(notes, sender.clone()));
        }
        tokio::spawn(forward_events(
            stdout,
            sender.clone(),
            config.newer.clone(),
            contained.is_some(),
        ));
        tokio::spawn(forward_diagnostics(stderr, sender));
        Ok(Self {
            contained,
            group,
            child,
            stdin,
            output,
            agent_state,
            answer_wait: config.answer_wait,
            _instructions: instructions,
        })
    }

    /// `Ready`, or `VersionUntested` when the CLI is newer than tested.
    pub fn agent_state(&self) -> &AgentState {
        &self.agent_state
    }

    /// How long the CLI may stay suspended with a call that waits for its
    /// answer: that comes, at the latest, while the hook still waits.
    pub fn suspension_limit(&self) -> Duration {
        HOOK_TIMEOUT.saturating_sub(self.answer_wait)
    }

    pub async fn send_user_message(&mut self, text: &str) -> Result<(), AdapterError> {
        self.send_with_pictures(text, &[]).await
    }

    /// The same with pictures, each a PNG as base64.
    pub async fn send_with_pictures(
        &mut self,
        text: &str,
        pictures: &[String],
    ) -> Result<(), AdapterError> {
        self.write(&with_pictures(text, pictures)).await
    }

    /// Asks what fills the context; the answer comes as an event, in the
    /// middle of a turn too.
    pub async fn measure_context(&mut self) -> Result<(), AdapterError> {
        self.write(&context::request()).await
    }

    async fn write(&mut self, message: &Value) -> Result<(), AdapterError> {
        self.stdin
            .write_all(format!("{message}\n").as_bytes())
            .await
            .map_err(AdapterError::Input)
    }

    /// The next thing the CLI reported; `None` once it has exited. After a
    /// `Halted` the process is already being stopped. Safe to drop while it
    /// waits: nothing is lost.
    pub async fn next_output(&mut self) -> Option<SessionOutput> {
        let output = next_until_exit(&mut self.child, &mut self.output).await;
        if matches!(output, Some(SessionOutput::Halted(_))) {
            // Failure here means the process is already gone.
            let _ = self.child.start_kill();
        }
        output
    }

    /// Stops the process this session started and everything it started,
    /// suspended or not; a process that has already exited is left alone.
    pub async fn stop(&mut self) {
        if let Some(group) = &self.group {
            // Failure here means the processes are already gone.
            let _ = group.terminate();
        }
        // Failure here means the process is already gone.
        let _ = self.child.kill().await;
        // Ends what still runs in there.
        self.contained = None;
    }

    /// The CLI's process; `None` once it has exited, and for one in a
    /// container, whose processes are not this computer's.
    pub fn process_id(&self) -> Option<u32> {
        self.child.id().filter(|_| self.contained.is_none())
    }

    /// Suspends the CLI and every process it started, until `resume`.
    pub fn suspend(&self) -> io::Result<()> {
        match &self.contained {
            Some(contained) => contained.suspend(),
            None => self.group()?.suspend(),
        }
    }

    pub fn resume(&self) -> io::Result<()> {
        match &self.contained {
            Some(contained) => contained.resume(),
            None => self.group()?.resume(),
        }
    }

    fn group(&self) -> io::Result<&ProcessGroup> {
        self.group.as_ref().ok_or_else(|| {
            io::Error::new(
                io::ErrorKind::Unsupported,
                "this CLI's processes cannot be suspended here",
            )
        })
    }
}

/// Passed inline so that nothing is written to the user's settings file.
/// Inline settings win over the files the CLI loads, so a settings file in
/// the project, which an agent may write, cannot switch the hook off.
fn settings(hook_command: &str, compact_at: Option<u32>) -> Value {
    let mut settings = json!({
        "disableAllHooks": false,
        "hooks": { "PreToolUse": [{
            "matcher": "*",
            "hooks": [{ "type": "command", "command": hook_command, "timeout": HOOK_TIMEOUT.as_secs() }]
        }]},
    });
    if let Some(tokens) = compact_at {
        settings["autoCompactWindow"] = json!(tokens);
    }
    settings
}

/// Where the CLI runs.
enum Place<'a> {
    Here(&'a ClaudeCli),
    Contained(&'a RunningBox, SignIn),
}

impl Place<'_> {
    fn helper(&self, broker: &BrokerLink) -> HelperCommand {
        match self {
            Self::Here(_) => HelperCommand {
                program: broker.program.display().to_string(),
                leading: Vec::new(),
            },
            // The one in there only passes on what is said.
            Self::Contained(..) => {
                let (program, script) = RunningBox::helper();
                HelperCommand {
                    program: program.to_owned(),
                    leading: vec![script.to_owned()],
                }
            }
        }
    }

    fn command(&self, config: &SessionConfig) -> Command {
        let mut environment = config.newer.environment();
        environment.push((steps::ENABLED.0.to_owned(), steps::ENABLED.1.to_owned()));
        match self {
            Self::Here(cli) => {
                let mut command = Command::new(cli.program());
                command
                    .current_dir(&config.cwd)
                    .envs(environment)
                    .envs(config.broker.environment.iter().cloned());
                command
            }
            Self::Contained(contained, sign_in) => {
                environment.extend(contained_environment(*sign_in));
                Command::from(contained.command("claude", &environment))
            }
        }
    }
}

/// What the CLI in a container is told besides. Nothing in it is a secret.
fn contained_environment(sign_in: SignIn) -> Vec<(String, String)> {
    let mut told = vec![
        // Its files cannot be written to, and what it reports goes nowhere.
        ("DISABLE_AUTOUPDATER", "1"),
        ("CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC", "1"),
    ];
    if sign_in == SignIn::Key {
        told.push(("ANTHROPIC_BASE_URL", RunningBox::way_out()));
        told.push(("ANTHROPIC_API_KEY", NO_KEY));
    }
    told.into_iter()
        .map(|(name, value)| (name.to_owned(), value.to_owned()))
        .collect()
}

fn written(config: &SessionConfig) -> Result<Option<InstructionFile>, AdapterError> {
    config
        .instructions
        .as_ref()
        .map(|given| InstructionFile::write(&given.folder, &given.text))
        .transpose()
        .map_err(AdapterError::Instructions)
}

fn command(place: &Place, config: &SessionConfig) -> Command {
    let helper = place.helper(&config.broker);
    let mcp_config = mcp_config(&helper, &config.tool_servers);
    // The CLI blocks a call only on exit code 2. After any other failure, a
    // missing helper included, its own rules would decide.
    let hook_command = format!("{} || exit 2", shell_command(&helper, &["hook".to_owned()]));
    let settings = settings(&hook_command, config.compact_at);

    let mut command = place.command(config);
    command
        .args(["-p", "--verbose"])
        .args([
            "--input-format",
            "stream-json",
            "--output-format",
            "stream-json",
            "--include-partial-messages",
        ])
        .args(["--permission-mode", config.permission_mode.as_flag()])
        .args(["--mcp-config", &mcp_config.to_string()])
        .args([
            "--permission-prompt-tool",
            &format!("mcp__{BROKER_SERVER}__{APPROVE_TOOL}"),
        ])
        .args(["--settings", &settings.to_string()]);
    if let Some(model) = config.model.as_deref().filter(|id| *id != DEFAULT_MODEL) {
        command.args(["--model", model]);
    }
    if let Some(effort) = &config.effort {
        command.args(["--effort", effort]);
    }
    if let Some(limit) = config.spending_limit_micro_usd {
        command.args(["--max-budget-usd", &in_dollars(limit)]);
    }
    if let Some(session) = &config.resume {
        command.args(["--resume", session]);
        if config.fork {
            command.arg("--fork-session");
        }
    }
    // In a container the user's are not there; what is, an agent wrote.
    if !config.load_user_settings || matches!(place, Place::Contained(..)) {
        command.args(["--setting-sources", "project"]);
    }
    command
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true);
    // So "pause all" can suspend everything it starts.
    ProcessGroup::hold_back(command.as_std_mut());
    command
}

/// Written out: the CLI is not handed a number that was rounded.
fn in_dollars(micro_usd: u64) -> String {
    format!("{}.{:06}", micro_usd / MICROS, micro_usd % MICROS)
}

async fn forward_events(
    stdout: impl AsyncRead + Unpin,
    sender: mpsc::Sender<SessionOutput>,
    newer: NewerModels,
    is_contained: bool,
) {
    let mut translator = StreamTranslator::new();
    let mut lines = OutputLines::of(stdout);
    while let Some(line) = lines.next().await {
        newer.note_refusal(&line);
        let outputs = match translator.translate(&line) {
            Ok(events) => events
                .into_iter()
                .map(|event| if is_contained { as_here(event) } else { event })
                .map(SessionOutput::Event)
                .collect(),
            // Not part of the event stream; worth a journal line, nothing more.
            Err(StreamError::Malformed(_)) => vec![SessionOutput::Diagnostic(line)],
            Err(halt) => {
                // The receiver stops the process when it sees this.
                let _ = sender.send(SessionOutput::Halted(halt)).await;
                return;
            }
        };
        for output in outputs {
            if sender.send(output).await.is_err() {
                return;
            }
        }
    }
}

/// The event with its places as they are on this computer.
fn as_here(mut event: EventKind) -> EventKind {
    match &mut event {
        EventKind::SessionStarted { cwd, .. } => *cwd = outside(cwd),
        EventKind::ToolStarted { input, .. } => {
            for name in PATHS {
                if let Some(Value::String(path)) = input.get_mut(name) {
                    *path = outside(path);
                }
            }
        }
        _ => {}
    }
    event
}

async fn forward_notes(
    mut notes: mpsc::UnboundedReceiver<Note>,
    sender: mpsc::Sender<SessionOutput>,
) {
    while let Some(Note::Refused(place)) = notes.recv().await {
        let line = format!("the container was not let out to {place}");
        if sender.send(SessionOutput::Diagnostic(line)).await.is_err() {
            return;
        }
    }
}

async fn forward_diagnostics(stderr: impl AsyncRead + Unpin, sender: mpsc::Sender<SessionOutput>) {
    let mut lines = OutputLines::of(stderr);
    while let Some(line) = lines.next().await {
        if sender.send(SessionOutput::Diagnostic(line)).await.is_err() {
            return;
        }
    }
}

/// A user's message as the CLI reads it, the pictures before the words. Words
/// alone stay a plain text, in which the CLI knows its own commands.
fn with_pictures(text: &str, pictures: &[String]) -> Value {
    if pictures.is_empty() {
        return json!({ "type": "user", "message": { "role": "user", "content": text } });
    }
    let mut content: Vec<Value> = pictures
        .iter()
        .map(|png| {
            json!({
                "type": "image",
                "source": { "type": "base64", "media_type": "image/png", "data": png },
            })
        })
        .collect();
    content.push(json!({ "type": "text", "text": text }));
    json!({ "type": "user", "message": { "role": "user", "content": content } })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pictures_stand_before_the_words_they_go_with() {
        let message = with_pictures("bu ne?", &["AAA=".to_owned()]);

        assert_eq!(
            message["message"]["content"],
            json!([
                { "type": "image", "source": {
                    "type": "base64", "media_type": "image/png", "data": "AAA=",
                } },
                { "type": "text", "text": "bu ne?" },
            ])
        );
        assert_eq!(message["message"]["role"], "user");
        let words = with_pictures("/compact", &[]);
        assert_eq!(words["message"]["content"], "/compact");
    }

    #[cfg(windows)]
    #[test]
    fn places_in_a_container_are_told_as_they_are_here() {
        let started = |path: &str| EventKind::ToolStarted {
            tool_use_id: "1".to_owned(),
            tool: "Write".to_owned(),
            input: json!({ "file_path": path, "content": "/c/work" }),
        };
        assert_eq!(as_here(started("/c/work/a.txt")), started(r"C:\work\a.txt"));
        assert_eq!(as_here(started("a.txt")), started("a.txt"));
    }

    #[test]
    fn cli_in_a_container_is_told_where_its_model_is_and_no_key() {
        let told = contained_environment(SignIn::Key);
        let value = |name: &str| {
            let found = told.iter().find(|(known, _)| known == name);
            found.map(|(_, value)| value.as_str())
        };
        assert_eq!(value("ANTHROPIC_BASE_URL"), Some(RunningBox::way_out()));
        assert_eq!(value("ANTHROPIC_API_KEY"), Some(NO_KEY));
        // With a sign-in of its own a key would come before it.
        let own = contained_environment(SignIn::Own);
        assert!(own.iter().all(|(name, _)| !name.starts_with("ANTHROPIC_")));
    }

    #[test]
    fn spending_limit_is_written_in_dollars_to_the_last_millionth() {
        assert_eq!(in_dollars(2_000_000), "2.000000");
        assert_eq!(in_dollars(1_500_001), "1.500001");
        assert_eq!(in_dollars(10), "0.000010");
    }

    #[test]
    fn point_to_sum_up_at_is_given_only_when_the_user_picked_one() {
        let given = settings("sor", Some(200_000));
        assert_eq!(given["autoCompactWindow"], 200_000);
        assert_eq!(given["disableAllHooks"], false);

        let left = settings("sor", None);
        assert!(left.get("autoCompactWindow").is_none());
    }
}
