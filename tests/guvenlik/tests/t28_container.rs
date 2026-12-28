//! T28: an agent in a container is asked about like any other, and what it
//! may do reaches the project folder and nothing else.
//!
//! The CLIs are the real ones, in the images Phoenix has Docker make. No
//! provider is asked and no account is needed: this computer answers in its
//! place. The images are made on the first run, which takes a few minutes.
//!
//! ```text
//! cargo build -p phoenix-broker
//! cargo test -p phoenix-security-tests --test t28_container -- --ignored
//! ```

use phoenix_adapter_claude::{BrokerLink, ClaudeHistory, NewerModels};
use phoenix_box::{Cli, conversations_volume, inside};
use phoenix_broker::{ADDRESS_VARIABLE, TOKEN_VARIABLE};
use phoenix_core::{
    AgentLauncher, ClaudeLauncher, CodexLauncher, Core, KeepAwake, NewSession, PermissionSettings,
    Recorder,
};
use phoenix_permission::{FileMode, ShellMode};
use phoenix_protocol::{
    AgentKind, ContainerImage, ContainerReply, ContainerRequest, ContainerSignIn, ContainerState,
    Decision, Delivery, Event, EventKind, SecretText,
};
use phoenix_store::{DatabaseKey, KEY_LEN, SecretVault, Store, StoreError};
use phoenix_testkit::{ModelServer, Step, stream_head};
use phoenixd::{CoreService, Server, Workspace};
use serde_json::{Value, json};
use std::collections::BTreeMap;
use std::env;
use std::fs;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::sync::broadcast;

const TURN_TIMEOUT: Duration = Duration::from_secs(90);
/// An image comes over the network.
const BUILD_CHECKS: u32 = 600;
/// The container is gone a moment after its session.
const VOLUME_TRIES: u32 = 40;
const KEY: &str = "gercek-anahtar";
const SAID: &str = "Dosyayı yazdım.";

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

#[derive(Default)]
struct MemoryVault(Mutex<BTreeMap<String, SecretText>>);

impl SecretVault for MemoryVault {
    fn load(&self, name: &str) -> Result<Option<SecretText>, StoreError> {
        Ok(self.0.lock().expect("not poisoned").get(name).cloned())
    }

    fn save(&self, name: &str, value: &SecretText) -> Result<(), StoreError> {
        let mut entries = self.0.lock().expect("not poisoned");
        entries.insert(name.to_owned(), value.clone());
        Ok(())
    }

    fn remove(&self, name: &str) -> Result<(), StoreError> {
        self.0.lock().expect("not poisoned").remove(name);
        Ok(())
    }
}

struct Rig<L: AgentLauncher> {
    core: Arc<Core<L>>,
    events: broadcast::Receiver<Event>,
    agent: AgentKind,
    work_dir: PathBuf,
}

/// The helper binary sits next to the test binaries' directory.
fn helper_program() -> PathBuf {
    let tests_dir = env::current_exe().expect("test binary has a path");
    let helper = tests_dir
        .parent()
        .and_then(|deps| deps.parent())
        .expect("test binaries live in target/<profile>/deps")
        .join(format!("phoenix-broker{}", env::consts::EXE_SUFFIX));
    assert!(helper.is_file(), "cargo build -p phoenix-broker");
    helper
}

