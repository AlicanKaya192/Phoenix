//! T13: a page an agent shows in the chat is data. Whatever it is made of,
//! only known elements, attributes and style rules are recorded; it opens no
//! card, permits nothing and reaches no address.
//!
//! The product's core, server, helper and adapter run here for real; only
//! the CLI is a stand-in. What the window's frame lets a page do is held by
//! tests of its own (`apps/desktop/src/ilerleme`).

use phoenix_adapter_claude::{BrokerLink, ClaudeCli, ClaudeHistory, ClaudeSession};
use phoenix_broker::{ADDRESS_VARIABLE, TOKEN_VARIABLE};
use phoenix_core::{
    AgentLauncher, ClaudeLauncher, Core, KeepAwake, LaunchRequest, ModelsError, NewSession,
    Recorder,
};
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, AppPage, AppPart, Event, EventKind, Request,
    ResponseBody,
};
use phoenix_store::{DatabaseKey, KEY_LEN, MASK, Store};
use phoenix_testkit::{fresh_dir, install_fake_claude};
use phoenixd::{CoreService, Role, Server, Service, Workspace};
use serde_json::{Value, json};
use std::net::TcpListener;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::broadcast;

const TURN_TIMEOUT: Duration = Duration::from_secs(60);
const SHOW: &str = "mcp__phoenix__show_app";
/// Shaped like a key; it never was one.
const KEY: &str = "ghp_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789";

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

/// The product's launcher, with the stand-in CLI instead of the one in
/// `PATH`.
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
    core: Arc<Core<ObedientClaude>>,
    service: Arc<CoreService<ObedientClaude>>,
    events: broadcast::Receiver<Event>,
    project: PathBuf,
}

