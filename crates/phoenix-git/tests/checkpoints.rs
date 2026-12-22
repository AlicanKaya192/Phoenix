mod common;

use common::{Folder, commit, contents, git, link_folder, read, write};
use phoenix_git::{
    ChangeKind, CheckpointError, Checkpoints, MAX_FILE_BYTES, SAFETY_LABEL, SkipReason,
};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

const CRLF: &[u8] = b"one\r\ntwo\nthree\r\n";
const BINARY: &[u8] = &[0, 13, 10, 255, 254, 0, 10, 13, 26, 128];

fn checkpoints(folder: &Folder, project: &Path) -> Checkpoints {
    Checkpoints::new(&folder.sub("veri"), project).expect("the store is made")
}

/// A project folder that is no repository.
fn plain_project(folder: &Folder) -> PathBuf {
    let project = folder.sub("düz klasör");
    write(&project, "a.txt", "one\n");
    project
}

#[test]
fn a_folder_that_is_no_repository_is_kept_and_brought_back() {
    let folder = Folder::new();
    let project = plain_project(&folder);
    write(&project, ".gitignore", "çıktı/\n");
    write(&project, "çıktı/big.log", "left out");
    let checkpoints = checkpoints(&folder, &project);
    let first = checkpoints.take("first").expect("it is taken");
    write(&project, "a.txt", "changed\n");
    write(&project, "çıktı/big.log", "still left out");

    checkpoints.restore(&first.id).expect("it is restored");

    assert_eq!(read(&project, "a.txt"), b"one\n");
    assert_eq!(read(&project, "çıktı/big.log"), b"still left out");
    assert!(!project.join(".git").exists());
}

#[test]
fn line_ends_and_binary_content_come_back_byte_for_byte() {
    let folder = Folder::new();
    let repo = folder.repository();
    git(&repo, &["config", "core.autocrlf", "true"]);
    write(&repo, ".gitattributes", "* text=auto eol=lf\n*.txt ident\n");
    write(&repo, "crlf.txt", CRLF);
    write(&repo, "ident.txt", "$Id: kept $\r\n");
    write(&repo, "resim ğ.bin", BINARY);
    let checkpoints = checkpoints(&folder, &repo);
    let first = checkpoints.take("first").expect("it is taken");
    write(&repo, "crlf.txt", "one\ntwo\nthree\n");
    write(&repo, "ident.txt", "x");
    write(&repo, "resim ğ.bin", "x");

    checkpoints.restore(&first.id).expect("it is restored");

    assert_eq!(read(&repo, "crlf.txt"), CRLF);
    assert_eq!(read(&repo, "ident.txt"), b"$Id: kept $\r\n");
    assert_eq!(read(&repo, "resim ğ.bin"), BINARY);
}

#[test]
fn keys_and_large_files_stay_out_and_are_named() {
    let folder = Folder::new();
    let repo = folder.repository();
    let secrets = [
        ".env",
        ".env.local",
        "alt/.ENV",
        "server.pem",
        "x.key",
        "x.pfx",
        "x.p12",
        "id_rsa",
        "id_ed25519.pub",
    ];
    for name in secrets {
        write(&repo, name, "secret-marker-7f3a");
    }
    let too_large = usize::try_from(MAX_FILE_BYTES + 1).expect("the limit is small");
    write(&repo, "büyük.dat", vec![b'x'; too_large]);
    let store = folder.sub("veri");
    let checkpoints = Checkpoints::new(&store, &repo).expect("the store is made");

    let checkpoint = checkpoints.take("first").expect("it is taken");

    let skipped = |reason| -> Vec<&str> {
        checkpoint
            .skipped
            .iter()
            .filter(|skipped| skipped.reason == reason)
            .map(|skipped| skipped.path.as_str())
            .collect()
    };
    let mut expected = secrets.to_vec();
    expected.sort_unstable();
    assert_eq!(skipped(SkipReason::Secret), expected);
    assert_eq!(skipped(SkipReason::TooLarge), ["büyük.dat"]);
    // Whatever git packed or named, the object of the secret is not there.
    let store_repo = store_repository(&folder);
    write(&folder.sub("ayrı"), "s", "secret-marker-7f3a");
    let id = git(&folder.sub("ayrı"), &["hash-object", "--no-filters", "s"]);
    let objects = git(
        &store_repo,
        &["cat-file", "--batch-all-objects", "--batch-check"],
    );
    assert!(!objects.is_empty() && !objects.contains(&id));

    // Going back leaves them as they are.
    write(&repo, ".env", "changed since");
    write(&repo, "a.txt", "changed since");
    checkpoints.restore(&checkpoint.id).expect("it is restored");
    assert_eq!(read(&repo, ".env"), b"changed since");
    assert_eq!(read(&repo, "a.txt"), b"one\ntwo\nthree\n");
}

