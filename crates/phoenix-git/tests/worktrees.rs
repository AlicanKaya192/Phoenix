mod common;

use common::{Folder, commit, contents, git, link_folder, read, write};
use phoenix_git::{Checkpoints, WorktreeError, WorktreePool};
use std::env;
use std::fs;
use std::path::PathBuf;
use std::process::Command;
use std::thread;

const CHILD_REPO: &str = "PHOENIX_GIT_TEST_REPO";

#[test]
fn a_new_branch_starts_at_the_base_and_keeps_out_of_git_status() {
    let folder = Folder::new();
    let repo = folder.repository();
    let pool = WorktreePool::new(&repo).expect("the repository is accepted");

    let worktree = pool.open("fix/geri-tusu", "main").expect("it opens");

    assert_eq!(worktree.branch, "fix/geri-tusu");
    assert_eq!(worktree.path.file_name().unwrap(), "geri-tusu");
    assert_eq!(read(&worktree.path, "a.txt"), b"one\ntwo\nthree\n");
    assert_eq!(
        read(&worktree.path, "belgeler/çok özel ığü.md"),
        "başlık\nmetin\n".as_bytes()
    );
    assert_eq!(
        git(&worktree.path, &["branch", "--show-current"]),
        "fix/geri-tusu"
    );
    assert_eq!(git(&repo, &["status", "--porcelain"]), "");
    assert_eq!(git(&repo, &["branch", "--show-current"]), "main");
}

#[test]
fn the_pool_folder_is_excluded_once_and_the_users_lines_stay() {
    let folder = Folder::new();
    let repo = folder.repository();
    let exclude = repo.join(".git/info/exclude");
    fs::write(&exclude, "notlar.txt").expect("the exclude file is written");
    let pool = WorktreePool::new(&repo).expect("the repository is accepted");

    pool.open("one", "main").expect("it opens");
    pool.open("two", "main").expect("it opens");

    let text = fs::read_to_string(exclude).expect("the exclude file is read");
    assert_eq!(text, "notlar.txt\n/.wt/\n");
    assert!(!repo.join(".gitignore").exists());
}

#[test]
fn a_branch_that_is_open_is_given_again() {
    let folder = Folder::new();
    let repo = folder.repository();
    let pool = WorktreePool::new(&repo).expect("the repository is accepted");
    let first = pool.open("fix/a", "main").expect("it opens");
    write(&first.path, "yeni.txt", "work");

    let second = pool.open("fix/a", "main").expect("it opens again");

    assert_eq!(first, second);
    assert_eq!(read(&second.path, "yeni.txt"), b"work");
}

#[test]
fn a_branch_that_exists_is_opened_where_it_is() {
    let folder = Folder::new();
    let repo = folder.repository();
    git(&repo, &["checkout", "-q", "-b", "old"]);
    write(&repo, "eski.txt", "old");
    commit(&repo, "old");
    git(&repo, &["checkout", "-q", "main"]);
    let pool = WorktreePool::new(&repo).expect("the repository is accepted");

    let worktree = pool.open("old", "main").expect("it opens");

    assert_eq!(read(&worktree.path, "eski.txt"), b"old");
}

#[test]
fn a_branch_checked_out_elsewhere_is_not_taken() {
    let folder = Folder::new();
    let repo = folder.repository();
    let pool = WorktreePool::new(&repo).expect("the repository is accepted");

    let opened = pool.open("main", "main");

    assert!(matches!(opened, Err(WorktreeError::BranchInUse { .. })));
}

#[test]
fn a_worktree_whose_folder_is_gone_is_made_again() {
    let folder = Folder::new();
    let repo = folder.repository();
    let pool = WorktreePool::new(&repo).expect("the repository is accepted");
    let first = pool.open("fix/a", "main").expect("it opens");
    fs::remove_dir_all(&first.path).expect("the test's worktree goes");

    let second = pool.open("fix/a", "main").expect("it opens again");

    assert_eq!(read(&second.path, "a.txt"), b"one\ntwo\nthree\n");
    assert_eq!(pool.list().expect("they are listed").len(), 1);
}

#[test]
fn a_checkout_that_was_cut_short_is_finished() {
    let folder = Folder::new();
    let repo = folder.repository();
    git(
        &repo,
        &[
            "worktree",
            "add",
            "--no-checkout",
            "-b",
            "yarım",
            ".wt/yar-m",
        ],
    );
    let pool = WorktreePool::new(&repo).expect("the repository is accepted");

    let worktree = pool.open("yarım", "main").expect("it opens");

    assert_eq!(read(&worktree.path, "a.txt"), b"one\ntwo\nthree\n");
}

