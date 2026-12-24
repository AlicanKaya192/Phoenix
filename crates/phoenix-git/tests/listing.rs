//! The names of a repository's files, from another repository on this
//! computer in place of the network.

mod common;

use common::{Folder, commit, git, write};
use phoenix_git::remote_files;

#[test]
fn names_come_without_content_and_nothing_stays() {
    let folder = Folder::new();
    let origin = folder.repository();
    git(&origin, &["config", "uploadpack.allowFilter", "true"]);
    write(&origin, "skills/ozet/SKILL.md", "metin");
    write(&origin, "şerh.md", "x");
    commit(&origin, "ilk");
    // A link, whatever this computer makes of one.
    let target = git(&origin, &["hash-object", "-w", "şerh.md"]);
    let link = format!("120000,{},skills/bag", target.trim());
    git(&origin, &["update-index", "--add", "--cacheinfo", &link]);
    git(&origin, &["commit", "-q", "-m", "bağ"]);
    let path = origin.to_string_lossy().replace('\\', "/");
    let address = format!("file:///{}", path.trim_start_matches('/'));
    let scratch = folder.sub("geçici").join("bir");

    let listed = remote_files(&address, "file", &scratch).expect("listed");

    let files: Vec<_> = listed
        .files
        .iter()
        .map(|file| (file.path.as_str(), file.is_link))
        .collect();
    assert!(files.contains(&("skills/bag", true)), "{files:?}");
    assert!(
        files.contains(&("skills/ozet/SKILL.md", false)),
        "{files:?}"
    );
    assert!(files.contains(&("şerh.md", false)), "{files:?}");
    let head = git(&origin, &["rev-parse", "HEAD"]);
    assert_eq!(listed.commit, head.trim());
    assert!(!scratch.exists());

    // Only the protocol that was named, and no option in place of an address.
    assert!(remote_files(&address, "https", &scratch).is_err());
    assert!(remote_files("--upload-pack=calc", "file", &scratch).is_err());
    assert!(!scratch.exists());
}
