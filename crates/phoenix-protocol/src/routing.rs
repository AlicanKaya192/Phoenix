//! The rules by which the user lets Phoenix pick the model of a job, and what
//! is asked and said when one of them picks.

use crate::event::{AgentKind, AgentState};
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// How much a model costs in the user's own order, from the least on. Phoenix
/// knows no prices: this order is all "more expensive" ever means.
#[derive(
    Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Default, Hash, Serialize, Deserialize, TS,
)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum ModelTier {
    Light,
    #[default]
    Medium,
    Heavy,
}

/// What a rule looks at. All that is set must hold.
#[derive(Debug, Clone, PartialEq, Eq, Default, Serialize, Deserialize, TS)]
#[serde(default)]
#[ts(export)]
pub struct RoutingConditions {
    /// At least one of these stands in the message, as whole words.
    pub any_words: Vec<String>,
    /// Every one of these does.
    pub all_words: Vec<String>,
    /// The message's length in characters.
    pub min_chars: Option<u32>,
    pub max_chars: Option<u32>,
    /// Files added to the message or named in it.
    pub min_files: Option<u32>,
    pub max_files: Option<u32>,
    /// The user wants a plan first in the session.
    pub plan_first: bool,
}

/// The model a rule picks.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Default, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct RoutingTarget {
    pub tier: ModelTier,
    pub agent: AgentKind,
    /// `None` leaves the model to the agent.
    pub model: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct RoutingRule {
    /// Chosen by the window; stays the same when the rule is moved.
    pub id: String,
    /// The condition in the user's own words. Only `when` decides.
    pub name: String,
    pub when: RoutingConditions,
    pub to: RoutingTarget,
}

/// "Accounts and models · Model routing". Off in a new installation: a rule
/// may send work and code to another provider.
#[derive(Debug, Clone, PartialEq, Eq, Default, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct RoutingSettings {
    pub on: bool,
    /// The first that matches picks.
    pub rules: Vec<RoutingRule>,
    /// What a new session starts with when none does.
    pub fallback: RoutingTarget,
    /// Whether a word of a rule stands only for itself. Else it is also found
    /// as the languages of the window bend it: "test" in "tests".
    #[serde(default)]
    pub whole_words: bool,
    /// A session goes up to a dearer model without a question.
    #[serde(default)]
    pub goes_up_unasked: bool,
}

/// A rule as it was when it picked; it may be changed or removed since.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct RoutedRule {
    pub id: String,
    /// Its place in the list, from one.
    pub number: u32,
    pub name: String,
}

/// What a session runs on.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct RoutingStanding {
    pub agent: AgentKind,
    pub model: Option<String>,
    /// `None` when no rule has picked its model: it counts as below every tier,
    /// so nothing goes up from it unasked.
    pub tier: Option<ModelTier>,
}

/// How it came that a message runs on the model it runs on.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum RoutingOutcome {
    /// Nothing went up, so nothing was asked.
    Picked,
    /// The user said yes to the higher tier.
    Approved,
    /// The user said no; the session stays on what it ran on.
    Declined,
    /// The rule names another agent, and an open session keeps its own.
    OtherAgent,
}

/// What the window tells about a message whose model the user did not pick.
#[derive(Debug, Clone, PartialEq, Eq, Default, Serialize, Deserialize, TS)]
#[serde(default)]
#[ts(export)]
pub struct RoutingInput {
    /// How many files were added to it.
    pub attached: u32,
    /// The user's answer to the question this very message raised before.
    pub answer: Option<RoutingAnswer>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct RoutingAnswer {
    /// The question's.
    pub fingerprint: String,
    pub accept: bool,
}

/// A rule picks a higher tier than the message would run on without it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct RoutingQuestion {
    /// Stands for this message, this rule and both models; an answer that
    /// does not echo it is none.
    pub fingerprint: String,
    pub rule: RoutedRule,
    pub from: RoutingStanding,
    pub to: RoutingTarget,
}

/// Why the model a rule picked cannot be used.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum RoutingProblem {
    /// The policy file does not allow the provider.
    LockedByPolicy,
    AgentNotReady {
        state: AgentState,
    },
    /// The agent's CLI no longer lists the model.
    ModelGone,
    /// The local model is not switched on.
    LocalModelOff,
    /// The agent cannot be kept in the folder of a session without a project.
    NeedsProject,
}

/// Why a message was not taken. Nothing was sent and no model changed; the
/// text is still the user's.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "why", rename_all = "snake_case")]
#[ts(export)]
pub enum RoutingHeld {
    Asks {
        question: RoutingQuestion,
    },
    /// No other rule is tried in its place.
    Stopped {
        /// `None` for the last row, which holds when no rule matches.
        rule: Option<RoutedRule>,
        to: RoutingTarget,
        problem: RoutingProblem,
    },
}

/// What the rules make of a text. Nothing is started for it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct RoutingTrial {
    pub rule: Option<RoutedRule>,
    pub to: RoutingTarget,
    /// How many files were found in the text.
    pub files: u32,
    /// Whether a new session would ask before it starts with it.
    pub asks: bool,
}
