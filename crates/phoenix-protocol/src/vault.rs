//! The user's vault: notes kept as plain Markdown files in a folder of
//! theirs. Paths of notes start at that folder, with `/` between folders.

use crate::rpc::SnippetPart;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// The settings under "Vault". Everything is off in a new installation;
/// what is left out of a saved or sent object reads as off.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(default)]
#[ts(export)]
pub struct VaultSettings {
    pub on: bool,
    /// Where the notes are; `None` for the folder Phoenix suggests.
    pub folder: Option<String>,
    pub structure: VaultStructure,
    /// Agents without the permission to run commands may search and read.
    pub agents_read: bool,
    /// Those with it may too.
    pub shell_agents_read: bool,
    /// Agents that may read may also write, each time the user agrees.
    pub agents_write: bool,
    /// A note may hold what looks like a key or a password, and is shown as
    /// it is.
    pub keeps_secrets: bool,
}

/// What the user said when asked whether a chat gets a note in the vault.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "answer", rename_all = "snake_case")]
#[ts(export)]
pub enum NoteAnswer {
    /// The chat stays in Phoenix's own list and nowhere else.
    No,
    /// Phoenix writes it down in the vault, turn by turn.
    Yes { style: NoteStyle },
}

/// How the note of a chat is written; the window knows the user's language
/// and clock, the core does not.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct NoteStyle {
    /// The folder of such notes, seen from the vault's.
    pub folder: String,
    /// What stands above the user's messages.
    pub user: String,
    /// What stands before the names of the files a turn changed.
    pub files: String,
    /// How far the user's clock is ahead of UTC.
    pub utc_offset_minutes: i32,
}

/// Who decides which folders the vault has.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum VaultStructure {
    /// Agents write only into folders that are there.
    #[default]
    User,
    /// An agent may propose a note in a new folder; the user agrees to the
    /// note and its folder together.
    AgentsPropose,
}

/// What an agent can do with the vault, by the names of its tools.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum VaultTool {
    Search,
    Read,
    Write,
}

impl VaultTool {
    pub const ALL: [Self; 3] = [Self::Search, Self::Read, Self::Write];

    pub fn name(self) -> &'static str {
        match self {
            Self::Search => "vault_search",
            Self::Read => "vault_read",
            Self::Write => "vault_write",
        }
    }
}

/// Every note, for the list and the map.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct VaultListing {
    pub notes: Vec<VaultNoteEntry>,
    /// Folders below the vault, empty ones included.
    pub folders: Vec<String>,
    /// Files and folders not shown: links to elsewhere, names no other
    /// computer could keep, files that are no text or too large.
    pub left_out: u32,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct VaultNoteEntry {
    pub path: String,
    pub modified_at_ms: u64,
    /// The notes its `[[links]]` lead to, each once.
    pub links: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct VaultNote {
    pub path: String,
    /// Data someone may have written with bad intent; nothing acts on it.
    pub text: String,
    /// Names what the file held; a change is based on it.
    pub version: String,
    pub modified_at_ms: u64,
    pub tags: Vec<String>,
    /// The agent that wrote the note last, if one did.
    pub author: Option<VaultAuthor>,
    pub links: Vec<VaultLink>,
    /// The notes that link to this one.
    pub linked_from: Vec<String>,
    /// The first line with something shaped like a key. It is hidden in
    /// `text`, so the text must not be written back.
    pub secret_line: Option<u32>,
}

/// Written by Phoenix into the note itself, never by the agent.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct VaultAuthor {
    pub agent: String,
    pub session_id: String,
    /// `2026-12-22T14:05:09Z`
    pub written_at: String,
}

/// A `[[link]]` as it is written and the note it leads to.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct VaultLink {
    pub target: String,
    pub path: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct VaultHit {
    pub path: String,
    pub snippet: Vec<SnippetPart>,
}

/// What became of a note that was to be written.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "outcome", rename_all = "snake_case")]
#[ts(export)]
pub enum VaultWrite {
    Saved {
        path: String,
        version: String,
    },
    /// Someone else changed the note meanwhile. Theirs stays at `theirs`;
    /// this one is beside it.
    KeptBoth {
        path: String,
        version: String,
        theirs: String,
    },
    /// Nothing was written: this line holds something shaped like a key.
    HoldsSecret {
        line: u32,
    },
    /// Nothing was written: no computer, or not every one, could keep a
    /// file of this name.
    InvalidName,
    TooLarge,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "outcome", rename_all = "snake_case")]
#[ts(export)]
pub enum VaultRemoval {
    /// It is in the trash, as this version.
    Removed {
        id: String,
    },
    /// Someone changed it since the user looked; it stays.
    Changed,
    Missing,
}

/// What became of a folder the user removed.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct VaultFolderRemoval {
    /// The versions in the trash, one for each note that was in it.
    pub ids: Vec<String>,
    /// The folder is still there: something in it is no note of the vault.
    pub stays: bool,
}

/// A note as it was before it was removed or written over. It is kept until
/// the user deletes it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct VaultVersion {
    pub id: String,
    pub path: String,
    pub at_ms: u64,
    pub reason: VaultVersionReason,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum VaultVersionReason {
    Removed,
    Overwritten,
}

/// Between the vault and another folder of notes, such as Obsidian's.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum VaultWay {
    /// From the folder into the vault.
    In,
    /// From the vault into the folder.
    Out,
}

/// What copying a whole vault does, or would do.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct VaultCarry {
    /// Made because they were not there.
    pub folders: u32,
    pub notes: u32,
    /// Pictures and every other file.
    pub attachments: u32,
    /// Of the notes and the attachments.
    pub bytes: u64,
    /// Of the notes and the attachments, those that got another name
    /// because something else has theirs.
    pub beside: u32,
    /// There already, so not copied.
    pub same: u32,
    /// Notes with something shaped like a key; they stay.
    pub with_secret: VaultSkipped,
    /// Links, names not every computer can keep, files that cannot be read.
    pub left_out: VaultSkipped,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct VaultSkipped {
    pub count: u32,
    /// The first of them.
    pub names: Vec<String>,
}
