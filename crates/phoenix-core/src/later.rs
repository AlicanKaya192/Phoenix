//! The messages the user has written for a later time. Each is sent once at
//! most: it leaves the list before it goes out.

use crate::limits::{Limits, Surface};
use crate::recorder::{Recorder, now_ms};
use crate::routine::ON_TIME_MS;
use crate::session::{lock, new_id};
use phoenix_protocol::{
    LATEST_MESSAGE_MS, LONGEST_LATER_MESSAGE, LaterHeld, LaterMessage, LaterRefusal,
    MOST_LATER_MESSAGES, QuotaWait,
};
use phoenix_store::{StoreError, mask_secrets};
use serde::{Deserialize, Serialize};
use std::sync::{Arc, Mutex};
use tokio::sync::Notify;

pub(crate) const LATER_MESSAGES: &str = "later_messages";

/// Why a request came to nothing.
#[derive(Debug, thiserror::Error)]
pub enum LaterFault {
    #[error("refused: {0:?}")]
    Refused(LaterRefusal),
    #[error(transparent)]
    Store(#[from] StoreError),
}

impl From<LaterRefusal> for LaterFault {
    fn from(refusal: LaterRefusal) -> Self {
        Self::Refused(refusal)
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
struct Kept {
    message: LaterMessage,
    /// The user wants it out now, late or not, whatever was said of the quota.
    wanted_now: bool,
}

pub struct LaterMessages {
    recorder: Arc<Recorder>,
    limits: Arc<Limits>,
    kept: Mutex<Vec<Kept>>,
    /// Told when there may be something to send.
    changed: Notify,
}

impl LaterMessages {
    pub(crate) fn new(recorder: Arc<Recorder>, limits: Arc<Limits>) -> Self {
        // What cannot be read back is empty: nothing goes out then.
        let kept = recorder
            .setting(LATER_MESSAGES)
            .ok()
            .flatten()
            .and_then(|saved| serde_json::from_str(&saved).ok())
            .unwrap_or_default();
        Self {
            recorder,
            limits,
            kept: Mutex::new(kept),
            changed: Notify::new(),
        }
    }

    pub fn is_allowed(&self) -> bool {
        self.limits.allows(Surface::Routines)
    }

    /// Those of one chat, the next one first.
    pub fn of(&self, session_id: &str) -> Vec<LaterMessage> {
        let kept = lock(&self.kept);
        let its_own = kept.iter().map(|it| &it.message);
        let mut messages: Vec<LaterMessage> = its_own
            .filter(|message| message.session_id == session_id)
            .cloned()
            .collect();
        messages.sort_by_key(|message| message.at_ms);
        messages
    }

    pub(crate) fn chat_of(&self, id: &str) -> Result<String, LaterRefusal> {
        let kept = lock(&self.kept);
        let found = kept.iter().find(|it| it.message.id == id);
        found
            .map(|it| it.message.session_id.clone())
            .ok_or(LaterRefusal::NoSuchMessage)
    }

    pub(crate) fn add(&self, session_id: &str, text: &str, at_ms: u64) -> Result<(), LaterFault> {
        self.add_at(session_id, text, at_ms, now_ms())
    }

    fn add_at(
        &self,
        session_id: &str,
        text: &str,
        at_ms: u64,
        now_ms: u64,
    ) -> Result<(), LaterFault> {
        let text = self.checked(text, at_ms, now_ms)?;
        self.change(|kept| {
            if kept.len() >= MOST_LATER_MESSAGES {
                return Err(LaterRefusal::TooMany);
            }
            kept.push(Kept {
                message: LaterMessage {
                    id: new_id(),
                    session_id: session_id.to_owned(),
                    text,
                    at_ms,
                    held: None,
                },
                wanted_now: false,
            });
            Ok(())
        })
    }

    pub(crate) fn edit(&self, id: &str, text: &str, at_ms: u64) -> Result<(), LaterFault> {
        let text = self.checked(text, at_ms, now_ms())?;
        self.change(|kept| {
            let it = named(kept, id)?;
            it.message.text = text;
            it.message.at_ms = at_ms;
            it.message.held = None;
            it.wanted_now = false;
            Ok(())
        })
    }

    pub(crate) fn cancel(&self, id: &str) -> Result<(), LaterFault> {
        self.change(|kept| {
            named(kept, id)?;
            kept.retain(|it| it.message.id != id);
            Ok(())
        })
    }

    pub(crate) fn send_now(&self, id: &str) -> Result<(), LaterFault> {
        if !self.is_allowed() {
            return Err(LaterRefusal::LockedByPolicy.into());
        }
        self.change(|kept| {
            named(kept, id)?.wanted_now = true;
            Ok(())
        })
    }

    /// Those of a chat that is deleted.
    pub(crate) fn forget_session(&self, session_id: &str) -> Result<(), StoreError> {
        self.keep(|kept| kept.retain(|it| it.message.session_id != session_id))
    }

    /// Takes what is to go out now off the list. `quota_of` tells what usage
    /// the agent of a chat ran out of.
    pub(crate) fn take_due(
        &self,
        now_ms: u64,
        quota_of: impl Fn(&str) -> Option<QuotaWait>,
    ) -> Result<Vec<LaterMessage>, StoreError> {
        let is_allowed = self.is_allowed();
        let mut due = Vec::new();
        self.keep(|kept| {
            kept.retain_mut(|it| {
                if !is_ready(it, now_ms, is_allowed, &quota_of) {
                    return true;
                }
                due.push(it.message.clone());
                false
            });
        })?;
        due.sort_by_key(|message| message.at_ms);
        Ok(due)
    }

    /// Puts back what could not be handed over, for the user to decide.
    pub(crate) fn was_not_taken(&self, message: LaterMessage) -> Result<(), StoreError> {
        self.keep(|kept| {
            kept.push(Kept {
                message: LaterMessage {
                    held: Some(LaterHeld::NotTaken),
                    ..message
                },
                wanted_now: false,
            });
        })
    }

    /// When the next one is due at the latest.
    pub(crate) fn next_look(&self) -> Option<u64> {
        let kept = lock(&self.kept);
        kept.iter()
            .filter_map(|it| match it.message.held {
                _ if it.wanted_now => Some(0),
                None => Some(it.message.at_ms),
                Some(LaterHeld::Quota { quota }) => quota.resets_at_ms,
                Some(_) => None,
            })
            .min()
    }

    /// Whether one waits for usage and nobody has said until when.
    pub(crate) fn waits_blindly(&self) -> bool {
        lock(&self.kept).iter().any(|it| {
            matches!(it.message.held, Some(LaterHeld::Quota { quota }) if quota.resets_at_ms.is_none())
        })
    }

    pub(crate) async fn changed(&self) {
        self.changed.notified().await;
    }

    fn checked(&self, text: &str, at_ms: u64, now_ms: u64) -> Result<String, LaterRefusal> {
        let text = text.trim();
        if !self.is_allowed() {
            return Err(LaterRefusal::LockedByPolicy);
        }
        if text.is_empty() {
            return Err(LaterRefusal::NoText);
        }
        if text.chars().count() > LONGEST_LATER_MESSAGE {
            return Err(LaterRefusal::TooLong);
        }
        // Masked in the store, it would lack what it is about.
        if mask_secrets(text) != text {
            return Err(LaterRefusal::HoldsSecret);
        }
        if at_ms <= now_ms || at_ms - now_ms > LATEST_MESSAGE_MS {
            return Err(LaterRefusal::BadTime);
        }
        Ok(text.to_owned())
    }

    /// Changes the list at the user's word, or says why not.
    fn change(
        &self,
        change: impl FnOnce(&mut Vec<Kept>) -> Result<(), LaterRefusal>,
    ) -> Result<(), LaterFault> {
        let mut done = Ok(());
        self.keep(|kept| done = change(kept))?;
        done?;
        self.changed.notify_one();
        Ok(())
    }

    /// Writes what `change` has changed, before anybody acts on it.
    fn keep(&self, change: impl FnOnce(&mut Vec<Kept>)) -> Result<(), StoreError> {
        let mut kept = lock(&self.kept);
        let mut now = kept.clone();
        change(&mut now);
        if now != *kept {
            let saved = serde_json::to_string(&now).expect("messages serialise");
            self.recorder.set_setting(LATER_MESSAGES, &saved)?;
            *kept = now;
        }
        Ok(())
    }
}

fn named<'a>(kept: &'a mut [Kept], id: &str) -> Result<&'a mut Kept, LaterRefusal> {
    let found = kept.iter_mut().find(|it| it.message.id == id);
    found.ok_or(LaterRefusal::NoSuchMessage)
}

/// Whether the message goes out now; notes on it why not if its time has come.
fn is_ready(
    it: &mut Kept,
    now_ms: u64,
    is_allowed: bool,
    quota_of: impl Fn(&str) -> Option<QuotaWait>,
) -> bool {
    if it.wanted_now {
        return is_allowed;
    }
    let message = &mut it.message;
    let waited_for_quota = match message.held {
        Some(LaterHeld::Missed | LaterHeld::NotTaken) => return false,
        Some(LaterHeld::Quota { .. }) => true,
        Some(LaterHeld::LockedByPolicy) | None => false,
    };
    if now_ms < message.at_ms {
        return false;
    }
    if !is_allowed {
        message.held = Some(LaterHeld::LockedByPolicy);
        return false;
    }
    if !waited_for_quota && now_ms - message.at_ms > ON_TIME_MS {
        message.held = Some(LaterHeld::Missed);
        return false;
    }
    if let Some(quota) = quota_of(&message.session_id) {
        message.held = Some(LaterHeld::Quota { quota });
        return false;
    }
    true
}

#[cfg(test)]
mod tests;