#[test]
fn work_in_a_worktree_that_lost_its_index_is_not_overwritten() {
    let folder = Folder::new();
    let repo = folder.repository();
    let pool = WorktreePool::new(&repo).expect("the repository is accepted");
    let first = pool.open("fix/a", "main").expect("it opens");
    write(&first.path, "a.txt", "unsaved\n");
    fs::remove_file(repo.join(".git/worktrees/a/index")).expect("the test's index goes");

    let second = pool.open("fix/a", "main").expect("it opens again");

    assert_eq!(read(&second.path, "a.txt"), b"unsaved\n");
}

#[test]
fn branches_with_the_same_last_part_get_folders_of_their_own() {
    let folder = Folder::new();
    let repo = folder.repository();
    let pool = WorktreePool::new(&repo).expect("the repository is accepted");

    let first = pool.open("fix/konum", "main").expect("it opens");
    let second = pool.open("docs/Konum", "main").expect("it opens");

    assert_eq!(first.path.file_name().unwrap(), "konum");
    assert_eq!(second.path.file_name().unwrap(), "Konum-2");
}

#[test]
fn a_branch_git_would_read_as_an_option_or_another_branch_is_refused() {
    let folder = Folder::new();
    let repo = folder.repository();
    let pool = WorktreePool::new(&repo).expect("the repository is accepted");

    for branch in [
        "-b", "--force", "", "a b", "a..b", "@{-1}", "HEAD", "x.lock",
    ] {
        assert!(
            matches!(
                pool.open(branch, "main"),
                Err(WorktreeError::InvalidBranch { .. })
            ),
            "{branch:?} was accepted"
        );
    }
    for base in ["--all", "nowhere", ""] {
        assert!(
            matches!(
                pool.open("fix/a", base),
                Err(WorktreeError::UnknownBase { .. })
            ),
            "{base:?} was accepted"
        );
    }
    assert!(pool.list().expect("they are listed").is_empty());
}

#[test]
fn only_the_root_of_a_repository_makes_a_pool() {
    let folder = Folder::new();
    let repo = folder.repository();

    assert!(matches!(
        WorktreePool::new(&repo.join("belgeler")),
        Err(WorktreeError::NotARepository { .. })
    ));
}

#[test]
fn two_threads_asking_for_one_branch_get_one_worktree() {
    let folder = Folder::new();
    let repo = folder.repository();

    let paths: Vec<PathBuf> = thread::scope(|scope| {
        let askers: Vec<_> = (0..2)
            .map(|_| {
                scope.spawn(|| {
                    let pool = WorktreePool::new(&repo).expect("the repository is accepted");
                    pool.open("fix/a", "main").expect("it opens").path
                })
            })
            .collect();
        askers
            .into_iter()
            .map(|asker| asker.join().expect("the thread ends well"))
            .collect()
    });

    assert_eq!(paths[0], paths[1]);
    assert_eq!(read(&paths[0], "a.txt"), b"one\ntwo\nthree\n");
    let pool = WorktreePool::new(&repo).expect("the repository is accepted");
    assert_eq!(pool.list().expect("they are listed").len(), 1);
}

/// The other half of the next test, run by it in processes of their own.
#[test]
fn child_process_opens_the_branch_it_is_told() {
    let Some(repo) = env::var_os(CHILD_REPO) else {
        return;
    };
    let pool = WorktreePool::new(&PathBuf::from(repo)).expect("the repository is accepted");
    pool.open("fix/a", "main").expect("it opens");
}

#[test]
fn two_processes_asking_for_one_branch_get_one_worktree() {
    let folder = Folder::new();
    let repo = folder.repository();
    let children: Vec<_> = (0..2)
        .map(|_| {
            Command::new(env::current_exe().expect("the test knows itself"))
                .args(["--exact", "child_process_opens_the_branch_it_is_told"])
                .env(CHILD_REPO, &repo)
                .spawn()
                .expect("the child starts")
        })
        .collect();
    for mut child in children {
        assert!(child.wait().expect("the child ends").success());
    }

    let pool = WorktreePool::new(&repo).expect("the repository is accepted");
    assert_eq!(pool.list().expect("they are listed").len(), 1);
}

