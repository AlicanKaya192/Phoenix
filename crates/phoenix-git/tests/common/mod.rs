//! Real git repositories in folders of their own. The commands run here do
//! not read the user's git settings; what the library reads is settled by
//! each repository's own configuration.

#![allow(dead_code)]

use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Output};
use std::sync::atomic::{AtomicU32, Ordering};

static NEXT: AtomicU32 = AtomicU32::new(0);

/// A folder that is removed with the test. Its name has a space and Turkish
/// letters, as a user's folder may.
pub struct Folder {
    path: PathBuf,
}

impl Folder {
    pub fn new() -> Self {
        let name = format!(
            "ığdır şöyle {}-{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        );
        let path = Path::new(env!("CARGO_TARGET_TMPDIR")).join(name);
        fs::create_dir_all(&path).expect("the test folder is made");
        Self { path }
    }

    /// A folder inside this one.
    pub fn sub(&self, name: &str) -> PathBuf {
        let path = self.path.join(name);
        fs::create_dir_all(&path).expect("the folder is made");
        path
    }

    /// A repository with one commit on `main`.
    pub fn repository(&self) -> PathBuf {
        let repo = self.sub("çalışma alanı");
        git(&repo, &["init", "-q", "-b", "main"]);
        for (key, value) in [
            ("core.autocrlf", "false"),
            ("core.eol", "lf"),
            ("core.excludesFile", ""),
            ("core.attributesFile", ""),
            ("user.name", "Test"),
            ("user.email", "test@example.invalid"),
        ] {
            git(&repo, &["config", key, value]);
        }
        write(&repo, "a.txt", "one\ntwo\nthree\n");
        write(&repo, "belgeler/çok özel ığü.md", "başlık\nmetin\n");
        commit(&repo, "first");
        repo
    }
}

impl Drop for Folder {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.path);
    }
}

pub fn write(root: &Path, name: &str, content: impl AsRef<[u8]>) {
    let path = root.join(name);
    fs::create_dir_all(path.parent().expect("a file has a folder")).expect("the folder is made");
    fs::write(path, content).expect("the file is written");
}

pub fn read(root: &Path, name: &str) -> Vec<u8> {
    fs::read(root.join(name)).expect("the file is read")
}

pub fn commit(repo: &Path, message: &str) {
    git(repo, &["add", "-A"]);
    git(repo, &["commit", "-q", "-m", message]);
}

pub fn git(folder: &Path, args: &[&str]) -> String {
    let output = try_git(folder, args);
    assert!(
        output.status.success(),
        "git {args:?}: {}",
        String::from_utf8_lossy(&output.stderr)
    );
    String::from_utf8_lossy(&output.stdout).trim().to_owned()
}

pub fn try_git(folder: &Path, args: &[&str]) -> Output {
    let no_settings = Path::new(env!("CARGO_TARGET_TMPDIR")).join("empty.gitconfig");
    fs::write(&no_settings, "").expect("the empty settings are written");
    Command::new("git")
        .current_dir(folder)
        .env("GIT_CONFIG_GLOBAL", no_settings)
        .env("GIT_CONFIG_NOSYSTEM", "1")
        .args(args)
        .output()
        .expect("git runs")
}

/// Every file below `folder` with its content.
pub fn contents(folder: &Path) -> BTreeMap<PathBuf, Vec<u8>> {
    let mut found = BTreeMap::new();
    let mut open = vec![folder.to_path_buf()];
    while let Some(next) = open.pop() {
        for entry in fs::read_dir(next).expect("the folder is listed") {
            let entry = entry.expect("the entry is read");
            if entry.file_type().expect("the type is known").is_dir() {
                open.push(entry.path());
            } else {
                found.insert(
                    entry.path(),
                    fs::read(entry.path()).expect("the file is read"),
                );
            }
        }
    }
    found
}

/// Makes a link to a folder; `false`, said aloud, where the user may not
/// make links (Windows without developer mode).
pub fn link_folder(target: &Path, link: &Path) -> bool {
    #[cfg(windows)]
    let made = std::os::windows::fs::symlink_dir(target, link);
    #[cfg(unix)]
    let made = std::os::unix::fs::symlink(target, link);
    if let Err(error) = &made {
        eprintln!("SKIPPED: this user may not make links ({error})");
    }
    made.is_ok()
}
