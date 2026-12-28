//! One running `codex app-server` process: started on a thread with the
//! chosen approval policy, fed user messages, read as normalised events.
//! Every approval it asks for is handed out and answered by the caller.

use crate::cli::CodexCli;
use crate::protocol::{
    ApprovalRequest, ClientTool, Conversation, Inbound, Sandbox, StreamError, ThreadFork,
    ThreadSettings, ToolRequest,
};
use crate::servers::GivenServer;
use phoenix_box::{BoxConfig, BoxError, Docker, Note, RunningBox, SignIn, outside};
use phoenix_platform::{OutputLines, ProcessGroup, next_until_exit};
use phoenix_protocol::{AgentKind, AgentState, EventKind};
use serde_json::Value;
use std::io;
use std::path::PathBuf;
use std::process::Stdio;
use std::sync::{Arc, Mutex, MutexGuard};
use tokio::io::{AsyncRead, AsyncWrite, AsyncWriteExt};
use tokio::process::{Child, Command};
use tokio::sync::mpsc;

const OUTPUT_BUFFER: usize = 256;
/// Where the CLI in a container finds what stands for its key.
const KEY_VARIABLE: &str = "OPENAI_API_KEY";
/// The real one is put in on the way.
const NO_KEY: &str = "outside";

#[derive(Debug, thiserror::Error)]
pub enum AdapterError {
    /// The CLI is missing or too old; no process was started.
    #[error("the codex CLI cannot be driven: {0:?}")]
    NotReady(AgentState),
    #[error("the codex process could not be started: {0}")]
    Spawn(#[source] io::Error),
    #[error("the codex process no longer accepts input")]
    Input,
    #[error("the agent's container could not be started: {0}")]
    Contained(#[from] BoxError),
}

#[derive(Debug, Clone)]
pub struct SessionConfig {
    /// Where the CLI sums the thread up, in tokens; `None` leaves it to the CLI.
    pub compact_at: Option<u32>,
    pub cwd: PathBuf,
    pub thread: ThreadSettings,
    /// The model to ask for; `None` leaves the choice to the CLI.
    pub model: Option<String>,
    /// One of the efforts the app server lists for the model.
    pub effort: Option<String>,
    /// The thread to continue; `None` starts a new one.
    pub resume: Option<String>,
    /// The thread to branch off; stands in place of `resume`.
    pub fork: Option<ThreadFork>,
    /// Added to the CLI's own instructions.
    pub instructions: Option<String>,
    /// Phoenix's own tools for the model.
    pub tools: Vec<ClientTool>,
    /// The MCP servers the user gave to every agent.
    pub servers: Vec<GivenServer>,
}

/// An approval the CLI is waiting for. Dropping it unanswered declines it,
/// so a request nobody handles never lets the call run.
#[derive(Debug)]
pub struct PendingApproval {
    request: ApprovalRequest,
    outgoing: Option<mpsc::UnboundedSender<Value>>,
}

impl PendingApproval {
    pub fn tool_use_id(&self) -> &str {
        &self.request.tool_use_id
    }

    pub fn tool(&self) -> &str {
        &self.request.tool
    }

    pub fn input(&self) -> &Value {
        &self.request.input
    }

    pub fn answer(mut self, allow: bool) {
        self.send(allow);
    }

    fn send(&mut self, allow: bool) {
        if let Some(outgoing) = self.outgoing.take() {
            // A closed channel means the process is gone and runs nothing.
            let _ = outgoing.send(self.request.reply(allow));
        }
    }
}

impl Drop for PendingApproval {
    fn drop(&mut self) {
        self.send(false);
    }
}

/// A call of one of Phoenix's own tools. Dropping it unanswered tells the
/// model that nothing was done.
#[derive(Debug)]
pub struct PendingToolCall {
    request: ToolRequest,
    outgoing: Option<mpsc::UnboundedSender<Value>>,
}

impl PendingToolCall {
    pub fn tool(&self) -> &'static str {
        self.request.tool
    }

    pub fn input(&self) -> &Value {
        &self.request.input
    }

    /// `picture` is a PNG in base64.
    pub fn answer(mut self, done: bool, text: &str, picture: Option<&str>) {
        self.send(done, text, picture);
    }

    fn send(&mut self, done: bool, text: &str, picture: Option<&str>) {
        if let Some(outgoing) = self.outgoing.take() {
            // A closed channel means the process is gone.
            let _ = outgoing.send(self.request.reply(done, text, picture));
        }
    }
}

impl Drop for PendingToolCall {
    fn drop(&mut self) {
        self.send(false, "Phoenix could not answer this call.", None);
    }
}

#[derive(Debug)]
pub enum SessionOutput {
    Event(EventKind),
    Approval(PendingApproval),
    ToolCall(PendingToolCall),
    /// The stream can no longer be trusted; the process has been stopped.
    Halted(StreamError),
    /// Text the CLI wrote outside its protocol, for the journal.
    Diagnostic(String),
}

pub struct CodexSession {
    child: Child,
    /// Where the CLI runs, if not on this computer itself.
    contained: Option<RunningBox>,
    /// The CLI and what it starts, to suspend them together; `None` where
    /// that is not possible.
    group: Option<ProcessGroup>,
    conversation: Arc<Mutex<Conversation>>,
    outgoing: mpsc::UnboundedSender<Value>,
    output: mpsc::Receiver<SessionOutput>,
    agent_state: AgentState,
}

impl CodexSession {
    /// Starts the app server unless the version gate refuses, and opens
    /// the conversation. A newer version than tested is reported first.
    pub async fn start(cli: &CodexCli, config: &SessionConfig) -> Result<Self, AdapterError> {
        let agent_state = cli.state().await;
        if !matches!(
            agent_state,
            AgentState::Ready | AgentState::VersionUntested { .. }
        ) {
            return Err(AdapterError::NotReady(agent_state));
        }
        let mut command = Command::new(cli.program());
        command.arg("app-server").current_dir(&config.cwd);
        Self::open(command, None, agent_state, config)
    }

