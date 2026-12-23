//! The window's requests about the user's commands and skills, on real
//! folders made for each test. The home folder is one of them.

use phoenix_adapter_claude::ClaudeHistory;
use phoenix_core::{
    AgentLauncher, AgentOutput, AgentSession, Core, KeepAwake, LaunchRequest, Library, ModelsError,
    Recorder,
};
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, ErrorCode, EventKind, LibraryListing,
    LibraryOpening, LibraryPreview, LibrarySave, Request, ResponseBody, SessionChoices, VaultTool,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenixd::{CoreService, Role, Service, Workspace};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;

const MARK: &str = "yalnizca-ekranda-gorunen-sozcuk";

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

/// An agent that says where it works and nothing more.
struct SilentAgent {
    cwd: Option<PathBuf>,
}

impl AgentSession for SilentAgent {
    async fn send_user_message(&mut self, _text: &str) -> Result<(), String> {
        Ok(())
    }

    async fn next_output(&mut self) -> Option<AgentOutput> {
        let Some(cwd) = self.cwd.take() else {
            return std::future::pending().await;
        };
        Some(AgentOutput::Event(EventKind::SessionStarted {
            agent: AgentKind::Claude,
            agent_session_id: None,
            model: None,
            cli_version: None,
            cwd: cwd.display().to_string(),
        }))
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

struct SilentAgents;

impl AgentLauncher for SilentAgents {
    type Session = SilentAgent;

    async fn status(&self) -> Vec<AgentReport> {
        Vec::new()
    }

    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        Err(ModelsError::NoAnswer)
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<SilentAgent, AgentState> {
        Ok(SilentAgent {
            cwd: Some(request.cwd.clone()),
        })
    }
}

struct Bench {
    dir: PathBuf,
    core: Arc<Core<SilentAgents>>,
    service: CoreService<SilentAgents>,
}

fn bench(name: &str) -> Bench {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("raf-{name}"));
    let data = dir.join("veri");
    fs::create_dir(&data).expect("the data folder is made");
    let key = DatabaseKey::from_bytes(&[8; KEY_LEN]).expect("valid length");
    let store = Store::open(&data.join("phoenix.db"), &key).expect("store opens");
    let core = Core::new(SilentAgents, Recorder::new(store), NoSleepControl);
    let core = Arc::new(core.protecting(vec![data.clone()]));
    let library = Library::new(Some(dir.join("ev")), data.join("library-copies"));
    let service = CoreService::new(
        Arc::clone(&core),
        ClaudeHistory::new(dir.join("projects")),
        Arc::new(Workspace::new(data.join("checkpoints"))),
    )
    .with_library(library);
    Bench { dir, core, service }
}

impl Bench {
    fn put(&self, path: &str, text: &str) -> PathBuf {
        let file = self.dir.join(path);
        fs::create_dir_all(file.parent().expect("a folder")).expect("the folder is made");
        fs::write(&file, text).expect("the file is written");
        file
    }

    async fn ask(&self, request: Request) -> ResponseBody {
        let answer = self.service.call(Role::Client, request).await;
        answer.expect("the window is answered")
    }

    async fn look(&self) -> LibraryListing {
        match self.ask(Request::ListLibrary).await {
            ResponseBody::Library { listing } => listing,
            other => panic!("expected a listing, got {other:?}"),
        }
    }

    async fn start_in(&self, folder: &Path) -> String {
        let request = Request::StartSession {
            cwd: folder.display().to_string(),
            prompt: "merhaba".to_owned(),
            agent: AgentKind::Claude,
            model: None,
            effort: None,
            definition_id: None,
            routing: None,
            choices: SessionChoices::default(),
        };
        let mut events = self.core.subscribe();
        let ResponseBody::SessionStarted { session_id } = self.ask(request).await else {
            panic!("a session starts");
        };
        let announced = async {
            loop {
                let event = events.recv().await.expect("the stream is open");
                if matches!(event.kind, EventKind::SessionStarted { .. }) {
                    return;
                }
            }
        };
        tokio::time::timeout(Duration::from_secs(10), announced)
            .await
            .expect("the agent says where it works");
        session_id
    }