#[test]
fn the_users_repository_is_not_changed() {
    let folder = Folder::new();
    let repo = folder.repository();
    write(&repo, "a.txt", "staged\n");
    git(&repo, &["add", "a.txt"]);
    write(&repo, "a.txt", "not staged\n");
    write(&repo, "yeni.txt", "untracked\n");
    let before = contents(&repo.join(".git"));
    let checkpoints = checkpoints(&folder, &repo);

    let first = checkpoints.take("first").expect("it is taken");
    write(&repo, "a.txt", "later\n");
    checkpoints.preview(&first.id).expect("it is previewed");
    checkpoints.restore(&first.id).expect("it is restored");

    assert_eq!(contents(&repo.join(".git")), before);
}

#[test]
fn nothing_changed_gives_the_last_checkpoint_again() {
    let folder = Folder::new();
    let project = plain_project(&folder);
    let checkpoints = checkpoints(&folder, &project);
    let first = checkpoints.take("first").expect("it is taken");

    let again = checkpoints.take("again").expect("it is taken");

    assert_eq!(again, first);
    assert_eq!(checkpoints.list().expect("they are listed").len(), 1);
}

#[test]
fn the_list_runs_from_new_to_old_and_outlives_the_object() {
    let folder = Folder::new();
    let project = plain_project(&folder);
    let store = folder.sub("veri");
    let taken: Vec<_> = {
        let checkpoints = Checkpoints::new(&store, &project).expect("the store is made");
        ["istemden sonra", "\"araç\"\nçok satır", ""]
            .iter()
            .enumerate()
            .map(|(round, label)| {
                for file in 0..=round {
                    write(&project, &format!("f{file}.txt"), format!("{round}"));
                }
                checkpoints.take(label).expect("it is taken")
            })
            .collect()
    };

    let listed = Checkpoints::new(&store, &project)
        .and_then(|checkpoints| checkpoints.list())
        .expect("they are listed");

    assert_eq!(listed, taken.iter().rev().cloned().collect::<Vec<_>>());
    assert_eq!(listed[1].label, "\"araç\"\nçok satır");
    assert_eq!(
        listed.iter().map(|c| c.files_changed).collect::<Vec<_>>(),
        [3, 2, 0]
    );
    assert!(
        listed
            .windows(2)
            .all(|p| p[0].taken_at_ms >= p[1].taken_at_ms)
    );
}

#[test]
fn projects_in_one_store_do_not_mix() {
    let folder = Folder::new();
    let one = folder.sub("bir");
    let two = folder.sub("iki");
    write(&one, "a.txt", "one");
    write(&two, "a.txt", "two");
    let of_one = checkpoints(&folder, &one).take("one").expect("it is taken");

    let in_two = checkpoints(&folder, &two);

    assert!(in_two.list().expect("they are listed").is_empty());
    assert!(matches!(
        in_two.restore(&of_one.id),
        Err(CheckpointError::Unknown { .. })
    ));
}

