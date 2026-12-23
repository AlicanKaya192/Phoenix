//! Merging branches where nobody works, and letting a branch have the result
//! once the user says so.
//!
//! A merge is made among git's objects, without any folder. To try one, its
//! files go into a worktree on a loose commit. Only [`MergeDesk::write`]
//! changes a branch or the user's own folder.

use crate::files::{is_link, look, true_path};
use crate::git::{Git, GitError, fields};
use crate::worktrees::{BRANCHES, WorktreeError, changed_files, entries, inside, kept_nowhere};
use std::collections::HashSet;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::thread;
use std::time::Duration;

/// Settings that could change what a merge is, or run a program for it: an
/// earlier answer to the same conflict, a signature, another object in the
/// place of the one that is named.
const PLAIN_MERGE: &[&str] = &["rerere.enabled=false", "commit.gpgSign=false", REAL_OBJECTS];
const REAL_OBJECTS: &str = "core.useReplaceRefs=false";
/// What git leaves in its folder while something of the user's is unfinished.
const UNFINISHED: &[&str] = &[
    "MERGE_HEAD",
    "CHERRY_PICK_HEAD",
    "REVERT_HEAD",
    "rebase-merge",
    "rebase-apply",
];
/// What a trial's folder is called once nothing in it is worth keeping.
const GONE: &str = "gone";
/// A program that has just ended may hold its files a moment longer.
const REMOVAL_TRIES: u32 = 20;
const REMOVAL_PAUSE: Duration = Duration::from_millis(100);

/// A branch and the commit it is on.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Tip {
    pub branch: String,
    pub commit: String,
    pub at_ms: u64,
}

/// What became of merging a branch into a commit.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Joined {
    /// The merge, as a commit no branch has.
    Commit(String),
    /// Everything of the branch was there already.
    Nothing,
    /// The files that conflict; none when the two share no history.
    Conflict(Vec<String>),
}

/// What became of giving the target its new commit.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Written {
    Done,
    /// The target is not on the commit it was expected on.
    Moved,
    /// Files in the user's folder that would be lost.
    Unsaved(Vec<String>),
    /// A merge or rebase of the user's is under way.
    Unfinished,
    /// The target is open in a worktree.
    OpenElsewhere(PathBuf),
}

/// The branches of one repository, to be merged.
#[derive(Debug, Clone)]
pub struct MergeDesk {
    root: PathBuf,
    common_dir: PathBuf,
}

impl MergeDesk {
    /// The repository `folder` is in, seen from its own folder even when
    /// `folder` is one of its worktrees. `None` when there is none, or it has
    /// no folder of its own.
    pub fn around(folder: &Path) -> Result<Option<Self>, GitError> {
        let git = Git::in_folder(folder)?;
        let common_dir =
            match git.line(&["rev-parse", "--path-format=absolute", "--git-common-dir"]) {
                Ok(path) => path,
                Err(GitError::Failed { .. }) => return Ok(None),
                Err(error) => return Err(error),
            };
        let first = entries(&git)?.into_iter().next();
        let (Some(first), Ok(common_dir)) = (first, true_path(Path::new(&common_dir))) else {
            return Ok(None);
        };
        let Ok(root) = true_path(&first.path) else {
            return Ok(None);
        };
        // A setting may say that the files are somewhere else.
        let top = Git::in_folder(&root)?.line(&["rev-parse", "--show-toplevel"]);
        let is_own = top.is_ok_and(|top| true_path(Path::new(&top)).is_ok_and(|top| top == root));
        Ok(is_own.then_some(Self { root, common_dir }))
    }

    pub fn root(&self) -> &Path {
        &self.root
    }

    /// The branch open in the project's own folder.
    pub fn open_branch(&self) -> Result<Option<String>, GitError> {
        self.git()?
            .ask(&["symbolic-ref", "--quiet", "--short", "HEAD"])
    }

    /// The commit a branch is on; `None` when there is no such branch.
    pub fn tip(&self, branch: &str) -> Result<Option<String>, GitError> {
        // Asked for by its whole name: `main~1` is a commit, but no branch.
        let tips = self.tips_of(&[branch.to_owned()])?;
        Ok(tips.into_iter().next().map(|tip| tip.commit))
    }

    /// The branches that have commits `target` has not, the newest first.
    pub fn unmerged(&self, target: &str) -> Result<Vec<Tip>, GitError> {
        let missing = format!("--no-merged={target}");
        self.tips(&["--sort=-committerdate", &missing, BRANCHES])
    }

    /// Where these branches are; one that is gone is left out.
    pub fn tips_of(&self, branches: &[String]) -> Result<Vec<Tip>, GitError> {
        if branches.is_empty() {
            return Ok(Vec::new());
        }
        let names: Vec<String> = branches.iter().map(|branch| reference(branch)).collect();
        let names: Vec<&str> = names.iter().map(String::as_str).collect();
        let mut tips = self.tips(&names)?;
        // `refs/heads/a` stands for `refs/heads/a/b` too.
        tips.retain(|tip| branches.contains(&tip.branch));
        Ok(tips)
    }

