//! The window's requests about what agents remember, who may make them, and
//! what a backup does with it. On a real store in a folder of the test's
//! own.

use phoenix_adapter_claude::ClaudeHistory;
use phoenix_core::{
    AgentLauncher, AgentOutput, AgentSession, Core, KeepAwake, LaunchRequest, ModelsError,
    Recorder, finish_restore,
};
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, AuditCheck, AuditState, BackupClosed,
    BackupOpening, BackupPart, BackupPreview, BackupRestore, BackupWrite, ErrorCode, MemoryAct,
    MemoryListing, MemoryOrigin, MemoryReply, MemoryRequest, MemorySettings, MemorySource,
    MemoryState, MemoryTool, Request, ResponseBody,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store, StoredMemory};
use phoenixd::{CoreService, Role, Service, Workspace};
use serde_json::json;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;

const PROJECT: &str = "C:/kod/odyssey";

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

/// No agent is started here.
struct NoAgent;

impl AgentSession for NoAgent {
    async fn send_user_message(&mut self, _: &str) -> Result<(), String> {
        Ok(())
    }

    async fn next_output(&mut self) -> Option<AgentOutput> {
        None
    }

    async fn stop(&mut self) {}

    fn process_id(&self) -> Option<u32> {
        None
    }

    fn suspend(&mut self) -> Result<(), String> {
        Ok(())
    }

    fn resume(&mut self) -> Result<(), String> {
        Ok(())
    }

    fn suspension_limit(&self) -> Option<Duration> {
        None
    }
}

struct NoAgents;

impl AgentLauncher for NoAgents {
    type Session = NoAgent;

    async fn status(&self) -> Vec<AgentReport> {
        Vec::new()
    }

    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        Err(ModelsError::NoAnswer)
    }

    async fn launch(&self, _: &LaunchRequest) -> Result<NoAgent, AgentState> {
        Err(AgentState::CliMissing)
    }
}

fn key() -> DatabaseKey {
    DatabaseKey::from_bytes(&[0x26; KEY_LEN]).expect("valid length")
}

fn place(name: &str) -> PathBuf {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("hafiza-{name}"));
    for folder in ["veri", "usb/yedek"] {
        fs::create_dir_all(dir.join(folder)).expect("the folder is made");
    }
    dir
}

/// Phoenix started on what is in `dir`, as the core process starts it.
fn start(dir: &Path) -> CoreService<NoAgents> {
    let data = dir.join("veri");
    let database = data.join("phoenix.db");
    drop(Store::open(&database, &key()).expect("store opens"));
    finish_restore(&database, &key()).expect("nothing is in the way");
    let store = Store::open(&database, &key()).expect("store opens");
    let core = Arc::new(Core::new(NoAgents, Recorder::new(store), NoSleepControl));
    let backups = core.backups(database, key());
    CoreService::new(
        core,
        ClaudeHistory::new(dir.join("projects")),
        Arc::new(Workspace::new(data.join("checkpoints"))),
    )
    .with_backups(backups)
}

fn put(dir: &Path, id: &str, text: &str, state: MemoryState) {
    let memory = StoredMemory {
        id: id.to_owned(),
        project: PROJECT.to_owned(),
        text: text.to_owned(),
        state,
        origin: MemoryOrigin {
            agent: AgentKind::Codex,
            name: Some("Belgeci".to_owned()),
            model: None,
            source: MemorySource::Session {
                session_id: "yok".to_owned(),
                message: None,
            },
        },
        sources: Vec::new(),
        merged_into: None,
        proposed_at_ms: 1,
        kept_at_ms: (state == MemoryState::Kept).then_some(2),
    };
    Store::open(&dir.join("veri/phoenix.db"), &key())
        .expect("store opens")
        .add_memory(&memory)
        .expect("written");
}

async fn ask(service: &CoreService<NoAgents>, request: Request) -> ResponseBody {
    let answer = service.call(Role::Client, request).await;
    answer.expect("the window is answered")
}

async fn memory(service: &CoreService<NoAgents>, request: MemoryRequest) -> MemoryReply {
    match ask(service, Request::Memory { request }).await {
        ResponseBody::Memory { reply } => reply,
        other => panic!("expected an answer of the memory, got {other:?}"),
    }
}

async fn listing(service: &CoreService<NoAgents>) -> MemoryListing {
    let project = Some(PROJECT.to_owned());
    match memory(service, MemoryRequest::List { project }).await {
        MemoryReply::Listing { listing } => listing,
        other => panic!("expected a listing, got {other:?}"),
    }
}

fn on() -> MemorySettings {
    MemorySettings {
        on: true,
        merge_on: true,
        merge_limit_cents: 200,
        ..MemorySettings::default()
    }
}

