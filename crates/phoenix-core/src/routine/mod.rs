//! The routines: what an agent does by itself at the times the user set.
//!
//! This keeps them and their runs, and says which run is to start now. The
//! start itself, and the worktree each run gets, are the caller's.
//!
//! A run that was due while Phoenix was closed is never made up for by
//! itself: the user is asked, once, however many there were.

mod batch;
pub(crate) mod calendar;
mod cron;
pub(crate) mod record;
mod schedule;
mod steps;

use crate::agent::{runs_unlimited, tells_spending};
use crate::core::is_model_id;
use crate::guidelines::is_one_line;
use crate::limits::{Limits, Surface};
use crate::merge::command::Halt;
use crate::recorder::{Recorder, each_readable, now_ms};
use crate::session::{lock, new_id};
use batch::KeptBatch;
pub use batch::{BatchChore, ChoreKind};
use calendar::shown_at;
use phoenix_permission::UnwatchedRules;
use phoenix_platform::utc_offset_secs;
use phoenix_protocol::{
    AgentKind, LEAST_SPENDING_LIMIT, LONGEST_RECIPE_VALUE, LONGEST_ROUTINE_NAME,
    LONGEST_ROUTINE_RULE, LONGEST_ROUTINE_TASK, MOST_ROUTINE_RULES, MOST_ROUTINES,
    MOST_SPENDING_LIMIT, MissedRun, OutsideHours, QuotaWait, RecipeUse, Routine, RoutineDraft,
    RoutineListing, RoutineRefusal, RoutineRule, RoutineRun, RoutineSchedule, RunOutcome,
    WhenMissed,
};
use phoenix_store::{StoreError, mask_secrets};
use record::Standing;
use schedule::{are_hours, is_within, last_until, next_after, opening_after, problem_of};
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::collections::{HashMap, HashSet};
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use steps::Run;
pub(crate) use steps::{DoneStep, Progress};
use tokio::sync::{Notify, watch};

/// The store's names for the routines and for their runs.
pub(crate) const ROUTINES: &str = "routines";
pub(crate) const ROUTINE_RUNS: &str = "routine_runs";
pub(crate) const BATCHES: &str = "batches";
/// The oldest go first.
const MOST_RUNS: usize = 200;
/// A run that starts this late was not missed; the computer was only busy.
pub(crate) const ON_TIME_MS: u64 = 2 * 60 * 1000;
const AGENTS: [AgentKind; 4] = [
    AgentKind::Claude,
    AgentKind::Codex,
    AgentKind::Gemini,
    AgentKind::Local,
];
/// A run whose account had no usage left is not tried again sooner.
const TRY_AGAIN_MS: u64 = 5 * 60 * 1000;
/// How many of the next times the user is shown.
const TIMES_SHOWN: usize = 3;

/// Why a request came to nothing.
#[derive(Debug, thiserror::Error)]
pub enum RoutineFault {
    #[error("refused: {0:?}")]
    Refused(RoutineRefusal),
    #[error(transparent)]
    Store(#[from] StoreError),
}

impl From<RoutineRefusal> for RoutineFault {
    fn from(refusal: RoutineRefusal) -> Self {
        Self::Refused(refusal)
    }
}

/// Why a request from outside started no run.
#[derive(Debug, thiserror::Error)]
pub enum NotSetOff {
    /// It is off, or gone.
    #[error("the routine is not on")]
    NotOn,
    #[error("the run before has not ended")]
    StillRunning,
    #[error("it is outside the routine's hours")]
    OutsideHours,
    #[error("what the last run cost is not known")]
    SpendingUnknown,
    #[error("the policy file does not allow it")]
    LockedByPolicy,
    #[error(transparent)]
    Store(#[from] StoreError),
}

/// What a run does.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Job {
    Task {
        agent: AgentKind,
        model: Option<String>,
        definition_id: Option<String>,
        task: String,
    },
    Recipe(RecipeUse),
}

/// Where a batch does its tasks.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct BatchPlace {
    pub folder: PathBuf,
    pub branch: String,
}

/// Which run a chat is of, and what it may spend.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct RunOf {
    pub run_id: String,
    /// The routine or the batch.
    pub owner_id: String,
    pub name: String,
    /// `None` where nothing holds it.
    pub limit_micro_usd: Option<u64>,
}

impl RunStart {
    pub(crate) fn run(&self) -> RunOf {
        RunOf {
            run_id: self.run_id.clone(),
            owner_id: self.routine_id.clone(),
            name: self.name.clone(),
            limit_micro_usd: self.limit_micro_usd,
        }
    }
}

