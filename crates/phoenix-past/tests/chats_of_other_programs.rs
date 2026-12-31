//! The chats of other programs, in folders made like theirs.

use phoenix_past::{AntigravityHistory, CodexHistory, PastError, chats_in_export};
use phoenix_protocol::{AgentKind, ChatSource, EventKind, PastEvent};
use rusqlite::Connection;
use serde_json::{Value, json};
use std::fs;
use std::path::{Path, PathBuf};

fn dir(name: &str) -> PathBuf {
    phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("past-{name}"))
}

/// Who said what, and the tools by name.
fn talk(events: &[PastEvent]) -> Vec<String> {
    events
        .iter()
        .map(|event| match &event.kind {
            EventKind::UserMessage { text } => format!("user: {text}"),
            EventKind::AssistantText { text } => format!("agent: {text}"),
            EventKind::ToolStarted { tool, input, .. } => format!("{tool} {input}"),
            EventKind::ToolFinished { is_error, .. } => format!("ended {is_error}"),
            other => format!("{other:?}"),
        })
        .collect()
}

fn thread(home: &Path, id: &str, meta: Value, lines: &[Value]) {
    let folder = home.join("sessions/2026/12/18");
    fs::create_dir_all(&folder).expect("the folder is made");
    let mut head = json!({ "id": id, "cwd": "C:/kod/örnek", "originator": "codex_desktop", "source": "vscode" });
    if let (Some(head), Value::Object(meta)) = (head.as_object_mut(), meta) {
        head.extend(meta);
    }
    let mut text = json!({ "type": "session_meta", "payload": head }).to_string();
    for line in lines {
        text.push('\n');
        text.push_str(&line.to_string());
    }
    // The last line is still being written.
    text.push_str("\n{\"type\": \"event_m");
    fs::write(
        folder.join(format!("rollout-2026-12-18T20-11-02-{id}.jsonl")),
        text,
    )
    .expect("the thread is written");
}

fn line(kind: &str, payload: Value) -> Value {
    json!({ "timestamp": "2026-12-18T20:11:02.123Z", "type": kind, "payload": payload })
}

fn message(role: &str, text: &str) -> Value {
    line(
        "response_item",
        json!({ "type": "message", "role": role, "content": [{ "type": "input_text", "text": text }] }),
    )
}

fn item(item: Value) -> Value {
    line(
        "event_msg",
        json!({ "type": "item_completed", "item": item }),
    )
}

#[test]
fn threads_of_codex_are_read_as_its_own_windows_show_them() {
    let home = dir("codex");
    let said = |kind: &str, text: &str| {
        item(json!({ "type": kind, "id": "i", "content": [{ "type": "Text", "text": text }] }))
    };
    thread(
        &home,
        "aaaa-1",
        json!({}),
        &[
            message("user", "<environment_context>…</environment_context>"),
            message("user", "Testleri düzelt"),
            said("UserMessage", "Testleri düzelt\nlütfen"),
            item(
                json!({ "type": "CommandExecution", "id": "c", "command": ["pwsh", "-Command", "cargo test"], "cwd": "C:/kod", "status": "completed" }),
            ),
            item(
                json!({ "type": "FileChange", "id": "d", "changes": { "a.rs": { "type": "update", "unified_diff": "+x" } }, "status": "failed" }),
            ),
            item(json!({ "type": "Reasoning", "id": "r", "summary_text": ["gizli"] })),
            said("AgentMessage", "Düzelttim."),
        ],
    );
    let history = CodexHistory::new(home);

    let threads = history.list().expect("listed");
    assert_eq!(threads.len(), 1);
    assert_eq!(threads[0].title, "Testleri düzelt");
    assert_eq!(threads[0].cwd, "C:/kod/örnek");
    assert_eq!(threads[0].agent, AgentKind::Codex);

    let events = history.read("aaaa-1").expect("read");
    assert_eq!(
        talk(&events),
        [
            "user: Testleri düzelt\nlütfen",
            r#"commandExecution {"command":"cargo test","cwd":"C:/kod"}"#,
            "ended false",
            r#"fileChange {"changes":[{"diff":"+x","kind":{"type":"update"},"path":"a.rs"}]}"#,
            "ended true",
            "agent: Düzelttim.",
        ]
    );
    assert_eq!(events[0].at_ms, 1_797_624_662_123);
    assert!(matches!(history.read("aaaa"), Err(PastError::NotFound)));
    assert!(matches!(history.read(""), Err(PastError::NotFound)));
}

