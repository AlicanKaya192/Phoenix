//! T7: a secret that passes through an agent's output never reaches the
//! disk, a search result, the journal or the window in readable form.

use phoenix_adapter_claude::{BrokerLink, ClaudeHistory};
use phoenix_core::{ClaudeLauncher, Core, KeepAwake, Recorder};
use phoenix_protocol::{AgentKind, EventKind, Request, ResponseBody};
use phoenix_store::{DatabaseKey, Journal, KEY_LEN, MASK, SearchWords, Store};
use phoenixd::{CoreService, Role, Service, Workspace};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;

/// Key-shaped, not a real credential.
const SECRET: &str = "sk-ant-api03-AbCdEfGhIjKlMnOpQrStUvWxYz0123456789";

fn work_dir(name: &str) -> PathBuf {
    phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("t7-{name}"))
}

fn file_contains(path: &PathBuf, needle: &str) -> bool {
    let bytes = fs::read(path).expect("file is readable");
    bytes
        .windows(needle.len())
        .any(|window| window == needle.as_bytes())
}

#[test]
fn secret_in_an_event_is_masked_on_disk_in_replay_and_in_search() {
    let path = work_dir("store").join("phoenix.db");
    let key = DatabaseKey::from_bytes(&[5; KEY_LEN]).expect("valid length");
    let store = Store::open(&path, &key).expect("store opens");
    let tool_output = EventKind::ToolFinished {
        tool_use_id: "toolu_01".to_owned(),
        is_error: false,
        output: format!("ANTHROPIC_KEY değeri {SECRET} olarak bulundu"),
    };

    let written = store
        .append("s-1", 1, &tool_output)
        .expect("event is written");

    let expected = EventKind::ToolFinished {
        tool_use_id: "toolu_01".to_owned(),
        is_error: false,
        output: format!("ANTHROPIC_KEY değeri {MASK} olarak bulundu"),
    };
    assert_eq!(written.kind, expected);
    let replayed = store.events_after("s-1", 0).expect("events are readable");
    assert_eq!(replayed, vec![written]);
    let told = EventKind::AssistantText {
        text: format!("Anahtar: {SECRET} olarak bulundu"),
    };
    store.append("s-1", 2, &told).expect("event is written");
    let search = |query: &str| {
        let words = SearchWords::new(query).expect("a word");
        store.search(&words, 9).expect("search runs")
    };
    assert!(search(SECRET).is_empty());
    let shown: String = search("olarak bulundu")[0]
        .snippet
        .iter()
        .map(|part| part.text.as_str())
        .collect();
    assert_eq!(shown, format!("Anahtar: {MASK} olarak bulundu"));
    drop(store);
    assert!(!file_contains(&path, SECRET));
}

#[test]
fn secret_in_a_journal_line_is_masked_in_the_file() {
    let path = work_dir("journal").join("phoenix.log");
    let journal = Journal::open(&path).expect("journal opens");

    journal
        .record(
            1,
            &format!("adapter failed: Authorization rejected for {SECRET}"),
        )
        .expect("line is written");

    assert!(!file_contains(&path, SECRET));
    assert!(file_contains(&path, MASK));
}

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

fn service(dir: &Path) -> CoreService<ClaudeLauncher> {
    let key = DatabaseKey::from_bytes(&[6; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let launcher = ClaudeLauncher {
        broker: BrokerLink {
            program: dir.join("kullanilmaz"),
            environment: Vec::new(),
        },
        model: None,
        load_user_settings: false,
        instructions_folder: std::env::temp_dir(),
        history: ClaudeHistory::new(dir.join("projects")),
        newer: phoenix_adapter_claude::NewerModels::default(),
    };
    let core = Arc::new(Core::new(launcher, Recorder::new(store), NoSleepControl));
    CoreService::new(
        core,
        ClaudeHistory::new(dir.join("projects")),
        Arc::new(Workspace::new(dir.join("checkpoints"))),
    )
}

#[tokio::test]
async fn secret_in_an_old_cli_session_is_masked_before_the_window_sees_it() {
    let dir = work_dir("history");
    let projects = dir.join("projects");
    fs::create_dir_all(projects.join("C--kod")).expect("folder is created");
    let line = |text: &str| {
        serde_json::json!({"type": "user", "cwd": "C:/kod", "message": {"content": text}})
            .to_string()
    };
    fs::write(
        projects.join("C--kod").join("aaaa-1111.jsonl"),
        format!("{}\n", line(&format!("anahtar {SECRET} ile bağlan"))),
    )
    .expect("transcript is written");
    let service = service(&dir);

    let listed = service
        .call(Role::Client, Request::ListAgentHistory)
        .await
        .expect("history is listed");
    let read = service
        .call(
            Role::Client,
            Request::ReadAgentHistory {
                agent: AgentKind::Claude,
                agent_session_id: "aaaa-1111".to_owned(),
            },
        )
        .await
        .expect("transcript is read");

    let ResponseBody::AgentHistory { entries } = listed else {
        panic!("unexpected answer: {listed:?}");
    };
    assert_eq!(entries[0].title, format!("anahtar {MASK} ile bağlan"));
    assert_eq!(
        read,
        ResponseBody::AgentTranscript {
            events: vec![EventKind::UserMessage {
                text: format!("anahtar {MASK} ile bağlan")
            }]
        }
    );
}

/// What the user marks in their terminal goes this way before it is quoted.
#[tokio::test]
async fn secret_in_words_about_to_be_quoted_is_hidden_and_counted() {
    let service = service(&work_dir("quote"));
    let hide = async |text: String| {
        service
            .call(Role::Client, Request::HideSecrets { text })
            .await
    };

    assert_eq!(
        hide(format!("ortam: A={SECRET}\nB={SECRET}\n{MASK} önceden\n")).await,
        Ok(ResponseBody::SecretsHidden {
            text: format!("ortam: A={MASK}\nB={MASK}\n{MASK} önceden\n"),
            count: 2,
        })
    );
    assert_eq!(
        hide("1 failed, 3 passed".to_owned()).await,
        Ok(ResponseBody::SecretsHidden {
            text: "1 failed, 3 passed".to_owned(),
            count: 0,
        })
    );
    // An agent's helper has nothing to ask here.
    let asked = Request::HideSecrets {
        text: SECRET.to_owned(),
    };
    assert!(service.call(Role::Broker, asked).await.is_err());
}
