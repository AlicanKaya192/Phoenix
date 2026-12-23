//! Merging branches away from the user's folder, and giving the target the
//! result.

mod common;

use common::{Folder, commit, contents, git, link_folder, read, try_git, write};
use phoenix_git::{Joined, MergeDesk, Written, clear_gone_trials, true_path};
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};

/// A branch of `main` with one commit that writes `files`.
fn branch(repo: &Path, name: &str, files: &[(&str, &str)]) -> String {
    git(repo, &["checkout", "-q", "-b", name, "main"]);
    for (file, content) in files {
        write(repo, file, content);
    }
    commit(repo, name);
    let tip = git(repo, &["rev-parse", "HEAD"]);
    git(repo, &["checkout", "-q", "main"]);
    tip
}

fn desk(repo: &Path) -> MergeDesk {
    MergeDesk::around(repo)
        .expect("git answers")
        .expect("it is a repository")
}

fn main_of(repo: &Path) -> String {
    git(repo, &["rev-parse", "main"])
}

fn joined(desk: &MergeDesk, onto: &str, branch: &str) -> Joined {
    let tip = desk.tip(branch).expect("git answers").expect("it is there");
    desk.join(onto, branch, &tip, "main")
        .expect("it is answered")
}

fn commit_of(joined: Joined) -> String {
    match joined {
        Joined::Commit(commit) => commit,
        other => panic!("they merge: {other:?}"),
    }
}

/// The user's files, and all of git's own that say where they are.
fn as_it_is(repo: &Path) -> BTreeMap<PathBuf, Vec<u8>> {
    let git_dir = repo.join(".git");
    contents(repo)
        .into_iter()
        .filter(|(path, _)| {
            !path.starts_with(&git_dir)
                || path.ends_with("HEAD")
                || path.ends_with("index")
                || path.ends_with("config")
                || path.starts_with(git_dir.join("refs"))
                || path.starts_with(git_dir.join("info"))
                || path.starts_with(git_dir.join("hooks"))
        })
        .collect()
}

/// A folder for trials, beside the repository.
fn trials(folder: &Folder) -> PathBuf {
    true_path(&folder.sub("denemeler")).expect("the folder is there")
}

#[test]
fn branches_are_merged_without_a_trace_in_the_users_folder() {
    let folder = Folder::new();
    let repo = folder.repository();
    let tips = [
        branch(&repo, "fix/a", &[("a.txt", "one\ntwo\nthree\nfour\n")]),
        branch(&repo, "ığ/b", &[("yeni/b.txt", "b\n")]),
    ];
    let before = as_it_is(&repo);
    let from = main_of(&repo);
    let desk = desk(&repo);

    let first = commit_of(joined(&desk, &from, "fix/a"));
    let both = commit_of(joined(&desk, &first, "ığ/b"));
    let trial = trials(&folder).join("bir");
    desk.open_trial(&trial, &both).expect("it opens");

    assert_eq!(read(&trial, "a.txt"), b"one\ntwo\nthree\nfour\n");
    assert_eq!(read(&trial, "yeni/b.txt"), b"b\n");
    assert_eq!(git(&trial, &["branch", "--show-current"]), "");
    let parents = git(&repo, &["log", "-1", "--format=%P", &both]);
    assert_eq!(parents, format!("{first} {}", tips[1]));
    let words = git(&repo, &["log", "-1", "--format=%s|%an", &both]);
    assert_eq!(words, "Merge branch 'ığ/b' into main|Test");
    assert!(desk.close_trial(&trial, &both).expect("it is answered"));
    assert_eq!(as_it_is(&repo), before);
    assert_eq!(git(&repo, &["worktree", "list"]).lines().count(), 1);
}

#[test]
fn conflict_names_its_files_and_is_not_settled() {
    let folder = Folder::new();
    let repo = folder.repository();
    branch(&repo, "x", &[("a.txt", "X\ntwo\nthree\n"), ("s.txt", "x")]);
    branch(&repo, "y", &[("a.txt", "Y\ntwo\nthree\n"), ("s.txt", "y")]);
    let desk = desk(&repo);

    let with_x = commit_of(joined(&desk, &main_of(&repo), "x"));

    assert_eq!(
        joined(&desk, &with_x, "y"),
        Joined::Conflict(vec!["a.txt".to_owned(), "s.txt".to_owned()])
    );
}

