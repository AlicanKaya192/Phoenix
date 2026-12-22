//! Checkpoints: what a project folder held at a moment, kept outside it.
//!
//! They live in a repository of Phoenix's own, one per project folder, as
//! a line of commits that only grows; nothing is ever dropped from it. The
//! project need not be a repository, and if it is one, nothing in it is
//! touched.

use crate::files::{hold_lock, look, now_ms, true_path};
use crate::git::{Git, GitError, fields};
use crate::patch::{Change, ChangeKind, FileDiff, LineBudget, read_changes, read_files};
use crate::snapshot::{SkipReason, Skipped, Snapshot, Store};
use serde_json::{Value, json};
use std::collections::BTreeSet;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};

const LINE_OF_CHECKPOINTS: &str = "refs/heads/checkpoints";
const LOCK: &str = "phoenix.lock";
const LOCKS_OF_GIT: [&str; 3] = [
    "index.lock",
    "index.fresh.lock",
    "refs/heads/checkpoints.lock",
];
const COMPARE_TREES: [&str; 8] = [
    "diff-tree",
    "-r",
    "--raw",
    "--numstat",
    "-z",
    "--no-abbrev",
    "--no-ext-diff",
    "--no-textconv",
];

#[derive(Debug, thiserror::Error)]
pub enum CheckpointError {
    #[error("no checkpoint of this project has the id {id:?}")]
    Unknown { id: String },
    #[error("checkpoints cannot be kept inside the project they are of")]
    StoreInsideProject,
    #[error("the note kept with checkpoint {id} cannot be read")]
    Damaged { id: String },
    #[error("{path}: {source}", path = path.display())]
    Io { path: PathBuf, source: io::Error },
    #[error("{path} changed while the project was being brought back", path = path.display())]
    ChangedMeanwhile { path: PathBuf },
    /// The project is partly brought back. What it held before is in the
    /// checkpoint `safety`.
    #[error("stopped on the way back; checkpoint {safety} has what was there: {source}")]
    RestoreStopped {
        safety: String,
        source: Box<CheckpointError>,
    },
    #[error(transparent)]
    Git(#[from] GitError),
}

impl CheckpointError {
    pub(crate) fn at(path: &Path) -> impl FnOnce(io::Error) -> Self {
        let path = path.to_path_buf();
        move |source| Self::Io { path, source }
    }
}

/// A moment of a project folder.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Checkpoint {
    pub id: String,
    pub label: String,
    pub taken_at_ms: u64,
    /// How many files differ from the checkpoint before it; none for the
    /// first one.
    pub files_changed: usize,
    /// What stayed out.
    pub skipped: Vec<Skipped>,
    pub(crate) tree: String,
    pub(crate) store: Store,
}

impl Checkpoint {
    /// The files this checkpoint has, if `folder` holds exactly them now.
    pub(crate) fn files_if_still_in(
        &self,
        folder: &Path,
    ) -> Result<Option<BTreeSet<String>>, CheckpointError> {
        if self.store.project != folder {
            return Ok(None);
        }
        let _lock = lock(&self.store)?;
        if self.store.exact_snapshot(&BTreeSet::new())?.tree != self.tree {
            return Ok(None);
        }
        files_of(&self.store, &self.tree).map(Some)
    }
}

/// What going back to a checkpoint does to one file.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FileChange {
    /// Below the project folder, with `/` between folders.
    pub path: String,
    pub kind: ChangeKind,
    pub added: u32,
    pub removed: u32,
    pub binary: bool,
}

impl From<&Change> for FileChange {
    fn from(change: &Change) -> Self {
        Self {
            path: change.path.clone(),
            kind: change.kind,
            added: change.added,
            removed: change.removed,
            binary: change.binary,
        }
    }
}

/// The checkpoints of one project folder.
#[derive(Debug, Clone)]
pub struct Checkpoints {
    pub(crate) store: Store,
}

