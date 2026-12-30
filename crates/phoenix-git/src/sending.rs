//! One file, sent to a repository on the network in a branch of its own.

use crate::git::{Git, GitError};
use std::fs;
use std::path::Path;

/// A connection slower than this many bytes a second, for this many seconds,
/// is given up. The other side may think for a while once it has everything.
const SLOWEST: [&str; 2] = ["http.lowSpeedLimit=100", "http.lowSpeedTime=120"];

#[derive(Debug, Clone, Copy)]
pub struct FileToSend<'a> {
    pub file: &'a Path,
    /// What it is called there.
    pub name: &'a str,
    /// The new branch it stands in, alone.
    pub branch: &'a str,
    pub message: &'a str,
    /// The time of its commit, in seconds since 1970.
    pub at: u64,
}

/// Puts the file into `branch` of the repository at `address`. Nothing there
/// is ever overwritten: a branch of that name with anything else in it is an
/// error. The user's own git signs in, in the way it does for them. What is
/// sent is put together in `scratch`, which must not be there yet and is gone
/// afterwards. `protocol` is the one git may speak.
pub fn send_file(
    address: &str,
    protocol: &str,
    sent: FileToSend<'_>,
    scratch: &Path,
) -> Result<(), GitError> {
    fs::create_dir_all(scratch).map_err(GitError::NotRun)?;
    let done = send(address, protocol, sent, scratch);
    // Made by this call alone.
    let _ = fs::remove_dir_all(scratch);
    done
}

fn send(
    address: &str,
    protocol: &str,
    sent: FileToSend<'_>,
    scratch: &Path,
) -> Result<(), GitError> {
    Git::without_settings(scratch).run(&["init", "--quiet", "--bare"])?;
    let own = Git::without_settings(scratch)
        // What is encrypted does not get smaller.
        .with_setting("core.compression=0")
        .committing_at(sent.at);
    let file = sent.file.to_string_lossy();
    let blob = own.line(&["hash-object", "-w", "--no-filters", "--", &file])?;
    let entry = format!("100644 blob {blob}\t{}\0", sent.name);
    let tree = own.run_with_input(&["mktree", "-z"], entry.as_bytes())?;
    let tree = String::from_utf8_lossy(&tree);
    let commit = own.line(&["commit-tree", "-m", sent.message, tree.trim()])?;
    let target = format!("{commit}:refs/heads/{}", sent.branch);
    Git::in_folder(scratch)?
        .speaking(protocol)
        .with_setting(SLOWEST[0])
        .with_setting(SLOWEST[1])
        .run(&["push", "--quiet", "--no-verify", "--", address, &target])
        .map(drop)
}
