//! The batches: one recipe for each of many values, one after the other in
//! one worktree.
//!
//! A task is a run like that of a routine and is held to the same rules. One
//! that fails leaves nothing behind: the worktree goes back to where it was
//! before, and the task is tried again. After the third time it is left out
//! and the report says so.

use super::steps::Run;
use super::{BatchPlace, Job, Routines, RunRules, RunStart, State, TaskStart};
use crate::guidelines::is_one_line;
use crate::recorder::now_ms;
use crate::routine::calendar::shown_at;
use crate::session::{lock, new_id};
use phoenix_permission::UnwatchedRules;
use phoenix_protocol::{
    Batch, BatchChanges, BatchDraft, BatchState, BatchTask, BatchTaskState, LEAST_SPENDING_LIMIT,
    LONGEST_RECIPE_VALUE, LONGEST_ROUTINE_NAME, MOST_BATCH_TASKS, MOST_BATCHES, MOST_ROUTINE_RULES,
    MOST_SPENDING_LIMIT, RecipeRefusal, RecipeUse, RoutineRun, RunOutcome, TRIES_OF_A_TASK,
};
use phoenix_store::{StoreError, mask_secrets};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::path::PathBuf;

/// How much of what a command said a task keeps, in characters.
const LONGEST_SAID: usize = 600;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub(super) struct KeptBatch {
    #[serde(flatten)]
    pub shown: Batch,
    place: Option<BatchPlace>,
    /// How the worktree was before the task at hand.
    checkpoint: Option<String>,
    /// A task has left something behind that is to go.
    is_dirty: bool,
    /// The run of the task at hand.
    run_id: Option<String>,
}

/// Something to do in the worktree of a batch.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BatchChore {
    pub batch_id: String,
    pub folder: PathBuf,
    pub kind: ChoreKind,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ChoreKind {
    /// Take back what a failed task did.
    PutBack { checkpoint: String },
    /// Say how much the tasks have changed.
    Count,
}

/// Why a request about batches came to nothing.
pub(crate) type BatchFault = crate::recipe::RecipeFault;

impl State {
    fn batch(&mut self, id: &str) -> Result<&mut KeptBatch, RecipeRefusal> {
        let found = self.batches.iter_mut().find(|batch| batch.shown.id == id);
        found.ok_or(RecipeRefusal::NoSuchBatch)
    }

    /// Whether the run is of a batch that was not stopped, or of no batch.
    pub(super) fn is_wanted(&self, run_id: &str) -> bool {
        let mut batches = self.batches.iter();
        batches
            .find(|batch| batch.run_id.as_deref() == Some(run_id))
            .is_none_or(|batch| batch.shown.state.is_open())
    }

    /// The runs of the routines alone: those of a batch stand with it.
    pub(super) fn runs_of_routines(&self) -> Vec<RoutineRun> {
        let is_of_a_batch = |run: &&Run| {
            let mut batches = self.batches.iter();
            batches.any(|batch| batch.shown.id == run.routine_id)
        };
        self.runs
            .iter()
            .filter(|run| !is_of_a_batch(run))
            .map(|run| run.shown.clone())
            .collect()
    }

    pub(super) fn rules_of_batch(&self, id: &str) -> Option<RunRules<'_>> {
        let batch = self.batches.iter().find(|batch| batch.shown.id == id)?;
        let draft = &batch.shown.draft;
        Some(RunRules {
            named: &draft.rules,
            refuses_unnamed: draft.refuses_unnamed,
            beyond_rules: false,
        })
    }

    fn shown_batch(&self, batch: &KeptBatch) -> Batch {
        let mut shown = batch.shown.clone();
        let run = self
            .runs
            .iter()
            .find(|run| Some(&run.id) == batch.run_id.as_ref());
        let Some(run) = run else {
            return shown;
        };
        shown.spent_micro_usd += run.spent_micro_usd.unwrap_or(0);
        let mut tasks = shown.tasks.iter_mut();
        if let Some(task) = tasks.find(|task| task.state == BatchTaskState::Running) {
            task.session_id = run.session_id.clone().or(task.session_id.take());
        }
        if shown.state.is_open() {
            shown.question = run.question.clone();
            shown.state = match run.outcome {
                RunOutcome::NeedsUser => BatchState::NeedsUser,
                RunOutcome::WaitsForQuota => BatchState::WaitsForQuota,
                _ => BatchState::Running,
            };
        }
        shown
    }
}

