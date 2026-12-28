//! The pictures the CLI keeps of the windows an agent worked in.

use phoenix_adapter_claude::clear_pictures;
use std::fs::{self, File};
use std::path::Path;
use std::time::{Duration, SystemTime};

const HOUR: Duration = Duration::from_secs(3_600);

fn file(path: &Path, age: Duration) {
    fs::create_dir_all(path.parent().expect("has a folder")).expect("folder is created");
    fs::write(path, "x").expect("file is written");
    File::options()
        .write(true)
        .open(path)
        .expect("file opens")
        .set_modified(SystemTime::now() - age)
        .expect("modification time is set");
}

#[test]
fn only_old_pictures_of_phoenix_go() {
    let root = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), "resimler");
    let kept = root.join("C--proje/77118768/tool-results");
    let old = kept.join("mcp-phoenix-blob-1798472642510-dd3kve.png");
    let others = [
        root.join("C--proje/77118768.jsonl"),
        root.join("C--proje/mcp-phoenix-blob-1-a.png"),
        kept.join("mcp-figma-blob-1798472642510-dd3kve.png"),
        kept.join("mcp-phoenix-blob-1798472642510-dd3kve.txt"),
        kept.join("hook-1-stdout.txt"),
    ];
    let new = kept.join("mcp-phoenix-blob-1798472652358-q3kawc.png");
    file(&old, HOUR);
    file(&new, Duration::ZERO);
    for other in &others {
        file(other, HOUR);
    }

    assert_eq!(clear_pictures(&root, HOUR / 2), 1);

    assert!(!old.exists() && new.exists());
    assert!(others.iter().all(|other| other.exists()));
    assert_eq!(clear_pictures(&root.join("yok"), HOUR), 0);
}
