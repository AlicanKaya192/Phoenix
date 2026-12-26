//! The local API: what the window asks about it, and what scripts of this
//! computer are told through it.

use crate::event::AgentKind;
use crate::mcp::SecretText;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// What a key of the local API opens. Each key opens its own part only.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum ApiKey {
    /// The sessions, what was said in them and how they stand.
    Read,
    /// That something happened, without a word of what was said.
    Notify,
}

impl ApiKey {
    pub const ALL: [Self; 2] = [Self::Read, Self::Notify];

    /// How a key's text begins, so that one can be told at sight, and hidden
    /// wherever it turns up.
    pub fn prefix(self) -> &'static str {
        match self {
            Self::Read => "phx_read_",
            Self::Notify => "phx_notify_",
        }
    }
}

/// What the window asks about the local API. Only the user opens it; no
/// agent's token takes any of these.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "do", rename_all = "snake_case")]
#[ts(export)]
pub enum LocalApiRequest {
    Look,
    Switch {
        on: bool,
    },
    /// Makes the key; the one there was before opens nothing from then on.
    MakeKey {
        key: ApiKey,
    },
    RemoveKey {
        key: ApiKey,
    },
    /// The key itself, for the clipboard.
    CopyKey {
        key: ApiKey,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum LocalApiReply {
    State {
        state: LocalApiState,
    },
    Key {
        #[ts(type = "string")]
        value: SecretText,
    },
    /// Nothing has changed.
    Refused {
        refusal: LocalApiRefusal,
    },
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct LocalApiState {
    pub on: bool,
    /// Where it listens; `None` while it is off, and where every port it may
    /// take is another program's.
    pub address: Option<String>,
    /// The keys there are.
    pub keys: Vec<ApiKey>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum LocalApiRefusal {
    LockedByPolicy,
    /// The system's place for keys did not take the key or give it back.
    VaultFailed,
    /// There is no such key any more.
    KeyMissing,
}

/// How a session stands, for a script that watches it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ApiSessionState {
    Working,
    /// A card of it waits for the user.
    WaitingForYou,
    /// Its agent runs and has nothing to do.
    Idle,
    /// No agent runs for it now.
    Closed,
}

/// One session of the list.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ApiSession {
    pub id: String,
    pub title: String,
    pub agent: Option<AgentKind>,
    pub folder: String,
    pub state: ApiSessionState,
    pub started_at_ms: u64,
    pub last_event_at_ms: u64,
}

/// Something that was said in a session, secrets already hidden.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ApiMessage {
    /// Ask for what comes after it with `?after=`.
    pub seq: u64,
    pub at_ms: u64,
    pub from: ApiSpeaker,
    pub text: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ApiSpeaker {
    User,
    Agent,
}

/// What a listener hears of. No text of a session is in it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum ApiEventKind {
    SessionStarted,
    TurnStarted,
    WaitingForYou,
    TurnFinished,
    TurnFailed,
    SessionEnded,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ApiEvent {
    #[serde(rename = "type")]
    pub kind: ApiEventKind,
    pub session: String,
    pub at_ms: u64,
}
