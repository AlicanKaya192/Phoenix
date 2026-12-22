//! What changed in a repository or worktree since it left a base.

use crate::files::{is_link, look, true_path};
use crate::git::{Git, GitError, fields};
use crate::patch::{FileDiff, LineBudget, read_changes, read_files, whole_file};
use crate::secrets::{all_but_secrets, is_secret, only_secrets};
use crate::snapshot::MAX_FILE_BYTES;
use std::env;
use std::fs::{self, File};
use std::io;
use std::path::{Path, PathBuf};
use std::process;
use std::sync::atomic::{AtomicU32, Ordering};

/// Options that make the answer the same whatever the user's settings say
/// and keep the programs those settings name from running.
const DIFF: &[&str] = &[
    "diff",
    "--raw",
    "--numstat",
    "-z",
    "--no-abbrev",
    "--no-ext-diff",
    "--no-textconv",
    "--no-color",
    "--no-relative",
    "--unified=3",
    "--inter-hunk-context=0",
    "--word-diff=none",
    "--submodule=short",
    // Looking inside a submodule would follow that repository's settings.
    "--ignore-submodules=dirty",
    "-O/dev/null",
];
/// How far git looks for a zero byte to call a file binary.
const BINARY_LOOK: usize = 8_000;

#[derive(Debug, thiserror::Error)]
pub enum DiffError {
    #[error("{base:?} is no commit of this repository")]
    UnknownBase { base: String },
    #[error("the repository keeps its files somewhere else")]
    OutsideRepository,
    #[error(transparent)]
    Git(#[from] GitError),
    #[error(transparent)]
    Io(#[from] io::Error),
}

/// Every file that differs from where the current branch left `base`,
/// saved or not, new files included, in the order of their paths. Without
/// a common commit the difference is to `base` itself.
pub fn diff(folder: &Path, base: &str) -> Result<Vec<FileDiff>, DiffError> {
    let folder = true_path(folder)?;
    let git = Git::in_folder(&folder)?;
    let root = true_path(Path::new(&git.line(&["rev-parse", "--show-toplevel"])?))?;
    // A setting can place the files of a repository anywhere. Its real
    // root leads back to the same repository.
    let own_folder = |git: &Git| git.line(&["rev-parse", "--absolute-git-dir"]).ok();
    let inside = own_folder(&git);
    let git = Git::in_folder(&root)?;
    if !folder.starts_with(&root) || own_folder(&git) != inside {
        return Err(DiffError::OutsideRepository);
    }
    let index = IndexCopy::of(&git)?;
    let git = git.with_index(&index.path);
    let start = starting_point(&git, base)?;
    let mut budget = LineBudget::new();

    let secrets_out = all_but_secrets();
    let shown = ["--patch", "--find-renames", &start, "--", ":(top)"];
    let mut files = git.read_from(&arguments(&shown, &secrets_out), |output| {
        read_files(output, &mut budget)
    })?;
    // Asked for without a patch: git is never told to write these out.
    let secrets = only_secrets();
    let hidden = ["--no-renames", &start, "--"];
    let hidden = git.read_from(&arguments(&hidden, &secrets), read_changes)?;
    files.extend(hidden.into_iter().map(FileDiff::from));
    let untracked = git.run(&["ls-files", "--others", "--exclude-standard", "-z"])?;
    for path in fields(&untracked) {
        files.push(untracked_file(&root, path, &mut budget)?);
    }
    files.sort_by(|a, b| a.path.cmp(&b.path));
    Ok(files)
}

/// A copy of the index, removed when dropped. `git diff` notes in the
/// index which files it found unchanged, and would hold the user's while
/// it does.
struct IndexCopy {
    path: PathBuf,
}

impl IndexCopy {
    fn of(git: &Git) -> Result<Self, DiffError> {
        let index = git.line(&["rev-parse", "--path-format=absolute", "--git-path", "index"])?;
        let (mut file, path) = new_file()?;
        let copy = Self { path };
        if let Some(metadata) = look(Path::new(&index))? {
            io::copy(&mut File::open(index)?, &mut file)?;
            // Git reads files again that are no older than the index; a
            // newer copy would hide a change made right after it.
            file.set_modified(metadata.modified()?)?;
        } else {
            // Git takes a missing index for an empty one, but no empty file.
            drop(file);
            fs::remove_file(&copy.path)?;
        }
        Ok(copy)
    }
}

/// A file of our own in the folder for temporary files, which others may
/// write to: one that is there already, or a link, is not used.
fn new_file() -> io::Result<(File, PathBuf)> {
    static NEXT: AtomicU32 = AtomicU32::new(0);
    let mut options = File::options();
    options.write(true).create_new(true);
    #[cfg(unix)]
    std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o600);
    loop {
        let number = NEXT.fetch_add(1, Ordering::Relaxed);
        let path = env::temp_dir().join(format!("phoenix-index-{}-{number}", process::id()));
        match options.open(&path) {
            Err(error) if error.kind() == io::ErrorKind::AlreadyExists => {}
            opened => return Ok((opened?, path)),
        }
    }
}

impl Drop for IndexCopy {
    fn drop(&mut self) {
        let _ = fs::remove_file(&self.path);
    }
}

fn starting_point(git: &Git, base: &str) -> Result<String, DiffError> {
    let head = git.commit("HEAD")?;
    let Some(commit) = git.commit(base)? else {
        if base == "HEAD" && head.is_none() {
            // Before the first commit everything is new.
            return Ok(git.line(&["hash-object", "-t", "tree", "--stdin"])?);
        }
        return Err(DiffError::UnknownBase {
            base: base.to_owned(),
        });
    };
    let common = match head {
        Some(head) => git.ask(&["merge-base", &commit, &head])?,
        None => None,
    };
    Ok(common.unwrap_or(commit))
}

fn arguments<'a>(options: &[&'a str], paths: &'a [String]) -> Vec<&'a str> {
    let paths = paths.iter().map(String::as_str);
    DIFF.iter().chain(options).copied().chain(paths).collect()
}

fn untracked_file(root: &Path, path: String, budget: &mut LineBudget) -> io::Result<FileDiff> {
    let file = root.join(&path);
    // A file may go while the others are read; links and repositories
    // inside this one are only named.
    let Some(metadata) = look(&file)?.filter(|found| found.is_file() && !is_link(found)) else {
        return Ok(FileDiff::new_file(path));
    };
    if is_secret(&path) {
        return Ok(FileDiff::new_file(path));
    }
    if metadata.len() <= MAX_FILE_BYTES {
        let content = match fs::read(&file) {
            Ok(content) => content,
            // Another program may hold it; the other files still count.
            Err(_) => {
                let mut unread = FileDiff::new_file(path);
                unread.truncated = true;
                return Ok(unread);
            }
        };
        let start = &content[..content.len().min(BINARY_LOOK)];
        if !start.contains(&0) {
            return Ok(whole_file(path, &content, budget));
        }
    }
    let mut binary = FileDiff::new_file(path);
    binary.binary = true;
    Ok(binary)
}
