//! The window's requests about routines, and their runs on real git
//! repositories.

use phoenix_adapter_claude::ClaudeHistory;
use phoenix_core::{
    AgentLauncher, AgentOutput, AgentSession, Core, KeepAwake, LaunchRequest, ModelsError,
    Recorder, now_ms,
};
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, ErrorCode, OutsideHours, Request, ResponseBody,
    RoutineDraft, RoutineListing, RoutineRefusal, RoutineReply, RoutineRequest, RoutineRule,
    RoutineSchedule, RunOutcome, WhenMissed,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenixd::{CoreService, Role, Service, Workspace, tend_routines};
use serde_json::{Value, json};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::{Arc, Mutex};
use std::time::Duration;

const HOUR: u64 = 3_600_000;

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

/// Agents that take what they are told and say nothing, or do not start.
#[derive(Clone, Default)]
struct QuietAgents {
    launches: Arc<Mutex<Vec<LaunchRequest>>>,
    closed: bool,
}

struct QuietAgent;

impl AgentSession for QuietAgent {
    async fn send_user_message(&mut self, _: &str) -> Result<(), String> {
        Ok(())
    }

    async fn next_output(&mut self) -> Option<AgentOutput> {
        std::future::pending().await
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

impl AgentLauncher for QuietAgents {
    type Session = QuietAgent;

    async fn status(&self) -> Vec<AgentReport> {
        Vec::new()
    }

    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        Err(ModelsError::NoAnswer)
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<QuietAgent, AgentState> {
        if self.closed {
            return Err(AgentState::LoginRequired);
        }
        self.launches.lock().unwrap().push(request.clone());
        Ok(QuietAgent)
    }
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

struct Bench {
    service: CoreService<QuietAgents>,
    agents: QuietAgents,
    dir: PathBuf,
    /// A repository with one commit on `main`.
    project: PathBuf,
}

fn bench(name: &str) -> Bench {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("rutin-{name}"));
    let project = dir.join("proje");
    fs::create_dir_all(&project).expect("the project folder is made");
    fs::create_dir_all(dir.join("veri")).expect("the data folder is made");
    git(&project, &["init", "-q", "-b", "main"]);
    for (key, value) in [
        ("user.name", "Test"),
        ("user.email", "test@example.invalid"),
        ("core.autocrlf", "false"),
    ] {
        git(&project, &["config", key, value]);
    }
    fs::write(project.join("ders.py"), "bir\n").expect("the file is written");
    git(&project, &["add", "-A"]);
    git(&project, &["commit", "-q", "-m", "ilk"]);
    opened(dir, QuietAgents::default())
}

fn store(dir: &Path) -> Store {
    let key = DatabaseKey::from_bytes(&[8; KEY_LEN]).expect("valid length");
    Store::open(&dir.join("veri/phoenix.db"), &key).expect("store opens")
}

/// Phoenix opened on the data in `dir`, with whoever starts the runs.
fn opened(dir: PathBuf, agents: QuietAgents) -> Bench {
    let recorder = Recorder::new(store(&dir));
    let core = Arc::new(Core::new(agents.clone(), recorder, NoSleepControl));
    let workspace = Arc::new(Workspace::new(dir.join("veri/checkpoints")));
    let events = core.subscribe();
    tokio::spawn(tend_routines(
        Arc::clone(&core),
        Arc::clone(&workspace),
        events,
    ));
    let history = ClaudeHistory::new(dir.join("projects"));
    Bench {
        service: CoreService::new(core, history, workspace),
        agents,
        project: dir.join("proje"),
        dir,
    }
}

impl Bench {
    fn draft(&self, name: &str) -> RoutineDraft {
        RoutineDraft {
            name: name.to_owned(),
            project: self.project.display().to_string(),
            agent: AgentKind::Claude,
            model: None,
            definition_id: None,
            task: "Testleri çalıştır.".to_owned(),
            recipe: None,
            schedule: RoutineSchedule::Every { minutes: 60 },
            hours: None,
            outside_hours: OutsideHours::Wait,
            when_missed: WhenMissed::Ask,
            rules: vec![RoutineRule::ReadFiles],
            refuses_unnamed: false,
            beyond_rules: false,
            in_project: false,
            spending_limit_micro_usd: Some(1_000_000),
        }
    }

    async fn ask(&self, request: RoutineRequest) -> RoutineReply {
        let request = Request::Routines { request };
        match self.service.call(Role::Client, request).await {
            Ok(ResponseBody::Routines { reply }) => reply,
            other => panic!("expected the routines, got {other:?}"),
        }
    }

    async fn listing_after(&self, request: RoutineRequest) -> RoutineListing {
        match self.ask(request).await {
            RoutineReply::Listing { listing } => listing,
            other => panic!("expected the listing, got {other:?}"),
        }
    }

    async fn add(&self, name: &str) -> String {
        let draft = self.draft(name);
        let listing = self.listing_after(RoutineRequest::Add { draft }).await;
        listing.routines.last().expect("it is kept").id.clone()
    }

    async fn refusal(&self, change: impl FnOnce(&mut RoutineDraft)) -> RoutineRefusal {
        let mut draft = self.draft("Ret");
        change(&mut draft);
        match self.ask(RoutineRequest::Add { draft }).await {
            RoutineReply::Refused { refusal } => refusal,
            other => panic!("expected a refusal, got {other:?}"),
        }
    }

    /// Phoenix is closed with every routine on, and opened again when each
    /// has been due for this long.
    fn reopened_due(self, for_ms: u64, agents: QuietAgents) -> Self {
        let Self { service, dir, .. } = self;
        drop(service);
        let store = store(&dir);
        let kept = store.setting("routines").expect("it is read");
        let mut routines: Vec<Value> =
            serde_json::from_str(&kept.expect("it was kept")).expect("it is a list");
        for routine in &mut routines {
            routine["on"] = json!(true);
            routine["since_ms"] = json!(now_ms() - for_ms - HOUR);
            routine["next_ms"] = json!(now_ms() - for_ms);
        }
        let routines = json!(routines).to_string();
        store.set_setting("routines", &routines).expect("written");
        drop(store);
        opened(dir, agents)
    }

    async fn until(&self, holds: impl Fn(&RoutineListing) -> bool) -> RoutineListing {
        for _ in 0..600 {
            let listing = self.listing_after(RoutineRequest::Look).await;
            if holds(&listing) {
                return listing;
            }
            tokio::time::sleep(Duration::from_millis(30)).await;
        }
        let listing = self.listing_after(RoutineRequest::Look).await;
        panic!("it does not come: {listing:?}");
    }

    fn branches(&self) -> Vec<String> {
        let listed = git(&self.project, &["branch", "--format=%(refname:short)"]);
        listed.lines().map(str::to_owned).collect()
    }
}

#[tokio::test]
async fn routine_is_kept_switched_off_and_only_for_the_window() {
    let bench = bench("pencere");
    let id = bench.add("Gece testleri").await;

    let listing = bench.listing_after(RoutineRequest::Look).await;
    assert!(!listing.routines[0].on && listing.routines[0].next_ms.is_none());
    assert_eq!(listing.agents, [AgentKind::Claude]);

    let request = Request::Routines {
        request: RoutineRequest::Switch { id, on: true },
    };
    let refused = bench.service.call(Role::Broker, request).await;
    assert_eq!(refused.unwrap_err().code, ErrorCode::Forbidden);
}

#[tokio::test]
async fn project_without_a_commit_or_a_repository_has_no_routine() {
    let bench = bench("depo");
    let (bare, unborn) = (bench.dir.join("klasor"), bench.dir.join("yeni"));
    for folder in [&bare, &unborn] {
        fs::create_dir(folder).expect("made");
    }
    git(&unborn, &["init", "-q", "-b", "main"]);
    let at = |folder: PathBuf| move |draft: &mut RoutineDraft| draft.project = path(&folder);

    let missing = bench.dir.join("yok");
    assert_eq!(
        bench.refusal(at(missing)).await,
        RoutineRefusal::NoRepository
    );
    assert_eq!(bench.refusal(at(unborn)).await, RoutineRefusal::NoCommit);
    let gone = |draft: &mut RoutineDraft| draft.definition_id = Some("silinmiş".to_owned());
    assert_eq!(bench.refusal(gone).await, RoutineRefusal::NoSuchAgent);
}

fn path(folder: &Path) -> String {
    folder.display().to_string()
}

#[tokio::test]
async fn every_run_works_in_a_worktree_of_its_own() {
    let first = bench("agac");
    first.add("Gece testleri").await;
    first.add("Gece testleri").await;
    let bench = first.reopened_due(1_000, QuietAgents::default());

    let listing = bench
        .until(|listing| {
            listing
                .runs
                .iter()
                .filter(|run| run.session_id.is_some())
                .count()
                == 2
        })
        .await;

    let launches = bench.agents.launches.lock().unwrap().clone();
    assert_ne!(launches[0].cwd, launches[1].cwd);
    for launch in &launches {
        assert_ne!(launch.cwd, bench.project);
        assert!(launch.cwd.join("ders.py").is_file(), "the files are there");
        assert!(launch.unwatched.is_some());
    }
    let mut branches: Vec<String> = listing
        .runs
        .iter()
        .filter_map(|run| run.branch.clone())
        .collect();
    branches.sort();
    assert!(
        branches[0].starts_with("rutin/gece-testleri-"),
        "{branches:?}"
    );
    assert_eq!(branches[1], format!("{}-2", branches[0]));
    assert_eq!(git(&bench.project, &["branch", "--show-current"]), "main");
    assert_eq!(git(&bench.project, &["status", "--porcelain"]), "");
}

#[tokio::test]
async fn run_whose_agent_does_not_start_leaves_nothing_behind() {
    let first = bench("baslamadi");
    first.add("Gece testleri").await;
    let closed = QuietAgents {
        closed: true,
        ..QuietAgents::default()
    };
    let bench = first.reopened_due(1_000, closed);

    let listing = bench
        .until(|listing| listing.runs.iter().any(|run| !run.outcome.is_open()))
        .await;

    assert_eq!(listing.runs[0].outcome, RunOutcome::AgentNotReady);
    assert_eq!(bench.branches(), ["main"]);
}

#[tokio::test]
async fn run_missed_while_phoenix_was_closed_starts_only_at_the_users_word() {
    let first = bench("kacan");
    let id = first.add("Gece testleri").await;
    let bench = first.reopened_due(5 * HOUR + 600_000, QuietAgents::default());

    let listing = bench
        .until(|listing| listing.routines[0].missed.is_some())
        .await;
    assert!(listing.routines[0].missed.is_some_and(|it| it.while_closed));
    tokio::time::sleep(Duration::from_millis(300)).await;
    assert!(bench.agents.launches.lock().unwrap().is_empty());

    let answer = RoutineRequest::AnswerMissed { id, run: true };
    bench.listing_after(answer).await;

    bench
        .until(|listing| listing.runs.iter().any(|run| run.session_id.is_some()))
        .await;
    assert_eq!(bench.agents.launches.lock().unwrap().len(), 1);
}

#[tokio::test]
async fn run_works_in_the_project_itself_where_the_user_wants_it() {
    let first = bench("yerinde");
    let draft = RoutineDraft {
        in_project: true,
        ..first.draft("Gece testleri")
    };
    first.listing_after(RoutineRequest::Add { draft }).await;
    let bench = first.reopened_due(1_000, QuietAgents::default());

    let started = |listing: &RoutineListing| listing.runs.iter().any(|it| it.session_id.is_some());
    let listing = bench.until(started).await;

    let launch = bench.agents.launches.lock().unwrap()[0].clone();
    assert_eq!(launch.cwd, bench.project);
    assert!(launch.unwatched.is_some());
    assert_eq!(listing.runs[0].branch, None);
    assert_eq!(bench.branches(), ["main"]);
}

#[tokio::test]
async fn folder_without_a_repository_has_a_routine_that_works_in_it() {
    let bench = bench("deposuz");
    let folder = bench.dir.join("klasor");
    fs::create_dir(&folder).expect("made");
    let draft = RoutineDraft {
        in_project: true,
        project: path(&folder),
        ..bench.draft("Düzenle")
    };

    let listing = bench.listing_after(RoutineRequest::Add { draft }).await;

    assert_eq!(listing.routines.len(), 1);
}