    fn tips(&self, what: &[&str]) -> Result<Vec<Tip>, GitError> {
        const COMMAND: &str = "for-each-ref";
        const FORMAT: &str = "--format=%(refname)%00%(objectname)%00%(committerdate:unix)%00";
        let output = self.git()?.run(&[&[COMMAND, FORMAT], what].concat())?;
        let fields = fields(&output);
        // Each line but the first begins with the end of the one before.
        let (lines, _) = fields.as_chunks();
        lines
            .iter()
            .map(|[name, commit, seconds]| {
                let branch = name.trim_start().strip_prefix(BRANCHES);
                let seconds = seconds.parse::<u64>().ok();
                branch
                    .zip(seconds)
                    .map(|(branch, seconds)| Tip {
                        branch: branch.to_owned(),
                        commit: commit.clone(),
                        at_ms: seconds.saturating_mul(1000),
                    })
                    .ok_or_else(|| GitError::not_understood(COMMAND))
            })
            .collect()
    }

    /// Whether `commit` has all of `other`.
    pub fn has(&self, commit: &str, other: &str) -> Result<bool, GitError> {
        self.git()?
            .answer(&["merge-base", "--is-ancestor", other, commit])
            .map(|(is_yes, _)| is_yes)
    }

    /// Merges the commit `tip` of `branch` into `onto`. A conflict is told,
    /// never settled.
    pub fn join(
        &self,
        onto: &str,
        branch: &str,
        tip: &str,
        target: &str,
    ) -> Result<Joined, GitError> {
        let git = self.git()?.with_an_author()?;
        if self.has(onto, tip)? {
            return Ok(Joined::Nothing);
        }
        if git.ask(&["merge-base", onto, tip])?.is_none() {
            return Ok(Joined::Conflict(Vec::new()));
        }
        let merge = [
            "merge-tree",
            "--write-tree",
            "--no-messages",
            "--name-only",
            "-z",
            onto,
            tip,
        ];
        let (is_clean, output) = git.answer(&merge)?;
        let mut answer = fields(&output).into_iter();
        let tree = answer
            .next()
            .ok_or_else(|| GitError::not_understood(merge[0]))?;
        if !is_clean {
            let mut files: Vec<String> = answer.collect();
            files.dedup();
            return Ok(Joined::Conflict(files));
        }
        let message = format!("Merge branch '{branch}' into {target}");
        let commit = ["commit-tree", &tree, "-p", onto, "-p", tip, "-m", &message];
        git.line(&commit).map(Joined::Commit)
    }

    /// Puts the files of `commit` into a new worktree at `path`, on no
    /// branch.
    pub fn open_trial(&self, path: &Path, commit: &str) -> Result<(), WorktreeError> {
        let name = path.to_string_lossy();
        let add = [
            "worktree",
            "add",
            "--quiet",
            "--detach",
            "--no-checkout",
            "--",
            &name,
            commit,
        ];
        self.git()?.run(&add)?;
        // Only inside are the settings known that hold there.
        let (inside, _) = inside(&self.common_dir, path)?;
        let inside = inside.with_setting(REAL_OBJECTS);
        inside.run(&["reset", "--hard", "--quiet"])?;
        Ok(())
    }

    /// Takes a worktree of `open_trial` away, unless something in it is kept
    /// nowhere else: a change, a file git does not ignore, a commit of its
    /// own. Answers whether it is gone.
    pub fn close_trial(&self, path: &Path, commit: &str) -> Result<bool, WorktreeError> {
        let git = self.git()?;
        let Some(found) = look(path)? else {
            // The user removed it; git still has its notes.
            if entries(&git)?
                .iter()
                .skip(1)
                .any(|entry| entry.path == path)
            {
                git.run(&["worktree", "remove", "--", &path.to_string_lossy()])?;
            }
            return Ok(true);
        };
        let is_listed = entries(&git)?.iter().skip(1).any(|entry| {
            entry.branch.is_none() && true_path(&entry.path).is_ok_and(|listed| listed == path)
        });
        if !is_listed || !found.is_dir() || is_link(&found) || true_path(path)? != path {
            return Ok(false);
        }
        let (inside, _) = inside(&self.common_dir, path)?;
        let inside = inside.with_setting(REAL_OBJECTS);
        let is_untouched = inside.commit("HEAD")?.as_deref() == Some(commit)
            && changed_files(&inside)?.is_empty()
            && kept_nowhere(&inside, path)?.is_empty();
        if !is_untouched {
            return Ok(false);
        }
        // Under its new name it can be removed later, should a program still
        // hold one of its files; half of it left would look like work.
        let gone = path.with_extension(GONE);
        if !patiently(|| fs::rename(path, &gone)) {
            return Ok(false);
        }
        git.run(&["worktree", "remove", "--", &path.to_string_lossy()])?;
        patiently(|| remove_folder(&gone));
        Ok(true)
    }

