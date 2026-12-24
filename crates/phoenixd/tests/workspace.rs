//! The window's requests about the folders agents work in, on real git
//! repositories.

use phoenix_adapter_claude::ClaudeHistory;
use phoenix_core::{
    AgentLauncher, AgentOutput, AgentSession, Core, KeepAwake, LaunchRequest, ModelsError, Recorder,
};
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, ChangeKind, CheckpointInfo, CheckpointReason,
    CheckpointRestore, ErrorCode, EventKind, Request, ResponseBody, SessionChoices,
    WorkspaceSettings, WorktreeInfo, WorktreeRemoval,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenixd::{CoreService, Role, Service, Workspace, keep_checkpoints};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::sync::mpsc;

const STEP_TIMEOUT: Duration = Duration::from_secs(20);
const LOOK_AGAIN: Duration = Duration::from_millis(50);

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

type Script = mpsc::UnboundedSender<EventKind>;

/// Starts agents that do what the test tells them, or none when closed.
#[derive(Clone, Default)]
struct ToldAgents {
    started: Arc<Mutex<Vec<(PathBuf, Script)>>>,
    closed: bool,
}

struct ToldAgent(mpsc::UnboundedReceiver<EventKind>);

impl AgentSession for ToldAgent {
    async fn send_user_message(&mut self, _text: &str) -> Result<(), String> {
        Ok(())
    }

    async fn next_output(&mut self) -> Option<AgentOutput> {
        self.0.recv().await.map(AgentOutput::Event)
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

impl AgentLauncher for ToldAgents {
    type Session = ToldAgent;

    async fn status(&self) -> Vec<AgentReport> {
        Vec::new()
    }

    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        Err(ModelsError::NoAnswer)
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<ToldAgent, AgentState> {
        if self.closed {
            return Err(AgentState::LoginRequired);
        }
        let (script, told) = mpsc::unbounded_channel();
        self.started
            .lock()
            .unwrap()
            .push((request.cwd.clone(), script));
        Ok(ToldAgent(told))
    }
}

struct Bench {
    service: CoreService<ToldAgents>,
    agents: ToldAgents,
    project: PathBuf,
}

fn git(folder: &Path, args: &[&str]) -> String {
    let output = Command::new("git")
        .current_dir(folder)
        .args(args)
        .output()
        .expect("git runs");
    assert!(output.status.success(), "git {args:?}: {output:?}");
    String::from_utf8_lossy(&output.stdout).trim().to_owned()
}

/// A repository with one commit on `main`, and the core beside it.
fn bench(name: &str) -> Bench {
    bench_with(name, ToldAgents::default())
}

fn bench_with(name: &str, agents: ToldAgents) -> Bench {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("work-{name}"));
    let project = dir.join("proje");
    fs::create_dir_all(&project).expect("the project folder is made");
    git(&project, &["init", "-q", "-b", "main"]);
    for (key, value) in [
        ("user.name", "Test"),
        ("user.email", "test@example.invalid"),
        ("core.autocrlf", "false"),
    ] {
        git(&project, &["config", key, value]);
    }
    fs::write(project.join("ders.py"), "bir\niki\n").expect("the file is written");
    git(&project, &["add", "-A"]);
    git(&project, &["commit", "-q", "-m", "ilk"]);

    let data = dir.join("veri");
    fs::create_dir_all(&data).expect("the data folder is made");
    let key = DatabaseKey::from_bytes(&[6; KEY_LEN]).expect("valid length");
    let store = Store::open(&data.join("phoenix.db"), &key).expect("store opens");
    let scratch = dir.join("gecici");
    fs::create_dir_all(&scratch).expect("the temporary folder is made");
    let core = Core::new(agents.clone(), Recorder::new(store), NoSleepControl);
    let core = Arc::new(core.making_scratch_folders_in(scratch));
    let workspace = Arc::new(Workspace::new(data.join("checkpoints")));
    tokio::spawn(keep_checkpoints(
        Arc::clone(&core),
        Arc::clone(&workspace),
        core.subscribe(),
    ));
    let service = CoreService::new(core, ClaudeHistory::new(dir.join("projects")), workspace);
    Bench {
        service,
        agents,
        project,
    }
}

impl Bench {
    async fn ask(&self, request: Request) -> ResponseBody {
        self.service
            .call(Role::Client, request)
            .await
            .expect("the request is answered")
    }

