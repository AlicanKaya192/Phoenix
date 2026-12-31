//! The CLI's own transcripts, listed and read where they are.

use phoenix_adapter_claude::{ClaudeHistory, HistoryError};
use phoenix_protocol::{AgentHistoryEntry, AgentKind, EventKind};
use serde_json::json;
use std::fs::{self, File};
use std::path::{Path, PathBuf};
use std::time::{Duration, UNIX_EPOCH};

/// 2026-12-18T20:11:02.123Z, worked out apart from the code under test.
const EARLIER_MS: u64 = 1_797_624_662_123;
/// 2026-12-18T20:11:03.000Z.
const LATER_MS: u64 = 1_797_624_663_000;

fn projects_dir(name: &str) -> PathBuf {
    phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("history-{name}"))
}

/// Writes a transcript whose last change is `modified_ms`.
fn transcript(path: &Path, lines: &[serde_json::Value], modified_ms: u64) {
    fs::create_dir_all(path.parent().expect("has a folder")).expect("folder is created");
    let text: String = lines.iter().map(|line| format!("{line}\n")).collect();
    fs::write(path, text).expect("transcript is written");
    File::options()
        .write(true)
        .open(path)
        .expect("transcript opens")
        .set_modified(UNIX_EPOCH + Duration::from_millis(modified_ms))
        .expect("modification time is set");
}

fn user(text: &str) -> serde_json::Value {
    json!({"type": "user", "cwd": "C:/kod/örnek", "message": {"role": "user", "content": text}})
}

fn answer(model: &str) -> serde_json::Value {
    json!({"type": "assistant", "message": {"model": model, "content": []}})
}

#[test]
fn models_used_lately_are_named_newest_first() {
    let root = projects_dir("used-models");
    let project = root.join("C--kod-ornek");
    let long_ago = 1_000;
    transcript(
        &project.join("eski.jsonl"),
        &[answer("claude-opus-4-1")],
        long_ago,
    );
    transcript(
        &project.join("once.jsonl"),
        &[answer("claude-sonnet-5-5"), answer("claude-opus-5-6")],
        EARLIER_MS,
    );
    let padding = user(&"x".repeat(400_000));
    transcript(
        &project.join("sonra.jsonl"),
        &[
            answer("claude-too-far-back"),
            padding,
            answer("claude-opus-5-6"),
            answer("claude-haiku-5-5"),
            answer("<synthetic>"),
            answer("claude-opus --settings x"),
            user("\"model\":\"claude-planted\""),
        ],
        LATER_MS,
    );

    let used = ClaudeHistory::new(root)
        .models_used_since(UNIX_EPOCH + Duration::from_millis(EARLIER_MS))
        .expect("history is readable");

    assert_eq!(
        used,
        ["claude-haiku-5-5", "claude-opus-5-6", "claude-sonnet-5-5"]
    );
}

#[test]
fn sessions_are_listed_newest_first_with_their_title_and_folder() {
    let root = projects_dir("list");
    transcript(
        &root.join("C--kod-ornek").join("aaaa-1111.jsonl"),
        &[
            json!({"type": "user", "isMeta": true, "cwd": "C:/kod/örnek", "message": {"content": "gizli bağlam"}}),
            user("Ders listesine arama kutusu ekle"),
            user("ikinci mesaj"),
        ],
        EARLIER_MS,
    );
    transcript(
        &root.join("C--kod-web").join("bbbb-2222.jsonl"),
        &[
            json!({"type": "custom-title", "customTitle": "eski ad"}),
            json!({"type": "user", "cwd": "C:/kod/web", "message": {"content": [{"type": "text", "text": "ilk istek"}]}}),
            json!({"type": "custom-title", "customTitle": "Giriş ekranı denetimi"}),
        ],
        LATER_MS,
    );

    let entries = ClaudeHistory::new(root)
        .list()
        .expect("history is readable");

    assert_eq!(
        entries,
        vec![
            AgentHistoryEntry {
                agent: AgentKind::Claude,
                agent_session_id: "bbbb-2222".to_owned(),
                title: "Giriş ekranı denetimi".to_owned(),
                cwd: "C:/kod/web".to_owned(),
                last_active_ms: LATER_MS,
                in_list: false,
                taken_over: false,
            },
            AgentHistoryEntry {
                agent: AgentKind::Claude,
                agent_session_id: "aaaa-1111".to_owned(),
                title: "Ders listesine arama kutusu ekle".to_owned(),
                cwd: "C:/kod/örnek".to_owned(),
                last_active_ms: EARLIER_MS,
                in_list: false,
                taken_over: false,
            },
        ]
    );
}

