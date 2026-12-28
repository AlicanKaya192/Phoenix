//! One running container: started without a network, reached through its
//! first process, and gone with Phoenix.

use crate::docker::Docker;
use crate::frame::{self, Frame, Kind};
use crate::gate::{Rules, serve};
use crate::image::{Cli, PREFIX, STATE_FOLDER, USER, mark};
use crate::mounts::{Fillers, bind, inside, read_only};
use std::collections::{BTreeMap, BTreeSet};
use std::io;
use std::path::PathBuf;
use std::process::{Command as Plain, Stdio};
use std::sync::Arc;
use std::sync::atomic::{AtomicU32, Ordering};
use std::time::Duration;
use tokio::io::{AsyncReadExt, AsyncWrite, AsyncWriteExt, DuplexStream, duplex, split};
use tokio::process::{Child, ChildStdout, Command};
use tokio::sync::mpsc;
use tokio::time::timeout;

/// Room for one stream's words on their way.
const STREAM_BUFFER: usize = 64 * 1024;
const FRAMES_ON_THE_WAY: usize = 64;
/// The engine may have to wake its machine first.
const TIME_TO_START: Duration = Duration::from_secs(60);
/// A test suite starts many; a program that starts itself over and over
/// stops here.
const MOST_PROCESSES: &str = "4096";
const SCRIPT_PLACE: &str = "/phoenix/box.mjs";
const INSTRUCTIONS_PLACE: &str = "/phoenix/instructions.md";
/// Where a program in the container finds the way out.
const WAY_OUT: &str = "http://127.0.0.1:8790";

#[derive(Debug, thiserror::Error)]
pub enum BoxError {
    #[error("this folder cannot be shown to a container")]
    NoPlace,
    #[error("the container could not be started: {0}")]
    NotStarted(String),
}

/// How the CLI in the container gets to its model.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SignIn {
    /// With the user's key, which stays outside.
    Key,
    /// The CLI's own, made by the user in the container and kept there.
    Own,
}

#[derive(Debug, Clone)]
pub struct BoxConfig {
    pub cli: Cli,
    pub image: String,
    /// The project, which the agent writes to.
    pub folder: PathBuf,
    /// Whether it may write to it at all.
    pub is_read_only: bool,
    pub sign_in: SignIn,
    /// A file of this computer the CLI is to read as it starts.
    pub instructions: Option<PathBuf>,
    pub rules: Rules,
}

/// What Phoenix's journal is told of a container.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Note {
    /// Something in there wanted out to a place that is not on the list.
    Refused(String),
}

pub struct RunningBox {
    docker: Docker,
    name: String,
    folder: String,
    /// The first process, or rather what holds it from here.
    _child: Child,
    _fillers: Fillers,
    notes: Option<mpsc::UnboundedReceiver<Note>>,
}

impl RunningBox {
    pub async fn start(docker: Docker, config: BoxConfig) -> Result<Self, BoxError> {
        let folder = inside(&config.folder).ok_or(BoxError::NoPlace)?;
        let fillers = Fillers::lay(&config.folder);
        let name = new_name(config.cli);
        let arguments = arguments(&name, &folder, &config)?;
        let not_started = |error: io::Error| BoxError::NotStarted(error.to_string());
        let mut command = Command::from(docker.plain());
        let mut child = command
            .args(arguments)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .kill_on_drop(true)
            .spawn()
            .map_err(not_started)?;
        let mut stdout = child.stdout.take().expect("stdout is piped");
        let mut stderr = child.stderr.take().expect("stderr is piped");
        let opened = timeout(TIME_TO_START, frame::read(&mut stdout)).await;
        if !matches!(&opened, Ok(Ok(Some(first))) if *first == Frame::new(0, Kind::Open)) {
            let _ = child.kill().await;
            let mut why = String::new();
            let _ = stderr.read_to_string(&mut why).await;
            remove(&docker, &name);
            return Err(BoxError::NotStarted(why.trim().to_owned()));
        }
        // Read on, so that what the engine says there never blocks it.
        tokio::spawn(async move { tokio::io::copy(&mut stderr, &mut tokio::io::sink()).await });
        let stdin = child.stdin.take().expect("stdin is piped");
        let (tell, notes) = mpsc::unbounded_channel();
        tokio::spawn(carry(stdout, stdin, Arc::new(config.rules), tell));
        Ok(Self {
            docker,
            name,
            folder,
            _child: child,
            _fillers: fillers,
            notes: Some(notes),
        })
    }

    pub fn name(&self) -> &str {
        &self.name
    }

    /// Where the project stands in there.
    pub fn folder(&self) -> &str {
        &self.folder
    }

