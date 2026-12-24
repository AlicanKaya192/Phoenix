//! The watcher: a second model that looks at what the agents do and may only
//! warn.

use crate::asked::AskedModel;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Only the window asks these; no agent's token takes any of them.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "do", rename_all = "snake_case")]
#[ts(export)]
pub enum WatcherRequest {
    Look,
    /// Switches the watcher off when the calls would go to somebody else than
    /// before, so that the user agrees to it.
    Choose {
        model: AskedModel,
    },
    Switch {
        on: bool,
    },
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct WatcherState {
    pub on: bool,
    pub model: Option<AskedModel>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum WatcherRefusal {
    NoModel,
    /// The model is not switched on, or its provider is kept out.
    ModelNotAllowed,
    LockedByPolicy,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum WatcherReply {
    State { state: WatcherState },
    Refused { refusal: WatcherRefusal },
}

/// Why the watcher did not look although it is on.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum WatcherMiss {
    /// The model gave no answer that could be read.
    NoAnswer,
    /// The model was asked as often as it may be in one day.
    DayLimit,
    /// The chosen model is not switched on any more.
    ModelGone,
}
