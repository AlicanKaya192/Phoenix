//! One search through a queue: all branches together first, then by halves
//! until each failure has a branch that fails alone, then those that passed
//! together once more.

use super::command::{self, Finished, Halt};
use super::{MergeError, MergeQueues, fingerprint, key_of, text};
use crate::session::new_id;
use phoenix_git::{Joined, MergeDesk};
use phoenix_protocol::{
    MergeApproval, MergeBranchState, MergeEnd, MergeFinding, MergeOutcome, MergePart, MergeRun,
    MergeSetup, MergeTrial, MergeTrialKind, MergeTried,
};
use std::collections::BTreeMap;
use std::path::PathBuf;
use std::pin::Pin;
use std::sync::Arc;
use std::time::{Duration, Instant};
use tokio::sync::watch;

/// Enough to tell folders apart, and short: some programs allow 260
/// characters for a whole path.
const FOLDER_NAME: usize = 8;
const FIRST: &str = "";

/// Why the search ends without an answer.
enum Cut {
    Halted(Halt),
    Failed(MergeError),
    /// The command could not be started.
    NotStarted,
}

impl<E: Into<MergeError>> From<E> for Cut {
    fn from(error: E) -> Self {
        Self::Failed(error.into())
    }
}

/// Branches that were tried together.
#[derive(Clone)]
struct Together {
    branches: Vec<String>,
    /// All of them merged into the target.
    commit: String,
    passed: bool,
    /// Which trial it was.
    trial: usize,
}

pub(super) struct Search {
    queues: Arc<MergeQueues>,
    desk: MergeDesk,
    key: String,
    place: PathBuf,
    target: String,
    command: String,
    limit: Duration,
    /// Where the target was when the run began; every trial starts there.
    base: String,
    /// The commit of each branch, as it was then.
    tips: BTreeMap<String, String>,
    order: Vec<String>,
    /// Those that passed, to know them again.
    passed: Vec<Together>,
    halt: watch::Receiver<Option<Halt>>,
    /// What is written down when this is dropped, whatever the reason.
    end: MergeEnd,
}

impl Drop for Search {
    fn drop(&mut self) {
        self.queues.finish(&self.key, self.end);
    }
}

impl Search {
    #[allow(clippy::too_many_arguments)]
    pub(super) fn new(
        queues: Arc<MergeQueues>,
        desk: MergeDesk,
        key: String,
        place: PathBuf,
        setup: &MergeSetup,
        base: String,
        branches: Vec<MergeTried>,
        halt: watch::Receiver<Option<Halt>>,
    ) -> Self {
        let there: Vec<MergeTried> = branches
            .into_iter()
            .filter(|tried| tried.state != MergeBranchState::Missing)
            .collect();
        Self {
            queues,
            desk,
            key,
            place,
            target: setup.target.clone(),
            command: setup.command.clone(),
            limit: Duration::from_secs(u64::from(setup.limit_minutes) * 60),
            base,
            order: there.iter().map(|tried| tried.name.clone()).collect(),
            tips: there
                .into_iter()
                .map(|tried| (tried.name, tried.commit))
                .collect(),
            passed: Vec::new(),
            halt,
            end: MergeEnd::Broken,
        }
    }

    pub(super) async fn go(mut self) {
        self.end = match self.search().await {
            Ok(end) => end,
            Err(Cut::Halted(Halt::Stopped)) => MergeEnd::Stopped,
            Err(Cut::Halted(Halt::Closing)) => MergeEnd::Interrupted,
            Err(Cut::NotStarted) => MergeEnd::Broken,
            Err(Cut::Failed(error)) => {
                eprintln!("phoenixd: the merge queue could not go on: {error}");
                MergeEnd::Broken
            }
        };
    }

    async fn search(&mut self) -> Result<MergeEnd, Cut> {
        let all = self.order.clone();
        let Some(first) = self
            .try_together(MergeTrialKind::Batch, FIRST, 0, &all)
            .await?
        else {
            return Ok(MergeEnd::NothingLeft);
        };
        if first.passed {
            return self.offer(&first);
        }
        // Without this a command that never passes would blame every branch.
        if !self.target_passes().await? {
            return Ok(MergeEnd::TargetFails);
        }
        let passing = self.search_halves(first, FIRST.to_owned(), 0).await?;
        if passing.is_empty() {
            return Ok(MergeEnd::NothingLeft);
        }
        // The same branches on the same commit are not asked about twice.
        let known = self.passed.iter().find(|tried| tried.branches == passing);
        let last = match known.cloned() {
            Some(known) => known,
            None => {
                let last = self.try_together(MergeTrialKind::Final, FIRST, 0, &passing);
                match last.await? {
                    Some(last) => last,
                    None => return Ok(MergeEnd::NothingLeft),
                }
            }
        };
        if last.passed {
            return self.offer(&last);
        }
        self.found(&last, MergeFinding::NotTogether)?;
        Ok(MergeEnd::NothingLeft)
    }

