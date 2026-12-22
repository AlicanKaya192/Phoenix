//! Writes events to the store and passes them on to whoever is listening.

use crate::tree::Forest;
use phoenix_protocol::{
    AgentQuota, Event, EventKind, SearchResult, SessionSummary, TurnSpend, UserDecision,
};
use phoenix_store::{SearchWords, Store, StoreError, mask_secrets};
use std::collections::HashMap;
use std::sync::{Mutex, MutexGuard};
use std::time::{SystemTime, UNIX_EPOCH};
use tokio::sync::broadcast;

const LIVE_BUFFER: usize = 1024;

pub struct Recorder {
    store: Mutex<Store>,
    live: broadcast::Sender<Event>,
}

impl Recorder {
    pub fn new(store: Store) -> Self {
        Self {
            store: Mutex::new(store),
            live: broadcast::Sender::new(LIVE_BUFFER),
        }
    }

    /// Stores the event, then announces it as stored (masked, numbered).
    pub fn record(&self, session_id: &str, kind: &EventKind) -> Result<Event, StoreError> {
        let event = self.store().append(session_id, now_ms(), kind)?;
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

    pub fn subscribe(&self) -> broadcast::Receiver<Event> {
        self.live.subscribe()
    }

    fn store(&self) -> MutexGuard<'_, Store> {
        self.store
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }
}

/// Milliseconds since the Unix epoch, as events are dated.
pub fn now_ms() -> u64 {
    let since_epoch = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default();
    u64::try_from(since_epoch.as_millis()).unwrap_or(u64::MAX)
}
