//! The routines: work an agent does by itself, at times the user set. Only
//! the user writes one, and a new one is off.

use crate::event::AgentKind;
use crate::later::QuotaWait;
use crate::recipe::RecipeUse;
use crate::settings::RuleDecision;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Longer than any name that still fits a row.
pub const LONGEST_ROUTINE_NAME: usize = 100;
pub const LONGEST_ROUTINE_TASK: usize = 20_000;
pub const LONGEST_ROUTINE_RULE: usize = 300;
pub const LONGEST_CRON: usize = 200;
/// More than anyone keeps an eye on.
pub const MOST_ROUTINES: usize = 100;
pub const MOST_ROUTINE_RULES: usize = 100;
/// Any oftener, and one run is hardly over when the next is due.
pub const LEAST_MINUTES_BETWEEN_RUNS: u32 = 1;
/// A week; what is rarer has a day and a time.
pub const MOST_MINUTES_BETWEEN_RUNS: u32 = 7 * 24 * 60;
pub const MINUTES_A_DAY: u16 = 24 * 60;
/// A cent, in millionths of a dollar.
pub const LEAST_SPENDING_LIMIT: u64 = 10_000;
/// A thousand dollars.
pub const MOST_SPENDING_LIMIT: u64 = 1_000_000_000;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum Weekday {
    Monday,
    Tuesday,
    Wednesday,
    Thursday,
    Friday,
    Saturday,
    Sunday,
}

/// When a routine is due, by the clock of this computer. A time of day is in
/// minutes since midnight.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum RoutineSchedule {
    Daily {
        at: u16,
    },
    Weekly {
        days: Vec<Weekday>,
        at: u16,
    },
    /// Counted from when the routine was turned on.
    Every {
        minutes: u32,
    },
    /// The five fields of a crontab.
    Cron {
        expression: String,
    },
}

/// The routine starts only between these two times of day; the second may lie
/// on the next day.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct WorkingHours {
    pub from: u16,
    pub to: u16,
}

/// What becomes of a run that is due outside the working hours.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum OutsideHours {
    Wait,
    Skip,
}

/// What becomes of a run that was due while Phoenix was closed or the computer
/// slept. It is made up for once at most, however many there were.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum WhenMissed {
    Ask,
    Skip,
}

/// What a run may do with nobody there. Whatever no rule names waits for the
/// user; without any rule that is everything.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum RoutineRule {
    Command {
        pattern: String,
        decision: RuleDecision,
    },
    /// Every command, as in a chat that never asks: one that deletes or
    /// overwrites still waits, unless a rule of its own names it.
    AnyCommand,
    /// The files of its worktree.
    ReadFiles,
    /// The same, but for those that say what agents or programs do.
    ChangeFiles,
    /// Searches and pages.
    UseWeb,
}

/// A dollar.
pub(crate) fn usual_limit() -> Option<u64> {
    Some(1_000_000)
}

/// What the user writes of a routine.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct RoutineDraft {
    pub name: String,
    /// The root of a git repository, as every run gets a worktree of its own;
    /// any folder where the runs work in it.
    pub project: String,
    pub agent: AgentKind,
    /// One of the ids `ListModels` gave; the agent's own default without.
    pub model: Option<String>,
    pub definition_id: Option<String>,
    /// Empty where a recipe says what to do.
    pub task: String,
    /// Its steps are the task, and its agents do them.
    #[serde(default)]
    pub recipe: Option<RecipeUse>,
    pub schedule: RoutineSchedule,
    /// Any time without.
    pub hours: Option<WorkingHours>,
    pub outside_hours: OutsideHours,
    pub when_missed: WhenMissed,
    pub rules: Vec<RoutineRule>,
    /// What no rule names is refused, and the run goes on; else it waits for
    /// the user.
    #[serde(default)]
    pub refuses_unnamed: bool,
    /// What the user lets agents do unasked holds in a run as well, beside
    /// the rules.
    #[serde(default)]
    pub beyond_rules: bool,
    /// A run works in the project's folder itself, not in a copy on a branch
    /// of its own.
    #[serde(default)]
    pub in_project: bool,
    /// Of one run, in millionths of a dollar; `null` where nothing holds it.
    /// Whoever does not speak of it gets the usual one.
    #[serde(default = "usual_limit")]
    pub spending_limit_micro_usd: Option<u64>,
}

/// A run that was missed and that the user has not been heard about.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct MissedRun {
    pub due_ms: u64,
    /// Phoenix was not open then; else the computer slept.
    pub while_closed: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct Routine {
    pub id: String,
    pub draft: RoutineDraft,
    pub on: bool,
    /// `None` while it is off.
    pub next_ms: Option<u64>,
    pub missed: Option<MissedRun>,
}