#[test]
fn a_preview_tells_what_going_back_would_do() {
    let folder = Folder::new();
    let project = plain_project(&folder);
    write(&project, "gidecek ş.txt", "1\n2\n");
    write(&project, "resim.bin", BINARY);
    let checkpoints = checkpoints(&folder, &project);
    let first = checkpoints.take("first").expect("it is taken");
    fs::remove_file(project.join("gidecek ş.txt")).expect("the test's file goes");
    write(&project, "a.txt", "changed\nand more\n");
    write(&project, "resim.bin", [0, 1]);
    write(&project, "yeni.txt", "1\n2\n3\n");

    let changes = checkpoints.preview(&first.id).expect("it is previewed");

    let told: Vec<_> = changes
        .iter()
        .map(|c| (c.path.as_str(), c.kind, c.added, c.removed, c.binary))
        .collect();
    assert_eq!(
        told,
        [
            ("a.txt", ChangeKind::Modified, 1, 2, false),
            ("gidecek ş.txt", ChangeKind::Added, 2, 0, false),
            ("resim.bin", ChangeKind::Modified, 0, 0, true),
            ("yeni.txt", ChangeKind::Removed, 0, 3, false),
        ]
    );
    assert_eq!(read(&project, "a.txt"), b"changed\nand more\n");
    assert_eq!(checkpoints.list().expect("they are listed").len(), 1);
}

#[test]
fn going_back_first_keeps_the_present_and_that_can_be_brought_back_too() {
    let folder = Folder::new();
    let repo = folder.repository();
    let checkpoints = checkpoints(&folder, &repo);
    let first = checkpoints.take("first").expect("it is taken");
    write(&repo, "a.txt", "dirty\r\n");
    write(&repo, "yeni klasör/ş.txt", "made since");
    fs::remove_file(repo.join("belgeler/çok özel ığü.md")).expect("the test's file goes");

    let restored = checkpoints.restore(&first.id).expect("it is restored");

    assert_eq!(restored.safety.label, SAFETY_LABEL);
    assert_eq!(restored.changes.len(), 3);
    assert!(restored.left_alone.is_empty());
    assert_eq!(read(&repo, "a.txt"), b"one\ntwo\nthree\n");
    assert!(repo.join("belgeler/çok özel ığü.md").exists());
    assert!(!repo.join("yeni klasör").exists());

    checkpoints
        .restore(&restored.safety.id)
        .expect("the present is brought back");

    assert_eq!(read(&repo, "a.txt"), b"dirty\r\n");
    assert_eq!(read(&repo, "yeni klasör/ş.txt"), b"made since");
    assert!(!repo.join("belgeler/çok özel ığü.md").exists());
    let listed = checkpoints.list().expect("they are listed");
    assert!(listed.iter().any(|checkpoint| checkpoint.id == first.id));
}

#[test]
fn a_file_ignored_since_is_kept_before_it_is_brought_back() {
    let folder = Folder::new();
    let project = plain_project(&folder);
    let checkpoints = checkpoints(&folder, &project);
    let first = checkpoints.take("first").expect("it is taken");
    write(&project, ".gitignore", "a.txt\n");
    write(&project, "a.txt", "changed while ignored\n");

    let restored = checkpoints.restore(&first.id).expect("it is restored");
    assert_eq!(read(&project, "a.txt"), b"one\n");

    checkpoints
        .restore(&restored.safety.id)
        .expect("the present is brought back");
    assert_eq!(read(&project, "a.txt"), b"changed while ignored\n");
}

#[test]
fn a_folder_and_a_file_can_trade_places() {
    let folder = Folder::new();
    let project = plain_project(&folder);
    write(&project, "x", "a file");
    let checkpoints = checkpoints(&folder, &project);
    let first = checkpoints.take("first").expect("it is taken");
    fs::remove_file(project.join("x")).expect("the test's file goes");
    write(&project, "x/y/z.txt", "a folder");

    let restored = checkpoints.restore(&first.id).expect("it is restored");
    assert_eq!(read(&project, "x"), b"a file");

    checkpoints
        .restore(&restored.safety.id)
        .expect("the present is brought back");
    assert_eq!(read(&project, "x/y/z.txt"), b"a folder");
}

