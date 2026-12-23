//! Writes events to the store and passes them on to whoever is listening.

use crate::guidelines::{is_invisible, single_spaced};
use crate::secret;
use crate::session::lock;
use crate::tree::Forest;
use phoenix_permission::{memory_tool, room_tool};
use phoenix_protocol::{
    AgentQuota, AppPart, Event, EventKind, RoomTool, SearchResult, SecretText, SessionSummary,
    TurnSpend, UserDecision,
};
use phoenix_store::{SearchWords, Store, StoreError, mask_secrets};
use serde_json::{Value, json};
use std::borrow::Cow;
use std::cmp::Reverse;
use std::collections::{BTreeMap, HashMap, HashSet};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Mutex, MutexGuard};
use std::time::{SystemTime, UNIX_EPOCH};
use tokio::sync::broadcast;

const LIVE_BUFFER: usize = 1024;
/// Past any number the store itself gives, and within what a window can
/// count exactly.
const FIRST_UNKEPT_SEQ: u64 = 1 << 50;
const MOST_UNKEPT_EVENTS: u64 = 1 << 32;

pub struct Recorder {
    store: Mutex<Store>,
    /// The sessions the user does not want kept, each with a log of its own
    /// that is on no disk; `None` once it is let go of.
    unkept: Mutex<BTreeMap<String, Option<Store>>>,
    next_unkept: AtomicU64,
    live: broadcast::Sender<Event>,
    /// Values programs of a running session hold, by session; none of them
    /// may come back through what the agent says or a tool prints.
    hidden: Mutex<HashMap<String, HashSet<String>>>,
    /// The calls of the memory's tools that go on, by session and call.
    memory_calls: Mutex<HashSet<(String, String)>>,
}

impl Recorder {
    pub fn new(store: Store) -> Self {
        Self {
            store: Mutex::new(store),
            unkept: Mutex::default(),
            next_unkept: AtomicU64::new(0),
            live: broadcast::Sender::new(LIVE_BUFFER),
            hidden: Mutex::default(),
            memory_calls: Mutex::default(),
        }
    }

    /// Stores the event, then announces it as stored (masked, numbered).
    pub fn record(&self, session_id: &str, kind: &EventKind) -> Result<Event, StoreError> {
        let kind = self.without_memories(session_id, kind);
        let kind = self.without_hidden(session_id, &kind);
        let at_ms = now_ms();
        let Some(event) = self.in_log_of(session_id, |log| log.append(session_id, at_ms, &kind))?
        else {
            return Ok(Event {
                seq: 0,
                session_id: session_id.to_owned(),
                at_ms,
                kind: kind.into_owned(),
            });
        };
        // Nobody listening is fine; the event is in the store.
        let _ = self.live.send(event.clone());
        Ok(event)
    }

    /// Shows a reply that is still being written, masked as a whole like a
    /// stored one. Nothing of it is kept.
    pub fn show_typing(&self, session_id: &str, text: &str) {
        let passing = Event {
            seq: 0,
            session_id: session_id.to_owned(),
            at_ms: now_ms(),
            kind: EventKind::AssistantTyping {
                text: mask_secrets(text).into_owned(),
            },
        };
        // Nobody listening is fine; the whole reply is recorded later.
        let _ = self.live.send(passing);
    }

    pub fn events_after(&self, session_id: &str, after_seq: u64) -> Result<Vec<Event>, StoreError> {
        let events = self.in_log_of(session_id, |log| log.events_after(session_id, after_seq))?;
        Ok(events.unwrap_or_default())
    }

    /// Has nothing of the session written to a disk. For one that has no
    /// record yet.
    pub(crate) fn keep_nothing_of(&self, session_id: &str) -> Result<(), StoreError> {
        let nth = self.next_unkept.fetch_add(1, Ordering::Relaxed);
        let log = Store::in_memory(FIRST_UNKEPT_SEQ + nth * MOST_UNKEPT_EVENTS)?;
        lock(&self.unkept).insert(session_id.to_owned(), Some(log));
        Ok(())
    }

    pub(crate) fn is_unkept(&self, session_id: &str) -> bool {
        lock(&self.unkept).contains_key(session_id)
    }

    /// Lets go of all there is of a session that is not kept. What its agent
    /// says while it ends goes nowhere.
    pub(crate) fn forget(&self, session_id: &str) {
        if let Some(log) = lock(&self.unkept).get_mut(session_id) {
            *log = None;
        }
    }

    /// `None` for a session that was let go of.
    fn in_log_of<T>(
        &self,
        session_id: &str,
        work: impl FnOnce(&Store) -> Result<T, StoreError>,
    ) -> Result<Option<T>, StoreError> {
        let unkept = lock(&self.unkept);
        if let Some(log) = unkept.get(session_id) {
            return log.as_ref().map(work).transpose();
        }
        drop(unkept);
        work(&self.store()).map(Some)
    }

