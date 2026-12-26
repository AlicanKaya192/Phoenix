//! Connecting an account of the user's to an MCP server: signing in on the
//! service's page, and what an agent then gets of it. The service and the
//! browser are stand-ins on this computer.

use phoenix_adapter_claude::BrokerLink;
use phoenix_core::{CodexLauncher, Core, KeepAwake, NewSession, Recorder};
use phoenix_protocol::{
    AgentKind, McpAccount, McpEndpoint, McpRefusal, McpReply, McpRequest, McpServer,
    McpServerDraft, SESSION_VARIABLE, SecretText,
};
use phoenix_store::{DatabaseKey, KEY_LEN, SecretVault, Store, StoreError};
use phoenix_testkit::{
    ModelServer, Step, cassette_path, codex_received, install_fake_codex, silent_port, whole,
};
use serde_json::{Value, json};
use std::collections::BTreeMap;
use std::io::{Read, Write};
use std::net::TcpStream;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

#[derive(Clone, Default)]
struct MemoryVault(Arc<Mutex<BTreeMap<String, SecretText>>>);

impl MemoryVault {
    fn names(&self) -> Vec<String> {
        self.0.lock().unwrap().keys().cloned().collect()
    }
}

impl SecretVault for MemoryVault {
    fn load(&self, name: &str) -> Result<Option<SecretText>, StoreError> {
        Ok(self.0.lock().unwrap().get(name).cloned())
    }

    fn save(&self, name: &str, value: &SecretText) -> Result<(), StoreError> {
        assert!(value.0.len() <= phoenix_store::VALUE_LIMIT);
        let mut kept = self.0.lock().unwrap();
        kept.insert(name.to_owned(), value.clone());
        Ok(())
    }

    fn remove(&self, name: &str) -> Result<(), StoreError> {
        self.0.lock().unwrap().remove(name);
        Ok(())
    }
}

/// Changes what the service says, by the path it is asked at.
type Says = dyn Fn(&str, &mut Value) + Send + Sync;

/// How the stand-in of a service behaves.
#[derive(Clone)]
struct Manner {
    /// Changes what it says of itself, by the path it is asked at.
    says: Arc<Says>,
    /// The seconds a token is good for.
    lasts: u64,
    /// No token is renewed any more.
    is_over: Arc<AtomicBool>,
    tokens: Arc<AtomicUsize>,
    /// The one talk the server knows; it began to count anew with the last
    /// restart.
    talk: Arc<AtomicUsize>,
}

impl Default for Manner {
    fn default() -> Self {
        Self {
            says: Arc::new(|_, _| ()),
            lasts: 3600,
            is_over: Arc::default(),
            tokens: Arc::default(),
            talk: Arc::new(AtomicUsize::new(1)),
        }
    }
}

fn token(number: usize) -> String {
    // Longer than one entry of the vault takes.
    format!("phx-belirtec-{number}-{}", "x".repeat(3000))
}

fn service(manner: Manner) -> ModelServer {
    ModelServer::answering(move |request| {
        let line = request.lines().next().unwrap_or_default();
        let path = line.split(' ').nth(1).unwrap_or_default().to_owned();
        let host = request
            .lines()
            .find_map(|line| line.strip_prefix("Host: "))
            .unwrap_or_default();
        let here = format!("http://{host}");
        let body = request.split("\r\n\r\n").nth(1).unwrap_or_default();
        let say = |status: &str, mut about: Value| {
            (manner.says)(&path, &mut about);
            whole(status, &about.to_string())
        };
        match path.as_str() {
            "/mcp" => at_the_server(request, body, &here, &manner),
            "/kaynak" => say(
                "200 OK",
                json!({ "resource": format!("{here}/mcp"),
                        "authorization_servers": [format!("{here}/giris")] }),
            ),
            "/.well-known/oauth-authorization-server/giris" => say(
                "200 OK",
                json!({
                    "issuer": format!("{here}/giris"),
                    "authorization_endpoint": format!("{here}/sayfa?a=1"),
                    "token_endpoint": format!("{here}/belirtec"),
                    "registration_endpoint": format!("{here}/kayit"),
                    "revocation_endpoint": format!("{here}/geri"),
                    "code_challenge_methods_supported": ["S256"],
                    "scopes_supported": ["oku", "offline_access"],
                }),
            ),
            "/kayit" => say("201 Created", json!({ "client_id": "k 1" })),
            "/belirtec" if manner.is_over.load(Ordering::SeqCst) => {
                whole("400 Bad Request", "{\"error\":\"invalid_grant\"}")
            }
            "/belirtec" => {
                let number = manner.tokens.fetch_add(1, Ordering::SeqCst) + 1;
                say(
                    "200 OK",
                    json!({ "access_token": token(number), "token_type": "Bearer",
                            "refresh_token": format!("yenile-{number}"),
                            "expires_in": manner.lasts }),
                )
            }
            "/geri" => whole("200 OK", ""),
            _ => whole("404 Not Found", ""),
        }
    })
}