    /// Looks in each half of branches that failed together. Answers those
    /// nothing was found against.
    fn search_halves<'a>(
        &'a mut self,
        failed: Together,
        label: String,
        depth: u32,
    ) -> Pin<Box<dyn Future<Output = Result<Vec<String>, Cut>> + Send + 'a>> {
        Box::pin(async move {
            if failed.branches.len() == 1 {
                self.found(&failed, MergeFinding::Culprit)?;
                return Ok(Vec::new());
            }
            self.found(&failed, MergeFinding::Split)?;
            let (first, second) = failed.branches.split_at(failed.branches.len().div_ceil(2));
            let mut passing = Vec::new();
            for (half, name) in [(first, ["a", "-1"]), (second, ["b", "-2"])] {
                let label = format!("{label}{}", name[usize::from(depth % 2 == 1)]);
                let kind = MergeTrialKind::Batch;
                let Some(tried) = self.try_together(kind, &label, depth + 1, half).await? else {
                    continue;
                };
                if tried.passed {
                    passing.extend(tried.branches);
                } else {
                    passing.extend(self.search_halves(tried, label, depth + 1).await?);
                }
            }
            if passing == failed.branches {
                // Each half is fine alone. No single branch is to blame, so
                // none is.
                self.found(&failed, MergeFinding::NotTogether)?;
                passing.clear();
            }
            Ok(passing)
        })
    }

    /// Runs the command on `branches` merged into the target. One that does
    /// not merge is set aside; `None` when none is left.
    async fn try_together(
        &mut self,
        kind: MergeTrialKind,
        label: &str,
        depth: u32,
        branches: &[String],
    ) -> Result<Option<Together>, Cut> {
        self.check()?;
        let Some((commit, branches)) = self.assemble(branches).await? else {
            return Ok(None);
        };
        self.mark(&branches, &MergeBranchState::Trying)?;
        let (trial, passed) = self
            .try_commit(&commit, kind, label, depth, branches.clone())
            .await?;
        let state = if passed {
            MergeBranchState::Passed
        } else {
            MergeBranchState::Waiting
        };
        self.mark(&branches, &state)?;
        let tried = Together {
            branches,
            commit,
            passed,
            trial,
        };
        if passed {
            self.passed.push(tried.clone());
        }
        Ok(Some(tried))
    }

    async fn target_passes(&mut self) -> Result<bool, Cut> {
        self.check()?;
        let base = self.base.clone();
        let kind = MergeTrialKind::Target;
        let (_, passed) = self.try_commit(&base, kind, FIRST, 0, Vec::new()).await?;
        Ok(passed)
    }

    /// Merges the branches one after the other. A conflict sets its branch
    /// aside; nothing settles it.
    async fn assemble(&self, branches: &[String]) -> Result<Option<(String, Vec<String>)>, Cut> {
        let mut commit = self.base.clone();
        let mut merged = Vec::new();
        for branch in branches {
            let tip = self.tips[branch].clone();
            match self.join(&commit, branch, &tip).await? {
                Joined::Commit(both) => {
                    commit = both;
                    merged.push(branch.clone());
                }
                Joined::Nothing
                    if self.join(&self.base, branch, &tip).await? == Joined::Nothing =>
                {
                    self.set_aside(branch, MergeBranchState::Nothing)?;
                }
                // Another branch has brought all of it.
                Joined::Nothing => merged.push(branch.clone()),
                Joined::Conflict(files) => {
                    let alone = self.join(&self.base, branch, &tip).await?;
                    let with_target = matches!(alone, Joined::Conflict(_));
                    self.set_aside(branch, MergeBranchState::Conflicted { files, with_target })?;
                }
            }
        }
        Ok((!merged.is_empty()).then_some((commit, merged)))
    }

    async fn join(&self, onto: &str, branch: &str, tip: &str) -> Result<Joined, Cut> {
        let (desk, target) = (self.desk.clone(), self.target.clone());
        let (onto, branch, tip) = (onto.to_owned(), branch.to_owned(), tip.to_owned());
        beside(move || Ok(desk.join(&onto, &branch, &tip, &target)?)).await
    }

    /// Runs the command on the files of `commit`, in a folder of its own.
    /// Answers which trial it was and whether it passed.
    async fn try_commit(
        &mut self,
        commit: &str,
        kind: MergeTrialKind,
        label: &str,
        depth: u32,
        branches: Vec<String>,
    ) -> Result<(usize, bool), Cut> {
        let mut trial = 0;
        self.write_down(|run| {
            trial = run.trials.len();
            run.trials.push(MergeTrial {
                kind,
                label: label.to_owned(),
                depth,
                branches,
                outcome: MergeOutcome::Running,
                finding: None,
                took_ms: None,
                output: String::new(),
                output_cut: false,
            });
        })?;
        let folder = self.place.join(&new_id()[..FOLDER_NAME]);
        let path = text(&folder);
        // Known before it is there: an earlier end must not hide it.
        self.queues.change(&self.key, |project| {
            project.trials.insert(path, commit.to_owned());
        })?;
        let began = Instant::now();
        let finished = self.run_in(&folder, commit).await;
        self.close(folder, commit).await?;
        let Finished {
            outcome,
            output,
            cut,
        } = finished?;
        let passed = outcome == MergeOutcome::Passed;
        self.write_down(|run| {
            let trial = &mut run.trials[trial];
            trial.outcome = outcome;
            trial.took_ms = u64::try_from(began.elapsed().as_millis()).ok();
            if !passed {
                trial.output = output;
                trial.output_cut = cut;
            }
        })?;
        match outcome {
            MergeOutcome::Stopped => Err(Cut::Halted(Halt::Stopped)),
            MergeOutcome::Interrupted => Err(Cut::Halted(Halt::Closing)),
            MergeOutcome::NotStarted | MergeOutcome::Running => Err(Cut::NotStarted),
            MergeOutcome::Passed | MergeOutcome::Failed { .. } | MergeOutcome::TimedOut => {
                Ok((trial, passed))
            }
        }
    }

    async fn run_in(&mut self, folder: &std::path::Path, commit: &str) -> Result<Finished, Cut> {
        let (desk, path, commit) = (self.desk.clone(), folder.to_path_buf(), commit.to_owned());
        beside(move || Ok(desk.open_trial(&path, &commit)?)).await?;
        Ok(command::run(&self.command, &[], folder, self.limit, &mut self.halt).await)
    }

    async fn close(&self, folder: PathBuf, commit: &str) -> Result<(), Cut> {
        let (queues, desk) = (Arc::clone(&self.queues), self.desk.clone());
        let commit = commit.to_owned();
        beside(move || Ok(queues.close_trial(&desk, &key_of(&desk), &folder, &commit)?)).await
    }

    /// Lets the user say yes to what has just passed, and to nothing else.
    fn offer(&self, tried: &Together) -> Result<MergeEnd, Cut> {
        let parts = tried.branches.iter().map(|name| MergePart {
            name: name.clone(),
            commit: self.tips[name].clone(),
        });
        let mut approval = MergeApproval {
            fingerprint: String::new(),
            target: self.target.clone(),
            from: self.base.clone(),
            to: tried.commit.clone(),
            branches: parts.collect(),
            current: true,
        };
        approval.fingerprint = fingerprint(&self.key, &self.command, &approval);
        self.write_down(|run| run.approval = Some(approval))?;
        Ok(MergeEnd::Passed)
    }

    fn found(&self, tried: &Together, finding: MergeFinding) -> Result<(), Cut> {
        self.write_down(|run| run.trials[tried.trial].finding = Some(finding))?;
        match finding {
            MergeFinding::Split => Ok(()),
            MergeFinding::Culprit => self.mark(&tried.branches, &MergeBranchState::Culprit),
            MergeFinding::NotTogether => self.mark(&tried.branches, &MergeBranchState::NotTogether),
        }
    }

    fn set_aside(&self, branch: &str, state: MergeBranchState) -> Result<(), Cut> {
        self.mark(&[branch.to_owned()], &state)
    }

    fn mark(&self, branches: &[String], state: &MergeBranchState) -> Result<(), Cut> {
        self.write_down(|run| {
            for tried in &mut run.branches {
                if branches.contains(&tried.name) {
                    tried.state = state.clone();
                }
            }
        })
    }

    fn write_down(&self, change: impl FnOnce(&mut MergeRun)) -> Result<(), Cut> {
        self.queues.change(&self.key, |project| {
            // It is there from the start of the run to its end.
            if let Some(run) = &mut project.run {
                change(run);
            }
        })?;
        Ok(())
    }

    /// Whether to go on to the next trial.
    fn check(&self) -> Result<(), Cut> {
        if let Some(why) = *self.halt.borrow() {
            return Err(Cut::Halted(why));
        }
        // The policy file may have been read again meanwhile.
        if self.queues.is_allowed() {
            Ok(())
        } else {
            Err(Cut::Halted(Halt::Stopped))
        }
    }
}

/// Git is waited for beside the server.
async fn beside<T: Send + 'static>(
    work: impl FnOnce() -> Result<T, MergeError> + Send + 'static,
) -> Result<T, Cut> {
    let done = tokio::task::spawn_blocking(work).await;
    done.map_err(|_| MergeError::Interrupted)?
        .map_err(Cut::Failed)
}