#[test]
fn threads_of_older_versions_are_read_too() {
    let home = dir("codex-old");
    let note = |kind: &str, text: &str| line("event_msg", json!({ "type": kind, "message": text }));
    thread(
        &home,
        "b-1",
        json!({}),
        &[
            message("user", "ikisi de"),
            note("user_message", "Notlu"),
            note("agent_message", "Evet"),
        ],
    );
    thread(
        &home,
        "b-2",
        json!({}),
        &[
            message("developer", "kurallar"),
            message("user", "# AGENTS.md instructions"),
            message("user", "Yalın"),
            message("assistant", "Tamam"),
        ],
    );
    let history = CodexHistory::new(home);
    let read = |id| talk(&history.read(id).expect("read"));
    assert_eq!(read("b-1"), ["user: Notlu", "agent: Evet"]);
    assert_eq!(read("b-2"), ["user: Yalın", "agent: Tamam"]);
}

#[test]
fn threads_that_are_no_chat_of_the_users_are_not_listed() {
    let home = dir("codex-none");
    let asked = [message("user", "Merhaba")];
    thread(&home, "c-1", json!({ "originator": "phoenix" }), &asked);
    thread(
        &home,
        "c-2",
        json!({ "source": { "subagent": "review" } }),
        &asked,
    );
    thread(&home, "c-3", json!({}), &[]);
    let listed = |home: PathBuf| CodexHistory::new(home).list().expect("listed");
    assert!(listed(home).is_empty());
    assert!(listed(dir("codex-never-used")).is_empty());
}

/// An index of Antigravity 2.4 with one conversation, and one nobody spoke in.
fn index(home: &Path, id: &str) {
    let folder = home.join("antigravity");
    fs::create_dir_all(&folder).expect("the folder is made");
    let index = Connection::open(folder.join("conversation_summaries.db")).expect("opens");
    index
        .execute_batch(
            "CREATE TABLE conversation_summaries (conversation_id text, preview text,
                 workspace_uris text, last_modified_time datetime, parent_conversation_id text);
             CREATE VIRTUAL TABLE conversations_fts USING fts5(conversation_id UNINDEXED,
                 chunk_index UNINDEXED, user_step_byte_offsets UNINDEXED,
                 agent_step_byte_offsets UNINDEXED, title, user_body, agent_body);",
        )
        .expect("the tables are made");
    for (id, parent) in [(id, ""), ("sessiz", ""), ("yardimci", id)] {
        index
            .execute(
                "INSERT INTO conversation_summaries VALUES
                 (?1, 'Önizleme', '[\"file:///c:/kod/%C3%B6rnek\"]', '2026-12-18 20:11:02.123+00:00', ?2)",
                [id, parent],
            )
            .expect("it is listed");
    }
    let row = "INSERT INTO conversations_fts VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)";
    let said = "Bir site yap\nRengi değiştir";
    let second = said.find("Rengi").expect("it is there");
    index
        .execute(row, (id, -1, "", "", "Site", "", ""))
        .expect("its title");
    index
        .execute(
            row,
            (
                id,
                0,
                format!("[[0,0],[4,{second}]]").into_bytes(),
                b"[[2,0],[6,8]]".to_vec(),
                "",
                said,
                "Yaptım\nOldu",
            ),
        )
        .expect("what was said");
}

#[test]
fn conversations_of_antigravity_are_read_from_its_index() {
    let home = dir("antigravity");
    index(&home, "g-1");
    let history = AntigravityHistory::new(home);
    let listed = history.list().expect("listed");
    assert_eq!(listed.len(), 1, "{listed:?}");
    assert_eq!(listed[0].title, "Site");
    assert_eq!(listed[0].cwd, "C:/kod/örnek");
    assert_eq!(listed[0].last_active_ms, 1_797_624_662_123);
    assert_eq!(
        talk(&history.read("g-1").expect("read")),
        [
            "user: Bir site yap",
            "agent: Yaptım",
            "user: Rengi değiştir",
            "agent: Oldu"
        ]
    );
    assert!(matches!(history.read("yok"), Err(PastError::NotFound)));
}