#[test]
fn helper_transcripts_other_files_and_broken_lines_are_left_out() {
    let root = projects_dir("noise");
    let project = root.join("C--kod-ornek");
    transcript(
        &project.join("aaaa-1111.jsonl"),
        &[json!("not an object"), user("asıl oturum")],
        EARLIER_MS,
    );
    fs::OpenOptions::new()
        .append(true)
        .open(project.join("aaaa-1111.jsonl"))
        .and_then(|mut file| std::io::Write::write_all(&mut file, b"{ yarim satir\n"))
        .expect("broken line is appended");
    transcript(
        &project
            .join("aaaa-1111")
            .join("subagents")
            .join("agent-1.jsonl"),
        &[user("yardımcı ajan")],
        LATER_MS,
    );
    fs::write(project.join("notlar.txt"), "metin").expect("file is written");

    let entries = ClaudeHistory::new(root)
        .list()
        .expect("history is readable");

    let titles: Vec<&str> = entries.iter().map(|entry| entry.title.as_str()).collect();
    assert_eq!(titles, vec!["asıl oturum"]);
}

#[test]
fn missing_folder_means_no_history() {
    let root = projects_dir("missing").join("yok");
    let entries = ClaudeHistory::new(root)
        .list()
        .expect("missing folder is fine");
    assert!(entries.is_empty());
}

#[test]
fn transcript_is_read_as_events_without_meta_and_helper_lines() {
    let root = projects_dir("read");
    transcript(
        &root.join("C--kod-ornek").join("aaaa-1111.jsonl"),
        &[
            json!({"type": "custom-title", "customTitle": "ad"}),
            json!({"type": "user", "isMeta": true, "message": {"content": "gizli bağlam"}}),
            user("README'yi oku"),
            json!({"type": "assistant", "message": {"content": [
                {"type": "thinking", "thinking": "düşünce"},
                {"type": "text", "text": "Okuyorum."},
                {"type": "tool_use", "id": "t1", "name": "Read", "input": {"file_path": "README.md"}}
            ]}}),
            json!({"type": "user", "message": {"content": [
                {"type": "tool_result", "tool_use_id": "t1", "content": "# Başlık", "is_error": false}
            ]}}),
            json!({"type": "assistant", "isSidechain": true, "message": {"content": [{"type": "text", "text": "yan iş"}]}}),
            json!({"type": "user", "isCompactSummary": true, "message": {"content": "özet"}}),
        ],
        EARLIER_MS,
    );

    let events = ClaudeHistory::new(root)
        .read("aaaa-1111")
        .expect("transcript is readable");

    assert_eq!(
        events,
        vec![
            EventKind::UserMessage {
                text: "README'yi oku".to_owned()
            },
            EventKind::AssistantText {
                text: "Okuyorum.".to_owned()
            },
            EventKind::ToolStarted {
                tool_use_id: "t1".to_owned(),
                tool: "Read".to_owned(),
                input: json!({"file_path": "README.md"}),
            },
            EventKind::ToolFinished {
                tool_use_id: "t1".to_owned(),
                is_error: false,
                output: "# Başlık".to_owned(),
            },
        ]
    );
}

#[test]
fn id_that_could_leave_the_folder_is_refused() {
    let root = projects_dir("escape");
    transcript(&root.join("gizli.jsonl"), &[user("dışarıda")], EARLIER_MS);
    let history = ClaudeHistory::new(root.join("projects"));

    for id in ["../gizli", "..", "a/b", "a\\b", "", "C:gizli"] {
        assert!(
            matches!(history.read(id), Err(HistoryError::InvalidId)),
            "{id:?} must be refused"
        );
    }
}

#[test]
fn unknown_session_is_reported_as_not_found() {
    let root = projects_dir("unknown");
    fs::create_dir_all(root.join("C--kod-ornek")).expect("folder is created");
    let outcome = ClaudeHistory::new(root).read("cccc-3333");
    assert!(matches!(outcome, Err(HistoryError::NotFound)));
}