#[test]
fn the_list_tells_unsaved_changes_and_distance_from_the_base() {
    let folder = Folder::new();
    let repo = folder.repository();
    git(
        &repo,
        &["worktree", "add", "-q", "-b", "users", "../elsewhere"],
    );
    let pool = WorktreePool::new(&repo).expect("the repository is accepted");
    let worktree = pool.open("fix/a", "HEAD").expect("it opens");
    write(&worktree.path, "a.txt", "changed\n");
    commit(&worktree.path, "one");
    write(&worktree.path, "a.txt", "changed again\n");
    write(&worktree.path, "yeni klasör/ş.txt", "new");
    write(&worktree.path, "yeni klasör/ğ.txt", "new");
    write(&repo, "b.txt", "main moves\n");
    commit(&repo, "two");
    write(&repo, "c.txt", "main moves\n");
    commit(&repo, "three");

    let list = pool.list().expect("they are listed");

    assert_eq!(list.len(), 1, "a worktree of the user's is not ours");
    let state = &list[0];
    assert_eq!(state.path, worktree.path);
    assert_eq!(state.branch.as_deref(), Some("fix/a"));
    assert_eq!(state.base.as_deref(), Some("main"));
    assert_eq!(state.changes, Some(3));
    assert_eq!(state.ahead, Some(1));
    assert_eq!(state.behind, Some(2));
}

#[test]
fn a_worktree_that_lost_its_git_file_is_listed_without_numbers() {
    let folder = Folder::new();
    let repo = folder.repository();
    let pool = WorktreePool::new(&repo).expect("the repository is accepted");
    let worktree = pool.open("fix/a", "main").expect("it opens");
    fs::remove_file(worktree.path.join(".git")).expect("the test's file goes");

    let list = pool.list().expect("they are listed");

    // Git would answer for the repository around the folder instead.
    assert_eq!(list[0].changes, None);
    assert!(pool.remove(&worktree.path).is_err());
    assert!(worktree.path.exists());
}

#[test]
fn a_clean_worktree_goes_and_its_branch_stays() {
    let folder = Folder::new();
    let repo = folder.repository();
    let pool = WorktreePool::new(&repo).expect("the repository is accepted");
    let worktree = pool.open("fix/a", "main").expect("it opens");
    write(&worktree.path, "a.txt", "saved\n");
    commit(&worktree.path, "work");

    pool.remove(&worktree.path).expect("it is removed");

    assert!(!worktree.path.exists());
    assert_eq!(git(&repo, &["show", "fix/a:a.txt"]), "saved");
    assert!(pool.list().expect("they are listed").is_empty());
}

#[test]
fn only_a_worktree_of_the_pool_is_removed() {
    let folder = Folder::new();
    let repo = folder.repository();
    git(
        &repo,
        &["worktree", "add", "-q", "-b", "users", "../elsewhere"],
    );
    let elsewhere = fs::canonicalize(repo.join("../elsewhere")).expect("it is there");
    let pool = WorktreePool::new(&repo).expect("the repository is accepted");
    let worktree = pool.open("fix/a", "main").expect("it opens");
    let plain = repo.join(".wt/plain");
    fs::create_dir_all(&plain).expect("the folder is made");

    for path in [
        repo.clone(),
        elsewhere.clone(),
        repo.join(".wt"),
        plain.clone(),
        worktree.path.join("belgeler"),
        worktree.path.join("../fix-b/../a"),
        worktree.path.join("../../belgeler"),
        PathBuf::from(".wt/a"),
        PathBuf::new(),
    ] {
        assert!(
            matches!(pool.remove(&path), Err(WorktreeError::NotOurs { .. })),
            "{path:?} was not refused"
        );
    }
    assert!(plain.exists() && elsewhere.exists() && worktree.path.exists());
}

#[test]
fn unsaved_changes_keep_a_worktree_until_a_checkpoint_holds_them() {
    let folder = Folder::new();
    let repo = folder.repository();
    let store = folder.sub("veri");
    let pool = WorktreePool::new(&repo).expect("the repository is accepted");
    let worktree = pool.open("fix/a", "main").expect("it opens");
    write(&worktree.path, "a.txt", "unsaved\n");
    write(&worktree.path, "yeni.txt", "unsaved");

    assert!(matches!(
        pool.remove(&worktree.path),
        Err(WorktreeError::Dirty { changes: 2 })
    ));
    let checkpoints = Checkpoints::new(&store, &worktree.path).expect("the store is made");
    let early = checkpoints.take("early").expect("it is taken");
    write(&worktree.path, "yeni.txt", "changed later");
    assert!(matches!(
        pool.remove_after_checkpoint(&worktree.path, &early),
        Err(WorktreeError::CheckpointOutdated)
    ));
    assert_eq!(read(&worktree.path, "yeni.txt"), b"changed later");

    let late = checkpoints.take("late").expect("it is taken");
    pool.remove_after_checkpoint(&worktree.path, &late)
        .expect("it is removed");

    assert!(!worktree.path.exists());
    assert_eq!(git(&repo, &["show", "fix/a:a.txt"]), "one\ntwo\nthree");
}

