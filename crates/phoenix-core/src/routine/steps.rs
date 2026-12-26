//! A run of several steps: which one goes on, what the command of the one
//! before said, and what is left to do.
//!
//! Each step is a chat of its own in the worktree of the run. A step whose
//! agent is done is held here until its command has passed; only then does
//! the next agent start.

use super::record::Standing;
use super::{Routines, RunOf, State};
use crate::merge::command::Halt;
use crate::recipe::Work;
use crate::session::lock;
use phoenix_protocol::{AgentKind, RoutineRun, RunOutcome};
use phoenix_store::StoreError;
use serde::{Deserialize, Serialize};
use std::ops::{Deref, DerefMut};
use std::path::PathBuf;
use tokio::sync::watch;

/// How far a run of a recipe has come.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct Progress {
    pub folder: PathBuf,
    pub steps: Vec<Work>,
    pub at: usize,
    /// Which program does this step.
    pub agent: AgentKind,
    /// By the steps before this one.
    pub spent_micro_usd: u64,
    /// The agent of the step is done, and what follows has not begun.
    pub between: bool,
    /// The rules let the command of this step run.
    pub may_run: bool,
}

/// A run as it is kept.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub(super) struct Run {
    #[serde(flatten)]
    pub shown: RoutineRun,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub progress: Option<Progress>,
}

impl From<RoutineRun> for Run {
    fn from(shown: RoutineRun) -> Self {
        Self {
            shown,
            progress: None,
        }
    }
}

impl Deref for Run {
    type Target = RoutineRun;

    fn deref(&self) -> &RoutineRun {
        &self.shown
    }
}

impl DerefMut for Run {
    fn deref_mut(&mut self) -> &mut RoutineRun {
        &mut self.shown
    }
}

impl Run {
    pub fn spent_before(&self) -> u64 {
        self.progress.as_ref().map_or(0, |it| it.spent_micro_usd)
    }

    /// What its session may spend; `None` where nothing holds it.
    pub fn left_micro_usd(&self) -> Option<u64> {
        self.spending_limit_micro_usd
            .map(|limit| limit.saturating_sub(self.spent_before()))
    }

    pub fn is_between_steps(&self) -> bool {
        self.progress.as_ref().is_some_and(|it| it.between)
    }
}

/// The step whose agent is done.
pub(crate) struct DoneStep {
    pub work: Work,
    pub folder: PathBuf,
    pub may_run: bool,
}

impl State {
    fn run(&mut self, run_id: &str) -> Option<&mut Run> {
        self.runs.iter_mut().find(|run| run.id == run_id)
    }
}

impl Routines {
    /// Takes note that the agent of a step is done, if its command or another
    /// step follows. The run is over otherwise.
    pub(crate) fn step_is_done(
        &self,
        run_id: &str,
        now: &Standing,
        may_run: bool,
    ) -> Result<bool, StoreError> {
        let mut follows = false;
        self.keep(|state| {
            let Some(run) = state.run(run_id) else { return };
            let spent = now.spent_micro_usd.map(|spent| spent + run.spent_before());
            let limit = run.spending_limit_micro_usd;
            let Some(progress) = &mut run.progress else {
                return;
            };
            let has_more = progress.at + 1 < progress.steps.len();
            let has_command = progress.steps[progress.at].command.is_some();
            if !has_more && !has_command {
                return;
            }
            follows = true;
            progress.spent_micro_usd = spent.unwrap_or(progress.spent_micro_usd);
            progress.may_run = may_run;
            progress.between = true;
            match spent {
                // Without a price no limit would hold for the next one.
                None if has_more && limit.is_some() => run.outcome = RunOutcome::SpendingLost,
                Some(spent) if has_more && limit.is_some_and(|limit| spent >= limit) => {
                    run.outcome = RunOutcome::OverLimit;
                }
                _ => {}
            }
            run.spent_micro_usd = spent;
            run.question = None;
        })?;
        if follows {
            lock(&self.between).push(run_id.to_owned());
            self.changed.notify_one();
        }
        Ok(follows)
    }

    /// The runs that stand between two steps. Each is given out once.
    pub fn take_between(&self) -> Vec<String> {
        std::mem::take(&mut *lock(&self.between))
    }

    /// The step a run is at.
    pub(crate) fn work_of(&self, run_id: &str) -> Option<Work> {
        let state = lock(&self.state);
        let run = state.runs.iter().find(|run| run.id == run_id)?;
        let progress = run.progress.as_ref()?;
        progress.steps.get(progress.at).cloned()
    }

    pub(crate) fn done_step(&self, run_id: &str) -> Option<DoneStep> {
        let state = lock(&self.state);
        let run = state.runs.iter().find(|run| run.id == run_id)?;
        let progress = run.progress.as_ref()?;
        (progress.between && run.outcome.is_open()).then(|| DoneStep {
            work: progress.steps[progress.at].clone(),
            folder: progress.folder.clone(),
            may_run: progress.may_run,
        })
    }

    /// The command of the step has passed, or there was none: what comes now,
    /// or the end of the run.
    pub(crate) fn step_has_passed(
        &self,
        run_id: &str,
    ) -> Result<Option<(RunOf, Progress)>, StoreError> {
        let mut next = None;
        self.keep(|state| {
            let is_wanted = state.is_wanted(run_id);
            let Some(run) = state.run(run_id) else { return };
            let of = RunOf {
                run_id: run.id.clone(),
                owner_id: run.routine_id.clone(),
                name: run.name.clone(),
                limit_micro_usd: run.left_micro_usd(),
            };
            let Some(progress) = &mut run.progress else {
                return;
            };
            progress.between = false;
            if !is_wanted {
                run.outcome = RunOutcome::Stopped;
            } else if progress.at + 1 < progress.steps.len() {
                progress.at += 1;
                next = Some((of, progress.clone()));
            } else {
                run.outcome = RunOutcome::Finished;
            }
        })?;
        self.changed.notify_one();
        Ok(next)
    }

    /// The run ends with a step that failed after its agent was done.
    pub(crate) fn step_has_failed(
        &self,
        run_id: &str,
        said: Option<String>,
    ) -> Result<(), StoreError> {
        self.keep(|state| {
            let is_wanted = state.is_wanted(run_id);
            if let Some(run) = state.run(run_id) {
                run.outcome = if is_wanted {
                    RunOutcome::CommandFailed
                } else {
                    RunOutcome::Stopped
                };
                run.said = said;
                if let Some(progress) = &mut run.progress {
                    progress.between = false;
                }
            }
        })?;
        self.changed.notify_one();
        Ok(())
    }

    /// Whether the run is still to go on: the user may have stopped it while
    /// its agent was starting or its command ran.
    pub(crate) fn is_wanted(&self, run_id: &str) -> bool {
        lock(&self.state).is_wanted(run_id)
    }

    /// Tells the command of the run when it is to end.
    pub(crate) fn halt_of(&self, run_id: &str) -> watch::Receiver<Option<Halt>> {
        let (sender, receiver) = watch::channel(None);
        lock(&self.halts).insert(run_id.to_owned(), sender);
        receiver
    }

    pub(crate) fn command_is_over(&self, run_id: &str) {
        lock(&self.halts).remove(run_id);
    }

    pub(super) fn halt_command(&self, run_id: &str) {
        if let Some(halt) = lock(&self.halts).get(run_id) {
            let _ = halt.send(Some(Halt::Stopped));
        }
    }
}