/// How a run went, or why there was none.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum RunOutcome {
    /// It was due outside the working hours and starts with them.
    WaitsForHours,
    Running,
    /// No rule names what it wants to do; it waits until the user answers.
    NeedsUser,
    /// The account has no usage left. The run goes on once it has.
    WaitsForQuota,
    Finished,
    Failed,
    /// The user stopped it.
    Stopped,
    /// Phoenix was closed while it ran.
    Interrupted,
    OverLimit,
    /// It was stopped, as the agent told no price of what it did.
    SpendingLost,
    /// The command of a step failed, or was not allowed to run.
    CommandFailed,
    // Those below never started.
    /// The agent tells nobody what it spends, so no limit could hold.
    SpendingUnknown,
    AgentNotReady,
    /// The recipe is gone, not approved as it is now, or cannot run.
    RecipeNotReady,
    NoRepository,
    LockedByPolicy,
    OutsideHours,
    /// The one before was not over yet.
    StillRunning,
    Missed,
    /// The user was asked about a missed one and wanted none.
    Declined,
}

impl RunOutcome {
    /// Whether the run may still go on.
    pub fn is_open(self) -> bool {
        matches!(
            self,
            Self::WaitsForHours | Self::Running | Self::NeedsUser | Self::WaitsForQuota
        )
    }
}

/// What a run waits on, for the user to answer where they see it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct RunQuestion {
    pub request_id: String,
    pub fingerprint: String,
    pub tool: String,
    /// The command, the file or the address the call names, if it names one.
    pub about: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct RoutineRun {
    pub id: String,
    pub routine_id: String,
    /// As it was called then.
    pub name: String,
    /// When it was due, or started if the user started it.
    pub at_ms: u64,
    pub outcome: RunOutcome,
    /// `None` when it is not known, and before anything is.
    pub spent_micro_usd: Option<u64>,
    pub spending_limit_micro_usd: Option<u64>,
    pub branch: Option<String>,
    pub session_id: Option<String>,
    pub question: Option<RunQuestion>,
    /// Set while it waits for that.
    #[serde(default)]
    pub quota: Option<QuotaWait>,
    /// The end of what the command said that failed.
    #[serde(default)]
    pub said: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct RoutineListing {
    pub routines: Vec<Routine>,
    /// The newest first.
    pub runs: Vec<RoutineRun>,
    /// When Phoenix was opened, in milliseconds since the Unix epoch.
    pub opened_ms: u64,
    /// The agents that say what a run costs: only these can be held to a
    /// limit.
    pub agents: Vec<AgentKind>,
    /// Those that can have a routine without one.
    pub agents_without_limit: Vec<AgentKind>,
    /// The policy file lets routines run.
    pub allowed: bool,
    /// Each run begins in a container, as every new session does.
    pub contained: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum RoutineRequest {
    Look,
    Add {
        draft: RoutineDraft,
    },
    /// Turns it off as well: what the user agreed to was the routine before.
    Edit {
        id: String,
        draft: RoutineDraft,
    },
    /// Its runs stay in the history, and so do their branches.
    Remove {
        id: String,
    },
    Switch {
        id: String,
        on: bool,
    },
    AnswerMissed {
        id: String,
        run: bool,
    },
    /// Ends a run that waits for the quota.
    StopRun {
        run_id: String,
    },
    /// Has such a run go on now, whatever the CLI said of the quota.
    TryRun {
        run_id: String,
    },
    /// When a routine with this schedule would be due next.
    NextTimes {
        schedule: RoutineSchedule,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum RoutineReply {
    /// All of it, as it is now.
    Listing {
        listing: RoutineListing,
    },
    Times {
        times: Vec<u64>,
    },
    Refused {
        refusal: RoutineRefusal,
    },
}

/// Why nothing has changed.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum RoutineRefusal {
    NoSuchRoutine,
    NoName,
    NoTask,
    TooLong,
    TooMany,
    /// A secret has no place in a task or a rule: the record would hide it.
    HoldsSecret,
    /// It would never be due, or cannot be read.
    BadSchedule,
    BadHours,
    BadRule,
    BadLimit,
    BadModel,
    /// The user's agent it was to run as is gone.
    NoSuchAgent,
    SpendingUnknown,
    /// There is no such recipe, or it has no name for a value.
    NoSuchRecipe,
    RecipeNotApproved,
    RecipeHasProblem,
    NoRepository,
    NoCommit,
    LockedByPolicy,
    /// There is no missed run to answer about.
    NothingMissed,
    /// The run waits for no quota.
    NothingWaits,
    /// It is off, or one of its runs is not over.
    NotNow,
}