    async fn start(&self, prompt: &str) -> String {
        let started = self.ask(self.session(prompt)).await;
        match started {
            ResponseBody::SessionStarted { session_id } => session_id,
            other => panic!("expected a session, got {other:?}"),
        }
    }

    fn session(&self, prompt: &str) -> Request {
        Request::StartSession {
            cwd: self.folder(),
            prompt: prompt.to_owned(),
            agent: AgentKind::Claude,
            model: None,
            effort: None,
            definition_id: None,
            routing: None,
            choices: SessionChoices::default(),
        }
    }

    fn folder(&self) -> String {
        self.project.display().to_string()
    }

    async fn use_worktrees(&self) {
        let settings = WorkspaceSettings {
            worktree_per_session: true,
            ..WorkspaceSettings::default()
        };
        self.ask(Request::SetWorkspaceSettings { settings }).await;
    }

    /// Where the newest agent works, and the way to tell it what to do.
    fn newest_agent(&self) -> (PathBuf, Script) {
        let started = self.agents.started.lock().unwrap();
        started.last().expect("an agent was started").clone()
    }

    async fn worktrees(&self) -> Vec<WorktreeInfo> {
        let folder = self.folder();
        match self.ask(Request::ListWorktrees { folder }).await {
            ResponseBody::Worktrees { worktrees } => worktrees,
            other => panic!("expected worktrees, got {other:?}"),
        }
    }

    async fn remove(&self, path: &str) -> WorktreeRemoval {
        let path = path.to_owned();
        match self.ask(Request::RemoveWorktree { path }).await {
            ResponseBody::WorktreeRemoval { removal } => removal,
            other => panic!("expected a removal, got {other:?}"),
        }
    }

    async fn checkpoints(&self) -> Vec<CheckpointInfo> {
        let folder = self.folder();
        match self.ask(Request::ListCheckpoints { folder }).await {
            ResponseBody::Checkpoints { checkpoints } => checkpoints,
            other => panic!("expected checkpoints, got {other:?}"),
        }
    }

    /// The checkpoints, once there are `count`.
    async fn checkpoints_reaching(&self, count: usize) -> Vec<CheckpointInfo> {
        tokio::time::timeout(STEP_TIMEOUT, async {
            loop {
                let checkpoints = self.checkpoints().await;
                if checkpoints.len() >= count {
                    return checkpoints;
                }
                tokio::time::sleep(LOOK_AGAIN).await;
            }
        })
        .await
        .expect("the checkpoints are taken in time")
    }

    /// Ends the running turn of a session and waits until that is on record.
    async fn finish_turn(&self, session: &str, script: &Script) {
        let done = EventKind::TurnFinished {
            is_error: false,
            context: None,
        };
        script.send(done.clone()).expect("the agent runs");
        let recorded = async {
            loop {
                let replay = Request::ReplayEvents {
                    session_id: session.to_owned(),
                    after_seq: 0,
                };
                let ResponseBody::Events { events } = self.ask(replay).await else {
                    panic!("expected events");
                };
                if events.iter().any(|event| event.kind == done) {
                    return;
                }
                tokio::time::sleep(LOOK_AGAIN).await;
            }
        };
        tokio::time::timeout(STEP_TIMEOUT, recorded)
            .await
            .expect("the turn ends");
        // The record comes just before the turn's place is given back.
        tokio::time::sleep(LOOK_AGAIN).await;
    }

