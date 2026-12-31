//! The settings the window shows and edits.

use crate::asked::AskedModel;
use crate::computer::ComputerUse;
use crate::event::AgentKind;
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;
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

/// What would happen to a command in a project of the user's.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct CommandTrial {
    pub decision: RuleDecision,
    /// The pattern of the row that settles it; `None` where the settings do.
    pub rule: Option<String>,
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

/// What agents are kept from in every mode until the user opens it. Once it is
/// open they are still asked about each time.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum KeptClosed {
    /// Programs that run commands, which no rule for commands holds there.
    Terminals,
    /// What starts and deletes anything on this computer.
    FileExplorer,
    /// The system's settings, and what it asks the user itself.
    SystemSettings,
    PasswordManagers,
    /// Other programs with agents, whose cards an agent could answer.
    OtherAgents,
    /// Phoenix's own window and data.
    Phoenix,
    /// Where the agents' programs keep their sign-in.
    SignInFiles,
    /// Fields of other programs that hide what is typed.
    PasswordFields,
    /// Keys the system takes for itself, such as Alt+Tab.
    SystemKeys,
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
    /// Whether agents may work in the windows of other programs.
    #[serde(default)]
    pub computer: ComputerUse,
    /// Whether agents read the files that hold keys and passwords, such as
    /// `.env`, without a question.
    #[serde(default)]
    pub secret_files_unasked: bool,
    /// Whether a wish said aloud goes ahead without a question also where it
    /// deletes, pays or sends something.
    #[serde(default)]
    pub spoken_harm_unasked: bool,
    /// Whether a search on the web goes ahead in a chat the user speaks with
    /// also where a hook of their own asks about it.
    #[serde(default)]
    pub spoken_search_unasked: bool,
    /// What the user opened of what agents are else kept from.
    #[serde(default)]
    pub opened: BTreeSet<KeptClosed>,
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
    /// Claude and Codex sum a chat up once its context comes near this many
    /// tokens, or their model's window if that is smaller. `None` leaves the
    /// point to them.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub compact_at_tokens: Option<u32>,
}

/// The least Claude Code takes; below it a chat would be summed up all the time.
pub const LEAST_COMPACT_AT: u32 = 100_000;

impl Default for AgentLimits {
    /// The design's suggestion, to stay within subscription terms.
    fn default() -> Self {
        Self {
            max_running_turns: 4,
            compact_at_tokens: None,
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

    /// What a new agent of the user's starts with: it only reads, and they
    /// open the rest.
    pub const OF_A_NEW_AGENT: Self = Self {
        read_files: true,
        ..Self::NONE
    };

    /// What an agent that was suggested before it could ask for more has.
    pub(crate) fn of_a_new_agent() -> Self {
        Self::OF_A_NEW_AGENT
    }

    /// What is left of these where `limit` holds too.
    pub fn within(self, limit: Self) -> Self {
        let Self {
            read_files,
            write_files,
            run_commands,
            use_web,
        } = limit;
        Self {
            read_files: self.read_files && read_files,
            write_files: self.write_files && write_files,
            run_commands: self.run_commands && run_commands,
            use_web: self.use_web && use_web,
        }
    }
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
    /// The [`AgentRole`] it has. With one that is not there it may do
    /// nothing.
    #[serde(default)]
    pub role_id: Option<String>,
    /// The model the window picks when the user starts it; without one the
    /// last chosen one stays. The user can still take another.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub runs_on: Option<AskedModel>,
    /// How hard that model works, as its CLI names it; without one the agent
    /// picks. It says nothing of any other model.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub effort: Option<String>,
    /// The ready-made figure the windows draw it as, by its id. One they do
    /// not know is drawn like none: with the first letter of the name.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub character: Option<String>,
}

/// A part the user gives to agents of theirs: the most they may do in it
/// and a line on how to go about it. It takes permissions away and never
/// gives one.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct AgentRole {
    pub id: String,
    pub name: String,
    /// One line for the agents that have the role; may be empty.
    #[serde(default)]
    pub instruction: String,
    pub limit: AgentPermissions,
    /// The role whose agent is asked first when one with this role is stuck;
    /// `None` asks the user at once.
    #[serde(default)]
    pub asks: Option<String>,
}

/// What the core makes of one of the user's agents now.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct AgentStanding {
    pub definition_id: String,
    /// What is left of its permissions within its role.
    pub permissions: AgentPermissions,
    /// Those that can be held to that; it is started with no other.
    pub agents: Vec<AgentKind>,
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
    /// Whether it is given to agents; the user can rest one and keep it.
    #[serde(default = "is_given")]
    pub on: bool,
}

/// Those saved before they could be switched off were all given.
fn is_given() -> bool {
    true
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
