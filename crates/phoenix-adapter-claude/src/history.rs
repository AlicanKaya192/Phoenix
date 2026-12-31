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
use std::io::{self, BufRead, BufReader, Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::thread;
use std::time::{SystemTime, UNIX_EPOCH};

const TRANSCRIPT_EXTENSION: &str = "jsonl";
const READERS: usize = 4;
/// How much of a transcript's end is read for the models it names. Whole
/// transcripts can be hundreds of megabytes together.
const TAIL_BYTES: u64 = 256 * 1024;
const MODEL_PREFIX: &str = "claude-";
const TITLE_LINE: &str = "custom-title";
/// A line that names the session holds little else; a longer one, such as a
/// tool's output, is not searched for a name.
const LONGEST_TITLE_LINE: usize = 16 * 1024;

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
#[derive(Debug, Clone)]
pub struct ClaudeHistory {
    projects_dir: PathBuf,
}

impl ClaudeHistory {
    pub fn new(projects_dir: PathBuf) -> Self {
        Self { projects_dir }
    }

    /// Every session, most recently active first.
    pub fn list(&self) -> io::Result<Vec<AgentHistoryEntry>> {
        let transcripts = self.transcripts()?;
        let next = AtomicUsize::new(0);
        let read_some = || -> io::Result<Vec<AgentHistoryEntry>> {
            let mut entries = Vec::new();
            while let Some(path) = transcripts.get(next.fetch_add(1, Ordering::Relaxed)) {
                entries.push(entry(path)?);
            }
            Ok(entries)
        };
        // Transcripts can be gigabytes together; one reader takes seconds.
        let mut entries = thread::scope(|scope| -> io::Result<Vec<AgentHistoryEntry>> {
            let readers: Vec<_> = (0..READERS).map(|_| scope.spawn(read_some)).collect();
            let mut entries = Vec::new();
            for reader in readers {
                let read = reader
                    .join()
                    .map_err(|_| io::Error::other("a reader failed"))?;
                entries.extend(read?);
            }
            Ok(entries)
        })?;
        entries.sort_by_key(|entry| std::cmp::Reverse(entry.last_active_ms));
        Ok(entries)
    }

    /// The ids of the models that answered near the end of the sessions
    /// active since `since`, the latest first.
    pub fn models_used_since(&self, since: SystemTime) -> io::Result<Vec<String>> {
        let mut recent = Vec::new();
        for path in self.transcripts()? {
            let modified = fs::metadata(&path)?.modified()?;
            if modified >= since {
                recent.push((modified, path));
            }
        }
        recent.sort_by(|a, b| b.cmp(a));
        let mut models: Vec<String> = Vec::new();
        for (_, path) in recent {
            for model in models_at_the_end(&path)?.into_iter().rev() {
                if !models.contains(&model) {
                    models.push(model);
                }
            }
        }
        Ok(models)
    }

    /// The conversation of one session: what the user and the agent said
    /// and which tools ran. Helper agents and the CLI's own notes are left
    /// out.
    pub fn read(&self, agent_session_id: &str) -> Result<Vec<EventKind>, HistoryError> {
        let mut events = Vec::new();
        self.visit(agent_session_id, |line| {
            events.extend(conversation_events(line))
        })?;
        Ok(events)
    }

    /// The same, each with the time its line has.
    pub fn read_line_by_line(
        &self,
        agent_session_id: &str,
    ) -> Result<Vec<(Option<String>, EventKind)>, HistoryError> {
        let mut events = Vec::new();
        self.visit(agent_session_id, |line| {
            let at = line["timestamp"].as_str().map(str::to_owned);
            events.extend(
                conversation_events(line)
                    .into_iter()
                    .map(|kind| (at.clone(), kind)),
            );
        })?;
        Ok(events)
    }

    fn visit(&self, agent_session_id: &str, visit: impl FnMut(&Value)) -> Result<(), HistoryError> {
        if !is_session_id(agent_session_id) {
            return Err(HistoryError::InvalidId);
        }
        let path = self
            .transcripts()?
            .into_iter()
            .find(|path| session_id(path) == agent_session_id)
            .ok_or(HistoryError::NotFound)?;
        Ok(for_each_line(&path, visit)?)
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

fn entry(path: &Path) -> io::Result<AgentHistoryEntry> {
    let modified = fs::metadata(path)?.modified()?;
    let summary = Summary::of(path)?;
    Ok(AgentHistoryEntry {
        agent: AgentKind::Claude,
        agent_session_id: session_id(path),
        title: summary.title(),
        cwd: summary.cwd.unwrap_or_default(),
        last_active_ms: millis_since_epoch(modified),
        in_list: false,
        taken_over: false,
    })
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
        let mut lines = BufReader::new(File::open(path)?);
        let mut line = Vec::new();
        while lines.read_until(b'\n', &mut line)? > 0 {
            // Reading a line as JSON costs far more than reading it, and
            // most lines of a long transcript say nothing about its name.
            if summary.wants(&line)
                && let Ok(value) = serde_json::from_slice::<Value>(&line)
            {
                summary.take_from(&value);
            }
            line.clear();
        }
        Ok(summary)
    }

    fn wants(&self, line: &[u8]) -> bool {
        self.cwd.is_none()
            || self.first_prompt.is_none()
            || (line.len() <= LONGEST_TITLE_LINE
                && line
                    .windows(TITLE_LINE.len())
                    .any(|part| part == TITLE_LINE.as_bytes()))
    }

    fn take_from(&mut self, line: &Value) {
        if line["type"] == TITLE_LINE
            && let Some(title) = line["customTitle"].as_str()
        {
            self.custom_title = Some(title.to_owned());
        }
        if self.cwd.is_none() {
            self.cwd = line["cwd"].as_str().map(str::to_owned);
        }
        if self.first_prompt.is_none() && line["type"] == "user" && is_conversation(line) {
            self.first_prompt = user_text(line);
        }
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
fn for_each_line(path: &Path, visit: impl FnMut(&Value)) -> io::Result<()> {
    for_each_line_of(File::open(path)?, visit)
}

fn for_each_line_of(source: impl Read, mut visit: impl FnMut(&Value)) -> io::Result<()> {
    for line in BufReader::new(source).lines() {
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

fn models_at_the_end(path: &Path) -> io::Result<Vec<String>> {
    let mut file = File::open(path)?;
    let length = file.metadata()?.len();
    // The first line read this way may be cut; it is then no JSON object.
    file.seek(SeekFrom::Start(length.saturating_sub(TAIL_BYTES)))?;
    let mut models = Vec::new();
    for_each_line_of(file, |line| {
        if line["type"] == "assistant"
            && let Some(model) = line["message"]["model"].as_str()
            && is_model_id(model)
        {
            models.push(model.to_owned());
        }
    })?;
    Ok(models)
}

/// The id becomes an argument of the CLI, so nothing else passes. The CLI
/// writes names of its own, such as `<synthetic>`, in the same place.
fn is_model_id(id: &str) -> bool {
    id.starts_with(MODEL_PREFIX)
        && id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || "-.[]".contains(c))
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