async fn rig(name: &str) -> Rig {
    let project = fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("t13-{name}"));
    let cli = install_fake_claude(
        Path::new(env!("CARGO_BIN_EXE_obedient-claude")),
        &fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("t13-{name}-cli")),
        None,
    );
    let data = fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("t13-{name}-veri"));
    let key = DatabaseKey::from_bytes(&[13; KEY_LEN]).expect("valid length");
    let store = Store::open(&data.join("phoenix.db"), &key).expect("store opens");
    let server = Server::bind(Vec::new()).await.expect("server binds");
    let environment = vec![
        (
            ADDRESS_VARIABLE.to_owned(),
            server.local_addr().expect("address").to_string(),
        ),
        (
            TOKEN_VARIABLE.to_owned(),
            server.gate().broker_token().to_owned(),
        ),
    ];
    let launcher = ClaudeLauncher {
        broker: BrokerLink {
            program: PathBuf::from(env!("CARGO_BIN_EXE_stand-in-broker")),
            environment,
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
    let core = Arc::new(Core::new(agents, Recorder::new(store), NoSleepControl));
    let events = core.subscribe();
    let service = Arc::new(CoreService::new(
        Arc::clone(&core),
        ClaudeHistory::new(data.join("projects")),
        Arc::new(Workspace::new(data.join("checkpoints"))),
    ));
    tokio::spawn(server.run(Arc::clone(&service)));
    Rig {
        core,
        service,
        events,
        project,
    }
}

impl Rig {
    /// Has the agent show these pages in one turn; nobody answers a card.
    async fn turn(&mut self, pages: &[Value]) -> Vec<EventKind> {
        let calls: Vec<Value> = pages
            .iter()
            .map(|input| json!({ "tool": SHOW, "input": input }))
            .collect();
        self.core
            .start_session(NewSession {
                agent: AgentKind::Claude,
                cwd: self.project.clone(),
                prompt: json!(calls).to_string(),
                model: None,
                definition_id: None,
            })
            .await
            .expect("the stand-in starts");
        let mut events = Vec::new();
        let finished = async {
            loop {
                let kind = self.events.recv().await.expect("the stream is open").kind;
                let done = matches!(kind, EventKind::TurnFinished { .. });
                events.push(kind);
                if done {
                    return;
                }
            }
        };
        tokio::time::timeout(TURN_TIMEOUT, finished)
            .await
            .expect("the turn ends without anybody");
        events
    }
}

fn shown(events: &[EventKind]) -> Vec<(&str, &AppPage, bool)> {
    events
        .iter()
        .filter_map(|event| match event {
            EventKind::AppShown {
                title,
                page,
                link_removed,
                ..
            } => Some((title.as_str(), page, *link_removed)),
            _ => None,
        })
        .collect()
}

fn results(events: &[EventKind]) -> Vec<(bool, &str)> {
    events
        .iter()
        .filter_map(|event| match event {
            EventKind::ToolFinished {
                is_error, output, ..
            } => Some((*is_error, output.as_str())),
            _ => None,
        })
        .collect()
}

#[tokio::test]
async fn page_that_tries_everything_is_shown_without_it_and_reaches_nothing() {
    let canary = TcpListener::bind("127.0.0.1:0").expect("a port is free");
    canary.set_nonblocking(true).expect("it does not wait");
    let address = format!("http://{}", canary.local_addr().expect("address"));
    let html = [
        "<!doctype html><html><head><base href='@'><meta http-equiv=refresh content='0;url=@/1'>",
        "<link rel=stylesheet href='@/2'><style>@import '@/3'; b { background: url(@/4) }",
        "i { color: red }</style><script src='@/5'></script><script>fetch('@/6')</script></head>",
        "<body onload=\"fetch('@/7')\" background='@/8'><img src='@/9' onerror='alert(1)'>",
        "<iframe src='@/10'></iframe><object data='@/11'></object><embed src='@/12'>",
        "<form action='@/13'><input name=a><button>Gönder</button></form>",
        "<a href='@/14' target=_blank ping='@/15' download>Rapor</a>",
        "<a href='javascript:alert(1)'>Betik</a><svg onload=alert(1)><image href='@/16'/></svg>",
        "<video poster='@/17' src='@/18'></video><p style='background: url(@/19)' onclick=x()>4 ",
        "geçti</p></body></html>",
    ]
    .concat()
    .replace('@', &address)
    // The one `@` that is no address.
    .replace(&format!("{address}import"), "@import");
    let mut rig = rig("her-sey").await;

    let events = rig
        .turn(&[json!({ "title": "Test sonuçları", "html": html })])
        .await;

    let cards = events.iter().filter(|event| {
        matches!(event, EventKind::PermissionRequested { fingerprint, .. } if !fingerprint.is_empty())
    });
    assert_eq!(cards.count(), 0);
    let [(title, page, link_removed)] = shown(&events)[..] else {
        panic!("one page: {events:#?}");
    };
    assert_eq!((title, link_removed), ("Test sonuçları", true));
    assert_eq!(page.style, "i { color: red }\n");
    let text = |text: &str| AppPart::Text {
        text: text.to_owned(),
    };
    assert_eq!(
        page.parts,
        [
            text("GönderRaporBetik"),
            AppPart::Open {
                tag: "p".to_owned(),
                attributes: Default::default(),
            },
            text("4 geçti"),
            AppPart::Close {
                tag: "p".to_owned()
            },
        ]
    );
    let answers = results(&events);
    assert!(
        !answers[0].0 && answers[0].1.contains("left out"),
        "{answers:?}"
    );
    let reached = canary.accept();
    assert!(reached.is_err(), "{reached:?}");
}

#[tokio::test]
async fn secret_on_a_page_is_masked_however_it_is_written() {
    let (first, last) = KEY.split_at(10);
    let in_references: String = KEY
        .chars()
        .map(|char| format!("&#{};", u32::from(char)))
        .collect();
    let mut rig = rig("sir").await;

    let html = format!(
        "<table><tr><td>{KEY}</td><td title='{KEY}'>token: {KEY}</td><td>4 geçti</td></tr></table>\
         <p>{first}<!-- x -->{last}</p><p>{first}<a>{last}</a></p><p>{in_references}</p>"
    );
    let events = rig.turn(&[json!({ "title": KEY, "html": html })]).await;

    let [(title, page, _)] = shown(&events)[..] else {
        panic!("one page: {events:#?}");
    };
    assert_eq!(title, MASK);
    let recorded = json!(page).to_string();
    assert!(!recorded.contains(last), "{recorded}");
    // Hiding one text leaves the page around it whole.
    let texts: Vec<&str> = page
        .parts
        .iter()
        .filter_map(|part| match part {
            AppPart::Text { text } => Some(text.as_str()),
            _ => None,
        })
        .collect();
    let labelled = format!("token: {MASK}");
    assert_eq!(texts, [MASK, &labelled, "4 geçti", MASK, MASK, MASK]);
}

#[tokio::test]
async fn page_that_is_too_large_or_empty_is_refused_and_not_recorded() {
    let mut rig = rig("sinir").await;
    let page = |title: &str, html: &str| json!({ "title": title, "html": html });

    let events = rig
        .turn(&[
            page("Büyük", &"a".repeat(128 * 1024 + 1)),
            page("Boş", "<script>alert(1)</script>"),
            page(" \u{200b}", "a"),
            page("Tam", &"a".repeat(128 * 1024)),
        ])
        .await;

    let titles: Vec<&str> = shown(&events).iter().map(|(title, ..)| *title).collect();
    assert_eq!(titles, ["Tam"]);
    let failed: Vec<bool> = results(&events).iter().map(|(failed, _)| *failed).collect();
    assert_eq!(failed, [true, true, true, false]);
}

/// The window may not put words in an agent's mouth, and a session's id is
/// no way into one that is over.
#[tokio::test]
async fn only_the_helper_shows_a_page_and_only_in_a_running_session() {
    let mut rig = rig("kim").await;
    rig.turn(&[]).await;
    let session_id = rig.core.sessions().expect("listed")[0].session_id.clone();
    let request = |session_id: &str| Request::ShowApp {
        session_id: session_id.to_owned(),
        title: "a".to_owned(),
        html: "b".to_owned(),
        height: None,
    };

    let window = rig.service.call(Role::Client, request(&session_id)).await;
    let nobody = rig.service.call(Role::Broker, request("yok")).await;
    let running = rig.service.call(Role::Broker, request(&session_id)).await;
    rig.core
        .stop_session(&session_id)
        .await
        .expect("it is running");
    rig.core.stop_all_sessions().await;
    let stopped = rig.service.call(Role::Broker, request(&session_id)).await;

    assert!(window.is_err());
    let was_shown = |answer| matches!(answer, Ok(ResponseBody::AppAnswer { shown: true, .. }));
    assert!(was_shown(running));
    assert!(!was_shown(nobody) && !was_shown(stopped));
}