    /// Gives `target` the commit `to`, only if it is on `from` until that
    /// very moment and `to` has all of it. Where the target is open in the
    /// project's folder the files follow; nothing unsaved there is touched.
    pub fn write(&self, target: &str, from: &str, to: &str) -> Result<Written, GitError> {
        let git = self.git()?;
        let name = reference(target);
        // A name that stands for another branch would move that one.
        let is_alias = git.ask(&["symbolic-ref", "--quiet", &name])?.is_some();
        if is_alias || self.tip(target)?.as_deref() != Some(from) || !self.has(to, from)? {
            return Ok(Written::Moved);
        }
        if self.is_unfinished(&git)? {
            return Ok(Written::Unfinished);
        }
        let move_branch = |new: &str, old: &str| {
            let update = ["update-ref", "-m", "merge queue", &name, new, old];
            git.run(&update).map(|_| ())
        };
        let mut open = Vec::new();
        for entry in entries(&git)? {
            if entry.branch.as_deref() == Some(target) {
                open.push(true_path(&entry.path).unwrap_or(entry.path));
            }
        }
        if let Some(elsewhere) = open.iter().find(|path| **path != self.root) {
            return Ok(Written::OpenElsewhere(elsewhere.clone()));
        }
        let has_files = !open.is_empty();
        let follow = |dry: &[&str]| {
            let read = [&["read-tree", "-m", "-u"], dry, &[from, to]].concat();
            git.run(&read).map(|_| ())
        };
        if has_files {
            let mut lost = changed_files(&git)?;
            lost.extend(self.in_the_way(&git, from, to)?);
            if !lost.is_empty() {
                return Ok(Written::Unsaved(lost));
            }
            // Files that were only touched count as changed until it is run.
            git.run(&["update-index", "-q", "--refresh"])?;
            follow(&["-n"])?;
        }
        if let Err(error) = move_branch(to, from) {
            let has_moved = self.tip(target)?.as_deref() != Some(from);
            return if has_moved {
                Ok(Written::Moved)
            } else {
                Err(error)
            };
        }
        if has_files && let Err(error) = follow(&[]) {
            move_branch(from, to)?;
            return Err(error);
        }
        Ok(Written::Done)
    }

    fn is_unfinished(&self, git: &Git) -> Result<bool, GitError> {
        let notes = git.line(&["rev-parse", "--absolute-git-dir"])?;
        Ok(UNFINISHED
            .iter()
            .any(|name| Path::new(&notes).join(name).exists()))
    }

    /// Files git ignores or knows nothing of that stand where the new commit
    /// has files; git itself would write over the ignored ones.
    fn in_the_way(&self, git: &Git, from: &str, to: &str) -> Result<Vec<String>, GitError> {
        let differing = |filter: &str| {
            let list = [
                "diff-tree",
                "-r",
                "-z",
                "--name-only",
                "--no-renames",
                filter,
                from,
                to,
            ];
            git.run(&list).map(|output| fields(&output))
        };
        let removed: HashSet<String> = differing("--diff-filter=D")?.into_iter().collect();
        let stands_there = |name: &str| {
            let mut above = Path::new(name).ancestors().skip(1);
            // A file in the place of one of its folders.
            let file_above = above.find(|part| {
                !part.as_os_str().is_empty()
                    && look(&self.root.join(part))
                        .is_ok_and(|found| found.is_some_and(|found| !found.is_dir()))
            });
            match file_above {
                Some(file) => !removed.contains(&file.to_string_lossy().replace('\\', "/")),
                None => look(&self.root.join(name)).is_ok_and(|found| found.is_some()),
            }
        };
        let mut added = differing("--diff-filter=A")?;
        added.retain(|name| stands_there(name));
        Ok(added)
    }

    /// Git in the project's folder. What the settings of the repository name
    /// is switched off anew for each piece of work.
    fn git(&self) -> Result<Git, GitError> {
        let git = Git::in_folder(&self.root)?;
        Ok(PLAIN_MERGE
            .iter()
            .fold(git, |git, setting| git.with_setting(setting)))
    }
}

/// Finishes the removal of trials that were given up already.
pub fn clear_gone_trials(folder: &Path) -> io::Result<()> {
    if look(folder)?.is_none() {
        return Ok(());
    }
    for entry in fs::read_dir(folder)? {
        let path = entry?.path();
        if path.extension().is_some_and(|extension| extension == GONE) {
            remove_folder(&path)?;
        }
    }
    Ok(())
}

/// A link inside is removed itself; what it leads to stays.
fn remove_folder(path: &Path) -> io::Result<()> {
    match fs::remove_dir_all(path) {
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(()),
        outcome => outcome,
    }
}

/// Whether `step` worked, tried again for a while.
fn patiently(step: impl Fn() -> io::Result<()>) -> bool {
    (0..REMOVAL_TRIES).any(|round| {
        if round > 0 {
            thread::sleep(REMOVAL_PAUSE);
        }
        step().is_ok()
    })
}

fn reference(branch: &str) -> String {
    format!("{BRANCHES}{branch}")
}
