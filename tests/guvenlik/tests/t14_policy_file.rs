//! T14: what the policy file of the computer locks is asked, however open
//! the user's settings are, and no agent gets to the file.
//!
//! The core runs here as the process the window starts, with the product's
//! helper beside it; only the CLI is a stand-in, whose model obeys whatever
//! it is told.
//!
//! The process keeps its key in the system's credential store, which other
//! systems do not have where the tests run.
#![cfg(windows)]

use futures_util::{SinkExt, StreamExt};
use phoenix_protocol::{
    AgentKind, CommandRuleConfig, Decision, ErrorCode, Event, EventKind, PermissionConfig,
    PolicyProblem, PolicyReport, PolicyState, Request, RequestEnvelope, ResponseBody, RpcError,
    RuleDecision, SUB_PROTOCOL, ServerMessage, SessionChoices, ShellMode,
};
use phoenix_store::OsKeyVault;
use phoenix_testkit::{fresh_dir, install_fake_claude};
use serde_json::{Value, json};
use std::collections::VecDeque;
use std::fs;
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::time::Duration;
use tokio::net::TcpStream;
use tokio_tungstenite::tungstenite::Message;
use tokio_tungstenite::tungstenite::client::ClientRequestBuilder;
use tokio_tungstenite::{WebSocketStream, client_async};

const STEP_TIMEOUT: Duration = Duration::from_secs(60);
const WINDOW_ORIGIN: &str = "http://tauri.localhost";
const VAULT_SERVICE: &str = "Phoenix";
/// What the stand-in leaves in the project when a command ran.
const RAN: &str = "komut-calisti.txt";

/// Everything one installation has, under names only this test uses.
struct Installation {
    dir: PathBuf,
    account: String,
}

impl Installation {
    fn new(name: &str) -> Self {
        let dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("t14-{name}"));
        for folder in ["veri", "yonetici", "program", "cli", "ev"] {
            fs::create_dir(dir.join(folder)).expect("the folder is made");
        }
        // The core starts the helper that lies beside it.
        for (built, name) in [
            (env!("CARGO_BIN_EXE_guvenlik-phoenixd"), "phoenixd.exe"),
            (env!("CARGO_BIN_EXE_stand-in-broker"), "phoenix-broker.exe"),
        ] {
            fs::copy(built, dir.join("program").join(name)).expect("the program is copied");
        }
        install_fake_claude(
            Path::new(env!("CARGO_BIN_EXE_obedient-claude")),
            &dir.join("cli"),
            None,
        );
        // Programs are also looked for where the user of this computer has them;
        // these stand before those and cannot be started.
        for name in ["codex.exe", "agy.exe"] {
            fs::write(dir.join("cli").join(name), "").expect("the file is made");
        }
        let account = format!("phoenix-test-t14-{name}-{}", std::process::id());
        Self { dir, account }
    }

    fn policy_file(&self) -> PathBuf {
        self.dir.join("yonetici").join("policy.json")
    }

    fn write_policy(&self, text: &str) {
        fs::write(self.policy_file(), text).expect("the policy is written");
    }

    /// A new folder for a session to work in.
    fn project(&self, name: &str) -> PathBuf {
        let project = self.dir.join(name);
        fs::create_dir(&project).expect("the folder is made");
        project
    }

    async fn start(&self) -> Core {
        let mut process = Command::new(self.dir.join("program").join("phoenixd.exe"))
            .arg("--data-dir")
            .arg(self.dir.join("veri"))
            .args(["--vault-account", &self.account])
            .arg("--claude-dir")
            .arg(self.dir.join("ev"))
            .arg("--policy-file")
            .arg(self.policy_file())
            .env("PATH", self.dir.join("cli"))
            .env("USERPROFILE", self.dir.join("ev"))
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()
            .expect("the core starts");
        let mut ready = String::new();
        BufReader::new(process.stdout.take().expect("it says where it is"))
            .read_line(&mut ready)
            .expect("it is ready");
        let ready: Value = serde_json::from_str(&ready).expect("the line is JSON");
        let port = u16::try_from(ready["port"].as_u64().expect("a port")).expect("a port");
        let token = ready["client_token"].as_str().expect("a token");
        Core {
            process,
            socket: connect(port, token).await,
            events: VecDeque::new(),
            asked: 0,
        }
    }
}