#[test]
fn a_name_that_changed_only_its_case_comes_back() {
    let folder = Folder::new();
    let project = plain_project(&folder);
    let checkpoints = checkpoints(&folder, &project);
    let first = checkpoints.take("first").expect("it is taken");
    fs::rename(project.join("a.txt"), project.join("A.txt")).expect("the file is renamed");

    checkpoints.restore(&first.id).expect("it is restored");

    let names: Vec<_> = fs::read_dir(&project)
        .expect("the folder is listed")
        .map(|entry| entry.expect("the entry is read").file_name())
        .collect();
    assert_eq!(names, ["a.txt"]);
    assert_eq!(read(&project, "a.txt"), b"one\n");
}

#[test]
fn what_no_checkpoint_holds_is_not_written_over() {
    let folder = Folder::new();
    let project = plain_project(&folder);
    write(&project, "x", "a file");
    let checkpoints = checkpoints(&folder, &project);
    let first = checkpoints.take("first").expect("it is taken");
    // A key now stands where a file was, inside a folder of the same name.
    fs::remove_file(project.join("x")).expect("the test's file goes");
    write(&project, "x/server.key", "not a real key");
    write(&project, "a.txt", "changed\n");

    let restored = checkpoints.restore(&first.id).expect("it is restored");

    assert_eq!(restored.left_alone, ["x"]);
    assert_eq!(read(&project, "x/server.key"), b"not a real key");
    assert_eq!(read(&project, "a.txt"), b"one\n");
}

#[test]
fn a_project_below_a_repository_follows_the_ignore_file_above_it() {
    let folder = Folder::new();
    let repo = folder.repository();
    write(&repo, ".gitignore", "node_modules/\n");
    let project = repo.join("uygulama");
    write(&project, "main.js", "code");
    write(&project, "node_modules/p/index.js", "package");
    let checkpoints = checkpoints(&folder, &project);
    let first = checkpoints.take("first").expect("it is taken");
    write(&project, "node_modules/p/index.js", "package 2");
    write(&project, "main.js", "code 2");

    let changes = checkpoints.preview(&first.id).expect("it is previewed");

    assert_eq!(changes.len(), 1);
    assert_eq!(changes[0].path, "main.js");
}

#[test]
fn worktrees_and_repositories_inside_the_project_stay_out() {
    let folder = Folder::new();
    let repo = folder.repository();
    write(&repo, ".wt/a/file.txt", "another agent's");
    let inner = repo.join("iç depo");
    fs::create_dir_all(&inner).expect("the folder is made");
    git(&inner, &["init", "-q"]);
    write(&inner, "file.txt", "another repository's");

    let checkpoint = checkpoints(&folder, &repo)
        .take("first")
        .expect("it is taken");

    assert_eq!(checkpoint.skipped.len(), 1);
    assert_eq!(checkpoint.skipped[0].path, "iç depo/");
    assert_eq!(checkpoint.skipped[0].reason, SkipReason::Repository);
}

#[test]
fn a_store_inside_the_project_is_refused() {
    let folder = Folder::new();
    let project = plain_project(&folder);

    assert!(matches!(
        Checkpoints::new(&project.join("veri"), &project),
        Err(CheckpointError::StoreInsideProject)
    ));
    assert!(matches!(
        Checkpoints::new(&folder.sub("veri"), &project.join("yok")),
        Err(CheckpointError::Io { .. })
    ));
}

#[test]
fn ids_that_are_not_ours_are_unknown() {
    let folder = Folder::new();
    let project = plain_project(&folder);
    let checkpoints = checkpoints(&folder, &project);
    checkpoints.take("first").expect("it is taken");

    for id in [
        "",
        "HEAD",
        "--all",
        "0000000000000000000000000000000000000000",
    ] {
        assert!(matches!(
            checkpoints.restore(id),
            Err(CheckpointError::Unknown { .. })
        ));
    }
}

