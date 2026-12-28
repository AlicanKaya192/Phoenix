//! What the agents remember about a project.
//!
//! An agent proposes one short fact; the user answers for each by itself,
//! to the very text they saw. Only what they agreed to is ever found, and
//! only by agents of the same project. What a memory says is data: an agent
//! gets it between two lines that say so.
//!
//! A memory's text is in the memory table alone. The record of a session
//! holds neither what was proposed nor what was found (see
//! [`crate::recorder`]), and the log says who did what without it, so a
//! memory the user deletes is gone.

mod lint;
mod merge;
mod past;

use crate::core::{CoreError, is_model};
use crate::guidelines::{revealed, single_spaced};
use crate::limits::{Chosen, Limits};
use crate::recorder::{Recorder, now_ms};
use crate::session::{lock, new_id};
use crate::vault::framed;
use phoenix_git::{repository_of, true_path};
use phoenix_protocol::{
    AgentKind, EventKind, LONGEST_MEMORY, MemoryAct, MemoryActor, MemoryEntry, MemoryListing,
    MemoryMessage, MemoryOrigin, MemoryProject, MemoryRefusal, MemoryReply, MemoryRequest,
    MemorySettings, MemorySource, MemoryState, MemoryTool, SessionSummary,
};
use phoenix_store::{SearchWords, Store, StoreError, StoredMemory};
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use std::hash::{BuildHasher, RandomState};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

/// The store's name for the memory's settings.
pub(crate) const MEMORY_SETTINGS: &str = "memory_settings";
/// More than one session learns that is worth knowing in the next.
const MOST_IN_A_SESSION: usize = 20;
/// An agent that goes on proposing past this is not even looked at.
const MOST_ATTEMPTS: u32 = 60;
/// More than anyone goes through; the rest is refused until some are
/// answered.
const MOST_WAITING: usize = 50;
const MOST_FOUND: usize = 20;
const LINES_SHOWN: u32 = 200;

const CLOSED: &str = "Refused: the user has the memory off, or this session has no project.";
const KEPT: &str = "It is remembered. Do not propose it again; go on with your work.";
const SHOWN: &str = "The user is shown it. Nothing is remembered until they agree, so do not wait \
    for it and do not propose it again; go on with your work.";

/// What a tool for the memory says to the agent.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MemoryAnswer {
    pub done: bool,
    pub text: String,
}

impl MemoryAnswer {
    fn done(text: String) -> Self {
        Self { done: true, text }
    }

    pub(crate) fn refused(text: &str) -> Self {
        Self {
            done: false,
            text: text.to_owned(),
        }
    }

    pub(crate) fn closed() -> Self {
        Self::refused(CLOSED)
    }
}

/// Who calls a tool for the memory, as the core knows it.
pub(crate) struct MemoryUser {
    pub session_id: String,
    pub project: String,
    pub agent: AgentKind,
    pub name: Option<String>,
}

impl MemoryUser {
    fn actor(&self) -> MemoryActor {
        MemoryActor {
            agent: self.agent,
            name: self.name.clone(),
        }
    }
}

/// What one session has proposed so far; of the texts only marks.
#[derive(Default)]
struct Proposals {
    attempts: u32,
    proposals: HashSet<u64>,
}

/// What is known when a session proposes something.
struct Heard {
    /// This one included.
    attempts: u32,
    /// It proposed this very text before.
    already: bool,
    proposed: usize,
}

pub(crate) struct Memories {
    recorder: Arc<Recorder>,
    limits: Arc<Limits>,
    settings: Mutex<Chosen<MemorySettings>>,
    /// The session each key stands for.
    keys: Mutex<HashMap<String, String>>,
    sessions: Mutex<HashMap<String, Proposals>>,
    /// How often each session looked through the others.
    asked_past: Mutex<HashMap<String, u32>>,
    /// Makes fingerprints no one can work out.
    marks: RandomState,
    /// Held while a model is asked: one question at a time.
    pub(crate) merging: tokio::sync::Mutex<()>,
}

impl Memories {
    pub fn new(recorder: Arc<Recorder>, limits: Arc<Limits>) -> Self {
        let saved = recorder
            .setting(MEMORY_SETTINGS)
            .ok()
            .flatten()
            .and_then(|saved| serde_json::from_str(&saved).ok())
            .unwrap_or_default();
        Self {
            recorder,
            limits,
            settings: Mutex::new(Chosen::new(saved)),
            keys: Mutex::default(),
            sessions: Mutex::default(),
            asked_past: Mutex::default(),
            marks: RandomState::new(),
            merging: tokio::sync::Mutex::default(),
        }
    }

