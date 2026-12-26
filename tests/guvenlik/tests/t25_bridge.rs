//! T25: what comes from a chat app comes only from whom the user has let in,
//! and a turn it begins runs no command without a yes at the computer,
//! whatever the user has allowed for their own work. Whoever wrote hears of
//! that turn alone.
//!
//! The product's core and service run here for real; the CLI and the chat
//! app are stand-ins.

use phoenix_adapter_claude::{BrokerLink, ClaudeCli, ClaudeHistory, ClaudeSession};
use phoenix_broker::{ADDRESS_VARIABLE, TOKEN_VARIABLE};
use phoenix_core::{
    AgentLauncher, BridgeNet, ClaudeLauncher, Core, KeepAwake, LaunchRequest, ModelsError, Recorder,
};
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, AuditCheck, AuditState, BridgeReply,
    BridgeRequest, BridgeState, Decision, DecisionSource, Delivery, ErrorCode, Event, EventKind,
    PermissionConfig, Request, ResponseBody, SecretText, ShellMode,
};
use phoenix_store::{DatabaseKey, KEY_LEN, SecretVault, Store, StoreError};
use phoenix_testkit::{fresh_dir, install_fake_claude};
use phoenixd::{CoreService, Role, Server, Service, Workspace, tend_bridge};
use serde_json::{Value, json};
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tokio::sync::broadcast;
use tokio::time::{sleep, timeout};

const LIMIT: Duration = Duration::from_secs(60);
const TOKEN: &str = "123456:AbCdEfGhIjKlMnOpQrStUvWx";
const USER: i64 = 5;
const FRIEND: i64 = 6;
const STRANGER: i64 = 9;

#[derive(Clone, Default)]
struct MemoryVault(Arc<Mutex<BTreeMap<String, SecretText>>>);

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

/// The chat app: gives out what was written, once, and keeps what is said.
#[derive(Default)]
struct ChatApp {
    updates: Mutex<Vec<Value>>,
    said: Mutex<Vec<(i64, String)>>,
    told: Mutex<i64>,
}

impl BridgeNet for ChatApp {
    fn call(&self, token: &str, method: &str, body: &Value, _: u32) -> Option<(u16, Value)> {
        assert_eq!(token, TOKEN);
        let ok = |result: Value| Some((200, json!({ "ok": true, "result": result })));
        match method {
            "getMe" => ok(json!({ "username": "ornek_bot" })),
            "getUpdates" => {
                let updates = std::mem::take(&mut *self.updates.lock().expect("not poisoned"));
                if updates.is_empty() {
                    std::thread::sleep(Duration::from_millis(20));
                }
                ok(Value::Array(updates))
            }
            _ => {
                let said = (
                    body["chat_id"].as_i64().expect("a chat"),
                    body["text"].as_str().expect("words").to_owned(),
                );
                self.said.lock().expect("not poisoned").push(said);
                ok(json!({}))
            }
        }
    }
}

impl ChatApp {
    fn write(&self, from: i64, text: &str) {
        let mut last = self.told.lock().expect("not poisoned");
        *last += 1;
        let now = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("a time");
        self.updates.lock().expect("not poisoned").push(json!({
            "update_id": *last,
            "message": {
                "chat": { "id": from, "type": "private" }, "from": { "id": from },
                "date": now.as_secs(), "text": text,
            },
        }));
    }

    fn said_to(&self, chat: i64) -> Vec<String> {
        let said = self.said.lock().expect("not poisoned");
        let theirs = said.iter().filter(|(to, _)| *to == chat);
        theirs.map(|(_, text)| text.clone()).collect()
    }

    /// Waits until this many messages went to the person; the last of them.
    async fn hears(&self, chat: i64, count: usize) -> String {
        let looking = async {
            loop {
                let said = self.said_to(chat);
                if said.len() >= count {
                    return said[count - 1].clone();
                }
                sleep(Duration::from_millis(20)).await;
            }
        };
        timeout(LIMIT, looking).await.expect("they are told")
    }
}

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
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
    app: Arc<ChatApp>,
    project: PathBuf,
}

