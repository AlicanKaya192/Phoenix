//! Carrying a whole vault from one folder to another and back.

use phoenix_vault::NotesWithSecrets::{ComeAlong, StayBehind};
use phoenix_vault::{CarryError, carry, look_over};
use std::collections::BTreeMap;
use std::fs::{self, File};
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

/// Every file below `folder` with its bytes, and every folder.
fn all_of(folder: &Path) -> BTreeMap<String, Option<Vec<u8>>> {
    let mut all = BTreeMap::new();
    let mut open = vec![folder.to_owned()];
    while let Some(at) = open.pop() {
        for entry in fs::read_dir(&at).expect("the folder is read") {
            let path = entry.expect("the entry is read").path();
            let name = path.strip_prefix(folder).expect("it is below");
            let name = name.to_string_lossy().replace('\\', "/");
            if path.is_dir() {
                all.insert(name, None);
                open.push(path);
            } else {
                all.insert(name, Some(fs::read(&path).expect("the file is read")));
            }
        }
    }
    all
}

fn put(folder: &Path, path: &str, bytes: impl AsRef<[u8]>) {
    let file = folder.join(path);
    fs::create_dir_all(file.parent().expect("it is in a folder")).expect("folders are made");
    fs::write(file, bytes).expect("the file is written");
}

/// An Obsidian vault and an empty folder.
fn two(name: &str) -> (PathBuf, PathBuf) {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("carry-{name}"));
    let (from, to) = (dir.join("obsidian"), dir.join("phoenix"));
    put(&from, "Günlük/2026/23 Aralık.md", "bugün [[plan]]\r\n");
    put(&from, "plan.md", "# Plan\n![[resim.png]]\n");
    put(&from, "ekler/resim.png", [0_u8, 159, 146, 150]);
    put(&from, ".obsidian/plugins/eklenti/main.js", "kod");
    put(&from, ".trash/eski.md", "eski");
    fs::create_dir_all(from.join("boş klasör")).expect("the folder is made");
    fs::create_dir_all(&to).expect("the folder is made");
    (from, to)
}

#[test]
fn folders_notes_and_other_files_arrive_as_they_are() {
    let (from, to) = two("folders-notes-and-other");
    let before = all_of(&from);

    let done = carry(&from, &to, StayBehind).expect("it is carried over");

    let mut wanted = before.clone();
    wanted.retain(|name, _| !name.starts_with('.'));
    assert_eq!(all_of(&to), wanted);
    assert_eq!(all_of(&from), before, "the source is only read");
    assert_eq!(
        (
            done.folders,
            done.notes,
            done.attachments,
            done.left_out.count
        ),
        (4, 2, 1, 0)
    );
    assert_eq!(done.bytes, 17 + 22 + 4);
}

#[test]
fn looking_tells_the_same_and_changes_nothing() {
    let (from, to) = two("looking-tells-the-same");
    put(&to, "plan.md", "başka bir plan");
    let before = all_of(&to);

    let seen = look_over(&from, &to, StayBehind).expect("it is looked over");

    assert_eq!(all_of(&to), before);
    assert_eq!(
        seen,
        carry(&from, &to, StayBehind).expect("it is carried over")
    );
}

#[test]
fn note_that_is_there_is_never_written_over() {
    let (from, to) = two("note-that-is-there");
    put(&to, "plan.md", "benim planım");

    let done = carry(&from, &to, StayBehind).expect("it is carried over");

    let there = all_of(&to);
    assert_eq!(there["plan.md"], Some("benim planım".into()));
    assert_eq!(
        there["plan (2).md"],
        Some("# Plan\n![[resim.png]]\n".into())
    );
    assert_eq!((done.notes, done.beside), (2, 1));
}