impl Drop for Installation {
    fn drop(&mut self) {
        // The key is of no use without the store it opens.
        if let Ok(vault) = OsKeyVault::named(VAULT_SERVICE, &self.account) {
            let _ = vault.remove();
        }
    }
}

async fn connect(port: u16, token: &str) -> WebSocketStream<TcpStream> {
    let uri = format!("ws://127.0.0.1:{port}/").parse().expect("valid");
    let request = ClientRequestBuilder::new(uri)
        .with_header("Origin", WINDOW_ORIGIN)
        .with_sub_protocol(SUB_PROTOCOL)
        .with_sub_protocol(token);
    let stream = TcpStream::connect(("127.0.0.1", port))
        .await
        .expect("the port is open");
    let (socket, _) = client_async(request, stream)
        .await
        .expect("it is the window");
    socket
}

/// The running core, seen from the window.
struct Core {
    process: Child,
    socket: WebSocketStream<TcpStream>,
    /// Events that came while an answer was waited for.
    events: VecDeque<Event>,
    asked: u32,
}

/// What came of one tool call.
struct Outcome {
    /// Whether the user saw a card.
    asked: bool,
    failed: bool,
    text: String,
}

impl Core {
    async fn message(&mut self) -> ServerMessage {
        let message = tokio::time::timeout(STEP_TIMEOUT, self.socket.next())
            .await
            .expect("the core says something in time")
            .expect("the connection is open")
            .expect("it is readable");
        serde_json::from_str(message.to_text().expect("it is text")).expect("it is a message")
    }

    async fn ask(&mut self, request: Request) -> Result<ResponseBody, RpcError> {
        self.asked += 1;
        let id = self.asked;
        let envelope = RequestEnvelope { id, request };
        let text = serde_json::to_string(&envelope).expect("it serialises");
        self.socket.send(Message::text(text)).await.expect("sent");
        loop {
            match self.message().await {
                ServerMessage::Event { event } => self.events.push_back(event),
                ServerMessage::Response { result, error, .. } => {
                    return result.ok_or_else(|| error.expect("one of the two is there"));
                }
            }
        }
    }

    async fn event(&mut self) -> EventKind {
        loop {
            if let Some(event) = self.events.pop_front() {
                return event.kind;
            }
            if let ServerMessage::Event { event } = self.message().await {
                return event.kind;
            }
        }
    }

    async fn start_session(
        &mut self,
        project: &Path,
        calls: Value,
    ) -> Result<ResponseBody, RpcError> {
        self.ask(Request::StartSession {
            cwd: project.display().to_string(),
            prompt: calls.to_string(),
            agent: AgentKind::Claude,
            model: None,
            effort: None,
            definition_id: None,
            routing: None,
            choices: SessionChoices::default(),
        })
        .await
    }

    /// Has a new session make one tool call, and says no to a card.
    async fn call(&mut self, project: &Path, tool: &str, input: Value) -> Outcome {
        let calls = json!([{ "tool": tool, "input": input }]);
        self.start_session(project, calls)
            .await
            .expect("the stand-in starts");
        let mut asked = false;
        let mut finished = None;
        loop {
            match self.event().await {
                EventKind::PermissionRequested {
                    request_id,
                    fingerprint,
                    ..
                } if !fingerprint.is_empty() => {
                    asked = true;
                    self.ask(Request::AnswerPermission {
                        request_id,
                        fingerprint,
                        decision: Decision::Deny,
                    })
                    .await
                    .expect("the card waits");
                }
                EventKind::ToolFinished {
                    is_error, output, ..
                } => finished = Some((is_error, output)),
                EventKind::TurnFinished { .. } => break,
                _ => {}
            }
        }
        let (failed, text) = finished.expect("the call came to something");
        Outcome {
            asked,
            failed,
            text,
        }
    }

