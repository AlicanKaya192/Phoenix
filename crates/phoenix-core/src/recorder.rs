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
use serde::de::DeserializeOwned;
use serde_json::{Value, json};
use std::borrow::Cow;
use std::collections::{HashMap, HashSet};
use std::sync::{Mutex, MutexGuard};
use std::time::{SystemTime, UNIX_EPOCH};
use tokio::sync::broadcast;

const LIVE_BUFFER: usize = 1024;

pub struct Recorder {
    store: Mutex<Store>,
    live: broadcast::Sender<Event>,
    /// Values programs of a running session hold, by session; none of them
    /// may come back through what the agent says or a tool prints.
    hidden: Mutex<HashMap<String, HashSet<String>>>,
    /// The calls of the memory's tools that go on, by session and call.
    memory_calls: Mutex<HashSet<(String, String)>>,
    /// The settings the store did not give out when they were asked for.
    unread: Mutex<HashSet<String>>,
}

/// What of a saved list can be read, and whether that is all of it. One entry
/// a newer or older Phoenix wrote does not take the others with it.
pub(crate) fn each_readable<T: DeserializeOwned>(saved: Option<&Value>) -> (Vec<T>, bool) {
    let Some(entries) = saved.and_then(Value::as_array) else {
        return (Vec::new(), false);
    };
    let read: Vec<T> = entries
        .iter()
        .filter_map(|entry| T::deserialize(entry).ok())
        .collect();
    let is_whole = read.len() == entries.len();
    (read, is_whole)
}

impl Recorder {
    pub fn new(store: Store) -> Self {
        Self {
            store: Mutex::new(store),
            live: broadcast::Sender::new(LIVE_BUFFER),
            hidden: Mutex::default(),
            memory_calls: Mutex::default(),
            unread: Mutex::default(),
        }
    }

    /// Stores the event, then announces it as stored (masked, numbered).
    pub fn record(&self, session_id: &str, kind: &EventKind) -> Result<Event, StoreError> {
        let kind = self.without_memories(session_id, kind);
        let kind = self.without_hidden(session_id, &kind);
        let event = self.store().append(session_id, now_ms(), &kind)?;
        // Nobody listening is fine; the event is in the store.
        let _ = self.live.send(event.clone());
        Ok(event)
    }

    /// Stores a chat that was held elsewhere. Nobody is told: it is no news.
    pub fn record_past(
        &self,
        session_id: &str,
        past: &[(u64, EventKind)],
    ) -> Result<(), StoreError> {
        self.store().append_past(session_id, past)
    }

    pub fn ids_of_agents(&self) -> Result<HashSet<String>, StoreError> {
        self.store().ids_of_agents()
    }

    /// Shows a reply that is still being written, masked as a whole like a
    /// stored one. Nothing of it is kept.
    pub fn show_typing(&self, session_id: &str, text: &str) {
        let text = self.masked(session_id, text);
        self.pass_by(session_id, EventKind::AssistantTyping { text });
    }

    /// Tells those who listen now of what is worth nothing afterwards.
    pub(crate) fn pass_by(&self, session_id: &str, kind: EventKind) {
        // Nobody listening is fine.
        let _ = self.live.send(Event {
            seq: 0,
            session_id: session_id.to_owned(),
            at_ms: now_ms(),
            kind,
        });
    }

    pub fn events_after(&self, session_id: &str, after_seq: u64) -> Result<Vec<Event>, StoreError> {
        self.store().events_after(session_id, after_seq)
    }

    pub fn events_since(&self, from_ms: u64) -> Result<Vec<Event>, StoreError> {
        self.store().events_since(from_ms)
    }

    pub(crate) fn delete_session(&self, session_id: &str) -> Result<(), StoreError> {
        self.store().delete_session(session_id, now_ms())
    }

    pub fn sessions(&self) -> Result<Vec<SessionSummary>, StoreError> {
        self.store().sessions()
    }

    pub(crate) fn sessions_in_a_turn(&self) -> Result<Vec<String>, StoreError> {
        self.store().sessions_in_a_turn()
    }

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
        let store = self.store();
        Ok((
            store.spending_since(from_ms)?,
            store.user_decisions_since(from_ms)?,
        ))
    }

    /// How the sessions hang together, without the list of them: what of that
    /// is no part of the record, the core knows.
    pub(crate) fn forest(&self) -> Result<Forest, StoreError> {
        let store = self.store();
        Ok(Forest {
            sessions: HashMap::new(),
            origins: store.origins()?,
            forks: store.forks()?,
            messages: store.message_counts()?,
            names: store.definition_names()?,
        })
    }

    pub fn latest_quotas(&self) -> Result<Vec<AgentQuota>, StoreError> {
        self.store().latest_quotas()
    }

    pub fn setting(&self, name: &str) -> Result<Option<String>, StoreError> {
        self.store().setting(name)
    }

    /// The setting as `read` takes it, which also says whether it could take
    /// all of it. If not, what is saved is kept beside it as well: whatever
    /// is saved next takes its place.
    pub(crate) fn setting_as<T: Default>(
        &self,
        name: &str,
        read: impl FnOnce(&Value) -> (T, bool),
    ) -> T {
        let saved = match self.setting(name) {
            Ok(Some(saved)) => saved,
            Ok(None) => return T::default(),
            Err(_) => {
                lock(&self.unread).insert(name.to_owned());
                return T::default();
            }
        };
        let (value, is_whole) =
            serde_json::from_str(&saved).map_or_else(|_| (T::default(), false), |it| read(&it));
        if !is_whole && self.keep_beside(name, &saved).is_err() {
            lock(&self.unread).insert(name.to_owned());
        }
        value
    }

    /// Under the first name that is free, unless it is there already.
    fn keep_beside(&self, name: &str, saved: &str) -> Result<(), StoreError> {
        let as_kept = mask_secrets(saved);
        for number in 1.. {
            let beside = format!("{name}_unreadable_{number}");
            match self.setting(&beside)? {
                Some(there) if there == as_kept => break,
                Some(_) => {}
                None => return self.set_setting(&beside, saved),
            }
        }
        Ok(())
    }

    /// The first of what could not be read of a setting.
    #[cfg(test)]
    pub(crate) fn kept_beside(&self, name: &str) -> Option<String> {
        let beside = format!("{name}_unreadable_1");
        self.setting(&beside).expect("the store reads")
    }

    pub fn set_setting(&self, name: &str, value: &str) -> Result<(), StoreError> {
        if lock(&self.unread).contains(name) {
            return Err(StoreError::UnreadSetting(name.to_owned()));
        }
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
                if matches!(
                    room_tool(tool),
                    Some(RoomTool::Post | RoomTool::Ask | RoomTool::Wait)
                ) && self.input_holds_secret(session_id, input) =>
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