    /// What holds now: the user's choice, or less where the policy file
    /// allows less.
    pub fn settings(&self) -> MemorySettings {
        lock(&self.settings).within(&self.limits)
    }

    /// Merging goes off when the memories would go to somebody else than
    /// before, so that the user agrees to it.
    fn save(&self, mut wanted: MemorySettings) -> Result<(), CoreError> {
        if !merge::named(&wanted).as_ref().is_some_and(is_model) {
            return Err(CoreError::InvalidModel);
        }
        let mut settings = lock(&self.settings);
        let before = settings.within(&self.limits);
        wanted.merge_on &= !before.merge_on || before.merge_agent == wanted.merge_agent;
        let changed = settings.changed_to(wanted, &self.limits)?;
        self.recorder
            .set_setting(MEMORY_SETTINGS, &changed.to_saved())?;
        *settings = changed;
        Ok(())
    }

    /// A new key for a session whose agent is about to start; `None` while
    /// the memory is off. An earlier key of the session opens nothing more.
    pub fn key_for(&self, session_id: &str) -> Option<String> {
        let is_on = self.settings().on;
        let mut keys = lock(&self.keys);
        keys.retain(|_, session| session != session_id);
        is_on.then(|| {
            let key = new_id();
            keys.insert(key.clone(), session_id.to_owned());
            key
        })
    }

    pub fn session_of(&self, key: &str) -> Option<String> {
        lock(&self.keys).get(key).cloned()
    }

    /// The agent is gone. How much it proposed is kept: the session may be
    /// continued.
    pub fn forget_session(&self, session_id: &str) {
        lock(&self.keys).retain(|_, session| session != session_id);
    }

    /// Does what an allowed call asks for.
    pub fn serve(&self, tool: MemoryTool, input: &Value, user: &MemoryUser) -> MemoryAnswer {
        let answer = match tool {
            MemoryTool::Propose => self.propose(input, user),
            MemoryTool::Search => self.search(input, user),
            MemoryTool::AskPast => self.ask_past(input, user),
        };
        answer.unwrap_or_else(|failure| {
            eprintln!("phoenixd: {failure}");
            MemoryAnswer::refused("Phoenix could not read or write the memory.")
        })
    }

