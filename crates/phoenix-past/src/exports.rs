//! The chats of ChatGPT and of Claude's own app are on their companies'
//! computers. What the user can have of them is the export of their account:
//! a folder with one or more files named `conversations`.

use crate::{PastError, first_line, millis_of, said};
use phoenix_protocol::{AgentKind, ChatSource, PastEvent};
use serde_json::Value;
use std::fs;
use std::path::{Path, PathBuf};

/// All files of one export together. They are read as a whole.
const LARGEST_EXPORT: u64 = 1024 * 1024 * 1024;

/// One chat of an export.
#[derive(Debug, Clone, PartialEq)]
pub struct ExportedChat {
    pub source: ChatSource,
    /// Whose agent goes on with it: the same company's.
    pub agent: AgentKind,
    pub id: String,
    pub title: String,
    pub last_active_ms: u64,
    pub talk: Vec<PastEvent>,
}

/// Every chat somebody said something in, the latest first.
pub fn chats_in_export(place: &Path) -> Result<Vec<ExportedChat>, PastError> {
    let files = files_of(place)?;
    if files.is_empty() {
        return Err(PastError::NoExport);
    }
    let mut size = 0;
    for file in &files {
        size += fs::metadata(file)?.len();
    }
    if size > LARGEST_EXPORT {
        return Err(PastError::TooLarge);
    }
    let mut chats = Vec::new();
    for file in files {
        let whole: Value = serde_json::from_slice(&fs::read(file)?).unwrap_or_default();
        chats.extend(whole.as_array().into_iter().flatten().filter_map(chat));
    }
    if chats.is_empty() {
        return Err(PastError::NoExport);
    }
    chats.sort_by_key(|chat| std::cmp::Reverse(chat.last_active_ms));
    Ok(chats)
}

fn files_of(place: &Path) -> Result<Vec<PathBuf>, PastError> {
    let is_one = |path: &Path| {
        let name = path.file_name().unwrap_or_default().to_string_lossy();
        name.starts_with("conversations") && name.ends_with(".json")
    };
    if place.is_file() {
        return Ok(vec![place.to_owned()]
            .into_iter()
            .filter(|it| is_one(it))
            .collect());
    }
    let mut files: Vec<PathBuf> = fs::read_dir(place)?
        .filter_map(|file| Some(file.ok()?.path()))
        .filter(|path| path.is_file() && is_one(path))
        .collect();
    files.sort();
    Ok(files)
}

fn chat(chat: &Value) -> Option<ExportedChat> {
    if chat["mapping"].is_object() {
        of_chatgpt(chat)
    } else if chat["chat_messages"].is_array() {
        of_claude(chat)
    } else {
        None
    }
}

fn of_chatgpt(chat: &Value) -> Option<ExportedChat> {
    // An answer that was asked for again leaves the one before it on another
    // branch; from the last message back there is only what the user saw.
    let messages = &chat["mapping"];
    let mut at = chat["current_node"].as_str();
    let mut talk = Vec::new();
    for _ in 0..messages.as_object()?.len() {
        let Some(node) = at.map(|id| &messages[id]) else {
            break;
        };
        talk.extend(chatgpt_message(&node["message"]));
        at = node["parent"].as_str();
    }
    talk.reverse();
    let id = ["conversation_id", "id"]
        .iter()
        .find_map(|field| chat[*field].as_str())?;
    exported(
        (ChatSource::ChatGpt, AgentKind::Codex),
        (id, &chat["title"]),
        seconds(&chat["update_time"]).or_else(|| seconds(&chat["create_time"])),
        talk,
    )
}

fn chatgpt_message(message: &Value) -> Option<PastEvent> {
    let by_user = match message["author"]["role"].as_str()? {
        "user" => true,
        "assistant" => false,
        _ => return None,
    };
    if message["metadata"]["is_visually_hidden_from_conversation"] == true {
        return None;
    }
    // Pictures and the like stand among the parts as objects.
    let parts: Vec<&str> = message["content"]["parts"]
        .as_array()?
        .iter()
        .filter_map(Value::as_str)
        .collect();
    let text = parts.join("\n");
    let at_ms = seconds(&message["create_time"]).unwrap_or_default();
    (!text.trim().is_empty()).then(|| said(at_ms, by_user, text))
}

fn of_claude(chat: &Value) -> Option<ExportedChat> {
    let talk = chat["chat_messages"]
        .as_array()?
        .iter()
        .filter_map(|message| {
            let by_user = message["sender"] == "human";
            let blocks: Vec<&str> = message["content"]
                .as_array()
                .into_iter()
                .flatten()
                .filter(|block| block["type"] == "text")
                .filter_map(|block| block["text"].as_str())
                .collect();
            let text = if blocks.is_empty() {
                message["text"].as_str().unwrap_or_default().to_owned()
            } else {
                blocks.join("\n\n")
            };
            let at_ms = time(&message["created_at"]).unwrap_or_default();
            (!text.trim().is_empty()).then(|| said(at_ms, by_user, text))
        })
        .collect();
    exported(
        (ChatSource::ClaudeApp, AgentKind::Claude),
        (chat["uuid"].as_str()?, &chat["name"]),
        time(&chat["updated_at"]).or_else(|| time(&chat["created_at"])),
        talk,
    )
}

fn exported(
    (source, agent): (ChatSource, AgentKind),
    (id, title): (&str, &Value),
    at_ms: Option<u64>,
    talk: Vec<PastEvent>,
) -> Option<ExportedChat> {
    let last = talk.last()?.at_ms;
    let title = first_line(title.as_str().unwrap_or_default());
    Some(ExportedChat {
        source,
        agent,
        id: id.to_owned(),
        title,
        last_active_ms: at_ms.unwrap_or(last),
        talk,
    })
}

fn time(value: &Value) -> Option<u64> {
    millis_of(value.as_str()?)
}

/// Seconds since 1970, with a fraction.
#[expect(
    clippy::cast_possible_truncation,
    clippy::cast_sign_loss,
    reason = "a time before 1970 or millions of years from now is none"
)]
fn seconds(value: &Value) -> Option<u64> {
    let seconds = value.as_f64().filter(|it| (0.0..1e12).contains(it))?;
    Some((seconds * 1000.0) as u64)
}
