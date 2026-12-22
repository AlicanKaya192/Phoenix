//! What Phoenix does with git: a worktree per agent, checkpoints of a
//! project folder and the way back to them, and differences to look at.
//!
//! Everything runs the user's own `git` program. The repositories are not
//! trusted: an agent may have written their settings, so no program they
//! name (hook, filter, diff tool, file watcher) is ever run.

mod checkpoints;
mod diff;
mod files;
mod git;
mod head;
mod patch;
mod restore;
mod secrets;
mod snapshot;
mod worktrees;

pub use checkpoints::{Checkpoint, CheckpointError, Checkpoints, FileChange};
pub use diff::{DiffError, diff};
pub use files::{is_link, look, true_path};
pub use git::GitError;
pub use head::{Head, head};
pub use patch::{ChangeKind, FileDiff, Hunk, Line, LineKind, MAX_LINES_PER_FILE};
pub use restore::{Restored, SAFETY_LABEL};
pub use secrets::is_secret;
pub use snapshot::{MAX_FILE_BYTES, SkipReason, Skipped};
pub use worktrees::{Worktree, WorktreeError, WorktreePool, WorktreeState};