impl KeptBatch {
    /// Takes in how the run of the task at hand ended.
    fn take_in(&mut self, run: &Run) {
        self.run_id = None;
        self.shown.spent_micro_usd += run.spent_micro_usd.unwrap_or(0);
        self.is_dirty = self.checkpoint.is_some() && run.outcome != RunOutcome::Finished;
        // Only what started and said nothing of its price has lost it.
        let has_ended = matches!(
            run.outcome,
            RunOutcome::Finished | RunOutcome::CommandFailed | RunOutcome::Failed
        );
        let is_price_lost = has_ended
            && run.spent_micro_usd.is_none()
            && self.shown.draft.spending_limit_micro_usd.is_some();
        let at_hand = self
            .shown
            .tasks
            .iter_mut()
            .find(|task| task.state == BatchTaskState::Running);
        if let Some(task) = at_hand {
            task.session_id = run.session_id.clone();
            task.said = run.said.as_deref().map(end_of);
            task.state = match run.outcome {
                RunOutcome::Finished => BatchTaskState::Done,
                RunOutcome::Failed | RunOutcome::CommandFailed if task.tries >= TRIES_OF_A_TASK => {
                    BatchTaskState::Skipped
                }
                RunOutcome::Failed | RunOutcome::CommandFailed => BatchTaskState::Waiting,
                _ => {
                    // It was not the task that failed.
                    task.tries = task.tries.saturating_sub(1);
                    BatchTaskState::Waiting
                }
            };
        }
        if !self.shown.state.is_open() {
            return;
        }
        self.shown.state = match run.outcome {
            _ if is_price_lost => BatchState::SpendingLost,
            RunOutcome::Finished | RunOutcome::Failed | RunOutcome::CommandFailed => {
                BatchState::Running
            }
            RunOutcome::OverLimit => BatchState::OverLimit,
            RunOutcome::Stopped => BatchState::Stopped,
            RunOutcome::Interrupted => BatchState::Interrupted,
            RunOutcome::SpendingLost | RunOutcome::SpendingUnknown => BatchState::SpendingLost,
            RunOutcome::AgentNotReady => BatchState::AgentNotReady,
            RunOutcome::RecipeNotReady => BatchState::RecipeNotReady,
            RunOutcome::NoRepository => BatchState::NoRepository,
            RunOutcome::LockedByPolicy => BatchState::LockedByPolicy,
            _ => BatchState::Failed,
        };
    }

    fn left_micro_usd(&self) -> Option<u64> {
        let limit = self.shown.draft.spending_limit_micro_usd;
        limit.map(|limit| limit.saturating_sub(self.shown.spent_micro_usd))
    }
}

fn end_of(said: &str) -> String {
    let skipped = said.chars().count().saturating_sub(LONGEST_SAID);
    said.chars().skip(skipped).collect()
}

impl Routines {
    /// The newest first.
    pub fn batches(&self) -> Vec<Batch> {
        let state = lock(&self.state);
        let shown = state.batches.iter().map(|batch| state.shown_batch(batch));
        shown.collect()
    }

    pub fn start_batch(&self, draft: BatchDraft) -> Result<(), BatchFault> {
        self.start_batch_at(draft, now_ms())
    }

    pub(super) fn start_batch_at(&self, draft: BatchDraft, at_ms: u64) -> Result<(), BatchFault> {
        self.check_batches_allowed()?;
        let draft = checked(draft)?;
        self.change_batches(|state| {
            if state.batches.len() >= MOST_BATCHES {
                return Err(RecipeRefusal::TooMany);
            }
            let tasks = draft.values.iter().map(|value| BatchTask {
                value: value.clone(),
                tries: 0,
                state: BatchTaskState::Waiting,
                said: None,
                session_id: None,
            });
            let shown = Batch {
                id: new_id(),
                at_ms,
                state: BatchState::Running,
                tasks: tasks.collect(),
                spent_micro_usd: 0,
                branch: None,
                question: None,
                changes: None,
                draft,
            };
            state.batches.insert(
                0,
                KeptBatch {
                    shown,
                    place: None,
                    checkpoint: None,
                    is_dirty: false,
                    run_id: None,
                },
            );
            Ok(())
        })
    }

    /// No task starts any more. Returns the session that is at work, which is
    /// to be stopped.
    pub(crate) fn stop_batch(&self, id: &str) -> Result<Option<String>, BatchFault> {
        let mut at_work = None;
        self.change_batches(|state| {
            let batch = state.batch(id)?;
            if !batch.shown.state.is_open() {
                return Err(RecipeRefusal::NotNow);
            }
            batch.shown.state = BatchState::Stopped;
            let run_id = batch.run_id.clone();
            let mut runs = state.runs.iter_mut();
            if let Some(run) = runs.find(|run| Some(&run.id) == run_id.as_ref()) {
                // Its agent is gone already.
                if run.quota.take().is_some() {
                    run.outcome = RunOutcome::Stopped;
                }
                at_work = Some((run.id.clone(), run.session_id.clone()));
            }
            Ok(())
        })?;
        let Some((run_id, session_id)) = at_work else {
            return Ok(None);
        };
        self.halt_command(&run_id);
        Ok(session_id)
    }