#[test]
fn a_restore_that_stops_names_the_checkpoint_of_the_present() {
    let folder = Folder::new();
    let project = plain_project(&folder);
    let checkpoints = checkpoints(&folder, &project);
    let first = checkpoints.take("first").expect("it is taken");
    write(&project, "a.txt", "changed\n");
    let lost = lose_object_of(&folder, b"one\n");

    let restored = checkpoints.restore(&first.id);

    let Err(CheckpointError::RestoreStopped { safety, .. }) = restored else {
        panic!("{restored:?}");
    };
    assert_eq!(read(&project, "a.txt"), b"changed\n");
    fs::rename(&lost.0, &lost.1).expect("the object is put back");
    assert_eq!(checkpoints.list().expect("they are listed")[0].id, safety);
}

/// Moves the stored object of `content` aside: (where it is now, its place).
fn lose_object_of(folder: &Folder, content: &[u8]) -> (PathBuf, PathBuf) {
    let aside = folder.sub("kenar");
    fs::write(aside.join("s"), content).expect("the file is written");
    let id = git(&aside, &["hash-object", "--no-filters", "s"]);
    let object = contents(&folder.sub("veri"))
        .into_keys()
        .find(|path| path.ends_with(format!("{}/{}", &id[..2], &id[2..])))
        .expect("the object is loose");
    let moved = aside.join("object");
    fs::rename(&object, &moved).expect("the object is moved");
    (moved, object)
}

#[test]
fn a_checkpoint_naming_paths_outside_the_project_writes_nothing_there() {
    let folder = Folder::new();
    let project = plain_project(&folder);
    let checkpoints = checkpoints(&folder, &project);
    let first = checkpoints.take("first").expect("it is taken");
    let planted = plant_escaping_checkpoint(&folder, &first.id);

    let restored = checkpoints.restore(&planted);

    let outside = folder.sub("düz klasör/..");
    assert!(!outside.join("kaçak.txt").exists());
    if let Ok(restored) = restored {
        assert_eq!(restored.left_alone, ["../kaçak.txt", ".git/hooks/x"]);
    }
    assert!(!project.join(".git").exists());
}

/// Puts a checkpoint in the store whose files lie in `..` and `.git`, as
/// someone who can write to the store could.
fn plant_escaping_checkpoint(folder: &Folder, like: &str) -> String {
    let store = store_repository(folder);
    let tree = |lines: &str| {
        let list = folder.sub("kenar").join("list");
        fs::write(&list, lines).expect("the list is written");
        let made = std::process::Command::new("git")
            .current_dir(&store)
            .arg("mktree")
            .stdin(fs::File::open(&list).expect("the list opens"))
            .output()
            .expect("git runs");
        String::from_utf8_lossy(&made.stdout).trim().to_owned()
    };
    fs::write(folder.sub("kenar").join("evil"), "evil").expect("the file is written");
    let evil = folder.sub("kenar").join("evil");
    let blob = git(
        &store,
        &[
            "hash-object",
            "-w",
            evil.to_str().expect("the path is text"),
        ],
    );
    let file = |name: &str| tree(&format!("100644 blob {blob}\t{name}\n"));
    let up = file("kaçak.txt");
    let hooks = file("x");
    let dot_git = tree(&format!("040000 tree {hooks}\thooks\n"));
    let root = tree(&format!(
        "040000 tree {up}\t..\n040000 tree {dot_git}\t.git\n"
    ));
    let message = git(&store, &["log", "-1", "--format=%B", like]);
    let head = git(&store, &["for-each-ref", "--format=%(refname)"]);
    let commit = git(
        &store,
        &[
            "-c",
            "user.name=x",
            "-c",
            "user.email=x",
            "commit-tree",
            &root,
            "-p",
            like,
            "-m",
            &message,
        ],
    );
    git(&store, &["update-ref", &head, &commit]);
    commit
}