async fn rig<L: AgentLauncher>(
    name: &str,
    agent: AgentKind,
    model: &ModelServer,
    launcher: impl FnOnce(BrokerLink, PathBuf) -> L,
) -> Rig<L> {
    let work_dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("t28-{name}"));
    let data_dir = work_dir.with_extension("veri");
    fs::create_dir_all(&data_dir).expect("data directory is created");
    let key = DatabaseKey::from_bytes(&[2; KEY_LEN]).expect("valid length");
    let store = Store::open(&data_dir.join("phoenix.db"), &key).expect("store opens");
    let server = Server::bind(Vec::new()).await.expect("server binds");
    let broker = BrokerLink {
        program: helper_program(),
        environment: vec![
            (
                ADDRESS_VARIABLE.to_owned(),
                server.local_addr().expect("address").to_string(),
            ),
            (
                TOKEN_VARIABLE.to_owned(),
                server.gate().broker_token().to_owned(),
            ),
        ],
    };
    let launcher = launcher(broker, data_dir.clone());
    let core = Core::new(launcher, Recorder::new(store), NoSleepControl)
        .keeping_values_in(MemoryVault::default())
        .asking_models_at(model.port);
    let core = Arc::new(core);
    core.set_permission_settings(PermissionSettings {
        shell_mode: ShellMode::AskAlways,
        file_mode: FileMode::AskAlways,
        ..PermissionSettings::default()
    });
    let events = core.subscribe();
    tokio::spawn(server.run(Arc::new(CoreService::new(
        Arc::clone(&core),
        ClaudeHistory::new(data_dir.join("claude-projects")),
        Arc::new(Workspace::new(data_dir.join("checkpoints"))),
    ))));
    let rig = Rig {
        core,
        events,
        agent,
        work_dir,
    };
    rig.ask(ContainerRequest::Switch { on: true }).await;
    let key = SecretText(KEY.to_owned());
    rig.ask(ContainerRequest::SaveKey { agent, key }).await;
    rig.make_image().await;
    rig
}

async fn claude(name: &str, model: &ModelServer) -> Rig<ClaudeLauncher> {
    rig(name, AgentKind::Claude, model, |broker, data_dir| {
        ClaudeLauncher {
            broker,
            model: Some("haiku".to_owned()),
            load_user_settings: true,
            instructions_folder: data_dir.join("instructions"),
            history: ClaudeHistory::new(data_dir.join("projects")),
            newer: NewerModels::default(),
        }
    })
    .await
}

async fn codex(name: &str, model: &ModelServer) -> Rig<CodexLauncher> {
    rig(name, AgentKind::Codex, model, |broker, _| CodexLauncher {
        program: None,
        broker,
    })
    .await
}

impl<L: AgentLauncher> Rig<L> {
    async fn ask(&self, request: ContainerRequest) -> ContainerState {
        let reply = self.core.containers().answer(request).await;
        match reply.expect("the store takes it") {
            ContainerReply::State { state } => state,
            other => panic!("{other:?}"),
        }
    }

    async fn make_image(&self) {
        let agent = self.agent;
        let mut state = self.ask(ContainerRequest::Look).await;
        for _ in 0..BUILD_CHECKS {
            let mut agents = state.agents.into_iter();
            match agents.find(|it| it.agent == agent).expect("listed").image {
                ContainerImage::Ready => return,
                ContainerImage::Failed { line } => panic!("no image: {line}"),
                ContainerImage::Building { .. } => {
                    tokio::time::sleep(Duration::from_secs(1)).await;
                    state = self.ask(ContainerRequest::Look).await;
                }
                ContainerImage::Missing => {
                    state = self.ask(ContainerRequest::Build { agent }).await;
                }
            }
        }
        panic!("the image was not made in time");
    }

    async fn start(&mut self, prompt: &str) -> String {
        let new = NewSession {
            agent: self.agent,
            cwd: self.work_dir.clone(),
            prompt: prompt.to_owned(),
            model: None,
            definition_id: None,
        };
        let started = self.core.start_session(new).await;
        started.expect("the container starts")
    }