fn at_the_server(request: &str, body: &str, here: &str, manner: &Manner) -> Vec<Step> {
    let good = token(manner.tokens.load(Ordering::SeqCst));
    if !request.contains(&format!("Authorization: Bearer {good}\r\n")) {
        let head = format!(
            "HTTP/1.1 401 Unauthorized\r\nWWW-Authenticate: Bearer error=\"x\", \
             resource_metadata=\"{here}/kaynak\", scope=\"oku\"\r\nContent-Length: 0\r\n\r\n"
        );
        return vec![Step::Send(head)];
    }
    let message: Value = serde_json::from_str(body).expect("a message");
    let talk = manner.talk.load(Ordering::SeqCst);
    let is_known = request.contains(&format!("Mcp-Session-Id: s-{talk}\r\n"));
    if message["method"] != "initialize" && !is_known {
        return whole("404 Not Found", "");
    }
    let answer = |result: Value| json!({ "jsonrpc": "2.0", "id": message["id"], "result": result });
    match message["method"].as_str() {
        Some("initialize") => {
            let body = answer(json!({ "protocolVersion": "2025-11-25" })).to_string();
            vec![Step::Send(format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nMcp-Session-Id: s-{talk}\r\n\
                 Content-Length: {}\r\n\r\n{body}",
                body.len()
            ))]
        }
        Some("tools/call") if message["params"]["name"] != "yarim" => {
            let told = json!({ "jsonrpc": "2.0", "method": "notifications/progress" });
            let answer = answer(json!({ "content": [{ "type": "text", "text": "Muş" }] }));
            vec![
                Step::Send("HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\n\r\n".into()),
                Step::Send(format!("event: message\ndata: {told}\n\n")),
                Step::Send(format!("data: {answer}\n\n")),
                Step::Hold,
            ]
        }
        // It hangs up in the middle of its work.
        Some("tools/call") => vec![Step::Send(
            "HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\n\r\n".into(),
        )],
        Some("sus") => whole("500 Internal Server Error", ""),
        _ => vec![Step::Send(
            "HTTP/1.1 202 Accepted\r\nContent-Length: 0\r\n\r\n".into(),
        )],
    }
}

struct Desk {
    core: Core<CodexLauncher>,
    vault: MemoryVault,
    dir: PathBuf,
}