/// A run that is to start now.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RunStart {
    pub run_id: String,
    /// The routine or the batch it is of.
    pub routine_id: String,
    pub name: String,
    pub project: String,
    /// It works in the project itself, not in a worktree.
    pub in_project: bool,
    pub limit_micro_usd: Option<u64>,
    pub job: Job,
    /// What came with the request that set it off.
    pub data: Option<String>,
    /// The local day, as `1225` for the 25th of December.
    pub day: String,
    /// Set for a task of a batch.
    pub task: Option<TaskStart>,
}

/// What the agents of a run may do.
#[derive(Clone, Copy)]
struct RunRules<'a> {
    named: &'a [RoutineRule],
    refuses_unnamed: bool,
    beyond_rules: bool,
}

/// How a task of a batch begins.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TaskStart {
    /// The worktree the batch has already.
    pub place: Option<BatchPlace>,
    pub is_first_try: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct Kept {
    id: String,
    draft: RoutineDraft,
    on: bool,
    /// When it was turned on; an interval is counted from here.
    since_ms: u64,
    next_ms: Option<u64>,
    missed: Option<MissedRun>,
    /// The agent did not say what its last run cost, so no limit would hold.
    price_lost: bool,
}

impl Kept {
    /// It has a limit that would not hold.
    fn is_beyond_its_limit(&self) -> bool {
        let limit = self.draft.spending_limit_micro_usd;
        !is_held(self.draft.agent, limit) || (limit.is_some() && self.price_lost)
    }

    fn shown(&self) -> Routine {
        Routine {
            id: self.id.clone(),
            draft: self.draft.clone(),
            on: self.on,
            next_ms: self.next_ms,
            missed: self.missed,
        }
    }

    fn run(&self, at_ms: u64, outcome: RunOutcome) -> RoutineRun {
        RoutineRun {
            id: new_id(),
            routine_id: self.id.clone(),
            name: self.draft.name.clone(),
            at_ms,
            outcome,
            spent_micro_usd: None,
            spending_limit_micro_usd: self.draft.spending_limit_micro_usd,
            branch: None,
            session_id: None,
            question: None,
            quota: None,
            said: None,
        }
    }
}

#[derive(Debug, Clone, Default)]
struct State {
    routines: Vec<Kept>,
    /// The newest first, those of the batches among them.
    runs: Vec<Run>,
    /// The newest first.
    batches: Vec<KeptBatch>,
}

impl State {
    fn load(recorder: &Recorder) -> Self {
        let mut runs: Vec<Run> = recorder.setting_as(ROUTINE_RUNS, entries);
        for run in &mut runs {
            // Its agent ended with Phoenix.
            if matches!(run.outcome, RunOutcome::Running | RunOutcome::NeedsUser) {
                run.outcome = RunOutcome::Interrupted;
            }
            run.question = None;
        }
        Self {
            routines: recorder.setting_as(ROUTINES, entries),
            runs,
            batches: recorder.setting_as(BATCHES, entries),
        }
    }

    fn routine(&mut self, id: &str) -> Result<&mut Kept, RoutineRefusal> {
        let found = self.routines.iter_mut().find(|it| it.id == id);
        found.ok_or(RoutineRefusal::NoSuchRoutine)
    }

    fn has_open_run(&self, routine_id: &str) -> bool {
        self.runs
            .iter()
            .any(|run| run.routine_id == routine_id && run.outcome.is_open())
    }

    /// What a run may do, of a routine or of a batch.
    fn rules_of(&self, owner_id: &str) -> Option<RunRules<'_>> {
        let routine = self.routines.iter().find(|it| it.id == owner_id);
        routine
            .map(|routine| RunRules {
                named: &routine.draft.rules,
                refuses_unnamed: routine.draft.refuses_unnamed,
                beyond_rules: routine.draft.beyond_rules,
            })
            .or_else(|| self.rules_of_batch(owner_id))
    }

    fn note(&mut self, run: RoutineRun) {
        self.runs.insert(0, run.into());
        self.runs.truncate(MOST_RUNS);
    }
}

/// What cannot be read back is left out: it does not run.
fn entries<T: DeserializeOwned>(saved: &Value) -> (Vec<T>, bool) {
    each_readable(Some(saved))
}

pub struct Routines {
    recorder: Arc<Recorder>,
    limits: Arc<Limits>,
    state: Mutex<State>,
    /// What the user has asked for now, whatever the time.
    wanted: Mutex<Vec<RunStart>>,
    /// The runs whose agent is done with a step and that have more to do.
    between: Mutex<Vec<String>>,
    /// Ends the command of a step, by the run.
    halts: Mutex<HashMap<String, watch::Sender<Option<Halt>>>>,
    /// The batches somebody does a chore for.
    busy: Mutex<HashSet<String>>,
    opened_ms: u64,
    /// Told when there may be something to start.
    changed: Notify,
    /// Told when a run may go on that waited for its quota.
    waiting_changed: Notify,
    zone: fn(u64) -> i32,
}

