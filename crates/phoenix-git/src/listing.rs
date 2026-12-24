//! What files a repository on the network has, without fetching any of them.

use crate::git::{Git, GitError};
use std::fs;
use std::path::Path;

/// A link's mode in a tree.
const LINK: &str = "120000";
const FILE_MODES: [&str; 2] = ["100644", "100755"];
/// A connection slower than this many bytes a second, for this many seconds,
/// is given up.
const SLOWEST: [&str; 2] = ["http.lowSpeedLimit=1000", "http.lowSpeedTime=10"];

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RemoteFiles {
    /// The commit these are the files of.
    pub commit: String,
    pub files: Vec<RemoteFile>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RemoteFile {
    /// Below the repository, with `/`.
    pub path: String,
    pub is_link: bool,
}

/// The files of the newest commit at `address`. Only the names come over the
/// network; they pass through `scratch`, which must not be there yet and is
/// gone afterwards. `protocol` is the one git may speak.
pub fn remote_files(
    address: &str,
    protocol: &str,
    scratch: &Path,
) -> Result<RemoteFiles, GitError> {
    let failed = |failure| GitError::NotRun(failure);
    let folder = scratch.parent().unwrap_or(scratch);
    fs::create_dir_all(folder).map_err(failed)?;
    let listed = list(address, protocol, folder, scratch);
    // Made by this call alone.
    let _ = fs::remove_dir_all(scratch);
    listed
}

fn list(
    address: &str,
    protocol: &str,
    folder: &Path,
    scratch: &Path,
) -> Result<RemoteFiles, GitError> {
    let git = Git::without_settings(folder)
        .speaking(protocol)
        .with_setting(SLOWEST[0])
        .with_setting(SLOWEST[1])
        .with_setting("credential.helper=")
        .with_setting("transfer.fsckObjects=true");
    let into = scratch.to_string_lossy();
    git.run(&[
        "clone",
        "--quiet",
        "--bare",
        "--depth=1",
        "--single-branch",
        "--no-tags",
        "--filter=blob:none",
        "--",
        address,
        &into,
    ])?;
    let git = Git::without_settings(scratch);
    let commit = git
        .commit("HEAD")?
        .ok_or_else(|| GitError::not_understood("rev-parse"))?;
    let tree = git.run(&["ls-tree", "-r", "-z", "--full-tree", &commit])?;
    let files = tree
        .split(|byte| *byte == 0)
        .filter_map(|line| std::str::from_utf8(line).ok()?.split_once('\t'))
        .filter_map(|(about, path)| {
            let mode = about.split(' ').next()?;
            (mode == LINK || FILE_MODES.contains(&mode)).then(|| RemoteFile {
                path: path.to_owned(),
                is_link: mode == LINK,
            })
        })
        .collect();
    Ok(RemoteFiles { commit, files })
}
