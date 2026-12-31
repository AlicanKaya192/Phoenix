//! The user's chats in other programs, asked for and taken over by the window.

use phoenix_adapter_claude::{BrokerLink, ClaudeHistory};
use phoenix_core::{ClaudeLauncher, Core, KeepAwake, Recorder};
use phoenix_protocol::{
    AgentHistoryEntry, AgentKind, ChatSource, ErrorCode, Event, EventKind, ExportProblem, Request,
    ResponseBody, SessionSummary,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenixd::{CoreService, OtherPrograms, Role, Service, Workspace};
use serde_json::json;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

struct Bench {
    service: CoreService<ClaudeLauncher>,
    dir: PathBuf,
}

fn bench(name: &str) -> Bench {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("past-{name}"));
    let key = DatabaseKey::from_bytes(&[4; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let history = ClaudeHistory::new(dir.join("projects"));
    let launcher = ClaudeLauncher {
        broker: BrokerLink {
            program: dir.join("kullanilmaz"),
            environment: Vec::new(),
        },
        model: None,
        load_user_settings: false,
        instructions_folder: dir.join("instructions"),
        history: history.clone(),
        newer: phoenix_adapter_claude::NewerModels::default(),
    };
    let scratch = dir.join("gecici");
    fs::create_dir_all(&scratch).expect("the folder is made");
    let core = Core::new(launcher, Recorder::new(store), NoSleepControl)
        .making_scratch_folders_in(scratch);
    let workspace = Arc::new(Workspace::new(dir.join("checkpoints")));
    let service = CoreService::new(Arc::new(core), history, workspace)
        .with_other_programs(OtherPrograms::new(dir.join("codex"), dir.join("gemini")));
    Bench { service, dir }
}

fn write(path: &Path, text: &str) {
    fs::create_dir_all(path.parent().expect("has a folder")).expect("the folder is made");
    fs::write(path, text).expect("written");
}

impl Bench {
    fn claude_session(&self, id: &str, text: &str) {
        let line = json!({"type": "user", "cwd": "C:/kod", "timestamp": "2026-12-18T20:11:02.123Z", "message": {"content": text}});
        let answer = json!({"type": "assistant", "message": {"content": [{"type": "text", "text": "Tamam"}]}});
        let path = self.dir.join(format!("projects/C--kod/{id}.jsonl"));
        write(&path, &format!("{line}\n{answer}\n"));
    }

    fn codex_thread(&self, id: &str, text: &str) {
        let meta = json!({"type": "session_meta", "payload": {"id": id, "cwd": "C:/kod/oyun", "originator": "Codex Desktop"}});
        let said = json!({"type": "event_msg", "timestamp": "2026-12-18T20:11:02.123Z", "payload": {"type": "user_message", "message": text}});
        let path = self.dir.join(format!(
            "codex/sessions/2026/12/18/rollout-2026-12-18T20-11-02-{id}.jsonl"
        ));
        write(&path, &format!("{meta}\n{said}\n"));
    }

    async fn ask(&self, request: Request) -> ResponseBody {
        let asked = self.service.call(Role::Client, request).await;
        asked.expect("it is answered")
    }

    async fn history(&self) -> Vec<AgentHistoryEntry> {
        match self.ask(Request::ListAgentHistory).await {
            ResponseBody::AgentHistory { entries } => entries,
            other => panic!("unexpected answer: {other:?}"),
        }
    }

    async fn sessions(&self) -> Vec<SessionSummary> {
        match self.ask(Request::ListSessions).await {
            ResponseBody::Sessions { sessions } => sessions,
            other => panic!("unexpected answer: {other:?}"),
        }
    }

    async fn events(&self, session_id: &str) -> Vec<Event> {
        let request = Request::ReplayEvents {
            session_id: session_id.to_owned(),
            after_seq: 0,
        };
        match self.ask(request).await {
            ResponseBody::Events { events } => events,
            other => panic!("unexpected answer: {other:?}"),
        }
    }
}

fn taking(agent: AgentKind, ids: &[&str]) -> Request {
    Request::TakeOverAgentSessions {
        agent,
        agent_session_ids: ids.iter().map(|id| (*id).to_owned()).collect(),
    }
}

fn taken(answer: ResponseBody) -> (Vec<String>, u32) {
    match answer {
        ResponseBody::ChatsTakenOver {
            session_ids,
            left_out,
        } => (session_ids, left_out),
        other => panic!("unexpected answer: {other:?}"),
    }
}

#[tokio::test]
async fn sessions_of_claude_code_and_codex_go_on_as_chats_and_come_only_once() {
    let bench = bench("agents");
    bench.claude_session("aaaa-1111", "README'yi oku");
    bench.codex_thread("bbbb-2222", "Oyunu bitir");
    let all = bench.history().await;
    assert_eq!(all.len(), 2);
    assert!(all.iter().all(|entry| !entry.taken_over));

    let codex = bench
        .ask(taking(AgentKind::Codex, &["bbbb-2222", "yok"]))
        .await;
    let (sessions, left_out) = taken(codex);
    assert_eq!((sessions.len(), left_out), (1, 1));
    let claude = bench.ask(taking(AgentKind::Claude, &["aaaa-1111"])).await;
    assert_eq!(taken(claude).0.len(), 1);

    let listed = bench.sessions().await;
    let from: Vec<_> = listed.iter().map(|chat| chat.brought_from).collect();
    assert_eq!(
        from,
        [Some(ChatSource::ClaudeCode), Some(ChatSource::Codex)]
    );
    let titles: Vec<&str> = listed.iter().map(|one| one.title.as_str()).collect();
    assert_eq!(titles, ["README'yi oku", "Oyunu bitir"]);
    assert_eq!(listed[1].cwd, "C:/kod/oyun");
    assert!(bench.history().await.iter().all(|entry| entry.taken_over));
    let again = bench.ask(taking(AgentKind::Codex, &["bbbb-2222"])).await;
    assert_eq!(taken(again), (Vec::new(), 0));

    let events = bench.events(&sessions[0]).await;
    assert!(events.iter().any(|event| matches!(
        &event.kind,
        EventKind::ChatTakenOver { source: ChatSource::Codex, chat_id, .. } if chat_id == "bbbb-2222"
    )));
    assert!(events.iter().any(|event| matches!(
        &event.kind,
        EventKind::SessionStarted { agent_session_id: Some(id), .. } if id == "bbbb-2222"
    )));
    assert_eq!(events[0].at_ms, 1_797_624_662_123);
}

#[tokio::test]
async fn chats_of_an_export_are_shown_first_and_taken_over_by_choice() {
    let bench = bench("export");
    let folder = bench.dir.join("indirilen");
    let chat = |id: &str, name: &str| {
        json!({"uuid": id, "name": name, "updated_at": "2026-12-18T20:11:03Z", "chat_messages": [
            {"sender": "human", "text": "Nereye gideyim?", "created_at": "2026-12-18T20:11:02Z"},
            {"sender": "assistant", "text": "Kaş'a", "created_at": "2026-12-18T20:11:03Z"},
        ]})
    };
    let export = json!([chat("u-1", "Gezi"), chat("u-2", "Yemek")]);
    write(&folder.join("conversations.json"), &export.to_string());
    let folder = folder.display().to_string();

    let look = || Request::ListChatExport {
        folder: folder.clone(),
    };
    let ResponseBody::ChatExport { chats, problem } = bench.ask(look()).await else {
        panic!("no export");
    };
    assert_eq!(problem, None);
    assert_eq!(chats.len(), 2);
    assert_eq!((chats[0].messages, chats[0].taken_over), (2, false));
    assert!(
        bench.sessions().await.is_empty(),
        "looking takes nothing over"
    );

    let request = Request::TakeOverChatExport {
        folder: folder.clone(),
        ids: vec!["u-1".to_owned()],
    };
    assert_eq!(taken(bench.ask(request).await).0.len(), 1);
    let listed = bench.sessions().await;
    assert_eq!(listed.len(), 1);
    assert_eq!(
        (listed[0].title.as_str(), listed[0].scratch),
        ("Gezi", true)
    );
    let ResponseBody::ChatExport { chats, .. } = bench.ask(look()).await else {
        panic!("no export");
    };
    let known: Vec<_> = chats
        .iter()
        .map(|chat| (chat.id.as_str(), chat.taken_over))
        .collect();
    assert_eq!(known, [("u-1", true), ("u-2", false)]);

    let empty = bench.ask(Request::ListChatExport {
        folder: bench.dir.join("gecici").display().to_string(),
    });
    assert!(matches!(
        empty.await,
        ResponseBody::ChatExport {
            problem: Some(ExportProblem::NoChats),
            ..
        }
    ));
}

#[tokio::test]
async fn nobody_but_the_window_may_bring_chats_in() {
    let bench = bench("roles");
    bench.claude_session("aaaa-1111", "README'yi oku");
    for request in [
        taking(AgentKind::Claude, &["aaaa-1111"]),
        Request::ListChatExport {
            folder: String::new(),
        },
        Request::TakeOverChatExport {
            folder: String::new(),
            ids: Vec::new(),
        },
    ] {
        let refused = bench.service.call(Role::Broker, request).await;
        assert_eq!(refused.expect_err("refused").code, ErrorCode::Forbidden);
    }
    assert!(bench.sessions().await.is_empty());
}
