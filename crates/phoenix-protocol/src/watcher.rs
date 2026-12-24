//! The watcher: a second model that looks at what the agents do and may only
//! warn.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Which model looks. Only ones that can be asked without any tool.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum WatcherModel {
    /// One on this computer that the user switched on; nothing leaves it.
    Local { id: String },
    /// What it looks at goes to Anthropic.
    Claude,
}

/// Only the window asks these; no agent's token takes any of them.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "do", rename_all = "snake_case")]
#[ts(export)]
pub enum WatcherRequest {
    Look,
    /// Another model than before switches the watcher off, so that the user
    /// agrees to where the calls go.
    Choose {
        model: WatcherModel,
    },
    Switch {
        on: bool,
    },
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct WatcherState {
    pub on: bool,
    pub model: Option<WatcherModel>,
    /// The models on this computer that may be chosen, by id.
    pub local_models: Vec<String>,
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
    /// Claude was asked as often as it may be in one day.
    DayLimit,
    /// The chosen model is not switched on any more.
    ModelGone,
}
