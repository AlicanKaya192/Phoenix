//! One file sent to a repository, another one on this computer in place of
//! the network.

mod common;

use common::{Folder, git};
use phoenix_git::{FileToSend, send_file};
use std::fs;

#[test]
fn a_file_stands_alone_in_its_branch_and_overwrites_nothing() {
    let folder = Folder::new();
    let origin = folder.repository();
    let before = git(&origin, &["rev-parse", "main"]);
    let path = origin.to_string_lossy().replace('\\', "/");
    let address = format!("file:///{}", path.trim_start_matches('/'));
    let file = folder.sub("yedekler").join("yedek 1.phoenix-backup");
    fs::write(&file, b"\0sifreli\r\n\xff").expect("the file is written");
    let scratch = folder.sub("ge\u{e7}ici").join("bir");
    let sent = FileToSend {
        file: &file,
        name: "yedek 1.phoenix-backup",
        branch: "phoenix-backup/bir",
        message: "Phoenix backup",
        at: 1_700_000_000,
    };

    send_file(&address, "file", sent, &scratch).expect("sent");

    let names = git(&origin, &["ls-tree", "-r", "--name-only", sent.branch]);
    assert_eq!(names, sent.name);
    let size = git(
        &origin,
        &["cat-file", "-s", &format!("{}:{}", sent.branch, sent.name)],
    );
    assert_eq!(size, "11");
    assert_eq!(git(&origin, &["rev-parse", "main"]), before);
    assert!(!scratch.exists());

    // Once more is the same commit.
    send_file(&address, "file", sent, &scratch).expect("it is there already");
    let first = git(&origin, &["rev-parse", sent.branch]);
    fs::write(&file, b"baska").expect("the file is written");
    assert!(send_file(&address, "file", sent, &scratch).is_err());
    assert_eq!(git(&origin, &["rev-parse", sent.branch]), first);

    // Only the protocol that was named, and no option in place of an address.
    assert!(send_file(&address, "https", sent, &scratch).is_err());
    assert!(send_file("--receive-pack=calc", "file", sent, &scratch).is_err());
    assert!(!scratch.exists());
}
