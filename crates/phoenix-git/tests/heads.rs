mod common;

use common::{Folder, git};
use phoenix_git::head;

#[test]
fn folder_in_a_repository_knows_its_root_and_branch() {
    let folder = Folder::new();
    let repo = folder.repository();

    let found = head(&repo.join("belgeler"))
        .expect("git runs")
        .expect("in a repository");

    assert!(found.root.ends_with("çalışma alanı"), "{found:?}");
    assert_eq!(found.branch.as_deref(), Some("main"));
    assert!(found.has_commit);
}

#[test]
fn loose_commit_has_no_branch_and_a_new_repository_no_commit() {
    let folder = Folder::new();
    let repo = folder.repository();
    git(&repo, &["checkout", "-q", "--detach"]);
    let loose = head(&repo).expect("git runs").expect("in a repository");
    assert_eq!(loose.branch, None);
    assert!(loose.has_commit);

    let new = folder.sub("yeni");
    git(&new, &["init", "-q", "-b", "ilk"]);
    let new = head(&new).expect("git runs").expect("in a repository");
    assert_eq!(new.branch.as_deref(), Some("ilk"));
    assert!(!new.has_commit);
}