impl Routines {
    pub(crate) fn new(recorder: Arc<Recorder>, limits: Arc<Limits>) -> Self {
        Self {
            state: Mutex::new(State::load(&recorder)),
            recorder,
            limits,
            wanted: Mutex::default(),
            between: Mutex::default(),
            halts: Mutex::default(),
            busy: Mutex::default(),
            opened_ms: now_ms(),
            changed: Notify::new(),
            waiting_changed: Notify::new(),
            zone: |at_ms| utc_offset_secs(at_ms).unwrap_or(0),
        }
    }

    fn is_allowed(&self) -> bool {
        self.limits.allows(Surface::Routines)
    }

    fn check_allowed(&self) -> Result<(), RoutineRefusal> {
        if self.is_allowed() {
            Ok(())
        } else {
            Err(RoutineRefusal::LockedByPolicy)
        }
    }

    pub fn listing(&self) -> RoutineListing {
        let state = lock(&self.state);
        RoutineListing {
            routines: state.routines.iter().map(Kept::shown).collect(),
            runs: state.runs_of_routines(),
            opened_ms: self.opened_ms,
            agents: AGENTS
                .into_iter()
                .filter(|agent| tells_spending(*agent))
                .collect(),
            agents_without_limit: AGENTS
                .into_iter()
                .filter(|agent| runs_unlimited(*agent))
                .collect(),
            allowed: self.is_allowed(),
            contained: false,
        }
    }

    /// Keeps a new one, which is off.
    pub fn add(&self, draft: RoutineDraft) -> Result<(), RoutineFault> {
        let draft = checked(draft)?;
        self.change(|state| {
            if state.routines.len() >= MOST_ROUTINES {
                return Err(RoutineRefusal::TooMany);
            }
            state.routines.push(Kept {
                id: new_id(),
                draft,
                on: false,
                since_ms: 0,
                next_ms: None,
                missed: None,
                price_lost: false,
            });
            Ok(())
        })
    }

    /// Changes one and turns it off: the user agreed to it as it was.
    pub fn edit(&self, id: &str, draft: RoutineDraft) -> Result<(), RoutineFault> {
        let draft = checked(draft)?;
        self.change(|state| {
            let routine = state.routine(id)?;
            routine.draft = draft;
            routine.price_lost = false;
            turn_off(state, id)
        })
    }

    pub fn remove(&self, id: &str) -> Result<(), RoutineFault> {
        self.change(|state| {
            turn_off(state, id)?;
            state.routines.retain(|routine| routine.id != id);
            Ok(())
        })
    }

    pub fn switch(&self, id: &str, on: bool) -> Result<(), RoutineFault> {
        self.switch_at(id, on, now_ms())
    }

    pub(crate) fn switch_at(&self, id: &str, on: bool, now_ms: u64) -> Result<(), RoutineFault> {
        if on {
            self.check_allowed()?;
        }
        self.change(|state| {
            if !on {
                return turn_off(state, id);
            }
            let routine = state.routine(id)?;
            if routine.on {
                return Ok(());
            }
            let next = next_after(&routine.draft.schedule, now_ms, now_ms, &self.zone);
            routine.next_ms = Some(next.ok_or(RoutineRefusal::BadSchedule)?);
            routine.since_ms = now_ms;
            routine.on = true;
            Ok(())
        })
    }

    /// The user's word on a run that was missed: it starts now, or is let go.
    pub fn answer_missed(&self, id: &str, run: bool) -> Result<(), RoutineFault> {
        self.answer_missed_at(id, run, now_ms())
    }

    fn answer_missed_at(&self, id: &str, run: bool, now_ms: u64) -> Result<(), RoutineFault> {
        if run {
            self.check_allowed()?;
        }
        let mut wanted = None;
        self.change(|state| {
            let routine = state.routine(id)?;
            let missed = routine.missed.take();
            let missed = missed.ok_or(RoutineRefusal::NothingMissed)?;
            let routine = routine.clone();
            if !run {
                state.note(routine.run(missed.due_ms, RunOutcome::Declined));
                return Ok(());
            }
            if state.has_open_run(id) {
                return Err(RoutineRefusal::NotNow);
            }
            if routine.is_beyond_its_limit() {
                return Err(RoutineRefusal::SpendingUnknown);
            }
            let started = routine.run(now_ms, RunOutcome::Running);
            wanted = Some(self.start(&routine, &started, now_ms));
            state.note(started);
            Ok(())
        })?;
        lock(&self.wanted).extend(wanted);
        self.changed.notify_one();
        Ok(())
    }

