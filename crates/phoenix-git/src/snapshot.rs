//! Taking the files of a project folder into a repository of Phoenix's
//! own, content untouched, without git ever writing to the project.

use crate::checkpoints::CheckpointError;
use crate::files::{below, is_link, look, true_path};
use crate::git::{Git, GitError, fields};
use crate::secrets::is_secret;
use std::collections::{BTreeSet, HashMap, HashSet};
use std::fs::{self, File};
use std::path::{Path, PathBuf};

/// Files larger than this stay out of checkpoints.
pub const MAX_FILE_BYTES: u64 = 10 * 1024 * 1024;

/// Where Phoenix keeps the worktrees of a repository.
const WORKTREES: &str = ".wt/";
/// Wins over every `.gitattributes` in the project: no line ends are
/// changed, no keyword is filled in and no filter is looked for.
const RAW_CONTENT: &str = "* -text -eol -crlf -filter -ident -working-tree-encoding\n";
/// From this many new files on they are stored together: a file for each
/// takes several times as long, most of all on Windows.
const BULK: usize = 200;
/// Git stores every file above this size in one pack.
const ALL_IN_ONE_FILE: &str = "core.bigFileThreshold=1";
const INDEX: &str = "index";
/// An index that starts empty, so that every file is read again.
const FRESH_INDEX: &str = "index.fresh";
/// An index that is never there: to it every file is new.
const NO_INDEX: &str = "index.none";

/// A file that is not in a checkpoint. Only its name is kept.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Skipped {
    /// Below the project folder, with `/` between folders.
    pub path: String,
    pub reason: SkipReason,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SkipReason {
    /// It holds keys or passwords by its name.
    Secret,
    /// It is larger than `MAX_FILE_BYTES`.
    TooLarge,
    /// It is a link, or lies behind one.
    Link,
    /// It is a repository of its own.
    Repository,
    /// It could not be read, for example because a program holds it.
    Unreadable,
}

/// A repository of Phoenix's own and the project folder it keeps.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Store {
    pub dir: PathBuf,
    pub project: PathBuf,
}

pub(crate) struct Snapshot {
    /// The id of the tree of the files.
    pub tree: String,
    pub skipped: Vec<Skipped>,
}

impl Store {
    /// Makes the repository if it is not there. Doing it again after a
    /// start that was cut short is safe.
    pub fn prepare(&self) -> Result<(), CheckpointError> {
        let attributes = self.dir.join("info/attributes");
        // Written last, so with all of it in place the rest is there too.
        if fs::read(&attributes).is_ok_and(|written| written == RAW_CONTENT.as_bytes()) {
            return Ok(());
        }
        Git::without_settings(&self.dir).run(&["init", "--quiet", "--bare", "--template="])?;
        let info = self.dir.join("info");
        fs::create_dir_all(&info).map_err(CheckpointError::at(&info))?;
        fs::write(&attributes, RAW_CONTENT).map_err(CheckpointError::at(&attributes))
    }

    /// Git for reading what is stored. With an index it would read files
    /// of the project in place of objects the index says are the same.
    pub fn git(&self) -> Git {
        self.git_with_index(NO_INDEX)
    }

    fn git_with_index(&self, index: &str) -> Git {
        Git::in_store(&self.dir, &self.project).with_index(&self.dir.join(index))
    }

    /// The files of the project now. Files named in `also` are taken even
    /// when they are ignored. Unchanged files are known by their time and
    /// size, as in git itself.
    pub fn snapshot(&self, also: &BTreeSet<String>) -> Result<Snapshot, CheckpointError> {
        self.snapshot_into(&self.git_with_index(INDEX), also)
    }

    /// As `snapshot`, with the content of every file read again. For what
    /// is about to be replaced or removed, time and size prove too little.
    pub fn exact_snapshot(&self, also: &BTreeSet<String>) -> Result<Snapshot, CheckpointError> {
        let index = self.dir.join(FRESH_INDEX);
        let clear = || match fs::remove_file(&index) {
            Err(error) if error.kind() != std::io::ErrorKind::NotFound => {
                Err(CheckpointError::at(&index)(error))
            }
            _ => Ok(()),
        };
        clear()?;
        let snapshot = self.snapshot_into(&self.git_with_index(FRESH_INDEX), also);
        clear()?;
        snapshot
    }

    fn snapshot_into(
        &self,
        git: &Git,
        also: &BTreeSet<String>,
    ) -> Result<Snapshot, CheckpointError> {
        let mut names = self.names()?;
        add_missing(&mut names, also);
        let (mut taken, mut skipped) = self.sort_out(names)?;
        if let Err(failure) = put_in_index(git, &taken) {
            // One file held by another program must not stop the others.
            let unreadable: BTreeSet<String> = taken
                .iter()
                .filter(|name| File::open(self.project.join(name)).is_err())
                .cloned()
                .collect();
            if unreadable.is_empty() {
                return Err(failure.into());
            }
            taken.retain(|name| !unreadable.contains(name));
            put_in_index(git, &taken)?;
            skipped.extend(unreadable.into_iter().map(|path| Skipped {
                path,
                reason: SkipReason::Unreadable,
            }));
            skipped.sort_by(|a, b| a.path.cmp(&b.path));
        }
        Ok(Snapshot {
            tree: git.line(&["write-tree"])?,
            skipped,
        })
    }

    /// The files a user would call the project's: what its repository
    /// tracks and what no ignore file names.
    fn names(&self) -> Result<BTreeSet<String>, GitError> {
        let output = match self.surrounding_repository()? {
            Some(git) => git.run(&[
                "ls-files",
                "--cached",
                "--others",
                "--exclude-standard",
                "-z",
            ])?,
            None => self.git().run(&[
                "ls-files",
                "--others",
                "--exclude-standard",
                "-z",
                "--exclude=/.wt/",
            ])?,
        };
        Ok(fields(&output)
            .into_iter()
            .filter(|name| !name.starts_with(WORKTREES))
            .collect())
    }