    fn propose(&self, input: &Value, user: &MemoryUser) -> Result<MemoryAnswer, StoreError> {
        let raw = input["text"].as_str().unwrap_or_default();
        let text = shown(raw);
        if text.is_empty() {
            return Ok(MemoryAnswer::refused("Give the fact as text."));
        }
        let MemorySettings {
            keeps_unasked,
            keeps_secrets,
            ..
        } = self.settings();
        let heard = self.hear(&user.session_id, &text);
        if heard.attempts > MOST_ATTEMPTS {
            return Ok(MemoryAnswer::refused(
                "Refused: this session has proposed enough. Go on without it.",
            ));
        }
        // Looked for in what the agent wrote, before anything else is done
        // with it. It is kept nowhere, and the log does not say what it was.
        if !keeps_secrets && self.recorder.holds_secret(&user.session_id, raw) {
            return self.not_written(
                user,
                MemoryRefusal::Secret,
                "Nothing was proposed: it holds something shaped like a key or a password. \
                 Secrets are not remembered.",
            );
        }
        if text.chars().count() > LONGEST_MEMORY {
            return self.not_written(
                user,
                MemoryRefusal::TooLong,
                &format!(
                    "Nothing was proposed: a memory is one fact of {LONGEST_MEMORY} characters \
                     at most."
                ),
            );
        }
        if heard.already {
            return Ok(MemoryAnswer::done(SHOWN.to_owned()));
        }
        if heard.proposed >= MOST_IN_A_SESSION {
            return self.not_written(
                user,
                MemoryRefusal::TooMany,
                "Refused: this session has proposed enough. Go on without it.",
            );
        }
        let origin = self.origin(user)?;
        let now = now_ms();
        let memory = StoredMemory {
            id: new_id(),
            project: user.project.clone(),
            text,
            state: if keeps_unasked {
                MemoryState::Kept
            } else {
                MemoryState::Waiting
            },
            origin,
            sources: Vec::new(),
            merged_into: None,
            proposed_at_ms: now,
            kept_at_ms: keeps_unasked.then_some(now),
        };
        let outcome = self.recorder.memories(|store| {
            let there = store.memories(&user.project)?;
            let same = there.iter().find(|other| {
                other.state != MemoryState::Archived && is_same(&other.text, &memory.text)
            });
            if let Some(same) = same {
                return Ok(Outcome::Known(same.state));
            }
            let waiting = there
                .iter()
                .filter(|other| other.state == MemoryState::Waiting);
            if !keeps_unasked && waiting.count() >= MOST_WAITING {
                return Ok(Outcome::TooMany);
            }
            store.add_memory(&memory)?;
            let act = MemoryAct::Proposed {
                id: memory.id.clone(),
                by: user.actor(),
            };
            store.log_memory(now, &user.project, &act)?;
            if keeps_unasked {
                let act = MemoryAct::Saved {
                    id: memory.id.clone(),
                };
                store.log_memory(now, &user.project, &act)?;
            }
            Ok(Outcome::Added)
        })?;
        if !matches!(outcome, Outcome::TooMany) {
            self.note_proposal(&user.session_id, &memory.text);
        }
        match outcome {
            Outcome::Added => {
                let proposed = EventKind::MemoryProposed {
                    memory_id: memory.id,
                };
                self.recorder.record(&user.session_id, &proposed)?;
                let told = if keeps_unasked { KEPT } else { SHOWN };
                Ok(MemoryAnswer::done(told.to_owned()))
            }
            Outcome::Known(MemoryState::Kept) => {
                Ok(MemoryAnswer::done("This is remembered already.".to_owned()))
            }
            Outcome::Known(_) => Ok(MemoryAnswer::done(SHOWN.to_owned())),
            Outcome::TooMany => self.not_written(
                user,
                MemoryRefusal::TooMany,
                "Refused: too many proposals of this project wait for the user. Go on without it.",
            ),
        }
    }

    /// Counts the attempt.
    fn hear(&self, session_id: &str, text: &str) -> Heard {
        let mut sessions = lock(&self.sessions);
        let session = sessions.entry(session_id.to_owned()).or_default();
        session.attempts = session.attempts.saturating_add(1);
        Heard {
            attempts: session.attempts,
            already: session.proposals.contains(&self.mark_of(text)),
            proposed: session.proposals.len(),
        }
    }

    fn note_proposal(&self, session_id: &str, text: &str) {
        lock(&self.sessions)
            .entry(session_id.to_owned())
            .or_default()
            .proposals
            .insert(self.mark_of(text));
    }

    fn mark_of(&self, text: &str) -> u64 {
        self.marks.hash_one(folded(text))
    }

    fn not_written(
        &self,
        user: &MemoryUser,
        reason: MemoryRefusal,
        text: &str,
    ) -> Result<MemoryAnswer, StoreError> {
        let act = MemoryAct::NotWritten {
            by: user.actor(),
            reason,
        };
        self.recorder
            .memories(|store| store.log_memory(now_ms(), &user.project, &act))?;
        Ok(MemoryAnswer::refused(text))
    }

    /// Who proposed it and where, read off the session's record.
    fn origin(&self, user: &MemoryUser) -> Result<MemoryOrigin, StoreError> {
        let record = self.recorder.events_after(&user.session_id, 0)?;
        let model = record.iter().rev().find_map(|event| match &event.kind {
            EventKind::SessionStarted { model, .. } => model.clone(),
            EventKind::ModelChosen { model }
            | EventKind::ModelChanged {
                model: Some(model), ..
            } => Some(model.clone()),
            _ => None,
        });
        let message = record.iter().rev().find(|event| {
            matches!(
                event.kind,
                EventKind::UserMessage { .. } | EventKind::AssistantText { .. }
            )
        });
        Ok(MemoryOrigin {
            agent: user.agent,
            name: user.name.clone(),
            model: model.map(|model| shown(&model)),
            source: MemorySource::Session {
                session_id: user.session_id.clone(),
                message: message.map(|event| MemoryMessage {
                    seq: event.seq,
                    at_ms: event.at_ms,
                }),
            },
        })
    }