    /// Where the instructions stand in there, if any were given.
    pub fn instructions(&self) -> &'static str {
        INSTRUCTIONS_PLACE
    }

    /// How a CLI in there starts Phoenix's helper: the words of its command.
    pub fn helper() -> (&'static str, &'static str) {
        ("node", SCRIPT_PLACE)
    }

    pub fn way_out() -> &'static str {
        WAY_OUT
    }

    /// A command that runs `program` in the container's project. The
    /// variables stand on this computer's command line, so no secret is to
    /// be one.
    pub fn command(&self, program: &str, environment: &[(String, String)]) -> Plain {
        let mut command = self.docker.plain();
        command.args(["exec", "--interactive", "--workdir", &self.folder]);
        for (name, value) in environment {
            command.arg("--env").arg(format!("{name}={value}"));
        }
        command.args([&self.name, program]);
        command
    }

    /// What was refused so far and from now on; once.
    pub fn notes(&mut self) -> Option<mpsc::UnboundedReceiver<Note>> {
        self.notes.take()
    }

    /// Stops every process in there until `resume`.
    pub fn suspend(&self) -> io::Result<()> {
        self.ask("pause")
    }

    pub fn resume(&self) -> io::Result<()> {
        self.ask("unpause")
    }

    fn ask(&self, what: &str) -> io::Result<()> {
        let done = self
            .docker
            .plain()
            .args([what, &self.name])
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status()?;
        if done.success() {
            Ok(())
        } else {
            Err(io::Error::other("the container did not do as it was told"))
        }
    }
}

impl Drop for RunningBox {
    fn drop(&mut self) {
        remove(&self.docker, &self.name);
    }
}

/// Ends the container, suspended or not. It would end with its first process
/// too; this is not waited for.
fn remove(docker: &Docker, name: &str) {
    let _ = docker
        .plain()
        .args(["rm", "--force", name])
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn();
}

fn new_name(cli: Cli) -> String {
    static LAST: AtomicU32 = AtomicU32::new(0);
    let count = LAST.fetch_add(1, Ordering::Relaxed);
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default();
    let run = std::process::id();
    format!("{PREFIX}{}-{run}-{}-{count}", cli.name, now.as_millis())
}

fn arguments(name: &str, folder: &str, config: &BoxConfig) -> Result<Vec<String>, BoxError> {
    let mut arguments: Vec<String> = [
        "run",
        "--interactive",
        "--rm",
        "--init",
        // An image that is not here is not looked for elsewhere.
        "--pull",
        "never",
        "--network",
        "none",
        "--cap-drop",
        "ALL",
        "--security-opt",
        "no-new-privileges",
        "--read-only",
        "--hostname",
        "phoenix",
        "--pids-limit",
        MOST_PROCESSES,
        "--name",
        name,
        "--workdir",
        folder,
    ]
    .map(str::to_owned)
    .into();
    let user = owner(&config.folder);
    if let Some(user) = user {
        arguments.extend(["--user".to_owned(), user.to_string()]);
    }
    let user = user.unwrap_or(USER);
    let mut in_memory = vec!["/tmp", "/home/agent"];
    let volume = |name: String, place: &str| format!("type=volume,source={name},target={place}");
    let cli = config.cli;
    let mut mounts = Vec::new();
    match config.sign_in {
        // Nothing the CLI keeps for itself is needed again.
        SignIn::Key => in_memory.push(STATE_FOLDER),
        SignIn::Own => mounts.push(volume(sign_in_volume(cli), STATE_FOLDER)),
    }
    // Each project's own, so that no agent reads what was said in another.
    let of_project = conversations_volume(cli, folder);
    let place = format!("{STATE_FOLDER}/{}", cli.conversations);
    mounts.push(volume(of_project, &place));
    mounts.push(bind(&config.folder, folder, !config.is_read_only));
    if !config.is_read_only {
        for place in read_only(&config.folder) {
            let there = inside(&place).ok_or(BoxError::NoPlace)?;
            mounts.push(bind(&place, &there, false));
        }
    }
    if let Some(file) = &config.instructions {
        mounts.push(bind(file, INSTRUCTIONS_PLACE, false));
    }
    for place in in_memory {
        let place = format!("{place}:exec,uid={user},mode=0700");
        arguments.extend(["--tmpfs".to_owned(), place]);
    }
    for mount in mounts {
        arguments.extend(["--mount".to_owned(), mount]);
    }
    // What runs in there later is told the same.
    let told = [
        ("HTTPS_PROXY", WAY_OUT),
        ("https_proxy", WAY_OUT),
        ("NO_PROXY", "127.0.0.1"),
        ("no_proxy", "127.0.0.1"),
        (cli.state_variable, STATE_FOLDER),
    ];
    for (name, value) in told {
        arguments.extend(["--env".to_owned(), format!("{name}={value}")]);
    }
    arguments.extend([&config.image, "node", SCRIPT_PLACE, "tunnel"].map(str::to_owned));
    Ok(arguments)
}

