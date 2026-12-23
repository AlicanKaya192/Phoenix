//! Drafts of settings agents show the user.
//!
//! The tool permits nothing and changes nothing, so nobody is asked before a
//! draft is shown and the agent does not wait for what becomes of it. Which
//! settings a draft can change is a list of what is open
//! ([`LookSetting`]); every other name becomes a locked row.
//!
//! The window keeps the settings of its look itself. The core decides what
//! may be changed, keeps the record, and tells the window what to apply. The
//! state of a draft is read from the record each time, so what a card shows
//! after a restart is what can still be done with it.

use crate::recorder::Recorder;
use crate::session::{lock, new_id};
use crate::text::one_line;
use phoenix_protocol::{
    DraftAnswer, DraftOutcome, DraftRow, EventKind, LockedArea, LookChoice, LookSetting,
    MOST_DRAFT_ROWS,
};
use phoenix_store::StoreError;
use serde_json::{Value, json};
use std::collections::HashMap;
use std::hash::{BuildHasher, RandomState};
use std::sync::{Arc, Mutex};

const LONGEST_NAME: usize = 60;
const LONGEST_VALUE: usize = 80;
/// Of one session in one turn.
const MOST_IN_A_TURN: u32 = 5;

/// What the tool says to the agent.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DraftReply {
    pub shown: bool,
    pub text: String,
}

impl DraftReply {
    pub(crate) fn refused(text: &str) -> Self {
        Self {
            shown: false,
            text: text.to_owned(),
        }
    }
}

/// Why nothing came of the user's answer to a draft.
#[derive(Debug, thiserror::Error)]
pub enum DraftError {
    /// Another draft took its place, or it is settled.
    #[error("no such draft is open")]
    NotOpen,
    #[error("the answer does not match the draft that is open")]
    NotWhatWasShown,
    #[error(transparent)]
    Store(#[from] StoreError),
}

/// The draft a session showed last.
struct Draft {
    id: String,
    fingerprint: String,
    changes: Vec<LookChoice>,
    settled: Option<DraftOutcome>,
}

impl Draft {
    /// The one the record ends with.
    fn last_in<'a>(record: impl Iterator<Item = &'a EventKind>) -> Option<Self> {
        let mut last: Option<Self> = None;
        for kind in record {
            match kind {
                EventKind::SettingsDrafted {
                    draft_id,
                    fingerprint,
                    rows,
                } => {
                    last = Some(Self {
                        id: draft_id.clone(),
                        fingerprint: fingerprint.clone(),
                        changes: changes_in(rows),
                        settled: None,
                    });
                }
                EventKind::SettingsDraftSettled { draft_id, outcome } => {
                    if let Some(draft) = last.as_mut().filter(|draft| draft.id == *draft_id) {
                        draft.settled = Some(outcome.clone());
                    }
                }
                _ => {}
            }
        }
        last
    }

    /// What becomes of it with `answer`, and what the window is to apply.
    fn settle(self, answer: DraftAnswer) -> Result<(DraftOutcome, Vec<LookChoice>), DraftError> {
        match (self.settled, answer) {
            (None, DraftAnswer::Dismiss) => Ok((DraftOutcome::Dismissed, Vec::new())),
            (None, DraftAnswer::Save { before }) => {
                let settings = |choices: &[LookChoice]| -> Vec<LookSetting> {
                    choices.iter().map(|choice| choice.setting()).collect()
                };
                if self.changes.is_empty() || settings(&before) != settings(&self.changes) {
                    return Err(DraftError::NotWhatWasShown);
                }
                Ok((DraftOutcome::Saved { before }, self.changes))
            }
            (Some(DraftOutcome::Saved { before }), DraftAnswer::Undo) => {
                Ok((DraftOutcome::Undone, before))
            }
            _ => Err(DraftError::NotOpen),
        }
    }
}

fn changes_in(rows: &[DraftRow]) -> Vec<LookChoice> {
    rows.iter()
        .filter_map(|row| match row {
            DraftRow::Change { to } => Some(*to),
            DraftRow::Locked { .. } | DraftRow::Unfit { .. } => None,
        })
        .collect()
}

pub(crate) struct Drafts {
    recorder: Arc<Recorder>,
    /// How many each session has shown in its running turn.
    shown: Mutex<HashMap<String, u32>>,
    /// Held from the look at the record to the entry in it, so that nothing
    /// is settled twice.
    settling: Mutex<()>,
    fingerprint_key: RandomState,
}

impl Drafts {
    pub fn new(recorder: Arc<Recorder>) -> Self {
        Self {
            recorder,
            shown: Mutex::default(),
            settling: Mutex::default(),
            fingerprint_key: RandomState::new(),
        }
    }

    /// The session's turn is over, or a new one starts.
    pub fn start_over(&self, session_id: &str) {
        lock(&self.shown).remove(session_id);
    }

