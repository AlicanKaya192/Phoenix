//! One running `agy acp` process: started behind the gate, fed user
//! messages, read as normalised events. Every approval it asks for is
//! handed out and answered by the caller.

use crate::cli::GeminiCli;
use crate::gate::{Gate, GateError};
use crate::protocol::{ApprovalRequest, Conversation, Inbound, StreamError};
use phoenix_platform::{ProcessGroup, next_until_exit};
use phoenix_protocol::{AgentKind, AgentState, EventKind};
use serde_json::Value;
use std::env;
use std::io;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::{Arc, Mutex, MutexGuard};
use tokio::io::{AsyncBufReadExt, AsyncRead, AsyncWrite, AsyncWriteExt, BufReader};
use tokio::process::{Child, Command};
use tokio::sync::mpsc;

const OUTPUT_BUFFER: usize = 256;

#[derive(Debug, thiserror::Error)]
pub enum AdapterError {
    /// The CLI is missing, too old or signed out; no process was started.
    #[error("the Gemini CLI cannot be driven: {0:?}")]
    NotReady(AgentState),
    #[error(transparent)]
    Gate(#[from] GateError),
    #[error("the Gemini CLI could not be started: {0}")]
    Spawn(#[source] io::Error),
    #[error("the Gemini CLI no longer accepts input")]
    Input,
}

/// An MCP server the user gave to every agent.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GivenServer {
    pub name: String,
    pub reach: ServerReach,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ServerReach {
    /// Phoenix's helper stands in for it and asks the core what to run.
    Helper(Helper),
    /// The CLI connects to it itself.
    Address { url: String },
}

/// Phoenix's helper, which gives the agent Phoenix's own tools or stands in
/// for a server of the user. It asks the core, and holds nothing itself.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Helper {
    pub program: PathBuf,
    pub arguments: Vec<String>,
    /// How it finds the core and the session it stands for.
    pub environment: Vec<(String, String)>,
}

#[derive(Debug, Clone)]
pub struct SessionConfig {
    pub cwd: PathBuf,
    /// Where the CLI's settings are written and the folder it starts in is;
    /// closed to agents.
    pub policy_folder: PathBuf,
    /// The model to ask for; `None` leaves the choice to the CLI.
    pub model: Option<String>,
    /// One of the thinking levels the CLI lists for the model.
    pub effort: Option<String>,
    /// The session to continue; `None` starts a new one.
    pub resume: Option<String>,
    /// The user's rules, told with the first message.
    pub instructions: Option<String>,
    pub helper: Option<Helper>,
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

#[derive(Debug)]
pub enum SessionOutput {
    Event(EventKind),
    /// All of the reply so far.
    Typing(String),
    Approval(PendingApproval),
    /// The stream can no longer be trusted; the process has been stopped.
    Halted(StreamError),
    /// Text the CLI wrote outside its protocol, for the journal.
    Diagnostic(String),
}

/// The CLI with everything it starts.
pub(crate) struct Process {
    child: Child,
    /// To suspend them together; `None` where that is not possible.
    group: Option<ProcessGroup>,
}

impl Process {
    /// Starts the CLI behind the gate, which says where.
    pub fn start(cli: &GeminiCli, policy_folder: &Path) -> Result<(Self, Gate), AdapterError> {
        let gate = Gate::lay(policy_folder, env::home_dir().as_deref())?;
        let mut command = Command::new(cli.program());
        command
            .args(&gate.arguments)
            .current_dir(&gate.opened_in)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .kill_on_drop(true);
        // So "pause all" can suspend everything it starts.
        ProcessGroup::hold_back(command.as_std_mut());
        let child = command.spawn().map_err(AdapterError::Spawn)?;
        let group = match child.id() {
            Some(pid) => ProcessGroup::let_go(pid).map_err(AdapterError::Spawn)?,
            None => None,
        };
        Ok((Self { child, group }, gate))
    }

    pub fn child(&mut self) -> &mut Child {
        &mut self.child
    }