    /// Starts one now for a request from outside, which brought `data`. The
    /// user turned it on, and its hours hold as at any other time.
    pub fn set_off(&self, id: &str, data: String) -> Result<String, NotSetOff> {
        self.set_off_at(id, data, now_ms())
    }

    fn set_off_at(&self, id: &str, data: String, now_ms: u64) -> Result<String, NotSetOff> {
        let mut done = Err(NotSetOff::NotOn);
        self.keep(|state| {
            done = self.set_off_in(state, id, now_ms);
        })?;
        let start = done?;
        let run_id = start.run_id.clone();
        let data = Some(data).filter(|data| !data.is_empty());
        lock(&self.wanted).push(RunStart { data, ..start });
        self.changed.notify_one();
        Ok(run_id)
    }

    fn set_off_in(&self, state: &mut State, id: &str, now: u64) -> Result<RunStart, NotSetOff> {
        if !self.is_allowed() {
            return Err(NotSetOff::LockedByPolicy);
        }
        let routine = state.routine(id).map_err(|_| NotSetOff::NotOn)?.clone();
        if !routine.on {
            return Err(NotSetOff::NotOn);
        }
        if state.has_open_run(id) {
            return Err(NotSetOff::StillRunning);
        }
        if routine.is_beyond_its_limit() {
            return Err(NotSetOff::SpendingUnknown);
        }
        if !is_within(routine.draft.hours, now, &self.zone) {
            state.note(routine.run(now, RunOutcome::OutsideHours));
            return Err(NotSetOff::OutsideHours);
        }
        let run = routine.run(now, RunOutcome::Running);
        let start = self.start(&routine, &run, now);
        state.note(run);
        Ok(start)
    }

    fn start(&self, routine: &Kept, run: &RoutineRun, now_ms: u64) -> RunStart {
        let date = shown_at(now_ms, &self.zone).0.date();
        RunStart {
            run_id: run.id.clone(),
            routine_id: routine.id.clone(),
            name: routine.draft.name.clone(),
            project: routine.draft.project.clone(),
            in_project: routine.draft.in_project,
            limit_micro_usd: routine.draft.spending_limit_micro_usd,
            job: job_of(&routine.draft),
            data: None,
            task: None,
            day: format!("{:02}{:02}", date.month, date.day),
        }
    }

    /// When a routine with this schedule, turned on now, would be due.
    pub fn next_times(&self, schedule: &RoutineSchedule) -> Result<Vec<u64>, RoutineRefusal> {
        if let Some(problem) = problem_of(schedule) {
            return Err(problem);
        }
        let now = now_ms();
        let next = |after: &u64| next_after(schedule, now, *after, &self.zone);
        Ok(std::iter::successors(next(&now), next)
            .take(TIMES_SHOWN)
            .collect())
    }

    /// The runs that are to start now. Each is on record as one that goes on;
    /// whoever starts them says what became of them.
    pub fn due(&self) -> Result<Vec<RunStart>, StoreError> {
        self.due_at(now_ms())
    }

    fn due_at(&self, now_ms: u64) -> Result<Vec<RunStart>, StoreError> {
        let mut starts = Vec::new();
        self.keep(|state| {
            for at in 0..state.routines.len() {
                self.come_due(state, at, now_ms);
                starts.extend(self.start_of(state, at, now_ms));
            }
            for at in 0..state.batches.len() {
                starts.extend(self.task_to_start(state, at, now_ms));
            }
        })?;
        starts.append(&mut lock(&self.wanted));
        Ok(starts)
    }

    /// Notes a run that has come due, and why there is none.
    fn come_due(&self, state: &mut State, at: usize, now_ms: u64) {
        let routine = &mut state.routines[at];
        let Some(due) = routine.next_ms.filter(|due| routine.on && *due <= now_ms) else {
            return;
        };
        let (schedule, since) = (&routine.draft.schedule, routine.since_ms);
        let due = last_until(schedule, since, due, now_ms, &self.zone);
        routine.next_ms = next_after(schedule, since, now_ms, &self.zone);
        let routine = routine.clone();
        let is_late = now_ms - due > ON_TIME_MS;
        let hours = routine.draft.hours;
        let outcome = if !self.is_allowed() {
            RunOutcome::LockedByPolicy
        } else if is_late {
            return self.miss(state, at, due);
        } else if state.has_open_run(&routine.id) {
            RunOutcome::StillRunning
        } else if routine.is_beyond_its_limit() {
            RunOutcome::SpendingUnknown
        } else if !is_within(hours, now_ms, &self.zone)
            && routine.draft.outside_hours == OutsideHours::Skip
        {
            RunOutcome::OutsideHours
        } else {
            RunOutcome::WaitsForHours
        };
        // One that comes on time leaves nothing to make up for.
        if let Some(missed) = state.routines[at].missed.take() {
            state.note(routine.run(missed.due_ms, RunOutcome::Missed));
        }
        state.note(routine.run(due, outcome));
    }

