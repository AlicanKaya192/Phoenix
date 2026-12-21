//! The settings the window shows and edits.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// How shell commands are treated when no rule decides.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum ShellMode {
    #[default]
    AskAlways,
    SkipSafeList,
    NeverAsk,
}

/// How file changes are treated when no rule decides.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize, TS)]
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

/// What the user chose under "Security and permissions". The default is
/// what a new installation starts with: every command is asked, files
/// inside the project may be changed, no rules.
#[derive(Debug, Clone, PartialEq, Eq, Default, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct PermissionConfig {
    pub shell_mode: ShellMode,
    pub file_mode: FileMode,
    pub rules: Vec<CommandRuleConfig>,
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
    pub permissions: AgentPermissions,
}
