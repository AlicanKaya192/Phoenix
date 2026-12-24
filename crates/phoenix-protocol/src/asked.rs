//! A model, and whose it is.

use crate::event::AgentKind;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Which model Phoenix asks when it has a question of its own, without any
/// tool, or starts one of the user's agents with.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct AskedModel {
    pub agent: AgentKind,
    /// One of the ids `ListModels` gave for the agent, or the id of a model
    /// on this computer.
    pub model: String,
}