    pub fn go_on_with_batch(
        &self,
        id: &str,
        limit_micro_usd: Option<u64>,
    ) -> Result<(), BatchFault> {
        self.check_batches_allowed()?;
        self.change_batches(|state| {
            let batch = state.batch(id)?;
            let is_left = |task: &BatchTask| task.state == BatchTaskState::Waiting;
            let is_ready = !batch.shown.state.is_open()
                && batch.run_id.is_none()
                && !batch.is_dirty
                && batch.shown.tasks.iter().any(is_left);
            if !is_ready {
                return Err(RecipeRefusal::NotNow);
            }
            let spent = batch.shown.spent_micro_usd;
            if limit_micro_usd.is_some_and(|limit| limit > MOST_SPENDING_LIMIT || limit <= spent) {
                return Err(RecipeRefusal::BadLimit);
            }
            batch.shown.draft.spending_limit_micro_usd = limit_micro_usd;
            batch.shown.state = BatchState::Running;
            batch.shown.changes = None;
            Ok(())
        })
    }

    pub fn remove_batch(&self, id: &str) -> Result<(), BatchFault> {
        self.change_batches(|state| {
            let batch = state.batch(id)?;
            if batch.shown.state.is_open() || batch.run_id.is_some() || batch.is_dirty {
                return Err(RecipeRefusal::NotNow);
            }
            state.batches.retain(|batch| batch.shown.id != id);
            Ok(())
        })
    }

    /// The next task of a batch, once the one before is over and the worktree
    /// is as it was.
    pub(super) fn task_to_start(
        &self,
        state: &mut State,
        at: usize,
        now_ms: u64,
    ) -> Option<RunStart> {
        if let Some(run_id) = state.batches[at].run_id.clone() {
            let place = state.runs.iter().position(|run| run.id == run_id);
            match place {
                Some(place) if state.runs[place].outcome.is_open() => return None,
                Some(place) => {
                    let run = state.runs.remove(place);
                    state.batches[at].take_in(&run);
                }
                // It has gone from the history, whatever became of it.
                None => {
                    let batch = &mut state.batches[at];
                    batch.run_id = None;
                    batch.shown.state = BatchState::Interrupted;
                }
            }
        }
        let is_allowed = self.is_allowed();
        let batch = &mut state.batches[at];
        if !batch.shown.state.is_open() || batch.is_dirty {
            return None;
        }
        let left_micro_usd = batch.left_micro_usd();
        let mut tasks = batch.shown.tasks.iter_mut();
        let Some(task) = tasks.find(|task| task.state == BatchTaskState::Waiting) else {
            batch.shown.state = BatchState::Finished;
            return None;
        };
        if !is_allowed {
            batch.shown.state = BatchState::LockedByPolicy;
            return None;
        }
        if left_micro_usd.is_some_and(|left| left < LEAST_SPENDING_LIMIT) {
            batch.shown.state = BatchState::OverLimit;
            return None;
        }
        let is_first_try = task.tries == 0;
        task.tries += 1;
        task.state = BatchTaskState::Running;
        let draft = &batch.shown.draft;
        let run = RoutineRun {
            id: new_id(),
            routine_id: batch.shown.id.clone(),
            name: draft.name.clone(),
            at_ms: now_ms,
            outcome: RunOutcome::Running,
            spent_micro_usd: None,
            spending_limit_micro_usd: left_micro_usd,
            branch: batch.shown.branch.clone(),
            session_id: None,
            question: None,
            quota: None,
            said: None,
        };
        let values = BTreeMap::from([(draft.parameter.clone(), task.value.clone())]);
        let date = shown_at(now_ms, &self.zone).0.date();
        let start = RunStart {
            run_id: run.id.clone(),
            routine_id: batch.shown.id.clone(),
            name: draft.name.clone(),
            project: draft.project.clone(),
            in_project: false,
            limit_micro_usd: left_micro_usd,
            job: Job::Recipe(RecipeUse {
                name: draft.recipe.clone(),
                values,
            }),
            data: None,
            day: format!("{:02}{:02}", date.month, date.day),
            task: Some(TaskStart {
                place: batch.place.clone(),
                is_first_try,
            }),
        };
        batch.run_id = Some(run.id.clone());
        state.runs.insert(0, run.into());
        Some(start)
    }

    /// Where the tasks of a batch are done.
    pub fn batch_is_in(&self, id: &str, place: BatchPlace) -> Result<(), StoreError> {
        self.on_batch(id, |batch| {
            batch.shown.branch = Some(place.branch.clone());
            batch.place = Some(place);
        })
    }

