//! The answers the user kept for a project: "yes, and don't ask in this
//! project for 24 hours".
//!
//! They are read from the encrypted store for every tool call, so one that
//! was removed or has run out holds in no session from then on.

use crate::core::CoreError;
use crate::recorder::{Recorder, now_ms};
use crate::session::{lock, new_id};
use phoenix_permission::{Policy, SavedGrant, ToolCall, is_inside};
use phoenix_protocol::SavedRule;
use phoenix_store::{StoreError, mask_secrets};
use std::cmp::Reverse;
use std::path::Path;
use std::sync::{Arc, Mutex};

/// The store's name for the kept answers.
pub(crate) const SAVED_RULES: &str = "saved_rules";
const KEPT_FOR_MS: u64 = 24 * 60 * 60 * 1000;

pub(crate) struct SavedRules {
    recorder: Arc<Recorder>,
    /// Held while the list is read and written back, so two answers at once
    /// cannot lose one.
    editing: Mutex<()>,
}

impl SavedRules {
    pub(crate) fn new(recorder: Arc<Recorder>) -> Self {
        Self {
            recorder,
            editing: Mutex::new(()),
        }
    }

    /// The rules that hold now, the one that lasts longest first. A list
    /// that cannot be read back holds none.
    pub(crate) fn valid(&self) -> Result<Vec<SavedRule>, StoreError> {
        let now = now_ms();
        let mut rules: Vec<SavedRule> = self
            .recorder
            .setting(SAVED_RULES)?
            .and_then(|saved| serde_json::from_str(&saved).ok())
            .unwrap_or_default();
        rules.retain(|rule| has_time_left(rule, now) && grant(rule).is_some());
        rules.sort_by_key(|rule| Reverse(rule.expires_at_ms));
        Ok(rules)
    }

    /// What the rules of the project in `folder` open now.
    pub(crate) fn grants_in(&self, folder: &Path) -> Vec<SavedGrant> {
        self.valid()
            .unwrap_or_default()
            .iter()
            .filter(|rule| is_same_folder(Path::new(&rule.project), folder))
            .filter_map(grant)
            .collect()
    }

    /// Keeps `pattern` for the project in `folder` from now on.
    pub(crate) fn keep(&self, folder: &Path, tool: &str, pattern: &str) -> Result<(), CoreError> {
        SavedGrant::new(tool, pattern)?;
        let kept = SavedRule {
            id: new_id(),
            project: folder.display().to_string(),
            tool: tool.to_owned(),
            pattern: pattern.to_owned(),
            expires_at_ms: now_ms().saturating_add(KEPT_FOR_MS),
        };
        let _editing = lock(&self.editing);
        let mut rules = self.valid()?;
        // The same answer again only starts its time anew.
        rules.retain(|rule| {
            rule.tool != kept.tool
                || rule.pattern != kept.pattern
                || !is_same_folder(Path::new(&rule.project), folder)
        });
        rules.push(kept);
        Ok(self.store(&rules)?)
    }

    pub(crate) fn remove(&self, id: &str) -> Result<(), StoreError> {
        let _editing = lock(&self.editing);
        let mut rules = self.valid()?;
        rules.retain(|rule| rule.id != id);
        self.store(&rules)
    }

    fn store(&self, rules: &[SavedRule]) -> Result<(), StoreError> {
        let saved = serde_json::to_string(rules).expect("saved rules serialise");
        self.recorder.set_setting(SAVED_RULES, &saved)
    }
}

/// The pattern an answer to `call` could keep. One that holds a secret is
/// not offered: the store would mask it, and it would never match again.
pub(crate) fn offered_pattern(policy: &Policy, call: ToolCall<'_>) -> Option<String> {
    policy
        .saved_pattern(call)
        .filter(|pattern| mask_secrets(pattern) == pattern.as_str())
}

fn grant(rule: &SavedRule) -> Option<SavedGrant> {
    SavedGrant::new(&rule.tool, &rule.pattern).ok()
}

/// A clock that was set back must not make a rule last longer than it was
/// given for.
fn has_time_left(rule: &SavedRule, now: u64) -> bool {
    rule.expires_at_ms
        .checked_sub(now)
        .is_some_and(|left| left > 0 && left <= KEPT_FOR_MS)
}

fn is_same_folder(one: &Path, other: &Path) -> bool {
    is_inside(one, other) && is_inside(other, one)
}