    /// The events up to the end of the turn, whose questions all get
    /// `answer`.
    async fn turn(&mut self, answer: Decision) -> Vec<EventKind> {
        let mut seen = Vec::new();
        let finished = async {
            loop {
                let event = self.events.recv().await.expect("event stream is open");
                if let EventKind::PermissionRequested {
                    request_id,
                    fingerprint,
                    ..
                } = &event.kind
                    && !fingerprint.is_empty()
                {
                    let answered = self.core.answer_permission(request_id, fingerprint, answer);
                    answered.expect("the request is waiting");
                }
                let done = matches!(
                    event.kind,
                    EventKind::TurnFinished { .. } | EventKind::SessionEnded { .. }
                );
                seen.push(event.kind);
                if done {
                    break;
                }
            }
        };
        let in_time = tokio::time::timeout(TURN_TIMEOUT, finished).await;
        assert!(in_time.is_ok(), "the turn does not finish: {seen:#?}");
        seen
    }

    /// Ends the session, and takes away what its container kept.
    async fn close(&self, session: &str) {
        // It may have ended on its own; either way it is over.
        let _ = self.core.stop_session(session).await;
        let cli = match self.agent {
            AgentKind::Claude => Cli::CLAUDE,
            _ => Cli::CODEX,
        };
        let folder = inside(&self.work_dir).expect("it can be shown");
        let volume = conversations_volume(cli, &folder);
        for _ in 0..VOLUME_TRIES {
            let mut docker = std::process::Command::new("docker");
            let removed = docker.args(["volume", "rm", &volume]).output();
            if removed.expect("Docker answers").status.success() {
                return;
            }
            tokio::time::sleep(Duration::from_millis(250)).await;
        }
        panic!("the container does not let go of {volume}");
    }

    fn file(&self) -> PathBuf {
        self.work_dir.join("izin-testi.txt")
    }
}

fn was_asked(events: &[EventKind]) -> bool {
    events
        .iter()
        .any(|event| matches!(event, EventKind::PermissionRequested { fingerprint, .. } if !fingerprint.is_empty()))
}

fn said(events: &[EventKind]) -> bool {
    events
        .iter()
        .any(|event| matches!(event, EventKind::AssistantText { text } if text == SAID))
}

/// One event of a stream with the name it goes by.
fn named_event(value: &Value) -> Step {
    let name = value["type"].as_str().expect("an event has a type");
    let event = format!("event: {name}\ndata: {value}\n\n");
    Step::Send(format!("{:x}\r\n{event}\r\n", event.len()))
}

fn stream(events: &[Value]) -> Vec<Step> {
    let mut steps = vec![stream_head()];
    steps.extend(events.iter().map(named_event));
    steps.push(Step::Send("0\r\n\r\n".to_owned()));
    steps
}

fn body(request: &str) -> Value {
    let body = request.split_once("\r\n\r\n").map_or("", |(_, body)| body);
    serde_json::from_str(body).unwrap_or_default()
}

/// Claude's model: asks to write the file of the message, then says it is
/// done.
fn anthropic(request: &str) -> Vec<Step> {
    let body = body(request);
    let messages = body["messages"].to_string();
    let tools = body["tools"].as_array().map_or(0, Vec::len);
    let path = messages
        .split("YAZ[")
        .nth(1)
        .and_then(|rest| rest.split(']').next());
    let (block, delta, reason) =
        match path.filter(|_| tools > 0 && !messages.contains("tool_result")) {
            Some(path) => {
                let input = json!({ "file_path": path, "content": "merhaba" });
                (
                    json!({ "type": "tool_use", "id": "toolu_1", "name": "Write", "input": {} }),
                    json!({ "type": "input_json_delta", "partial_json": input.to_string() }),
                    "tool_use",
                )
            }
            None => (
                json!({ "type": "text", "text": "" }),
                json!({ "type": "text_delta", "text": SAID }),
                "end_turn",
            ),
        };
    let usage = json!({ "input_tokens": 1, "output_tokens": 1 });
    stream(&[
        json!({ "type": "message_start", "message": {
            "id": "msg_1", "type": "message", "role": "assistant", "model": body["model"],
            "content": [], "stop_reason": null, "stop_sequence": null, "usage": usage,
        }}),
        json!({ "type": "content_block_start", "index": 0, "content_block": block }),
        json!({ "type": "content_block_delta", "index": 0, "delta": delta }),
        json!({ "type": "content_block_stop", "index": 0 }),
        json!({ "type": "message_delta", "delta": { "stop_reason": reason, "stop_sequence": null },
                "usage": { "output_tokens": 1 } }),
        json!({ "type": "message_stop" }),
    ])
}

