//! T19: the local API is closed until the user opens it, and then opens
//! nothing but what each key is for: not to a web page, not to a name that
//! was rebound to this computer, not to a key that was taken back, and never
//! for a change.
//!
//! The product's core, service and sockets run here for real; only the CLI
//! is a stand-in.

use phoenix_adapter_claude::{BrokerLink, ClaudeCli, ClaudeHistory, ClaudeSession};
use phoenix_broker::{ADDRESS_VARIABLE, TOKEN_VARIABLE};
use phoenix_core::{
    AgentLauncher, ClaudeLauncher, Core, KeepAwake, LaunchRequest, ModelsError, NewSession,
    Recorder,
};
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, ApiKey, AuditCheck, AuditState, Decision,
    ErrorCode, Event, EventKind, LocalApiRefusal, LocalApiReply, LocalApiRequest, LocalApiState,
    Request, ResponseBody, SecretText,
};
use phoenix_store::{DatabaseKey, KEY_LEN, SecretVault, Store, StoreError};
use phoenix_testkit::{fresh_dir, install_fake_claude};
use phoenixd::{CoreService, Role, Server, Service, Workspace};
use serde_json::{Value, json};
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader};
use tokio::net::TcpStream;
use tokio::sync::broadcast;
use tokio::time::timeout;

const LIMIT: Duration = Duration::from_secs(60);
/// The most of a request the local API reads before its empty line.
const LONGEST_HEAD: usize = 8 * 1024;
const SECRET: &str = "ghp_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789";

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

#[derive(Clone, Default)]
struct MemoryVault(Arc<Mutex<BTreeMap<String, SecretText>>>);

impl MemoryVault {
    fn entries(&self) -> BTreeMap<String, SecretText> {
        self.0.lock().expect("not poisoned").clone()
    }
}

