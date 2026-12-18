//! The permission settings as the window shows and edits them.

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
