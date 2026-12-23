//! How sessions came from one another, and which ones are worth going back to.

use crate::event::AgentKind;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Everything that hangs together with one session, both ways.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct SessionTree {
    /// The session the branches go back to first, then each branch right
    /// after what it branched off.
    pub branches: Vec<Branch>,
    /// Who started whom, each session right after the one that started it.
    pub lineage: Vec<LineageEntry>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct Branch {
    pub session_id: String,
    pub title: String,
    /// How many branchings lie between it and the first session.
    pub depth: u32,
    /// When the message it branched off at was written; `None` for the first
    /// session.
    pub from_at_ms: Option<u64>,
    /// What the user and the agent wrote in this session itself.
    pub messages: u32,
    /// The user took it off the list.
    pub removed: bool,
    pub summary: Option<BranchSummary>,
    /// Roughly what a summary would take; `None` where none can be made.
    pub summary_tokens: Option<u32>,
}

/// What a branch came to, written by a model once the user asked for it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct BranchSummary {
    pub text: String,
    /// The model that wrote it, as its CLI names it.
    pub model: String,
    /// All it took and gave, the CLI's own instructions included.
    pub tokens: u64,
    pub at_ms: u64,
    /// The branch went on after it was written.
    pub outdated: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct LineageEntry {
    pub session_id: String,
    pub agent: AgentKind,
    /// The user's agent it runs as, by the name it had then.
    pub name: Option<String>,
    pub depth: u32,
    pub at_ms: u64,
    pub started_by: Starter,
}

/// What a session's record says it began with.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum Starter {
    User,
    /// Another session's work was handed to it.
    Handoff {
        from_agent: AgentKind,
    },
    /// Another provider's chat was moved to it.
    Move {
        from_agent: AgentKind,
    },
    /// The user branched it off.
    Fork {
        from_agent: AgentKind,
    },
}

/// A session the user may want to go on with.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct SuggestedSession {
    pub session_id: String,
    pub reason: SuggestionReason,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum SuggestionReason {
    /// A message the user wrote never reached the agent.
    MessageWaiting,
    /// The agent was stopped or gone before it had finished.
    Unfinished,
    /// The last turn ended with an error.
    Failed,
}
