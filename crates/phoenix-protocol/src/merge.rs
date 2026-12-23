//! The merge queue of a project: branches that are tried together in a place
//! of Phoenix's own before the user lets them into the target branch.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// How long the user's command may run, in minutes, until they say.
const DEFAULT_LIMIT_MINUTES: u32 = 10;
pub const LONGEST_MERGE_LIMIT_MINUTES: u32 = 240;
/// More branches than anyone tries at once.
pub const MOST_MERGE_BRANCHES: usize = 20;
/// In characters.
pub const LONGEST_MERGE_COMMAND: usize = 1_000;

/// What the user decides about a project's queue. Only the window sends it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct MergeSetup {
    /// The branch the others are to go into.
    pub target: String,
    /// What says whether the branches work together; the user's own words.
    pub command: String,
    pub limit_minutes: u32,
}

impl MergeSetup {
    pub fn new(target: impl Into<String>, command: impl Into<String>) -> Self {
        Self {
            target: target.into(),
            command: command.into(),
            limit_minutes: DEFAULT_LIMIT_MINUTES,
        }
    }
}

/// What the window asks about the queue of the project around `folder`.
/// Every answer is the queue as it is then.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum MergeRequest {
    Look {
        folder: String,
    },
    /// Switches the queue on, or changes what it does.
    SetUp {
        folder: String,
        setup: MergeSetup,
    },
    SwitchOff {
        folder: String,
    },
    /// Puts a branch at the end of the queue.
    Put {
        folder: String,
        branch: String,
    },
    TakeOut {
        folder: String,
        branch: String,
    },
    /// Tries the queue now. The command is the one the user has before them;
    /// any other is not run.
    Start {
        folder: String,
        command: String,
    },
    /// Ends the running command with all it started.
    Stop {
        folder: String,
    },
    /// The user's yes to the merge they saw, by its fingerprint.
    Approve {
        folder: String,
        fingerprint: String,
    },
}

