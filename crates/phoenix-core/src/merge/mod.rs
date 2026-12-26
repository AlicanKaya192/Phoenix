//! The merge queue: branches tried together where nobody works, the one that
//! breaks them found by halves, and the target written only by the user's
//! yes to exactly what was tried.
//!
//! Only the window reaches it. No agent puts a branch in it, hears its
//! command or starts it, and nothing here is said to one.

pub(crate) mod command;
mod run;

use crate::guidelines::is_invisible;
use crate::limits::{Limits, Surface};
use crate::recorder::{Recorder, now_ms};
use crate::session::lock;
use crate::slots::TurnSlots;
use command::Halt;
use phoenix_git::{GitError, MergeDesk, WorktreeError, Written, clear_gone_trials, true_path};
use phoenix_protocol::{
    LONGEST_MERGE_COMMAND, LONGEST_MERGE_LIMIT_MINUTES, MOST_MERGE_BRANCHES, MergeApproval,
    MergeBranch, MergeBranchState, MergeEnd, MergeOutcome, MergeQueue, MergeRecord, MergeRefusal,
    MergeReply, MergeRequest, MergeRun, MergeSetup, MergeTried,
};
use phoenix_store::StoreError;
use run::Search;
use serde_json::{Value, json};
use std::collections::{BTreeMap, HashMap, HashSet};
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::Duration;
use tokio::sync::watch;

/// The store's name for the queues of every project.
pub(crate) const MERGE_QUEUES: &str = "merge_queues";
/// Where `phoenix-git` puts the worktrees agents work in.
const POOL: &str = ".wt";
/// Branches shown beside the queue; more than anyone reads through.
const MOST_LISTED: usize = 100;
const MOST_FILES_NAMED: usize = 20;
/// How long a run is waited for when Phoenix closes. Its processes are ended
/// at once; this is for what is written down of it.
const CLOSING_LIMIT: Duration = Duration::from_secs(5);
const CLOSING_LOOK: Duration = Duration::from_millis(20);

