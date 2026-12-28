//! Looks for secrets in everything that goes into a backup. The record is
//! masked when it is written; what an older version wrote may not be.

use super::arrival::part_of;
use phoenix_protocol::{BackupPart, BackupSecret, BackupSecrets, SessionSummary};
use phoenix_store::{
    StoreError, StoredCard, StoredEvent, StoredMemory, holds_secret, json_holds_secret, mask_json,
    mask_secrets,
};
use serde_json::Value;
use std::collections::HashMap;

/// More places than anyone looks at one by one.
const PLACES_TOLD: usize = 20;

enum Place {
    Event {
        session_id: String,
        event: u32,
        at_ms: u64,
    },
    Setting(BackupPart),
}

/// What becomes of a secret on its way into a backup.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum Secrets {
    /// The backup is not written, and the user is told where it is.
    LookedFor,
    /// The user has seen the places and wants the backup without them.
    Hidden,
    /// Nobody looks for any: the user wants it so.
    Kept,
}

pub(super) struct Search {
    secrets: Secrets,
    /// How many events of each session went by.
    seen: HashMap<String, u32>,
    places: Vec<Place>,
    total: u32,
}

impl Search {
    pub fn new(secrets: Secrets) -> Self {
        Self {
            secrets,
            seen: HashMap::new(),
            places: Vec::new(),
            total: 0,
        }
    }

    fn hides(&self) -> bool {
        self.secrets == Secrets::Hidden
    }

    /// Whether the text must not go into the backup as it is.
    fn is_kept_out(&self, text: &str) -> bool {
        self.secrets != Secrets::Kept && holds_secret(text)
    }

    /// The value as it goes into the backup; `None` when it must not.
    pub fn take_setting(&mut self, name: &str, value: &str) -> Option<String> {
        self.take_text(part_of(name), value.to_owned())
    }

    fn take_text(&mut self, part: BackupPart, mut text: String) -> Option<String> {
        if self.hides() && holds_secret(&text) {
            text = mask_secrets(&text).into_owned();
        }
        if self.is_kept_out(&text) {
            self.found(Place::Setting(part));
            return None;
        }
        Some(text)
    }

    /// The same for a memory, whose text is all that anyone wrote of it.
    pub fn take_memory(&mut self, mut memory: StoredMemory) -> Option<StoredMemory> {
        memory.text = self.take_text(BackupPart::Memory, memory.text)?;
        Some(memory)
    }

    /// The same for what was written in a room, a message or a note.
    pub fn take_room_text(&mut self, text: String) -> Option<String> {
        self.take_text(BackupPart::Rooms, text)
    }

    /// The same for a card of a task board.
    pub fn take_card(&mut self, card: &StoredCard) -> Option<StoredCard> {
        let mut stored = card.clone();
        let card = &mut stored.card;
        let texts = [&mut card.title, &mut card.details, &mut card.label];
        let mut is_open = false;
        for text in texts {
            if self.hides() && holds_secret(text) {
                *text = mask_secrets(text).into_owned();
            }
            is_open |= self.is_kept_out(text);
        }
        if is_open {
            self.found(Place::Setting(BackupPart::TaskBoards));
            return None;
        }
        Some(stored)
    }

    /// The same for an event.
    pub fn take_event(
        &mut self,
        mut event: StoredEvent,
    ) -> Result<Option<StoredEvent>, StoreError> {
        let count = self.seen.entry(event.session_id.clone()).or_default();
        *count += 1;
        let place = Place::Event {
            session_id: event.session_id.clone(),
            event: *count,
            at_ms: u64::try_from(event.at_ms).unwrap_or_default(),
        };
        let mut payload: Value = serde_json::from_str(&event.payload)?;
        if self.secrets == Secrets::Kept {
            return Ok(Some(event));
        }
        if self.hides() && json_holds_secret(&payload) {
            mask_json(&mut payload);
            event.payload = payload.to_string();
        }
        if json_holds_secret(&payload) {
            self.found(place);
            return Ok(None);
        }
        Ok(Some(event))
    }

    fn found(&mut self, place: Place) {
        self.total = self.total.saturating_add(1);
        if self.places.len() < PLACES_TOLD {
            self.places.push(place);
        }
    }

    pub fn found_any(&self) -> bool {
        self.total > 0
    }

    pub fn sessions(&self) -> u32 {
        u32::try_from(self.seen.len()).unwrap_or(u32::MAX)
    }

    pub fn events(&self) -> u32 {
        self.seen.values().sum()
    }

    /// The places as the user knows them: by the titles of the sessions,
    /// which may hold the very secret.
    pub fn told(self, sessions: &[SessionSummary]) -> BackupSecrets {
        let title_of = |id: &str| {
            let session = sessions.iter().find(|session| session.session_id == id);
            session.map_or_else(String::new, |session| {
                mask_secrets(&session.title).into_owned()
            })
        };
        let places = self
            .places
            .into_iter()
            .map(|place| match place {
                Place::Event {
                    session_id,
                    event,
                    at_ms,
                } => BackupSecret::Event {
                    title: title_of(&session_id),
                    session_id,
                    event,
                    at_ms,
                },
                Place::Setting(part) => BackupSecret::Setting { part },
            })
            .collect();
        BackupSecrets {
            places,
            total: self.total,
        }
    }
}
