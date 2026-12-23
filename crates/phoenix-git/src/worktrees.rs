//! A worktree per agent, in `.wt/` at the root of the repository.

use crate::checkpoints::{Checkpoint, CheckpointError};
use crate::files::{hold_lock, is_link, linked_folders, look, true_path};
use crate::git::{Git, GitError, fields};
use crate::secrets::is_secret;
use std::fs::{self, File};
use std::io::{self, Write};
use std::path::{Component, Path, PathBuf};

const POOL: &str = ".wt";
/// The line that keeps the pool out of `git status`, in a file that is the
/// user's alone and never committed.
const EXCLUDED_POOL: &str = "/.wt/";
const LOCK: &str = ".lock";
/// Where a worktree's base is noted: beside git's own notes on it, so that
/// it goes when the worktree goes.
const BASE_NOTE: &str = "phoenix-base";
pub(crate) const BRANCHES: &str = "refs/heads/";
/// Leaves room below the 260 characters many Windows programs allow.
const MAX_FOLDER_NAME: usize = 40;
const NAMELESS: &str = "worktree";
/// Names Windows keeps for devices, with or without an ending.
const DEVICES: &[&str] = &["con", "prn", "aux", "nul"];
const NUMBERED_DEVICES: &[&str] = &["com", "lpt"];

/// The repository a worktree of Phoenix's belongs to; any other root is its
/// own.
pub fn repository_of(root: &Path) -> &Path {
    root.parent()
        .filter(|pool| pool.ends_with(POOL))
        .and_then(Path::parent)
        .unwrap_or(root)
}