    /// Counts one more; `false` when the turn has had enough.
    fn count_one(&self, session_id: &str) -> bool {
        let mut shown = lock(&self.shown);
        let count = shown.entry(session_id.to_owned()).or_default();
        *count += 1;
        *count <= MOST_IN_A_TURN
    }

    /// Records the draft in `input` for the window to show.
    pub fn propose(&self, session_id: &str, input: &Value) -> DraftReply {
        if !self.count_one(session_id) {
            return DraftReply::refused(
                "Not shown: this turn has shown enough drafts. Do not call this again before the \
                 user's next message.",
            );
        }
        let hide = |text: &str| self.recorder.masked(session_id, text);
        let rows = match read(input, hide) {
            Ok(rows) => rows,
            Err(why) => return DraftReply::refused(&why),
        };
        let text = told(&rows);
        let drafted = EventKind::SettingsDrafted {
            draft_id: new_id(),
            fingerprint: format!(
                "{:016x}",
                self.fingerprint_key.hash_one(json!(rows).to_string())
            ),
            rows,
        };
        let _settling = lock(&self.settling);
        if self.recorder.record(session_id, &drafted).is_err() {
            return DraftReply::refused("Not shown: the draft could not be recorded.");
        }
        DraftReply { shown: true, text }
    }

    /// Settles the draft the user answered, if it is the session's latest and
    /// what they saw, and tells what the window is to apply.
    pub fn answer(
        &self,
        session_id: &str,
        draft_id: &str,
        fingerprint: &str,
        answer: DraftAnswer,
    ) -> Result<Vec<LookChoice>, DraftError> {
        let _settling = lock(&self.settling);
        let record = self.recorder.events_after(session_id, 0)?;
        let draft = Draft::last_in(record.iter().map(|event| &event.kind))
            .filter(|draft| draft.id == draft_id)
            .ok_or(DraftError::NotOpen)?;
        if draft.fingerprint != fingerprint {
            return Err(DraftError::NotWhatWasShown);
        }
        let (outcome, to_apply) = draft.settle(answer)?;
        let settled = EventKind::SettingsDraftSettled {
            draft_id: draft_id.to_owned(),
            outcome,
        };
        self.recorder.record(session_id, &settled)?;
        Ok(to_apply)
    }
}

/// The rows of a draft, cleaned for the card; or what the agent has to do
/// otherwise.
fn read(input: &Value, hide: impl Fn(&str) -> String) -> Result<Vec<DraftRow>, String> {
    let settings = input["settings"].as_array().filter(|rows| !rows.is_empty());
    let settings = settings.ok_or("Not shown: give the changes as a list of settings.")?;
    if settings.len() > MOST_DRAFT_ROWS {
        return Err(format!(
            "Not shown: a draft may have {MOST_DRAFT_ROWS} rows at most, this one has {}.",
            settings.len()
        ));
    }
    let mut rows = Vec::new();
    let mut named = Vec::new();
    for (row, number) in settings.iter().zip(1..) {
        let name = row["setting"].as_str().unwrap_or_default();
        let shown_name = one_line(name, LONGEST_NAME, &hide);
        if shown_name.is_empty() {
            return Err(format!("Not shown: row {number} names no setting."));
        }
        // The user saves one value for a setting and must see which.
        if named.contains(&name) {
            return Err(format!(
                "Not shown: row {number} names a setting for the second time."
            ));
        }
        named.push(name);
        let value = one_line(&written(&row["value"]), LONGEST_VALUE, &hide);
        rows.push(match LookSetting::named(name) {
            Some(setting) => setting
                .with(&row["value"])
                .map_or(DraftRow::Unfit { setting, value }, |to| DraftRow::Change {
                    to,
                }),
            None => DraftRow::Locked {
                area: LockedArea::named(name),
                name: shown_name,
                value,
            },
        });
    }
    Ok(rows)
}

/// A value as text; empty when there is none.
fn written(value: &Value) -> String {
    match value {
        Value::Null => String::new(),
        Value::String(text) => text.clone(),
        other => other.to_string(),
    }
}

/// What the agent hears of the draft. It names rows by their number and
/// repeats nothing that was in them.
fn told(rows: &[DraftRow]) -> String {
    let changes = changes_in(rows).len();
    let mut lines = vec![if changes == 0 {
        "The user sees the draft, but nothing in it can be saved.".to_owned()
    } else {
        format!(
            "The user sees the draft. {changes} of its {} rows can be saved. Nothing has changed, \
             and only they can save it; you will not hear whether they do. Go on without waiting.",
            rows.len()
        )
    }];
    lines.extend(rows.iter().zip(1..).filter_map(|(row, number)| match row {
        DraftRow::Change { .. } => None,
        DraftRow::Locked { .. } => Some(format!(
            "Row {number} is locked: no draft can change this setting. The user has to do it \
             themselves in Phoenix's settings."
        )),
        DraftRow::Unfit { setting, .. } => Some(format!(
            "Row {number} has a value {} cannot have. It takes {}.",
            setting.name(),
            setting.values()
        )),
    }));
    lines.join("\n")
}

#[cfg(test)]
mod tests;