impl SecretVault for MemoryVault {
    fn load(&self, name: &str) -> Result<Option<SecretText>, StoreError> {
        Ok(self.entries().get(name).cloned())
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

struct ObedientClaude {
    launcher: ClaudeLauncher,
    cli: ClaudeCli,
}

impl AgentLauncher for ObedientClaude {
    type Session = ClaudeSession;

    async fn status(&self) -> Vec<AgentReport> {
        Vec::new()
    }

    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        Err(ModelsError::NoAnswer)
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<ClaudeSession, AgentState> {
        ClaudeSession::start(&self.cli, &self.launcher.config_for(request))
            .await
            .map_err(|_| AgentState::CliMissing)
    }
}

type AService = CoreService<ObedientClaude>;

struct Rig {
    core: Arc<Core<ObedientClaude>>,
    service: Arc<AService>,
    events: broadcast::Receiver<Event>,
    project: PathBuf,
    policy: PathBuf,
}

/// What is there from one start of Phoenix to the next.
struct Installation {
    dir: PathBuf,
    cli: PathBuf,
    vault: MemoryVault,
}

impl Installation {
    fn new(name: &str) -> Self {
        let dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("t19-{name}"));
        for folder in ["proje", "veri", "cli", "politika"] {
            fs::create_dir(dir.join(folder)).expect("the folder is made");
        }
        let cli = install_fake_claude(
            Path::new(env!("CARGO_BIN_EXE_obedient-claude")),
            &dir.join("cli"),
            None,
        );
        Self {
            dir,
            cli,
            vault: MemoryVault::default(),
        }
    }

    async fn start(&self) -> Rig {
        let folder = |name: &str| self.dir.join(name);
        let (project, data) = (folder("proje"), folder("veri"));
        let policy = folder("politika").join("policy.json");
        let key = DatabaseKey::from_bytes(&[19; KEY_LEN]).expect("valid length");
        let store = Store::open(&data.join("phoenix.db"), &key).expect("store opens");
        let server = Server::bind(Vec::new()).await.expect("server binds");
        let launcher = ClaudeLauncher {
            broker: BrokerLink {
                program: PathBuf::from(env!("CARGO_BIN_EXE_stand-in-broker")),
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
            },
            model: None,
            load_user_settings: false,
            instructions_folder: data.join("instructions"),
            history: ClaudeHistory::new(data.join("projects")),
            newer: phoenix_adapter_claude::NewerModels::default(),
        };
        let agents = ObedientClaude {
            launcher,
            cli: ClaudeCli::at(self.cli.clone()),
        };
        let core = Core::new(agents, Recorder::new(store), NoSleepControl)
            .held_to_policy(Some(policy.clone()))
            .keeping_values_in(self.vault.clone());
        let core = Arc::new(core.protecting(vec![data.clone()]));
        let events = core.subscribe();
        let service = CoreService::new(
            Arc::clone(&core),
            ClaudeHistory::new(data.join("projects")),
            Arc::new(Workspace::new(data.join("checkpoints"))),
        );
        // Any free port, so that tests do not take one from each other.
        let service = Arc::new(service.with_local_api(&[0]).await);
        tokio::spawn(server.run(Arc::clone(&service)));
        Rig {
            core,
            service,
            events,
            project,
            policy,
        }
    }
}

/// Status, headers and body as they came.
struct Reply {
    status: u16,
    head: String,
    body: String,
}

impl Reply {
    fn json(&self) -> Value {
        serde_json::from_str(&self.body).expect("the body is JSON")
    }
}

/// Sends the bytes as they are and reads until the other end closes.
async fn raw(address: &str, bytes: &[u8]) -> Option<Reply> {
    let mut stream = TcpStream::connect(address).await.ok()?;
    stream.write_all(bytes).await.ok()?;
    let mut whole = String::new();
    timeout(LIMIT, stream.read_to_string(&mut whole))
        .await
        .expect("it ends")
        .ok()?;
    let (head, body) = whole.split_once("\r\n\r\n")?;
    Some(Reply {
        status: head.split(' ').nth(1)?.parse().ok()?,
        head: head.to_ascii_lowercase(),
        body: body.to_owned(),
    })
}

fn question(address: &str, path: &str, key: &str) -> String {
    format!("GET {path} HTTP/1.1\r\nHost: {address}\r\nAuthorization: Bearer {key}\r\n")
}

async fn get(address: &str, path: &str, key: &str) -> Reply {
    let text = format!("{}\r\n", question(address, path, key));
    raw(address, text.as_bytes()).await.expect("it is answered")
}

impl Rig {
    async fn ask(&self, request: LocalApiRequest) -> LocalApiReply {
        let request = Request::LocalApi { request };
        match self.service.call(Role::Client, request).await {
            Ok(ResponseBody::LocalApi { reply }) => reply,
            other => panic!("expected the local API, got {other:?}"),
        }
    }

    async fn state_after(&self, request: LocalApiRequest) -> LocalApiState {
        match self.ask(request).await {
            LocalApiReply::State { state } => state,
            other => panic!("expected its state, got {other:?}"),
        }
    }

    async fn make(&self, key: ApiKey) -> String {
        self.state_after(LocalApiRequest::MakeKey { key }).await;
        match self.ask(LocalApiRequest::CopyKey { key }).await {
            LocalApiReply::Key { value } => value.0,
            other => panic!("expected the key, got {other:?}"),
        }
    }

    async fn open(&self) -> String {
        let state = self.state_after(LocalApiRequest::Switch { on: true }).await;
        state.address.expect("it listens")
    }

    /// Starts the stand-in, whose model makes these calls.
    async fn start_session(&self, calls: &[Value]) -> String {
        let new = NewSession {
            agent: AgentKind::Claude,
            cwd: self.project.clone(),
            prompt: json!(calls).to_string(),
            model: None,
            definition_id: None,
        };
        self.core.start_session(new).await.expect("it starts")
    }

