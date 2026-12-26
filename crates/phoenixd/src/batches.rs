//! What a batch needs of its worktree, and what the window asks about recipes
//! and batches.

use crate::board::CardProject;
use crate::service::{CoreService, core_error};
use crate::workspace::{Workspace, WorkspaceError};
use phoenix_core::{AgentLauncher, BatchChore, BatchPlace, ChoreKind, Core, RecipeFault, RunStart};
use phoenix_git::Worktree;
use phoenix_protocol::{
    BatchChanges, BatchDraft, BoardRefusal, CheckpointRestore, Recipe, RecipeListing,
    RecipeRefusal, RecipeReply, RecipeRequest, RecipeUse, ResponseBody, RpcError, RunOutcome,
};
use std::path::{Path, PathBuf};
use std::sync::Arc;

/// Readies the worktree for a task of a batch: from here on a task that fails
/// can be taken back.
pub(crate) async fn begin_task<L: AgentLauncher>(
    core: &Arc<Core<L>>,
    workspace: &Arc<Workspace>,
    start: &RunStart,
    worktree: Worktree,
) -> Result<Worktree, RunOutcome> {
    let Some(task) = &start.task else {
        return Ok(worktree);
    };
    let routines = core.routines();
    let id = &start.routine_id;
    if task.place.is_none() {
        let place = BatchPlace {
            folder: worktree.path.clone(),
            branch: worktree.branch.clone(),
        };
        let kept = routines.batch_is_in(id, place);
        kept.map_err(|_| RunOutcome::Failed)?;
    }
    if task.is_first_try {
        let (workspace, folder) = (Arc::clone(workspace), worktree.path.clone());
        let label = start.name.clone();
        let kept = tokio::task::spawn_blocking(move || workspace.keep_as_it_is(&folder, &label));
        match kept.await {
            Ok(Ok(checkpoint)) => routines
                .batch_begins_at(id, checkpoint)
                .map_err(|_| RunOutcome::Failed)?,
            Ok(Err(failure)) => {
                eprintln!("phoenixd: a task of a batch has no way back: {failure}");
                return Err(RunOutcome::Failed);
            }
            Err(_) => return Err(RunOutcome::Failed),
        }
    }
    Ok(worktree)
}

/// Takes a failed task back, or counts what a batch has changed.
pub(crate) async fn do_chore<L: AgentLauncher>(
    core: Arc<Core<L>>,
    workspace: Arc<Workspace>,
    chore: BatchChore,
) {
    let (folder, kind) = (chore.folder.clone(), chore.kind.clone());
    let work = move || match kind {
        ChoreKind::PutBack { checkpoint } => put_back(&workspace, &folder, &checkpoint),
        ChoreKind::Count => counted(&workspace, &folder),
    };
    let done = tokio::task::spawn_blocking(work).await;
    let done = done.map_err(|_| ()).and_then(|done| {
        done.map_err(|failure| eprintln!("phoenixd: the worktree of a batch: {failure}"))
    });
    if let Err(failure) = core.routines().chore_is_done(&chore, done) {
        eprintln!("phoenixd: what became of a batch was not kept: {failure}");
    }
}

fn put_back(
    workspace: &Workspace,
    folder: &Path,
    checkpoint: &str,
) -> Result<BatchChanges, WorkspaceError> {
    if let CheckpointRestore::Restored { left_alone, .. } = workspace.restore(folder, checkpoint)?
        && !left_alone.is_empty()
    {
        eprintln!("phoenixd: {} files of a task stay", left_alone.len());
    }
    Ok(BatchChanges { files: 0, lines: 0 })
}

fn counted(workspace: &Workspace, folder: &Path) -> Result<BatchChanges, WorkspaceError> {
    let changes = workspace.changes(folder)?;
    let files = changes.map(|changes| changes.files).unwrap_or_default();
    Ok(BatchChanges {
        files: u32::try_from(files.len()).unwrap_or(u32::MAX),
        lines: files.iter().fold(0, |lines, file| {
            lines.saturating_add(file.added + file.removed)
        }),
    })
}

