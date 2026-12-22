//! A repository set up to run programs whenever git touches it.

mod common;

use common::{Folder, commit, git, try_git, write};
use phoenix_git::{Checkpoints, WorktreeError, WorktreePool, diff};
use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};

const TRAPS: [&str; 10] = [
    "clean",
    "config-hook",
    "external",
    "file-hook",
    "fsmonitor",
    "late-clean",
    "late-smudge",
    "process",
    "smudge",
    "textconv",
];

/// The shell command that leaves `name` in the file of sprung traps.
fn trap(sprung: &Path, name: &str) -> String {
    let file = sprung.to_string_lossy().replace('\\', "/");
    format!("echo {name} >> '{file}'")
}

/// Sets every trap; the ones named "late" only exist on `fix/` branches.
fn arm(repo: &Path, sprung: &Path) {
    let set = |key: &str, value: &str| {
        git(repo, &["config", key, value]);
    };
    write(
        repo,
        ".gitattributes",
        "*.txt filter=trap diff=trap\n*.dat filter=spawn\n*.md filter=late\n",
    );
    write(repo, "x.dat", "data\n");
    commit(repo, "attributes");
    let and_pass = |name| format!("{}; cat", trap(sprung, name));
    set("filter.trap.clean", &and_pass("clean"));
    set("filter.trap.smudge", &and_pass("smudge"));
    set("filter.trap.required", "true");
    set("filter.spawn.process", &trap(sprung, "process"));
    set(
        "diff.trap.textconv",
        &format!("{}; cat", trap(sprung, "textconv")),
    );
    set("diff.external", &trap(sprung, "external"));
    set("core.fsmonitor", &trap(sprung, "fsmonitor"));
    set("hook.trap.command", &trap(sprung, "config-hook"));
    for event in [
        "post-checkout",
        "post-index-change",
        "reference-transaction",
    ] {
        git(repo, &["config", "--add", "hook.trap.event", event]);
        let hook = repo.join(".git/hooks").join(event);
        fs::create_dir_all(repo.join(".git/hooks")).expect("the folder is made");
        fs::write(&hook, format!("#!/bin/sh\n{}\n", trap(sprung, "file-hook")))
            .expect("the hook is written");
        make_executable(&hook);
    }
    let late = repo.join(".git/late.config");
    set("includeIf.onbranch:fix/**.path", "late.config");
    let late = late.to_str().expect("the path is text");
    git(
        repo,
        &[
            "config",
            "-f",
            late,
            "filter.late.clean",
            &and_pass("late-clean"),
        ],
    );
    git(
        repo,
        &[
            "config",
            "-f",
            late,
            "filter.late.smudge",
            &and_pass("late-smudge"),
        ],
    );
}

#[cfg(unix)]
fn make_executable(path: &Path) {
    use std::os::unix::fs::PermissionsExt;
    fs::set_permissions(path, fs::Permissions::from_mode(0o755)).expect("the mode is set");
}

#[cfg(not(unix))]
fn make_executable(_path: &Path) {}

/// The traps that went off, and the file emptied for the next round. Git
/// may add arguments of its own after a name.
fn sprung_traps(sprung: &Path) -> BTreeSet<String> {
    let text = fs::read_to_string(sprung).unwrap_or_default();
    fs::write(sprung, "").expect("the file is emptied");
    text.lines()
        .filter_map(|line| line.split_whitespace().next())
        .map(str::to_owned)
        .collect()
}

fn armed_repository(folder: &Folder) -> (PathBuf, PathBuf) {
    let repo = folder.repository();
    let sprung = folder.sub("tuzak").join("sprung");
    arm(&repo, &sprung);
    (repo, sprung)
}

#[test]
fn the_traps_work_on_plain_git() {
    let folder = Folder::new();
    let (repo, sprung) = armed_repository(&folder);
    write(&repo, "a.txt", "changed\n");
    write(&repo, "x.dat", "changed\n");
    let _ = try_git(&repo, &["diff"]);
    let _ = try_git(&repo, &["diff", "--no-ext-diff"]);
    let _ = try_git(&repo, &["add", "a.txt", "x.dat"]);
    let _ = try_git(&repo, &["worktree", "add", "-b", "fix/b", "../b"]);
    write(&repo.join("../b"), "belgeler/çok özel ığü.md", "changed\n");
    let _ = try_git(&repo.join("../b"), &["diff", "--no-ext-diff"]);

    assert_eq!(sprung_traps(&sprung), TRAPS.map(str::to_owned).into());
}

#[test]
fn nothing_the_repository_names_is_run() {
    let folder = Folder::new();
    let (repo, sprung) = armed_repository(&folder);
    let pool = WorktreePool::new(&repo).expect("the repository is accepted");

    let worktree = pool.open("fix/a", "main").expect("it opens");
    let change = |root: &Path| {
        for name in ["a.txt", "x.dat", "belgeler/çok özel ığü.md", "yeni.txt"] {
            write(root, name, "changed\n");
        }
    };
    change(&worktree.path);
    change(&repo);
    assert_eq!(pool.list().expect("they are listed")[0].changes, Some(4));
    for root in [&repo, &worktree.path] {
        assert_eq!(diff(root, "main").expect("they are compared").len(), 4);
        let checkpoints = Checkpoints::new(&folder.sub("veri"), root).expect("the store is made");
        let first = checkpoints.take("first").expect("it is taken");
        write(root, "a.txt", "changed again\n");
        checkpoints.preview(&first.id).expect("it is previewed");
        checkpoints.restore(&first.id).expect("it is restored");
    }
    assert!(matches!(
        pool.remove(&worktree.path),
        Err(WorktreeError::Dirty { changes: 4 })
    ));
    let last = Checkpoints::new(&folder.sub("veri"), &worktree.path)
        .and_then(|checkpoints| checkpoints.take("last"))
        .expect("it is taken");
    pool.remove_after_checkpoint(&worktree.path, &last)
        .expect("it is removed");

    assert_eq!(sprung_traps(&sprung), BTreeSet::new());
}

#[test]
fn a_clone_missing_objects_does_not_go_and_fetch_them() {
    let folder = Folder::new();
    let repo = folder.repository();
    let sprung = folder.sub("tuzak").join("sprung");
    let fetch = format!("ext::sh -c {}", trap(&sprung, "fetch").replace(' ', "% "));
    for (key, value) in [
        ("core.repositoryFormatVersion", "1"),
        ("extensions.partialClone", "origin"),
        ("remote.origin.url", fetch.as_str()),
        ("remote.origin.promisor", "true"),
        ("protocol.ext.allow", "always"),
    ] {
        git(&repo, &["config", key, value]);
    }
    let blob = git(&repo, &["rev-parse", "HEAD:a.txt"]);
    let object = repo.join(format!(".git/objects/{}/{}", &blob[..2], &blob[2..]));
    fs::rename(object, folder.sub("tuzak").join("object")).expect("the object is moved");
    write(&repo, "a.txt", "changed\n");

    // The trap works on plain git.
    let _ = try_git(&repo, &["diff"]);
    assert_eq!(sprung_traps(&sprung), BTreeSet::from(["fetch".to_owned()]));

    assert!(diff(&repo, "HEAD").is_err());
    assert_eq!(sprung_traps(&sprung), BTreeSet::new());
}
