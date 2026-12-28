//! What sets work off beside the clock: a signed request from a program of
//! this computer, the user's own commands after what an agent did, and
//! instructions that hold for a while. All of it is off in a new
//! installation.

use crate::mcp::SecretText;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

pub const LONGEST_HOOK_COMMAND: usize = 2_000;
pub const MOST_HOOKS: usize = 50;
pub const LONGEST_STANDING_ORDER: usize = 2_000;
pub const MOST_STANDING_ORDERS: usize = 50;
pub const MOST_GITHUB_WATCHES: usize = 20;
/// A month; what is to hold for longer is a rule.
pub const MOST_STANDING_HOURS: u32 = 30 * 24;
/// How long a standing order holds unless the user says otherwise.
pub const USUAL_STANDING_HOURS: u32 = 24;
/// Stands in a hook's command for the file that was written.
pub const HOOK_FILE: &str = "{file}";

/// After what the user's command runs.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum HookEvent {
    /// An agent's tool has written a file.
    FileWritten,
    TurnFinished,
    SessionEnded,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct HookDraft {
    pub event: HookEvent,
    /// `{file}` in it stands for the file that was written.
    pub command: String,
    /// The project whose chats set it off, and where it runs.
    pub folder: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum HookOutcome {
    Passed,
    Failed {
        /// `None` when it was ended from outside.
        code: Option<i32>,
    },
    TimedOut,
    NotStarted,
    /// The permissions of the chat that set it off do not let it run.
    Refused,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct HookRun {
    /// Milliseconds since the Unix epoch.
    pub at_ms: u64,
    pub outcome: HookOutcome,
    /// The end of what it said, secrets hidden.
    pub output: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct Hook {
    pub id: String,
    pub draft: HookDraft,
    /// Of the draft as it is shown; an approval names it, so that nothing
    /// else can be approved with it.
    pub fingerprint: String,
    /// The user has approved exactly this. It does not run otherwise.
    pub approved: bool,
    pub last: Option<HookRun>,
}

/// The door for signed requests.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct WebhookState {
    pub on: bool,
    /// Where it listens; `None` while it is off, and where every port it may
    /// take is another program's.
    pub address: Option<String>,
    /// The routine a request starts.
    pub routine_id: Option<String>,
    pub has_key: bool,
}

/// What is opened on GitHub.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum GitHubEvent {
    PullRequest,
    Issue,
}

/// Why the last look at a repository told nothing.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum GitHubProblem {
    /// There is none of that name, or the user's `gh` may not see it.
    NoAccess,
    /// GitHub answers no more for a while.
    TooMany,
    NoAnswer,
}

/// A routine that starts when something is opened in a repository.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct GitHubWatch {
    pub id: String,
    pub routine_id: String,
    pub event: GitHubEvent,
    /// Its owner and name: `owner/name`.
    pub repository: String,
    /// When it was looked at last.
    pub looked_ms: Option<u64>,
    pub problem: Option<GitHubProblem>,
}

/// An instruction that every turn in a project is told of until it runs out.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct StandingOrder {
    pub id: String,
    pub text: String,
    /// The project it holds in.
    pub folder: String,
    pub until_ms: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct TriggerListing {
    pub webhook: WebhookState,
    pub github_on: bool,
    pub github: Vec<GitHubWatch>,
    pub hooks_on: bool,
    pub hooks: Vec<Hook>,
    pub standing_on: bool,
    /// How long a new one holds.
    pub standing_hours: u32,
    /// The one that runs out first comes first.
    pub standing: Vec<StandingOrder>,
    /// The policy file lets things be set off.
    pub allowed: bool,
}

/// Only the window may ask: no agent sets anything off.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum TriggerRequest {
    Look,
    /// Makes a key too when there is none.
    SwitchWebhook {
        on: bool,
    },
    PickRoutine {
        routine_id: String,
    },
    /// The key there was before signs nothing from then on.
    MakeKey,
    /// The key itself, for the clipboard.
    CopyKey,
    SwitchGithub {
        on: bool,
    },
    AddGithub {
        routine_id: String,
        event: GitHubEvent,
        repository: String,
    },
    RemoveGithub {
        id: String,
    },
    SwitchHooks {
        on: bool,
    },
    /// The user has seen it whole and approves it with this.
    AddHook {
        draft: HookDraft,
    },
    /// It waits for the user's approval from then on.
    EditHook {
        id: String,
        draft: HookDraft,
    },
    ApproveHook {
        id: String,
        fingerprint: String,
    },
    RemoveHook {
        id: String,
    },
    SwitchStanding {
        on: bool,
    },
    SetStandingHours {
        hours: u32,
    },
    AddStanding {
        text: String,
        folder: String,
    },
    CancelStanding {
        id: String,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum TriggerReply {
    Listing {
        listing: TriggerListing,
    },
    Key {
        #[ts(type = "string")]
        value: SecretText,
    },
    Refused {
        refusal: TriggerRefusal,
    },
}

/// Why nothing has changed.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum TriggerRefusal {
    LockedByPolicy,
    /// A request has nothing to start.
    NoRoutine,
    KeyMissing,
    /// The system's place for keys did not take the key or give it back.
    VaultFailed,
    /// It names no repository.
    NoRepository,
    NoSuchWatch,
    NoSuchHook,
    NoCommand,
    /// It is no longer what the user was shown.
    HasChanged,
    NoFolder,
    NoSuchOrder,
    NoText,
    BadHours,
    TooLong,
    TooMany,
    /// The record would hide it.
    HoldsSecret,
}