#[test]
fn a_file_antigravity_does_not_keep_that_way_is_no_error() {
    let home = dir("antigravity-other");
    let folder = home.join("antigravity");
    fs::create_dir_all(&folder).expect("the folder is made");
    fs::write(folder.join("conversation_summaries.db"), "başka").expect("written");
    let history = AntigravityHistory::new(home);
    assert!(history.list().expect("listed").is_empty());
    assert!(history.read("g-1").is_err());
}

#[test]
fn an_export_of_chatgpt_gives_what_the_user_saw_last() {
    let folder = dir("chatgpt");
    let node = |parent: Option<&str>, role: &str, text: Value, at: f64| {
        json!({ "parent": parent, "message": {
            "author": { "role": role }, "create_time": at,
            "content": { "content_type": "text", "parts": [text] },
        }})
    };
    let chat = json!({
        "title": "Tarif", "conversation_id": "k-1", "update_time": 1_797_624_663.0, "current_node": "yeni",
        "mapping": {
            "kok": { "parent": null, "message": null },
            "sistem": node(Some("kok"), "system", json!("gizli"), 1.0),
            "soru": node(Some("sistem"), "user", json!("Kek tarifi"), 1_797_624_662.123),
            "eski": node(Some("soru"), "assistant", json!("Eski cevap"), 3.0),
            "arac": node(Some("soru"), "tool", json!("arandı"), 3.0),
            "yeni": node(Some("arac"), "assistant", json!("Yeni cevap"), 4.0),
        },
    });
    let picture = json!({
        "title": "Resim", "id": "k-2", "create_time": 5.0, "current_node": "a",
        "mapping": { "a": node(None, "user", json!({ "asset_pointer": "x" }), 5.0) },
    });
    fs::write(
        folder.join("conversations-000.json"),
        json!([chat, picture]).to_string(),
    )
    .expect("written");
    fs::write(folder.join("user.json"), "{}").expect("written");

    let chats = chats_in_export(&folder).expect("read");
    assert_eq!(chats.len(), 1);
    assert_eq!(
        (chats[0].source, chats[0].agent),
        (ChatSource::ChatGpt, AgentKind::Codex)
    );
    assert_eq!(
        (chats[0].id.as_str(), chats[0].title.as_str()),
        ("k-1", "Tarif")
    );
    assert_eq!(chats[0].last_active_ms, 1_797_624_663_000);
    assert_eq!(
        talk(&chats[0].talk),
        ["user: Kek tarifi", "agent: Yeni cevap"]
    );
    assert_eq!(chats[0].talk[0].at_ms, 1_797_624_662_123);
}

#[test]
fn an_export_of_claude_is_read_from_the_file_itself_as_well() {
    let folder = dir("claude-export");
    let file = folder.join("conversations.json");
    let said = |sender: &str, text: &str| json!({ "sender": sender, "text": text, "created_at": "2026-12-18T20:11:02.123Z" });
    let mut answer = said("assistant", "düşünce ve cevap");
    answer["content"] =
        json!([{ "type": "thinking", "thinking": "gizli" }, { "type": "text", "text": "Cevap" }]);
    let chat = json!({
        "uuid": "u-1", "name": "Gezi", "updated_at": "2026-12-18T20:11:03Z",
        "chat_messages": [said("human", "Nereye gideyim?"), answer],
    });
    fs::write(
        &file,
        json!([chat, { "uuid": "u-2", "name": "Boş", "chat_messages": [] }]).to_string(),
    )
    .expect("written");
    for place in [&folder, &file] {
        let chats = chats_in_export(place).expect("read");
        assert_eq!(chats.len(), 1);
        assert_eq!(
            (chats[0].source, chats[0].agent),
            (ChatSource::ClaudeApp, AgentKind::Claude)
        );
        assert_eq!(
            talk(&chats[0].talk),
            ["user: Nereye gideyim?", "agent: Cevap"]
        );
    }
}

#[test]
fn a_folder_without_an_export_says_so() {
    let folder = dir("no-export");
    assert!(matches!(chats_in_export(&folder), Err(PastError::NoExport)));
    fs::write(folder.join("conversations.json"), "bozuk").expect("written");
    assert!(matches!(chats_in_export(&folder), Err(PastError::NoExport)));
    assert!(matches!(
        chats_in_export(&folder.join("yok")),
        Err(PastError::Io(_))
    ));
}
