//! What "Check now" on the security page answers: a code and a state for
//! each thing looked at that moment. The window has the words.

use crate::policy::PolicyState;
use crate::settings::{CodexAccess, FileMode, ShellMode};
use serde::{Deserialize, Serialize};
use ts_rs::TS;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct SecurityAudit {
    pub at_ms: u64,
    pub findings: Vec<AuditFinding>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct AuditFinding {
    #[serde(flatten)]
    pub check: AuditCheck,
    pub state: AuditState,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "check", rename_all = "snake_case")]
#[ts(export)]
pub enum AuditCheck {
    /// The core listens on 127.0.0.1 and nowhere else.
    LoopbackOnly,
    /// The file that keeps the record and the settings is not a plain one.
    StoreEncrypted,
    /// A tool call that names the folder of the rules and settings is
    /// refused.
    DataFolderClosed,
    ShellCommands {
        mode: ShellMode,
    },
    FileChanges {
        mode: FileMode,
    },
    Codex {
        access: CodexAccess,
    },
    /// Whether answers may be kept as rules, and how many kept rules have
    /// not run out.
    SavedRules {
        on: bool,
        count: u32,
    },
    /// Whether scripts of this computer may ask Phoenix, and whether one of
    /// the keys opens what was said.
    LocalApi {
        on: bool,
        read: bool,
    },
    /// Whether Phoenix can be opened in the user's browser, and whether a tab
    /// may answer cards there.
    WebPage {
        on: bool,
        decides: bool,
    },
    /// Whether a phone may call, how many are paired, and whether one of them
    /// may answer cards.
    Phones {
        on: bool,
        phones: u32,
        answers: bool,
    },
    /// Whether somebody may write to the agents from a chat app, and how many.
    Bridge {
        on: bool,
        /// Whether a command of the user's from there may run unasked.
        keeps_permissions: bool,
        people: u32,
    },
    /// How many plugins the user has switched on.
    Plugins {
        count: u32,
    },
    /// Whether agents have a web browser of their own, and to how many sites
    /// they go without a question.
    AgentBrowser {
        on: bool,
        sites: u32,
        /// They ask before they go to any other.
        asks: bool,
        writes_secrets: bool,
    },
    /// Whether what looks like a key or a password is kept out of what
    /// Phoenix writes down for good.
    SecretScans {
        memory: bool,
        vault: bool,
        backups: bool,
    },
    BackupsEncrypted {
        on: bool,
    },
    /// Whether a second model looks at the agents' calls, and whether they
    /// leave this computer for it.
    Watcher {
        on: bool,
        remote: bool,
    },
    /// Whether a server of somebody else's is told when a turn ends.
    FinishNotice {
        on: bool,
    },
    /// How many MCP servers the user has switched on.
    McpServers {
        count: u32,
    },
    /// In how many projects the merge queue is on: its command runs what the
    /// agents wrote, and no permission is asked for that.
    MergeQueues {
        count: u32,
    },
    /// Whether a chat may be moved to another provider's agent.
    MovingChats {
        on: bool,
    },
    /// Whether the routing rules pick the model of a job, which may be
    /// another provider's.
    ModelRouting {
        on: bool,
    },
    /// How far the vault is open to agents: to those that run no commands,
    /// to those that do, and for writing.
    VaultForAgents {
        read: bool,
        commands: bool,
        write: bool,
    },
    /// Whether agents may propose memories and look through them, and
    /// whether a model puts them together.
    Memory {
        on: bool,
        merging: bool,
        /// Agents look through the project's other sessions too.
        past_sessions: bool,
        /// What agents propose is remembered without the user's yes.
        keeps_unasked: bool,
        across_projects: bool,
    },
    /// In how many projects the room is open, where agents may give each
    /// other work.
    Rooms {
        count: u32,
    },
    /// When the key that opens the backups was last written to a file; not
    /// where.
    BackupKey {
        exported_at_ms: Option<u64>,
    },
    /// Whether a policy file limits this installation.
    PolicyFile {
        found: PolicyState,
    },
    /// The account Phoenix runs as, and so its agents, cannot change or
    /// replace the policy file. Said only while there is one.
    PolicyFileProtected,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum AuditState {
    /// As it should be; for a setting, as a new installation has it.
    Passed,
    /// A setting that asks more or allows less than a new installation's.
    Stricter,
    /// A setting that asks less or allows more than a new installation's.
    Loosened,
    Failed,
    /// It could not be looked at.
    Unchecked,
}