impl Checkpoints {
    /// The checkpoints of `project_root`, kept in a folder of their own
    /// below `store_dir`. Many projects can share one `store_dir`.
    pub fn new(store_dir: &Path, project_root: &Path) -> Result<Self, CheckpointError> {
        let project = true_path(project_root).map_err(CheckpointError::at(project_root))?;
        // Looked at before anything is made, so that a refusal leaves
        // nothing behind in the project.
        let existing = store_dir.ancestors().find(|folder| folder.exists());
        let existing = existing.unwrap_or(Path::new("."));
        let base = true_path(existing).map_err(CheckpointError::at(existing))?;
        if base.starts_with(&project) {
            return Err(CheckpointError::StoreInsideProject);
        }
        fs::create_dir_all(store_dir).map_err(CheckpointError::at(store_dir))?;
        let base = true_path(store_dir).map_err(CheckpointError::at(store_dir))?;

        let name = Git::without_settings(&base).run_with_input(
            &["hash-object", "--stdin"],
            project.as_os_str().as_encoded_bytes(),
        )?;
        let store = Store {
            dir: base.join(String::from_utf8_lossy(&name).trim()),
            project,
        };
        fs::create_dir_all(&store.dir).map_err(CheckpointError::at(&store.dir))?;
        {
            let _lock = lock(&store)?;
            store.prepare()?;
        }
        Ok(Self { store })
    }

    /// Keeps the project as it is now. When nothing has changed since the
    /// last checkpoint, that one is the answer.
    pub fn take(&self, label: &str) -> Result<Checkpoint, CheckpointError> {
        let _lock = lock(&self.store)?;
        let now = self.store.snapshot(&BTreeSet::new())?;
        self.keep(label, now)
    }

    /// Every checkpoint, the newest first.
    pub fn list(&self) -> Result<Vec<Checkpoint>, CheckpointError> {
        let git = self.store.git();
        if git
            .ask(&["show-ref", "--verify", "--quiet", LINE_OF_CHECKPOINTS])?
            .is_none()
        {
            return Ok(Vec::new());
        }
        let output = git.run(&[
            "log",
            "--first-parent",
            "-z",
            "--format=%H%x00%T%x00%B",
            LINE_OF_CHECKPOINTS,
        ])?;
        fields(&output)
            .chunks(3)
            .map(|parts| match parts {
                [id, tree, note] => self
                    .checkpoint(id, tree, note)
                    .ok_or_else(|| CheckpointError::Damaged { id: id.clone() }),
                _ => Err(GitError::not_understood("log").into()),
            })
            .collect()
    }

    /// What going back to the checkpoint would do to the project now.
    pub fn preview(&self, id: &str) -> Result<Vec<FileChange>, CheckpointError> {
        let _lock = lock(&self.store)?;
        let target = self.find(id)?;
        let wanted = files_of(&self.store, &target.tree)?;
        let now = self.store.snapshot(&wanted)?;
        let changes = self.changes(&now.tree, &target.tree)?;
        Ok(changes.iter().map(FileChange::from).collect())
    }

    /// What changed from one checkpoint to another.
    pub fn diff(&self, from: &str, to: &str) -> Result<Vec<FileDiff>, CheckpointError> {
        let (from, to) = (self.find(from)?, self.find(to)?);
        let options = [
            "--patch",
            "--unified=3",
            "--find-renames",
            &from.tree,
            &to.tree,
        ];
        let args = [&COMPARE_TREES[..], &options].concat();
        let files = self
            .store
            .git()
            .read_from(&args, |output| read_files(output, &mut LineBudget::new()))?;
        Ok(files)
    }

    pub(crate) fn find(&self, id: &str) -> Result<Checkpoint, CheckpointError> {
        self.list()?
            .into_iter()
            .find(|checkpoint| checkpoint.id == id)
            .ok_or_else(|| CheckpointError::Unknown { id: id.to_owned() })
    }

    /// Makes a checkpoint of `now` unless the last one is the same. The
    /// caller holds the lock.
    pub(crate) fn keep(&self, label: &str, now: Snapshot) -> Result<Checkpoint, CheckpointError> {
        let last = self.list()?.into_iter().next();
        match last {
            Some(last) if last.tree == now.tree => Ok(Checkpoint {
                skipped: now.skipped,
                ..last
            }),
            last => self.record(label, now, last.as_ref()),
        }
    }

