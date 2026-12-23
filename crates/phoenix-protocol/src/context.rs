//! What fills an agent's context, as far as the agent tells.

use crate::ContextUsage;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct ContextBreakdown {
    pub usage: ContextUsage,
    /// The agent sums the conversation up by itself once this many tokens are
    /// used; `None` when it does not, or does not say.
    pub compacts_at_tokens: Option<u64>,
    pub parts: Vec<ContextPart>,
    /// What stands behind some of the parts. `None` when it is what the last
    /// breakdown of the session said.
    pub lists: Option<ContextLists>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct ContextPart {
    /// The agent's own word, such as `system_prompt`.
    pub id: String,
    /// What to call one whose id is not known.
    pub name: String,
    pub tokens: u64,
    pub kind: ContextPartKind,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum ContextPartKind {
    Used,
    /// Kept outside and read in only when needed; takes up nothing.
    Deferred,
    /// Kept free for summing up.
    Buffer,
    Free,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct ContextLists {
    pub mcp_tools: Vec<ContextItem>,
    pub memory_files: Vec<ContextItem>,
    pub agents: Vec<ContextItem>,
    pub skills: Vec<ContextItem>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct ContextItem {
    pub name: String,
    /// Where it comes from: the server of a tool, the source of a skill.
    pub from: Option<String>,
    pub tokens: u64,
}