    /// What `read` finds in the store, and behind it what it finds of the
    /// sessions that are not kept.
    fn everywhere<T>(
        &self,
        read: impl Fn(&Store) -> Result<Vec<T>, StoreError>,
    ) -> Result<Vec<T>, StoreError> {
        let mut found = read(&self.store())?;
        for log in lock(&self.unkept).values().flatten() {
            found.extend(read(log)?);
        }
        Ok(found)
    }

    pub fn events_since(&self, from_ms: u64) -> Result<Vec<Event>, StoreError> {
        self.everywhere(|log| log.events_since(from_ms))
    }

    pub fn sessions(&self) -> Result<Vec<SessionSummary>, StoreError> {
        let mut sessions = self.everywhere(Store::sessions)?;
        for session in &mut sessions {
            session.unkept = self.is_unkept(&session.session_id);
        }
        sessions.sort_by_key(|session| Reverse(session.last_event_at_ms));
        Ok(sessions)
    }

    pub(crate) fn sessions_in_a_turn(&self) -> Result<Vec<String>, StoreError> {
        self.store().sessions_in_a_turn()
    }

    /// Sessions that are not kept are not found.
    pub fn search(
        &self,
        words: &SearchWords,
        limit: usize,
    ) -> Result<Vec<SearchResult>, StoreError> {
        self.store().search(words, limit)
    }

    pub fn spending_since(
        &self,
        from_ms: u64,
    ) -> Result<(Vec<TurnSpend>, Vec<UserDecision>), StoreError> {
        Ok((
            self.everywhere(|log| log.spending_since(from_ms))?,
            self.everywhere(|log| log.user_decisions_since(from_ms))?,
        ))
    }

    /// How the sessions hang together, without the list of them: what of that
    /// is no part of the record, the core knows.
    pub(crate) fn forest(&self) -> Result<Forest, StoreError> {
        let pairs = |read: fn(&Store) -> Result<HashMap<String, u32>, StoreError>| {
            self.everywhere(|log| Ok(read(log)?.into_iter().collect()))
        };
        let names = self.everywhere(|log| Ok(log.definition_names()?.into_iter().collect()))?;
        Ok(Forest {
            sessions: HashMap::new(),
            origins: self.everywhere(Store::origins)?,
            forks: self.everywhere(Store::forks)?,
            messages: pairs(Store::message_counts)?.into_iter().collect(),
            names: names.into_iter().collect(),
        })
    }

    pub fn latest_quotas(&self) -> Result<Vec<AgentQuota>, StoreError> {
        let mut newest: Vec<AgentQuota> = Vec::new();
        for heard in self.everywhere(Store::latest_quotas)? {
            match newest.iter_mut().find(|quota| quota.agent == heard.agent) {
                Some(quota) if quota.at_ms < heard.at_ms => *quota = heard,
                Some(_) => {}
                None => newest.push(heard),
            }
        }
        Ok(newest)
    }

    pub fn setting(&self, name: &str) -> Result<Option<String>, StoreError> {
        self.store().setting(name)
    }

    pub fn set_setting(&self, name: &str, value: &str) -> Result<(), StoreError> {
        self.store().set_setting(name, value)
    }

    /// All of what `work` does to the memories, or nothing of it.
    pub(crate) fn memories<T>(
        &self,
        work: impl FnOnce(&Store) -> Result<T, StoreError>,
    ) -> Result<T, StoreError> {
        self.store().at_once(work)
    }

    /// What `work` does in the store, with nobody else in it.
    pub(crate) fn in_store<T>(
        &self,
        work: impl FnOnce(&Store) -> Result<T, StoreError>,
    ) -> Result<T, StoreError> {
        work(&self.store())
    }

    pub fn subscribe(&self) -> broadcast::Receiver<Event> {
        self.live.subscribe()
    }

