//! The agent CLI's own sessions, as the window and the helper may ask for
//! them.

use phoenix_adapter_claude::{BrokerLink, ClaudeHistory};
use phoenix_core::{ClaudeLauncher, Core, KeepAwake, Recorder};
use phoenix_protocol::{AgentKind, ErrorCode, Request, ResponseBody};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenixd::{CoreService, Role, Service};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

fn service(name: &str) -> (CoreService<ClaudeLauncher>, PathBuf) {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("history-{name}"));
    let projects = dir.join("projects");
    let key = DatabaseKey::from_bytes(&[4; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let launcher = ClaudeLauncher {
        broker: BrokerLink {
            program: dir.join("kullanilmaz"),
            environment: Vec::new(),
        },
        model: None,
        load_user_settings: false,
    };
    let core = Arc::new(Core::new(launcher, Recorder::new(store), NoSleepControl));
    let service = CoreService::new(core, ClaudeHistory::new(projects.clone()));
    (service, projects)
}

fn write_transcript(projects: &Path, id: &str, text: &str) {
    let folder = projects.join("C--kod");
    fs::create_dir_all(&folder).expect("folder is created");
    let line = serde_json::json!({"type": "user", "cwd": "C:/kod", "message": {"content": text}});
    fs::write(folder.join(format!("{id}.jsonl")), format!("{line}\n"))
        .expect("transcript is written");
}

fn read_request(id: &str) -> Request {
    Request::ReadAgentHistory {
        agent: AgentKind::Claude,
        agent_session_id: id.to_owned(),
    }
}

#[tokio::test]
async fn window_lists_and_reads_the_cli_sessions() {
    let (service, projects) = service("window");
    write_transcript(&projects, "aaaa-1111", "README'yi oku");

    let listed = service
        .call(Role::Client, Request::ListAgentHistory)
        .await
        .expect("history is listed");
    let read = service
        .call(Role::Client, read_request("aaaa-1111"))
        .await
        .expect("transcript is read");

    let ResponseBody::AgentHistory { entries } = listed else {
        panic!("unexpected answer: {listed:?}");
    };
    assert_eq!(entries.len(), 1);
    assert_eq!(entries[0].agent_session_id, "aaaa-1111");
    assert_eq!(entries[0].title, "README'yi oku");
    assert!(matches!(read, ResponseBody::AgentTranscript { events } if events.len() == 1));
}

#[tokio::test]
async fn helper_may_not_read_the_history() {
    let (service, projects) = service("helper");
    write_transcript(&projects, "aaaa-1111", "README'yi oku");

    for request in [Request::ListAgentHistory, read_request("aaaa-1111")] {
        let refusal = service
            .call(Role::Broker, request)
            .await
            .expect_err("the helper is refused");
        assert_eq!(refusal.code, ErrorCode::Forbidden);
    }
}

#[tokio::test]
async fn bad_or_unknown_session_id_is_an_error_the_window_can_show() {
    let (service, projects) = service("errors");
    write_transcript(&projects, "aaaa-1111", "README'yi oku");

    let invalid = service
        .call(Role::Client, read_request("../aaaa-1111"))
        .await
        .expect_err("a path is refused");
    let unknown = service
        .call(Role::Client, read_request("bbbb-2222"))
        .await
        .expect_err("an unknown id is refused");

    assert_eq!(invalid.code, ErrorCode::InvalidRequest);
    assert_eq!(unknown.code, ErrorCode::UnknownSession);
}
