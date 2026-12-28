//! Starts the runs of the routines when they are due, each in a worktree of
//! its own, and answers what the window asks about them.

use crate::batches::{begin_task, do_chore};
use crate::board::CardProject;
use crate::service::{CoreService, core_error};
use crate::workspace::{Workspace, WorkspaceError, plain_name};
use phoenix_core::{AgentLauncher, BatchPlace, Core, RoutineFault, RunStart, now_ms};
use phoenix_git::Worktree;
use phoenix_protocol::{
    BoardRefusal, Event, RecipeRefusal, ResponseBody, RoutineDraft, RoutineListing, RoutineRefusal,
    RoutineReply, RoutineRequest, RpcError, RunOutcome,
};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::Mutex;
use tokio::sync::broadcast::{Receiver, error::RecvError};

const BRANCH_FOLDER: &str = "rutin";
/// What the branch of a routine without a letter in its name is called.
const NAMELESS: &str = "rutin";
/// The computer may have slept, or its clock been set.
const LOOK_AT_LEAST_EVERY: Duration = Duration::from_secs(20);
/// What stays due for a while is not looked at all the time.
const LOOK_AGAIN_AFTER: Duration = Duration::from_millis(500);

impl Workspace {
    /// A worktree for one run, on a branch named after the routine and the
    /// day; `None` when the project can have none.
    pub(crate) fn open_for_run(
        &self,
        project: &Path,
        name: &str,
        day: &str,
    ) -> Result<Option<Worktree>, WorkspaceError> {
        let Ok(project) = CardProject::of(project)? else {
            return Ok(None);
        };
        let name = plain_name(name).unwrap_or_else(|| NAMELESS.to_owned());
        let branch = project.free_name(&format!("{BRANCH_FOLDER}/{name}-{day}"));
        Ok(Some(project.open(&branch)?))
    }
}

/// Starts what is due and follows what goes on, for as long as the core lives.
pub async fn tend_routines<L: AgentLauncher>(
    core: Arc<Core<L>>,
    workspace: Arc<Workspace>,
    mut events: Receiver<Event>,
) {
    // Two runs due at once must not find the same name free.
    let opening = Arc::new(Mutex::new(()));
    loop {
        match core.routines().due() {
            Ok(starts) => {
                for start in starts {
                    let opening = Arc::clone(&opening);
                    let (core, workspace) = (Arc::clone(&core), Arc::clone(&workspace));
                    tokio::spawn(async move { begin(core, workspace, &opening, start).await });
                }
                for run_id in core.routines().take_between() {
                    let core = Arc::clone(&core);
                    tokio::spawn(async move { go_on(core, run_id).await });
                }
                for chore in core.routines().take_chores() {
                    let (core, workspace) = (Arc::clone(&core), Arc::clone(&workspace));
                    tokio::spawn(async move { do_chore(core, workspace, chore).await });
                }
            }
            Err(failure) => eprintln!("phoenixd: no routine could start: {failure}"),
        }
        let until_next = core
            .routines()
            .next_look()
            .map_or(LOOK_AT_LEAST_EVERY, |at| {
                Duration::from_millis(at.saturating_sub(now_ms()))
            });
        let look_again = tokio::time::sleep(until_next.min(LOOK_AT_LEAST_EVERY));
        tokio::pin!(look_again);
        loop {
            let followed = tokio::select! {
                () = &mut look_again => break,
                () = core.routines().changed() => break,
                event = events.recv() => match event {
                    Ok(event) => core.follow_run(&event).await,
                    Err(RecvError::Lagged(_)) => core.follow_every_run().await,
                    Err(RecvError::Closed) => return,
                },
            };
            if let Err(failure) = followed {
                eprintln!("phoenixd: a run could not be followed: {failure}");
            }
        }
    }
}

/// Sends the messages written for a later time when it comes, and has the runs
/// go on that waited for their quota, for as long as the core lives.
pub async fn tend_later<L: AgentLauncher>(core: Arc<Core<L>>) {
    loop {
        if let Err(failure) = core.catch_up().await {
            eprintln!("phoenixd: a message for later was not sent: {failure}");
        }
        let until_next = core.next_catch_up().map_or(LOOK_AT_LEAST_EVERY, |at| {
            Duration::from_millis(at.saturating_sub(now_ms())).max(LOOK_AGAIN_AFTER)
        });
        tokio::select! {
            () = tokio::time::sleep(until_next.min(LOOK_AT_LEAST_EVERY)) => {}
            () = core.later_changed() => {}
        }
    }
}

/// Goes on with a run between two of its steps.
async fn go_on<L: AgentLauncher>(core: Arc<Core<L>>, run_id: String) {
    if let Err(failure) = core.go_on(&run_id).await {
        eprintln!("phoenixd: a run did not go on: {failure}");
        let noted = core.routines().did_not_start(&run_id, RunOutcome::Failed);
        if let Err(failure) = noted {
            eprintln!("phoenixd: a run that did not go on was not noted: {failure}");
        }
    }
}

