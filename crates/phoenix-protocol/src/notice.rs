//! The finish notice: what the window asks about it, and what goes out.

use crate::mcp::SecretText;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Only the user says where a notice goes; no agent's token takes any of
/// these.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "do", rename_all = "snake_case")]
#[ts(export)]
pub enum FinishNoticeRequest {
    Look,
    /// Takes the place of the address before. Such an address often holds a
    /// key itself, so none is ever told again.
    Save {
        #[ts(type = "string")]
        address: SecretText,
    },
    Switch {
        on: bool,
    },
    /// Forgets the address.
    Remove,
    /// Sends one now, as after a turn.
    Try,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum FinishNoticeReply {
    State {
        state: FinishNoticeState,
    },
    /// Nothing has changed.
    Refused {
        refusal: NoticeRefusal,
    },
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct FinishNoticeState {
    pub on: bool,
    /// Whose address it is; the rest of the address stays in the system's
    /// place for keys.
    pub host: Option<String>,
    /// What became of the last one since Phoenix started.
    pub last: Option<NoticeSent>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct NoticeSent {
    pub at_ms: u64,
    pub outcome: NoticeOutcome,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum NoticeOutcome {
    Delivered,
    /// The other end sent it on to another address, which was not followed.
    Redirected,
    Refused {
        status: u16,
    },
    /// The name leads nowhere.
    NotFound,
    /// The name leads into this computer or its network; nothing was sent.
    InnerNetwork,
    /// No answer came.
    Unreachable,
    /// The system's place for keys did not give the address back.
    AddressLost,
}

/// Why nothing has changed.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum NoticeRefusal {
    LockedByPolicy,
    VaultFailed,
    NoAddress,
    NotHttps,
    /// It is no web address, or one that two programs could read in two ways.
    NotUnderstood,
    InnerNetwork,
}

/// All of what goes out. Nothing that was said is in it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct FinishNotice {
    pub state: FinishState,
    pub session: String,
    /// How long the turn took; `None` when Phoenix did not see it begin.
    pub seconds: Option<u64>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum FinishState {
    Finished,
    Failed,
    /// A run nobody watches waits for the user.
    NeedsUser,
    /// Such a run was stopped, having spent what it might.
    OverLimit,
    /// The turn failed, as the account has no usage left.
    NoQuota,
    /// The user tries the address out.
    Test,
}