    async fn restore(&self, id: &str) -> CheckpointRestore {
        let request = Request::RestoreCheckpoint {
            folder: self.folder(),
            id: id.to_owned(),
        };
        match self.ask(request).await {
            ResponseBody::CheckpointRestore { restore } => restore,
            other => panic!("expected a restore, got {other:?}"),
        }
    }
}

fn write_tool(id: &str) -> [EventKind; 2] {
    [
        EventKind::ToolStarted {
            tool_use_id: id.to_owned(),
            tool: "Write".to_owned(),
            input: serde_json::json!({ "file_path": "ders.py" }),
        },
        EventKind::ToolFinished {
            tool_use_id: id.to_owned(),
            is_error: false,
            output: String::new(),
        },
    ]
}

#[tokio::test]
async fn changed_files_are_listed_and_a_key_file_only_named() {
    let bench = bench("changes");
    fs::write(bench.project.join("ders.py"), "bir\nüç\n").expect("written");
    fs::write(bench.project.join(".env"), "ANAHTAR=cok-gizli-7788").expect("written");

    let folder = bench.folder();
    let answer = bench.ask(Request::ProjectChanges { folder }).await;
    let ResponseBody::ProjectChanges {
        changes: Some(changes),
    } = &answer
    else {
        panic!("expected changes, got {answer:?}");
    };
    assert_eq!(changes.branch.as_deref(), Some("main"));
    assert_eq!(changes.base, None);
    let files: Vec<_> = changes
        .files
        .iter()
        .map(|file| (file.path.as_str(), file.kind, file.hidden))
        .collect();
    assert_eq!(
        files,
        [
            (".env", ChangeKind::Added, true),
            ("ders.py", ChangeKind::Modified, false)
        ]
    );
    for path in [".env", "ders.py"] {
        let answer = bench
            .ask(Request::FileDifference {
                folder: bench.folder(),
                path: path.to_owned(),
            })
            .await;
        let shown = serde_json::to_string(&answer).expect("serialises");
        assert!(!shown.contains("cok-gizli"), "{shown}");
        assert_eq!(shown.contains("üç"), path == "ders.py", "{shown}");
    }
}

#[tokio::test]
async fn folder_without_a_repository_has_no_changes_worktrees_or_checkpoints() {
    let bench = bench("plain");
    // Beside the project, but outside every repository of the test's own.
    let outside = std::env::temp_dir().display().to_string();

    let folder = outside.clone();
    assert_eq!(
        bench.ask(Request::ProjectChanges { folder }).await,
        ResponseBody::ProjectChanges { changes: None }
    );
    let folder = outside.clone();
    assert_eq!(
        bench.ask(Request::ListWorktrees { folder }).await,
        ResponseBody::Worktrees { worktrees: vec![] }
    );
    assert_eq!(
        bench
            .ask(Request::ListCheckpoints { folder: outside })
            .await,
        ResponseBody::Checkpoints {
            checkpoints: vec![]
        }
    );
}

#[tokio::test]
async fn sessions_share_the_project_folder_until_the_user_wants_worktrees() {
    let bench = bench("shared");

    bench.start("Geri tuşunu düzelt").await;

    assert_eq!(bench.newest_agent().0, bench.project);
    assert!(bench.worktrees().await.is_empty());
}

#[tokio::test]
async fn session_gets_a_worktree_that_stays_while_it_is_open() {
    let bench = bench("worktree");
    bench.use_worktrees().await;

    let session = bench.start("Geri tuşunu düzelt").await;
    let (_, script) = bench.newest_agent();
    bench.start("Geri tuşunu düzelt").await;

    let (folder, _) = bench.newest_agent();
    assert!(folder.starts_with(bench.project.join(".wt")), "{folder:?}");
    let worktrees = bench.worktrees().await;
    assert_eq!(worktrees.len(), 2);
    let first = worktrees
        .iter()
        .find(|worktree| worktree.open_sessions == [session.clone()])
        .expect("the first session's worktree");
    assert!(
        first
            .branch
            .as_deref()
            .is_some_and(|branch| branch.starts_with("phoenix/geri-tusunu-duzelt-")),
        "{first:?}"
    );
    assert_eq!(first.base.as_deref(), Some("main"));

    assert_eq!(bench.remove(&first.path).await, WorktreeRemoval::InUse);
    // An idle agent still has the folder open.
    bench.finish_turn(&session, &script).await;
    assert_eq!(bench.remove(&first.path).await, WorktreeRemoval::InUse);
    assert!(Path::new(&first.path).is_dir());

    let stop = Request::StopSession {
        session_id: session,
    };
    bench.ask(stop).await;
    // Unsaved work is kept before the worktree goes.
    fs::write(Path::new(&first.path).join("yeni.py"), "x").expect("written");
    let removed = tokio::time::timeout(STEP_TIMEOUT, async {
        while bench.remove(&first.path).await != WorktreeRemoval::Removed {
            tokio::time::sleep(LOOK_AGAIN).await;
        }
    });
    removed.await.expect("the stopped session lets go");
    assert!(!Path::new(&first.path).exists());
    let branch = first.branch.as_deref().expect("a branch");
    assert!(git(&bench.project, &["branch", "--list", branch]).contains(branch));
}

#[tokio::test]
async fn agent_that_cannot_start_leaves_no_worktree_and_no_branch() {
    let bench = bench_with(
        "refused",
        ToldAgents {
            closed: true,
            ..ToldAgents::default()
        },
    );
    bench.use_worktrees().await;

    let refusal = bench
        .service
        .call(Role::Client, bench.session("Geri tuşu"))
        .await
        .expect_err("the agent does not start");

    assert_eq!(refusal.code, ErrorCode::AgentNotReady);
    assert!(bench.worktrees().await.is_empty());
    assert_eq!(git(&bench.project, &["branch"]), "* main");
}

#[tokio::test]
async fn project_goes_back_to_a_checkpoint_only_while_no_agent_works_there() {
    let bench = bench("checkpoints");
    let session = bench.start("dersi değiştir").await;
    let first = bench.checkpoints_reaching(1).await;
    assert_eq!(first[0].reason, CheckpointReason::Prompt);
    assert_eq!(first[0].session_id.as_deref(), Some(session.as_str()));
    assert_eq!(first[0].agent, Some(AgentKind::Claude));

    let (_, script) = bench.newest_agent();
    let file = bench.project.join("ders.py");
    fs::write(&file, "değişti\n").expect("written");
    for event in write_tool("t-1") {
        script.send(event).expect("the agent runs");
    }
    let both = bench.checkpoints_reaching(2).await;
    assert_eq!(both[0].reason, CheckpointReason::Tool);
    assert_eq!(both[0].files_changed, 1);

    let preview = Request::PreviewCheckpoint {
        folder: bench.folder(),
        id: first[0].id.clone(),
    };
    let ResponseBody::CheckpointPreview { changes } = bench.ask(preview).await else {
        panic!("expected a preview");
    };
    assert_eq!(changes.len(), 1);
    assert_eq!(fs::read_to_string(&file).expect("read"), "değişti\n");

    assert_eq!(bench.restore(&first[0].id).await, CheckpointRestore::Busy);
    assert_eq!(fs::read_to_string(&file).expect("read"), "değişti\n");

    bench.finish_turn(&session, &script).await;
    let restored = tokio::time::timeout(STEP_TIMEOUT, async {
        loop {
            match bench.restore(&first[0].id).await {
                CheckpointRestore::Busy => tokio::time::sleep(LOOK_AGAIN).await,
                CheckpointRestore::Restored { safety_id, .. } => return safety_id,
            }
        }
    })
    .await
    .expect("the turn ends");
    assert_eq!(fs::read_to_string(&file).expect("read"), "bir\niki\n");

    // The way back is a checkpoint too, so it can be undone.
    bench.restore(&restored).await;
    assert_eq!(fs::read_to_string(&file).expect("read"), "değişti\n");
}

#[tokio::test]
async fn agents_helper_may_do_none_of_this() {
    let bench = bench("helper");
    let folder = bench.folder();
    for request in [
        Request::ProjectChanges {
            folder: folder.clone(),
        },
        Request::RemoveWorktree {
            path: folder.clone(),
        },
        Request::RestoreCheckpoint {
            folder,
            id: "x".to_owned(),
        },
        Request::SetWorkspaceSettings {
            settings: WorkspaceSettings::default(),
        },
        Request::ForkSession {
            session_id: "x".to_owned(),
            seq: 1,
        },
        Request::GetSessionTree {
            session_id: "x".to_owned(),
        },
        Request::SummariseBranch {
            session_id: "x".to_owned(),
            model: None,
        },
        Request::ScratchFolder,
        scratch_session(),
        Request::SuggestSessions,
    ] {
        let refusal = bench
            .service
            .call(Role::Broker, request)
            .await
            .expect_err("the helper is refused");
        assert_eq!(refusal.code, ErrorCode::Forbidden);
    }
}

fn scratch_session() -> Request {
    Request::StartScratchSession {
        prompt: "birkaç dosyayı karşılaştır".to_owned(),
        agent: AgentKind::Claude,
        model: None,
        effort: None,
        definition_id: None,
        routing: None,
        choices: SessionChoices::default(),
    }
}

/// What an agent says of itself when it starts.
fn announced(folder: &Path) -> EventKind {
    EventKind::SessionStarted {
        agent: AgentKind::Claude,
        agent_session_id: Some("cli-1".to_owned()),
        model: None,
        cli_version: None,
        cwd: folder.display().to_string(),
    }
}

/// The folder is no repository, so a worktree of it would be an error.
#[tokio::test]
async fn session_without_a_project_works_in_the_folder_the_window_was_shown() {
    let bench = bench("scratch");
    bench.use_worktrees().await;
    let ResponseBody::ScratchFolder { path } = bench.ask(Request::ScratchFolder).await else {
        panic!("expected a folder");
    };

    let started = bench.ask(scratch_session()).await;

    let ResponseBody::SessionStarted { session_id } = started else {
        panic!("expected a session, got {started:?}");
    };
    let (folder, script) = bench.newest_agent();
    assert_eq!(folder, PathBuf::from(&path));
    script.send(announced(&folder)).expect("the agent runs");
    bench.finish_turn(&session_id, &script).await;
    let ResponseBody::Sessions { sessions } = bench.ask(Request::ListSessions).await else {
        panic!("expected sessions");
    };
    assert_eq!(
        (sessions[0].cwd.as_str(), sessions[0].scratch),
        (&*path, true)
    );
}

#[tokio::test]
async fn session_is_branched_and_its_tree_read_over_requests() {
    let bench = bench("branch");
    let session = bench.start("dersi yaz").await;
    let (folder, script) = bench.newest_agent();
    let text = "Yazdım.".to_owned();
    for event in [announced(&folder), EventKind::AssistantText { text }] {
        script.send(event).expect("the agent runs");
    }
    bench.finish_turn(&session, &script).await;
    let replay = Request::ReplayEvents {
        session_id: session.clone(),
        after_seq: 0,
    };
    let ResponseBody::Events { events } = bench.ask(replay).await else {
        panic!("expected events");
    };
    let said =
        |event: &&phoenix_protocol::Event| matches!(event.kind, EventKind::AssistantText { .. });
    let seq = events.iter().find(said).expect("the reply").seq;
    let fork = |seq| Request::ForkSession {
        session_id: session.clone(),
        seq,
    };

    let ResponseBody::SessionStarted { session_id: branch } = bench.ask(fork(seq)).await else {
        panic!("expected a session");
    };

    let tree = Request::GetSessionTree {
        session_id: branch.clone(),
    };
    let ResponseBody::SessionTree { tree } = bench.ask(tree).await else {
        panic!("expected a tree");
    };
    let ids: Vec<_> = tree.branches.iter().map(|one| &one.session_id).collect();
    assert_eq!(ids, [&session, &branch]);
    let summarise = Request::SummariseBranch {
        session_id: branch,
        model: None,
    };
    for refused in [fork(999), summarise] {
        let refusal = bench.service.call(Role::Client, refused).await;
        let refusal = refusal.expect_err("nothing to do");
        assert_eq!(refusal.code, ErrorCode::InvalidRequest);
    }
    let ResponseBody::Suggestions { suggestions } = bench.ask(Request::SuggestSessions).await
    else {
        panic!("expected suggestions");
    };
    assert_eq!(suggestions, []);
}
