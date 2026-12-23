//! A repository set up to run programs whenever git touches it.

mod common;

use common::{Folder, commit, git, read, try_git, write};
use phoenix_git::{
    Checkpoints, Joined, MergeDesk, WorktreeError, WorktreePool, Written, diff, true_path,
};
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

/// Traps on top of the others for whoever merges, and two branches that
/// both change a file whose merging the repository has its own program for.
fn arm_merges(repo: &Path, sprung: &Path) {
    let attributes = "*.txt filter=trap diff=trap merge=trap\n*.bin merge=text\n";
    write(repo, ".gitattributes", attributes);
    write(repo, "b.bin", "one\ntwo\nthree\n");
    commit(repo, "merge attributes");
    for (key, name) in [
        ("merge.trap.driver", "merge-driver"),
        ("merge.text.driver", "text-driver"),
    ] {
        git(repo, &["config", key, &trap(sprung, name)]);
    }
    // Started as a program, not through a shell.
    let signer = repo.join(".git/imza");
    fs::write(&signer, format!("#!/bin/sh\n{}\n", trap(sprung, "gpg")))
        .expect("the program is written");
    make_executable(&signer);
    let signer = signer.to_string_lossy().replace('\\', "/");
    git(repo, &["config", "gpg.program", &signer]);
    for event in ["pre-merge-commit", "commit-msg", "post-merge"] {
        git(repo, &["config", "--add", "hook.trap.event", event]);
        let hook = repo.join(".git/hooks").join(event);
        fs::write(&hook, format!("#!/bin/sh\n{}\n", trap(sprung, "file-hook")))
            .expect("the hook is written");
        make_executable(&hook);
    }
    for (branch, line) in [("x", "X\ntwo\nthree\n"), ("y", "one\ntwo\nY\n")] {
        git(repo, &["checkout", "-q", "-b", branch, "main"]);
        write(repo, "a.txt", line);
        write(repo, "b.bin", line);
        write(repo, &format!("{branch}.txt"), branch);
        commit(repo, branch);
    }
    git(repo, &["checkout", "-q", "main"]);
    git(repo, &["config", "commit.gpgSign", "true"]);
}

#[test]
fn merging_runs_nothing_the_repository_names() {
    let folder = Folder::new();
    let (repo, sprung) = armed_repository(&folder);
    arm_merges(&repo, &sprung);
    sprung_traps(&sprung);

    // They work on plain git.
    git(&repo, &["checkout", "-q", "-b", "elle", "x"]);
    let _ = try_git(&repo, &["merge", "--no-ff", "--no-edit", "y"]);
    let _ = try_git(&repo, &["commit", "-q", "-am", "by hand"]);
    let traps = sprung_traps(&sprung);
    for name in ["merge-driver", "text-driver", "gpg", "file-hook", "smudge"] {
        assert!(traps.contains(name), "{name}: {traps:?}");
    }
    git(&repo, &["reset", "-q", "--hard"]);
    git(&repo, &["checkout", "-q", "main"]);
    sprung_traps(&sprung);

    let desk = MergeDesk::around(&repo)
        .expect("git answers")
        .expect("it is a repository");
    let tip = |branch: &str| desk.tip(branch).expect("git answers").expect("it is there");
    let main = tip("main");
    let join = |onto: &str, branch: &str| desk.join(onto, branch, &tip(branch), "main");
    let Ok(Joined::Commit(with_x)) = join(&main, "x") else {
        panic!("x merges");
    };
    // Their own program would have settled it, or taken one side of it.
    assert_eq!(
        join(&with_x, "y").expect("it is answered"),
        Joined::Conflict(vec!["a.txt".to_owned(), "b.bin".to_owned()])
    );
    let trials = true_path(&folder.sub("denemeler")).expect("it is there");
    let trial = trials.join("bir");
    desk.open_trial(&trial, &with_x).expect("it opens");
    assert_eq!(read(&trial, "a.txt"), b"X\ntwo\nthree\n");
    assert!(desk.close_trial(&trial, &with_x).expect("answered"));
    let written = desk.write("main", &main, &with_x);
    assert_eq!(written.expect("answered"), Written::Done);
    assert_eq!(read(&repo, "a.txt"), b"X\ntwo\nthree\n");

    assert_eq!(sprung_traps(&sprung), BTreeSet::new());
}

/// Git shows another object in the place of one that is "replaced", so what
/// was tried would not be what the target gets.
#[test]
fn commit_replaced_by_another_is_tried_as_it_is() {
    let folder = Folder::new();
    let repo = folder.repository();
    for (branch, line) in [("kotu", "bad\n"), ("iyi", "good\n")] {
        git(&repo, &["checkout", "-q", "-b", branch, "main"]);
        write(&repo, "a.txt", line);
        commit(&repo, branch);
    }
    git(&repo, &["checkout", "-q", "main"]);
    git(&repo, &["replace", "kotu", "iyi"]);
    assert_eq!(git(&repo, &["show", "kotu:a.txt"]), "good");
    let desk = MergeDesk::around(&repo)
        .expect("git answers")
        .expect("it is a repository");
    let tip = |branch: &str| desk.tip(branch).expect("git answers").expect("it is there");

    let joined = desk.join(&tip("main"), "kotu", &tip("kotu"), "main");
    let Ok(Joined::Commit(merge)) = joined else {
        panic!("it merges: {joined:?}");
    };
    let trials = true_path(&folder.sub("denemeler")).expect("it is there");
    desk.open_trial(&trials.join("bir"), &merge).expect("opens");

    assert_eq!(read(&trials.join("bir"), "a.txt"), b"bad\n");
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
