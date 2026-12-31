//! The chats that are really on this computer: only how many there are is written.

use phoenix_past::{AntigravityHistory, CodexHistory};
use phoenix_protocol::EventKind;
use std::env;
use std::path::PathBuf;

fn home() -> PathBuf {
    ["USERPROFILE", "HOME"]
        .into_iter()
        .find_map(env::var_os)
        .map(PathBuf::from)
        .expect("a home folder")
}

#[test]
#[ignore = "reads the chats on this computer"]
fn chats_of_this_computer_can_be_read() {
    let codex = CodexHistory::new(home().join(".codex"));
    let antigravity = AntigravityHistory::new(home().join(".gemini"));
    let listed = [
        ("codex", codex.list().expect("codex is listed")),
        (
            "antigravity",
            antigravity.list().expect("antigravity is listed"),
        ),
    ];

    for (program, chats) in listed {
        for chat in &chats {
            let read = match program {
                "codex" => codex.read(&chat.agent_session_id),
                _ => antigravity.read(&chat.agent_session_id),
            };
            let events = read.expect("a listed chat can be read");
            let count = |of: fn(&EventKind) -> bool| events.iter().filter(|e| of(&e.kind)).count();
            println!(
                "{program}: {} said, {} answered, {} tools; a title: {}; a folder: {}; a time: {}",
                count(|kind| matches!(kind, EventKind::UserMessage { .. })),
                count(|kind| matches!(kind, EventKind::AssistantText { .. })),
                count(|kind| matches!(kind, EventKind::ToolStarted { .. })),
                !chat.title.is_empty(),
                !chat.cwd.is_empty(),
                chat.last_active_ms > 0,
            );
        }
        println!("{program}: {} chats", chats.len());
    }
}