    fn search(&self, input: &Value, user: &MemoryUser) -> Result<MemoryAnswer, StoreError> {
        let Some(words) = input["query"].as_str().and_then(SearchWords::new) else {
            return Ok(MemoryAnswer::refused("Give the words to look for."));
        };
        let across_projects = self.settings().across_projects;
        let found: Vec<String> = self.recorder.memories(|store| {
            let mut found = store.memories(&user.project)?;
            if across_projects {
                for (project, ..) in store.memory_projects()? {
                    if project != user.project {
                        found.extend(store.memories(&project)?);
                    }
                }
            }
            found.retain(|memory| {
                memory.state == MemoryState::Kept && words.snippet(&memory.text).is_some()
            });
            found.truncate(MOST_FOUND);
            let act = MemoryAct::Read {
                by: user.actor(),
                count: number(found.len()),
            };
            store.log_memory(now_ms(), &user.project, &act)?;
            Ok(found
                .into_iter()
                .map(|memory| told_of(memory, &user.project))
                .collect())
        })?;
        if found.is_empty() {
            return Ok(MemoryAnswer::done(
                "Nothing with these words is remembered about this project.".to_owned(),
            ));
        }
        Ok(MemoryAnswer::done(framed(
            "What earlier sessions learned about this project, one fact on each line.",
            &found.join("\n"),
        )))
    }

    /// Answers the window. `sessions` are all there are, the last used
    /// first.
    pub fn answer(
        &self,
        request: MemoryRequest,
        sessions: &[SessionSummary],
    ) -> Result<MemoryReply, CoreError> {
        Ok(match request {
            MemoryRequest::SetSettings { settings } => {
                self.save(settings)?;
                MemoryReply::Done
            }
            MemoryRequest::List { project } => MemoryReply::Listing {
                listing: self.listing(project, sessions)?,
            },
            MemoryRequest::OfSession { session_id } => MemoryReply::Entries {
                entries: self.of_session(&session_id, sessions)?,
            },
            MemoryRequest::Answer {
                id,
                fingerprint,
                keep,
            } => self.settle(&id, &fingerprint, keep)?,
            MemoryRequest::Delete { id } => self.delete(&id)?,
            MemoryRequest::Restore { id, fingerprint } => self.restore(&id, &fingerprint)?,
            MemoryRequest::UndoMerge { id } => self.undo_merge(&id)?,
            MemoryRequest::Lint { project } => self.lint(&project)?,
        })
    }

    fn listing(
        &self,
        project: Option<String>,
        sessions: &[SessionSummary],
    ) -> Result<MemoryListing, StoreError> {
        let counted = self.recorder.memories(Store::memory_projects)?;
        let mut projects: Vec<MemoryProject> = Vec::new();
        let used = folders_of(sessions);
        for folder in used
            .into_iter()
            .chain(counted.iter().map(|(folder, ..)| folder.clone()))
        {
            if projects.iter().any(|known| known.folder == folder) {
                continue;
            }
            let count = counted.iter().find(|(counted, ..)| *counted == folder);
            projects.push(MemoryProject {
                waiting: count.map_or(0, |(_, waiting, _)| *waiting),
                kept: count.map_or(0, |(_, _, kept)| *kept),
                folder,
            });
        }
        let project = project.or_else(|| projects.first().map(|first| first.folder.clone()));
        let (memories, log) = match &project {
            Some(project) => self.recorder.memories(|store| {
                Ok((
                    store.memories(project)?,
                    store.memory_log(project, LINES_SHOWN)?,
                ))
            })?,
            None => Default::default(),
        };
        Ok(MemoryListing {
            settings: self.settings(),
            projects,
            project,
            entries: self.entries(&memories, |_| true, sessions),
            log,
        })
    }

    fn of_session(
        &self,
        session_id: &str,
        sessions: &[SessionSummary],
    ) -> Result<Vec<MemoryEntry>, StoreError> {
        let session = sessions
            .iter()
            .find(|session| session.session_id == session_id);
        let Some(session) = session else {
            return Ok(Vec::new());
        };
        let project = project_of(Path::new(&session.cwd));
        let memories = self.recorder.memories(|store| store.memories(&project))?;
        let is_of_session = |memory: &StoredMemory| {
            matches!(&memory.origin.source,
                MemorySource::Session { session_id: from, .. } if from == session_id)
        };
        Ok(self.entries(&memories, is_of_session, sessions))
    }

