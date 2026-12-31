//! The threads of Codex: those of its CLI, its app and its editor plugin are
//! all recorded in one folder, a file for each.

use crate::{PastError, entry, millis_of, said, since_epoch};
use phoenix_protocol::{AgentHistoryEntry, AgentKind, EventKind, PastEvent};
use serde_json::{Value, json};
use std::fs::{self, File};
use std::io::{self, BufRead, BufReader};
use std::path::{Path, PathBuf};

/// Beside the threads of today the ones the user put away.
const FOLDERS: [&str; 2] = ["sessions", "archived_sessions"];
/// Year, month and day.
const DEEPEST: usize = 3;
/// What Phoenix calls itself to Codex: those threads are its own chats.
const OWN_THREADS: &str = "phoenix";
/// The names the live conversation has for them too.
const COMMAND_TOOL: &str = "commandExecution";
const FILE_CHANGE_TOOL: &str = "fileChange";

/// Everything Codex keeps in its own folder.
#[derive(Debug, Clone)]
pub struct CodexHistory {
    home: PathBuf,
}

impl CodexHistory {
    pub fn new(home: PathBuf) -> Self {
        Self { home }
    }

    /// Every thread the user began outside of Phoenix, the latest first.
    pub fn list(&self) -> Result<Vec<AgentHistoryEntry>, PastError> {
        let mut threads = Vec::new();
        for path in self.recordings()? {
            // One that is being written or cannot be opened is no reason to
            // show none of the others.
            if let Ok(Some(thread)) = head(&path) {
                threads.push(thread);
            }
        }
        threads.sort_by_key(|thread| std::cmp::Reverse(thread.last_active_ms));
        Ok(threads)
    }

    /// What was said and done in one thread, oldest first.
    pub fn read(&self, thread_id: &str) -> Result<Vec<PastEvent>, PastError> {
        let path = self
            .recordings()?
            .into_iter()
            .find(|path| names_thread(path, thread_id))
            .ok_or(PastError::NotFound)?;
        let mut record = Record::default();
        for_each_line(&path, |line| {
            record.take(line);
            true
        })?;
        Ok(record.whole())
    }

    fn recordings(&self) -> io::Result<Vec<PathBuf>> {
        let mut found = Vec::new();
        for folder in FOLDERS {
            collect(&self.home.join(folder), DEEPEST, &mut found)?;
        }
        Ok(found)
    }
}

fn collect(folder: &Path, deeper: usize, found: &mut Vec<PathBuf>) -> io::Result<()> {
    let files = match fs::read_dir(folder) {
        Ok(files) => files,
        // Codex may never have been used.
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(()),
        Err(error) => return Err(error),
    };
    for file in files {
        let file = file?;
        let path = file.path();
        let kind = file.file_type()?;
        if kind.is_dir() && deeper > 0 {
            collect(&path, deeper - 1, found)?;
        } else if kind.is_file() && path.extension().is_some_and(|it| it == "jsonl") {
            found.push(path);
        }
    }
    Ok(())
}

/// `rollout-<time>-<thread>.jsonl`.
fn names_thread(path: &Path, thread_id: &str) -> bool {
    !thread_id.is_empty()
        && path
            .file_stem()
            .is_some_and(|name| name.to_string_lossy().ends_with(&format!("-{thread_id}")))
}

/// What the list shows of a thread; `None` for one nobody said anything in,
/// one of a helper and one of Phoenix's own.
fn head(path: &Path) -> Result<Option<AgentHistoryEntry>, PastError> {
    let mut meta = Value::Null;
    let mut first = None;
    for_each_line(path, |line| {
        if line["type"] == "session_meta" && meta.is_null() {
            meta = line["payload"].clone();
        } else if let Some(text) = line_said_by_user(line) {
            first = Some(text);
        }
        first.is_none()
    })?;
    let (Some(first), Some(id)) = (first, meta["id"].as_str()) else {
        return Ok(None);
    };
    let is_own = meta["originator"]
        .as_str()
        .is_some_and(|by| by.starts_with(OWN_THREADS));
    if is_own || meta["source"]["subagent"] != Value::Null || !names_thread(path, id) {
        return Ok(None);
    }
    let cwd = meta["cwd"].as_str().unwrap_or_default().to_owned();
    let at_ms = since_epoch(fs::metadata(path)?.modified()?);
    Ok(Some(entry(AgentKind::Codex, id, &first, cwd, at_ms)))
}

fn line_said_by_user(line: &Value) -> Option<String> {
    let mut record = Record::default();
    record.take(line);
    record
        .whole()
        .into_iter()
        .find_map(|event| match event.kind {
            EventKind::UserMessage { text } => Some(text),
            _ => None,
        })
}

