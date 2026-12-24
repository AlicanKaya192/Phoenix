//! The command and skill files the agent CLIs read on this computer. What
//! they say is data to Phoenix: it lists them, shows them and, once the user
//! has seen the difference, writes one of them.

use crate::event::AgentKind;
use crate::skill::ReadySkill;
use crate::workspace::DiffHunk;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum LibraryKind {
    Command,
    Skill,
}

/// Why a file or folder is only named.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum LibraryProblem {
    /// A link stands here or on the way; Phoenix does not follow it.
    Link,
    TooLarge,
    NotText,
    Unreadable,
    /// It is not there any more, or was not among what the last look found.
    Gone,
    /// The file is marked as one that is not to be written.
    ReadOnly,
    /// It could not be written, or what was there could not be kept first.
    Unwritable,
}

/// What a look at the known folders found.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct LibraryListing {
    /// The folders that are there.
    pub folders: Vec<LibraryFolder>,
    pub entries: Vec<LibraryEntry>,
    /// Those that come with Phoenix, added or not.
    pub ready: Vec<ReadySkill>,
    /// There is more than Phoenix looks through.
    pub shortened: bool,
    pub looked_at_ms: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct LibraryFolder {
    pub path: String,
    /// Every one whose program reads it.
    pub agents: Vec<AgentKind>,
    pub kind: LibraryKind,
    /// Phoenix's own folder, which every agent is given skills from.
    pub own: bool,
    /// How many of the entries are from here.
    pub entries: u32,
    pub problem: Option<LibraryProblem>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct LibraryEntry {
    /// Stands for the file in every later request; no request names a path.
    pub id: String,
    pub kind: LibraryKind,
    /// Every one whose program reads it.
    pub agents: Vec<AgentKind>,
    /// One of Phoenix's own skills.
    pub own: bool,
    /// The folder of the project it belongs to; `None` when it is the
    /// user's, for every project.
    pub project: Option<String>,
    pub name: String,
    /// From the file, shortened, with secrets hidden and what cannot be seen
    /// written out. Empty when it says nothing about itself.
    pub description: String,
    pub path: String,
    /// Set when the file cannot be opened.
    pub problem: Option<LibraryProblem>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "outcome", rename_all = "snake_case")]
#[ts(export)]
pub enum LibraryOpening {
    Opened {
        /// The whole text as it is on the disk, with every line ended by a
        /// line feed.
        text: String,
        /// Stands for this content; a change must echo it.
        version: String,
        read_only: bool,
    },
    Closed {
        problem: LibraryProblem,
    },
}

/// What saving a text would change; nothing is written yet.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "outcome", rename_all = "snake_case")]
#[ts(export)]
pub enum LibraryPreview {
    Ready {
        hunks: Vec<DiffHunk>,
        added: u32,
        removed: u32,
        /// Lines of the difference that are not in `hunks`.
        left_out: u32,
        /// The line of the new text with something shaped like a secret.
        secret_line: Option<u32>,
        /// Stands for this change; the user's yes must echo it.
        fingerprint: String,
    },
    /// The file is no longer the one the text was made from.
    Changed,
    Refused {
        problem: LibraryProblem,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "outcome", rename_all = "snake_case")]
#[ts(export)]
pub enum LibrarySave {
    Saved {
        version: String,
        /// Where the text that was there before is kept.
        kept_at: String,
    },
    /// The file is no longer the one the text was made from; nothing was
    /// written.
    Changed,
    /// The user did not see this very change; nothing was written.
    NotShown,
    Refused {
        problem: LibraryProblem,
    },
}