impl<L: AgentLauncher> CoreService<L> {
    pub(crate) async fn on_recipes(
        &self,
        request: RecipeRequest,
    ) -> Result<ResponseBody, RpcError> {
        let (recipes, routines) = (self.core.recipes(), self.core.routines());
        let done: Result<(), RecipeFault> = match request {
            RecipeRequest::Look => Ok(()),
            RecipeRequest::Preview { text } => {
                let reply = match recipes.preview(&text) {
                    Ok((recipe, replaces)) => RecipeReply::Preview {
                        recipe: self.with_agents_checked(recipe),
                        replaces,
                    },
                    Err(refusal) => RecipeReply::Refused { refusal },
                };
                return Ok(ResponseBody::Recipes { reply });
            }
            RecipeRequest::Import { text } => recipes.import(&text).map_err(Into::into),
            RecipeRequest::Approve { name, fingerprint } => recipes.approve(&name, &fingerprint),
            RecipeRequest::Remove { name } => recipes.remove(&name),
            RecipeRequest::SetDepth { depth } => recipes.set_depth(depth),
            RecipeRequest::StartBatch { draft } => match self.problem_with_batch(&draft).await? {
                Some(refusal) => Err(refusal.into()),
                None => routines.start_batch(draft),
            },
            RecipeRequest::StopBatch { id } => self.core.stop_batch(&id).await,
            RecipeRequest::GoOnWithBatch {
                id,
                spending_limit_micro_usd,
            } => routines.go_on_with_batch(&id, spending_limit_micro_usd),
            RecipeRequest::RemoveBatch { id } => routines.remove_batch(&id),
        };
        let reply = match done {
            Ok(()) => RecipeReply::Listing {
                listing: self.recipe_listing(),
            },
            Err(RecipeFault::Refused(refusal)) => RecipeReply::Refused { refusal },
            Err(RecipeFault::Store(failure)) => return Err(core_error(failure.into())),
        };
        Ok(ResponseBody::Recipes { reply })
    }

    fn recipe_listing(&self) -> RecipeListing {
        let recipes = self.core.recipes();
        RecipeListing {
            recipes: recipes
                .all()
                .into_iter()
                .map(|recipe| self.with_agents_checked(recipe))
                .collect(),
            depth: recipes.depth(),
            batches: self.core.routines().batches(),
            folder: recipes.folder(),
            allowed: self.core.routines().listing().allowed,
        }
    }

    /// With the first agent it names that cannot do its step, if nothing else
    /// is wrong with it.
    fn with_agents_checked(&self, recipe: Recipe) -> Recipe {
        if recipe.problem.is_some() {
            return recipe;
        }
        Recipe {
            problem: self.core.problem_with_agents_of(&recipe),
            ..recipe
        }
    }

    /// Why a recipe cannot run with these values now.
    pub(crate) async fn problem_with_recipe(
        &self,
        recipe: &RecipeUse,
    ) -> Result<Option<RecipeRefusal>, RpcError> {
        Ok(self.core.problem_with_recipe(recipe))
    }

    async fn problem_with_batch(
        &self,
        draft: &BatchDraft,
    ) -> Result<Option<RecipeRefusal>, RpcError> {
        let named = self.core.recipes().all();
        let Some(recipe) = named.iter().find(|it| it.name == draft.recipe) else {
            return Ok(Some(RecipeRefusal::NoSuchRecipe));
        };
        if !(recipe.parameters.iter()).any(|it| it.name == draft.parameter) {
            return Ok(Some(RecipeRefusal::NoSuchParameter));
        }
        let wanted = RecipeUse {
            name: draft.recipe.clone(),
            values: Default::default(),
        };
        if let Some(problem) = self.problem_with_recipe(&wanted).await? {
            return Ok(Some(problem));
        }
        let project = PathBuf::from(&draft.project);
        if !project.is_absolute() || !project.is_dir() {
            return Ok(Some(RecipeRefusal::NoRepository));
        }
        let look = move |_: &Workspace| Ok(CardProject::of(&project)?.err());
        Ok(self.in_workspace(look).await?.map(|refusal| match refusal {
            BoardRefusal::NoCommit => RecipeRefusal::NoCommit,
            _ => RecipeRefusal::NoRepository,
        }))
    }
}