#[derive(Debug, thiserror::Error)]
pub enum MergeError {
    #[error(transparent)]
    Git(#[from] GitError),
    #[error(transparent)]
    Worktree(#[from] WorktreeError),
    #[error(transparent)]
    Store(#[from] StoreError),
    #[error(transparent)]
    Io(#[from] io::Error),
    #[error("this core has no place to try branches in")]
    NoPlace,
    #[error("the work was interrupted")]
    Interrupted,
}

/// Why a request changed nothing.
enum Fault {
    Refused(MergeRefusal),
    Failed(MergeError),
}

impl From<MergeRefusal> for Fault {
    fn from(refusal: MergeRefusal) -> Self {
        Self::Refused(refusal)
    }
}

impl<E: Into<MergeError>> From<E> for Fault {
    fn from(error: E) -> Self {
        Self::Failed(error.into())
    }
}

/// The queue of one project as the store keeps it.
#[derive(Debug, Clone, Default)]
struct Project {
    on: bool,
    setup: Option<MergeSetup>,
    queue: Vec<String>,
    /// How many runs there have been.
    runs: u32,
    run: Option<MergeRun>,
    /// The folders branches are or were tried in, with the commit each was
    /// opened on.
    trials: BTreeMap<String, String>,
    last: Option<MergeRecord>,
}

impl Project {
    fn to_json(&self) -> Value {
        json!({
            "on": self.on,
            "setup": self.setup,
            "queue": self.queue,
            "runs": self.runs,
            "run": self.run,
            "trials": self.trials,
            "last": self.last,
        })
    }

    fn from_json(mut saved: Value) -> Option<Self> {
        let mut take = |name: &str| saved[name].take();
        Some(Self {
            on: serde_json::from_value(take("on")).ok()?,
            setup: serde_json::from_value(take("setup")).ok()?,
            queue: serde_json::from_value(take("queue")).ok()?,
            runs: serde_json::from_value(take("runs")).ok()?,
            run: serde_json::from_value(take("run")).ok()?,
            trials: serde_json::from_value(take("trials")).ok()?,
            last: serde_json::from_value(take("last")).ok()?,
        })
    }

    /// Writes down how the run ended. What was still being asked about a
    /// branch is not known, and one that cannot be merged leaves the queue.
    fn finish(&mut self, end: MergeEnd) {
        let Some(run) = self.run.as_mut().filter(|run| run.end.is_none()) else {
            return;
        };
        run.end = Some(end);
        for trial in &mut run.trials {
            if trial.outcome == MergeOutcome::Running {
                trial.outcome = MergeOutcome::Interrupted;
            }
        }
        let mut out = HashSet::new();
        for MergeTried { name, state, .. } in &mut run.branches {
            match state {
                MergeBranchState::Waiting | MergeBranchState::Trying => {
                    *state = MergeBranchState::Ready;
                }
                MergeBranchState::Culprit
                | MergeBranchState::Conflicted { .. }
                | MergeBranchState::Nothing => {
                    out.insert(name.clone());
                }
                _ => {}
            }
        }
        self.queue.retain(|branch| !out.contains(branch));
    }
}

/// The merge queues of this installation. A new one has none.
pub struct MergeQueues {
    recorder: Arc<Recorder>,
    limits: Arc<Limits>,
    slots: Arc<TurnSlots>,
    /// Where branches are tried: a folder of Phoenix's own.
    place: OnceLock<PathBuf>,
    /// By the project's own folder.
    projects: Mutex<BTreeMap<String, Project>>,
    /// The runs that go on now, and how to end them.
    running: Mutex<HashMap<String, watch::Sender<Option<Halt>>>>,
    /// Held while a request changes something: one at a time.
    acting: Mutex<()>,
}

impl MergeQueues {
    pub(crate) fn new(recorder: Arc<Recorder>, limits: Arc<Limits>, slots: Arc<TurnSlots>) -> Self {
        let projects = load(&recorder);
        Self {
            recorder,
            limits,
            slots,
            place: OnceLock::new(),
            projects: Mutex::new(projects),
            running: Mutex::default(),
            acting: Mutex::default(),
        }
    }

    /// Tries branches in `place`, which nothing else uses, and clears what
    /// an earlier Phoenix left there.
    pub fn trying_in(&self, place: &Path) -> io::Result<()> {
        fs::create_dir_all(place)?;
        // As git names it, links followed.
        let place = true_path(place)?;
        clear_gone_trials(&place)?;
        // The first place holds; there is only ever one.
        let _ = self.place.set(place);
        Ok(())
    }

    /// Answers the window. Git is waited for beside the server.
    pub async fn answer(self: &Arc<Self>, request: MergeRequest) -> Result<MergeReply, MergeError> {
        let this = Arc::clone(self);
        tokio::task::spawn_blocking(move || this.answer_now(&request))
            .await
            .map_err(|_| MergeError::Interrupted)?
    }

    /// In how many projects the queue is on.
    pub fn switched_on(&self) -> usize {
        if !self.is_allowed() {
            return 0;
        }
        lock(&self.projects).values().filter(|it| it.on).count()
    }

    /// Ends every run with its processes, as Phoenix is closing.
    pub async fn close(&self) {
        for halt in lock(&self.running).values() {
            halt.send_replace(Some(Halt::Closing));
        }
        let all_ended = async {
            while !lock(&self.running).is_empty() {
                tokio::time::sleep(CLOSING_LOOK).await;
            }
        };
        // One that takes longer is written down as cut short at the start.
        let _ = tokio::time::timeout(CLOSING_LIMIT, all_ended).await;
    }

    fn answer_now(self: &Arc<Self>, request: &MergeRequest) -> Result<MergeReply, MergeError> {
        let folder = Path::new(request.folder());
        let desk = if folder.is_absolute() && folder.is_dir() {
            MergeDesk::around(folder)?
        } else {
            None
        };
        let is_look = matches!(request, MergeRequest::Look { .. });
        let Some(desk) = desk else {
            return Ok(if is_look {
                MergeReply::Queue { queue: None }
            } else {
                refused(MergeRefusal::NotARepository)
            });
        };
        match self.act(&desk, request) {
            Ok(()) => Ok(MergeReply::Queue {
                queue: Some(Box::new(self.look(&desk)?)),
            }),
            Err(Fault::Refused(refusal)) => Ok(refused(refusal)),
            Err(Fault::Failed(error)) => Err(error),
        }
    }

    fn act(self: &Arc<Self>, desk: &MergeDesk, request: &MergeRequest) -> Result<(), Fault> {
        let key = key_of(desk);
        // A run is stopped also while something else is being changed.
        match request {
            MergeRequest::Look { .. } => return Ok(()),
            MergeRequest::Stop { .. } => {
                self.stop(&key);
                return Ok(());
            }
            _ => {}
        }
        let _acting = lock(&self.acting);
        match request {
            MergeRequest::Look { .. } | MergeRequest::Stop { .. } => Ok(()),
            MergeRequest::SetUp { setup, .. } => self.set_up(desk, &key, setup),
            MergeRequest::SwitchOff { .. } => {
                self.stop(&key);
                Ok(self.change(&key, |project| project.on = false)?)
            }
            MergeRequest::Put { branch, .. } => self.put(desk, &key, branch),
            MergeRequest::TakeOut { branch, .. } => self.take_out(&key, branch),
            MergeRequest::Start { command, .. } => self.start(desk, key, command),
            MergeRequest::Approve { fingerprint, .. } => self.approve(desk, &key, fingerprint),
        }
    }

    fn is_allowed(&self) -> bool {
        self.limits.allows(Surface::MergeQueue)
    }

    fn check_allowed(&self) -> Result<(), MergeRefusal> {
        if self.is_allowed() {
            Ok(())
        } else {
            Err(MergeRefusal::LockedByPolicy)
        }
    }

    /// The project's queue and how it was set up, while it is on.
    fn when_on(&self, key: &str) -> Result<(Project, MergeSetup), MergeRefusal> {
        self.check_allowed()?;
        let project = self.project(key);
        match &project.setup {
            Some(setup) if project.on => {
                let setup = setup.clone();
                Ok((project, setup))
            }
            _ => Err(MergeRefusal::Off),
        }
    }

    fn is_running(&self, key: &str) -> bool {
        lock(&self.running).contains_key(key)
    }

    fn check_idle(&self, key: &str) -> Result<(), MergeRefusal> {
        if self.is_running(key) {
            Err(MergeRefusal::Running)
        } else {
            Ok(())
        }
    }

    fn set_up(&self, desk: &MergeDesk, key: &str, setup: &MergeSetup) -> Result<(), Fault> {
        self.check_allowed()?;
        self.check_idle(key)?;
        let command = setup.command.trim();
        // The user must see all of what runs.
        let is_plain = !command.is_empty()
            && command.chars().count() <= LONGEST_MERGE_COMMAND
            && !command.chars().any(is_invisible);
        if !is_plain {
            return Err(MergeRefusal::InvalidCommand.into());
        }
        if !(1..=LONGEST_MERGE_LIMIT_MINUTES).contains(&setup.limit_minutes) {
            return Err(MergeRefusal::InvalidLimit.into());
        }
        if desk.tip(&setup.target)?.is_none() {
            return Err(MergeRefusal::UnknownBranch.into());
        }
        let setup = MergeSetup {
            command: command.to_owned(),
            ..setup.clone()
        };
        Ok(self.change(key, |project| {
            let asks_the_same = project.setup.as_ref().is_some_and(|before| {
                before.target == setup.target && before.command == setup.command
            });
            if !asks_the_same {
                // What was found answers another question.
                project.run = None;
            }
            project.queue.retain(|branch| *branch != setup.target);
            project.on = true;
            project.setup = Some(setup);
        })?)
    }

    fn put(&self, desk: &MergeDesk, key: &str, branch: &str) -> Result<(), Fault> {
        let (project, setup) = self.when_on(key)?;
        if branch == setup.target || desk.tip(branch)?.is_none() {
            return Err(MergeRefusal::UnknownBranch.into());
        }
        if project.queue.iter().any(|queued| queued == branch) {
            return Ok(());
        }
        if project.queue.len() >= MOST_MERGE_BRANCHES {
            return Err(MergeRefusal::Full.into());
        }
        Ok(self.change(key, |project| project.queue.push(branch.to_owned()))?)
    }

    fn take_out(&self, key: &str, branch: &str) -> Result<(), Fault> {
        self.when_on(key)?;
        let is_tried = |project: &Project| {
            let run = project.run.as_ref();
            run.is_some_and(|run| run.branches.iter().any(|tried| tried.name == branch))
        };
        if self.is_running(key) && is_tried(&self.project(key)) {
            return Err(MergeRefusal::Running.into());
        }
        Ok(self.change(key, |project| {
            project.queue.retain(|queued| queued != branch);
            // A yes would still let it in.
            if let Some(run) = &mut project.run
                && let Some(approval) = &run.approval
                && approval.branches.iter().any(|part| part.name == branch)
            {
                run.approval = None;
            }
        })?)
    }

    fn start(self: &Arc<Self>, desk: &MergeDesk, key: String, command: &str) -> Result<(), Fault> {
        let (project, setup) = self.when_on(&key)?;
        self.check_idle(&key)?;
        if command != setup.command {
            return Err(MergeRefusal::NotWhatWasSeen.into());
        }
        if project.queue.is_empty() {
            return Err(MergeRefusal::Empty.into());
        }
        let place = self.place.get().ok_or(MergeError::NoPlace)?;
        let base = desk
            .tip(&setup.target)?
            .ok_or(MergeRefusal::UnknownBranch)?;
        self.tidy(desk, &key)?;
        let tips = desk.tips_of(&project.queue)?;
        let branches = project.queue.iter().map(|name| {
            let tip = tips.iter().find(|tip| tip.branch == *name);
            MergeTried {
                name: name.clone(),
                commit: tip.map(|tip| tip.commit.clone()).unwrap_or_default(),
                state: match tip {
                    Some(_) => MergeBranchState::Waiting,
                    None => MergeBranchState::Missing,
                },
            }
        });
        let branches: Vec<MergeTried> = branches.collect();
        self.change(&key, |project| {
            project.runs = project.runs.saturating_add(1);
            project.run = Some(MergeRun {
                number: project.runs,
                target: setup.target.clone(),
                target_commit: base.clone(),
                command: setup.command.clone(),
                started_at_ms: now_ms(),
                end: None,
                branches: branches.clone(),
                trials: Vec::new(),
                approval: None,
            });
        })?;
        let (say, halt) = watch::channel(None);
        lock(&self.running).insert(key.clone(), say);
        let search = Search::new(
            Arc::clone(self),
            desk.clone(),
            key,
            place.clone(),
            &setup,
            base,
            branches,
            halt,
        );
        tokio::runtime::Handle::current().spawn(search.go());
        Ok(())
    }

    fn stop(&self, key: &str) {
        if let Some(halt) = lock(&self.running).get(key) {
            halt.send_if_modified(|said| {
                let is_first = said.is_none();
                said.get_or_insert(Halt::Stopped);
                is_first
            });
        }
    }

    /// Gives the target what the user said yes to, if everything is still
    /// where it was when it was tried.
    fn approve(&self, desk: &MergeDesk, key: &str, fingerprint: &str) -> Result<(), Fault> {
        let (project, _) = self.when_on(key)?;
        self.check_idle(key)?;
        let approval = project
            .run
            .as_ref()
            .and_then(|run| run.approval.clone())
            .filter(|approval| approval.fingerprint == fingerprint)
            .ok_or(MergeRefusal::NotWhatWasSeen)?;
        if !is_current(desk, &approval)? {
            return Err(MergeRefusal::Moved.into());
        }
        let is_open = desk.open_branch()?.as_deref() == Some(approval.target.as_str());
        let root = desk.root();
        let held = if is_open {
            let held = self.slots.hold_apart_from(root, &root.join(POOL));
            Some(held.ok_or(MergeRefusal::AgentWorking)?)
        } else {
            None
        };
        // Written down first: where the target was must be known even if
        // Phoenix ends in the middle.
        self.change(key, |project| {
            project.last = Some(MergeRecord {
                target: approval.target.clone(),
                from: approval.from.clone(),
                to: approval.to.clone(),
                branches: approval.branches.clone(),
                at_ms: now_ms(),
            });
        })?;
        let written = desk.write(&approval.target, &approval.from, &approval.to);
        drop(held);
        if matches!(written, Ok(Written::Done)) {
            return Ok(self.change(key, |project| {
                let merged = |branch: &String| {
                    let mut parts = approval.branches.iter();
                    parts.any(|part| part.name == *branch)
                };
                project.queue.retain(|branch| !merged(branch));
                if let Some(run) = &mut project.run {
                    run.approval = None;
                    run.end = Some(MergeEnd::Merged);
                }
            })?);
        }
        self.change(key, |before| before.last = project.last.clone())?;
        Err(match written? {
            Written::Done => unreachable!("it was answered above"),
            Written::Moved => MergeRefusal::Moved,
            Written::Unfinished => MergeRefusal::Unfinished,
            Written::OpenElsewhere(path) => MergeRefusal::OpenElsewhere { path: text(&path) },
            Written::Unsaved(mut files) => {
                let count = number(files.len());
                files.truncate(MOST_FILES_NAMED);
                MergeRefusal::Unsaved { files, count }
            }
        }
        .into())
    }

    /// Takes away the folders earlier runs left, as far as nothing in them
    /// is worth keeping.
    fn tidy(&self, desk: &MergeDesk, key: &str) -> Result<(), StoreError> {
        for (path, commit) in self.project(key).trials {
            self.close_trial(desk, key, Path::new(&path), &commit)?;
        }
        Ok(())
    }

    fn close_trial(
        &self,
        desk: &MergeDesk,
        key: &str,
        path: &Path,
        commit: &str,
    ) -> Result<(), StoreError> {
        match desk.close_trial(path, commit) {
            Ok(true) => self.change(key, |project| {
                project.trials.remove(&text(path));
            }),
            // The window names it.
            Ok(false) => Ok(()),
            Err(error) => {
                eprintln!("phoenixd: a folder of the merge queue stays: {error}");
                Ok(())
            }
        }
    }

    fn look(&self, desk: &MergeDesk) -> Result<MergeQueue, MergeError> {
        let key = key_of(desk);
        let mut project = self.project(&key);
        let is_running = self.is_running(&key);
        let is_allowed = self.is_allowed();
        let open_branch = desk.open_branch()?;
        let target = project
            .setup
            .as_ref()
            .map(|setup| setup.target.clone())
            .or_else(|| open_branch.clone());
        let base = match &target {
            Some(target) => desk.tip(target)?,
            None => None,
        };
        let unmerged = match &base {
            Some(base) => desk.unmerged(base)?,
            None => Vec::new(),
        };
        let tips = desk.tips_of(&project.queue)?;
        let state = |name: &str, commit: &str| {
            let run = project.run.as_ref();
            let tried = run.and_then(|run| run.branches.iter().find(|tried| tried.name == name));
            tried
                .filter(|tried| is_running || tried.commit == commit)
                .map_or(MergeBranchState::Ready, |tried| tried.state.clone())
        };
        let queued = project.queue.iter().map(|name| {
            let tip = tips.iter().find(|tip| tip.branch == *name);
            let is_merged = base.is_some() && !unmerged.iter().any(|tip| tip.branch == *name);
            MergeBranch {
                name: name.clone(),
                at_ms: tip.map(|tip| tip.at_ms),
                queued: true,
                state: match tip {
                    None => MergeBranchState::Missing,
                    Some(_) if is_merged => MergeBranchState::Nothing,
                    Some(tip) => state(name, &tip.commit),
                },
            }
        });
        let others: Vec<_> = unmerged
            .iter()
            .filter(|tip| Some(&tip.branch) != target.as_ref())
            .filter(|tip| !project.queue.contains(&tip.branch))
            .collect();
        let listed = others.iter().take(MOST_LISTED).map(|tip| MergeBranch {
            name: tip.branch.clone(),
            at_ms: Some(tip.at_ms),
            queued: false,
            state: state(&tip.branch, &tip.commit),
        });
        let branches = queued.chain(listed).collect();
        if let Some(run) = &mut project.run
            && let Some(approval) = &mut run.approval
        {
            approval.current = is_current(desk, approval)?;
        }
        Ok(MergeQueue {
            root: key,
            on: project.on && is_allowed,
            allowed: is_allowed,
            setup: project.setup,
            open_branch,
            branches,
            more: number(others.len().saturating_sub(MOST_LISTED)),
            run: project.run,
            left_folders: if is_running {
                Vec::new()
            } else {
                project.trials.into_keys().collect()
            },
            last: project.last,
        })
    }

    fn project(&self, key: &str) -> Project {
        lock(&self.projects).get(key).cloned().unwrap_or_default()
    }

    /// Changes a project's queue and keeps it. What cannot be kept is not
    /// changed either.
    fn change(&self, key: &str, change: impl FnOnce(&mut Project)) -> Result<(), StoreError> {
        let mut projects = lock(&self.projects);
        let mut changed = projects.clone();
        change(changed.entry(key.to_owned()).or_default());
        let saved: serde_json::Map<String, Value> = changed
            .iter()
            .map(|(key, project)| (key.clone(), project.to_json()))
            .collect();
        self.recorder
            .set_setting(MERGE_QUEUES, &Value::Object(saved).to_string())?;
        *projects = changed;
        Ok(())
    }

    /// Called by a run when it ends in any way.
    fn finish(&self, key: &str, end: MergeEnd) {
        if let Err(error) = self.change(key, |project| project.finish(end)) {
            eprintln!("phoenixd: the end of a merge run was not kept: {error}");
            // In memory it has ended all the same.
            if let Some(project) = lock(&self.projects).get_mut(key) {
                project.finish(end);
            }
        }
        lock(&self.running).remove(key);
    }
}

/// Whether the target and every branch are where they were when tried.
fn is_current(desk: &MergeDesk, approval: &MergeApproval) -> Result<bool, GitError> {
    if desk.tip(&approval.target)?.as_ref() != Some(&approval.from) {
        return Ok(false);
    }
    let names: Vec<String> = approval
        .branches
        .iter()
        .map(|part| part.name.clone())
        .collect();
    let tips = desk.tips_of(&names)?;
    Ok(approval.branches.iter().all(|part| {
        tips.iter()
            .any(|tip| tip.branch == part.name && tip.commit == part.commit)
    }))
}

/// Everything the user says yes to, written out: nothing else can have the
/// same fingerprint.
fn fingerprint(key: &str, command: &str, approval: &MergeApproval) -> String {
    let MergeApproval {
        fingerprint: _,
        target,
        from,
        to,
        branches,
        current: _,
    } = approval;
    json!([key, command, target, from, to, branches]).to_string()
}

fn load(recorder: &Recorder) -> BTreeMap<String, Project> {
    let saved = recorder.setting(MERGE_QUEUES).ok().flatten();
    let saved = saved.and_then(|saved| serde_json::from_str(&saved).ok());
    // Queues that cannot be read are none: nothing then runs.
    let Some(Value::Object(saved)) = saved else {
        return BTreeMap::new();
    };
    saved
        .into_iter()
        .filter_map(|(key, project)| {
            let mut project = Project::from_json(project)?;
            // Nothing goes on from where an earlier Phoenix left it.
            project.finish(MergeEnd::Interrupted);
            Some((key, project))
        })
        .collect()
}

fn refused(refusal: MergeRefusal) -> MergeReply {
    MergeReply::Refused { refusal }
}

fn key_of(desk: &MergeDesk) -> String {
    text(desk.root())
}

fn text(path: &Path) -> String {
    path.to_string_lossy().into_owned()
}

fn number(count: usize) -> u32 {
    u32::try_from(count).unwrap_or(u32::MAX)
}