/// Where the conversations about the project at `folder` of the container
/// are kept.
pub fn conversations_volume(cli: Cli, folder: &str) -> String {
    format!("{PREFIX}{}-{:016x}", cli.name, mark(folder.as_bytes()))
}

pub(crate) fn sign_in_volume(cli: Cli) -> String {
    format!("{PREFIX}{}-sign-in", cli.name)
}

/// Whom the project's files belong to, where that counts in the container
/// too: on Linux. Elsewhere the engine makes them the agent's.
#[cfg(target_os = "linux")]
fn owner(folder: &std::path::Path) -> Option<u32> {
    use std::os::unix::fs::MetadataExt;
    folder.metadata().ok().map(|folder| folder.uid())
}

#[cfg(not(target_os = "linux"))]
fn owner(_: &std::path::Path) -> Option<u32> {
    None
}

/// Every stream of the container between its first process and the gate.
async fn carry(
    mut from: ChildStdout,
    to: impl AsyncWrite + Unpin + Send + 'static,
    rules: Arc<Rules>,
    tell: mpsc::UnboundedSender<Note>,
) {
    let (sender, frames) = mpsc::channel(FRAMES_ON_THE_WAY);
    let writing = tokio::spawn(write(to, frames));
    let (refuse, refused) = mpsc::unbounded_channel();
    let telling = tokio::spawn(tell_once(refused, tell));
    let mut streams: BTreeMap<u32, (mpsc::UnboundedSender<Vec<u8>>, tokio::task::JoinHandle<()>)> =
        BTreeMap::new();
    // A piece nobody understands ends the container like its own end.
    while let Ok(Some(Frame { stream, kind, data })) = frame::read(&mut from).await {
        match kind {
            Kind::Open => {
                let (words, coming) = mpsc::unbounded_channel();
                let (sender, rules, refuse) = (sender.clone(), Arc::clone(&rules), refuse.clone());
                let running = tokio::spawn(async move {
                    one_stream(stream, coming, sender, &rules, &refuse).await;
                });
                streams.insert(stream, (words, running));
            }
            Kind::Data => {
                if let Some((words, _)) = streams.get(&stream) {
                    // The other end has stopped reading.
                    let _ = words.send(data);
                }
            }
            // An empty piece stands for the end; no other is empty.
            Kind::End => {
                if let Some((words, _)) = streams.get(&stream) {
                    let _ = words.send(Vec::new());
                }
            }
            Kind::Close => {
                if let Some((_, running)) = streams.remove(&stream) {
                    running.abort();
                }
            }
        }
    }
    for (_, running) in streams.into_values() {
        running.abort();
    }
    writing.abort();
    drop(refuse);
    telling.abort();
}

async fn write(mut to: impl AsyncWrite + Unpin, mut frames: mpsc::Receiver<Frame>) {
    while let Some(frame) = frames.recv().await {
        if to.write_all(&frame.to_bytes()).await.is_err() || to.flush().await.is_err() {
            return;
        }
    }
}

/// Each place once: a program tries again and again.
async fn tell_once(
    mut refused: mpsc::UnboundedReceiver<String>,
    tell: mpsc::UnboundedSender<Note>,
) {
    let mut told = BTreeSet::new();
    while let Some(place) = refused.recv().await {
        if told.insert(place.clone()) && tell.send(Note::Refused(place)).is_err() {
            return;
        }
    }
}

async fn one_stream(
    stream: u32,
    mut coming: mpsc::UnboundedReceiver<Vec<u8>>,
    sender: mpsc::Sender<Frame>,
    rules: &Rules,
    refuse: &mpsc::UnboundedSender<String>,
) {
    let (ours, theirs): (DuplexStream, DuplexStream) = duplex(STREAM_BUFFER);
    let (mut from_gate, mut to_gate) = split(ours);
    let coming_in = async {
        while let Some(words) = coming.recv().await {
            let is_end = words.is_empty();
            if is_end || to_gate.write_all(&words).await.is_err() {
                let _ = to_gate.shutdown().await;
                break;
            }
        }
        // What the gate says decides when this is over.
        std::future::pending::<()>().await;
    };
    let going_out = async {
        let mut piece = vec![0; STREAM_BUFFER];
        while let Ok(read @ 1..) = from_gate.read(&mut piece).await {
            let frame = Frame::with(stream, Kind::Data, piece[..read].to_vec());
            if sender.send(frame).await.is_err() {
                return;
            }
        }
        let _ = sender.send(Frame::new(stream, Kind::End)).await;
    };
    tokio::select! {
        () = coming_in => {}
        _ = async { tokio::join!(going_out, serve(theirs, rules, refuse)) } => {}
    }
    let _ = sender.send(Frame::new(stream, Kind::Close)).await;
}
