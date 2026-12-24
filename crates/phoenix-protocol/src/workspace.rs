//! What git says about a project folder, for the window to show.

use crate::event::AgentKind;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// The settings under "General · Sessions".
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct WorkspaceSettings {
    /// A session started in a repository works in a worktree of its own.
    pub worktree_per_session: bool,
    /// A chat may be moved to another provider's agent, which sends what was
    /// said in it to that provider. Settings saved before this existed read
    /// as off.
    #[serde(default)]
    pub moving_chats_on: bool,
    /// Agents may show the user a skill they made of finished work. The user
    /// adds it or not.
    #[serde(default)]
    pub skill_suggestions_on: bool,
}

/// What has changed in a repository or worktree and is not in its base.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct ProjectChanges {
    /// The root the paths of the files start from.
    pub root: String,
    /// `None` on a loose commit.
    pub branch: Option<String>,
    /// What a worktree was opened from; the project's own folder has none
    /// and is compared with its last commit.
    pub base: Option<String>,
    pub ahead: Option<u32>,
    pub behind: Option<u32>,
    pub files: Vec<ChangedFile>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct ChangedFile {
    /// Below the root, with `/` between folders.
    pub path: String,
    /// Where a renamed file was before.
    pub old_path: Option<String>,
    pub kind: ChangeKind,
    pub added: u32,
    pub removed: u32,
    pub binary: bool,
    /// The file holds keys or passwords: only that it changed is told.
    pub hidden: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum ChangeKind {
    Added,
    Modified,
    Removed,
    Renamed,
}

/// The difference of one file. Its lines are data an agent may have
/// written; nothing acts on them.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct FileDifference {
    pub file: ChangedFile,
    /// Some lines, or the ends of some, were left out.
    pub truncated: bool,
    pub hunks: Vec<DiffHunk>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct DiffHunk {
    pub old_start: u32,
    pub old_count: u32,
    pub new_start: u32,
    pub new_count: u32,
    /// The function or section the hunk lies in, where git knows it.
    pub heading: String,
    pub lines: Vec<DiffLine>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct DiffLine {
    pub old_line: Option<u32>,
    pub new_line: Option<u32>,
    pub kind: DiffLineKind,
    pub text: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum DiffLineKind {
    Context,
    Added,
    Removed,
    /// Says that the line before it ends the file without a line feed.
    NoFinalNewline,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct WorktreeInfo {
    pub path: String,
    pub branch: Option<String>,
    pub base: Option<String>,
    /// Files changed and not committed; `None` when git cannot read it.
    pub changes: Option<u32>,
    pub ahead: Option<u32>,
    pub behind: Option<u32>,
    /// The sessions open in it now.
    pub open_sessions: Vec<String>,
}

/// What became of a worktree the user wanted gone.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "outcome", rename_all = "snake_case")]
#[ts(export)]
pub enum WorktreeRemoval {
    Removed,
    /// A session is open in it.
    InUse,
    /// Files no checkpoint holds, such as keys, would be lost.
    UnsavedFiles {
        paths: Vec<String>,
    },
    /// It has links to other folders, which git would follow.
    LinkedFolders {
        paths: Vec<String>,
    },
    /// It is on commits that no branch holds.
    LooseCommits,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct CheckpointInfo {
    pub id: String,
    pub taken_at_ms: u64,
    pub reason: CheckpointReason,
    /// The session it was taken for, and its agent.
    pub session_id: Option<String>,
    pub agent: Option<AgentKind>,
    /// Files that differ from the checkpoint before it.
    pub files_changed: u32,
    /// How many files stayed out: keys, and files too large to keep.
    pub left_out: u32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum CheckpointReason {
    /// The agent was handed a message.
    Prompt,
    /// One of the agent's tools may have changed files.
    Tool,
    /// The user went back to an earlier one.
    BeforeRestore,
    /// The user removed the worktree.
    BeforeRemoval,
    Other,
}

/// What became of the way back to a checkpoint.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "outcome", rename_all = "snake_case")]
#[ts(export)]
pub enum CheckpointRestore {
    Restored {
        /// Has what was there before; going back to it undoes this.
        safety_id: String,
        /// Files not brought back, because something no checkpoint holds
        /// stands in their place.
        left_alone: Vec<String>,
    },
    /// An agent works in the folder now.
    Busy,
}
