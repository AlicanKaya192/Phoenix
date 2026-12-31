//! Chats the user had in other programs and goes on with in Phoenix.

use crate::{AgentKind, EventKind};
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// The program a chat was held in before.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum ChatSource {
    ClaudeCode,
    Codex,
    Antigravity,
    ChatGpt,
    /// Claude's own app and site.
    ClaudeApp,
}

/// Something that was said or done in such a chat, and when.
#[derive(Debug, Clone, PartialEq)]
pub struct PastEvent {
    pub at_ms: u64,
    pub kind: EventKind,
}

/// A chat in the export of an account.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct ExportedChatEntry {
    pub source: ChatSource,
    /// Who goes on with it.
    pub agent: AgentKind,
    pub id: String,
    pub title: String,
    pub last_active_ms: u64,
    /// How often somebody said something.
    pub messages: u32,
    /// Whether it is in Phoenix already.
    pub taken_over: bool,
}

/// Why there is nothing to show of an export.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum ExportProblem {
    /// No chats are in the folder.
    NoChats,
    TooLarge,
    Unreadable,
}
