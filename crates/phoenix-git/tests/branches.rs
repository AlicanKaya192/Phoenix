//! Whether a new branch can have a name, in real repositories.

mod common;

use common::{Folder, git};
use phoenix_git::{BranchProblem, Branches, WorktreePool};

#[test]
fn a_name_no_system_could_keep_is_no_branch() {
    let folder = Folder::new();
    let repo = folder.repository();
    let branches = Branches::of(&repo).expect("the branches are read");

    for name in [
        "",
        "-b",
        "a..b",
        "../disari",
        "phoenix/../x",
        "bos luk",
        "a~1",
        "@{-1}",
        "x.lock",
        "phoenix/con",
        "NUL",
        "phoenix/lpt1.txt/x",
        "a./b",
        "a|b",
        "a\"b",
        "uc.",
        "/a",
        "a/",
        "a//b",
        "HEAD",
        &"u".repeat(121),
    ] {
        assert_eq!(
            branches.problem_of(name),
            Some(BranchProblem::Invalid),
            "{name:?}"
        );
    }
    for name in ["phoenix/ders", "özellik/geri", "com10", "v1.2"] {
        assert_eq!(branches.problem_of(name), None, "{name:?}");
    }
}

#[test]
fn a_branch_that_is_there_or_in_the_way_takes_the_name() {
    let folder = Folder::new();
    let repo = folder.repository();
    git(&repo, &["branch", "Phoenix/Ders"]);
    git(&repo, &["branch", "tek"]);
    let branches = Branches::of(&repo).expect("the branches are read");

    for name in ["main", "MAIN", "phoenix/ders", "phoenix", "tek/alt"] {
        assert_eq!(
            branches.problem_of(name),
            Some(BranchProblem::Taken),
            "{name:?}"
        );
    }
    for name in ["phoenix/ders2", "phoenix/baska", "teknik"] {
        assert_eq!(branches.problem_of(name), None, "{name:?}");
    }
}

#[test]
fn a_taken_name_gets_the_first_free_number() {
    let folder = Folder::new();
    let repo = folder.repository();
    for name in ["phoenix/ders", "phoenix/ders-2", "tek"] {
        git(&repo, &["branch", name]);
    }
    let branches = Branches::of(&repo).expect("the branches are read");

    assert_eq!(branches.free_name("phoenix/ders"), "phoenix/ders-3");
    assert_eq!(branches.free_name("phoenix/baska"), "phoenix/baska");
    // Nothing can be made below a branch, whatever its number.
    assert_eq!(branches.free_name("tek/alt"), "tek/alt");
}

#[test]
fn the_folder_told_is_the_one_the_worktree_gets() {
    let folder = Folder::new();
    let repo = folder.repository();
    let pool = WorktreePool::new(&repo).expect("it is a repository");
    pool.open("a/ders", "main").expect("the worktree opens");

    let told = pool.folder_for("phoenix/ders").expect("a folder is free");

    assert!(!told.exists());
    let opened = pool.open("phoenix/ders", "main").expect("it opens");
    assert_eq!(opened.path, told);
    assert_eq!(told.file_name().unwrap(), "ders-2");
}
