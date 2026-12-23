//! The settings the window shows and edits.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// How shell commands are treated when no rule decides, from the strictest
/// on.
#[derive(
    Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Default, Serialize, Deserialize, TS,
)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum ShellMode {
    #[default]
    AskAlways,
    SkipSafeList,
    NeverAsk,
}

/// How file changes are treated when no rule decides, from the strictest on.
#[derive(
    Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Default, Serialize, Deserialize, TS,
)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum FileMode {
    AskAlways,
    #[default]
    FreeInProject,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum RuleDecision {
    Allow,
    Ask,
    Deny,
}

/// One row of the command rule table, e.g. `git push *` → ask.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct CommandRuleConfig {
    pub pattern: String,
    pub decision: RuleDecision,
}

/// When Codex asks before it acts, from the strictest on. Phoenix never sees
/// a call Codex does not ask about, so its rules cannot hold for that call.
#[derive(
    Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Default, Serialize, Deserialize, TS,
)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum CodexApproval {
    #[default]
    EveryAction,
    WhenNeeded,
    Never,
}

/// Where Codex may write, from the strictest on.
#[derive(
    Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Default, Serialize, Deserialize, TS,
)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum CodexWriteScope {
    ReadOnly,
    #[default]
    ProjectFolder,
    Everywhere,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct CodexAccess {
    pub approval: CodexApproval,
    pub write_scope: CodexWriteScope,
}

impl CodexAccess {
    /// The stricter of the two in each respect.
    pub fn strictest(self, other: Self) -> Self {
        Self {
            approval: self.approval.min(other.approval),
            write_scope: self.write_scope.min(other.write_scope),
        }
    }

    /// Whether this lets Codex do anything `other` does not.
    pub fn exceeds(self, other: Self) -> bool {
        self.approval > other.approval || self.write_scope > other.write_scope
    }
}

/// What the user chose under "Security and permissions". The default is
/// what a new installation starts with: every command is asked, files
/// inside the project may be changed, no rules.
#[derive(Debug, Clone, PartialEq, Eq, Default, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct PermissionConfig {
    pub shell_mode: ShellMode,
    pub file_mode: FileMode,
    pub rules: Vec<CommandRuleConfig>,
    /// Settings saved before this existed read as the strictest.
    #[serde(default)]
    pub codex: CodexAccess,
    /// The user asked not to be warned again before `WhenNeeded`.
    #[serde(default)]
    pub codex_warning_hidden: bool,
    /// Whether a card's answer may be kept as a rule for its project. While
    /// it is off, no kept rule is offered, looked at or applied.
    #[serde(default)]
    pub saved_rules_on: bool,
}

/// A yes to a command that was kept for its project until it runs out.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct SavedRule {
    pub id: String,
    /// The session's folder; the rule holds in no other.
    pub project: String,
    /// The shell tool the command was for.
    pub tool: String,
    /// `git *` for every command of one program, or one command as it was.
    pub pattern: String,
    pub expires_at_ms: u64,
}

/// How many agents may work at once, under "Accounts and models · Usage
/// limits". A turn that would go past the limit waits for one to finish.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct AgentLimits {
    /// At least one; there is no upper bound.
    pub max_running_turns: u32,
}

impl Default for AgentLimits {
    /// The design's suggestion, to stay within subscription terms.
    fn default() -> Self {
        Self {
            max_running_turns: 4,
        }
    }
}

/// What an agent may do at all, under "Agents · Permissions". Phoenix
/// enforces it whatever the model, the rules and the modes say.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct AgentPermissions {
    pub read_files: bool,
    pub write_files: bool,
    pub run_commands: bool,
    pub use_web: bool,
}

impl AgentPermissions {
    pub const ALL: Self = Self {
        read_files: true,
        write_files: true,
        run_commands: true,
        use_web: true,
    };
    pub const NONE: Self = Self {
        read_files: false,
        write_files: false,
        run_commands: false,
        use_web: false,
    };
}

/// An agent the user set up. It names no model: the same name and
/// permissions hold whichever model runs.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct AgentDefinition {
    /// Chosen by the window; stays the same when the agent is renamed.
    pub id: String,
    pub name: String,
    /// One sentence the agent is introduced to its work with; may be empty.
    #[serde(default)]
    pub role: String,
    pub permissions: AgentPermissions,
}

/// Advice the agent reads with its instructions. Unlike a permission it is
/// not enforced: a model may fail to follow it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct Guideline {
    pub id: String,
    /// One line.
    pub text: String,
    /// For the user's own overview, such as "git"; the agent does not see it.
    pub label: String,
    pub scope: GuidelineScope,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum GuidelineScope {
    /// Every project; only the named agents when any is named.
    General { definition_ids: Vec<String> },
    /// Every agent that works in this folder.
    Project { folder: String },
    /// One agent of the user's, in every project.
    Agent { definition_id: String },
}

/// A line of a file that could become a guideline.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct GuidelineCandidate {
    pub text: String,
    /// The text with every invisible character written out as its code;
    /// `None` when it has none.
    pub revealed: Option<String>,
}