    /// A run was due and nobody was there to start it.
    fn miss(&self, state: &mut State, at: usize, due_ms: u64) {
        let routine = &mut state.routines[at];
        match routine.draft.when_missed {
            WhenMissed::Ask => {
                routine.missed = Some(MissedRun {
                    due_ms,
                    while_closed: due_ms < self.opened_ms,
                });
            }
            WhenMissed::Skip => {
                let skipped = routine.run(due_ms, RunOutcome::Missed);
                state.note(skipped);
            }
        }
    }

    /// The run of a routine that has waited for nothing but its hours, once
    /// they are there.
    fn start_of(&self, state: &mut State, at: usize, now_ms: u64) -> Option<RunStart> {
        let routine = state.routines[at].clone();
        if !routine.on {
            return None;
        }
        let hours = routine.draft.hours;
        let waiting = state.runs.iter().position(|run| {
            run.routine_id == routine.id && run.outcome == RunOutcome::WaitsForHours
        })?;
        let run = &state.runs[waiting];
        let could_start = match hours {
            Some(hours) if !is_within(Some(hours), run.at_ms, &self.zone) => {
                opening_after(hours, run.at_ms, &self.zone)
            }
            _ => run.at_ms,
        };
        if now_ms < could_start {
            return None;
        }
        if !self.is_allowed() {
            state.runs[waiting].outcome = RunOutcome::LockedByPolicy;
            return None;
        }
        if now_ms - could_start > ON_TIME_MS {
            let missed = state.runs.remove(waiting);
            self.miss(state, at, missed.at_ms);
            return None;
        }
        let run = &mut state.runs[waiting];
        run.outcome = RunOutcome::Running;
        Some(self.start(&routine, run, now_ms))
    }

    /// When to look again at the latest: the next run, or the hours one waits
    /// for.
    pub fn next_look(&self) -> Option<u64> {
        let state = lock(&self.state);
        let due = state
            .routines
            .iter()
            .filter(|routine| routine.on)
            .filter_map(|routine| routine.next_ms);
        let openings = state.runs.iter().filter_map(|run| {
            let routine = state.routines.iter().find(|it| it.id == run.routine_id)?;
            let hours = routine.draft.hours?;
            (run.outcome == RunOutcome::WaitsForHours)
                .then(|| opening_after(hours, run.at_ms, &self.zone))
        });
        due.chain(openings).min()
    }

    /// Ends when there may be something to start before that.
    pub async fn changed(&self) {
        self.changed.notified().await;
    }

    /// The run did not come to an agent.
    pub fn did_not_start(&self, run_id: &str, outcome: RunOutcome) -> Result<(), StoreError> {
        self.on_run(run_id, |run| run.outcome = outcome)?;
        self.changed.notify_one();
        Ok(())
    }

    pub(crate) fn started(
        &self,
        run_id: &str,
        session_id: &str,
        branch: Option<&str>,
        progress: Option<Progress>,
    ) -> Result<(), StoreError> {
        self.on_run(run_id, |run| {
            run.session_id = Some(session_id.to_owned());
            if let Some(branch) = branch {
                run.branch = Some(branch.to_owned());
            }
            run.progress = progress.or(run.progress.take());
        })
    }

    /// The run that goes on in a session, and what it may cost.
    pub(crate) fn open_run_of(&self, session_id: &str) -> Option<(String, Option<u64>)> {
        lock(&self.state)
            .runs
            .iter()
            .find(|run| is_at_work(run) && run.session_id.as_deref() == Some(session_id))
            .map(|run| (run.id.clone(), run.left_micro_usd()))
    }

    /// The sessions of the runs that go on.
    pub(crate) fn open_runs(&self) -> Vec<(String, String, Option<u64>)> {
        let state = lock(&self.state);
        let open = state.runs.iter().filter(|run| is_at_work(run));
        open.filter_map(|run| {
            let session_id = run.session_id.clone()?;
            Some((session_id, run.id.clone(), run.left_micro_usd()))
        })
        .collect()
    }

