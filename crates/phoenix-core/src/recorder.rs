//! Writes events to the store and passes them on to whoever is listening.

use crate::secret;
use crate::session::lock;
use crate::tree::Forest;
use phoenix_protocol::{
    AgentQuota, AppPart, Event, EventKind, SearchResult, SecretText, SessionSummary, TurnSpend,
    UserDecision,
};
use phoenix_store::{SearchWords, Store, StoreError, mask_secrets};
use serde_json::Value;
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
}

impl Recorder {
    pub fn new(store: Store) -> Self {
        Self {
            store: Mutex::new(store),
            live: broadcast::Sender::new(LIVE_BUFFER),
            hidden: Mutex::default(),
        }
    }

    /// Stores the event, then announces it as stored (masked, numbered).
    pub fn record(&self, session_id: &str, kind: &EventKind) -> Result<Event, StoreError> {
        let kind = self.without_hidden(session_id, kind);
        let event = self.store().append(session_id, now_ms(), &kind)?;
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
        self.store().events_after(session_id, after_seq)
    }

    pub fn events_since(&self, from_ms: u64) -> Result<Vec<Event>, StoreError> {
        self.store().events_since(from_ms)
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

    pub fn set_setting(&self, name: &str, value: &str) -> Result<(), StoreError> {
        self.store().set_setting(name, value)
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