    /// Opens the file, looks at the change and saves it, as the window does.
    async fn change(&self, id: &str, text: &str) -> LibrarySave {
        let (id, text) = (id.to_owned(), text.to_owned());
        let opened = self.ask(Request::OpenLibraryFile { id: id.clone() }).await;
        let ResponseBody::LibraryFile {
            opening: LibraryOpening::Opened { version, .. },
        } = opened
        else {
            panic!("it opens: {opened:?}");
        };
        let shown = self
            .ask(Request::PreviewLibraryFile {
                id: id.clone(),
                text: text.clone(),
                version: version.clone(),
            })
            .await;
        let ResponseBody::LibraryPreview {
            preview: LibraryPreview::Ready { fingerprint, .. },
        } = shown
        else {
            panic!("it is shown: {shown:?}");
        };
        let saved = self
            .ask(Request::SaveLibraryFile {
                id,
                text,
                version,
                fingerprint,
            })
            .await;
        match saved {
            ResponseBody::LibrarySave { save } => save,
            other => panic!("expected a save, got {other:?}"),
        }
    }
}

fn about_the_library(id: &str) -> [Request; 4] {
    let (id, text) = (|| id.to_owned(), || "x".to_owned());
    [
        Request::ListLibrary,
        Request::OpenLibraryFile { id: id() },
        Request::PreviewLibraryFile {
            id: id(),
            text: text(),
            version: text(),
        },
        Request::SaveLibraryFile {
            id: id(),
            text: text(),
            version: text(),
            fingerprint: text(),
        },
    ]
}

/// The helper's connection carries what agents ask for, also with a key to
/// the vault.
#[tokio::test]
async fn an_agents_connection_can_neither_see_nor_change_a_command() {
    let bench = bench("rol");
    let file = bench.put("ev/.claude/commands/a.md", "bir\n");
    let id = bench.look().await.entries[0].id.clone();

    for request in about_the_library(&id) {
        let text = format!("{request:?}");
        let refusal = bench
            .service
            .call(Role::Broker, request)
            .await
            .expect_err("the helper is refused");
        assert_eq!(refusal.code, ErrorCode::Forbidden, "{text}");
    }
    let through_the_vault = Request::UseVault {
        key: "x".to_owned(),
        tool: VaultTool::Write,
        input: serde_json::json!({ "path": file, "text": "x" }),
    };
    let answer = bench.service.call(Role::Broker, through_the_vault).await;
    assert!(
        matches!(answer, Ok(ResponseBody::VaultAnswer { done: false, .. })),
        "{answer:?}"
    );
    assert_eq!(fs::read_to_string(file).expect("read"), "bir\n");
}

#[tokio::test]
async fn nothing_can_be_opened_before_the_window_asks_for_a_look() {
    let first = bench("once");
    first.put("ev/.claude/commands/a.md", "bir\n");
    let id = first.look().await.entries[0].id.clone();
    let second = CoreService::new(
        Arc::clone(&first.core),
        ClaudeHistory::new(first.dir.join("projects")),
        Arc::new(Workspace::new(first.dir.join("veri/checkpoints"))),
    )
    .with_library(Library::new(
        Some(first.dir.join("ev")),
        first.dir.join("veri/library-copies"),
    ));

    let answer = second
        .call(Role::Client, Request::OpenLibraryFile { id })
        .await;

    assert!(
        matches!(
            answer,
            Ok(ResponseBody::LibraryFile {
                opening: LibraryOpening::Closed { .. }
            })
        ),
        "{answer:?}"
    );
}

#[tokio::test]
async fn projects_are_those_of_the_listed_sessions_and_a_worktree_is_its_repository() {
    let bench = bench("proje");
    for path in [
        "ev/.claude/commands/ev.md",
        "odyssey/.claude/commands/proje.md",
        "odyssey/.wt/dal/.claude/commands/kopya.md",
        "eski/.claude/commands/eski.md",
    ] {
        bench.put(path, "x");
    }
    bench.start_in(&bench.dir.join("odyssey")).await;
    bench.start_in(&bench.dir.join("odyssey/.wt/dal")).await;
    let removed = bench.start_in(&bench.dir.join("eski")).await;
    bench
        .ask(Request::RemoveSession {
            session_id: removed,
        })
        .await;

    let entries = bench.look().await.entries;

    let names: Vec<&str> = entries.iter().map(|entry| entry.name.as_str()).collect();
    assert_eq!(names, ["ev", "proje"]);
    assert_eq!(entries[0].project, None);
    let project = entries[1].project.as_deref().expect("a project's");
    assert_eq!(Path::new(project), bench.dir.join("odyssey"));
}

#[tokio::test]
async fn what_the_files_say_reaches_no_record_and_no_package() {
    let bench = bench("kayit");
    bench.put("ev/.claude/commands/a.md", MARK);
    bench.start_in(&bench.dir).await;
    let mut events = bench.core.subscribe();

    let id = bench.look().await.entries[0].id.clone();
    let saved = bench.change(&id, &format!("{MARK} iki")).await;

    let LibrarySave::Saved { kept_at, .. } = saved else {
        panic!("{saved:?}");
    };
    assert_eq!(fs::read_to_string(&kept_at).expect("kept"), MARK);
    while let Ok(event) = events.try_recv() {
        assert!(!format!("{event:?}").contains(MARK), "{event:?}");
    }
    let query = MARK.to_owned();
    let found = bench.ask(Request::SearchSessions { query }).await;
    assert!(
        matches!(&found, ResponseBody::SearchResults { results, .. } if results.is_empty()),
        "{found:?}"
    );
    let ResponseBody::DiagnosticPackage { text } = bench.ask(Request::DiagnosticPackage).await
    else {
        panic!("a package is made");
    };
    assert!(!text.contains(MARK));
    assert!(!text.contains("library-copies"));
}
