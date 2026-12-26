//! The bridge to a chat app: the user writes to their own bot from their
//! phone, and an agent on this computer answers. What the window asks about
//! it.

use crate::event::AgentKind;
use crate::mcp::SecretText;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// How many people may write, the user included.
pub const MOST_BRIDGE_PEOPLE: usize = 10;
/// In characters.
pub const LONGEST_BRIDGE_NAME: usize = 40;

/// Only the user says who may write to their agents; no agent's token takes
/// any of these.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "do", rename_all = "snake_case")]
#[ts(export)]
pub enum BridgeRequest {
    Look,
    /// Asks the chat app whose bot it is, then keeps the token in the
    /// system's place for keys. It is never told again.
    SaveToken {
        #[ts(type = "string")]
        token: SecretText,
    },
    Switch {
        on: bool,
        /// What the bot speaks, as the window names its language.
        language: String,
    },
    /// Which agent a chat that is started from there talks with, and in which
    /// project's folder. Without one it has a folder of its own, where only
    /// some agents can be kept.
    SetStart {
        agent: AgentKind,
        folder: Option<String>,
    },
    /// Whether what the user has allowed for longer than one call holds also
    /// for what they write from there. Never for anybody else.
    KeepPermissions {
        on: bool,
    },
    /// A code that lets one person in, once and soon. The user sees all of
    /// their chats from there; anybody else only the ones they began.
    LetIn {
        name: String,
        is_user: bool,
    },
    /// Takes the code back.
    CancelLetIn,
    SendOut {
        id: String,
    },
    /// Forgets the bot and everybody who may write to it.
    Remove,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum BridgeReply {
    State {
        state: BridgeState,
    },
    /// Nothing has changed.
    Refused {
        refusal: BridgeRefusal,
    },
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct BridgeState {
    pub on: bool,
    /// The bot's own name in the chat app; `None` without a token.
    pub bot: Option<String>,
    pub agent: AgentKind,
    pub folder: Option<String>,
    pub keeps_permissions: bool,
    pub people: Vec<BridgePerson>,
    pub invitation: Option<BridgeInvitation>,
    /// Why nothing comes in, though it is on.
    pub trouble: Option<BridgeTrouble>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct BridgePerson {
    pub id: String,
    /// What the user calls them.
    pub name: String,
    pub is_user: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct BridgeInvitation {
    /// What the person writes to the bot.
    pub code: String,
    pub name: String,
    pub is_user: bool,
    pub until_ms: u64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum BridgeTrouble {
    /// The chat app does not know the token any more.
    TokenRefused,
    /// The system's place for keys did not give it back.
    TokenLost,
    /// Another program listens to the same bot.
    HeardElsewhere,
    Unreachable,
}

/// Why nothing has changed.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum BridgeRefusal {
    LockedByPolicy,
    VaultFailed,
    /// It does not look like a token of a bot.
    NotAToken,
    /// The chat app does not know it.
    TokenRefused,
    Unreachable,
    NoToken,
    NameNeeded,
    TooManyPeople,
    /// This agent can be kept in no folder of its own, so it needs a project.
    FolderNeeded,
    /// There is no such folder.
    NoSuchFolder,
}