#[test]
fn second_time_only_what_is_new_goes_over() {
    let (from, to) = two("second-time-only-what");
    put(&to, "plan.md", "benim planım");
    carry(&from, &to, StayBehind).expect("it is carried over");
    put(&from, "yeni.md", "yeni");
    let mut wanted = all_of(&to);
    wanted.insert("yeni.md".to_owned(), Some("yeni".into()));

    let done = carry(&from, &to, StayBehind).expect("it is carried over again");

    assert_eq!(all_of(&to), wanted);
    assert_eq!((done.folders, done.notes, done.attachments), (0, 1, 0));
    assert_eq!((done.same, done.beside), (3, 0));
}

#[test]
fn there_and_back_again_makes_no_copies() {
    let (from, to) = two("there-and-back-again");
    carry(&from, &to, StayBehind).expect("it is carried over");
    let before = all_of(&from);

    let done = carry(&to, &from, StayBehind).expect("it is carried back");

    assert_eq!(all_of(&from), before);
    assert_eq!((done.notes, done.same), (0, 3));
}

#[test]
fn note_keeps_the_day_it_was_changed() {
    let (from, to) = two("note-keeps-the-day");
    let day = SystemTime::UNIX_EPOCH + Duration::from_secs(1_700_000_000);
    let file = File::options()
        .write(true)
        .open(from.join("plan.md"))
        .expect("the note is opened");
    file.set_modified(day).expect("the day is set");
    drop(file);

    carry(&from, &to, StayBehind).expect("it is carried over");

    let arrived = fs::metadata(to.join("plan.md")).expect("the note is there");
    assert_eq!(arrived.modified().expect("it has a day"), day);
}

#[test]
fn folder_is_not_carried_into_itself() {
    let (from, _) = two("folder-is-not-carried");
    for to in [from.clone(), from.join("ekler")] {
        assert!(matches!(
            carry(&from, &to, StayBehind),
            Err(CarryError::SameFolder)
        ));
        assert!(matches!(
            carry(&to, &from, StayBehind),
            Err(CarryError::SameFolder)
        ));
    }
}

#[test]
fn file_where_a_folder_is_needed_is_told_and_stays() {
    let (from, to) = two("file-where-a-folder");
    put(&to, "Günlük", "bir dosya");

    let done = carry(&from, &to, StayBehind).expect("the rest is carried over");

    assert_eq!(all_of(&to)["Günlük"], Some("bir dosya".into()));
    assert_eq!(done.left_out.names, ["Günlük"]);
    assert_eq!((done.left_out.count, done.notes), (1, 1));
}

/// Making a link needs a right Windows does not give everyone.
#[cfg(unix)]
#[test]
fn links_are_followed_on_neither_side() {
    use std::os::unix::fs::symlink;
    let (from, to) = two("links-are-followed-on");
    let outside = from.with_file_name("başka");
    put(&outside, "gizli.md", "gizli");
    symlink(&outside, from.join("bağlantı")).expect("the link is made");
    symlink(&outside, to.join("ekler")).expect("the link is made");

    let done = carry(&from, &to, StayBehind).expect("the rest is carried over");

    assert_eq!(done.left_out.names, ["bağlantı", "ekler"]);
    assert_eq!(all_of(&outside).len(), 1);
}

#[test]
fn note_with_a_key_in_it_stays_and_is_named() {
    /// Shaped like a key; none was ever one.
    const KEY: &str = "ghp_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789";
    let (from, to) = two("key");
    put(&from, "Günlük/hesap.md", format!("anahtar: {KEY}"));

    let done = carry(&from, &to, StayBehind).expect("the rest is carried over");

    assert_eq!(done.with_secret.names, ["Günlük/hesap.md"]);
    assert_eq!((done.with_secret.count, done.notes), (1, 2));
    assert!(!to.join("Günlük/hesap.md").exists());
}

#[test]
fn note_with_a_secret_comes_along_where_the_user_wants_it() {
    let (from, to) = two("note-with-a-secret-comes-along");
    put(&from, "hesap.md", "API_KEY=hunter2hunter2\n");

    let done = carry(&from, &to, ComeAlong).expect("it is carried over");

    assert_eq!(done.with_secret.count, 0);
    assert_eq!(all_of(&to)["hesap.md"], all_of(&from)["hesap.md"]);
}
