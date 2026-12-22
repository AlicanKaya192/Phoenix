//! Where a folder stands in its repository.

use crate::files::true_path;
use crate::git::{Git, GitError};
use std::path::{Path, PathBuf};

const DETACHED: &str = "HEAD";

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Head {
    /// The root of the repository or worktree the folder is in.
    pub root: PathBuf,
    /// `None` on a loose commit.
    pub branch: Option<String>,
    /// Whether there is a commit to start from.
    pub has_commit: bool,
}

/// The repository around `folder`; `None` when there is none.
pub fn head(folder: &Path) -> Result<Option<Head>, GitError> {
    let git = Git::in_folder(folder)?;
    let root = match git.line(&["rev-parse", "--show-toplevel"]) {
        Ok(root) => root,
        Err(GitError::Failed { .. }) => return Ok(None),
        Err(error) => return Err(error),
    };
    let Ok(root) = true_path(Path::new(&root)) else {
        return Ok(None);
    };
    let has_commit = git.commit(DETACHED)?.is_some();
    // Answers for a branch without a commit too, unlike `rev-parse`.
    let branch = git.ask(&["symbolic-ref", "--quiet", "--short", DETACHED])?;
    Ok(Some(Head {
        root,
        branch,
        has_commit,
    }))
}