#[test]
fn a_restore_does_not_write_through_a_link() {
    let folder = Folder::new();
    let project = plain_project(&folder);
    write(&project, "alt/b.txt", "inside\n");
    let checkpoints = checkpoints(&folder, &project);
    let first = checkpoints.take("first").expect("it is taken");
    let outside = folder.sub("dışarısı");
    write(&outside, "b.txt", "outside\n");
    fs::remove_dir_all(project.join("alt")).expect("the test's folder goes");
    if !link_folder(&outside, &project.join("alt")) {
        return;
    }

    let restored = checkpoints.restore(&first.id).expect("it is restored");

    assert_eq!(restored.left_alone, ["alt/b.txt"]);
    assert_eq!(read(&outside, "b.txt"), b"outside\n");
}

#[test]
fn two_checkpoints_can_be_compared() {
    let folder = Folder::new();
    let project = plain_project(&folder);
    let checkpoints = checkpoints(&folder, &project);
    let first = checkpoints.take("first").expect("it is taken");
    write(&project, "a.txt", "one\ntwo\n");
    let second = checkpoints.take("second").expect("it is taken");

    let diff = checkpoints
        .diff(&first.id, &second.id)
        .expect("they are compared");

    assert_eq!(diff.len(), 1);
    assert_eq!((diff[0].added, diff[0].removed), (1, 0));
    assert_eq!(diff[0].hunks[0].lines[1].text, "two");
}

#[test]
fn a_repository_without_commits_works() {
    let folder = Folder::new();
    let project = folder.sub("yeni depo");
    git(&project, &["init", "-q"]);
    write(&project, "a.txt", "one\n");
    let checkpoints = checkpoints(&folder, &project);
    let first = checkpoints.take("first").expect("it is taken");
    write(&project, "a.txt", "two\n");

    checkpoints.restore(&first.id).expect("it is restored");

    assert_eq!(read(&project, "a.txt"), b"one\n");
}

#[test]
fn a_tracked_file_the_ignore_file_names_is_kept_too() {
    let folder = Folder::new();
    let repo = folder.repository();
    write(&repo, "a.log", "tracked\n");
    commit(&repo, "log");
    write(&repo, ".gitignore", "*.log\n");
    let checkpoints = checkpoints(&folder, &repo);
    let first = checkpoints.take("first").expect("it is taken");
    write(&repo, "a.log", "changed\n");

    checkpoints.restore(&first.id).expect("it is restored");

    assert_eq!(read(&repo, "a.log"), b"tracked\n");
}

/// The repository inside the store folder.
fn store_repository(folder: &Folder) -> PathBuf {
    fs::read_dir(folder.sub("veri"))
        .expect("the store is listed")
        .map(|entry| entry.expect("the entry is read").path())
        .find(|path| path.is_dir())
        .expect("the store has a repository")
}

#[test]
fn a_change_that_time_and_size_do_not_show_is_kept_before_going_back() {
    let folder = Folder::new();
    let project = plain_project(&folder);
    let file = project.join("a.txt");
    let written = || {
        fs::metadata(&file)
            .and_then(|metadata| metadata.modified())
            .expect("the time is known")
    };
    let long_ago = written() - Duration::from_secs(60);
    let set_back = || {
        fs::File::options()
            .write(true)
            .open(&file)
            .and_then(|file| file.set_modified(long_ago))
            .expect("the time is set");
    };
    write(&project, "a.txt", "one\n");
    set_back();
    let checkpoints = checkpoints(&folder, &project);
    let first = checkpoints.take("first").expect("it is taken");
    write(&project, "b.txt", "another change");
    write(&project, "a.txt", "two\n");
    set_back();

    let restored = checkpoints.restore(&first.id).expect("it is restored");

    assert_eq!(read(&project, "a.txt"), b"one\n");
    checkpoints
        .restore(&restored.safety.id)
        .expect("the present is brought back");
    assert_eq!(read(&project, "a.txt"), b"two\n");
}