/// Until `visit` gives `false`. A line that is no JSON is skipped, as the
/// last one is while it is being written.
fn for_each_line(path: &Path, mut visit: impl FnMut(&Value) -> bool) -> io::Result<()> {
    let mut lines = BufReader::new(File::open(path)?);
    let mut line = Vec::new();
    while lines.read_until(b'\n', &mut line)? > 0 {
        if let Ok(value) = serde_json::from_slice::<Value>(&line)
            && !visit(&value)
        {
            break;
        }
        line.clear();
    }
    Ok(())
}

/// The same talk stands in a recording up to three times, and not every
/// version of Codex writes all of them.
#[derive(Default)]
struct Record {
    /// As Codex's own windows show it.
    items: Vec<PastEvent>,
    /// How versions before that wrote it down.
    notes: Vec<PastEvent>,
    /// What went to the model, with what Codex added to it.
    sent: Vec<PastEvent>,
}

impl Record {
    fn take(&mut self, line: &Value) {
        let at_ms = line["timestamp"]
            .as_str()
            .and_then(millis_of)
            .unwrap_or_default();
        let payload = &line["payload"];
        match (line["type"].as_str(), payload["type"].as_str()) {
            (Some("event_msg"), Some("item_completed")) => {
                self.items.extend(from_item(at_ms, &payload["item"]));
            }
            (Some("event_msg"), Some(kind @ ("user_message" | "agent_message"))) => {
                let text = payload["message"].as_str().unwrap_or_default();
                if !text.is_empty() {
                    let by_user = kind == "user_message";
                    self.notes.push(said(at_ms, by_user, text.to_owned()));
                }
            }
            (Some("response_item"), Some("message")) => {
                let by_user = payload["role"] == "user";
                let text = text_of(&payload["content"]);
                if (by_user || payload["role"] == "assistant") && is_talk(&text) {
                    self.sent.push(said(at_ms, by_user, text));
                }
            }
            _ => {}
        }
    }

    fn whole(self) -> Vec<PastEvent> {
        let has_talk = |events: &[PastEvent]| {
            events
                .iter()
                .any(|event| matches!(event.kind, EventKind::UserMessage { .. }))
        };
        [self.items, self.notes, self.sent]
            .into_iter()
            .find(|events| has_talk(events))
            .unwrap_or_default()
    }
}

/// What Codex puts before the user's words is in tags or is a file of rules.
fn is_talk(text: &str) -> bool {
    !text.is_empty() && !text.starts_with('<') && !text.starts_with("# AGENTS.md")
}

fn text_of(content: &Value) -> String {
    let parts: Vec<&str> = content
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|part| part["text"].as_str())
        .collect();
    parts.join("\n")
}

fn from_item(at_ms: u64, item: &Value) -> Vec<PastEvent> {
    let kind = item["type"].as_str().unwrap_or_default();
    let id = item["id"].as_str().unwrap_or_default().to_owned();
    let (tool, input) = match kind {
        "UserMessage" | "AgentMessage" => {
            let text = text_of(&item["content"]);
            let is_empty = text.trim().is_empty();
            return if is_empty {
                Vec::new()
            } else {
                vec![said(at_ms, kind == "UserMessage", text)]
            };
        }
        "CommandExecution" => (
            COMMAND_TOOL,
            json!({ "command": command(&item["command"]), "cwd": item["cwd"] }),
        ),
        "FileChange" => (
            FILE_CHANGE_TOOL,
            json!({ "changes": changes(&item["changes"]) }),
        ),
        _ => return Vec::new(),
    };
    let started = EventKind::ToolStarted {
        tool_use_id: id.clone(),
        tool: tool.to_owned(),
        input,
    };
    let finished = EventKind::ToolFinished {
        tool_use_id: id,
        is_error: item["status"] != "completed",
        output: item["aggregated_output"]
            .as_str()
            .unwrap_or_default()
            .to_owned(),
    };
    [started, finished]
        .into_iter()
        .map(|kind| PastEvent { at_ms, kind })
        .collect()
}

/// One line, also where it stands word by word.
fn command(command: &Value) -> String {
    match command {
        Value::Array(words) => {
            let words: Vec<&str> = words.iter().filter_map(Value::as_str).collect();
            // The shell it was given to says nothing.
            match words.as_slice() {
                [_, flag, script] if flag.starts_with('-') || flag.starts_with('/') => {
                    (*script).to_owned()
                }
                _ => words.join(" "),
            }
        }
        _ => command.as_str().unwrap_or_default().to_owned(),
    }
}

/// By path in the recording, one after the other in a conversation.
fn changes(changes: &Value) -> Value {
    let Some(by_path) = changes.as_object() else {
        return changes.clone();
    };
    by_path
        .iter()
        .map(|(path, change)| {
            let diff = ["unified_diff", "content"]
                .iter()
                .find_map(|field| change[*field].as_str())
                .unwrap_or_default();
            json!({ "path": path, "kind": { "type": change["type"] }, "diff": diff })
        })
        .collect()
}
