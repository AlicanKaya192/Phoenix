//! The way back to a checkpoint. What is there now is kept first, and no
//! file is replaced or removed unless its very content is in that copy.

use crate::checkpoints::{Checkpoint, CheckpointError, Checkpoints, FileChange, files_of, lock};
use crate::files::{below, is_link, look};
use crate::git::Objects;
use crate::patch::{Change, ChangeKind};
use crate::secrets::is_secret;
use std::fs::{self, File};
use std::io::{self, Write};
use std::path::Path;
use std::process;

/// The label of a checkpoint taken by `restore`.
pub const SAFETY_LABEL: &str = "before-restore";

/// What `restore` did.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Restored {
    /// The project as it was before; restoring it undoes this.
    pub safety: Checkpoint,
    pub changes: Vec<FileChange>,
    /// Files that were not brought back because something no checkpoint
    /// has, or a link, stands in their place.
    pub left_alone: Vec<String>,
}

impl Checkpoints {
    /// Brings the project back to a checkpoint. If keeping the present
    /// fails, nothing is touched.
    pub fn restore(&self, id: &str) -> Result<Restored, CheckpointError> {
        let _lock = lock(&self.store)?;
        let target = self.find(id)?;
        // A file of the target may be ignored by now; it is about to be
        // replaced, so it is kept as well.
        let wanted = files_of(&self.store, &target.tree)?;
        let now = self.store.exact_snapshot(&wanted)?;
        let safety = self.keep(SAFETY_LABEL, now)?;
        self.bring_back(&safety, &target)
            .map_err(|source| CheckpointError::RestoreStopped {
                safety: safety.id.clone(),
                source: Box::new(source),
            })
            .map(|(changes, left_alone)| Restored {
                safety,
                changes,
                left_alone,
            })
    }

    fn bring_back(
        &self,
        safety: &Checkpoint,
        target: &Checkpoint,
    ) -> Result<(Vec<FileChange>, Vec<String>), CheckpointError> {
        let changes = self.changes(&safety.tree, &target.tree)?;
        let mut replacer = Replacer {
            root: &self.store.project,
            objects: Objects::of(&self.store.git())?,
        };
        let mut done = Vec::new();
        let mut left_alone = Vec::new();
        // Removing comes first: a folder may stand where a file goes, and
        // where letter case does not count `A` and `a` are one file.
        let (removed, written): (Vec<_>, Vec<_>) = changes
            .iter()
            .partition(|change| change.kind == ChangeKind::Removed);
        for change in removed.into_iter().chain(written) {
            if replacer.apply(change)? {
                done.push(FileChange::from(change));
            } else {
                left_alone.push(change.path.clone());
            }
        }
        done.sort_by(|a, b| a.path.cmp(&b.path));
        left_alone.sort_unstable();
        Ok((done, left_alone))
    }
}

struct Replacer<'a> {
    root: &'a Path,
    objects: Objects,
}

impl Replacer<'_> {
    /// Makes one file what the checkpoint says; `false` when it may not be
    /// touched.
    fn apply(&mut self, change: &Change) -> Result<bool, CheckpointError> {
        let Some(path) = below(self.root, &change.path).filter(|_| !is_secret(&change.path)) else {
            return Ok(false);
        };
        if !self.is_reached_by_folders(&path)? {
            return Ok(false);
        }
        let found = look(&path).map_err(CheckpointError::at(&path))?;
        match (change.kind, found) {
            (ChangeKind::Removed, None) => return Ok(true),
            (ChangeKind::Added, None) => {}
            // The copy has nothing of what is here.
            (ChangeKind::Added, Some(_)) => return Ok(false),
            (_, None) => return Err(CheckpointError::ChangedMeanwhile { path }),
            (_, Some(found)) if !found.is_file() || is_link(&found) => return Ok(false),
            (_, Some(_)) => self.check_copy(&path, &change.old_id)?,
        }
        if change.kind == ChangeKind::Removed {
            fs::remove_file(&path).map_err(CheckpointError::at(&path))?;
            self.remove_empty_folders(&path);
        } else {
            let content = self.objects.content(&change.new_id)?;
            write_whole(&path, &content, &change.new_mode).map_err(CheckpointError::at(&path))?;
        }
        Ok(true)
    }

    /// Whether every folder between the project and `path` is a folder or
    /// not there yet. A link would lead the write out of the project.
    fn is_reached_by_folders(&self, path: &Path) -> Result<bool, CheckpointError> {
        let folders = path.ancestors().skip(1);
        for folder in folders.take_while(|folder| *folder != self.root) {
            let found = look(folder).map_err(CheckpointError::at(folder))?;
            if found.is_some_and(|found| !found.is_dir() || is_link(&found)) {
                return Ok(false);
            }
        }
        Ok(true)
    }

    /// Fails unless the safety checkpoint has exactly what the file holds.
    fn check_copy(&mut self, path: &Path, copy_id: &str) -> Result<(), CheckpointError> {
        let copy = self.objects.content(copy_id)?;
        let present = fs::read(path).map_err(CheckpointError::at(path))?;
        if present == copy {
            Ok(())
        } else {
            Err(CheckpointError::ChangedMeanwhile {
                path: path.to_path_buf(),
            })
        }
    }

    /// Removes the folders that held only `path`, as git would.
    fn remove_empty_folders(&self, path: &Path) {
        for folder in path.ancestors().skip(1) {
            // The system refuses to remove a folder that holds anything.
            if folder == self.root || fs::remove_dir(folder).is_err() {
                break;
            }
        }
    }
}

/// Writes a file beside `path` and puts it in its place, so that the file
/// is never half written and a link made meanwhile is replaced, not
/// followed.
fn write_whole(path: &Path, content: &[u8], mode: &str) -> io::Result<()> {
    let folder = path.parent().unwrap_or(path);
    fs::create_dir_all(folder)?;
    let unfinished = folder.join(format!(".phoenix-restore-{}.tmp", process::id()));
    // From here on the file is ours to remove.
    let mut file = File::create_new(&unfinished)?;
    let written = file.write_all(content);
    drop(file);
    let placed = written
        .and_then(|()| set_mode(&unfinished, path, mode))
        .and_then(|()| fs::rename(&unfinished, path));
    if placed.is_err() {
        let _ = fs::remove_file(&unfinished);
    }
    placed
}

/// The checkpoint knows only whether a file can be run; the rest of its
/// permissions are those of the file it replaces.
#[cfg(unix)]
fn set_mode(file: &Path, replaced: &Path, mode: &str) -> io::Result<()> {
    use std::os::unix::fs::PermissionsExt;
    const RUNNABLE: &str = "100755";
    const ANYONE_RUNS: u32 = 0o111;
    let like = if look(replaced)?.is_some() {
        replaced
    } else {
        file
    };
    let bits = fs::metadata(like)?.permissions().mode();
    let bits = if mode == RUNNABLE {
        // Whoever may read it may run it.
        bits | ((bits & 0o444) >> 2)
    } else {
        bits & !ANYONE_RUNS
    };
    fs::set_permissions(file, fs::Permissions::from_mode(bits))
}

#[cfg(not(unix))]
fn set_mode(_file: &Path, _replaced: &Path, _mode: &str) -> io::Result<()> {
    Ok(())
}
