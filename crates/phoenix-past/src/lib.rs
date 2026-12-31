//! Chats the user had in other programs, read where those keep them. Nothing
//! there is changed. What the files look like is those programs' own business
//! and differs between versions, so everything is read leniently: what is not
//! understood is left out.

mod antigravity;
mod codex;
mod exports;
mod when;

pub use antigravity::AntigravityHistory;
pub use codex::CodexHistory;
pub use exports::{ExportedChat, chats_in_export};
pub use when::millis_of;

use phoenix_protocol::{AgentHistoryEntry, AgentKind, EventKind, PastEvent};
use std::time::{SystemTime, UNIX_EPOCH};

/// A title longer than this is somebody's whole message.
const LONGEST_TITLE: usize = 200;

#[derive(Debug, thiserror::Error)]
pub enum PastError {
    #[error("no chat with this id")]
    NotFound,
    #[error("there is no export of chats in the folder")]
    NoExport,
    #[error("the export is too large to be read")]
    TooLarge,
    #[error(transparent)]
    Io(#[from] std::io::Error),
    #[error(transparent)]
    Database(#[from] rusqlite::Error),
}

fn entry(agent: AgentKind, id: &str, title: &str, cwd: String, at_ms: u64) -> AgentHistoryEntry {
    AgentHistoryEntry {
        agent,
        agent_session_id: id.to_owned(),
        title: first_line(title),
        cwd,
        last_active_ms: at_ms,
        in_list: false,
        taken_over: false,
    }
}

fn first_line(text: &str) -> String {
    let line = text.trim().lines().next().unwrap_or_default();
    line.chars().take(LONGEST_TITLE).collect()
}

fn said(at_ms: u64, by_user: bool, text: String) -> PastEvent {
    let kind = if by_user {
        EventKind::UserMessage { text }
    } else {
        EventKind::AssistantText { text }
    };
    PastEvent { at_ms, kind }
}

fn since_epoch(time: SystemTime) -> u64 {
    time.duration_since(UNIX_EPOCH).map_or(0, |elapsed| {
        u64::try_from(elapsed.as_millis()).unwrap_or(u64::MAX)
    })
}