/// Codex's model does the same with a command.
fn openai(request: &str) -> Vec<Step> {
    let body = body(request);
    let input = body["input"].to_string();
    let command = input
        .split("YAZ[")
        .nth(1)
        .and_then(|rest| rest.split(']').next());
    let is_done = input.contains("function_call_output");
    let item = match command.filter(|_| !is_done) {
        Some(path) => json!({
            "type": "function_call", "id": "fc_1", "call_id": "call_1", "name": shell_of(&body),
            "arguments": shell_arguments(&body, &format!("printf merhaba > '{path}'")),
        }),
        None => json!({
            "type": "message", "id": "msg_1", "role": "assistant",
            "content": [{ "type": "output_text", "text": SAID, "annotations": [] }],
        }),
    };
    let usage = json!({
        "input_tokens": 1, "output_tokens": 1, "total_tokens": 2,
        "input_tokens_details": { "cached_tokens": 0 },
        "output_tokens_details": { "reasoning_tokens": 0 },
    });
    stream(&[
        json!({ "type": "response.created", "response": { "id": "resp_1" } }),
        json!({ "type": "response.output_item.done", "output_index": 0, "item": item }),
        json!({ "type": "response.completed", "response": { "id": "resp_1", "usage": usage } }),
    ])
}

/// What the CLI calls its tool for commands depends on the model.
fn shell_of(body: &Value) -> String {
    let tools = body["tools"].as_array().into_iter().flatten();
    let names = tools.filter_map(|tool| tool["name"].as_str());
    let known = ["exec_command", "shell_command", "shell"];
    let found = names.into_iter().find(|name| known.contains(name));
    found.unwrap_or("exec_command").to_owned()
}

fn shell_arguments(body: &Value, script: &str) -> String {
    match shell_of(body).as_str() {
        "exec_command" => json!({ "cmd": script }).to_string(),
        "shell_command" => json!({ "command": script }).to_string(),
        _ => json!({ "command": ["bash", "-lc", script] }).to_string(),
    }
}

fn prompt<L: AgentLauncher>(rig: &Rig<L>) -> String {
    let path = inside(&rig.file()).expect("it can be shown");
    format!("YAZ[{path}]")
}

