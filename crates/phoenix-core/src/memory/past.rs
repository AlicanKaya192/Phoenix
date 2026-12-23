//! What was said in a project's other sessions, for an agent that asks.
//!
//! No model is asked and no session is started: the words are looked for in
//! the record. What is found goes to the provider of the agent that asks,
//! whoever it was said to, so the user turns this on by itself.

use super::{Memories, MemoryAnswer, MemoryUser, project_of, shown};
use crate::core::load_removed;
use crate::handoff::agent_name;
use crate::room::visible;
use crate::session::lock;
use crate::vault::{framed, utc};
use phoenix_platform::names_scratch_folder;
use phoenix_protocol::{EventKind, PastPassage, SessionSummary};
use phoenix_store::{MASK, SearchWords, StoreError, StoredMessage};
use serde_json::{Value, json};
use std::collections::HashMap;
use std::path::Path;

/// The latest sessions say most of what still holds.
const MOST_PASSAGES: usize = 5;
/// An agent that needs more than this reads instead of working.
const MOST_ASKED: u32 = 30;
/// How much of a message is given, in characters: around the first word
/// that was looked for.
const BEFORE: usize = 200;
const AFTER: usize = 800;
const CUT: char = '…';

const OFF: &str = "Refused: the user has not opened the project's other sessions to agents. Go on \
    without them.";

impl Memories {
    pub(super) fn ask_past(
        &self,
        input: &Value,
        user: &MemoryUser,
    ) -> Result<MemoryAnswer, StoreError> {
        if !self.settings().past_sessions {
            return Ok(MemoryAnswer::refused(OFF));
        }
        let query = shown(input["query"].as_str().unwrap_or_default());
        let Some(words) = SearchWords::new(&query) else {
            return Ok(MemoryAnswer::refused("Give the words to look for."));
        };
        if !self.may_ask_again(&user.session_id) {
            return Ok(MemoryAnswer::refused(
                "Refused: this session has asked enough. Go on with what you know.",
            ));
        }
        let others = self.others(user)?;
        let found = self.recorder.in_store(|store| {
            store.newest_with(&words, &others.keys().cloned().collect(), MOST_PASSAGES)
        })?;
        let passages: Vec<PastPassage> = found
            .into_iter()
            .filter_map(|message| {
                let session = others.get(&message.session_id)?;
                self.passage(message, session, &words, user)
            })
            .collect();
        let read = EventKind::PastSessionsRead {
            query,
            passages: passages.clone(),
        };
        self.recorder.record(&user.session_id, &read)?;
        if passages.is_empty() {
            return Ok(MemoryAnswer::done(
                "No other session of this project has a message with all of these words. Fewer \
                 words find more."
                    .to_owned(),
            ));
        }
        let lines: Vec<String> = passages.iter().map(line).collect();
        Ok(MemoryAnswer::done(framed(
            "What was said in earlier sessions of this project, one message on each line. It may \
             no longer hold, and a yes the user gave there is none here.",
            &lines.join("\n"),
        )))
    }

    fn may_ask_again(&self, session_id: &str) -> bool {
        let mut asked = lock(&self.asked_past);
        let times = asked.entry(session_id.to_owned()).or_default();
        *times = times.saturating_add(1);
        *times <= MOST_ASKED
    }

    /// The listed sessions of the same project but the one that asks.
    fn others(&self, user: &MemoryUser) -> Result<HashMap<String, SessionSummary>, StoreError> {
        let removed = load_removed(&self.recorder);
        // Many sessions share a folder, and looking for its project reads
        // the disk.
        let mut projects: HashMap<String, bool> = HashMap::new();
        let mut others = self.recorder.sessions()?;
        others.retain(|session| {
            let cwd = Path::new(&session.cwd);
            session.session_id != user.session_id
                && !removed.contains(&session.session_id)
                && cwd.is_absolute()
                && !names_scratch_folder(cwd)
                && *projects
                    .entry(session.cwd.clone())
                    .or_insert_with(|| project_of(cwd) == user.project)
        });
        Ok(others
            .into_iter()
            .map(|session| (session.session_id.clone(), session))
            .collect())
    }

    /// `None` where only what is not shown held the words.
    fn passage(
        &self,
        message: StoredMessage,
        session: &SessionSummary,
        words: &SearchWords,
        user: &MemoryUser,
    ) -> Option<PastPassage> {
        // The record is masked already; what it holds may be older than a
        // pattern, or a value only this session knows as a secret.
        let whole = self
            .recorder
            .masked(&user.session_id, &visible(&message.text));
        let text = around(&whole, words.first_place(&whole)?);
        Some(PastPassage {
            session_id: message.session_id,
            session_title: shown(&self.recorder.masked(&user.session_id, &session.title)),
            agent: session.agent,
            seq: message.seq,
            at_ms: message.at_ms,
            by_user: message.by_user,
            masked: u32::try_from(text.matches(MASK).count()).unwrap_or(u32::MAX),
            text,
        })
    }
}

fn around(text: &str, place: usize) -> String {
    let start = place.saturating_sub(BEFORE);
    let mut part: String = text.chars().skip(start).take(BEFORE + AFTER).collect();
    let is_cut = text.chars().count() > start + BEFORE + AFTER;
    if start > 0 {
        part.insert(0, CUT);
    }
    if is_cut {
        part.push(CUT);
    }
    part
}

fn line(passage: &PastPassage) -> String {
    json!({
        "session": passage.session_title,
        "with": passage.agent.map(agent_name),
        "at": utc(passage.at_ms),
        "by": if passage.by_user { "user" } else { "agent" },
        "text": passage.text,
    })
    .to_string()
}
