//! Phoenix's own skills: folders with a `SKILL.md` that every agent Phoenix
//! starts is told of, before the ones its own program finds.

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use ts_rs::TS;

pub const USE_SKILL_TOOL: &str = "use_skill";

/// What the tool is for, as the agent reads it.
pub fn use_skill_description() -> &'static str {
    "Gives you a skill: a text that says how a kind of work is done here. Phoenix looks among the \
     skills the user added to it first and then in the folders your own program reads skills \
     from, so a skill in both comes from Phoenix. Get it before you begin work it fits, and \
     follow it."
}

pub fn use_skill_schema() -> Value {
    json!({
        "type": "object",
        "properties": {
            "name": { "type": "string", "description": "The skill's name." },
            "file": {
                "type": "string",
                "description": "Another file of the skill that its text names, such as \
                    references/style.md. Leave it out for the skill itself.",
            },
        },
        "required": ["name"],
    })
}

pub const SUGGEST_SKILL_TOOL: &str = "suggest_skill";

/// What the tool is for, as the agent reads it.
pub fn suggest_skill_description() -> &'static str {
    "Suggests to the user a skill made of work that is done: a way of working you found in this \
     chat that will be of use again and that no skill has yet. Call it once at most, when the work \
     is finished, and only for a method with steps, not for a fact, a summary or a single command. \
     The user sees all of it and adds it or not; nothing is kept without their yes. Put no \
     secret, name or address of theirs in it."
}

pub fn suggest_skill_schema() -> Value {
    json!({
        "type": "object",
        "properties": {
            "name": {
                "type": "string",
                "description": "Small letters, digits and hyphens, such as release-check.",
            },
            "description": {
                "type": "string",
                "description": "One sentence on when to use it.",
            },
            "text": {
                "type": "string",
                "description": "How the work is done, step by step, in Markdown.",
            },
        },
        "required": ["name", "description", "text"],
    })
}

/// What became of a skill an agent suggested.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum SkillSuggestionOutcome {
    Added,
    Dismissed,
}

/// A skill that comes with Phoenix. No agent hears of it until it is added.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct ReadySkill {
    pub name: String,
    /// Whether Phoenix has a skill of this name now.
    pub added: bool,
}

/// What the user does with Phoenix's own skills.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "what", rename_all = "snake_case")]
#[ts(export)]
pub enum SkillChange {
    /// One the user writes.
    Write {
        name: String,
        description: String,
        text: String,
    },
    /// One of those that come with Phoenix.
    AddReady { name: String },
    /// A copy of one an agent's program reads, by the id of the last look.
    Copy { id: String },
    /// One the last search on GitHub showed.
    AddFound { id: String },
    /// Takes it from the agents; its folder is kept elsewhere.
    Remove { name: String },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "outcome", rename_all = "snake_case")]
#[ts(export)]
pub enum SkillChanged {
    Done {
        name: String,
        /// Where the folder of a removed one is now.
        kept_at: Option<String>,
    },
    Refused {
        problem: SkillProblem,
    },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum SkillProblem {
    /// A name is small letters, digits and hyphens.
    BadName,
    /// It says nothing about when to use it, or nothing at all.
    Empty,
    /// Phoenix has one of this name.
    Taken,
    Gone,
    TooLarge,
    /// A link is among its files; Phoenix does not follow it.
    Link,
    /// A part of its text cannot be seen, though an agent would read it. An
    /// older Phoenix added none of these, and its records still say so.
    HiddenText,
    /// Not all of it came over the network.
    Unreachable,
    Unwritable,
}

/// A skill in a public repository on GitHub. What it says is someone else's
/// and nobody has looked at it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct FoundSkill {
    /// Stands for it until the next search.
    pub id: String,
    pub name: String,
    pub description: String,
    /// `owner/name`.
    pub repository: String,
    pub stars: u32,
    /// The license GitHub names, such as MIT.
    pub license: Option<String>,
    /// Its folder on github.com, at the version that would be added.
    pub page: String,
    pub files: u32,
    /// How many of the files are programs. Phoenix runs none.
    pub scripts: u32,
    /// A part of the text is not shown as it is: it cannot be seen, or looks
    /// like a secret. The user is told before they add it.
    pub hidden_text: bool,
    /// Phoenix has a skill of this name.
    pub taken: bool,
    /// Its `SKILL.md`.
    pub text: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "outcome", rename_all = "snake_case")]
#[ts(export)]
pub enum SkillFinds {
    /// The best fitting first.
    Found {
        skills: Vec<FoundSkill>,
    },
    Failed {
        problem: FindProblem,
    },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum FindProblem {
    NoWords,
    /// GitHub did not answer, or `curl` is missing on this computer.
    NoAnswer,
    /// GitHub answers only so many searches a minute.
    TooMany,
}