#[test]
fn a_file_written_during_the_way_back_is_not_lost() {
    let folder = Folder::new();
    let project = plain_project(&folder);
    let checkpoints = checkpoints(&folder, &project);
    let first = checkpoints.take("first").expect("it is taken");
    write(&project, "a.txt", "changed\n");
    let copying = store_repository(&folder).join("index.fresh");

    let restored = std::thread::scope(|scope| {
        scope.spawn(|| {
            // The copy of the present is made while this file is there;
            // git still has to compare it before anything is written.
            let give_up = Instant::now() + Duration::from_secs(20);
            for is_there in [true, false] {
                while copying.exists() != is_there && Instant::now() < give_up {
                    std::thread::yield_now();
                }
            }
            write(&project, "a.txt", "by an agent\n");
        });
        checkpoints.restore(&first.id)
    });

    assert_eq!(read(&project, "a.txt"), b"by an agent\n");
    if let Err(error) = restored {
        assert!(matches!(error, CheckpointError::RestoreStopped { .. }));
    }
}

#[test]
fn locks_left_by_a_git_that_was_cut_off_do_not_stop_the_next_checkpoint() {
    let folder = Folder::new();
    let project = plain_project(&folder);
    let checkpoints = checkpoints(&folder, &project);
    let first = checkpoints.take("first").expect("it is taken");
    let store = store_repository(&folder);
    for left in [
        "index.lock",
        "index.fresh.lock",
        "refs/heads/checkpoints.lock",
    ] {
        fs::write(store.join(left), "").expect("the lock is written");
    }
    write(&project, "a.txt", "changed\n");

    checkpoints.restore(&first.id).expect("it is restored");

    assert_eq!(checkpoints.list().expect("they are listed").len(), 2);
}

#[test]
fn many_new_files_come_back_as_they_were() {
    let folder = Folder::new();
    let project = plain_project(&folder);
    let name = |number: usize| format!("çok/{}/{number}.txt", number % 7);
    let content =
        |number: usize| [CRLF, &[u8::try_from(number % 256).expect("it is small")]].concat();
    for number in 0..300 {
        write(&project, &name(number), content(number));
    }
    write(&project, "boş.txt", "");
    let checkpoints = checkpoints(&folder, &project);
    let first = checkpoints.take("first").expect("it is taken");
    fs::remove_dir_all(project.join("çok")).expect("the test's folder goes");
    write(&project, "boş.txt", "x");

    checkpoints.restore(&first.id).expect("it is restored");

    for number in 0..300 {
        assert_eq!(read(&project, &name(number)), content(number));
    }
    assert_eq!(read(&project, "boş.txt"), b"");
}

/// Only Windows lets a program keep others from reading a file.
#[cfg(windows)]
#[test]
fn a_file_another_program_holds_is_named_and_left_alone() {
    use std::os::windows::fs::OpenOptionsExt;
    let folder = Folder::new();
    let project = plain_project(&folder);
    write(&project, "held.db", "one");
    let checkpoints = checkpoints(&folder, &project);
    let first = checkpoints.take("first").expect("it is taken");
    write(&project, "held.db", "two");
    write(&project, "a.txt", "changed\n");
    let held = fs::File::options()
        .read(true)
        .share_mode(0)
        .open(project.join("held.db"))
        .expect("the file is held");

    let restored = checkpoints.restore(&first.id).expect("it is restored");

    assert_eq!(restored.left_alone, ["held.db"]);
    assert_eq!(restored.safety.skipped[0].path, "held.db");
    assert_eq!(restored.safety.skipped[0].reason, SkipReason::Unreadable);
    assert_eq!(read(&project, "a.txt"), b"one\n");
    drop(held);
    assert_eq!(read(&project, "held.db"), b"two");
}

#[test]
fn a_store_whose_making_was_cut_short_is_finished() {
    let folder = Folder::new();
    let project = plain_project(&folder);
    write(&project, "crlf.txt", CRLF);
    write(&project, ".gitattributes", "* text eol=lf\n");
    drop(checkpoints(&folder, &project));
    let attributes = store_repository(&folder).join("info/attributes");
    fs::write(&attributes, "").expect("the file is cut short");

    let checkpoints = checkpoints(&folder, &project);
    let first = checkpoints.take("first").expect("it is taken");
    write(&project, "crlf.txt", "x");
    checkpoints.restore(&first.id).expect("it is restored");

    assert_eq!(read(&project, "crlf.txt"), CRLF);
}
