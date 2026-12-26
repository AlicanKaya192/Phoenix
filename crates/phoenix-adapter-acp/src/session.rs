//! One running agent of a plugin: fed user messages, read as normalised
//! events. Every approval it asks for is handed out and answered by the
//! caller.

use crate::protocol::{ApprovalRequest, Conversation, Inbound, StreamError};
use phoenix_platform::{
    OutputLines, ProcessGroup, ProgramError, next_until_exit, program as program_of,
};
use phoenix_protocol::{EventKind, SecretText};
use serde_json::Value;
use std::collections::BTreeMap;
use std::io;
use std::path::Path;
use std::process::Stdio;
use std::sync::{Arc, Mutex, MutexGuard};
use tokio::io::{AsyncRead, AsyncWrite, AsyncWriteExt};
use tokio::process::{Child, Command};
use tokio::sync::mpsc;

const OUTPUT_BUFFER: usize = 256;

#[derive(Debug, thiserror::Error)]
pub enum AdapterError {
    #[error("the plugin's agent cannot be started: {0:?}")]
    NotFound(ProgramError),
    #[error("the plugin's agent could not be started: {0}")]
    Spawn(#[source] io::Error),
    #[error("the plugin's agent no longer accepts input")]
    Input,
}

/// The agent a plugin brought, as the core lets it start.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AcpProgram {
    /// The plugin's id, by which the user chose it.
    pub plugin: String,
    pub command: String,
    pub args: Vec<String>,
    pub environment: BTreeMap<String, SecretText>,
}

/// An approval the agent is waiting for. Dropping it unanswered declines it,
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
    /// Text the agent wrote outside its protocol, for the journal.
    Diagnostic(String),
}

/// The agent with everything it starts.
struct Process {
    child: Child,
    /// To suspend them together; `None` where that is not possible.
    group: Option<ProcessGroup>,
}

impl Process {
    fn start(program: &AcpProgram, cwd: &Path) -> Result<Self, AdapterError> {
        let command = program_of(&program.command, &program.args);
        let mut command = Command::from(command.map_err(AdapterError::NotFound)?);
        command
            .envs(
                program
                    .environment
                    .iter()
                    .map(|(name, value)| (name, &value.0)),
            )
            .current_dir(cwd)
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
        Ok(Self { child, group })
    }

    /// Stops all of it, suspended or not.
    async fn stop(&mut self) {
        if let Some(group) = &self.group {
            // Failure here means the processes are already gone.
            let _ = group.terminate();
        }
        let _ = self.child.kill().await;
    }
}

pub struct AcpSession {
    process: Process,
    conversation: Arc<Mutex<Conversation>>,
    outgoing: mpsc::UnboundedSender<Value>,
    output: mpsc::Receiver<SessionOutput>,
}

impl AcpSession {
    /// Starts the program in `cwd` and opens the conversation, or goes on with
    /// `resume`. `instructions` are told with the first message.
    pub fn start(
        program: &AcpProgram,
        cwd: &Path,
        resume: Option<String>,
        instructions: Option<String>,
    ) -> Result<Self, AdapterError> {
        let mut process = Process::start(program, cwd)?;
        let child = &mut process.child;
        let stdin = child.stdin.take().expect("stdin is piped");
        let stdout = child.stdout.take().expect("stdout is piped");
        let stderr = child.stderr.take().expect("stderr is piped");

        let (sender, output) = mpsc::channel(OUTPUT_BUFFER);
        let (outgoing, to_write) = mpsc::unbounded_channel();
        let conversation = Conversation::new(program.plugin.clone(), cwd.to_owned())
            .with_resume(resume)
            .with_instructions(instructions);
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
        })
    }

    /// Starts a turn with `text` and pictures, each a PNG as base64; before the
    /// session exists, or while a turn runs, it waits.
    pub fn send(&mut self, text: &str, pictures: &[String]) -> Result<(), AdapterError> {
        let message = lock(&self.conversation).message(text, pictures);
        match message {
            Some(message) => self.outgoing.send(message).map_err(|_| AdapterError::Input),
            None => Ok(()),
        }
    }

    /// The next thing the agent reported; `None` once it has exited. After a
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

    /// The agent's process; `None` once it has exited.
    pub fn process_id(&self) -> Option<u32> {
        self.process.child.id()
    }

    /// Suspends the agent and every process it started, until `resume`.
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
                "this agent's processes cannot be suspended here",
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