/// Starts one run, or notes why there is none.
async fn begin<L: AgentLauncher>(
    core: Arc<Core<L>>,
    workspace: Arc<Workspace>,
    opening: &Mutex<()>,
    start: RunStart,
) {
    if start.in_project {
        let folder = PathBuf::from(&start.project);
        if let Err(failure) = core.start_run(&start, folder, None).await {
            eprintln!("phoenixd: a run did not start: {failure}");
            note_unstarted(&core, &start, Core::<L>::outcome_of(&failure));
        }
        return;
    }
    let one_at_a_time = opening.lock().await;
    let place = start.task.as_ref().and_then(|task| task.place.clone());
    let opened = match place {
        Some(BatchPlace { folder, branch }) => Ok(Worktree {
            path: folder,
            branch,
        }),
        None => open(&workspace, &start).await,
    };
    let opened = match opened {
        Ok(worktree) => begin_task(&core, &workspace, &start, worktree).await,
        failed => failed,
    };
    drop(one_at_a_time);
    let failed = match opened {
        Err(outcome) => outcome,
        Ok(worktree) => {
            let folder = worktree.path.clone();
            match core.start_run(&start, folder, Some(&worktree.branch)).await {
                Ok(_) => return,
                Err(failure) => {
                    eprintln!("phoenixd: a run did not start: {failure}");
                    // The worktree of a batch is for its other tasks too.
                    if start.task.is_none() {
                        let unused = move || workspace.close_unused(&worktree);
                        // One that cannot be taken back is among the others.
                        let _ = tokio::task::spawn_blocking(unused).await;
                    }
                    Core::<L>::outcome_of(&failure)
                }
            }
        }
    };
    note_unstarted(&core, &start, failed);
}

fn note_unstarted<L: AgentLauncher>(core: &Core<L>, start: &RunStart, outcome: RunOutcome) {
    if let Err(failure) = core.routines().did_not_start(&start.run_id, outcome) {
        eprintln!("phoenixd: a run that did not start was not noted: {failure}");
    }
}

async fn open(workspace: &Arc<Workspace>, start: &RunStart) -> Result<Worktree, RunOutcome> {
    let (workspace, start) = (Arc::clone(workspace), start.clone());
    let opening = tokio::task::spawn_blocking(move || {
        let project = PathBuf::from(&start.project);
        workspace.open_for_run(&project, &start.name, &start.day)
    });
    match opening.await {
        Ok(Ok(Some(worktree))) => Ok(worktree),
        Ok(Ok(None)) => Err(RunOutcome::NoRepository),
        Ok(Err(failure)) => {
            eprintln!("phoenixd: a run got no worktree: {failure}");
            Err(RunOutcome::NoRepository)
        }
        Err(_) => Err(RunOutcome::Failed),
    }
}

impl<L: AgentLauncher> CoreService<L> {
    pub(crate) async fn on_routines(
        &self,
        request: RoutineRequest,
    ) -> Result<ResponseBody, RpcError> {
        let routines = self.core.routines();
        let done = match request {
            RoutineRequest::Look => Ok(()),
            RoutineRequest::Add { draft } => match self.problem_with(&draft).await? {
                Some(refusal) => Err(refusal.into()),
                None => routines.add(draft),
            },
            RoutineRequest::Edit { id, draft } => match self.problem_with(&draft).await? {
                Some(refusal) => Err(refusal.into()),
                None => routines.edit(&id, draft),
            },
            RoutineRequest::Remove { id } => {
                let done = routines.remove(&id);
                if done.is_ok() {
                    let forgotten = self.core.triggers().forget_routine(&id);
                    forgotten.map_err(|failure| core_error(failure.into()))?;
                    if let Some(webhook) = self.webhook() {
                        webhook.settle().await;
                    }
                }
                done
            }
            RoutineRequest::Switch { id, on } => routines.switch(&id, on),
            RoutineRequest::AnswerMissed { id, run } => routines.answer_missed(&id, run),
            RoutineRequest::StopRun { run_id } => routines.stop_run(&run_id),
            RoutineRequest::TryRun { run_id } => routines.try_run(&run_id),
            RoutineRequest::NextTimes { schedule } => {
                let reply = match routines.next_times(&schedule) {
                    Ok(times) => RoutineReply::Times { times },
                    Err(refusal) => RoutineReply::Refused { refusal },
                };
                return Ok(ResponseBody::Routines { reply });
            }
        };
        let reply = match done {
            Ok(()) => RoutineReply::Listing {
                listing: RoutineListing {
                    contained: self.core.containers().is_on(),
                    ..routines.listing()
                },
            },
            Err(RoutineFault::Refused(refusal)) => RoutineReply::Refused { refusal },
            Err(RoutineFault::Store(failure)) => return Err(core_error(failure.into())),
        };
        Ok(ResponseBody::Routines { reply })
    }

    /// What only a look at the project and at the user's agents tells.
    async fn problem_with(&self, draft: &RoutineDraft) -> Result<Option<RoutineRefusal>, RpcError> {
        if let Some(recipe) = &draft.recipe
            && let Some(problem) = self.problem_with_recipe(recipe).await?
        {
            return Ok(Some(match problem {
                RecipeRefusal::NotApproved => RoutineRefusal::RecipeNotApproved,
                RecipeRefusal::HasProblem => RoutineRefusal::RecipeHasProblem,
                _ => RoutineRefusal::NoSuchRecipe,
            }));
        }
        let is_gone = |id: &String| !self.core.has_definition(id);
        if draft.definition_id.as_ref().is_some_and(is_gone) {
            return Ok(Some(RoutineRefusal::NoSuchAgent));
        }
        let project = PathBuf::from(&draft.project);
        if !project.is_absolute() || !project.is_dir() {
            return Ok(Some(RoutineRefusal::NoRepository));
        }
        if draft.in_project {
            return Ok(None);
        }
        let look = move |_: &Workspace| Ok(CardProject::of(&project)?.err());
        Ok(self.in_workspace(look).await?.map(|refusal| match refusal {
            BoardRefusal::NoCommit => RoutineRefusal::NoCommit,
            _ => RoutineRefusal::NoRepository,
        }))
    }
}
