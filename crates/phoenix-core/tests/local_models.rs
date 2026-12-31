//! Local models through the session manager, with stand-in servers on free
//! ports of this computer.

use phoenix_adapter_claude::{BrokerLink, ClaudeHistory};
use phoenix_core::{
    ClaudeLauncher, CodexLauncher, Core, CoreError, GeminiCli, GeminiLauncher, KeepAwake,
    Launchers, NewSession, Recorder,
};
use phoenix_local::Endpoint;
use phoenix_protocol::{
    AgentDefinition, AgentKind, AgentPermissions, Delivery, EndReason, Event, EventKind,
    LocalModels, LocalNotice, LocalServer, WorkspaceSettings,
};
use phoenix_store::{DatabaseKey, KEY_LEN, MASK, SearchWords, Store};
use phoenix_testkit::{ModelServer, Step, reply, silent_port, stream_head, stream_text};
use serde_json::Value;
use std::path::{Path, PathBuf};
use std::time::Duration;
use tokio::sync::broadcast;
use tokio::time::timeout;

const STEP_TIMEOUT: Duration = Duration::from_secs(10);
const MODEL: &str = "kucuk:7b";
const MODEL_ID: &str = "lm_studio/kucuk:7b";

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

type LocalCore = Core<Launchers<ClaudeLauncher, CodexLauncher>>;

struct Harness {
    core: LocalCore,
    events: broadcast::Receiver<Event>,
    dir: PathBuf,
}