    /// Stops all of it, suspended or not.
    pub async fn stop(&mut self) {
        if let Some(group) = &self.group {
            // Failure here means the processes are already gone.
            let _ = group.terminate();
        }
        let _ = self.child.kill().await;
    }
}

pub struct GeminiSession {
    process: Process,
    conversation: Arc<Mutex<Conversation>>,
    outgoing: mpsc::UnboundedSender<Value>,
    output: mpsc::Receiver<SessionOutput>,
    agent_state: AgentState,
}

impl GeminiSession {
    /// Starts the CLI unless its state or the gate refuses, and opens the
    /// conversation. A newer version than tested is reported first.
    pub async fn start(cli: &GeminiCli, config: &SessionConfig) -> Result<Self, AdapterError> {
        let agent_state = cli.state().await;
        if !matches!(
            agent_state,
            AgentState::Ready | AgentState::VersionUntested { .. }
        ) {
            return Err(AdapterError::NotReady(agent_state));
        }
        let (mut process, gate) = Process::start(cli, &config.policy_folder)?;
        let child = process.child();
        let stdin = child.stdin.take().expect("stdin is piped");
        let stdout = child.stdout.take().expect("stdout is piped");
        let stderr = child.stderr.take().expect("stderr is piped");

        let (sender, output) = mpsc::channel(OUTPUT_BUFFER);
        if agent_state != AgentState::Ready {
            let warning = EventKind::AgentStateChanged {
                agent: AgentKind::Gemini,
                state: agent_state.clone(),
            };
            // The channel is new and empty, so this cannot fail.
            let _ = sender.try_send(SessionOutput::Event(warning));
        }
        let (outgoing, to_write) = mpsc::unbounded_channel();
        let conversation = Conversation::new(config.cwd.clone(), gate.opened_in, gate.home)
            .with_helper(config.helper.as_ref())
            .with_servers(&config.servers)
            .with_model(config.model.clone())
            .with_effort(config.effort.clone())
            .with_resume(config.resume.clone())
            .with_instructions(config.instructions.clone());
        // The writer is not running yet; the channel keeps the message.
        let _ = outgoing.send(conversation.opening());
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
            process,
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

    /// Starts a turn with `text`; before the session exists, or while a turn
    /// runs, it waits.
    pub fn send_user_message(&mut self, text: &str) -> Result<(), AdapterError> {
        self.send_with_pictures(text, &[])
    }

    /// The same with pictures, each a PNG as base64.
    pub fn send_with_pictures(
        &mut self,
        text: &str,
        pictures: &[String],
    ) -> Result<(), AdapterError> {
        let message = lock(&self.conversation).message_with_pictures(text, pictures);
        match message {
            Some(message) => self.outgoing.send(message).map_err(|_| AdapterError::Input),
            None => Ok(()),
        }
    }

    /// The next thing the CLI reported; `None` once it has exited. After a
    /// `Halted` the process is already being stopped. Safe to drop while it
    /// waits: nothing is lost.
    pub async fn next_output(&mut self) -> Option<SessionOutput> {
        let output = next_until_exit(&mut self.process.child, &mut self.output).await;
        if matches!(output, Some(SessionOutput::Halted(_))) {
            self.process.stop().await;
        }
        output
    }

    /// Stops the process this session started and everything it started,
    /// suspended or not; a process that has already exited is left alone.
    pub async fn stop(&mut self) {
        self.process.stop().await;
    }

    /// The CLI's process; `None` once it has exited.
    pub fn process_id(&self) -> Option<u32> {
        self.process.child.id()
    }

    /// Suspends the CLI and every process it started, until `resume`.
    pub fn suspend(&self) -> io::Result<()> {
        self.group()?.suspend()
    }

    pub fn resume(&self) -> io::Result<()> {
        self.group()?.resume()
    }

    fn group(&self) -> io::Result<&ProcessGroup> {
        self.process.group.as_ref().ok_or_else(|| {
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
                Inbound::Typing(text) => SessionOutput::Typing(text),
                Inbound::Approval(request) => SessionOutput::Approval(PendingApproval {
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
