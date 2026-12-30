//! Backups of Phoenix's record: the sessions, the settings and the user's
//! rules, encrypted, in a folder the user picked. The key is in none of
//! these messages.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// What the store keeps about backups. It belongs to this computer and goes
/// into no backup.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
pub struct BackupSettings {
    /// Nothing is written until the user has picked one.
    pub folder: Option<String>,
    /// When the key was last written to a file.
    pub key_exported_at_ms: Option<u64>,
    #[serde(flatten)]
    pub care: BackupCare,
    pub remote: BackupRemote,
}

/// The repository on the network the user wants copies of the backups in.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(default)]
#[ts(export)]
pub struct BackupRemote {
    pub address: Option<String>,
    /// Nothing leaves the computer until the user has switched it on.
    pub on: bool,
    /// When the last one arrived there.
    pub sent_at_ms: Option<u64>,
}

/// Why an address is not taken.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum BackupRemoteProblem {
    /// Neither `https://` nor SSH, or no repository.
    NotAnAddress,
    /// It has a name or a password in it, which git keeps better.
    HoldsSignIn,
}

/// What became of a backup that was to be sent.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "outcome", rename_all = "snake_case")]
#[ts(export)]
pub enum BackupSending {
    /// The branch of its own it stands in.
    Sent {
        branch: String,
    },
    Refused {
        problem: BackupSendProblem,
    },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum BackupSendProblem {
    /// The user has it switched off, or named no repository.
    Off,
    /// The backup is not there any more, or is none.
    Gone,
    /// Whoever sees the repository could read it.
    Unencrypted,
    NoGit,
    /// The repository did not answer or did not take it.
    NotTaken,
}

/// What the user wants less of than there is at first.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(default)]
#[ts(export)]
pub struct BackupCare {
    /// Nobody looks for secrets before a backup is written.
    pub keeps_secrets: bool,
    /// Whoever has the file can read it.
    pub unencrypted: bool,
}

/// What the page shows.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct BackupListing {
    pub folder: Option<String>,
    /// Why the folder cannot be used now.
    pub problem: Option<BackupPlaceProblem>,
    /// The newest first. Phoenix never removes one.
    pub backups: Vec<BackupEntry>,
    /// A restore is prepared and takes effect when Phoenix starts again.
    pub restore_waits: bool,
    pub key_exported_at_ms: Option<u64>,
    pub care: BackupCare,
    pub remote: BackupRemote,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct BackupEntry {
    /// Its name in the folder; what the requests below take.
    pub file: String,
    /// When it was made; for one that cannot be opened, when its file was
    /// last written.
    pub at_ms: u64,
    pub size_bytes: u64,
    pub sessions: Option<u32>,
    pub state: BackupState,
    /// Somebody looked for secrets in it before it was written.
    pub scanned: bool,
    /// It takes a key to read it.
    pub encrypted: bool,
    /// Made by Phoenix itself, before a restore.
    pub before_restore: bool,
}

/// What a glance at the file tells. All of it is looked at before it is
/// restored.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum BackupState {
    Ready,
    /// This computer's key does not open it: it was made with another one,
    /// or its beginning was changed.
    OtherKey,
    /// A newer Phoenix made it.
    Newer,
    Damaged,
}

/// Why backups or the key cannot be written to a folder.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum BackupPlaceProblem {
    /// Not there, such as on a stick that was taken out.
    Missing,
    PhoenixData,
    /// Inside a repository's `.git`.
    GitFolder,
    Vault,
    /// The key and what it opens are not kept together.
    HoldsKey,
    HoldsBackups,
    /// An agent works in this project and could read the key.
    Project,
    Unwritable,
}

/// The settings by what the user knows them as.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum BackupPart {
    Permissions,
    KeptAnswers,
    AgentLimits,
    Agents,
    Guidelines,
    Workspace,
    LocalModels,
    ModelRouting,
    McpServers,
    Routines,
    Vault,
    /// What the agents remember about the projects, and its settings.
    Memory,
    SessionList,
    /// The cards of every project.
    TaskBoards,
    /// What was written in the projects' rooms.
    Rooms,
    /// One this version does not know.
    Other,
}

/// Where a secret was found; never what it is.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum BackupSecret {
    Event {
        session_id: String,
        /// The session's title, with anything secret-shaped hidden.
        title: String,
        /// Which event of the session it is, from one.
        event: u32,
        at_ms: u64,
    },
    Setting {
        part: BackupPart,
    },
}

