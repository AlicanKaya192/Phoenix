//! The project folders the agents work in: their differences, worktrees
//! and checkpoints.

use phoenix_core::{AgentLauncher, Core};
use phoenix_git::{
    ChangeKind as GitChange, Checkpoint, CheckpointError, Checkpoints, DiffError, FileChange,
    FileDiff, GitError, Head, LineKind, SAFETY_LABEL, Worktree, WorktreeError, WorktreePool,
    WorktreeState, diff, head,
};
use phoenix_protocol::{
    AgentKind, ChangeKind, ChangedFile, CheckpointInfo, CheckpointReason, CheckpointRestore,
    DiffHunk, DiffLine, DiffLineKind, Event, EventKind, FileDifference, ProjectChanges,
    WorktreeInfo, WorktreeRemoval,
};
use serde_json::{Value, json};
use std::collections::{BTreeMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use tokio::sync::broadcast::{Receiver, error::RecvError};

const LAST_COMMIT: &str = "HEAD";
/// Where `phoenix-git` puts the worktrees of a repository.
const POOL: &str = ".wt";
pub(crate) const BRANCH_FOLDER: &str = "phoenix";
/// Enough to tell the branches apart in a list.
const BRANCH_NAME_LIMIT: usize = 32;
const NAMELESS_BRANCH: &str = "oturum";

#[derive(Debug, thiserror::Error)]
pub enum WorkspaceError {
    #[error(transparent)]
    Git(#[from] GitError),
    #[error(transparent)]
    Diff(#[from] DiffError),
    #[error(transparent)]
    Worktree(#[from] WorktreeError),
    #[error(transparent)]
    Checkpoint(#[from] CheckpointError),
}

/// Git work on the project folders. Every call waits for `git`.
pub struct Workspace {
    checkpoints: PathBuf,
}

impl Workspace {
    /// `checkpoints` is a folder of Phoenix's own, outside every project.
    pub fn new(checkpoints: PathBuf) -> Self {
        Self { checkpoints }
    }

    /// What changed in `folder`; `None` when it is in no repository.
    pub fn changes(&self, folder: &Path) -> Result<Option<ProjectChanges>, WorkspaceError> {
        let Some(place) = Place::of(folder)? else {
            return Ok(None);
        };
        let files = diff(&place.head.root, place.base())?;
        let state = place.worktree;
        Ok(Some(ProjectChanges {
            root: text(&place.head.root),
            branch: place.head.branch,
            ahead: state.as_ref().and_then(|state| state.ahead),
            behind: state.as_ref().and_then(|state| state.behind),
            base: state.and_then(|state| state.base),
            files: files.iter().map(changed_file).collect(),
        }))
    }

    /// The difference of one file, by its path below the root; `None` when
    /// it is not among the changed ones any more.
    pub fn difference(
        &self,
        folder: &Path,
        path: &str,
    ) -> Result<Option<FileDifference>, WorkspaceError> {
        let Some(place) = Place::of(folder)? else {
            return Ok(None);
        };
        let files = diff(&place.head.root, place.base())?;
        Ok(files
            .into_iter()
            .find(|file| file.path == path)
            .map(file_difference))
    }

    /// The worktrees of the repository `folder` is in.
    pub fn worktrees(&self, folder: &Path) -> Result<Vec<WorktreeState>, WorkspaceError> {
        let Some(head) = head(folder)? else {
            return Ok(Vec::new());
        };
        Ok(WorktreePool::new(repository_of(&head.root))?.list()?)
    }

    /// Removes a worktree; what is unsaved in it is kept as a checkpoint
    /// first.
    pub fn remove_worktree(&self, path: &Path) -> Result<WorktreeRemoval, WorkspaceError> {
        let pool = WorktreePool::new(repository_of(path))?;
        let removed = match pool.remove(path) {
            Err(WorktreeError::Dirty { .. }) => {
                let checkpoint = self
                    .checkpoints_of(path)?
                    .take(&label(CheckpointReason::BeforeRemoval, None))?;
                pool.remove_after_checkpoint(path, &checkpoint)
            }
            removed => removed,
        };
        match removed {
            Ok(()) => Ok(WorktreeRemoval::Removed),
            Err(WorktreeError::Unsaved { paths }) => Ok(WorktreeRemoval::UnsavedFiles { paths }),
            Err(WorktreeError::LinkedFolders { paths }) => Ok(WorktreeRemoval::LinkedFolders {
                paths: paths.iter().map(|path| text(path)).collect(),
            }),
            Err(WorktreeError::LooseCommits) => Ok(WorktreeRemoval::LooseCommits),
            Err(error) => Err(error.into()),
        }
    }

    /// Opens a worktree for a session that starts in `folder`, named after
    /// its first message. `None` when the folder is not a repository's
    /// root, or is a worktree already: the session stays where it is.
    pub fn open_for_session(
        &self,
        folder: &Path,
        first_message: &str,
        unique: &str,
    ) -> Result<Option<Worktree>, WorkspaceError> {
        let Some(head) = head(folder)? else {
            return Ok(None);
        };
        if !head.has_commit || repository_of(&head.root) != head.root {
            return Ok(None);
        }
        let pool = match WorktreePool::new(folder) {
            Err(WorktreeError::NotARepository { .. }) => return Ok(None),
            pool => pool?,
        };
        let branch = format!("{BRANCH_FOLDER}/{}-{unique}", branch_name(first_message));
        let base = head.branch.as_deref().unwrap_or(LAST_COMMIT);
        Ok(Some(pool.open(&branch, base)?))
    }

    /// Takes back the worktree of a session that could not start.
    pub fn close_unused(&self, worktree: &Worktree) -> Result<(), WorkspaceError> {
        WorktreePool::new(repository_of(&worktree.path))?.close_unused(worktree)?;
        Ok(())
    }

    pub fn list_checkpoints(&self, folder: &Path) -> Result<Vec<CheckpointInfo>, WorkspaceError> {
        if head(folder)?.is_none() {
            return Ok(Vec::new());
        }
        let checkpoints = self.checkpoints_of(folder)?.list()?;
        Ok(checkpoints.iter().map(checkpoint_info).collect())
    }

    /// What going back would do to each file.
    pub fn preview(&self, folder: &Path, id: &str) -> Result<Vec<ChangedFile>, WorkspaceError> {
        let changes = self.checkpoints_of(folder)?.preview(id)?;
        Ok(changes.into_iter().map(previewed).collect())
    }

    /// The caller keeps the agents from working in `folder` meanwhile.
    pub fn restore(&self, folder: &Path, id: &str) -> Result<CheckpointRestore, WorkspaceError> {
        let restored = self.checkpoints_of(folder)?.restore(id)?;
        Ok(CheckpointRestore::Restored {
            safety_id: restored.safety.id,
            left_alone: restored.left_alone,
        })
    }

    /// Keeps the folder as it is now. Only a repository says which of its
    /// files matter, so nothing else is kept.
    fn take(&self, folder: &Path, label: &str) -> Result<(), WorkspaceError> {
        if head(folder)?.is_some() {
            self.checkpoints_of(folder)?.take(label)?;
        }
        Ok(())
    }

    fn checkpoints_of(&self, folder: &Path) -> Result<Checkpoints, WorkspaceError> {
        Ok(Checkpoints::new(&self.checkpoints, folder)?)
    }
}

/// A folder in its repository, and the worktree it is if it is one.
struct Place {
    head: Head,
    worktree: Option<WorktreeState>,
}

impl Place {
    fn of(folder: &Path) -> Result<Option<Self>, WorkspaceError> {
        let Some(head) = head(folder)? else {
            return Ok(None);
        };
        let repository = repository_of(&head.root);
        let worktree = if repository == head.root {
            None
        } else {
            WorktreePool::new(repository)?
                .list()?
                .into_iter()
                .find(|state| state.path == head.root)
        };
        Ok(Some(Self { head, worktree }))
    }

    /// What the files are compared with.
    fn base(&self) -> &str {
        self.worktree
            .as_ref()
            .and_then(|state| state.base.as_deref())
            .unwrap_or(LAST_COMMIT)
    }
}

/// The repository a worktree of Phoenix's belongs to; any other root is its
/// own.
pub(crate) fn repository_of(root: &Path) -> &Path {
    root.parent()
        .filter(|pool| pool.ends_with(POOL))
        .and_then(Path::parent)
        .unwrap_or(root)
}

/// A name for a branch out of the user's words: what every tool accepts.
fn branch_name(words: &str) -> String {
    plain_name(words).unwrap_or_else(|| NAMELESS_BRANCH.to_owned())
}

/// The words in plain letters with `-` between them; `None` when there is no
/// such letter in them.
pub(crate) fn plain_name(words: &str) -> Option<String> {
    let mut name = String::new();
    for char in words.chars().flat_map(char::to_lowercase) {
        let plain = match char {
            'a'..='z' | '0'..='9' => char,
            'ç' => 'c',
            'ğ' => 'g',
            'ı' => 'i',
            'ö' => 'o',
            'ş' => 's',
            'ü' => 'u',
            // What `İ` leaves behind in lower case.
            '\u{307}' => continue,
            _ if name.is_empty() || name.ends_with('-') => continue,
            _ => '-',
        };
        if name.len() == BRANCH_NAME_LIMIT {
            break;
        }
        name.push(plain);
    }
    let name = name.trim_end_matches('-');
    (!name.is_empty()).then(|| name.to_owned())
}

/// A checkpoint is kept with why it was taken and for whom.
fn label(reason: CheckpointReason, session: Option<(&str, AgentKind)>) -> String {
    json!({
        "reason": reason,
        "session": session.map(|(id, _)| id),
        "agent": session.map(|(_, agent)| agent),
    })
    .to_string()
}

fn checkpoint_info(checkpoint: &Checkpoint) -> CheckpointInfo {
    let why: Value = serde_json::from_str(&checkpoint.label).unwrap_or_default();
    let reason = if checkpoint.label == SAFETY_LABEL {
        CheckpointReason::BeforeRestore
    } else {
        serde_json::from_value(why["reason"].clone()).unwrap_or(CheckpointReason::Other)
    };
    CheckpointInfo {
        id: checkpoint.id.clone(),
        taken_at_ms: checkpoint.taken_at_ms,
        reason,
        session_id: why["session"].as_str().map(str::to_owned),
        agent: serde_json::from_value(why["agent"].clone()).ok(),
        files_changed: count(checkpoint.files_changed),
        left_out: count(checkpoint.skipped.len()),
    }
}

pub fn worktree_info(state: WorktreeState, open_sessions: Vec<String>) -> WorktreeInfo {
    WorktreeInfo {
        path: text(&state.path),
        branch: state.branch,
        base: state.base,
        changes: state.changes.map(count),
        ahead: state.ahead,
        behind: state.behind,
        open_sessions,
    }
}

fn count(number: usize) -> u32 {
    u32::try_from(number).unwrap_or(u32::MAX)
}

fn text(path: &Path) -> String {
    path.to_string_lossy().into_owned()
}

fn change_kind(kind: GitChange) -> ChangeKind {
    match kind {
        GitChange::Added => ChangeKind::Added,
        GitChange::Modified => ChangeKind::Modified,
        GitChange::Removed => ChangeKind::Removed,
        GitChange::Renamed => ChangeKind::Renamed,
    }
}

fn changed_file(file: &FileDiff) -> ChangedFile {
    ChangedFile {
        path: file.path.clone(),
        old_path: file.old_path.clone(),
        kind: change_kind(file.status),
        added: file.added,
        removed: file.removed,
        binary: file.binary,
        hidden: file.hidden,
    }
}

fn previewed(change: FileChange) -> ChangedFile {
    ChangedFile {
        path: change.path,
        old_path: None,
        kind: change_kind(change.kind),
        added: change.added,
        removed: change.removed,
        binary: change.binary,
        hidden: false,
    }
}

fn file_difference(file: FileDiff) -> FileDifference {
    FileDifference {
        file: changed_file(&file),
        truncated: file.truncated,
        hunks: file
            .hunks
            .into_iter()
            .map(|hunk| DiffHunk {
                old_start: hunk.old_start,
                old_count: hunk.old_count,
                new_start: hunk.new_start,
                new_count: hunk.new_count,
                heading: hunk.heading,
                lines: hunk
                    .lines
                    .into_iter()
                    .map(|line| DiffLine {
                        old_line: line.old_line,
                        new_line: line.new_line,
                        kind: match line.kind {
                            LineKind::Context => DiffLineKind::Context,
                            LineKind::Added => DiffLineKind::Added,
                            LineKind::Removed => DiffLineKind::Removed,
                            LineKind::NoFinalNewline => DiffLineKind::NoFinalNewline,
                        },
                        text: line.text,
                    })
                    .collect(),
            })
            .collect(),
    }
}

/// Which sessions are due a checkpoint, and why.
#[derive(Default)]
struct Due {
    /// The tool calls that run and may change files.
    changing: HashSet<String>,
    sessions: BTreeMap<String, CheckpointReason>,
}

impl Due {
    fn note(&mut self, event: Event) {
        let reason = match event.kind {
            EventKind::UserMessage { .. }
            | EventKind::HandoffDelivered { .. }
            | EventKind::TurnContinued => CheckpointReason::Prompt,
            // What the calls had changed by then is on disk.
            EventKind::AgentLost { interrupted } => {
                let mut changed = false;
                for tool_use_id in &interrupted {
                    changed |= self.changing.remove(tool_use_id);
                }
                if !changed {
                    return;
                }
                CheckpointReason::Tool
            }
            EventKind::ToolStarted {
                tool_use_id, tool, ..
            } => {
                if phoenix_core::may_change_files(&tool) {
                    self.changing.insert(tool_use_id);
                }
                return;
            }
            EventKind::ToolFinished { tool_use_id, .. } if self.changing.remove(&tool_use_id) => {
                CheckpointReason::Tool
            }
            _ => return,
        };
        self.sessions.insert(event.session_id, reason);
    }
}

/// Takes a checkpoint when an agent is handed a message and after each of
/// its tools that may have changed files, until the core is gone.
pub async fn keep_checkpoints<L: AgentLauncher>(
    core: Arc<Core<L>>,
    workspace: Arc<Workspace>,
    mut events: Receiver<Event>,
) {
    let mut due = Due::default();
    loop {
        match events.recv().await {
            Ok(event) => due.note(event),
            Err(RecvError::Lagged(_)) => continue,
            Err(RecvError::Closed) => return,
        }
        // Several calls that ended meanwhile need one checkpoint, not one
        // each: only what is there now can be kept.
        while let Ok(event) = events.try_recv() {
            due.note(event);
        }
        for (session_id, reason) in std::mem::take(&mut due.sessions) {
            let Some((agent, folder)) = core.place_of(&session_id) else {
                continue;
            };
            // It has no tools, so there is nothing to go back from.
            if agent == AgentKind::Local {
                continue;
            }
            let workspace = Arc::clone(&workspace);
            let taken = tokio::task::spawn_blocking(move || {
                workspace.take(&folder, &label(reason, Some((&session_id, agent))))
            });
            if let Ok(Err(failure)) = taken.await {
                eprintln!("phoenixd: no checkpoint was taken: {failure}");
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn branch_is_named_after_the_words_in_plain_letters() {
        assert_eq!(
            branch_name("Geri tuşu DERSE dönünce"),
            "geri-tusu-derse-donunce"
        );
        assert_eq!(branch_name("  İğne: ../../ x~^"), "igne-x");
        assert_eq!(branch_name("修复 🔥"), NAMELESS_BRANCH);
        assert!(branch_name(&"uzun ".repeat(30)).len() <= BRANCH_NAME_LIMIT);
    }

    #[test]
    fn worktree_belongs_to_the_repository_around_the_pool() {
        let root = Path::new("C:/kod/odyssey");
        assert_eq!(repository_of(&root.join(".wt").join("ders")), root);
        assert_eq!(repository_of(root), root);
    }
}
