//! The CLI's own transcripts, listed and read in place. Nothing is copied
//! and nothing is written: these files belong to the CLI.
//!
//! The transcript format is the CLI's private business and changes between
//! versions, so every line is read leniently: what is not understood is
//! skipped, never an error.

use crate::translate::{assistant_block, content_blocks, tool_result};
use phoenix_protocol::{AgentHistoryEntry, AgentKind, EventKind};
use serde_json::Value;
use std::fs::{self, File};
use std::io::{self, BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

const TRANSCRIPT_EXTENSION: &str = "jsonl";

#[derive(Debug, thiserror::Error)]
pub enum HistoryError {
    #[error("the session id is not one the CLI would give")]
    InvalidId,
    #[error("no transcript with this session id")]
    NotFound,
    #[error(transparent)]
    Io(#[from] io::Error),
}

/// The CLI's transcript folder: one folder per project, one file per
/// session directly inside it. Deeper files belong to helper agents.
pub struct ClaudeHistory {
    projects_dir: PathBuf,
}

impl ClaudeHistory {
    pub fn new(projects_dir: PathBuf) -> Self {
        Self { projects_dir }
    }

    /// Every session, most recently active first.
    pub fn list(&self) -> io::Result<Vec<AgentHistoryEntry>> {
        let mut entries = Vec::new();
        for path in self.transcripts()? {
            let modified = fs::metadata(&path)?.modified()?;
            let summary = Summary::of(&path)?;
            entries.push(AgentHistoryEntry {
                agent: AgentKind::Claude,
                agent_session_id: session_id(&path),
                title: summary.title(),
                cwd: summary.cwd.unwrap_or_default(),
                last_active_ms: millis_since_epoch(modified),
                in_list: false,
            });
        }
        entries.sort_by_key(|entry| std::cmp::Reverse(entry.last_active_ms));
        Ok(entries)
    }

    /// The conversation of one session: what the user and the agent said
    /// and which tools ran. Helper agents and the CLI's own notes are left
    /// out.
    pub fn read(&self, agent_session_id: &str) -> Result<Vec<EventKind>, HistoryError> {
        if !is_session_id(agent_session_id) {
            return Err(HistoryError::InvalidId);
        }
        let path = self
            .transcripts()?
            .into_iter()
            .find(|path| session_id(path) == agent_session_id)
            .ok_or(HistoryError::NotFound)?;
        let mut events = Vec::new();
        for_each_line(&path, |line| events.extend(conversation_events(line)))?;
        Ok(events)
    }

    fn transcripts(&self) -> io::Result<Vec<PathBuf>> {
        let projects = match fs::read_dir(&self.projects_dir) {
            Ok(projects) => projects,
            // The CLI may never have been used.
            Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(Vec::new()),
            Err(error) => return Err(error),
        };
        let mut transcripts = Vec::new();
        for project in projects {
            let project = project?;
            if !project.file_type()?.is_dir() {
                continue;
            }
            for file in fs::read_dir(project.path())? {
                let file = file?;
                let path = file.path();
                let is_transcript = path
                    .extension()
                    .is_some_and(|extension| extension == TRANSCRIPT_EXTENSION);
                if is_transcript && file.file_type()?.is_file() {
                    transcripts.push(path);
                }
            }
        }
        Ok(transcripts)
    }
}

/// What the list shows of one transcript.
#[derive(Default)]
struct Summary {
    /// The name the user gave the session; the last one counts.
    custom_title: Option<String>,
    first_prompt: Option<String>,
    cwd: Option<String>,
}

impl Summary {
    fn of(path: &Path) -> io::Result<Self> {
        let mut summary = Self::default();
        for_each_line(path, |line| {
            if line["type"] == "custom-title"
                && let Some(title) = line["customTitle"].as_str()
            {
                summary.custom_title = Some(title.to_owned());
            }
            if summary.cwd.is_none() {
                summary.cwd = line["cwd"].as_str().map(str::to_owned);
            }
            if summary.first_prompt.is_none() && line["type"] == "user" && is_conversation(line) {
                summary.first_prompt = user_text(line);
            }
        })?;
        Ok(summary)
    }

    fn title(&self) -> String {
        self.custom_title
            .clone()
            .or_else(|| self.first_prompt.clone())
            .unwrap_or_default()
    }
}

/// Calls `visit` with every line that is a JSON object. Lines that are
/// not, including a half-written last line, are skipped.
fn for_each_line(path: &Path, mut visit: impl FnMut(&Value)) -> io::Result<()> {
    for line in BufReader::new(File::open(path)?).lines() {
        let line = match line {
            Ok(line) => line,
            Err(error) if error.kind() == io::ErrorKind::InvalidData => continue,
            Err(error) => return Err(error),
        };
        if let Ok(value @ Value::Object(_)) = serde_json::from_str::<Value>(&line) {
            visit(&value);
        }
    }
    Ok(())
}

/// Lines the CLI adds for itself (context it injects, summaries of
/// compacted turns) and lines of helper agents are not the conversation.
fn is_conversation(line: &Value) -> bool {
    ["isMeta", "isSidechain", "isCompactSummary"]
        .iter()
        .all(|flag| line[*flag] != true)
}

/// The text the user typed, if the line carries any.
fn user_text(line: &Value) -> Option<String> {
    match &line["message"]["content"] {
        Value::String(text) => Some(text.clone()),
        _ => content_blocks(line).find_map(text_block),
    }
}

fn text_block(block: &Value) -> Option<String> {
    (block["type"] == "text")
        .then(|| block["text"].as_str().map(str::to_owned))
        .flatten()
}

fn conversation_events(line: &Value) -> Vec<EventKind> {
    if !is_conversation(line) {
        return Vec::new();
    }
    let user_message = |text| EventKind::UserMessage { text };
    match line["type"].as_str() {
        Some("user") => match &line["message"]["content"] {
            Value::String(text) => vec![user_message(text.clone())],
            _ => content_blocks(line)
                .filter_map(|block| {
                    text_block(block)
                        .map(user_message)
                        .or_else(|| tool_result(block))
                })
                .collect(),
        },
        Some("assistant") => content_blocks(line).filter_map(assistant_block).collect(),
        _ => Vec::new(),
    }
}

/// Session ids the CLI gives are letters, digits and dashes; anything else
/// could name a path outside the transcript folder.
pub fn is_session_id(id: &str) -> bool {
    !id.is_empty() && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
}

fn session_id(path: &Path) -> String {
    path.file_stem()
        .unwrap_or_default()
        .to_string_lossy()
        .into_owned()
}

fn millis_since_epoch(time: SystemTime) -> u64 {
    time.duration_since(UNIX_EPOCH)
        .map(|elapsed| u64::try_from(elapsed.as_millis()).unwrap_or(u64::MAX))
        .unwrap_or(0)
}
