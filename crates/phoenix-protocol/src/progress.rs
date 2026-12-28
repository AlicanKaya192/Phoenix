//! The agent's own list of what it is doing.

use crate::event::EventKind;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

impl EventKind {
    /// What is still being written: shown to those who look on, never stored.
    pub fn is_being_written(&self) -> bool {
        matches!(self, Self::AssistantTyping { .. } | Self::ToolTyping { .. })
    }

    /// The whole list as it is now; `None` when there is nothing on it.
    pub fn progress(steps: Vec<ProgressStep>) -> Option<Self> {
        let count = |number: usize| u32::try_from(number).unwrap_or(u32::MAX);
        let is_done = |step: &&ProgressStep| step.state == StepState::Done;
        let done = steps.iter().filter(is_done).count();
        (!steps.is_empty()).then(|| Self::ProgressUpdated {
            done: count(done),
            total: count(steps.len()),
            steps,
        })
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct ProgressStep {
    pub text: String,
    pub state: StepState,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum StepState {
    Pending,
    Running,
    Done,
}