    /// Starts the app server in a container made from `place`. Its image
    /// holds a version that was tried, so the CLI is not asked for it.
    pub async fn start_in(
        docker: Docker,
        place: BoxConfig,
        config: &SessionConfig,
    ) -> Result<Self, AdapterError> {
        let settings = contained_settings(place.sign_in, place.rules.allowed.is_empty());
        let contained = RunningBox::start(docker, place).await?;
        let key = (KEY_VARIABLE.to_owned(), NO_KEY.to_owned());
        let mut command = Command::from(contained.command("codex", &[key]));
        for setting in settings {
            command.args(["--config", &setting]);
        }
        command.arg("app-server");
        let mut config = config.clone();
        config.cwd = contained.folder().into();
        // The container is what holds it; the CLI's own needs more than one
        // allows.
        config.thread.sandbox = Sandbox::DangerFullAccess;
        Self::open(command, Some(contained), AgentState::Ready, &config)
    }

    fn open(
        mut command: Command,
        mut contained: Option<RunningBox>,
        agent_state: AgentState,
        config: &SessionConfig,
    ) -> Result<Self, AdapterError> {
        command
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .kill_on_drop(true);
        // So "pause all" can suspend everything it starts.
        ProcessGroup::hold_back(command.as_std_mut());
        let mut child = command.spawn().map_err(AdapterError::Spawn)?;
        let group = match child.id() {
            Some(pid) => ProcessGroup::let_go(pid).map_err(AdapterError::Spawn)?,
            None => None,
        };
        let stdin = child.stdin.take().expect("stdin is piped");
        let stdout = child.stdout.take().expect("stdout is piped");
        let stderr = child.stderr.take().expect("stderr is piped");

        let (sender, output) = mpsc::channel(OUTPUT_BUFFER);
        if agent_state != AgentState::Ready {
            let warning = EventKind::AgentStateChanged {
                agent: AgentKind::Codex,
                state: agent_state.clone(),
            };
            // The channel is new and empty, so this cannot fail.
            let _ = sender.try_send(SessionOutput::Event(warning));
        }
        let (outgoing, to_write) = mpsc::unbounded_channel();
        let mut conversation = Conversation::new(config.cwd.clone(), config.thread)
            .with_model(config.model.clone())
            .with_effort(config.effort.clone())
            .with_compact_at(config.compact_at)
            .with_resume(config.resume.clone())
            .with_fork(config.fork.clone())
            .with_instructions(config.instructions.clone())
            .with_tools(config.tools.clone())
            .with_servers(config.servers.clone());
        for message in conversation.opening() {
            // The writer is not running yet; the channel keeps the message.
            let _ = outgoing.send(message);
        }
        let conversation = Arc::new(Mutex::new(conversation));
        tokio::spawn(write_messages(stdin, to_write));
        tokio::spawn(read_messages(
            stdout,
            Arc::clone(&conversation),
            outgoing.clone(),
            sender.clone(),
            contained.is_some(),
        ));
        if let Some(notes) = contained.as_mut().and_then(RunningBox::notes) {
            tokio::spawn(forward_notes(notes, sender.clone()));
        }
        tokio::spawn(forward_diagnostics(stderr, sender));
        Ok(Self {
            contained,
            group,
            child,
            conversation,
            outgoing,
            output,
            agent_state,
        })
    }

    /// `Ready`, or `VersionUntested` when the CLI is newer than tested.
    pub fn agent_state(&self) -> &AgentState {
        &self.agent_state
    }

    /// Starts a turn with `text`; before the thread exists it waits for it.
    pub fn send_user_message(&mut self, text: &str) -> Result<(), AdapterError> {
        let messages = lock(&self.conversation).user_message(text);
        self.send(messages)
    }

    /// The same with pictures, each a PNG as base64.
    pub fn send_with_pictures(
        &mut self,
        text: &str,
        pictures: &[String],
    ) -> Result<(), AdapterError> {
        let messages = lock(&self.conversation).message_with_pictures(text, pictures);
        self.send(messages)
    }