/// A core whose LM Studio is at `port`; a second call with the same folder
/// is the same data after a restart.
fn harness_in(dir: &Path, port: u16) -> Harness {
    let key = DatabaseKey::from_bytes(&[1; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let unused = dir.join("kullanilmaz");
    let launchers = Launchers {
        claude: ClaudeLauncher {
            broker: BrokerLink {
                program: unused.clone(),
                environment: Vec::new(),
            },
            model: None,
            load_user_settings: false,
            instructions_folder: unused.clone(),
            history: ClaudeHistory::new(unused.clone()),
            newer: phoenix_adapter_claude::NewerModels::default(),
        },
        codex: CodexLauncher {
            program: Some(unused.clone()),
            ..CodexLauncher::default()
        },
        gemini: GeminiLauncher {
            cli: Some(GeminiCli::at(&unused)),
            policy_folder: unused.clone(),
            broker: BrokerLink {
                program: unused,
                environment: Vec::new(),
            },
        },
    };
    let core =
        Core::new(launchers, Recorder::new(store), NoSleepControl).looking_at(vec![Endpoint {
            server: LocalServer::LmStudio,
            port,
        }]);
    Harness {
        events: core.subscribe(),
        core,
        dir: dir.to_owned(),
    }
}

fn harness(name: &str, port: u16) -> Harness {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("local-{name}"));
    harness_in(&dir, port)
}

impl Harness {
    /// Looks around and switches the model on, as the user would.
    async fn switch_on(&self) {
        self.core
            .set_local_model_finding(true)
            .await
            .expect("it is saved");
        self.core.local_models().await;
        self.core
            .set_local_model_enabled(MODEL_ID, true)
            .await
            .expect("the model was found");
    }

    async fn start(&self, prompt: &str) -> Result<String, CoreError> {
        self.start_with(Some(MODEL_ID), prompt).await
    }

    async fn start_with(&self, model: Option<&str>, prompt: &str) -> Result<String, CoreError> {
        let new = NewSession {
            agent: AgentKind::Local,
            cwd: self.dir.clone(),
            prompt: prompt.to_owned(),
            model: model.map(str::to_owned),
            definition_id: None,
        };
        self.core.start_session(new).await
    }

    async fn send(&self, session: &str, text: &str, delivery: Delivery) {
        self.core
            .send_message(session, text.to_owned(), delivery)
            .await
            .expect("the session takes it");
    }

    /// Skips events until one satisfies `expected`.
    async fn until(&mut self, expected: impl Fn(&EventKind) -> bool) -> Event {
        loop {
            let event = timeout(STEP_TIMEOUT, self.events.recv())
                .await
                .expect("an event arrives in time")
                .expect("the event stream is open");
            if expected(&event.kind) {
                return event;
            }
        }
    }

    async fn until_turn_ends(&mut self) {
        self.until(|kind| matches!(kind, EventKind::TurnFinished { .. }))
            .await;
    }

    fn record(&self, session: &str) -> Vec<EventKind> {
        self.core
            .events_after(session, 0)
            .expect("the record is read")
            .into_iter()
            .map(|event| event.kind)
            .collect()
    }
}

fn is_said(kind: &EventKind, text: &str) -> bool {
    matches!(kind, EventKind::AssistantText { text: said } if said == text)
}

fn contents(chat: &Value) -> Vec<&str> {
    chat["messages"]
        .as_array()
        .expect("messages")
        .iter()
        .map(|message| message["content"].as_str().expect("text"))
        .collect()
}

#[tokio::test]
async fn new_installation_touches_no_port_until_the_user_lets_it_look() {
    let server = ModelServer::chatting(&[MODEL], |_| reply(&["tuzak"]));
    let harness = harness("off", server.port);

    let looked = harness.core.local_models().await;
    let started = harness.start("selam").await;
    let enabled = harness.core.set_local_model_enabled(MODEL_ID, true).await;
    tokio::time::sleep(Duration::from_millis(200)).await;

    assert_eq!(looked, LocalModels::default());
    assert!(matches!(started, Err(CoreError::LocalModelUnavailable)));
    assert!(matches!(enabled, Err(CoreError::LocalModelUnavailable)));
    assert_eq!(server.connections(), 0);
}

#[tokio::test]
async fn model_that_was_found_is_off_and_refused_until_it_is_switched_on() {
    let server = ModelServer::chatting(&[MODEL], |_| reply(&["cevap"]));
    let mut harness = harness("choose", server.port);
    harness
        .core
        .set_local_model_finding(true)
        .await
        .expect("it is saved");

    let found = harness.core.local_models().await;
    let refused = harness.start("selam").await;
    for other in [
        None,
        Some("lm_studio/baska"),
        Some("ollama/kucuk:7b"),
        Some("http://127.0.0.1:9/kucuk:7b"),
    ] {
        let refused = harness.start_with(other, "selam").await;
        assert!(
            matches!(refused, Err(CoreError::LocalModelUnavailable)),
            "{other:?}"
        );
    }
    let invented = harness
        .core
        .set_local_model_enabled("lm_studio/uydurma", true)
        .await;
    let chats_before = server.chats().len();
    harness
        .core
        .set_local_model_enabled(MODEL_ID, true)
        .await
        .expect("the model was found");
    harness.start("selam").await.expect("the model is on");
    harness.until_turn_ends().await;

    assert_eq!(found.models.len(), 1);
    assert_eq!(found.models[0].id, MODEL_ID);
    assert_eq!(
        found.models[0].address,
        format!("127.0.0.1:{}", server.port)
    );
    assert!(!found.models[0].enabled);
    assert!(matches!(refused, Err(CoreError::LocalModelUnavailable)));
    assert!(matches!(invented, Err(CoreError::LocalModelUnavailable)));
    assert_eq!(chats_before, 0);
    assert_eq!(server.chats().len(), 1);
    assert!(harness.core.local_models().await.models[0].enabled);
}

#[tokio::test]
async fn session_is_listed_recorded_and_found_like_any_other() {
    let server = ModelServer::chatting(&[MODEL], |_| {
        reply(&[
            "Sincap ",
            "sk-ant-api03-",
            "abcdefghijklmnopqrstuvwxyz0123456789",
        ])
    });
    let mut harness = harness("listed", server.port);
    harness.switch_on().await;

    let session = harness.start("Kim fındık yer?").await.expect("it starts");
    let typed = harness
        .until(|kind| matches!(kind, EventKind::AssistantTyping { .. }))
        .await;
    harness.until_turn_ends().await;

    let listed = harness.core.sessions().expect("sessions are listed");
    assert_eq!(listed.len(), 1);
    assert_eq!(listed[0].title, "Kim fındık yer?");
    assert_eq!(listed[0].agent, Some(AgentKind::Local));
    assert_eq!(listed[0].cwd, harness.dir.display().to_string());
    assert!(listed[0].running);

    let words = SearchWords::new("sincap").expect("a word");
    let found = harness.core.search(&words).expect("the search works");
    assert_eq!(found[0].session_id, session);

    // What passes by is never kept, and a secret is hidden in both.
    assert_eq!((typed.seq, typed.session_id), (0, session.clone()));
    let record = harness.record(&session);
    assert!(
        !record
            .iter()
            .any(|kind| matches!(kind, EventKind::AssistantTyping { .. }))
    );
    let said = record.iter().find_map(|kind| match kind {
        EventKind::AssistantText { text } => Some(text.clone()),
        _ => None,
    });
    assert_eq!(said, Some(format!("Sincap {MASK}")));
    assert!(!format!("{record:?}").contains("TokensSpent"));
}

#[tokio::test]
async fn typing_is_masked_as_a_whole() {
    let server = ModelServer::chatting(&[MODEL], |_| {
        vec![
            stream_head(),
            stream_text("sk-ant-api03-abc"),
            Step::Wait(Duration::from_millis(200)),
            stream_text("defghijklmnopqrstuvwxyz0123456789"),
            Step::Hold,
        ]
    });
    let mut harness = harness("typing-mask", server.port);
    harness.switch_on().await;
    harness.start("selam").await.expect("it starts");

    let whole = harness
        .until(|kind| matches!(kind, EventKind::AssistantTyping { text } if !text.contains("sk-")))
        .await;

    assert_eq!(
        whole.kind,
        EventKind::AssistantTyping {
            text: MASK.to_owned()
        }
    );
    harness.core.stop_all_sessions().await;
}

#[tokio::test]
async fn session_goes_on_after_a_restart_with_what_was_said() {
    let server = ModelServer::chatting(&[MODEL], |_| reply(&["cevap"]));
    let mut first = harness("resume", server.port);
    first.switch_on().await;
    let session = first.start("bir").await.expect("it starts");
    first.until_turn_ends().await;
    first.core.stop_all_sessions().await;
    let dir = first.dir.clone();
    drop(first);

    let mut second = harness_in(&dir, server.port);
    second.send(&session, "iki", Delivery::Queue).await;
    second.until_turn_ends().await;

    assert_eq!(contents(&server.chats()[1]), ["bir", "cevap", "iki"]);
    assert_eq!(second.core.sessions().expect("a list").len(), 1);
}

#[tokio::test]
async fn interrupting_keeps_what_was_written_and_goes_on_from_there() {
    let server = ModelServer::chatting(&[MODEL], |chat| {
        if contents(chat).len() == 1 {
            vec![stream_head(), stream_text("Yarım söz"), Step::Hold]
        } else {
            reply(&["Tamam"])
        }
    });
    let mut harness = harness("interrupt", server.port);
    harness.switch_on().await;
    let session = harness.start("anlat").await.expect("it starts");
    harness
        .until(|kind| matches!(kind, EventKind::AssistantTyping { .. }))
        .await;

    harness.send(&session, "dur", Delivery::Interrupt).await;
    harness.until(|kind| is_said(kind, "Tamam")).await;
    harness.until_turn_ends().await;

    assert_eq!(contents(&server.chats()[1]), ["anlat", "Yarım söz", "dur"]);
    let said: Vec<String> = harness
        .record(&session)
        .into_iter()
        .filter_map(|kind| match kind {
            EventKind::UserMessage { text } | EventKind::AssistantText { text } => Some(text),
            _ => None,
        })
        .collect();
    assert_eq!(said, ["anlat", "Yarım söz", "dur", "Tamam"]);
    assert_eq!(server.hang_ups(), 1);
}

#[tokio::test]
async fn switching_off_ends_the_sessions_and_the_model_is_not_talked_to_again() {
    let server = ModelServer::chatting(&[MODEL], |_| {
        vec![stream_head(), stream_text("Uzun"), Step::Hold]
    });
    for looking_off in [false, true] {
        let mut harness = harness("switch-off", server.port);
        harness.switch_on().await;
        let session = harness.start("anlat").await.expect("it starts");
        harness
            .until(|kind| matches!(kind, EventKind::AssistantTyping { .. }))
            .await;

        if looking_off {
            harness.core.set_local_model_finding(false).await
        } else {
            harness.core.set_local_model_enabled(MODEL_ID, false).await
        }
        .expect("it is saved");
        harness
            .until(|kind| {
                matches!(
                    kind,
                    EventKind::SessionEnded {
                        reason: EndReason::Stopped
                    }
                )
            })
            .await;
        let connections = server.connections();
        let again = harness
            .core
            .send_message(&session, "devam".to_owned(), Delivery::Queue)
            .await;
        tokio::time::sleep(Duration::from_millis(100)).await;

        assert!(matches!(again, Err(CoreError::LocalModelUnavailable)));
        assert_eq!(server.connections(), connections);
        assert!(
            harness
                .record(&session)
                .iter()
                .any(|kind| is_said(kind, "Uzun"))
        );
    }
}

#[tokio::test]
async fn server_that_is_gone_is_told_in_the_chat_and_the_session_stays() {
    let mut harness = {
        let server = ModelServer::chatting(&[MODEL], |_| reply(&["cevap"]));
        let harness = harness("gone", server.port);
        harness.switch_on().await;
        harness
    };
    // The same choices, with nothing at the port any more.
    let dir = harness.dir.clone();
    harness.core.stop_all_sessions().await;
    drop(harness);
    harness = harness_in(&dir, silent_port());

    let session = harness.start("selam").await.expect("the model is on");
    harness.until_turn_ends().await;

    assert!(harness.record(&session).iter().any(|kind| matches!(
        kind,
        EventKind::LocalReplyNotice {
            notice: LocalNotice::ServerUnreachable
        }
    )));
    assert!(harness.core.sessions().expect("a list")[0].running);
}

#[tokio::test]
async fn work_is_handed_to_a_local_session_and_from_it() {
    let server = ModelServer::chatting(&[MODEL], |_| reply(&["cevap"]));
    let mut harness = harness("handoff", server.port);
    harness.switch_on().await;
    let from = harness.start("bir").await.expect("it starts");
    harness.until_turn_ends().await;
    let to = harness.start("iki").await.expect("it starts");
    harness.until_turn_ends().await;

    harness
        .core
        .hand_off(&from, &to, "sürdür".to_owned())
        .await
        .expect("the work goes");
    harness.until_turn_ends().await;
    // A new session would need a model nobody chose.
    let to_new = harness
        .core
        .hand_off_to_new(&from, AgentKind::Local, "sürdür".to_owned())
        .await;

    let last = server.chats().pop().expect("a chat");
    assert!(
        contents(&last)[2].contains("A local model"),
        "{:?}",
        contents(&last)
    );
    assert!(matches!(to_new, Err(CoreError::LocalModelUnavailable)));
}

#[tokio::test]
async fn chat_with_a_local_model_can_be_moved_to_an_agent_but_not_to_a_local_model() {
    let server = ModelServer::chatting(&[MODEL], |_| reply(&["cevap"]));
    let mut harness = harness("move", server.port);
    harness.switch_on().await;
    harness
        .core
        .save_workspace_settings(WorkspaceSettings {
            moving_chats_on: true,
            ..WorkspaceSettings::default()
        })
        .expect("it is saved");
    let session = harness.start("soru").await.expect("it starts");
    harness.until_turn_ends().await;

    let to_claude = harness.core.preview_move(&session, AgentKind::Claude);
    let to_local = harness.core.preview_move(&session, AgentKind::Local);

    let text = to_claude.expect("it can go").text;
    assert!(text.contains("soru") && text.contains("cevap"), "{text}");
    assert!(matches!(to_local, Err(CoreError::InvalidMove)));
}

/// It has no tools, so an agent that may do nothing can run on it.
#[tokio::test]
async fn agent_that_may_do_nothing_can_run_on_a_local_model() {
    let server = ModelServer::chatting(&[MODEL], |_| reply(&["cevap"]));
    let mut harness = harness("definition", server.port);
    harness.switch_on().await;
    harness
        .core
        .save_agent_definitions(vec![AgentDefinition {
            runs_on: None,
            effort: None,
            character: None,
            id: "danisman".to_owned(),
            name: "Danışman".to_owned(),
            role: "Yalnızca fikir verir.".to_owned(),
            role_id: None,
            permissions: AgentPermissions::NONE,
        }])
        .await
        .expect("it is saved");

    let new = NewSession {
        agent: AgentKind::Local,
        cwd: harness.dir.clone(),
        prompt: "selam".to_owned(),
        model: Some(MODEL_ID.to_owned()),
        definition_id: Some("danisman".to_owned()),
    };
    harness.core.start_session(new).await.expect("it starts");
    harness.until_turn_ends().await;

    let chat = server.chats().remove(0);
    assert_eq!(chat["messages"][0]["role"], "system");
    assert!(contents(&chat)[0].contains("Danışman"));
}

#[tokio::test]
async fn pausing_all_holds_a_reply_back_until_it_goes_on() {
    let server = ModelServer::chatting(&[MODEL], |_| {
        let mut steps = vec![Step::Wait(Duration::from_millis(300))];
        steps.extend(reply(&["cevap"]));
        steps
    });
    let mut harness = harness("pause", server.port);
    harness.switch_on().await;
    harness.start("selam").await.expect("it starts");
    harness
        .until(|kind| matches!(kind, EventKind::SessionStarted { .. }))
        .await;

    harness.core.pause_all().await;
    harness
        .until(|kind| matches!(kind, EventKind::AgentSuspended))
        .await;
    let meanwhile = timeout(Duration::from_millis(600), harness.events.recv()).await;
    harness.core.resume_all().await;

    assert!(meanwhile.is_err(), "{meanwhile:?}");
    harness.until(|kind| is_said(kind, "cevap")).await;
}