#[tokio::test]
async fn helper_may_only_use_the_agents_tools_and_the_window_only_the_users_side() {
    let dir = place("roller");
    let service = start(&dir);
    put(&dir, "a", "Testler pytest ile.", MemoryState::Waiting);
    let fingerprint = listing(&service).await.entries[0].fingerprint.clone();

    for request in [
        MemoryRequest::Answer {
            id: "a".to_owned(),
            fingerprint,
            keep: true,
        },
        MemoryRequest::Delete { id: "a".to_owned() },
        MemoryRequest::SetSettings { settings: on() },
        MemoryRequest::List { project: None },
    ] {
        let refused = service
            .call(Role::Broker, Request::Memory { request })
            .await
            .expect_err("the agent's own tools can read the helper's token");
        assert_eq!(refused.code, ErrorCode::Forbidden);
    }
    let use_memory = || Request::UseMemory {
        key: "uydurma".to_owned(),
        tool: MemoryTool::Search,
        input: json!({ "query": "test" }),
    };
    let from_window = service.call(Role::Client, use_memory()).await;
    assert_eq!(
        from_window.expect_err("it is the helper's").code,
        ErrorCode::Forbidden
    );
    let guessed = service.call(Role::Broker, use_memory()).await;
    assert!(matches!(
        guessed,
        Ok(ResponseBody::MemoryAnswer { done: false, .. })
    ));
    assert_eq!(
        listing(&service).await.entries[0].state,
        MemoryState::Waiting
    );
}

#[tokio::test]
async fn audit_tells_that_the_memory_is_on() {
    let dir = place("denetim");
    let service = start(&dir);
    let found =
        async |service: &CoreService<NoAgents>| match ask(service, Request::AuditSecurity).await {
            ResponseBody::SecurityAudit { audit } => audit
                .findings
                .into_iter()
                .find(|finding| matches!(finding.check, AuditCheck::Memory { .. }))
                .expect("it is looked at"),
            other => panic!("expected an audit, got {other:?}"),
        };

    assert_eq!(found(&service).await.state, AuditState::Passed);
    let settings = MemoryRequest::SetSettings { settings: on() };
    assert_eq!(memory(&service, settings).await, MemoryReply::Done);

    let finding = found(&service).await;
    assert_eq!(finding.state, AuditState::Loosened);
    assert_eq!(
        finding.check,
        AuditCheck::Memory {
            on: true,
            merging: true,
            past_sessions: false,
            keeps_unasked: false,
            across_projects: false,
        }
    );
}

async fn preview(service: &CoreService<NoAgents>, file: &str) -> BackupPreview {
    let request = Request::PreviewBackup {
        file: file.to_owned(),
        key_file: None,
    };
    match ask(service, request).await {
        ResponseBody::BackupPreview {
            opening: BackupOpening::Ready { preview },
        } => preview,
        other => panic!("expected a preview, got {other:?}"),
    }
}

#[tokio::test]
async fn backup_brings_the_memories_back_and_the_user_is_asked_about_each_again() {
    let dir = place("yedek");
    let service = start(&dir);
    put(&dir, "a", "Testler pytest ile.", MemoryState::Kept);
    put(&dir, "b", "Eski söz.", MemoryState::Archived);
    memory(&service, MemoryRequest::SetSettings { settings: on() }).await;
    let folder = dir.join("usb").join("yedek").display().to_string();
    ask(&service, Request::SetBackupFolder { folder }).await;
    let written = ask(
        &service,
        Request::MakeBackup {
            hide_secrets: false,
        },
    )
    .await;
    let ResponseBody::BackupWrite {
        write: BackupWrite::Written { file },
    } = written
    else {
        panic!("expected a file, got {written:?}");
    };
    memory(&service, MemoryRequest::Delete { id: "a".to_owned() }).await;

    let seen = preview(&service, &file).await;
    assert!(seen.closed.contains(&BackupClosed::MemoryForAgents));
    assert!(seen.closed.contains(&BackupClosed::Memories { count: 1 }));
    let told: Vec<_> = seen
        .changes
        .iter()
        .filter(|change| change.part == BackupPart::Memory)
        .map(|change| (change.before, change.after))
        .collect();
    assert_eq!(told, [(Some(1), Some(2))]);
    let restored = ask(
        &service,
        Request::RestoreBackup {
            file,
            key_file: None,
            fingerprint: seen.fingerprint,
            hide_secrets: false,
        },
    )
    .await;
    assert!(matches!(
        restored,
        ResponseBody::BackupRestore {
            restore: BackupRestore::Prepared { .. }
        }
    ));
    drop(service);
    let service = start(&dir);

    let listing = listing(&service).await;
    assert!(!listing.settings.on && !listing.settings.merge_on);
    let states: Vec<_> = listing
        .entries
        .iter()
        .map(|entry| (entry.text.as_str(), entry.state))
        .collect();
    assert_eq!(
        states,
        [
            ("Eski söz.", MemoryState::Archived),
            ("Testler pytest ile.", MemoryState::Waiting),
        ]
    );
    assert_eq!(listing.log[0].act, MemoryAct::BackupRestored { count: 1 });
}