    fn record(
        &self,
        label: &str,
        now: Snapshot,
        last: Option<&Checkpoint>,
    ) -> Result<Checkpoint, CheckpointError> {
        let files_changed = match last {
            Some(last) => self.count_changes(&last.tree, &now.tree)?,
            None => 0,
        };
        let taken_at_ms = now_ms();
        let note = note(label, taken_at_ms, files_changed, &now.skipped);
        let git = self.store.git();
        let mut commit = vec!["commit-tree", &now.tree, "-F", "-"];
        if let Some(last) = last {
            commit.extend(["-p", &last.id]);
        }
        let id = git.run_with_input(&commit, note.as_bytes())?;
        let id = String::from_utf8_lossy(&id).trim().to_owned();
        // Fails if the line has grown meanwhile, rather than losing its end.
        let previous = last.map_or("", |last| &last.id);
        git.run(&["update-ref", LINE_OF_CHECKPOINTS, &id, previous])?;
        Ok(Checkpoint {
            id,
            label: label.to_owned(),
            taken_at_ms,
            files_changed,
            skipped: now.skipped,
            tree: now.tree,
            store: self.store.clone(),
        })
    }

    /// Counted by name alone: content is not read, so that not even a
    /// damaged checkpoint can keep a new one from being taken.
    fn count_changes(&self, from: &str, to: &str) -> Result<usize, CheckpointError> {
        let args = [
            "diff-tree",
            "-r",
            "-z",
            "--name-only",
            "--no-renames",
            from,
            to,
        ];
        Ok(fields(&self.store.git().run(&args)?).len())
    }

    /// What turns the tree `from` into the tree `to`, in order of path.
    pub(crate) fn changes(&self, from: &str, to: &str) -> Result<Vec<Change>, CheckpointError> {
        let args = [&COMPARE_TREES[..], &["--no-renames", from, to]].concat();
        let changes = self.store.git().read_from(&args, read_changes)?;
        Ok(changes)
    }

    fn checkpoint(&self, id: &str, tree: &str, note: &str) -> Option<Checkpoint> {
        let note: Value = serde_json::from_str(note).ok()?;
        let skipped = note["skipped"].as_array()?.iter().map(|skipped| {
            Some(Skipped {
                path: skipped["path"].as_str()?.to_owned(),
                reason: reason_named(skipped["reason"].as_str()?)?,
            })
        });
        Some(Checkpoint {
            id: id.to_owned(),
            label: note["label"].as_str()?.to_owned(),
            taken_at_ms: note["taken_at_ms"].as_u64()?,
            files_changed: usize::try_from(note["files_changed"].as_u64()?).ok()?,
            skipped: skipped.collect::<Option<_>>()?,
            tree: tree.to_owned(),
            store: self.store.clone(),
        })
    }
}

/// Keeps other threads and processes out of the store until dropped.
pub(crate) fn lock(store: &Store) -> Result<fs::File, CheckpointError> {
    let path = store.dir.join(LOCK);
    let lock = hold_lock(&path).map_err(CheckpointError::at(&path))?;
    // Every git that works here does so under this lock, so a lock of
    // git's own can only be left from one that was cut off.
    for left in LOCKS_OF_GIT {
        let left = store.dir.join(left);
        if look(&left).map_err(CheckpointError::at(&left))?.is_some() {
            fs::remove_file(&left).map_err(CheckpointError::at(&left))?;
        }
    }
    Ok(lock)
}

pub(crate) fn files_of(store: &Store, tree: &str) -> Result<BTreeSet<String>, CheckpointError> {
    let output = store
        .git()
        .run(&["ls-tree", "-r", "--name-only", "-z", "--full-tree", tree])?;
    Ok(fields(&output).into_iter().collect())
}

/// What a commit cannot say of itself; kept as its message.
fn note(label: &str, taken_at_ms: u64, files_changed: usize, skipped: &[Skipped]) -> String {
    let skipped: Vec<Value> = skipped
        .iter()
        .map(|skipped| json!({ "path": skipped.path, "reason": name_of(skipped.reason) }))
        .collect();
    json!({
        "label": label,
        "taken_at_ms": taken_at_ms,
        "files_changed": files_changed,
        "skipped": skipped,
    })
    .to_string()
}

fn name_of(reason: SkipReason) -> &'static str {
    match reason {
        SkipReason::Secret => "secret",
        SkipReason::TooLarge => "too_large",
        SkipReason::Link => "link",
        SkipReason::Repository => "repository",
        SkipReason::Unreadable => "unreadable",
    }
}

fn reason_named(name: &str) -> Option<SkipReason> {
    [
        SkipReason::Secret,
        SkipReason::TooLarge,
        SkipReason::Link,
        SkipReason::Repository,
        SkipReason::Unreadable,
    ]
    .into_iter()
    .find(|reason| name_of(*reason) == name)
}