    /// The worktree as it is before a new task.
    pub fn batch_begins_at(&self, id: &str, checkpoint: String) -> Result<(), StoreError> {
        self.on_batch(id, |batch| batch.checkpoint = Some(checkpoint))
    }

    /// What is to be done in the worktrees now. Each is given out once until
    /// [`Routines::chore_is_done`].
    pub fn take_chores(&self) -> Vec<BatchChore> {
        let state = lock(&self.state);
        let mut busy = lock(&self.busy);
        let mut chores = Vec::new();
        for batch in &state.batches {
            let (id, Some(place)) = (&batch.shown.id, &batch.place) else {
                continue;
            };
            if batch.run_id.is_some() || busy.contains(id) {
                continue;
            }
            let kind = if batch.is_dirty {
                let checkpoint = batch.checkpoint.clone();
                checkpoint.map(|checkpoint| ChoreKind::PutBack { checkpoint })
            } else if !batch.shown.state.is_open() && batch.shown.changes.is_none() {
                Some(ChoreKind::Count)
            } else {
                None
            };
            if let Some(kind) = kind {
                busy.insert(id.clone());
                chores.push(BatchChore {
                    batch_id: id.clone(),
                    folder: place.folder.clone(),
                    kind,
                });
            }
        }
        chores
    }

    /// `changes` is what was counted. A worktree that could not be put back
    /// ends the batch: the next task would build on what failed.
    pub fn chore_is_done(
        &self,
        chore: &BatchChore,
        changes: Result<BatchChanges, ()>,
    ) -> Result<(), StoreError> {
        self.on_batch(&chore.batch_id, |batch| match chore.kind {
            ChoreKind::PutBack { .. } => {
                batch.is_dirty = false;
                if changes.is_err() && batch.shown.state.is_open() {
                    batch.shown.state = BatchState::Failed;
                }
            }
            ChoreKind::Count => {
                batch.shown.changes = Some(changes.unwrap_or(BatchChanges { files: 0, lines: 0 }));
            }
        })?;
        lock(&self.busy).remove(&chore.batch_id);
        self.changed.notify_one();
        Ok(())
    }

    fn check_batches_allowed(&self) -> Result<(), RecipeRefusal> {
        if self.is_allowed() {
            Ok(())
        } else {
            Err(RecipeRefusal::LockedByPolicy)
        }
    }

    fn on_batch(&self, id: &str, change: impl FnOnce(&mut KeptBatch)) -> Result<(), StoreError> {
        self.keep(|state| {
            if let Ok(batch) = state.batch(id) {
                change(batch);
            }
        })
    }

    fn change_batches(
        &self,
        change: impl FnOnce(&mut State) -> Result<(), RecipeRefusal>,
    ) -> Result<(), BatchFault> {
        let mut done = Ok(());
        self.keep(|state| {
            let before = state.clone();
            done = change(state);
            if done.is_err() {
                *state = before;
            }
        })?;
        self.changed.notify_one();
        Ok(done?)
    }
}

/// The draft with its texts tidied, if a batch can be made of it.
fn checked(draft: BatchDraft) -> Result<BatchDraft, RecipeRefusal> {
    let mut values: Vec<String> = Vec::new();
    for value in &draft.values {
        let value = value.trim();
        if !value.is_empty() && !values.iter().any(|known| known == value) {
            values.push(value.to_owned());
        }
    }
    let draft = BatchDraft {
        name: draft.name.trim().to_owned(),
        values,
        ..draft
    };
    let is_masked = |text: &str| mask_secrets(text) != text;
    if draft.name.is_empty() || !is_one_line(&draft.name) {
        return Err(RecipeRefusal::NoName);
    }
    if draft.values.is_empty() {
        return Err(RecipeRefusal::NoValues);
    }
    if draft.values.len() > MOST_BATCH_TASKS || draft.rules.len() > MOST_ROUTINE_RULES {
        return Err(RecipeRefusal::TooMany);
    }
    if draft.name.chars().count() > LONGEST_ROUTINE_NAME
        || (draft.values.iter()).any(|value| value.chars().count() > LONGEST_RECIPE_VALUE)
    {
        return Err(RecipeRefusal::TooLong);
    }
    if is_masked(&draft.name) || draft.values.iter().any(|value| is_masked(value)) {
        return Err(RecipeRefusal::HoldsSecret);
    }
    if UnwatchedRules::new(&draft.rules).is_err() {
        return Err(RecipeRefusal::BadRule);
    }
    if !super::is_limit(draft.spending_limit_micro_usd) {
        return Err(RecipeRefusal::BadLimit);
    }
    Ok(draft)
}