    /// Has the CLI sum the conversation up, in a turn of its own.
    pub fn compact(&mut self) -> Result<(), AdapterError> {
        let messages = lock(&self.conversation).compact();
        self.send(messages)
    }

    fn send(&self, messages: Vec<Value>) -> Result<(), AdapterError> {
        for message in messages {
            self.outgoing
                .send(message)
                .map_err(|_| AdapterError::Input)?;
        }
        Ok(())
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

/// What the CLI in a container is told besides: where its model is, unless it
/// is signed in by itself, and that it searches nothing while it may go
/// nowhere.
fn contained_settings(sign_in: SignIn, is_shut: bool) -> Vec<String> {
    let mut settings = Vec::new();
    if sign_in == SignIn::Key {
        let base = RunningBox::way_out();
        settings.push("model_provider=\"phoenix\"".to_owned());
        settings.push(format!(
            "model_providers.phoenix={{name=\"OpenAI\",base_url=\"{base}/v1\",\
             wire_api=\"responses\",env_key=\"{KEY_VARIABLE}\"}}"
        ));
    }
    if is_shut {
        settings.push("web_search=\"disabled\"".to_owned());
    }
    settings
}

/// The event with its places as they are on this computer.
fn as_here(mut event: EventKind) -> EventKind {
    match &mut event {
        EventKind::SessionStarted { cwd, .. } => *cwd = outside(cwd),
        EventKind::ToolStarted { input, .. } => name_here(input),
        _ => {}
    }
    event
}

/// The same for what a call is about.
fn name_here(input: &mut Value) {
    let here = |place: &mut Value| {
        if let Value::String(path) = place {
            *path = outside(path);
        }
    };
    if let Some(cwd) = input.get_mut("cwd") {
        here(cwd);
    }
    let changes = input.get_mut("changes").and_then(Value::as_array_mut);
    for change in changes.into_iter().flatten() {
        if let Some(path) = change.get_mut("path") {
            here(path);
        }
    }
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

async fn write_messages(
    mut stdin: impl AsyncWrite + Unpin,
    mut messages: mpsc::UnboundedReceiver<Value>,
) {
    while let Some(message) = messages.recv().await {
        let line = format!("{message}\n");
        if stdin.write_all(line.as_bytes()).await.is_err() || stdin.flush().await.is_err() {
            return;
        }
    }
}

async fn read_messages(
    stdout: impl AsyncRead + Unpin,
    conversation: Arc<Mutex<Conversation>>,
    outgoing: mpsc::UnboundedSender<Value>,
    sender: mpsc::Sender<SessionOutput>,
    is_contained: bool,
) {
    let mut lines = OutputLines::of(stdout);
    while let Some(line) = lines.next().await {
        let received = lock(&conversation).receive(&line);
        let step = match received {
            Ok(step) => step,
            // Not part of the protocol; worth a journal line, nothing more.
            Err(_) => {
                if sender.send(SessionOutput::Diagnostic(line)).await.is_err() {
                    return;
                }
                continue;
            }
        };
        for message in step.outgoing {
            // A closed channel means the process is gone.
            let _ = outgoing.send(message);
        }
        for inbound in step.inbound {
            let output = match inbound {
                Inbound::Event(event) if is_contained => SessionOutput::Event(as_here(event)),
                Inbound::Event(event) => SessionOutput::Event(event),
                Inbound::Approval(mut request) => {
                    if is_contained {
                        name_here(&mut request.input);
                    }
                    SessionOutput::Approval(PendingApproval {
                        request,
                        outgoing: Some(outgoing.clone()),
                    })
                }
                Inbound::ToolCall(request) => SessionOutput::ToolCall(PendingToolCall {
                    request,
                    outgoing: Some(outgoing.clone()),
                }),
                Inbound::Diagnostic(text) => SessionOutput::Diagnostic(text),
            };
            if sender.send(output).await.is_err() {
                return;
            }
        }
        if let Some(halt) = step.halt {
            // The receiver stops the process when it sees this.
            let _ = sender.send(SessionOutput::Halted(halt)).await;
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

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[cfg(windows)]
    #[test]
    fn places_in_a_container_are_told_as_they_are_here() {
        let mut input = json!({
            "command": "cat /c/work/a.txt",
            "cwd": "/c/work",
            "changes": [{ "path": "/c/work/b.txt", "diff": "/c/work" }],
        });

        name_here(&mut input);

        assert_eq!(
            input,
            json!({
                "command": "cat /c/work/a.txt",
                "cwd": r"C:\work",
                "changes": [{ "path": r"C:\work\b.txt", "diff": "/c/work" }],
            })
        );
    }

    #[test]
    fn cli_in_a_container_is_told_where_its_model_is() {
        let settings = contained_settings(SignIn::Key, true).join("\n");
        assert!(settings.contains("base_url=\"http://127.0.0.1:8790/v1\""));
        assert!(settings.contains("web_search=\"disabled\""));
        assert!(contained_settings(SignIn::Own, false).is_empty());
    }
}