#[derive(Debug, thiserror::Error)]
pub enum WorktreeError {
    #[error("{path} is not the root of a git repository", path = path.display())]
    NotARepository { path: PathBuf },
    #[error("{branch:?} cannot be the name of a branch")]
    InvalidBranch { branch: String },
    #[error("{base:?} is no commit of this repository")]
    UnknownBase { base: String },
    #[error("the branch is already open in {path}", path = path.display())]
    BranchInUse { path: PathBuf },
    #[error("{path} is not a worktree Phoenix opened", path = path.display())]
    NotOurs { path: PathBuf },
    #[error("{path} is no longer a working worktree", path = path.display())]
    Broken { path: PathBuf },
    #[error("the worktree has {changes} unsaved changes")]
    Dirty { changes: usize },
    #[error("the worktree has files no checkpoint holds: {}", paths.join(", "))]
    Unsaved { paths: Vec<String> },
    /// Git on Windows walks through a junction as through a folder and
    /// would delete what it points at.
    #[error("the worktree has links to other folders: {paths:?}")]
    LinkedFolders { paths: Vec<PathBuf> },
    #[error("the worktree is on commits that no branch holds")]
    LooseCommits,
    #[error("the worktree is not what the checkpoint holds any more")]
    CheckpointOutdated,
    #[error(transparent)]
    Checkpoint(#[from] CheckpointError),
    #[error(transparent)]
    Git(#[from] GitError),
    #[error(transparent)]
    Io(#[from] io::Error),
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Worktree {
    pub branch: String,
    pub path: PathBuf,
}

/// What the list shows of one worktree.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct WorktreeState {
    /// The branch it is on now; `None` on a loose commit.
    pub branch: Option<String>,
    pub path: PathBuf,
    /// What it was opened from: a branch, or the id of a commit.
    pub base: Option<String>,
    /// Files changed and not committed, new ones included; `None` when
    /// git cannot read the worktree.
    pub changes: Option<usize>,
    /// Commits it has and the base does not.
    pub ahead: Option<u32>,
    /// Commits the base has and it does not.
    pub behind: Option<u32>,
}

/// The worktrees Phoenix opens in one repository.
#[derive(Debug, Clone)]
pub struct WorktreePool {
    root: PathBuf,
    /// The repository's own folder, shared by all its worktrees.
    common_dir: PathBuf,
}

/// One entry of `git worktree list`.
pub(crate) struct Entry {
    pub path: PathBuf,
    pub branch: Option<String>,
}

impl WorktreePool {
    pub fn new(repo_root: &Path) -> Result<Self, WorktreeError> {
        let not_a_repository = || WorktreeError::NotARepository {
            path: repo_root.to_path_buf(),
        };
        let root = true_path(repo_root).map_err(|_| not_a_repository())?;
        let git = Git::in_folder(&root)?;
        let find = |what| match git.line(&["rev-parse", "--path-format=absolute", what]) {
            Ok(path) => true_path(Path::new(&path)).map_err(|_| not_a_repository()),
            Err(GitError::Failed { .. }) => Err(not_a_repository()),
            Err(error) => Err(error.into()),
        };
        if find("--show-toplevel")? != root {
            return Err(not_a_repository());
        }
        let common_dir = find("--git-common-dir")?;
        Ok(Self { root, common_dir })
    }

    /// The worktree of `branch`, opened if it is not. A branch that does
    /// not exist starts at `base`; one that does stays where it is.
    pub fn open(&self, branch: &str, base: &str) -> Result<Worktree, WorktreeError> {
        let git = Git::in_folder(&self.root)?;
        check_branch(&git, branch)?;
        let start = git
            .commit(base)?
            .ok_or_else(|| WorktreeError::UnknownBase {
                base: base.to_owned(),
            })?;
        let _lock = self.lock()?;
        self.exclude_pool()?;
        let entries = entries(&git)?;
        let open = entries
            .iter()
            .find(|entry| entry.branch.as_deref() == Some(branch));
        if let Some(entry) = open {
            let Some(path) = self.ours(&entry.path) else {
                return Err(WorktreeError::BranchInUse {
                    path: entry.path.clone(),
                });
            };
            if look(&path)?.is_some() {
                self.finish(&git, &path, base, start)?;
                return Ok(worktree(branch, path));
            }
            // Its folder was deleted; git still has notes on it.
            git.run(&["worktree", "remove", "--", &argument(&path)])?;
        }

        let path = self.free_path(branch, &entries)?;
        let argument = argument(&path);
        let reference = format!("{BRANCHES}{branch}");
        let exists = git
            .ask(&["show-ref", "--verify", "--quiet", &reference])?
            .is_some();
        // The files come in a second step: only inside the worktree are
        // the settings known that hold for its branch.
        let add = ["worktree", "add", "--quiet", "--no-checkout"];
        let what = if exists {
            vec!["--", &argument, branch]
        } else {
            vec!["--no-track", "-b", branch, "--", &argument, &start]
        };
        git.run(&[&add[..], &what].concat())?;
        self.finish(&git, &path, base, start)?;
        Ok(worktree(branch, path))
    }

    /// The folder a worktree of a new `branch` would get now.
    pub fn folder_for(&self, branch: &str) -> Result<PathBuf, WorktreeError> {
        self.free_path(branch, &entries(&Git::in_folder(&self.root)?)?)
    }

    /// The worktrees of the pool.
    pub fn list(&self) -> Result<Vec<WorktreeState>, WorktreeError> {
        let git = Git::in_folder(&self.root)?;
        let mut states = Vec::new();
        for entry in entries(&git)? {
            let Some(path) = self.ours(&entry.path) else {
                continue;
            };
            if look(&path)?.is_none() {
                continue;
            }
            states.push(match self.state(&path, entry.branch.clone()) {
                Err(WorktreeError::Broken { .. }) => WorktreeState {
                    branch: entry.branch,
                    path,
                    base: None,
                    changes: None,
                    ahead: None,
                    behind: None,
                },
                state => state?,
            });
        }
        Ok(states)
    }

    /// Removes a worktree of the pool that has nothing unsaved. Its branch
    /// stays. Files that are ignored, other than keys, go with it.
    pub fn remove(&self, path: &Path) -> Result<(), WorktreeError> {
        let _lock = self.lock()?;
        let (path, inside) = self.removable(path)?;
        let changes = changed_files(&inside)?.len();
        if changes > 0 {
            return Err(WorktreeError::Dirty { changes });
        }
        self.take_away(&path, &["worktree", "remove"])
    }

    /// Takes back an `open` nobody has worked in: the worktree and, unless it
    /// has commits of its own, the branch.
    pub fn close_unused(&self, worktree: &Worktree) -> Result<(), WorktreeError> {
        self.remove(&worktree.path)?;
        let delete = ["branch", "--quiet", "-d", "--", &worktree.branch];
        Git::in_folder(&self.root)?.run(&delete)?;
        Ok(())
    }

    /// Removes a worktree with unsaved changes, if `checkpoint` has every
    /// one of them as it is now. A staged version of a file that differs
    /// from the file itself is not kept.
    pub fn remove_after_checkpoint(
        &self,
        path: &Path,
        checkpoint: &Checkpoint,
    ) -> Result<(), WorktreeError> {
        let _lock = self.lock()?;
        let (path, inside) = self.removable(path)?;
        let saved = checkpoint
            .files_if_still_in(&path)?
            .ok_or(WorktreeError::CheckpointOutdated)?;
        let mut lost = Vec::new();
        for name in changed_files(&inside)? {
            // A file that is gone is a change too, and leaves nothing.
            if !saved.contains(&name) && look(&path.join(&name))?.is_some() {
                lost.push(name);
            }
        }
        if !lost.is_empty() {
            return Err(WorktreeError::Unsaved { paths: lost });
        }
        self.take_away(&path, &["worktree", "remove", "--force"])
    }

    fn take_away(&self, path: &Path, command: &[&str]) -> Result<(), WorktreeError> {
        let argument = argument(path);
        Git::in_folder(&self.root)?.run(&[command, &["--", &argument]].concat())?;
        Ok(())
    }

    /// The worktree at `path` and git inside it, if removing it would lose
    /// nothing besides its unsaved changes.
    fn removable(&self, path: &Path) -> Result<(PathBuf, Git), WorktreeError> {
        let not_ours = || WorktreeError::NotOurs {
            path: path.to_path_buf(),
        };
        let is_direct = path.is_absolute()
            && !path
                .components()
                .any(|part| matches!(part, Component::ParentDir));
        if !is_direct {
            return Err(not_ours());
        }
        let entry = entries(&Git::in_folder(&self.root)?)?
            .into_iter()
            .find(|entry| self.ours(&entry.path).as_deref() == Some(path))
            .ok_or_else(not_ours)?;
        // The list only says where a worktree was made; what stands there
        // now may be a link to somewhere else.
        let is_folder = look(path)?.is_some_and(|found| found.is_dir() && !is_link(&found));
        if !is_folder || true_path(path)? != path {
            return Err(not_ours());
        }
        let (inside, _) = self.inside(path)?;
        if cfg!(windows) {
            let links = linked_folders(path)?;
            if !links.is_empty() {
                return Err(WorktreeError::LinkedFolders { paths: links });
            }
        }
        let unsaved = kept_nowhere(&inside, path)?;
        if !unsaved.is_empty() {
            return Err(WorktreeError::Unsaved { paths: unsaved });
        }
        if entry.branch.is_none() {
            let held = inside.line(&["for-each-ref", "--count=1", "--contains=HEAD"])?;
            if held.is_empty() {
                return Err(WorktreeError::LooseCommits);
            }
        }
        Ok((path.to_path_buf(), inside))
    }

    fn state(&self, path: &Path, branch: Option<String>) -> Result<WorktreeState, WorktreeError> {
        let (inside, notes) = self.inside(path)?;
        let changes = changed_files(&inside)?.len();
        let base = fs::read_to_string(notes.join(BASE_NOTE)).ok();
        let start = match &base {
            Some(base) => inside.commit(base)?,
            None => None,
        };
        let distance = match start {
            Some(start) if inside.commit("HEAD")?.is_some() => {
                let range = format!("{start}...HEAD");
                let counts = inside.line(&["rev-list", "--left-right", "--count", &range])?;
                counts
                    .split_once('\t')
                    .map(|(behind, ahead)| (ahead.trim().parse().ok(), behind.trim().parse().ok()))
            }
            _ => None,
        };
        let (ahead, behind) = distance.unwrap_or_default();
        Ok(WorktreeState {
            branch,
            path: path.to_path_buf(),
            base: base.map(|base| base.strip_prefix(BRANCHES).unwrap_or(&base).to_owned()),
            changes: Some(changes),
            ahead,
            behind,
        })
    }

    fn inside(&self, path: &Path) -> Result<(Git, PathBuf), WorktreeError> {
        inside(&self.common_dir, path)
    }

    /// Puts the files in a new worktree and notes its base. The note comes
    /// last: until it is there nobody has worked here, and once it is an
    /// agent may have, so nothing is written.
    fn finish(
        &self,
        git: &Git,
        path: &Path,
        base: &str,
        start: String,
    ) -> Result<(), WorktreeError> {
        let (inside, notes) = self.inside(path)?;
        let note = notes.join(BASE_NOTE);
        if look(&note)?.is_some() {
            return Ok(());
        }
        // Git writes the index last, so with one the files are there.
        if look(&notes.join("index"))?.is_none() {
            inside.run(&["reset", "--hard", "--quiet"])?;
        }
        fs::write(note, lasting_name(git, base, start)?)?;
        Ok(())
    }

    /// The path of a worktree directly in the pool, written our way; git
    /// writes the same path with other separators.
    fn ours(&self, path: &Path) -> Option<PathBuf> {
        let parent = true_path(path.parent()?).ok()?;
        (parent == self.pool()).then(|| parent.join(path.file_name().unwrap_or_default()))
    }

    fn pool(&self) -> PathBuf {
        self.root.join(POOL)
    }

    /// Makes the pool's folder if needed and keeps other threads and
    /// processes out of it.
    fn lock(&self) -> Result<File, WorktreeError> {
        let pool = self.pool();
        match fs::create_dir(&pool) {
            Err(error) if error.kind() != io::ErrorKind::AlreadyExists => return Err(error.into()),
            _ => {}
        }
        if look(&pool)?.is_none_or(|found| !found.is_dir() || is_link(&found)) {
            return Err(WorktreeError::NotOurs { path: pool });
        }
        Ok(hold_lock(&pool.join(LOCK))?)
    }

    fn exclude_pool(&self) -> Result<(), WorktreeError> {
        let info = self.common_dir.join("info");
        let exclude = info.join("exclude");
        let text = match fs::read(&exclude) {
            Ok(text) => text,
            Err(error) if error.kind() == io::ErrorKind::NotFound => Vec::new(),
            Err(error) => return Err(error.into()),
        };
        let mut lines = text.split(|byte| *byte == b'\n');
        if lines.any(|line| line.trim_ascii_end() == EXCLUDED_POOL.as_bytes()) {
            return Ok(());
        }
        let needs_newline = text.last().is_some_and(|byte| *byte != b'\n');
        let line = format!("{}{EXCLUDED_POOL}\n", if needs_newline { "\n" } else { "" });
        fs::create_dir_all(&info)?;
        File::options()
            .create(true)
            .append(true)
            .open(&exclude)?
            .write_all(line.as_bytes())?;
        Ok(())
    }

    /// A folder for `branch` that neither the disk nor git's list has.
    fn free_path(&self, branch: &str, entries: &[Entry]) -> Result<PathBuf, WorktreeError> {
        let name = folder_name(branch);
        let is_listed = |candidate: &str| {
            entries
                .iter()
                .filter_map(|entry| self.ours(&entry.path))
                .any(|path| {
                    path.file_name()
                        .is_some_and(|name| name.eq_ignore_ascii_case(candidate))
                })
        };
        let mut candidate = name.clone();
        let mut round = 1;
        while is_listed(&candidate) || look(&self.pool().join(&candidate))?.is_some() {
            round += 1;
            candidate = format!("{name}-{round}");
        }
        Ok(self.pool().join(candidate))
    }
}

/// Git inside a worktree of the repository at `common_dir`, and the folder
/// of git's notes on it. Without its link to the repository git would answer
/// for the repository around it instead, or for one an agent put there.
pub(crate) fn inside(common_dir: &Path, path: &Path) -> Result<(Git, PathBuf), WorktreeError> {
    let git = Git::in_folder(path)?;
    let notes = git
        .line(&["rev-parse", "--absolute-git-dir"])
        .ok()
        .and_then(|notes| true_path(Path::new(&notes)).ok())
        .filter(|notes| notes.parent() == Some(&common_dir.join("worktrees")))
        .ok_or_else(|| WorktreeError::Broken {
            path: path.to_path_buf(),
        })?;
    Ok((git, notes))
}

/// Every worktree of the repository, its own folder first.
pub(crate) fn entries(git: &Git) -> Result<Vec<Entry>, GitError> {
    let output = git.run(&["worktree", "list", "--porcelain", "-z"])?;
    let mut entries: Vec<Entry> = Vec::new();
    for line in fields(&output) {
        if let Some(path) = line.strip_prefix("worktree ") {
            entries.push(Entry {
                path: PathBuf::from(path),
                branch: None,
            });
        } else if let Some(reference) = line.strip_prefix("branch ")
            && let Some(entry) = entries.last_mut()
        {
            let branch = reference.strip_prefix(BRANCHES).unwrap_or(reference);
            entry.branch = Some(branch.to_owned());
        }
    }
    Ok(entries)
}

fn worktree(branch: &str, path: PathBuf) -> Worktree {
    Worktree {
        branch: branch.to_owned(),
        path,
    }
}

/// How a worktree is named to git, seen from the root. The `./` keeps git
/// from taking it for the end of another worktree's path.
fn argument(path: &Path) -> String {
    let name = path.file_name().unwrap_or_default().to_string_lossy();
    format!("./{POOL}/{name}")
}

/// Git also reads names such as `@{-1}` here, and answers with the branch
/// they stand for.
pub(crate) fn is_branch_name(git: &Git, branch: &str) -> bool {
    !branch.starts_with('-')
        && matches!(
            git.line(&["check-ref-format", "--branch", branch]),
            Ok(name) if name == branch
        )
}

fn check_branch(git: &Git, branch: &str) -> Result<(), WorktreeError> {
    if is_branch_name(git, branch) {
        Ok(())
    } else {
        Err(WorktreeError::InvalidBranch {
            branch: branch.to_owned(),
        })
    }
}

/// `base` as a name that means the same inside the worktree, where `HEAD`
/// is another; the id of its commit when it is no branch or tag.
fn lasting_name(git: &Git, base: &str, commit: String) -> Result<String, GitError> {
    let name = git.line(&["rev-parse", "--symbolic-full-name", base])?;
    Ok(if name.starts_with("refs/") {
        name
    } else {
        commit
    })
}

/// The files `git status` would name. Changes inside a submodule are not
/// looked for: `kept_nowhere` stops those worktrees.
pub(crate) fn changed_files(inside: &Git) -> Result<Vec<String>, GitError> {
    let output = inside.run(&[
        "status",
        "--porcelain=v1",
        "-z",
        "--untracked-files=all",
        "--no-renames",
        "--ignore-submodules=dirty",
    ])?;
    // Two letters and a space come before each path.
    Ok(fields(&output)
        .iter()
        .filter_map(|line| line.get(3..).map(str::to_owned))
        .collect())
}

/// What `git status` is silent about and removing the worktree would lose
/// for good: ignored files of keys, and submodules, whose commits are kept
/// with the worktree.
pub(crate) fn kept_nowhere(inside: &Git, path: &Path) -> Result<Vec<String>, WorktreeError> {
    let ignored = inside.run(&[
        "ls-files",
        "--others",
        "--ignored",
        "--exclude-standard",
        "--directory",
        "-z",
    ])?;
    let mut found: Vec<String> = fields(&ignored)
        .into_iter()
        .filter(|name| !name.ends_with('/') && is_secret(name))
        .collect();
    const SUBMODULE: &str = "160000 ";
    for entry in fields(&inside.run(&["ls-files", "--stage", "-z"])?) {
        if let Some((_, name)) = entry.split_once('\t')
            && entry.starts_with(SUBMODULE)
            && look(&path.join(name).join(".git"))?.is_some()
        {
            found.push(name.to_owned());
        }
    }
    Ok(found)
}

/// A folder name from the last part of a branch name, in characters every
/// system and program takes.
fn folder_name(branch: &str) -> String {
    let last = branch.rsplit('/').next().unwrap_or(branch);
    let mut name = String::new();
    for letter in last.chars() {
        if letter.is_ascii_alphanumeric() || "._-".contains(letter) {
            name.push(letter);
        } else if !name.ends_with('-') {
            name.push('-');
        }
    }
    name.truncate(MAX_FOLDER_NAME);
    let name = name.trim_matches(['.', '-']);
    if name.is_empty() {
        return NAMELESS.to_owned();
    }
    if is_device_name(name) {
        format!("wt-{name}")
    } else {
        name.to_owned()
    }
}

/// Whether Windows takes a file of this name for a device.
pub(crate) fn is_device_name(name: &str) -> bool {
    let stem = name.split('.').next().unwrap_or(name).to_ascii_lowercase();
    let is_numbered_device = NUMBERED_DEVICES.iter().any(|device| {
        stem.strip_prefix(device)
            .is_some_and(|number| number.len() == 1 && number.bytes().all(|c| c.is_ascii_digit()))
    });
    DEVICES.contains(&stem.as_str()) || is_numbered_device
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn folder_names_are_plain_and_recognisable() {
        for (branch, folder) in [
            ("fix/derse-don-konumu", "derse-don-konumu"),
            ("özellik/geri tuşu", "geri-tu-u"),
            ("a/...", "worktree"),
            ("ğü", "worktree"),
            ("x/v1.2.", "v1.2"),
            ("CON", "wt-CON"),
            ("lpt9.log", "wt-lpt9.log"),
            ("com10", "com10"),
            ("a:b*c?", "a-b-c"),
        ] {
            assert_eq!(folder_name(branch), folder, "{branch}");
        }
        assert_eq!(folder_name(&"x".repeat(300)).len(), MAX_FOLDER_NAME);
    }
}
