//! One running `codex app-server` process: started on a thread with the
//! chosen approval policy, fed user messages, read as normalised events.
//! Every approval it asks for is handed out and answered by the caller.

use crate::cli::CodexCli;
use crate::protocol::{
    ApprovalRequest, ClientTool, Conversation, Inbound, StreamError, ThreadFork, ThreadSettings,
    ToolRequest,
};
use crate::servers::GivenServer;
use phoenix_platform::{ProcessGroup, next_until_exit};
use phoenix_protocol::{AgentKind, AgentState, EventKind};
use serde_json::Value;
use std::io;
use std::path::PathBuf;
use std::process::Stdio;
use std::sync::{Arc, Mutex, MutexGuard};
use tokio::io::{AsyncBufReadExt, AsyncRead, AsyncWrite, AsyncWriteExt, BufReader};
use tokio::process::{Child, Command};
use tokio::sync::mpsc;

const OUTPUT_BUFFER: usize = 256;

#[derive(Debug, thiserror::Error)]
pub enum AdapterError {
    /// The CLI is missing or too old; no process was started.
    #[error("the codex CLI cannot be driven: {0:?}")]
    NotReady(AgentState),
    #[error("the codex process could not be started: {0}")]
    Spawn(#[source] io::Error),
    #[error("the codex process no longer accepts input")]
    Input,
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
        command
            .arg("app-server")
            .current_dir(&config.cwd)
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
        ));
        tokio::spawn(forward_diagnostics(stderr, sender));
        Ok(Self {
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
    }

    /// The CLI's process; `None` once it has exited.
    pub fn process_id(&self) -> Option<u32> {
        self.child.id()
    }

    /// Suspends the CLI and every process it started, until `resume`.
    pub fn suspend(&self) -> io::Result<()> {
        self.group()?.suspend()
    }

    pub fn resume(&self) -> io::Result<()> {
        self.group()?.resume()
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
) {
    let mut lines = BufReader::new(stdout).lines();
    while let Ok(Some(line)) = lines.next_line().await {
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
                Inbound::Event(event) => SessionOutput::Event(event),
                Inbound::Approval(request) => SessionOutput::Approval(PendingApproval {
                    request,
                    outgoing: Some(outgoing.clone()),
                }),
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
    let mut lines = BufReader::new(stderr).lines();
    while let Ok(Some(line)) = lines.next_line().await {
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