#[test]
fn earlier_answer_to_the_same_conflict_is_not_given_again() {
    let folder = Folder::new();
    let repo = folder.repository();
    branch(&repo, "x", &[("a.txt", "X\ntwo\nthree\n")]);
    branch(&repo, "y", &[("a.txt", "Y\ntwo\nthree\n")]);
    git(&repo, &["config", "rerere.enabled", "true"]);
    git(&repo, &["config", "rerere.autoUpdate", "true"]);
    git(&repo, &["checkout", "-q", "-b", "elle", "x"]);
    assert!(!try_git(&repo, &["merge", "y"]).status.success());
    write(&repo, "a.txt", "Z\ntwo\nthree\n");
    commit(&repo, "settled");
    git(&repo, &["checkout", "-q", "main"]);
    let desk = desk(&repo);

    let with_x = commit_of(joined(&desk, &main_of(&repo), "x"));

    assert!(matches!(
        joined(&desk, &with_x, "y"),
        Joined::Conflict(files) if files == ["a.txt"]
    ));
}

#[test]
fn branch_with_nothing_new_and_one_with_another_history_are_told_apart() {
    let folder = Folder::new();
    let repo = folder.repository();
    git(&repo, &["branch", "eski"]);
    git(&repo, &["checkout", "-q", "--orphan", "yabanci"]);
    commit(&repo, "orphan");
    git(&repo, &["checkout", "-q", "main"]);
    let desk = desk(&repo);
    let main = main_of(&repo);

    assert_eq!(joined(&desk, &main, "eski"), Joined::Nothing);
    assert_eq!(joined(&desk, &main, "yabanci"), Joined::Conflict(vec![]));
}

#[test]
fn only_branches_are_branches() {
    let folder = Folder::new();
    let repo = folder.repository();
    let tip = branch(&repo, "x/y", &[("x.txt", "x")]);
    git(&repo, &["tag", "etiket"]);
    let desk = desk(&repo);

    assert_eq!(desk.tip("x/y").expect("git answers"), Some(tip.clone()));
    for name in ["etiket", "main~0", "x", "HEAD", "", "-h", "../../HEAD", "*"] {
        assert_eq!(desk.tip(name).expect("git answers"), None, "{name}");
    }
    let unmerged = desk.unmerged(&main_of(&repo)).expect("git answers");
    assert_eq!(unmerged.len(), 1);
    assert_eq!((&*unmerged[0].branch, &*unmerged[0].commit), ("x/y", &*tip));
    assert!(unmerged[0].at_ms > 1_600_000_000_000);
    assert_eq!(
        desk.open_branch().expect("git answers").as_deref(),
        Some("main")
    );
}

#[test]
fn desk_is_the_same_from_a_worktree_and_there_is_none_without_a_repository() {
    let folder = Folder::new();
    let repo = folder.repository();
    let beside = folder.sub("yan").join("w");
    let name = beside.to_string_lossy().into_owned();
    git(&repo, &["worktree", "add", "-q", "-b", "w", &name]);

    assert_eq!(desk(&beside).root(), desk(&repo).root());
    assert!(
        MergeDesk::around(&std::env::temp_dir())
            .expect("git answers")
            .is_none()
    );
    // The files are said to be somewhere else.
    git(
        &repo,
        &[
            "config",
            "core.worktree",
            &folder.sub("yan").to_string_lossy(),
        ],
    );
    assert!(MergeDesk::around(&repo).expect("git answers").is_none());
}