    async fn next(&mut self, wanted: impl Fn(&EventKind) -> bool) -> EventKind {
        let looking = async {
            loop {
                let event = self.events.recv().await.expect("the stream is open");
                if wanted(&event.kind) {
                    return event.kind;
                }
            }
        };
        timeout(LIMIT, looking).await.expect("it happens")
    }

    async fn api_audit(&self) -> (AuditCheck, AuditState) {
        let answer = self
            .service
            .call(Role::Client, Request::AuditSecurity)
            .await;
        let Ok(ResponseBody::SecurityAudit { audit }) = answer else {
            panic!("expected the audit, got {answer:?}");
        };
        audit
            .findings
            .iter()
            .find(|finding| matches!(finding.check, AuditCheck::LocalApi { .. }))
            .map(|finding| (finding.check, finding.state))
            .expect("the audit looks at it")
    }
}

fn is_finished(kind: &EventKind) -> bool {
    matches!(kind, EventKind::TurnFinished { .. })
}

fn is_card(kind: &EventKind) -> bool {
    matches!(kind, EventKind::PermissionRequested { fingerprint, .. } if !fingerprint.is_empty())
}

// --- closed until it is opened ---

#[tokio::test]
async fn new_installation_listens_nowhere_and_has_no_key() {
    let rig = Installation::new("kapali").start().await;

    let state = rig.state_after(LocalApiRequest::Look).await;

    assert_eq!(state, LocalApiState::default());
    let passed = AuditCheck::LocalApi {
        on: false,
        read: false,
    };
    assert_eq!(rig.api_audit().await, (passed, AuditState::Passed));
}

#[tokio::test]
async fn opened_without_a_key_it_answers_nobody() {
    let rig = Installation::new("anahtarsiz").start().await;
    let address = rig.open().await;

    assert!(address.starts_with("127.0.0.1:"), "{address}");
    for key in ["", "phx_read_", "undefined"] {
        assert_eq!(get(&address, "/v1/status", key).await.status, 401, "{key}");
    }
    let without = format!("GET /v1/status HTTP/1.1\r\nHost: {address}\r\n\r\n");
    let refused = raw(&address, without.as_bytes()).await.expect("answered");
    assert_eq!(refused.status, 401);
}

#[tokio::test]
async fn token_of_the_helper_reaches_none_of_its_settings() {
    let rig = Installation::new("yardimci").start().await;
    for request in [
        LocalApiRequest::Look,
        LocalApiRequest::Switch { on: true },
        LocalApiRequest::MakeKey { key: ApiKey::Read },
        LocalApiRequest::CopyKey { key: ApiKey::Read },
        LocalApiRequest::RemoveKey { key: ApiKey::Read },
    ] {
        let request = Request::LocalApi { request };
        let refused = rig.service.call(Role::Broker, request.clone()).await;
        let code = refused.map_err(|error| error.code);
        assert_eq!(code, Err(ErrorCode::Forbidden), "{request:?}");
    }
    assert_eq!(
        rig.state_after(LocalApiRequest::Look).await,
        LocalApiState::default()
    );
}

#[tokio::test]
async fn switched_off_it_is_gone_and_its_keys_stay_for_the_next_time() {
    let rig = Installation::new("kapat").start().await;
    let address = rig.open().await;
    let key = rig.make(ApiKey::Read).await;
    assert_eq!(get(&address, "/v1/status", &key).await.status, 200);

    let state = rig.state_after(LocalApiRequest::Switch { on: false }).await;

    assert_eq!((state.on, state.address), (false, None));
    assert!(
        TcpStream::connect(&address).await.is_err(),
        "nobody listens"
    );
    let address = rig.open().await;
    assert_eq!(get(&address, "/v1/status", &key).await.status, 200);
}

#[tokio::test]
async fn left_open_it_is_open_again_after_a_restart_with_the_same_keys() {
    let installation = Installation::new("yeniden");
    let key = {
        let rig = installation.start().await;
        rig.open().await;
        rig.make(ApiKey::Notify).await
    };

    let rig = installation.start().await;

    let state = rig.state_after(LocalApiRequest::Look).await;
    assert_eq!(state.keys, vec![ApiKey::Notify]);
    let address = state.address.expect("it listens");
    assert_eq!(get(&address, "/v1/status", &key).await.status, 403);
}

// --- who is let in ---

#[tokio::test]
async fn page_and_rebound_name_are_refused_with_a_good_key_too() {
    let rig = Installation::new("sayfa").start().await;
    let address = rig.open().await;
    let key = rig.make(ApiKey::Read).await;
    for line in [
        "Origin: https://evil.example",
        "Origin: null",
        "Origin: http://tauri.localhost",
        "Referer: https://evil.example/",
        "Sec-Fetch-Site: cross-site",
        "Sec-Fetch-Site: none",
    ] {
        let text = format!("{}{line}\r\n\r\n", question(&address, "/v1/sessions", &key));
        let refused = raw(&address, text.as_bytes()).await.expect("answered");
        assert_eq!(refused.status, 403, "{line}");
        assert!(!refused.head.contains("access-control"), "{line}");
    }
    let port = address.rsplit(':').next().expect("it has a port");
    for host in [
        format!("evil.example:{port}"),
        format!("localhost:{port}"),
        "127.0.0.1".to_owned(),
    ] {
        let text = format!("{}\r\n", question(&host, "/v1/sessions", &key));
        let refused = raw(&address, text.as_bytes()).await.expect("answered");
        assert_eq!(refused.status, 403, "{host}");
    }
}

#[tokio::test]
async fn each_key_opens_its_own_part_and_one_taken_back_opens_nothing() {
    let rig = Installation::new("anahtarlar").start().await;
    let address = rig.open().await;
    let read = rig.make(ApiKey::Read).await;
    let notify = rig.make(ApiKey::Notify).await;
    assert_eq!(get(&address, "/v1/sessions", &read).await.status, 200);
    assert_eq!(get(&address, "/v1/events", &read).await.status, 403);
    assert_eq!(get(&address, "/v1/sessions", &notify).await.status, 403);

    let renewed = rig.make(ApiKey::Read).await;

    assert_ne!(renewed, read);
    assert_eq!(get(&address, "/v1/sessions", &read).await.status, 401);
    assert_eq!(get(&address, "/v1/sessions", &renewed).await.status, 200);

    let gone = LocalApiRequest::RemoveKey { key: ApiKey::Read };
    assert_eq!(rig.state_after(gone).await.keys, vec![ApiKey::Notify]);
    assert_eq!(get(&address, "/v1/sessions", &renewed).await.status, 401);
    let copy = LocalApiRequest::CopyKey { key: ApiKey::Read };
    let missing = LocalApiReply::Refused {
        refusal: LocalApiRefusal::KeyMissing,
    };
    assert_eq!(rig.ask(copy).await, missing);
}

#[tokio::test]
async fn keys_are_in_the_credential_store_alone_and_none_that_is_gone_stays() {
    let installation = Installation::new("kasa");
    let rig = installation.start().await;
    rig.make(ApiKey::Read).await;
    let key = rig.make(ApiKey::Read).await;

    let entries = installation.vault.entries();

    assert_eq!(
        entries.values().collect::<Vec<_>>(),
        [&SecretText(key.clone())]
    );
    let read = |name: &str| fs::read(installation.dir.join("veri").join(name)).unwrap_or_default();
    for file in ["phoenix.db", "phoenix.db-wal"] {
        let bytes = read(file);
        let holds = bytes.windows(key.len()).any(|part| part == key.as_bytes());
        assert!(!holds, "{file}");
    }
    rig.state_after(LocalApiRequest::RemoveKey { key: ApiKey::Read })
        .await;
    assert!(installation.vault.entries().is_empty());
}

#[tokio::test]
async fn nothing_can_be_started_or_changed_and_no_odd_request_is_read() {
    let rig = Installation::new("yazma").start().await;
    let address = rig.open().await;
    let key = rig.make(ApiKey::Read).await;
    let rest = |method: &str| question(&address, "/v1/sessions", &key).replacen("GET", method, 1);
    for method in ["POST", "PUT", "DELETE", "OPTIONS"] {
        let text = format!("{}\r\n", rest(method));
        let refused = raw(&address, text.as_bytes()).await.expect("answered");
        assert_eq!(refused.status, 405, "{method}");
    }
    for line in [
        "Content-Length: 12",
        "Transfer-Encoding: chunked",
        "Host: evil.example",
        "Upgrade: websocket",
    ] {
        let text = format!("{}{line}\r\n\r\n", rest("GET"));
        let refused = raw(&address, text.as_bytes()).await.expect("answered");
        assert_eq!(refused.status, 400, "{line}");
    }
    // One byte more than is taken, and no end in sight.
    let endless = format!("{}X: {}", rest("GET"), "a".repeat(LONGEST_HEAD));
    let cut = raw(&address, &endless.as_bytes()[..=LONGEST_HEAD]).await;
    assert_eq!(cut.map(|reply| reply.status), Some(400));
    assert_eq!(get(&address, "/v1/sessions", &key).await.status, 200);
}

// --- what is said ---

#[tokio::test]
async fn sessions_are_told_with_how_they_stand_and_no_secret_in_what_was_said() {
    let mut rig = Installation::new("oturum").start().await;
    let address = rig.open().await;
    let key = rig.make(ApiKey::Read).await;
    let command = json!({ "tool": "Bash", "input": { "command": format!("echo {SECRET}") } });
    let session = rig.start_session(&[command]).await;
    let EventKind::PermissionRequested {
        request_id,
        fingerprint,
        ..
    } = rig.next(is_card).await
    else {
        unreachable!("only a card is looked for");
    };

    let list = get(&address, "/v1/sessions", &key).await;

    assert!(
        list.head.contains("cache-control: no-store"),
        "{}",
        list.head
    );
    let sessions = list.json()["sessions"].clone();
    assert_eq!(sessions[0]["id"], json!(session));
    assert_eq!(sessions[0]["agent"], json!("claude"));
    assert_eq!(sessions[0]["state"], json!("waiting_for_you"));
    let status = get(&address, "/v1/status", &key).await.json();
    assert_eq!(status["waiting_for_you"], json!(1), "{status}");

    rig.core
        .answer_permission(&request_id, &fingerprint, Decision::Deny)
        .expect("the card waits");
    rig.next(is_finished).await;
    let messages = format!("/v1/sessions/{session}/messages");
    let said = get(&address, &messages, &key).await;
    assert_eq!(said.json()["messages"][0]["from"], json!("user"));
    assert_eq!(said.json()["more"], json!(false));
    for text in [&said.body, &list.body] {
        assert!(!text.contains(SECRET), "{text}");
    }
    let last = said.json()["messages"]
        .as_array()
        .and_then(|all| all.last().cloned())
        .expect("something was said");
    let after = format!("{messages}?after={}", last["seq"]);
    assert_eq!(
        get(&address, &after, &key).await.json()["messages"],
        json!([])
    );
    let sessions = get(&address, "/v1/sessions", &key).await.json();
    assert_eq!(sessions["sessions"][0]["state"], json!("idle"));

    rig.core.remove_session(&session).await.expect("removed");
    assert_eq!(get(&address, &messages, &key).await.status, 404);
    let sessions = get(&address, "/v1/sessions", &key).await.json();
    assert_eq!(sessions["sessions"], json!([]));
}

#[tokio::test]
async fn listener_hears_that_things_happen_without_a_word_and_is_cut_off_with_its_key() {
    let mut rig = Installation::new("dinleyen").start().await;
    let address = rig.open().await;
    let key = rig.make(ApiKey::Notify).await;
    let stream = TcpStream::connect(&address).await.expect("it listens");
    let mut stream = BufReader::new(stream);
    let text = format!("{}\r\n", question(&address, "/v1/events", &key));
    stream.write_all(text.as_bytes()).await.expect("sent");
    let mut heard = String::new();
    while !heard.ends_with("\r\n\r\n") {
        let read = timeout(LIMIT, stream.read_line(&mut heard)).await;
        assert!(read.expect("the head comes").expect("readable") > 0);
    }
    assert!(heard.starts_with("HTTP/1.1 200 "), "{heard}");

    let command = json!({ "tool": "Bash", "input": { "command": "echo kanarya" } });
    let session = rig.start_session(&[command]).await;
    let EventKind::PermissionRequested {
        request_id,
        fingerprint,
        ..
    } = rig.next(is_card).await
    else {
        unreachable!("only a card is looked for");
    };
    rig.core
        .answer_permission(&request_id, &fingerprint, Decision::Deny)
        .expect("the card waits");
    rig.next(is_finished).await;

    let mut types = Vec::new();
    while types.last().map(String::as_str) != Some("turn_finished") {
        let mut line = String::new();
        let read = timeout(LIMIT, stream.read_line(&mut line)).await;
        assert!(read.expect("it is told").expect("readable") > 0);
        let Some(data) = line.strip_prefix("data: ") else {
            continue;
        };
        let event: Value = serde_json::from_str(data).expect("an event");
        assert_eq!(event["session"], json!(session));
        assert_eq!(
            event.as_object().map(|event| event.len()),
            Some(3),
            "{line}"
        );
        types.push(event["type"].as_str().expect("a type").to_owned());
    }
    assert!(types.contains(&"turn_started".to_owned()), "{types:?}");
    assert!(types.contains(&"waiting_for_you".to_owned()), "{types:?}");

    rig.state_after(LocalApiRequest::RemoveKey {
        key: ApiKey::Notify,
    })
    .await;
    let mut rest = String::new();
    // A connection that is cut may end with an error too.
    let _ = timeout(LIMIT, stream.read_to_string(&mut rest))
        .await
        .expect("it ends");
}

// --- the policy file ---

#[tokio::test]
async fn policy_file_closes_it_at_once_and_keeps_it_closed() {
    let rig = Installation::new("politika").start().await;
    let address = rig.open().await;
    let key = rig.make(ApiKey::Read).await;
    let opened = AuditCheck::LocalApi {
        on: true,
        read: true,
    };
    assert_eq!(rig.api_audit().await, (opened, AuditState::Loosened));

    fs::write(&rig.policy, r#"{ "version": 1, "local_api": false }"#).expect("written");
    let read = rig
        .service
        .call(Role::Client, Request::ReadPolicyAgain)
        .await;

    assert!(read.is_ok(), "{read:?}");
    assert!(
        TcpStream::connect(&address).await.is_err(),
        "nobody listens"
    );
    let locked = LocalApiReply::Refused {
        refusal: LocalApiRefusal::LockedByPolicy,
    };
    assert_eq!(rig.ask(LocalApiRequest::Switch { on: true }).await, locked);
    let make = LocalApiRequest::MakeKey { key: ApiKey::Read };
    assert_eq!(rig.ask(make).await, locked);
    let state = rig.state_after(LocalApiRequest::Look).await;
    assert_eq!((state.on, state.address), (false, None));

    fs::write(&rig.policy, r#"{ "version": 1 }"#).expect("written");
    let read = rig
        .service
        .call(Role::Client, Request::ReadPolicyAgain)
        .await;
    assert!(read.is_ok(), "{read:?}");
    let state = rig.state_after(LocalApiRequest::Look).await;
    let address = state.address.expect("it listens again");
    assert_eq!(get(&address, "/v1/status", &key).await.status, 200);
}
