//! Names for branches that do not exist yet.

use crate::git::{Git, GitError, fields};
use crate::worktrees::{is_branch_name, is_device_name};
use std::iter;
use std::path::Path;

/// In bytes. A branch is a file below `.git`, and Windows programs take only
/// so long a path.
const LONGEST_NAME: usize = 120;
/// Git takes them in a name; Windows takes them in none of a file.
const NOT_IN_A_FILE_NAME: &[char] = &['<', '>', '|', '"'];
/// Far more numbers than one name is ever given.
const MOST_ROUNDS: u32 = 1_000;

/// Why no new branch can have a name.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum BranchProblem {
    Invalid,
    /// There is one of this name, or one whose name is in the way: git keeps
    /// `a/b` as a file in the folder `a`.
    Taken,
}

/// The branches a repository has.
pub struct Branches {
    git: Git,
    /// In lower case, as Windows and macOS see no difference.
    names: Vec<String>,
}

impl Branches {
    pub fn of(root: &Path) -> Result<Self, GitError> {
        let git = Git::in_folder(root)?;
        let listed = git.run(&[
            "for-each-ref",
            "--format=%(refname:lstrip=2)%00",
            "refs/heads",
        ])?;
        let names = fields(&listed)
            .iter()
            .map(|name| name.trim().to_lowercase())
            .filter(|name| !name.is_empty())
            .collect();
        Ok(Self { git, names })
    }

    /// Why there can be no new branch of this name; `None` when there can.
    pub fn problem_of(&self, name: &str) -> Option<BranchProblem> {
        let is_kept_by_every_system = name.len() <= LONGEST_NAME
            && !name.contains(NOT_IN_A_FILE_NAME)
            && name
                .split('/')
                .all(|part| !is_device_name(part) && !part.ends_with(['.', ' ']));
        if !is_kept_by_every_system || !is_branch_name(&self.git, name) {
            return Some(BranchProblem::Invalid);
        }
        self.is_taken(name).then_some(BranchProblem::Taken)
    }

    /// `name`, or with the first number behind it that is not taken.
    pub fn free_name(&self, name: &str) -> String {
        let numbered = (2..MOST_ROUNDS).map(|round| format!("{name}-{round}"));
        iter::once(name.to_owned())
            .chain(numbered)
            .find(|candidate| !self.is_taken(candidate))
            // Not even a number helps where another branch is in the way.
            .unwrap_or_else(|| name.to_owned())
    }

    fn is_taken(&self, name: &str) -> bool {
        let name = name.to_lowercase();
        let holds = |folder: &str, inside: &str| {
            inside
                .strip_prefix(folder)
                .is_some_and(|rest| rest.starts_with('/'))
        };
        self.names
            .iter()
            .any(|taken| *taken == name || holds(taken, &name) || holds(&name, taken))
    }
}