async fn rig(name: &str) -> Rig {
    let dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("t25-{name}"));
    for folder in ["proje", "veri", "cli"] {
        fs::create_dir(dir.join(folder)).expect("the folder is made");
    }
    let cli = install_fake_claude(
        Path::new(env!("CARGO_BIN_EXE_obedient-claude")),
        &dir.join("cli"),
        None,
    );
    let (project, data) = (dir.join("proje"), dir.join("veri"));
    let key = DatabaseKey::from_bytes(&[25; KEY_LEN]).expect("valid length");
    let store = Store::open(&data.join("phoenix.db"), &key).expect("store opens");
    let server = Server::bind(Vec::new()).await.expect("server binds");
    let address = server.local_addr().expect("address").to_string();
    let launcher = ClaudeLauncher {
        broker: BrokerLink {
            program: PathBuf::from(env!("CARGO_BIN_EXE_stand-in-broker")),
            environment: vec![
                (ADDRESS_VARIABLE.to_owned(), address),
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
        cli: ClaudeCli::at(cli),
    };
    let app = Arc::new(ChatApp::default());
    let core = Core::new(agents, Recorder::new(store), NoSleepControl)
        .keeping_values_in(MemoryVault::default())
        .bridging_over(Arc::clone(&app) as Arc<dyn BridgeNet>);
    let core = Arc::new(core.protecting(vec![data.clone()]));
    let events = core.subscribe();
    let service = Arc::new(CoreService::new(
        Arc::clone(&core),
        ClaudeHistory::new(data.join("projects")),
        Arc::new(Workspace::new(data.join("checkpoints"))),
    ));
    tokio::spawn(server.run(Arc::clone(&service)));
    tokio::spawn(tend_bridge(Arc::clone(&core), core.subscribe()));
    Rig {
        core,
        service,
        events,
        app,
        project,
    }
}

impl Rig {
    async fn window(&self, request: Request) -> ResponseBody {
        match self.service.call(Role::Client, request).await {
            Ok(answer) => answer,
            Err(failure) => panic!("the window is answered: {failure:?}"),
        }
    }

    async fn ask(&self, request: BridgeRequest) -> BridgeState {
        match self.window(Request::Bridge { request }).await {
            ResponseBody::Bridge {
                reply: BridgeReply::State { state },
            } => state,
            other => panic!("expected its state, got {other:?}"),
        }
    }

    async fn open(&self) {
        let token = SecretText(TOKEN.to_owned());
        self.ask(BridgeRequest::SaveToken { token }).await;
        let folder = Some(self.project.to_string_lossy().into_owned());
        let agent = AgentKind::Claude;
        self.ask(BridgeRequest::SetStart { agent, folder }).await;
        let language = "en".to_owned();
        self.ask(BridgeRequest::Switch { on: true, language }).await;
    }

    async fn let_in(&self, chat: i64, name: &str, is_user: bool) {
        let name = name.to_owned();
        let state = self.ask(BridgeRequest::LetIn { name, is_user }).await;
        let code = state.invitation.expect("a code").code;
        self.app.write(chat, &code);
        self.app.hears(chat, 1).await;
    }

    /// Nothing asks the user any more, as far as they can say so.
    async fn loosen(&self) {
        let settings = PermissionConfig {
            shell_mode: ShellMode::NeverAsk,
            ..PermissionConfig::default()
        };
        self.window(Request::SetPermissionSettings { settings })
            .await;
    }

    async fn next(&mut self, wanted: impl Fn(&EventKind) -> bool) -> Event {
        let looking = async {
            loop {
                let event = self.events.recv().await.expect("the stream is open");
                if wanted(&event.kind) {
                    return event;
                }
            }
        };
        timeout(LIMIT, looking).await.expect("it happens")
    }

    async fn write_in_window(&self, session_id: &str, text: &str) {
        self.window(Request::SendMessage {
            session_id: session_id.to_owned(),
            text: text.to_owned(),
            delivery: Delivery::Queue,
            routing: None,
            pictures: Vec::new(),
            spoken: None,
        })
        .await;
    }
}

/// What the stand-in's model does with its turn.
fn command(text: &str) -> String {
    json!([{ "tool": "Bash", "input": { "command": format!("echo {text}") } }]).to_string()
}

fn is_card(kind: &EventKind) -> bool {
    matches!(kind, EventKind::PermissionRequested { fingerprint, .. } if !fingerprint.is_empty())
}

fn is_finished(kind: &EventKind) -> bool {
    matches!(kind, EventKind::TurnFinished { .. })
}

fn is_decision(kind: &EventKind) -> bool {
    matches!(kind, EventKind::PermissionResolved { .. })
}

#[tokio::test]
async fn nobody_reaches_an_agent_who_was_not_let_in() {
    let rig = rig("yabanci").await;
    rig.open().await;
    rig.app.write(STRANGER, &command("yabanci"));
    rig.app.write(STRANGER, "/chats");
    rig.app.write(STRANGER, "ABCDEFGH");
    // Whoever comes after them is answered, so they were heard.
    rig.let_in(USER, "Ben", true).await;

    assert!(rig.app.said_to(STRANGER).is_empty());
    assert!(rig.core.sessions().expect("readable").is_empty());
}

#[tokio::test]
async fn command_from_there_waits_for_the_window_whatever_was_allowed() {
    let mut rig = rig("komut").await;
    rig.open().await;
    rig.loosen().await;
    rig.let_in(USER, "Ben", true).await;

    rig.app.write(USER, &command("telefondan"));
    let card = rig.next(is_card).await;

    let told = rig.app.hears(USER, 2).await;
    assert!(told.contains("permission"), "{told}");
    assert!(!told.contains("telefondan"), "the command stays here");
    // A yes for longer than this once opens no more than this once.
    let EventKind::PermissionRequested {
        request_id,
        fingerprint,
        session_scope,
        project_scope,
        ..
    } = card.kind
    else {
        unreachable!("only a card is looked for");
    };
    assert_eq!((session_scope, project_scope), (None, None));
    rig.window(Request::AnswerPermission {
        request_id,
        fingerprint,
        decision: Decision::AllowForSession,
    })
    .await;
    rig.next(is_finished).await;
    rig.app.hears(USER, 3).await;
    rig.app.write(USER, &command("yine"));
    let again = rig.next(is_card).await;
    assert_eq!(again.session_id, card.session_id, "it is the same chat");
    rig.core.stop_all_sessions().await;
}

#[tokio::test]
async fn own_words_at_the_computer_are_free_again_and_are_told_to_nobody() {
    let mut rig = rig("kendi").await;
    rig.open().await;
    rig.loosen().await;
    rig.let_in(USER, "Ben", true).await;
    rig.app.write(USER, "[]");
    let session = rig.next(is_finished).await.session_id;
    let before = {
        rig.app.hears(USER, 2).await;
        rig.app.said_to(USER).len()
    };

    rig.write_in_window(&session, &command("bilgisayarda"))
        .await;

    let decided = rig.next(is_decision).await;
    let EventKind::PermissionResolved {
        decision, source, ..
    } = decided.kind
    else {
        unreachable!("only a decision is looked for");
    };
    assert_eq!(
        (decision, source),
        (Decision::AllowOnce, DecisionSource::Rule)
    );
    rig.next(is_finished).await;
    sleep(Duration::from_millis(200)).await;
    assert_eq!(rig.app.said_to(USER).len(), before);
}

#[tokio::test]
async fn permissions_hold_from_there_for_the_user_alone_and_only_once_they_say_so() {
    let mut rig = rig("izinler").await;
    rig.open().await;
    rig.loosen().await;
    rig.let_in(USER, "Ben", true).await;
    rig.let_in(FRIEND, "Ayşe", false).await;
    let state = rig.ask(BridgeRequest::KeepPermissions { on: true }).await;
    assert!(state.keeps_permissions);

    rig.app.write(USER, &command("telefondan"));
    let decided = rig.next(is_decision).await;
    let EventKind::PermissionResolved {
        decision, source, ..
    } = decided.kind
    else {
        unreachable!("only a decision is looked for");
    };
    assert_eq!(
        (decision, source),
        (Decision::AllowOnce, DecisionSource::Rule)
    );
    rig.next(is_finished).await;

    rig.app.write(FRIEND, &command("arkadastan"));
    rig.next(is_card).await;
    rig.core.stop_all_sessions().await;
}

#[tokio::test]
async fn somebody_else_sees_only_what_they_began() {
    let mut rig = rig("baskasi").await;
    rig.open().await;
    rig.let_in(USER, "Ben", true).await;
    rig.let_in(FRIEND, "Ayşe", false).await;
    rig.app.write(USER, "[]");
    let own = rig.next(is_finished).await.session_id;
    rig.app.hears(USER, 2).await;

    rig.app.write(FRIEND, "/chats");
    let list = rig.app.hears(FRIEND, 2).await;
    assert!(!list.contains("/c1"), "{list}");
    rig.app.write(FRIEND, "/c1");
    rig.app.hears(FRIEND, 3).await;
    rig.app.write(FRIEND, "[]");
    let theirs = rig.next(is_finished).await.session_id;
    assert_ne!(theirs, own);
    rig.app.hears(FRIEND, 4).await;

    rig.app.write(FRIEND, "/chats");
    let list = rig.app.hears(FRIEND, 5).await;
    assert!(list.contains("/c1") && !list.contains("/c2"), "{list}");
    rig.app.write(USER, "/chats");
    let list = rig.app.hears(USER, 3).await;
    assert!(list.contains("/c2"), "the user sees them all: {list}");
}

#[tokio::test]
async fn helper_reaches_none_of_it_and_the_audit_tells_of_it() {
    let rig = rig("yardimci").await;
    for request in [
        BridgeRequest::Look,
        BridgeRequest::LetIn {
            name: "x".to_owned(),
            is_user: true,
        },
    ] {
        let refused = rig
            .service
            .call(Role::Broker, Request::Bridge { request })
            .await;
        let code = refused.map_err(|error| error.code);
        assert_eq!(code, Err(ErrorCode::Forbidden));
    }
    rig.open().await;
    rig.let_in(USER, "Ben", true).await;
    let ResponseBody::SecurityAudit { audit } = rig.window(Request::AuditSecurity).await else {
        panic!("expected the audit");
    };
    let opened = AuditCheck::Bridge {
        on: true,
        keeps_permissions: false,
        people: 1,
    };
    let found = audit.findings.iter().find(|it| it.check == opened);
    assert_eq!(found.map(|it| it.state), Some(AuditState::Loosened));
}