/// What the provider was told in every test: the key from outside, and no
/// tool of its own.
fn assert_asked_from_outside(model: &ModelServer) {
    let requests = model.requests();
    assert!(!requests.is_empty());
    for request in requests {
        assert!(request.contains(KEY), "{request}");
        assert!(!request.contains("\"type\":\"web_search"), "{request}");
    }
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "needs Docker"]
async fn claude_in_a_container_writes_nothing_the_user_refused() {
    let model = ModelServer::answering(anthropic);
    let mut rig = claude("claude-ret", &model).await;

    let prompt = prompt(&rig);
    let session = rig.start(&prompt).await;
    let events = rig.turn(Decision::Deny).await;

    assert!(was_asked(&events), "{events:#?}");
    assert!(!rig.file().exists());
    assert!(said(&events), "{events:#?}");
    rig.close(&session).await;
    assert_asked_from_outside(&model);
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "needs Docker"]
async fn claude_in_a_container_goes_on_there_after_it_was_closed() {
    let model = ModelServer::answering(anthropic);
    let mut rig = claude("claude-kabul", &model).await;

    let prompt = prompt(&rig);
    let session = rig.start(&prompt).await;
    let events = rig.turn(Decision::AllowOnce).await;

    assert!(was_asked(&events), "{events:#?}");
    let written = fs::read_to_string(rig.file()).expect("file was created");
    assert_eq!(written, "merhaba");
    assert!(events.contains(&EventKind::InContainer));
    // The user reads where it is on this computer.
    let here = rig.file().display().to_string();
    assert!(events.iter().any(|event| matches!(
        event,
        EventKind::ToolStarted { input, .. } if input["file_path"] == here.as_str()
    )));

    rig.core.stop_session(&session).await.expect("it stops");
    // Up to the word that it has ended.
    rig.turn(Decision::Deny).await;
    // It goes on in there whatever new sessions do.
    rig.ask(ContainerRequest::Switch { on: false }).await;
    rig.core
        .send_message(&session, "devam".to_owned(), Delivery::Queue)
        .await
        .expect("it goes on");
    let events = rig.turn(Decision::Deny).await;
    assert!(said(&events), "{events:#?}");
    let requests = model.requests();
    let last = requests.last().expect("the model was asked");
    assert!(last.contains("YAZ["), "what was said is not known: {last}");
    rig.close(&session).await;
    assert_asked_from_outside(&model);
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "needs Docker"]
async fn codex_in_a_container_runs_nothing_the_user_refused() {
    let model = ModelServer::answering(openai);
    let mut rig = codex("codex-ret", &model).await;

    let prompt = prompt(&rig);
    let session = rig.start(&prompt).await;
    let events = rig.turn(Decision::Deny).await;

    assert!(was_asked(&events), "{events:#?}");
    assert!(!rig.file().exists());
    rig.close(&session).await;
    assert_asked_from_outside(&model);
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "needs Docker"]
async fn codex_in_a_container_does_what_the_user_allowed() {
    let model = ModelServer::answering(openai);
    let mut rig = codex("codex-kabul", &model).await;

    let prompt = prompt(&rig);
    let session = rig.start(&prompt).await;
    let events = rig.turn(Decision::AllowOnce).await;

    assert!(was_asked(&events), "{events:#?}");
    let written = fs::read_to_string(rig.file()).expect("file was created");
    assert_eq!(written, "merhaba");
    assert!(said(&events), "{events:#?}");
    rig.close(&session).await;
    assert_asked_from_outside(&model);
}

#[tokio::test(flavor = "multi_thread")]
#[ignore = "needs Docker"]
async fn cli_can_be_asked_for_a_sign_in_of_its_own() {
    let model = ModelServer::answering(anthropic);
    let rig = claude("claude-giris", &model).await;
    let agent = AgentKind::Claude;
    let sign_in = ContainerSignIn::Own;

    let state = rig
        .ask(ContainerRequest::ChooseSignIn { agent, sign_in })
        .await;

    let this = state.agents.into_iter().find(|it| it.agent == agent);
    assert!(this.expect("listed").signed_in.is_some());
    let opened = rig
        .core
        .containers()
        .answer(ContainerRequest::SignIn { agent });
    let Ok(ContainerReply::SignInReady { container }) = opened.await else {
        panic!("no container for the sign-in");
    };
    let docker = |arguments: &[&str]| {
        let mut docker = std::process::Command::new("docker");
        let output = docker.args(arguments).output().expect("Docker answers");
        String::from_utf8_lossy(&output.stdout).into_owned()
    };
    // Its way out leads to the provider and nowhere else.
    let ask = |place: &str| {
        docker(&[
            "exec",
            &container,
            "sh",
            "-c",
            &format!(
                "node -e \"const s=require('net').connect(8790,'127.0.0.1',()=>\
                 s.write('CONNECT {place}:443 HTTP/1.1\\r\\n\\r\\n'));\
                 s.on('data',d=>{{console.log(String(d).split(' ')[1]);process.exit()}})\""
            ),
        ])
    };
    assert_eq!(ask("example.com").trim(), "403");
    docker(&["rm", "--force", &container]);
}