    /// The repository the project is in, unless that repository ignores
    /// the whole folder and so knows nothing of its files.
    fn surrounding_repository(&self) -> Result<Option<Git>, GitError> {
        let git = Git::in_folder(&self.project)?;
        let root = match git.line(&["rev-parse", "--show-toplevel"]) {
            Ok(root) => root,
            Err(GitError::Failed { .. }) => return Ok(None),
            Err(error) => return Err(error),
        };
        let Ok(root) = true_path(Path::new(&root)) else {
            return Ok(None);
        };
        let is_ours = root == self.project
            || (self.project.starts_with(&root)
                && git.ask(&["check-ignore", "--quiet", "."])?.is_none());
        Ok(is_ours.then_some(git))
    }

    /// Splits names into the files to take and those that stay out.
    fn sort_out(
        &self,
        names: BTreeSet<String>,
    ) -> Result<(BTreeSet<String>, Vec<Skipped>), CheckpointError> {
        let mut taken = BTreeSet::new();
        let mut skipped = Vec::new();
        let mut linked = HashMap::new();
        for name in names {
            match self.reason_to_skip(&name, &mut linked)? {
                Verdict::Take => {
                    taken.insert(name);
                }
                Verdict::Skip(reason) => skipped.push(Skipped { path: name, reason }),
                Verdict::Gone => {}
            }
        }
        Ok((taken, skipped))
    }

    fn reason_to_skip(
        &self,
        name: &str,
        linked: &mut HashMap<String, bool>,
    ) -> Result<Verdict, CheckpointError> {
        let Some(path) = below(&self.project, name) else {
            return Ok(Verdict::Skip(SkipReason::Unreadable));
        };
        let Some(metadata) = look(&path).map_err(CheckpointError::at(&path))? else {
            // A name that is not text cannot be found again by it.
            let is_garbled = name.contains(char::REPLACEMENT_CHARACTER);
            return Ok(if is_garbled {
                Verdict::Skip(SkipReason::Unreadable)
            } else {
                Verdict::Gone
            });
        };
        if is_secret(name) {
            return Ok(Verdict::Skip(SkipReason::Secret));
        }
        if is_link(&metadata) || self.is_behind_link(name, linked)? {
            return Ok(Verdict::Skip(SkipReason::Link));
        }
        if metadata.is_dir() {
            // Git names a folder only for the repository inside it, or for
            // a tracked file whose place a folder has taken.
            let is_repository = name.ends_with('/') || path.join(".git").exists();
            return Ok(if is_repository {
                Verdict::Skip(SkipReason::Repository)
            } else {
                Verdict::Gone
            });
        }
        if !metadata.is_file() {
            return Ok(Verdict::Skip(SkipReason::Unreadable));
        }
        if metadata.len() > MAX_FILE_BYTES {
            return Ok(Verdict::Skip(SkipReason::TooLarge));
        }
        Ok(Verdict::Take)
    }

    /// Whether a folder on the way to `name` is a link. Git walks into a
    /// junction as if it were a folder.
    fn is_behind_link(
        &self,
        name: &str,
        known: &mut HashMap<String, bool>,
    ) -> Result<bool, CheckpointError> {
        let Some((folder, _)) = name.trim_end_matches('/').rsplit_once('/') else {
            return Ok(false);
        };
        if let Some(answer) = known.get(folder) {
            return Ok(*answer);
        }
        let path = self.project.join(folder);
        let found = look(&path).map_err(CheckpointError::at(&path))?;
        let answer =
            found.is_some_and(|found| is_link(&found)) || self.is_behind_link(folder, known)?;
        known.insert(folder.to_owned(), answer);
        Ok(answer)
    }
}

enum Verdict {
    Take,
    Skip(SkipReason),
    Gone,
}

/// Adds the names of `also` that `names` lacks. Where letter case does not
/// count, a name in other letters is the same file and is not added: taken
/// twice, the file would be removed under one name and thought to be there
/// under the other.
fn add_missing(names: &mut BTreeSet<String>, also: &BTreeSet<String>) {
    let counts_case = !cfg!(any(windows, target_os = "macos"));
    let key = |name: &String| {
        if counts_case {
            name.clone()
        } else {
            name.to_lowercase()
        }
    };
    let known: HashSet<String> = names.iter().map(key).collect();
    names.extend(
        also.iter()
            .filter(|name| !known.contains(&key(name)))
            .cloned(),
    );
}

/// Makes the index hold exactly `names`, as they are on disk.
fn put_in_index(git: &Git, names: &BTreeSet<String>) -> Result<(), GitError> {
    let indexed: BTreeSet<String> = fields(&git.run(&["ls-files", "--cached", "-z"])?)
        .into_iter()
        .collect();
    let stale: Vec<&String> = indexed.difference(names).collect();
    // These first: a file cannot be added where a folder still is.
    git.run_with_input(
        &["update-index", "-z", "--force-remove", "--stdin"],
        &list(&stale),
    )?;
    let is_bulk = names.difference(&indexed).count() >= BULK;
    let git = if is_bulk {
        git.clone().with_setting(ALL_IN_ONE_FILE)
    } else {
        git.clone()
    };
    git.run_with_input(
        &["update-index", "-z", "--add", "--remove", "--stdin"],
        &list(&names.iter().collect::<Vec<_>>()),
    )?;
    Ok(())
}

fn list(names: &[&String]) -> Vec<u8> {
    names
        .iter()
        .flat_map(|name| name.bytes().chain([0]))
        .collect()
}
