//! T24: Phoenix opens in a browser only when the user lets it, and then only
//! for the tab the window has invited: not for another page, not for a name
//! that was rebound to this computer, not for a second one with the same
//! invitation. A tab reads and writes; it answers no card and changes no
//! setting until the user says so, and never who else gets in.
//!
//! The product's core, service and sockets run here for real; only the CLI
//! is a stand-in, and the page is one line.

use futures_util::{SinkExt, StreamExt};
use phoenix_adapter_claude::{BrokerLink, ClaudeCli, ClaudeHistory, ClaudeSession};
use phoenix_broker::{ADDRESS_VARIABLE, TOKEN_VARIABLE};
use phoenix_core::{
    AgentLauncher, ClaudeLauncher, Core, KeepAwake, LaunchRequest, ModelsError, Recorder,
};
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, AuditCheck, AuditState, BridgeRequest,
    Decision, Delivery, ErrorCode, Event, EventKind, LocalApiRequest, PROTOCOL_VERSION,
    PermissionConfig, Request, RequestEnvelope, ResponseBody, RpcError, ServerMessage,
    SessionChoices, SpokenChat, WebPageRefusal, WebPageReply, WebPageRequest, WebPageState,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenix_testkit::{fresh_dir, install_fake_claude};
use phoenixd::{CoreService, Role, SUB_PROTOCOL, Server, Service, Workspace};
use serde_json::{Value, json};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpStream;
use tokio::time::timeout;
use tokio_tungstenite::tungstenite::client::ClientRequestBuilder;
use tokio_tungstenite::tungstenite::{Error, Message};
use tokio_tungstenite::{WebSocketStream, client_async};

const LIMIT: Duration = Duration::from_secs(60);
const PAGE: &str = "<!doctype html><title>Phoenix</title>";
/// What a key that nobody was given looks like.
const NO_KEY: &str = "0000000000000000000000000000000000000000000000000000000000000000";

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

struct Rig {
    service: Arc<CoreService<ObedientClaude>>,
    project: PathBuf,
    policy: PathBuf,
    client_token: String,
    broker_token: String,
}

/// What is there from one start of Phoenix to the next.
struct Installation {
    dir: PathBuf,
    cli: PathBuf,
}

