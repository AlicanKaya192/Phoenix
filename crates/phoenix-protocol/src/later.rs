//! Messages the user has written for a later time.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

pub const LONGEST_LATER_MESSAGE: usize = 20_000;
/// In all chats together.
pub const MOST_LATER_MESSAGES: usize = 100;
/// How far ahead one can be.
pub const LATEST_MESSAGE_MS: u64 = 366 * 24 * 60 * 60 * 1000;

/// The account of an agent has no usage left.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct QuotaWait {
    /// Milliseconds since the Unix epoch.
    pub since_ms: u64,
    /// When there is some again; `None` when the CLI did not say.
    pub resets_at_ms: Option<u64>,
}

/// Why a message whose time has come was not sent.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum LaterHeld {
    /// Phoenix was closed or the computer asleep. The user says what becomes
    /// of it.
    Missed,
    /// It goes out by itself once there is some again.
    Quota {
        quota: QuotaWait,
    },
    LockedByPolicy,
    /// The agent could not be reached, or a routing rule asks first. The user
    /// says what becomes of it.
    NotTaken,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct LaterMessage {
    pub id: String,
    pub session_id: String,
    pub text: String,
    /// Milliseconds since the Unix epoch.
    pub at_ms: u64,
    pub held: Option<LaterHeld>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum LaterRequest {
    /// Every reply tells of one chat only.
    Look {
        session_id: String,
    },
    Add {
        session_id: String,
        text: String,
        at_ms: u64,
    },
    Edit {
        id: String,
        text: String,
        at_ms: u64,
    },
    Cancel {
        id: String,
    },
    SendNow {
        id: String,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum LaterReply {
    /// The messages of the chat that are not sent yet, the next one first.
    Listing {
        messages: Vec<LaterMessage>,
        /// The usage its agent ran out of, as far as the CLI has said.
        quota: Option<QuotaWait>,
        /// The policy file lets messages go out by themselves.
        allowed: bool,
    },
    Refused {
        refusal: LaterRefusal,
    },
}

/// Why nothing has changed.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum LaterRefusal {
    /// It has been sent meanwhile, or withdrawn.
    NoSuchMessage,
    NoSuchChat,
    NoText,
    TooLong,
    TooMany,
    /// The record would hide it.
    HoldsSecret,
    /// The time is gone, or more than a year away.
    BadTime,
    LockedByPolicy,
}