/// The places secrets were found in: the first few, and how many there are.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct BackupSecrets {
    pub places: Vec<BackupSecret>,
    pub total: u32,
}

/// What became of a backup that was to be made.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "outcome", rename_all = "snake_case")]
#[ts(export)]
pub enum BackupWrite {
    Written {
        file: String,
    },
    /// Nothing was written.
    HoldsSecret {
        secrets: BackupSecrets,
    },
    /// Nothing was written. `None`: the user has picked no folder.
    Refused {
        problem: Option<BackupPlaceProblem>,
    },
}

/// What a restore would do, or why there can be none.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "outcome", rename_all = "snake_case")]
#[ts(export)]
pub enum BackupOpening {
    Ready { preview: BackupPreview },
    Refused { problem: BackupProblem },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum BackupProblem {
    /// The file or its folder is not there any more.
    Gone,
    /// The key that was tried does not open it.
    OtherKey,
    /// The file the user picked holds no key.
    NotAKeyFile,
    Newer,
    Damaged,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct BackupPreview {
    pub at_ms: u64,
    /// Of the Phoenix that made it.
    pub version: String,
    pub sessions: u32,
    /// Those that are not in the record now.
    pub added_sessions: u32,
    /// Those that are in the record now and not in the backup.
    pub missing_sessions: u32,
    pub changes: Vec<BackupChange>,
    /// What comes back closed until the user opens it again.
    pub closed: Vec<BackupClosed>,
    /// Stands for all of the above; the user's yes must echo it.
    pub fingerprint: String,
}

/// A setting that would be another one after the restore. For a list and
/// for a number, what it is before and after.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct BackupChange {
    pub part: BackupPart,
    pub before: Option<u32>,
    pub after: Option<u32>,
}

/// Something in the backup that let an agent do more. It does not come back
/// with it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum BackupClosed {
    ShellCommands,
    FileChanges,
    Codex,
    /// Command rules that let a command through.
    AllowRules {
        count: u32,
    },
    /// Answers may be kept as rules.
    KeepingAnswers,
    /// Agents in the windows of other programs.
    Computer,
    /// Agents read files of keys without a question.
    SecretFiles,
    /// What was said aloud went ahead also where it cannot be undone.
    SpokenHarm,
    /// A hook of the user is not asked about a search said aloud.
    SpokenSearch,
    /// Things agents are else kept from in every mode.
    KeptClosed {
        count: u32,
    },
    KeptAnswers {
        count: u32,
    },
    /// Agents that could do more than the same agents can now.
    AgentPermissions {
        count: u32,
    },
    /// How many roles would have let their agents do more.
    RoleLimits {
        count: u32,
    },
    VaultForAgents,
    /// The agents' memory was on.
    MemoryForAgents,
    /// Memories the user had agreed to; they wait for a new yes.
    Memories {
        count: u32,
    },
    /// Rooms that were open. What was written in them comes back.
    Rooms {
        count: u32,
    },
    MovingChats,
    /// The agents could suggest skills.
    SkillSuggestions,
    LocalModels,
    /// The routing rules picked models. The rules come back, switched off.
    ModelRouting,
    /// MCP servers the user had switched on.
    McpServers {
        count: u32,
    },
    /// Routines that were on. They come back switched off.
    Routines {
        count: u32,
    },
    /// Settings this version does not know.
    Unknown {
        count: u32,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "outcome", rename_all = "snake_case")]
#[ts(export)]
pub enum BackupRestore {
    /// It takes effect when Phoenix starts again. What was there until then
    /// is the backup `kept_as`.
    Prepared {
        kept_as: String,
    },
    /// The backup or the settings are no longer what the user saw.
    Changed,
    /// An agent is working.
    Busy,
    /// What is there now could not be backed up, so nothing was restored.
    NotKept {
        problem: Option<BackupPlaceProblem>,
    },
    HoldsSecret {
        secrets: BackupSecrets,
    },
    Refused {
        problem: BackupProblem,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "outcome", rename_all = "snake_case")]
#[ts(export)]
pub enum BackupKeyExport {
    /// The name of the new file in the folder the user picked.
    Written {
        file: String,
    },
    Refused {
        problem: BackupPlaceProblem,
    },
}