fn desk(name: &str) -> Desk {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("hesap-{name}"));
    let key = DatabaseKey::from_bytes(&[1; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let cassette = cassette_path("codex-0.179.0/onay-ret.jsonl");
    let program = Path::new(env!("CARGO_BIN_EXE_fake-codex"));
    let launcher = CodexLauncher {
        program: Some(install_fake_codex(program, &dir, &cassette, None)),
        broker: BrokerLink {
            program: PathBuf::from("yardimci"),
            environment: Vec::new(),
        },
    };
    let vault = MemoryVault::default();
    let core =
        Core::new(launcher, Recorder::new(store), NoSleepControl).keeping_values_in(vault.clone());
    Desk { core, vault, dir }
}

impl Desk {
    async fn ask(&self, request: McpRequest) -> McpReply {
        let mcp = self.core.mcp();
        mcp.answer(request).await.expect("the store works")
    }

    async fn added(&self, port: u16) -> McpServer {
        let draft = McpServerDraft {
            name: "defter".to_owned(),
            endpoint: McpEndpoint::Address {
                url: format!("http://127.0.0.1:{port}/mcp"),
            },
            variables: Vec::new(),
        };
        self.ask(McpRequest::Save { id: None, draft }).await;
        self.server()
    }

    fn server(&self) -> McpServer {
        self.core.mcp().list().remove(0)
    }

    /// The page the user is sent to.
    async fn page(&self, server: &McpServer) -> Result<String, McpRefusal> {
        let (id, fingerprint) = (server.id.clone(), server.fingerprint.clone());
        match self.ask(McpRequest::Connect { id, fingerprint }).await {
            McpReply::SignIn { url } => Ok(url),
            McpReply::Refused { refusal } => Err(refusal),
            other => panic!("unexpected reply: {other:?}"),
        }
    }

    async fn awaited(&self, server: &McpServer) -> McpReply {
        self.ask(McpRequest::AwaitAccount {
            id: server.id.clone(),
            fingerprint: server.fingerprint.clone(),
            said: "Bağlandı <1>".to_owned(),
        })
        .await
    }

    /// The user signs in, and the browser comes back with what `back` makes
    /// of the fields it would bring.
    async fn signed_in(&self, server: &McpServer, back: impl Fn(&str) -> String) -> McpReply {
        let page = self.page(server).await.expect("there is a page");
        let state = field(&page, "state");
        let to = field(&page, "redirect_uri");
        let query = back(&format!("code=kod-1&state={state}"));
        let browser = tokio::task::spawn_blocking(move || call(&to, &query));
        let reply = self.awaited(server).await;
        let shown = browser.await.expect("the browser is there");
        assert!(shown.contains("Bağlandı &lt;1>"), "{shown}");
        reply
    }

    async fn connected(&self, manner: Manner) -> (ModelServer, McpServer) {
        let service = service(manner);
        let server = self.added(service.port).await;
        let reply = self.signed_in(&server, str::to_owned).await;
        assert!(matches!(reply, McpReply::Servers { .. }), "{reply:?}");
        (service, self.server())
    }

    async fn session(&self) -> String {
        self.core
            .start_session(NewSession {
                agent: AgentKind::Codex,
                cwd: self.dir.clone(),
                prompt: "merhaba".to_owned(),
                model: None,
                definition_id: None,
            })
            .await
            .expect("the stand-in is driven")
    }

    async fn relayed(&self, session: &str, message: Value) -> Vec<Value> {
        let mcp = self.core.mcp();
        mcp.relay(session, "defter", message)
            .await
            .expect("the session has it")
    }
}

/// A field of an address as it stood before it was written there.
fn field(url: &str, name: &str) -> String {
    let query = url.split_once('?').expect("fields").1;
    let value = query
        .split('&')
        .find_map(|field| field.strip_prefix(&format!("{name}=")))
        .unwrap_or_else(|| panic!("no {name} in {url}"));
    value
        .replace("%3A", ":")
        .replace("%2F", "/")
        .replace("%20", " ")
}

/// What a browser would get at that address.
fn call(to: &str, query: &str) -> String {
    let (host, path) = to
        .strip_prefix("http://")
        .and_then(|rest| rest.split_once('/'))
        .expect("an address of this computer");
    // Somebody else tries first, who does not know the state.
    for query in ["code=kotu&state=baska", query] {
        let mut stream = TcpStream::connect(host).expect("somebody listens");
        write!(
            stream,
            "GET /{path}?{query} HTTP/1.1\r\nHost: {host}\r\n\r\n"
        )
        .expect("it is sent");
        let mut shown = String::new();
        stream.read_to_string(&mut shown).expect("a page");
        if shown.starts_with("HTTP/1.1 200") {
            return shown;
        }
        assert!(query.contains("kotu"), "{shown}");
    }
    panic!("nobody took it");
}

fn asked(id: u32, method: &str) -> Value {
    json!({ "jsonrpc": "2.0", "id": id, "method": method })
}

#[tokio::test]
async fn user_signs_in_on_the_services_page_and_the_server_is_on() {
    let desk = desk("giris");
    let service = service(Manner::default());
    let server = desk.added(service.port).await;
    let port = service.port;

    let page = desk.page(&server).await.expect("there is a page");
    assert!(page.starts_with(&format!(
        "http://127.0.0.1:{port}/sayfa?a=1&response_type=code&"
    )));
    assert_eq!(field(&page, "client_id"), "k 1");
    assert_eq!(field(&page, "code_challenge_method"), "S256");
    assert_eq!(
        field(&page, "resource"),
        format!("http://127.0.0.1:{port}/mcp")
    );
    assert_eq!(field(&page, "scope"), "oku offline_access");

    let reply = desk.signed_in(&server, str::to_owned).await;

    let McpReply::Servers { servers } = reply else {
        panic!("{reply:?}");
    };
    assert_eq!(servers[0].account, McpAccount::Connected);
    assert!(servers[0].enabled);
    let asked = service.requests();
    let of_token = asked.last().expect("a token was asked for");
    for part in [
        "grant_type=authorization_code",
        "code=kod-1",
        "code_verifier=",
        "client_id=k%201",
    ] {
        assert!(of_token.contains(part), "{of_token}");
    }
    // Neither the window nor the store is told it.
    assert!(!json!(servers).to_string().contains("belirtec-1"));
    assert!(desk.vault.names().len() > 1, "it is cut to fit");
}

#[tokio::test]
async fn agent_of_any_kind_uses_the_account_and_is_told_no_token() {
    let desk = desk("aktar");
    let (service, _) = desk.connected(Manner::default()).await;
    let session = desk.session().await;

    let started = desk.relayed(&session, asked(1, "initialize")).await;
    assert_eq!(started[0]["result"]["protocolVersion"], "2025-11-25");
    let note = json!({ "jsonrpc": "2.0", "method": "notifications/initialized" });
    assert_eq!(desk.relayed(&session, note).await, Vec::<Value>::new());
    let told = desk.relayed(&session, asked(2, "tools/call")).await;

    assert_eq!(told.len(), 2, "{told:?}");
    assert_eq!(told[1]["result"]["content"][0]["text"], "Muş");
    let last = service.requests().pop().expect("it was asked");
    assert!(last.contains("Mcp-Session-Id: s-1\r\n"), "{last}");
    assert!(
        last.contains("MCP-Protocol-Version: 2025-11-25\r\n"),
        "{last}"
    );
    let error = &desk.relayed(&session, asked(3, "sus")).await[0]["error"];
    assert_eq!(error["message"], "Phoenix: the server refused the request.");

    let sent = codex_received(&desk.dir);
    let thread = sent.iter().find(|it| it["method"] == "thread/start");
    let given = &thread.expect("a thread")["params"]["config"]["mcp_servers"]["defter"];
    assert_eq!(given["args"], json!(["account", "defter"]));
    assert!(given["env"][SESSION_VARIABLE].is_string());
    assert!(!json!(sent).to_string().contains("belirtec"));
    let mcp = desk.core.mcp();
    assert_eq!(mcp.relay("baska", "defter", asked(4, "a")).await, None);
}

#[tokio::test]
async fn server_that_forgot_the_talk_is_greeted_again_and_asked_once_more() {
    let desk = desk("unuttu");
    let manner = Manner::default();
    let (service, _) = desk.connected(manner.clone()).await;
    let session = desk.session().await;
    let mut hello = asked(1, "initialize");
    hello["params"] = json!({ "clientInfo": { "name": "ajan" } });
    desk.relayed(&session, hello).await;
    let before = service.requests().len();

    // The server was started again.
    manner.talk.store(2, Ordering::SeqCst);
    let told = desk.relayed(&session, asked(2, "tools/call")).await;

    assert_eq!(told[1]["result"]["content"][0]["text"], "Muş");
    let requests = service.requests();
    let said: Vec<(&str, bool)> = requests[before..]
        .iter()
        .map(|request| {
            let method = ["tools/call", "initialize\"", "notifications/initialized"]
                .into_iter()
                .find(|method| request.contains(method));
            (method.expect("a message"), request.contains("s-2\r\n"))
        })
        .collect();
    assert_eq!(
        said,
        [
            ("tools/call", false),
            ("initialize\"", false),
            ("notifications/initialized", true),
            ("tools/call", true),
        ]
    );
    assert!(requests[before + 1].contains("\"name\":\"ajan\""));

    // Nobody can say whether it was done, so nobody does it again unasked.
    let before = service.requests().len();
    let mut half = asked(3, "tools/call");
    half["params"] = json!({ "name": "yarim" });
    let told = desk.relayed(&session, half).await;
    let message = told[0]["error"]["message"].as_str().expect("an error");
    assert!(message.contains("may have been done"), "{message}");
    assert_eq!(service.requests().len(), before + 1);
}

#[tokio::test]
async fn token_is_renewed_before_it_ends_and_when_it_is_refused() {
    let desk = desk("yenile");
    let manner = Manner {
        lasts: 30,
        ..Manner::default()
    };
    let (service, _) = desk.connected(manner.clone()).await;
    let session = desk.session().await;

    desk.relayed(&session, asked(1, "initialize")).await;
    assert_eq!(
        manner.tokens.load(Ordering::SeqCst),
        2,
        "it was about to end"
    );
    let renewed = |request: &String| request.contains("grant_type=refresh_token");
    let asked_for = service.requests();
    let of_token = asked_for.iter().find(|it| renewed(it)).expect("renewed");
    assert!(of_token.contains("refresh_token=yenile-1"), "{of_token}");

    // The service lets nobody in any more: the user has to know of it.
    manner.is_over.store(true, Ordering::SeqCst);
    let told = desk.relayed(&session, asked(2, "tools/call")).await;
    let message = told[0]["error"]["message"].as_str().expect("an error");
    assert!(message.contains("connect this account again"), "{message}");
    assert_eq!(desk.server().account, McpAccount::Ended);
}

#[tokio::test]
async fn account_is_given_back_and_forgotten() {
    let desk = desk("kes");
    let (service, server) = desk.connected(Manner::default()).await;

    desk.ask(McpRequest::Disconnect { id: server.id }).await;

    let server = desk.server();
    assert_eq!((server.account, server.enabled), (McpAccount::None, false));
    assert_eq!(desk.vault.names(), Vec::<String>::new());
    let last = service.requests().pop().expect("it was told");
    assert!(last.starts_with("POST /geri "), "{last}");
    assert!(last.contains("token=yenile-1"), "{last}");

    let desk = self::desk("sil");
    let (_service, server) = desk.connected(Manner::default()).await;
    desk.ask(McpRequest::Remove { id: server.id }).await;
    assert_eq!(desk.vault.names(), Vec::<String>::new());
}

#[tokio::test]
async fn nobody_is_sent_where_the_token_could_be_taken() {
    let changed = |at: &'static str, field: &'static str, value: Value| Manner {
        says: Arc::new(move |path, about| {
            if path == at {
                about[field] = value.clone();
            }
        }),
        ..Manner::default()
    };
    let service_at = "/.well-known/oauth-authorization-server/giris";
    for (number, (manner, refusal)) in [
        (
            changed("/kaynak", "resource", json!("https://baska.example/mcp")),
            McpRefusal::SignInNotSafe,
        ),
        (
            changed(service_at, "issuer", json!("https://baska.example")),
            McpRefusal::SignInNotSafe,
        ),
        (
            changed(
                service_at,
                "code_challenge_methods_supported",
                json!(["plain"]),
            ),
            McpRefusal::SignInNotSafe,
        ),
        (
            changed(
                service_at,
                "authorization_endpoint",
                json!("file:///C:/a.exe"),
            ),
            McpRefusal::SignInNotSafe,
        ),
        (
            changed(service_at, "registration_endpoint", Value::Null),
            McpRefusal::SignInNeedsRegistration,
        ),
    ]
    .into_iter()
    .enumerate()
    {
        let desk = desk(&format!("tuzak-{number}"));
        let service = service(manner);
        let server = desk.added(service.port).await;
        assert_eq!(desk.page(&server).await, Err(refusal), "{number}");
    }
}

#[tokio::test]
async fn whoever_refuses_or_gives_up_is_not_connected() {
    let desk = desk("vazgec");
    let service = service(Manner::default());
    let server = desk.added(service.port).await;

    for back in [
        "error=access_denied",
        "code=kod-1&iss=https%3A%2F%2Fbaska.example",
    ] {
        let reply = desk
            .signed_in(&server, |fields| {
                let state = fields.split('&').next_back().expect("a state");
                format!("{back}&{state}")
            })
            .await;
        let refusal = McpRefusal::SignInRefused;
        assert_eq!(reply, McpReply::Refused { refusal });
    }
    desk.page(&server).await.expect("there is a page");
    let give_up = McpRequest::GiveUpAccount {
        id: server.id.clone(),
    };
    let (reply, _) = tokio::join!(desk.awaited(&server), desk.ask(give_up));
    let refusal = McpRefusal::SignInGivenUp;
    assert_eq!(reply, McpReply::Refused { refusal });
    assert_eq!(desk.server().account, McpAccount::None);
    assert_eq!(desk.vault.names(), Vec::<String>::new());

    // Nobody signs in where nobody asks for it, or nobody is.
    let open = ModelServer::answering(|_| whole("200 OK", "{}"));
    let quiet = silent_port();
    for (port, refusal) in [
        (open.port, McpRefusal::SignInNotOffered),
        (quiet, McpRefusal::SignInUnreachable),
    ] {
        let desk = self::desk(&format!("kimse-{refusal:?}"));
        let server = desk.added(port).await;
        assert_eq!(desk.page(&server).await, Err(refusal));
    }
}