    pub(crate) fn stands(&self, run_id: &str, now: Standing) -> Result<(), StoreError> {
        let waits = now.quota.is_some();
        let is_over = !now.outcome.is_open();
        self.keep(|state| {
            let Some(run) = state.runs.iter_mut().find(|run| run.id == run_id) else {
                return;
            };
            run.outcome = now.outcome;
            let before = run.spent_before();
            run.spent_micro_usd = now.spent_micro_usd.map(|spent| spent + before);
            run.question = now.question;
            run.quota = now.quota;
            let has_told_all =
                matches!(run.outcome, RunOutcome::Finished | RunOutcome::SpendingLost);
            let (id, is_lost) = (run.routine_id.clone(), run.spent_micro_usd.is_none());
            if let Ok(routine) = state.routine(&id)
                && has_told_all
            {
                routine.price_lost = is_lost;
            }
        })?;
        if waits {
            self.waiting_changed.notify_one();
        }
        if is_over {
            // A batch goes on with its next task.
            self.changed.notify_one();
        }
        Ok(())
    }

    /// The runs that waited until their account had usage again, and may go on
    /// now, with their sessions. They count as going on from here.
    pub(crate) fn take_waiting(
        &self,
        now_ms: u64,
        is_back: impl Fn(AgentKind, QuotaWait) -> bool,
    ) -> Result<Vec<(String, String)>, StoreError> {
        let mut back = Vec::new();
        if !self.is_allowed() {
            return Ok(back);
        }
        self.keep(|state| {
            let (routines, batches) = (&state.routines, &state.batches);
            for run in &mut state.runs {
                let routine = routines.iter().find(|it| it.id == run.routine_id);
                let is_of_a_batch = batches.iter().any(|it| it.shown.id == run.routine_id);
                let agent = match &run.progress {
                    Some(progress) if is_of_a_batch || routine.is_some() => Some(progress.agent),
                    _ => routine.map(|routine| routine.draft.agent),
                };
                let (Some(quota), Some(session_id), Some(agent)) =
                    (run.quota, run.session_id.clone(), agent)
                else {
                    continue;
                };
                let is_time = now_ms >= quota.since_ms + TRY_AGAIN_MS;
                if is_time && is_back(agent, quota) {
                    run.outcome = RunOutcome::Running;
                    run.quota = None;
                    back.push((run.id.clone(), session_id));
                }
            }
        })?;
        Ok(back)
    }

    /// When a waiting run can go on at the earliest.
    pub(crate) fn next_try(&self) -> Option<u64> {
        let state = lock(&self.state);
        let waits = state.runs.iter().filter_map(|run| run.quota);
        waits
            .filter_map(|quota| Some(quota.resets_at_ms?.max(quota.since_ms + TRY_AGAIN_MS)))
            .min()
    }

    /// Whether a run waits and nobody has said until when.
    pub(crate) fn waits_blindly(&self) -> bool {
        let state = lock(&self.state);
        let mut waits = state.runs.iter().filter_map(|run| run.quota);
        waits.any(|quota| quota.resets_at_ms.is_none())
    }

    pub(crate) async fn waiting_changed(&self) {
        self.waiting_changed.notified().await;
    }

    /// Ends a run that waits for the quota. Its agent is gone already.
    pub fn stop_run(&self, run_id: &str) -> Result<(), RoutineFault> {
        self.on_waiting(run_id, |run| {
            run.outcome = RunOutcome::Stopped;
            run.quota = None;
        })
    }

    /// Has a run that waits for the quota go on now.
    pub fn try_run(&self, run_id: &str) -> Result<(), RoutineFault> {
        self.check_allowed()?;
        // As if there had been usage again for long.
        let past = QuotaWait {
            since_ms: 0,
            resets_at_ms: Some(0),
        };
        self.on_waiting(run_id, |run| run.quota = Some(past))
    }

    fn on_waiting(&self, run_id: &str, change: impl FnOnce(&mut Run)) -> Result<(), RoutineFault> {
        self.change(|state| {
            let mut runs = state.runs.iter_mut();
            let waiting = runs.find(|run| run.id == run_id && run.quota.is_some());
            change(waiting.ok_or(RoutineRefusal::NothingWaits)?);
            Ok(())
        })?;
        self.waiting_changed.notify_one();
        Ok(())
    }

    /// Whether the session is a run of a routine, over or not.
    pub fn is_run(&self, session_id: &str) -> bool {
        let state = lock(&self.state);
        let mut runs = state.runs.iter();
        runs.any(|run| run.session_id.as_deref() == Some(session_id))
    }