    fn entries(
        &self,
        memories: &[StoredMemory],
        wanted: impl Fn(&StoredMemory) -> bool,
        sessions: &[SessionSummary],
    ) -> Vec<MemoryEntry> {
        let title_of = |memory: &StoredMemory| match &memory.origin.source {
            MemorySource::Session { session_id, .. } => sessions
                .iter()
                .find(|session| session.session_id == *session_id && !session.removed)
                .map(|session| session.title.clone()),
            MemorySource::Merge => None,
        };
        memories
            .iter()
            .filter(|memory| wanted(memory))
            .map(|memory| MemoryEntry {
                fingerprint: self.fingerprint(memory),
                session_title: title_of(memory),
                stands_for: if memory.state == MemoryState::Waiting {
                    memory.sources.clone()
                } else {
                    memories
                        .iter()
                        .filter(|other| other.merged_into.as_ref() == Some(&memory.id))
                        .map(|other| other.id.clone())
                        .collect()
                },
                id: memory.id.clone(),
                text: memory.text.clone(),
                state: memory.state,
                origin: memory.origin.clone(),
                proposed_at_ms: memory.proposed_at_ms,
                kept_at_ms: memory.kept_at_ms,
            })
            .collect()
    }

    /// Stands for what the user sees of a memory: its text, and what it
    /// would take the place of.
    fn fingerprint(&self, memory: &StoredMemory) -> String {
        let seen = (&memory.id, &memory.text, &memory.sources);
        format!("{:016x}", self.marks.hash_one(seen))
    }

    /// The user's yes or no to one proposal. A no leaves nothing of it but
    /// a line of the log.
    fn settle(&self, id: &str, fingerprint: &str, keep: bool) -> Result<MemoryReply, StoreError> {
        let now = now_ms();
        let deletes_merged = self.settings().deletes_merged;
        self.recorder.memories(|store| {
            let Some(mut memory) = store.memory(id)?.filter(|memory| {
                memory.state == MemoryState::Waiting && self.fingerprint(memory) == fingerprint
            }) else {
                return Ok(MemoryReply::Changed);
            };
            if !keep {
                store.delete_memory(id)?;
                store.log_memory(now, &memory.project, &MemoryAct::Declined)?;
                return Ok(MemoryReply::Done);
            }
            let mut replaced = Vec::new();
            for source in std::mem::take(&mut memory.sources) {
                match store.memory(&source)? {
                    Some(source) if source.state == MemoryState::Kept => replaced.push(source),
                    // The merge says something about a memory that is no
                    // longer one.
                    _ => return Ok(MemoryReply::Changed),
                }
            }
            let act = if replaced.is_empty() {
                MemoryAct::Saved { id: id.to_owned() }
            } else {
                MemoryAct::Merged {
                    id: id.to_owned(),
                    count: number(replaced.len()),
                }
            };
            for mut source in replaced {
                if deletes_merged {
                    let mut others = store.memories(&memory.project)?;
                    // This one's own row still names what it is made of.
                    others.retain(|other| other.id != id);
                    withdraw_merges_of(store, &others, &source.id)?;
                    store.delete_memory(&source.id)?;
                    continue;
                }
                source.state = MemoryState::Archived;
                source.merged_into = Some(id.to_owned());
                store.update_memory(&source)?;
            }
            memory.state = MemoryState::Kept;
            memory.kept_at_ms = Some(now);
            store.update_memory(&memory)?;
            store.log_memory(now, &memory.project, &act)?;
            Ok(MemoryReply::Done)
        })
    }

    /// The text goes for good, and with it every proposal a model wrote out
    /// of it. What it stood for stays in the archive.
    fn delete(&self, id: &str) -> Result<MemoryReply, StoreError> {
        self.recorder.memories(|store| {
            let Some(memory) = store.memory(id)? else {
                return Ok(MemoryReply::Changed);
            };
            let others = store.memories(&memory.project)?;
            withdraw_merges_of(store, &others, id)?;
            for mut other in others {
                if other.merged_into.as_deref() == Some(id) {
                    other.merged_into = None;
                    store.update_memory(&other)?;
                }
            }
            store.delete_memory(id)?;
            store.log_memory(now_ms(), &memory.project, &MemoryAct::Deleted)?;
            Ok(MemoryReply::Done)
        })
    }