    /// From now on none of `values` is recorded of what the session's agent
    /// and its tools say.
    pub(crate) fn hide<'a>(
        &self,
        session_id: &str,
        values: impl IntoIterator<Item = &'a SecretText>,
    ) {
        lock(&self.hidden)
            .entry(session_id.to_owned())
            .or_default()
            .extend(values.into_iter().map(|value| value.0.clone()));
    }

    pub(crate) fn stop_hiding(&self, session_id: &str) {
        lock(&self.hidden).remove(session_id);
    }

    /// `text` as a record of the session would hold it. For what is cut
    /// before it is recorded: a part of a secret would not be recognised.
    pub(crate) fn masked(&self, session_id: &str, text: &str) -> String {
        let hidden = lock(&self.hidden);
        let values = hidden.get(session_id).into_iter().flatten();
        let text = secret::hide_all(text, values.map(String::as_str));
        mask_secrets(&text).into_owned()
    }

    /// Whether the text would not be recorded as it is: something in it is
    /// shaped like a secret, or is a value a server of the session holds. A
    /// character nobody sees must not hide one.
    pub(crate) fn holds_secret(&self, session_id: &str, raw: &str) -> bool {
        let visible: String = raw
            .chars()
            .filter(|char| char.is_whitespace() || !is_invisible(*char))
            .collect();
        [raw, &visible, &single_spaced(&visible)]
            .into_iter()
            .any(|text| self.masked(session_id, text) != *text)
    }

    fn input_holds_secret(&self, session_id: &str, input: &Value) -> bool {
        match input {
            Value::String(text) => self.holds_secret(session_id, text),
            Value::Array(items) => items
                .iter()
                .any(|item| self.input_holds_secret(session_id, item)),
            Value::Object(fields) => fields
                .values()
                .any(|field| self.input_holds_secret(session_id, field)),
            _ => false,
        }
    }

    /// The record is kept for good, and a memory or a note of a room can be
    /// deleted: what their tools are given and give back stays out of it.
    fn without_memories<'a>(&self, session_id: &str, kind: &'a EventKind) -> Cow<'a, EventKind> {
        let call = |tool_use_id: &str| (session_id.to_owned(), tool_use_id.to_owned());
        let mut told = Cow::Borrowed(kind);
        match kind {
            EventKind::ToolStarted {
                tool, tool_use_id, ..
            } if holds_what_can_be_deleted(tool) => {
                lock(&self.memory_calls).insert(call(tool_use_id));
                if let EventKind::ToolStarted { input, .. } = told.to_mut() {
                    *input = json!({});
                }
            }
            EventKind::PermissionRequested { tool, .. } if holds_what_can_be_deleted(tool) => {
                if let EventKind::PermissionRequested { input, .. } = told.to_mut() {
                    *input = json!({});
                }
            }
            // A message is refused for a secret the mask alone does not see.
            EventKind::ToolStarted { tool, input, .. }
            | EventKind::PermissionRequested { tool, input, .. }
                if matches!(room_tool(tool), Some(RoomTool::Post | RoomTool::Ask))
                    && self.input_holds_secret(session_id, input) =>
            {
                if let EventKind::ToolStarted { input, .. }
                | EventKind::PermissionRequested { input, .. } = told.to_mut()
                {
                    *input = json!({});
                }
            }
            EventKind::ToolFinished { tool_use_id, .. }
                if lock(&self.memory_calls).remove(&call(tool_use_id)) =>
            {
                if let EventKind::ToolFinished { output, .. } = told.to_mut() {
                    output.clear();
                }
            }
            EventKind::SessionEnded { .. } => {
                lock(&self.memory_calls).retain(|(session, _)| session != session_id);
            }
            _ => {}
        }
        told
    }

    fn without_hidden<'a>(&self, session_id: &str, kind: &'a EventKind) -> Cow<'a, EventKind> {
        let hidden = lock(&self.hidden);
        let Some(values) = hidden.get(session_id).filter(|values| !values.is_empty()) else {
            return Cow::Borrowed(kind);
        };
        let hide = |text: &mut String| {
            *text = secret::hide_all(text, values.iter().map(String::as_str));
        };
        let mut kind = kind.clone();
        match &mut kind {
            EventKind::AssistantText { text } | EventKind::ToolFinished { output: text, .. } => {
                hide(text);
            }
            EventKind::ToolStarted { input, .. } | EventKind::PermissionRequested { input, .. } => {
                each_text(input, &hide);
            }
            EventKind::ProgressUpdated { steps, .. } => {
                steps.iter_mut().for_each(|step| hide(&mut step.text));
            }
            EventKind::AppShown { title, page, .. } => {
                hide(title);
                hide(&mut page.style);
                for part in &mut page.parts {
                    match part {
                        AppPart::Text { text } => hide(text),
                        AppPart::Open { attributes, .. } => attributes.values_mut().for_each(hide),
                        AppPart::Close { .. } => {}
                    }
                }
            }
            EventKind::PlanProposed { note, lines, .. } => {
                note.iter_mut().for_each(hide);
                for line in lines {
                    hide(&mut line.text);
                    line.paths.iter_mut().for_each(hide);
                }
            }
            _ => {}
        }
        Cow::Owned(kind)
    }

    fn store(&self) -> MutexGuard<'_, Store> {
        self.store
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }
}

fn holds_what_can_be_deleted(tool: &str) -> bool {
    let of_room = room_tool(tool);
    memory_tool(tool).is_some() || matches!(of_room, Some(RoomTool::Read | RoomTool::Note))
}

fn each_text(value: &mut Value, change: &impl Fn(&mut String)) {
    match value {
        Value::String(text) => change(text),
        Value::Array(items) => items.iter_mut().for_each(|item| each_text(item, change)),
        Value::Object(fields) => fields
            .values_mut()
            .for_each(|field| each_text(field, change)),
        Value::Null | Value::Bool(_) | Value::Number(_) => {}
    }
}

/// Milliseconds since the Unix epoch, as events are dated.
pub fn now_ms() -> u64 {
    let since_epoch = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default();
    u64::try_from(since_epoch.as_millis()).unwrap_or(u64::MAX)
}
