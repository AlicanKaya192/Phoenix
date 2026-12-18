//! T7: a secret that passes through an agent's output never reaches the
//! disk, a search result or the journal in readable form.

use phoenix_protocol::EventKind;
use phoenix_store::{DatabaseKey, Journal, KEY_LEN, MASK, Store};
use std::fs;
use std::path::PathBuf;

/// Key-shaped, not a real credential.
const SECRET: &str = "sk-ant-api03-AbCdEfGhIjKlMnOpQrStUvWxYz0123456789";

fn work_dir(name: &str) -> PathBuf {
    let dir = PathBuf::from(env!("CARGO_TARGET_TMPDIR"))
        .join(format!("t7-{name}-{} ığüşöç", std::process::id()));
    fs::create_dir_all(&dir).expect("work directory is created");
    dir
}

fn file_contains(path: &PathBuf, needle: &str) -> bool {
    let bytes = fs::read(path).expect("file is readable");
    bytes
        .windows(needle.len())
        .any(|window| window == needle.as_bytes())
}

#[test]
fn secret_in_an_event_is_masked_on_disk_in_replay_and_in_search() {
    let path = work_dir("store").join("phoenix.db");
    let key = DatabaseKey::from_bytes(&[5; KEY_LEN]).expect("valid length");
    let store = Store::open(&path, &key).expect("store opens");
    let tool_output = EventKind::ToolFinished {
        tool_use_id: "toolu_01".to_owned(),
        is_error: false,
        output: format!("ANTHROPIC_KEY değeri {SECRET} olarak bulundu"),
    };

    let written = store
        .append("s-1", 1, &tool_output)
        .expect("event is written");

    let expected = EventKind::ToolFinished {
        tool_use_id: "toolu_01".to_owned(),
        is_error: false,
        output: format!("ANTHROPIC_KEY değeri {MASK} olarak bulundu"),
    };
    assert_eq!(written.kind, expected);
    let replayed = store.events_after("s-1", 0).expect("events are readable");
    assert_eq!(replayed, vec![written.clone()]);
    assert!(store.search(SECRET).expect("search runs").is_empty());
    assert_eq!(
        store.search("olarak bulundu").expect("search runs"),
        vec![written]
    );
    drop(store);
    assert!(!file_contains(&path, SECRET));
}

#[test]
fn secret_in_a_journal_line_is_masked_in_the_file() {
    let path = work_dir("journal").join("phoenix.log");
    let journal = Journal::open(&path).expect("journal opens");

    journal
        .record(
            1,
            &format!("adapter failed: Authorization rejected for {SECRET}"),
        )
        .expect("line is written");

    assert!(!file_contains(&path, SECRET));
    assert!(file_contains(&path, MASK));
}