#[test]
fn trial_stays_when_something_in_it_is_kept_nowhere_else() {
    let folder = Folder::new();
    let repo = folder.repository();
    write(&repo, ".gitignore", "*.log\n.env\n");
    commit(&repo, "ignore");
    let desk = desk(&repo);
    let main = main_of(&repo);
    let trials = trials(&folder);
    type Work = (&'static str, fn(&Path));
    let works: [Work; 5] = [
        ("degisen", |trial| write(trial, "a.txt", "work")),
        ("yeni", |trial| write(trial, "yeni.txt", "work")),
        ("anahtar", |trial| write(trial, ".env", "A=1")),
        ("commit", |trial| {
            write(trial, "a.txt", "work");
            commit(trial, "work");
        }),
        ("dal", |trial| {
            git(trial, &["checkout", "-q", "-b", "calisma"]);
        }),
    ];

    for (name, work) in works {
        let trial = trials.join(name);
        desk.open_trial(&trial, &main).expect("it opens");
        work(&trial);
        assert!(
            !desk.close_trial(&trial, &main).expect("answered"),
            "{name}"
        );
        assert!(trial.join("a.txt").exists(), "{name}");
    }
    let trial = trials.join("cikti");
    desk.open_trial(&trial, &main).expect("it opens");
    write(&trial, "test.log", "output");
    assert!(desk.close_trial(&trial, &main).expect("answered"));
    assert!(!trial.exists());
}

#[test]
fn folder_that_is_no_trial_is_not_removed() {
    let folder = Folder::new();
    let repo = folder.repository();
    let desk = desk(&repo);
    let main = main_of(&repo);
    let trials = trials(&folder);
    write(&trials, "notlar/not.txt", "mine");

    let not_ours = trials.join("notlar");
    assert!(!desk.close_trial(&not_ours, &main).expect("answered"));
    assert!(!desk.close_trial(desk.root(), &main).expect("answered"));

    assert_eq!(read(&not_ours, "not.txt"), b"mine");
    assert_eq!(read(&repo, "a.txt"), b"one\ntwo\nthree\n");
}

#[test]
fn link_out_of_a_trial_goes_without_what_it_leads_to() {
    let folder = Folder::new();
    let repo = folder.repository();
    write(&repo, ".gitignore", "baglanti\n");
    commit(&repo, "ignore");
    let desk = desk(&repo);
    let main = main_of(&repo);
    let theirs = folder.sub("kullanici");
    write(&theirs, "tez.txt", "mine");
    let trial = trials(&folder).join("bir");
    desk.open_trial(&trial, &main).expect("it opens");
    if !link_folder(&theirs, &trial.join("baglanti")) {
        return;
    }

    assert!(desk.close_trial(&trial, &main).expect("answered"));

    assert!(!trial.exists());
    assert_eq!(read(&theirs, "tez.txt"), b"mine");
}

#[test]
fn trial_that_was_given_up_is_cleared_later_and_nothing_else() {
    let folder = Folder::new();
    let trials = trials(&folder);
    write(&trials, "bir.gone/a.txt", "old");
    write(&trials, "iki/a.txt", "work");

    clear_gone_trials(&trials).expect("it is cleared");
    clear_gone_trials(&trials.join("yok")).expect("nothing to clear");

    assert!(!trials.join("bir.gone").exists());
    assert!(trials.join("iki/a.txt").exists());
}

/// A repository, its desk, and a merge of `x` that `main` could be given.
fn ready(folder: &Folder) -> (PathBuf, MergeDesk, String, String) {
    let repo = folder.repository();
    branch(
        &repo,
        "x",
        &[
            ("a.txt", "one\ntwo\nX\n"),
            ("gizli.txt", "of x"),
            ("d/e.txt", "e"),
        ],
    );
    let desk = desk(&repo);
    let from = main_of(&repo);
    let to = commit_of(joined(&desk, &from, "x"));
    (repo, desk, from, to)
}

#[test]
fn target_and_the_users_files_get_the_merge_together() {
    let folder = Folder::new();
    let (repo, desk, from, to) = ready(&folder);

    let written = desk.write("main", &from, &to).expect("answered");

    assert_eq!(written, Written::Done);
    assert_eq!(main_of(&repo), to);
    assert_eq!(read(&repo, "a.txt"), b"one\ntwo\nX\n");
    assert_eq!(read(&repo, "gizli.txt"), b"of x");
    assert_eq!(git(&repo, &["status", "--porcelain"]), "");
    assert_eq!(git(&repo, &["branch", "--show-current"]), "main");
    assert_eq!(git(&repo, &["rev-parse", "main@{1}"]), from);
}

#[test]
fn target_open_nowhere_moves_and_the_users_files_do_not() {
    let folder = Folder::new();
    let (repo, desk, from, to) = ready(&folder);
    git(&repo, &["checkout", "-q", "-b", "baska"]);
    write(&repo, "a.txt", "unsaved");

    let written = desk.write("main", &from, &to).expect("answered");

    assert_eq!(written, Written::Done);
    assert_eq!(main_of(&repo), to);
    assert_eq!(read(&repo, "a.txt"), b"unsaved");
    assert_eq!(git(&repo, &["branch", "--show-current"]), "baska");
}

#[test]
fn target_that_is_not_where_it_was_is_not_written() {
    let folder = Folder::new();
    let (repo, desk, from, to) = ready(&folder);
    write(&repo, "yeni.txt", "later");
    commit(&repo, "later");
    let later = main_of(&repo);

    for (expected, new) in [(&from, &to), (&later, &to), (&to, &to)] {
        let written = desk.write("main", expected, new).expect("answered");
        assert_eq!(written, Written::Moved);
    }

    assert_eq!(main_of(&repo), later);
    assert_eq!(read(&repo, "a.txt"), b"one\ntwo\nthree\n");
}

#[test]
fn name_that_stands_for_another_branch_moves_neither() {
    let folder = Folder::new();
    let (repo, desk, from, to) = ready(&folder);
    let alias = ["symbolic-ref", "refs/heads/takma", "refs/heads/main"];
    git(&repo, &alias);

    let written = desk.write("takma", &from, &to).expect("answered");

    assert_eq!(written, Written::Moved);
    assert_eq!(main_of(&repo), from);
}

#[test]
fn nothing_unsaved_in_the_users_folder_is_written_over() {
    let unsaved: [(&str, &str); 4] = [
        // Changed, new, ignored where the merge has a file, and ignored
        // where it has a folder.
        ("a.txt", "a.txt"),
        ("taslak.txt", "taslak.txt"),
        ("gizli.txt", "gizli.txt"),
        ("d", "d/e.txt"),
    ];
    for (file, named) in unsaved {
        let folder = Folder::new();
        let (repo, desk, from, to) = ready(&folder);
        write(&repo, ".git/info/exclude", "gizli.txt\nd\n");
        write(&repo, file, "mine");
        let before = as_it_is(&repo);

        let written = desk.write("main", &from, &to).expect("answered");

        assert_eq!(written, Written::Unsaved(vec![named.to_owned()]));
        assert_eq!(as_it_is(&repo), before, "{file}");
    }
}

#[test]
fn file_that_was_only_touched_is_no_unsaved_change() {
    let folder = Folder::new();
    let (repo, desk, from, to) = ready(&folder);
    fs::write(repo.join("a.txt"), "one\ntwo\nthree\n").expect("written again");

    let written = desk.write("main", &from, &to).expect("answered");

    assert_eq!(written, Written::Done);
    assert_eq!(read(&repo, "a.txt"), b"one\ntwo\nX\n");
}

#[test]
fn merge_of_the_users_that_is_under_way_goes_first() {
    let folder = Folder::new();
    let (repo, desk, from, to) = ready(&folder);
    git(
        &repo,
        &["merge", "-q", "--no-commit", "--no-ff", "-s", "ours", "x"],
    );

    let written = desk.write("main", &from, &to).expect("answered");

    assert_eq!(written, Written::Unfinished);
    assert_eq!(main_of(&repo), from);
}

#[test]
fn target_open_in_a_worktree_is_left_to_it() {
    let folder = Folder::new();
    let (repo, desk, from, to) = ready(&folder);
    git(&repo, &["checkout", "-q", "-b", "baska"]);
    let beside = true_path(&folder.sub("yan")).expect("there").join("w");
    git(
        &repo,
        &["worktree", "add", "-q", &beside.to_string_lossy(), "main"],
    );

    let written = desk.write("main", &from, &to).expect("answered");

    assert_eq!(written, Written::OpenElsewhere(beside.clone()));
    assert_eq!(main_of(&repo), from);
    assert_eq!(read(&beside, "a.txt"), b"one\ntwo\nthree\n");
}
