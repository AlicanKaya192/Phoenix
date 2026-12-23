//! The plan an agent has to show before it may change anything: its lines on
//! the card, and the tools every agent gets for it.

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use ts_rs::TS;

/// A plan past these is refused, and the agent is told so: nobody reads
/// more before saying yes.
pub const MOST_PLAN_STEPS: usize = 40;
pub const LONGEST_PLAN_TEXT: usize = 400;
pub const MOST_PLAN_PATHS: usize = 20;
pub const LONGEST_PLAN_PATH: usize = 260;

/// One line of a plan, as its card shows it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct PlanLine {
    pub text: String,
    /// The files the step may write, and with a slash at the end a folder
    /// with all that is in it. A step without any writes no file.
    pub paths: Vec<String>,
    pub mark: PlanMark,
}

/// How a line stands to the plan the user approved before.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum PlanMark {
    /// Nothing was approved before.
    New,
    Added,
    Kept,
    /// The step is in the earlier plan too, and was done under it.
    Finished,
    /// In the earlier plan only; no step of this one.
    Removed,
}

/// What an agent can do about its plan. Every session's agent has the tools
/// from its start, as a CLI asks for them once and the user may want a plan
/// later; without that wish they only say so.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum PlanTool {
    Propose,
    FinishStep,
}

impl PlanTool {
    pub const ALL: [Self; 2] = [Self::Propose, Self::FinishStep];

    pub fn name(self) -> &'static str {
        match self {
            Self::Propose => "propose_plan",
            Self::FinishStep => "finish_plan_step",
        }
    }

    pub fn description(self) -> &'static str {
        match self {
            Self::Propose => {
                "Shows your plan to the user and waits for their yes or no. Use it when the user \
                 wants a plan first: until they approve one, Phoenix refuses every call that \
                 changes something, which may be why a call of yours was declined without a \
                 question. A plan written in the chat does not count. Give the whole plan \
                 each time, with the steps that are done. Every new plan takes the approval of the \
                 earlier one away at once."
            }
            Self::FinishStep => {
                "Tells that a step of the approved plan is done. The files only that step names \
                 can then no longer be written."
            }
        }
    }

    /// Only the plainest words of JSON Schema: a CLI that does not know one
    /// may refuse the tool. The limits stand in the descriptions, and the
    /// core holds to them.
    pub fn input_schema(self) -> Value {
        match self {
            Self::Propose => {
                let text = format!(
                    "What the step does, in the user's language, in one line of \
                     {LONGEST_PLAN_TEXT} characters at most."
                );
                let paths = format!(
                    "Every file the step writes, from the project's folder, {MOST_PLAN_PATHS} at \
                     most. End a folder with a slash to mean all that is in it. A file no \
                     unfinished step names cannot be written."
                );
                json!({
                    "type": "object",
                    "properties": {
                        "steps": {
                            "type": "array",
                            "description": format!("The whole plan, {MOST_PLAN_STEPS} steps at most."),
                            "items": {
                                "type": "object",
                                "properties": {
                                    "text": { "type": "string", "description": text },
                                    "paths": {
                                        "type": "array",
                                        "items": { "type": "string" },
                                        "description": paths,
                                    },
                                },
                                "required": ["text"],
                            },
                        },
                        "note": {
                            "type": "string",
                            "description": "Why the plan changed, in one sentence. Leave it out of a first plan.",
                        },
                    },
                    "required": ["steps"],
                })
            }
            Self::FinishStep => json!({
                "type": "object",
                "properties": {
                    "step": {
                        "type": "integer",
                        "description": "The step's number in the approved plan, counted from 1.",
                    },
                },
                "required": ["step"],
            }),
        }
    }
}