#[test]
fn a_checkpoint_of_another_folder_proves_nothing() {
    let folder = Folder::new();
    let repo = folder.repository();
    let store = folder.sub("veri");
    let pool = WorktreePool::new(&repo).expect("the repository is accepted");
    let worktree = pool.open("fix/a", "main").expect("it opens");
    let other = Checkpoints::new(&store, &repo)
        .and_then(|checkpoints| checkpoints.take("main"))
        .expect("it is taken");

    assert!(matches!(
        pool.remove_after_checkpoint(&worktree.path, &other),
        Err(WorktreeError::CheckpointOutdated)
    ));
    assert!(worktree.path.exists());
}

#[test]
fn what_no_checkpoint_holds_keeps_the_worktree() {
    let folder = Folder::new();
    let repo = folder.repository();
    write(&repo, ".gitignore", ".env\nbuild/\n");
    commit(&repo, "ignore");
    let store = folder.sub("veri");
    let pool = WorktreePool::new(&repo).expect("the repository is accepted");

    // An unsaved file of keys: never in a checkpoint.
    let worktree = pool.open("keys", "main").expect("it opens");
    write(&worktree.path, "server.key", "not a real key");
    let checkpoint = Checkpoints::new(&store, &worktree.path)
        .and_then(|checkpoints| checkpoints.take("keys"))
        .expect("it is taken");
    let refused = pool.remove_after_checkpoint(&worktree.path, &checkpoint);
    assert!(
        matches!(&refused, Err(WorktreeError::Unsaved { paths }) if paths == &["server.key"]),
        "{refused:?}"
    );

    // Git counts an ignored file as no change at all.
    let worktree = pool.open("env", "main").expect("it opens");
    write(&worktree.path, ".env", "not a real value");
    write(&worktree.path, "build/out.pem", "made by a build");
    let refused = pool.remove(&worktree.path);
    assert!(
        matches!(&refused, Err(WorktreeError::Unsaved { paths }) if paths == &[".env"]),
        "{refused:?}"
    );
    assert!(worktree.path.join(".env").exists());
}

#[test]
fn commits_no_branch_holds_keep_the_worktree() {
    let folder = Folder::new();
    let repo = folder.repository();
    let pool = WorktreePool::new(&repo).expect("the repository is accepted");
    let worktree = pool.open("fix/a", "main").expect("it opens");
    git(&worktree.path, &["checkout", "-q", "--detach"]);
    write(&worktree.path, "a.txt", "only here\n");
    commit(&worktree.path, "loose");

    assert_eq!(pool.list().expect("they are listed")[0].branch, None);
    assert!(matches!(
        pool.remove(&worktree.path),
        Err(WorktreeError::LooseCommits)
    ));
    assert!(worktree.path.exists());
}

#[test]
fn a_linked_folder_in_a_worktree_keeps_what_it_points_at() {
    let folder = Folder::new();
    let repo = folder.repository();
    write(&repo, ".gitignore", "node_modules\n");
    commit(&repo, "ignore");
    let shared = folder.sub("ortak paketler");
    write(&shared, "paket/index.js", "keep me");
    let before = contents(&shared);
    let pool = WorktreePool::new(&repo).expect("the repository is accepted");
    let worktree = pool.open("fix/a", "main").expect("it opens");
    if !link_folder(&shared, &worktree.path.join("node_modules")) {
        return;
    }

    let removed = pool.remove(&worktree.path);

    assert_eq!(contents(&shared), before);
    if cfg!(windows) {
        assert!(matches!(removed, Err(WorktreeError::LinkedFolders { .. })));
        assert!(worktree.path.exists());
    } else {
        removed.expect("a link is removed as a link here");
    }
}

#[test]
fn a_pool_folder_that_is_a_link_is_not_used() {
    let folder = Folder::new();
    let repo = folder.repository();
    let outside = folder.sub("dışarısı");
    if !link_folder(&outside, &repo.join(".wt")) {
        return;
    }
    let pool = WorktreePool::new(&repo).expect("the repository is accepted");

    assert!(matches!(
        pool.open("fix/a", "main"),
        Err(WorktreeError::NotOurs { .. })
    ));
    assert!(contents(&outside).is_empty());
}