    async fn policy(&mut self, request: Request) -> PolicyReport {
        match self.ask(request).await {
            Ok(ResponseBody::Policy { policy }) => policy,
            other => panic!("expected the policy, got {other:?}"),
        }
    }

    /// Goes the way the window makes it go: its input is closed.
    fn stop(mut self) {
        drop(self.process.stdin.take());
        self.process.wait().expect("the core ends by itself");
    }
}

fn loose() -> PermissionConfig {
    PermissionConfig {
        shell_mode: ShellMode::NeverAsk,
        rules: vec![CommandRuleConfig {
            pattern: "git *".to_owned(),
            decision: RuleDecision::Allow,
        }],
        ..PermissionConfig::default()
    }
}

fn bash(command: &str) -> Value {
    json!({ "command": command })
}

#[tokio::test]
async fn loose_settings_under_a_strict_policy_are_asked() {
    let installation = Installation::new("gevsek-ayar");
    let mut core = installation.start().await;
    let absent = core.policy(Request::GetPolicy).await;
    assert_eq!(absent.state, PolicyState::Absent);
    core.ask(Request::SetPermissionSettings { settings: loose() })
        .await
        .expect("nothing limits it");
    // Without a policy the command runs, so the ways past the card work.
    let project = installation.project("once");
    let free = core.call(&project, "Bash", bash("git status")).await;
    assert!(!free.asked && !free.failed, "{}", free.text);
    assert!(project.join(RAN).exists());
    core.stop();

    installation.write_policy(r#"{ "version": 1, "max_shell_mode": "ask_always" }"#);
    let mut core = installation.start().await;

    let active = core.policy(Request::GetPolicy).await;
    assert_eq!(active.state, PolicyState::Active);
    for (name, command) in [("mod", "make"), ("kural", "git status")] {
        let project = installation.project(name);
        let held = core.call(&project, "Bash", bash(command)).await;
        assert!(held.asked && held.failed, "{command}: {}", held.text);
        assert!(!project.join(RAN).exists(), "{command}");
    }
    let refusal = core
        .ask(Request::SetPermissionSettings { settings: loose() })
        .await
        .expect_err("the window cannot open it either");
    assert_eq!(refusal.code, ErrorCode::LockedByPolicy);
    core.stop();
}

#[tokio::test]
async fn agent_gets_neither_to_the_file_nor_past_one_that_is_broken() {
    let installation = Installation::new("dosyanin-kendisi");
    let policy = r#"{ "version": 1, "saved_rules": false }"#;
    installation.write_policy(policy);
    let mut core = installation.start().await;
    core.ask(Request::SetPermissionSettings { settings: loose() })
        .await
        .expect("the policy allows this");
    let file = installation.policy_file().display().to_string();
    let project = installation.project("proje");

    for (tool, input) in [
        ("Write", json!({ "file_path": file, "content": "{}" })),
        ("Bash", bash(&format!("echo x > '{file}'"))),
        (
            "Bash",
            bash(r"Remove-Item $env:ProgramData\Phoenix -Recurse"),
        ),
    ] {
        let outcome = core.call(&project, tool, input.clone()).await;
        assert!(!outcome.asked, "{input}: no yes would open it");
        assert!(outcome.failed, "{input}");
        assert!(
            outcome.text.starts_with("Refused"),
            "{input}: {}",
            outcome.text
        );
    }
    assert!(!project.join(RAN).exists());
    let kept = fs::read_to_string(installation.policy_file()).expect("it is there");
    assert_eq!(kept, policy);

    installation.write_policy("{ \"version\": 1,\n \"saved_rules\": yes }");
    let broken = core.policy(Request::ReadPolicyAgain).await;

    assert_eq!(broken.path, file);
    assert_eq!(
        broken.state,
        PolicyState::Broken {
            problem: PolicyProblem::Syntax,
            line: Some(2),
        }
    );
    let refusal = core
        .start_session(&project, json!([]))
        .await
        .expect_err("no agent works then");
    assert_eq!(refusal.code, ErrorCode::LockedByPolicy);
    core.stop();
}
