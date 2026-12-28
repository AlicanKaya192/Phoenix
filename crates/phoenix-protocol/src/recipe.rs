//! The recipes: work in steps, written once in a file of this computer and
//! run again with other values. A batch runs one for each of many values.

use crate::routine::{RoutineRule, RunQuestion, usual_limit};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use ts_rs::TS;

pub const LARGEST_RECIPE: usize = 64 * 1024;
pub const MOST_RECIPES: usize = 200;
/// Of one run, those of the recipes it calls included.
pub const MOST_RECIPE_STEPS: usize = 50;
pub const USUAL_RECIPE_DEPTH: u32 = 3;
pub const MOST_RECIPE_DEPTH: u32 = 10;
pub const LONGEST_RECIPE_VALUE: usize = 4_000;
pub const MOST_BATCHES: usize = 50;
pub const MOST_BATCH_TASKS: usize = 200;
/// A task that failed this often is left out.
pub const TRIES_OF_A_TASK: u32 = 3;

/// A value the steps name as `{name}`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct RecipeParameter {
    pub name: String,
    /// What it is unless the user gives another; may be empty.
    pub usual: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum RecipeStep {
    Work {
        /// One of the user's agents, by its name.
        agent: String,
        task: String,
        /// Run in the folder once the agent is done; the step has failed when
        /// it does.
        command: Option<String>,
    },
    /// All steps of another recipe. It gets the values it has names for.
    Recipe { name: String },
}

/// Why a recipe cannot run as it is.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum RecipeProblem {
    /// The line is not understood; counted from one.
    Unreadable {
        line: u32,
    },
    NoSteps,
    TooManySteps,
    TooDeep,
    /// It calls itself, straight or through others.
    Loops,
    MissingRecipe {
        name: String,
    },
    /// A step names a value the recipe does not have.
    UnknownValue {
        name: String,
    },
    NoSuchAgent {
        name: String,
    },
    /// The agent does not say what it spends, so no limit could hold.
    SpendingUnknown {
        name: String,
    },
    /// The step ends with a command, and its agent is not allowed any.
    MayNotRunCommands {
        name: String,
    },
    HoldsSecret,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct Recipe {
    pub name: String,
    /// The whole file.
    pub text: String,
    /// Of the text; an approval names it, so that nothing else can be
    /// approved with it.
    pub fingerprint: String,
    /// The user has approved exactly this. It does not run otherwise.
    pub approved: bool,
    pub parameters: Vec<RecipeParameter>,
    pub steps: Vec<RecipeStep>,
    /// With those of the recipes it calls.
    pub step_count: u32,
    /// One for a recipe that calls none.
    pub depth: u32,
    pub problem: Option<RecipeProblem>,
}

/// A recipe to run, with the values that are not the usual ones.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct RecipeUse {
    pub name: String,
    pub values: BTreeMap<String, String>,
}

/// One recipe for each of many values, one after the other in one worktree.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct BatchDraft {
    pub name: String,
    /// The root of a git repository.
    pub project: String,
    pub recipe: String,
    /// The one that differs from task to task.
    pub parameter: String,
    pub values: Vec<String>,
    /// What an agent may do with nobody there, as in a routine.
    pub rules: Vec<RoutineRule>,
    #[serde(default)]
    pub refuses_unnamed: bool,
    /// Of all tasks together, in millionths of a dollar; `null` where nothing
    /// holds them.
    #[serde(default = "usual_limit")]
    pub spending_limit_micro_usd: Option<u64>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum BatchTaskState {
    Waiting,
    Running,
    Done,
    /// It failed every time it was tried.
    Skipped,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct BatchTask {
    pub value: String,
    pub tries: u32,
    pub state: BatchTaskState,
    /// The end of what the command said when it failed last.
    pub said: Option<String>,
    /// The chat of its last step.
    pub session_id: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum BatchState {
    Running,
    /// No rule names what an agent wants to do.
    NeedsUser,
    WaitsForQuota,
    Finished,
    /// The user stopped it.
    Stopped,
    /// Phoenix was closed while it ran.
    Interrupted,
    OverLimit,
    /// An agent told no price of what it did.
    SpendingLost,
    /// The recipe has changed and waits for approval, or cannot run.
    RecipeNotReady,
    AgentNotReady,
    NoRepository,
    LockedByPolicy,
    Failed,
}

impl BatchState {
    pub fn is_open(self) -> bool {
        matches!(self, Self::Running | Self::NeedsUser | Self::WaitsForQuota)
    }
}

/// What the tasks changed in the worktree.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct BatchChanges {
    pub files: u32,
    pub lines: u32,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct Batch {
    pub id: String,
    pub draft: BatchDraft,
    pub at_ms: u64,
    pub state: BatchState,
    pub tasks: Vec<BatchTask>,
    pub spent_micro_usd: u64,
    pub branch: Option<String>,
    pub question: Option<RunQuestion>,
    /// `None` while it runs.
    pub changes: Option<BatchChanges>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct RecipeListing {
    pub recipes: Vec<Recipe>,
    /// How deep recipes may call each other.
    pub depth: u32,
    /// The newest first.
    pub batches: Vec<Batch>,
    /// Where the files are.
    pub folder: String,
    /// The policy file lets work run by itself.
    pub allowed: bool,
}

/// Only the window may ask: no agent starts any of it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum RecipeRequest {
    Look,
    /// What a file from elsewhere holds. Nothing is kept.
    Preview {
        text: String,
    },
    /// Keeps it, in place of one with that name. It is not approved by that.
    Import {
        text: String,
    },
    Approve {
        name: String,
        fingerprint: String,
    },
    /// Moves the file out of the way.
    Remove {
        name: String,
    },
    SetDepth {
        depth: u32,
    },
    StartBatch {
        draft: BatchDraft,
    },
    StopBatch {
        id: String,
    },
    /// Goes on with the tasks that are left.
    GoOnWithBatch {
        id: String,
        /// Of all tasks together, those done included.
        #[serde(default = "usual_limit")]
        spending_limit_micro_usd: Option<u64>,
    },
    /// Takes it off the list. Its branch stays.
    RemoveBatch {
        id: String,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum RecipeReply {
    /// All of it, as it is now.
    Listing {
        listing: RecipeListing,
    },
    Preview {
        recipe: Recipe,
        /// There is one with that name, which it would take the place of.
        replaces: bool,
    },
    Refused {
        refusal: RecipeRefusal,
    },
}

/// Why nothing has changed.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum RecipeRefusal {
    NoSuchRecipe,
    /// It has no name a file could have.
    BadName,
    Unreadable,
    TooLong,
    TooMany,
    HoldsSecret,
    HasChanged,
    BadDepth,
    /// The file could not be written.
    NotKept,
    NoSuchBatch,
    NotApproved,
    /// It cannot run as it is; the recipe says why.
    HasProblem,
    NoName,
    NoSuchParameter,
    NoValues,
    BadRule,
    BadLimit,
    NoRepository,
    NoCommit,
    LockedByPolicy,
    /// It runs, or has nothing left to do.
    NotNow,
}