    /// What a run of this routine may do now: nothing once it is gone.
    pub(crate) fn rules_of(&self, routine_id: &str) -> UnwatchedRules {
        let state = lock(&self.state);
        let rules = state.rules_of(routine_id);
        rules
            .and_then(|rules| {
                let read = UnwatchedRules::new(rules.named).ok()?;
                Some(
                    read.refusing_the_unnamed(rules.refuses_unnamed)
                        .beside_the_usual(rules.beyond_rules),
                )
            })
            .unwrap_or_default()
    }

    /// What the agent of such a run is told beside its task.
    pub(crate) fn told(&self, routine_id: &str) -> String {
        let state = lock(&self.state);
        let rules = state.rules_of(routine_id);
        let is = |flag: fn(RunRules<'_>) -> bool| rules.is_some_and(flag);
        let mut named: Vec<String> = (rules.iter())
            .flat_map(|rules| rules.named)
            .map(rule_told)
            .collect();
        if is(|rules| rules.beyond_rules) {
            named.push("- do what the user lets every agent do without a question".to_owned());
        }
        let other = if is(|rules| rules.refuses_unnamed) {
            "is refused, and you go on without it"
        } else {
            "waits until the user comes back, which can take hours, and everything waits with it"
        };
        let named = if named.is_empty() {
            "- nothing".to_owned()
        } else {
            named.join("\n")
        };
        format!(
            "Phoenix started you by itself, as the user has set up, and nobody is watching. Without a \
             question you may only:\n{named}\nAny other call {other}. Do what the task needs with \
             what you may do, and say at the end what you left out."
        )
    }

    fn on_run(&self, run_id: &str, change: impl FnOnce(&mut Run)) -> Result<(), StoreError> {
        self.keep(|state| {
            if let Some(run) = state.runs.iter_mut().find(|run| run.id == run_id) {
                change(run);
            }
        })
    }

    /// Changes what is kept at the user's word, or says why not.
    fn change(
        &self,
        change: impl FnOnce(&mut State) -> Result<(), RoutineRefusal>,
    ) -> Result<(), RoutineFault> {
        let mut refused = None;
        self.keep(|state| {
            let before = state.clone();
            if let Err(refusal) = change(state) {
                *state = before;
                refused = Some(refusal);
            }
        })?;
        match refused {
            Some(refusal) => Err(refusal.into()),
            None => {
                self.changed.notify_one();
                Ok(())
            }
        }
    }

    /// Writes what `change` has changed, before anybody acts on it.
    fn keep(&self, change: impl FnOnce(&mut State)) -> Result<(), StoreError> {
        let mut state = lock(&self.state);
        let mut now = state.clone();
        change(&mut now);
        let (routines, runs) = (to_text(&now.routines), to_text(&now.runs));
        if routines != to_text(&state.routines) {
            self.recorder.set_setting(ROUTINES, &routines)?;
        }
        if runs != to_text(&state.runs) {
            self.recorder.set_setting(ROUTINE_RUNS, &runs)?;
        }
        let batches = to_text(&now.batches);
        if batches != to_text(&state.batches) {
            self.recorder.set_setting(BATCHES, &batches)?;
        }
        *state = now;
        Ok(())
    }
}

/// The routines of a backup, all of them off, and how many were on. What is
/// kept of one that is not understood is left out.
pub(crate) fn switched_off(saved: Option<&str>) -> (Value, usize) {
    let mut routines: Vec<Kept> = saved
        .and_then(|saved| serde_json::from_str(saved).ok())
        .unwrap_or_default();
    let were_on = routines.iter().filter(|routine| routine.on).count();
    for routine in &mut routines {
        routine.on = false;
        routine.next_ms = None;
        routine.missed = None;
    }
    (json!(routines), were_on)
}

/// Whether an agent is at a step of it now, or one waits for its quota.
fn is_at_work(run: &Run) -> bool {
    run.outcome.is_open() && !run.is_between_steps()
}

fn job_of(draft: &RoutineDraft) -> Job {
    match &draft.recipe {
        Some(recipe) => Job::Recipe(recipe.clone()),
        None => Job::Task {
            agent: draft.agent,
            model: draft.model.clone(),
            definition_id: draft.definition_id.clone(),
            task: draft.task.clone(),
        },
    }
}

fn to_text(value: &impl Serialize) -> String {
    serde_json::to_string(value).expect("routines serialise")
}

/// Nothing is due any more, and nothing waits.
fn turn_off(state: &mut State, id: &str) -> Result<(), RoutineRefusal> {
    let routine = state.routine(id)?;
    routine.on = false;
    routine.next_ms = None;
    let missed = routine.missed.take();
    let skipped = missed.map(|missed| routine.run(missed.due_ms, RunOutcome::Missed));
    if let Some(skipped) = skipped {
        state.note(skipped);
    }
    for run in &mut state.runs {
        if run.routine_id == id && run.outcome == RunOutcome::WaitsForHours {
            run.outcome = RunOutcome::OutsideHours;
        }
        // Nothing goes on by itself of what the user has turned off.
        if run.routine_id == id && run.quota.take().is_some() {
            run.outcome = RunOutcome::Stopped;
        }
    }
    Ok(())
}

fn is_limit(limit_micro_usd: Option<u64>) -> bool {
    limit_micro_usd
        .is_none_or(|limit| (LEAST_SPENDING_LIMIT..=MOST_SPENDING_LIMIT).contains(&limit))
}

/// Whether the agent can be held to the limit, or can do without one.
fn is_held(agent: AgentKind, limit_micro_usd: Option<u64>) -> bool {
    tells_spending(agent) || (limit_micro_usd.is_none() && runs_unlimited(agent))
}

fn rule_told(rule: &RoutineRule) -> String {
    use phoenix_protocol::RuleDecision::{Allow, Ask, Deny};
    match rule {
        RoutineRule::Command { pattern, decision } => match decision {
            Allow => format!("- run `{pattern}`"),
            Ask => format!("- (not without a question: `{pattern}`)"),
            Deny => format!("- (never: `{pattern}`)"),
        },
        RoutineRule::AnyCommand => {
            "- run any command (one that deletes or overwrites waits, unless it is named here)"
                .to_owned()
        }
        RoutineRule::ReadFiles => "- read files in your folder".to_owned(),
        RoutineRule::ChangeFiles => "- change files in your folder".to_owned(),
        RoutineRule::UseWeb => "- search the web and open pages".to_owned(),
    }
}

fn pattern_of(rule: &RoutineRule) -> Option<&str> {
    match rule {
        RoutineRule::Command { pattern, .. } => Some(pattern),
        _ => None,
    }
}

/// The draft with its texts tidied, if a routine can be made of it.
fn checked(draft: RoutineDraft) -> Result<RoutineDraft, RoutineRefusal> {
    let draft = RoutineDraft {
        name: draft.name.trim().to_owned(),
        task: draft.task.trim().to_owned(),
        ..draft
    };
    let patterns: Vec<&str> = draft.rules.iter().filter_map(pattern_of).collect();
    let longer = |text: &str, limit: usize| text.chars().count() > limit;
    let is_masked = |text: &str| mask_secrets(text) != text;
    let values = draft.recipe.iter().flat_map(|it| it.values.values());
    let values: Vec<&String> = values.collect();
    if draft.name.is_empty() || !is_one_line(&draft.name) {
        return Err(RoutineRefusal::NoName);
    }
    if draft.task.is_empty() && draft.recipe.is_none() {
        return Err(RoutineRefusal::NoTask);
    }
    if longer(&draft.name, LONGEST_ROUTINE_NAME)
        || longer(&draft.task, LONGEST_ROUTINE_TASK)
        || patterns
            .iter()
            .any(|pattern| longer(pattern, LONGEST_ROUTINE_RULE))
        || (values.iter()).any(|value| longer(value, LONGEST_RECIPE_VALUE))
    {
        return Err(RoutineRefusal::TooLong);
    }
    if draft.rules.len() > MOST_ROUTINE_RULES {
        return Err(RoutineRefusal::TooMany);
    }
    // Masked in the store, a rule would match nothing and a task would lack
    // what it is about.
    if is_masked(&draft.name)
        || is_masked(&draft.task)
        || patterns.iter().any(|pattern| is_masked(pattern))
        || values.iter().any(|value| is_masked(value))
    {
        return Err(RoutineRefusal::HoldsSecret);
    }
    if let Some(problem) = problem_of(&draft.schedule) {
        return Err(problem);
    }
    if !draft.hours.is_none_or(are_hours) {
        return Err(RoutineRefusal::BadHours);
    }
    if UnwatchedRules::new(&draft.rules).is_err() {
        return Err(RoutineRefusal::BadRule);
    }
    if !is_limit(draft.spending_limit_micro_usd) {
        return Err(RoutineRefusal::BadLimit);
    }
    if !draft.model.as_deref().is_none_or(is_model_id) {
        return Err(RoutineRefusal::BadModel);
    }
    if !is_held(draft.agent, draft.spending_limit_micro_usd) {
        return Err(RoutineRefusal::SpendingUnknown);
    }
    Ok(draft)
}

#[cfg(test)]
mod tests;