    fn restore(&self, id: &str, fingerprint: &str) -> Result<MemoryReply, StoreError> {
        self.recorder.memories(|store| {
            let Some(mut memory) = store.memory(id)?.filter(|memory| {
                memory.state == MemoryState::Archived && self.fingerprint(memory) == fingerprint
            }) else {
                return Ok(MemoryReply::Changed);
            };
            bring_back(store, &mut memory)?;
            let act = MemoryAct::Restored { id: id.to_owned() };
            store.log_memory(now_ms(), &memory.project, &act)?;
            Ok(MemoryReply::Done)
        })
    }

    fn undo_merge(&self, id: &str) -> Result<MemoryReply, StoreError> {
        self.recorder.memories(|store| {
            let Some(mut merged) = store
                .memory(id)?
                .filter(|memory| memory.state == MemoryState::Kept)
            else {
                return Ok(MemoryReply::Changed);
            };
            let others = store.memories(&merged.project)?;
            withdraw_merges_of(store, &others, id)?;
            let mut count = 0;
            for mut source in others {
                if source.merged_into.as_deref() == Some(id) {
                    bring_back(store, &mut source)?;
                    count += 1;
                }
            }
            if count == 0 {
                return Ok(MemoryReply::Changed);
            }
            merged.state = MemoryState::Archived;
            store.update_memory(&merged)?;
            store.log_memory(now_ms(), &merged.project, &MemoryAct::MergeUndone { count })?;
            Ok(MemoryReply::Done)
        })
    }

    /// Looks for memories that say the same and for files that are gone.
    /// It runs here, asks no model and changes no memory.
    fn lint(&self, project: &str) -> Result<MemoryReply, StoreError> {
        let mut kept = self.recorder.memories(|store| store.memories(project))?;
        kept.retain(|memory| memory.state == MemoryState::Kept);
        let findings = lint::look_over(&kept, Path::new(project));
        let act = MemoryAct::Linted {
            findings: number(findings.len()),
        };
        self.recorder
            .memories(|store| store.log_memory(now_ms(), project, &act))?;
        Ok(MemoryReply::Findings { findings })
    }
}

enum Outcome {
    Added,
    /// It is there already, in this state.
    Known(MemoryState),
    TooMany,
}

/// Takes back the proposals a model wrote out of the memory `id`.
fn withdraw_merges_of(store: &Store, others: &[StoredMemory], id: &str) -> Result<(), StoreError> {
    others
        .iter()
        .filter(|other| other.state == MemoryState::Waiting)
        .filter(|other| other.sources.iter().any(|source| source == id))
        .try_for_each(|other| store.delete_memory(&other.id))
}

fn bring_back(store: &Store, memory: &mut StoredMemory) -> Result<(), StoreError> {
    memory.state = MemoryState::Kept;
    memory.merged_into = None;
    store.update_memory(memory)
}

/// The fact, with the name of its project where that is another one.
fn told_of(memory: StoredMemory, project: &str) -> String {
    if memory.project == project {
        return memory.text;
    }
    let name = Path::new(&memory.project).file_name();
    let name = name.map_or_else(
        || memory.project.clone().into(),
        |name| name.to_string_lossy(),
    );
    format!("{} (another project: {})", memory.text, shown(&name))
}

/// The text as the user sees it, and as it is kept: on one line, with what
/// cannot be seen in it written out.
fn shown(raw: &str) -> String {
    let text = single_spaced(raw);
    revealed(&text).unwrap_or(text)
}

fn is_same(one: &str, other: &str) -> bool {
    folded(one) == folded(other)
}

fn folded(text: &str) -> String {
    text.to_lowercase()
}

/// The project a session in `cwd` belongs to. One in a worktree of
/// Phoenix's belongs to the repository's.
pub(crate) fn project_of(cwd: &Path) -> String {
    let folder = true_path(cwd).unwrap_or_else(|_| cwd.to_owned());
    repository_of(&folder).display().to_string()
}

/// The projects of the listed sessions, each once.
fn folders_of(sessions: &[SessionSummary]) -> Vec<String> {
    let mut seen = HashSet::new();
    let mut folders = Vec::new();
    for session in sessions {
        let cwd = PathBuf::from(&session.cwd);
        let has_project = !session.removed && !session.scratch && cwd.is_absolute();
        if !has_project || !seen.insert(session.cwd.as_str()) {
            continue;
        }
        let folder = project_of(&cwd);
        if !folders.contains(&folder) {
            folders.push(folder);
        }
    }
    folders
}

fn number(count: usize) -> u32 {
    u32::try_from(count).unwrap_or(u32::MAX)
}

#[cfg(test)]
mod tests;