impl MergeRequest {
    pub fn folder(&self) -> &str {
        match self {
            Self::Look { folder }
            | Self::SetUp { folder, .. }
            | Self::SwitchOff { folder }
            | Self::Put { folder, .. }
            | Self::TakeOut { folder, .. }
            | Self::Start { folder, .. }
            | Self::Stop { folder }
            | Self::Approve { folder, .. } => folder,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum MergeReply {
    Queue {
        /// `None` when the folder is in no repository with a commit.
        queue: Option<Box<MergeQueue>>,
    },
    /// Nothing was done.
    Refused { refusal: MergeRefusal },
}

/// Why nothing was done.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "reason", rename_all = "snake_case")]
#[ts(export)]
pub enum MergeRefusal {
    LockedByPolicy,
    NotARepository,
    /// The queue is switched off.
    Off,
    /// No command, too long a one, or one with characters that do not show.
    InvalidCommand,
    InvalidLimit,
    UnknownBranch,
    /// No branch is in the queue.
    Empty,
    /// The queue holds as many branches as it can.
    Full,
    /// The queue is being tried now.
    Running,
    /// Not the command or the merge the user saw.
    NotWhatWasSeen,
    /// The target or one of the branches has other commits than were tried.
    Moved,
    /// These files in the user's folder would be lost.
    Unsaved {
        files: Vec<String>,
        /// How many there are; `files` names the first.
        count: u32,
    },
    /// A merge or rebase of the user's is not finished.
    Unfinished,
    /// The target is open in another folder than the project's.
    OpenElsewhere {
        path: String,
    },
    /// An agent works in the project's folder.
    AgentWorking,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct MergeQueue {
    /// The project's own folder.
    pub root: String,
    pub on: bool,
    /// Whether the policy file lets it be switched on.
    pub allowed: bool,
    /// What the user last set; kept while the queue is off.
    pub setup: Option<MergeSetup>,
    /// The branch open in the project's folder; `None` on a loose commit.
    pub open_branch: Option<String>,
    /// Those in the queue in their order, then the others that have commits
    /// the target has not, the newest first.
    pub branches: Vec<MergeBranch>,
    /// How many more there are.
    pub more: u32,
    pub run: Option<MergeRun>,
    /// Folders branches were tried in that were not removed: something in
    /// them is saved nowhere else.
    pub left_folders: Vec<String>,
    pub last: Option<MergeRecord>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct MergeBranch {
    pub name: String,
    /// When its last commit was made; `None` for one that is gone.
    pub at_ms: Option<u64>,
    pub queued: bool,
    /// What the last run found, as long as the branch has not moved since.
    pub state: MergeBranchState,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "state", rename_all = "snake_case")]
#[ts(export)]
pub enum MergeBranchState {
    /// Nothing is known of it yet.
    Ready,
    Waiting,
    Trying,
    Passed,
    /// The command fails with it alone and passes without it.
    Culprit,
    /// It cannot be merged by itself, so the command was not run with it.
    Conflicted {
        /// None when it shares no commit with the target.
        files: Vec<String>,
        /// It conflicts with the target; otherwise with the branches before
        /// it in the queue.
        with_target: bool,
    },
    /// It passes, but not together with others that pass.
    NotTogether,
    /// The target has all of its commits.
    Nothing,
    Missing,
}

/// One search through the queue.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct MergeRun {
    /// Counts the project's runs from one.
    pub number: u32,
    pub target: String,
    /// Where the target was when the run began.
    pub target_commit: String,
    pub command: String,
    pub started_at_ms: u64,
    /// `None` while it runs.
    pub end: Option<MergeEnd>,
    pub branches: Vec<MergeTried>,
    pub trials: Vec<MergeTrial>,
    pub approval: Option<MergeApproval>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct MergeTried {
    pub name: String,
    pub commit: String,
    pub state: MergeBranchState,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum MergeEnd {
    /// The branches of the approval passed together.
    Passed,
    /// No branch is left that could be merged.
    NothingLeft,
    /// The command fails on the target without any branch, so it says
    /// nothing about them.
    TargetFails,
    Stopped,
    /// Phoenix was closed meanwhile.
    Interrupted,
    /// Git or the command could not be run.
    Broken,
    /// The user said yes, and the target has them.
    Merged,
}

/// One run of the command.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct MergeTrial {
    pub kind: MergeTrialKind,
    /// Its place in the search: empty for the first, `a` and `b` for its
    /// halves, `b-1` and `b-2` for those of `b`.
    pub label: String,
    pub depth: u32,
    pub branches: Vec<String>,
    pub outcome: MergeOutcome,
    pub finding: Option<MergeFinding>,
    pub took_ms: Option<u64>,
    /// The end of what the command wrote when it failed, without colours and
    /// with secrets hidden.
    pub output: String,
    /// There was more before it.
    pub output_cut: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum MergeTrialKind {
    Batch,
    /// The target alone.
    Target,
    /// Every branch that passed, together.
    Final,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "outcome", rename_all = "snake_case")]
#[ts(export)]
pub enum MergeOutcome {
    Running,
    Passed,
    Failed {
        /// `None` when the system ended it.
        code: Option<i32>,
    },
    TimedOut,
    Stopped,
    Interrupted,
    NotStarted,
}

/// What a failed trial led to.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum MergeFinding {
    Split,
    Culprit,
    NotTogether,
}

/// What the user is asked to say yes to.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct MergeApproval {
    /// Stands for all of this; the user's yes must echo it.
    pub fingerprint: String,
    pub target: String,
    /// The commit the target must still be on.
    pub from: String,
    /// The commit that was tried and that the target gets.
    pub to: String,
    pub branches: Vec<MergePart>,
    /// The target and every branch are where they were when tried.
    pub current: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct MergePart {
    pub name: String,
    pub commit: String,
}

/// A merge the user said yes to.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct MergeRecord {
    pub target: String,
    /// Where the target was before.
    pub from: String,
    pub to: String,
    pub branches: Vec<MergePart>,
    pub at_ms: u64,
}
