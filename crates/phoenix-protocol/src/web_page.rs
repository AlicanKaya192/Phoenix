//! Phoenix in a tab of the user's own browser, on this computer: what the
//! window asks about it. A tab reads and writes messages; what answers a card
//! or changes a setting stays in the window until the user opens that too.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// What the window asks about the tab. No tab and no agent's token takes any
/// of these.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "do", rename_all = "snake_case")]
#[ts(export)]
pub enum WebPageRequest {
    Look,
    Switch {
        on: bool,
    },
    /// Whether a tab may do what the window may: answer cards and change
    /// settings.
    LetDecide {
        on: bool,
    },
    /// An address that opens one tab, once and soon.
    Invite,
    /// Lets every tab go; each needs a new address.
    SendAway,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum WebPageReply {
    State {
        state: WebPageState,
    },
    Invitation {
        url: String,
    },
    /// Nothing has changed.
    Refused {
        refusal: WebPageRefusal,
    },
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct WebPageState {
    pub on: bool,
    pub decides: bool,
    /// Where it listens; `None` while it is off, and where every port it may
    /// take is another program's.
    pub address: Option<String>,
    /// The tabs that were let in since Phoenix was opened.
    pub tabs: u32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum WebPageRefusal {
    LockedByPolicy,
    /// It is off, or has no port.
    NotOpen,
    /// The page's files are not there.
    NoFiles,
}