impl Installation {
    fn new(name: &str) -> Self {
        let dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("t24-{name}"));
        for folder in ["proje", "veri", "cli", "politika", "sayfa"] {
            fs::create_dir(dir.join(folder)).expect("the folder is made");
        }
        fs::write(dir.join("sayfa/index.html"), PAGE).expect("written");
        fs::write(dir.join("veri/gizli.js"), "gizli").expect("written");
        let cli = install_fake_claude(
            Path::new(env!("CARGO_BIN_EXE_obedient-claude")),
            &dir.join("cli"),
            None,
        );
        Self { dir, cli }
    }

    async fn start(&self) -> Rig {
        let folder = |name: &str| self.dir.join(name);
        let (project, data) = (folder("proje"), folder("veri"));
        let policy = folder("politika").join("policy.json");
        let key = DatabaseKey::from_bytes(&[24; KEY_LEN]).expect("valid length");
        let store = Store::open(&data.join("phoenix.db"), &key).expect("store opens");
        let server = Server::bind(Vec::new()).await.expect("server binds");
        let broker_token = server.gate().broker_token().to_owned();
        let client_token = server.gate().client_token().to_owned();
        let address = server.local_addr().expect("address").to_string();
        let launcher = ClaudeLauncher {
            broker: BrokerLink {
                program: PathBuf::from(env!("CARGO_BIN_EXE_stand-in-broker")),
                environment: vec![
                    (ADDRESS_VARIABLE.to_owned(), address),
                    (TOKEN_VARIABLE.to_owned(), broker_token.clone()),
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
            .held_to_policy(Some(policy.clone()));
        let service = CoreService::new(
            Arc::new(core.protecting(vec![data.clone()])),
            ClaudeHistory::new(data.join("projects")),
            Arc::new(Workspace::new(data.join("checkpoints"))),
        );
        // Any free port, so that tests do not take one from each other.
        let service = Arc::new(service.with_web_page(&[0], folder("sayfa")));
        service.open_web_page().await;
        tokio::spawn(server.run(Arc::clone(&service)));
        Rig {
            service,
            project,
            policy,
            client_token,
            broker_token,
        }
    }
}

/// Status, headers and body as they came.
struct Reply {
    status: u16,
    head: String,
    body: String,
}

/// Sends the bytes as they are and reads until the other end closes.
async fn raw(address: &str, text: &str) -> Option<Reply> {
    let mut stream = TcpStream::connect(address).await.ok()?;
    stream.write_all(text.as_bytes()).await.ok()?;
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

async fn get(address: &str, host: &str, path: &str) -> Option<Reply> {
    raw(
        address,
        &format!("GET {path} HTTP/1.1\r\nHost: {host}\r\n\r\n"),
    )
    .await
}

/// What the page does with the code of its address.
async fn enter(address: &str, origin: Option<&str>, code: &str) -> Option<Reply> {
    post(address, "/gir", origin, code).await
}

async fn post(address: &str, path: &str, origin: Option<&str>, code: &str) -> Option<Reply> {
    let origin = origin.map_or_else(String::new, |origin| format!("Origin: {origin}\r\n"));
    let length = code.len();
    let text = format!(
        "POST {path} HTTP/1.1\r\nHost: {address}\r\n{origin}Content-Length: {length}\r\n\r\n{code}"
    );
    raw(address, &text).await
}

type Socket = WebSocketStream<TcpStream>;

/// What a page asks a WebSocket with, and what may be wrong with it.
struct Knock<'a> {
    host: &'a str,
    path: &'a str,
    origin: Option<&'a str>,
    key: Option<&'a str>,
}

/// A refused handshake gives its status, if there is any answer.
async fn knock(address: &str, knock: Knock<'_>) -> Result<Socket, Option<u16>> {
    let uri = format!("ws://{}{}", knock.host, knock.path);
    let mut request = ClientRequestBuilder::new(uri.parse().expect("valid URI"));
    if let Some(origin) = knock.origin {
        request = request.with_header("Origin", origin);
    }
    if let Some(key) = knock.key {
        request = request
            .with_sub_protocol(SUB_PROTOCOL)
            .with_sub_protocol(key);
    }
    let stream = TcpStream::connect(address).await.map_err(|_| None)?;
    match client_async(request, stream).await {
        Ok((socket, _)) => Ok(socket),
        Err(Error::Http(response)) => Err(Some(response.status().as_u16())),
        Err(_) => Err(None),
    }
}

/// A tab that was let in.
struct Tab {
    socket: Socket,
    asked: u32,
    heard: Vec<Event>,
}

impl Tab {
    async fn open(address: &str, key: &str) -> Self {
        let origin = format!("http://{address}");
        let own = Knock {
            host: address,
            path: "/konus",
            origin: Some(&origin),
            key: Some(key),
        };
        let socket = knock(address, own).await.expect("it is let in");
        Self {
            socket,
            asked: 0,
            heard: Vec::new(),
        }
    }

    /// `None` once the connection has ended.
    async fn read(&mut self) -> Option<ServerMessage> {
        loop {
            match timeout(LIMIT, self.socket.next()).await.expect("in time") {
                Some(Ok(Message::Text(text))) => {
                    return Some(serde_json::from_str(&text).expect("a message of the core"));
                }
                Some(Ok(Message::Close(_)) | Err(_)) | None => return None,
                Some(Ok(_)) => {}
            }
        }
    }

    async fn ask(&mut self, request: Request) -> Result<ResponseBody, RpcError> {
        self.asked += 1;
        let id = self.asked;
        let text = serde_json::to_string(&RequestEnvelope { id, request }).expect("serialises");
        self.socket.send(Message::text(text)).await.expect("sent");
        loop {
            match self.read().await.expect("it is answered") {
                ServerMessage::Event { event } => self.heard.push(event),
                ServerMessage::Response {
                    id: answered,
                    result,
                    error,
                } if answered == id => {
                    return error.map_or_else(|| Ok(result.expect("an answer")), Err);
                }
                ServerMessage::Response { .. } => {}
            }
        }
    }

    async fn refusal(&mut self, request: Request) -> Option<ErrorCode> {
        self.ask(request).await.err().map(|error| error.code)
    }

    async fn hears(&mut self, wanted: impl Fn(&EventKind) -> bool) -> EventKind {
        loop {
            if let Some(place) = self.heard.iter().position(|event| wanted(&event.kind)) {
                return self.heard.remove(place).kind;
            }
            if let ServerMessage::Event { event } = self.read().await.expect("it is open") {
                self.heard.push(event);
            }
        }
    }
}

impl Rig {
    async fn ask(&self, request: WebPageRequest) -> WebPageReply {
        let request = Request::WebPage { request };
        match self.service.call(Role::Client, request).await {
            Ok(ResponseBody::WebPage { reply }) => reply,
            other => panic!("expected the page, got {other:?}"),
        }
    }

    async fn state_after(&self, request: WebPageRequest) -> WebPageState {
        match self.ask(request).await {
            WebPageReply::State { state } => state,
            other => panic!("expected its state, got {other:?}"),
        }
    }

    /// Its host and port.
    async fn open(&self) -> String {
        let state = self.state_after(WebPageRequest::Switch { on: true }).await;
        let address = state.address.expect("it listens");
        address
            .strip_prefix("http://")
            .expect("on this computer")
            .to_owned()
    }

    async fn invite(&self) -> String {
        match self.ask(WebPageRequest::Invite).await {
            WebPageReply::Invitation { url } => {
                url.split_once("/#").expect("it has a code").1.to_owned()
            }
            other => panic!("expected an invitation, got {other:?}"),
        }
    }

    async fn key(&self, address: &str) -> String {
        let code = self.invite().await;
        let origin = format!("http://{address}");
        let reply = enter(address, Some(&origin), &code)
            .await
            .expect("answered");
        assert_eq!(reply.status, 200);
        let body: Value = serde_json::from_str(&reply.body).expect("JSON");
        body["key"].as_str().expect("a key").to_owned()
    }

    async fn tab(&self) -> Tab {
        let address = self.open().await;
        Tab::open(&address, &self.key(&address).await).await
    }

    /// Starts the stand-in, whose model makes one call that needs a card.
    fn start(&self, choices: SessionChoices) -> Request {
        let call = json!({ "tool": "Bash", "input": { "command": "echo kanarya" } });
        let request = json!({
            "method": "start_session",
            "params": {
                "cwd": self.project,
                "prompt": json!([call]).to_string(),
                "choices": choices,
            }
        });
        serde_json::from_value(request).expect("a request")
    }

    async fn page_audit(&self) -> (AuditCheck, AuditState) {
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
            .find(|finding| matches!(finding.check, AuditCheck::WebPage { .. }))
            .map(|finding| (finding.check, finding.state))
            .expect("the audit looks at it")
    }

    async fn read_policy(&self, text: &str) {
        fs::write(&self.policy, text).expect("written");
        let read = self
            .service
            .call(Role::Client, Request::ReadPolicyAgain)
            .await;
        assert!(read.is_ok(), "{read:?}");
    }
}

fn is_card(kind: &EventKind) -> bool {
    matches!(kind, EventKind::PermissionRequested { fingerprint, .. } if !fingerprint.is_empty())
}

fn is_finished(kind: &EventKind) -> bool {
    matches!(kind, EventKind::TurnFinished { .. })
}

/// What only the user in front of the window decides.
fn decisions() -> Vec<Request> {
    vec![
        Request::SetPermissionSettings {
            settings: PermissionConfig {
                saved_rules_on: true,
                ..PermissionConfig::default()
            },
        },
        Request::ListSavedRules,
        Request::ReadPolicyAgain,
        Request::GetGuidelines,
        Request::AuditSecurity,
    ]
}

fn who_gets_in() -> Vec<Request> {
    vec![
        Request::WebPage {
            request: WebPageRequest::Switch { on: true },
        },
        Request::WebPage {
            request: WebPageRequest::LetDecide { on: true },
        },
        Request::WebPage {
            request: WebPageRequest::Invite,
        },
        Request::WebPage {
            request: WebPageRequest::SendAway,
        },
        Request::Bridge {
            request: BridgeRequest::Look,
        },
        Request::LocalApi {
            request: LocalApiRequest::Look,
        },
        Request::ExportBackupKey {
            folder: "C:/".to_owned(),
        },
    ]
}

// --- closed until it is opened ---

#[tokio::test]
async fn new_installation_opens_no_page_and_invites_nobody() {
    let rig = Installation::new("kapali").start().await;

    assert_eq!(
        rig.state_after(WebPageRequest::Look).await,
        WebPageState::default()
    );
    let closed = WebPageReply::Refused {
        refusal: WebPageRefusal::NotOpen,
    };
    assert_eq!(rig.ask(WebPageRequest::Invite).await, closed);
    let passed = AuditCheck::WebPage {
        on: false,
        decides: false,
    };
    assert_eq!(rig.page_audit().await, (passed, AuditState::Passed));
}

#[tokio::test]
async fn token_of_the_helper_reaches_nothing_of_it() {
    let rig = Installation::new("yardimci").start().await;
    for request in who_gets_in() {
        let refused = rig.service.call(Role::Broker, request.clone()).await;
        let code = refused.map_err(|error| error.code);
        assert_eq!(code, Err(ErrorCode::Forbidden), "{request:?}");
    }
    assert_eq!(
        rig.state_after(WebPageRequest::Look).await,
        WebPageState::default()
    );
}

#[tokio::test]
async fn without_the_files_of_the_page_it_stays_closed() {
    let installation = Installation::new("dosyasiz");
    fs::rename(
        installation.dir.join("sayfa/index.html"),
        installation.dir.join("sayfa/baska.html"),
    )
    .expect("renamed");
    let rig = installation.start().await;

    let missing = WebPageReply::Refused {
        refusal: WebPageRefusal::NoFiles,
    };
    assert_eq!(rig.ask(WebPageRequest::Switch { on: true }).await, missing);
    assert!(!rig.state_after(WebPageRequest::Look).await.on);
}

// --- who is let in ---

#[tokio::test]
async fn invitation_lets_one_tab_in_and_only_from_the_page_itself() {
    let rig = Installation::new("davet").start().await;
    let address = rig.open().await;
    let own = format!("http://{address}");
    assert!(address.starts_with("127.0.0.1:"), "{address}");
    let status = |reply: Option<Reply>| reply.expect("answered").status;

    let code = rig.invite().await;
    for origin in [None, Some("null"), Some("https://evil.example")] {
        assert_eq!(status(enter(&address, origin, &code).await), 403);
    }
    assert_eq!(status(enter(&address, Some(&own), &code).await), 200);
    assert_eq!(
        status(enter(&address, Some(&own), &code).await),
        403,
        "used"
    );

    let earlier = rig.invite().await;
    let code = rig.invite().await;
    assert_eq!(status(enter(&address, Some(&own), &earlier).await), 403);
    assert_eq!(
        status(enter(&address, Some(&own), &code).await),
        403,
        "a wrong guess uses it up"
    );
    assert_eq!(status(enter(&address, Some(&own), "").await), 403);
    assert_eq!(rig.state_after(WebPageRequest::Look).await.tabs, 1);
}

#[tokio::test]
async fn nobody_else_talks_with_the_core_through_it() {
    let rig = Installation::new("kapi").start().await;
    let address = rig.open().await;
    let port = address.rsplit(':').next().expect("it has a port");
    let key = rig.key(&address).await;
    let own = format!("http://{address}");
    let good = || Knock {
        host: &address,
        path: "/konus",
        origin: Some(&own),
        key: Some(&key),
    };
    let refused = |answer: Result<Socket, Option<u16>>| answer.err();

    for origin in [
        None,
        Some("null"),
        Some("https://evil.example"),
        Some("http://tauri.localhost"),
    ] {
        let answer = knock(&address, Knock { origin, ..good() }).await;
        assert_eq!(refused(answer), Some(Some(403)), "{origin:?}");
    }
    let tokens = [&rig.client_token, &rig.broker_token].map(String::as_str);
    for key in [None, Some(NO_KEY), Some(tokens[0]), Some(tokens[1])] {
        let answer = knock(&address, Knock { key, ..good() }).await;
        assert_eq!(refused(answer), Some(Some(403)));
    }
    for host in [format!("localhost:{port}"), format!("evil.example:{port}")] {
        let answer = knock(
            &address,
            Knock {
                host: &host,
                ..good()
            },
        )
        .await;
        assert_eq!(refused(answer), Some(Some(403)), "{host}");
    }
    let elsewhere = Knock {
        path: "/",
        ..good()
    };
    assert_eq!(refused(knock(&address, elsewhere).await), Some(None));
    assert!(knock(&address, good()).await.is_ok());

    for (origin, key, status) in [
        (Some(own.as_str()), key.as_str(), 200),
        (Some(own.as_str()), NO_KEY, 403),
        (Some("https://evil.example"), key.as_str(), 403),
        (None, key.as_str(), 403),
    ] {
        let answer = post(&address, "/tani", origin, key).await;
        assert_eq!(answer.expect("answered").status, status, "{origin:?}");
    }
}

#[tokio::test]
async fn it_gives_the_files_of_the_page_and_nothing_else() {
    let rig = Installation::new("dosyalar").start().await;
    let address = rig.open().await;

    let page = get(&address, &address, "/").await.expect("answered");

    assert_eq!((page.status, page.body.as_str()), (200, PAGE));
    for line in [
        "default-src 'none'",
        "script-src 'self';",
        "style-src 'self';",
        "frame-ancestors 'none'",
        "x-content-type-options: nosniff",
        "referrer-policy: no-referrer",
        "cache-control: no-store",
    ] {
        assert!(page.head.contains(line), "{line}: {}", page.head);
    }
    for line in ["access-control", "set-cookie", "unsafe-"] {
        assert!(!page.head.contains(line), "{line}: {}", page.head);
    }
    for path in ["/../veri/gizli.js", "/%2e%2e/veri/gizli.js", "/yok.js"] {
        let reply = get(&address, &address, path).await.expect("answered");
        assert_eq!(reply.status, 404, "{path}");
    }
    let rebound = get(&address, "evil.example", "/").await.expect("answered");
    assert_eq!(rebound.status, 403);
    let text = format!("DELETE / HTTP/1.1\r\nHost: {address}\r\n\r\n");
    assert_eq!(raw(&address, &text).await.expect("answered").status, 405);
}

// --- what a tab may ---

#[tokio::test]
async fn tab_reads_and_writes_and_the_window_answers_the_card() {
    let rig = Installation::new("sohbet").start().await;
    let mut tab = rig.tab().await;
    let hello = Request::Hello {
        protocol_version: PROTOCOL_VERSION,
    };
    assert!(tab.ask(hello).await.is_ok());

    let started = tab.ask(rig.start(SessionChoices::default())).await;
    let Ok(ResponseBody::SessionStarted { session_id }) = started else {
        panic!("expected a session, got {started:?}");
    };
    let EventKind::PermissionRequested {
        request_id,
        fingerprint,
        ..
    } = tab.hears(is_card).await
    else {
        unreachable!("only a card is looked for");
    };
    let answer = Request::AnswerPermission {
        request_id,
        fingerprint,
        decision: Decision::AllowOnce,
    };

    assert_eq!(
        tab.refusal(answer.clone()).await,
        Some(ErrorCode::Forbidden)
    );
    let answered = rig.service.call(Role::Client, answer).await;
    assert!(answered.is_ok(), "the card still waits: {answered:?}");

    tab.hears(is_finished).await;
    let message = Request::SendMessage {
        session_id: session_id.clone(),
        text: "[]".to_owned(),
        delivery: Delivery::Queue,
        routing: None,
        pictures: Vec::new(),
        spoken: None,
    };
    assert!(tab.ask(message).await.is_ok());
    tab.hears(is_finished).await;
    let replay = Request::ReplayEvents {
        session_id,
        after_seq: 0,
    };
    let Ok(ResponseBody::Events { events }) = tab.ask(replay).await else {
        panic!("expected the chat");
    };
    assert!(events.len() > 2);
}

#[tokio::test]
async fn tab_decides_nothing_until_the_user_says_so_and_never_who_gets_in() {
    let rig = Installation::new("karar").start().await;
    let mut tab = rig.tab().await;
    for request in decisions().into_iter().chain(who_gets_in()) {
        let code = tab.refusal(request.clone()).await;
        assert_eq!(code, Some(ErrorCode::Forbidden), "{request:?}");
    }

    let state = rig
        .state_after(WebPageRequest::LetDecide { on: true })
        .await;
    assert!(state.decides);
    for request in decisions() {
        assert_eq!(tab.refusal(request.clone()).await, None, "{request:?}");
    }
    for request in who_gets_in() {
        let code = tab.refusal(request.clone()).await;
        assert_eq!(code, Some(ErrorCode::Forbidden), "{request:?}");
    }
    let opened = AuditCheck::WebPage {
        on: true,
        decides: true,
    };
    assert_eq!(rig.page_audit().await, (opened, AuditState::Loosened));

    rig.state_after(WebPageRequest::LetDecide { on: false })
        .await;
    for request in decisions() {
        let code = tab.refusal(request.clone()).await;
        assert_eq!(code, Some(ErrorCode::Forbidden), "{request:?}");
    }
}

#[tokio::test]
async fn tab_does_not_pass_its_words_off_as_spoken() {
    let rig = Installation::new("sozlu").start().await;
    let mut tab = rig.tab().await;
    let spoken: SpokenChat =
        serde_json::from_value(json!({ "goes_ahead": true })).expect("a spoken chat");
    let choices = SessionChoices {
        spoken: Some(spoken),
        ..SessionChoices::default()
    };

    let code = tab.refusal(rig.start(choices)).await;

    assert_eq!(code, Some(ErrorCode::Forbidden));
}

// --- being sent away ---

#[tokio::test]
async fn sent_away_a_tab_needs_a_new_invitation() {
    let rig = Installation::new("gonder").start().await;
    let address = rig.open().await;
    let key = rig.key(&address).await;
    let waiting = rig.invite().await;
    let mut tab = Tab::open(&address, &key).await;

    let state = rig.state_after(WebPageRequest::SendAway).await;

    assert_eq!((state.on, state.tabs), (true, 0));
    assert!(tab.read().await.is_none(), "it is cut off");
    let own = format!("http://{address}");
    let again = Knock {
        host: &address,
        path: "/konus",
        origin: Some(&own),
        key: Some(&key),
    };
    assert_eq!(knock(&address, again).await.err(), Some(Some(403)));
    let known = post(&address, "/tani", Some(&own), &key).await;
    assert_eq!(known.expect("answered").status, 403, "and is told so");
    let late = enter(&address, Some(&own), &waiting).await;
    assert_eq!(late.expect("answered").status, 403);
}

#[tokio::test]
async fn switched_off_it_is_gone_with_its_tabs_and_asks_anew_whether_one_decides() {
    let rig = Installation::new("kapat").start().await;
    let address = rig.open().await;
    let mut tab = Tab::open(&address, &rig.key(&address).await).await;
    rig.state_after(WebPageRequest::LetDecide { on: true })
        .await;

    let state = rig.state_after(WebPageRequest::Switch { on: false }).await;

    assert_eq!(state, WebPageState::default());
    assert!(tab.read().await.is_none(), "it is cut off");
    assert!(TcpStream::connect(&address).await.is_err());
    rig.open().await;
    assert!(!rig.state_after(WebPageRequest::Look).await.decides);
}

#[tokio::test]
async fn left_open_it_is_open_after_a_restart_and_knows_no_earlier_tab() {
    let installation = Installation::new("yeniden");
    let key = {
        let rig = installation.start().await;
        let address = rig.open().await;
        rig.key(&address).await
    };

    let rig = installation.start().await;

    let state = rig.state_after(WebPageRequest::Look).await;
    assert_eq!((state.on, state.tabs), (true, 0));
    let own = state.address.expect("it listens");
    let address = own.strip_prefix("http://").expect("an address");
    let earlier = Knock {
        host: address,
        path: "/konus",
        origin: Some(&own),
        key: Some(&key),
    };
    assert_eq!(knock(address, earlier).await.err(), Some(Some(403)));
}

// --- the policy file ---

#[tokio::test]
async fn policy_file_closes_it_at_once_with_its_tabs() {
    let rig = Installation::new("politika").start().await;
    let address = rig.open().await;
    let mut tab = Tab::open(&address, &rig.key(&address).await).await;

    rig.read_policy(r#"{ "version": 1, "web_page": false }"#)
        .await;

    assert!(tab.read().await.is_none(), "it is cut off");
    assert!(TcpStream::connect(&address).await.is_err());
    let locked = WebPageReply::Refused {
        refusal: WebPageRefusal::LockedByPolicy,
    };
    assert_eq!(rig.ask(WebPageRequest::Switch { on: true }).await, locked);

    rig.read_policy(r#"{ "version": 1 }"#).await;
    assert!(rig.state_after(WebPageRequest::Look).await.on);
}
