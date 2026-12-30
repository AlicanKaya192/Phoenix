//! Skills an agent suggests from work it has done. The suggestion is one
//! event of its session; nothing is kept and no agent is told of the skill
//! until the user adds it, and then it is what they saw.

use super::own::{OwnSkills, SkillAnswer, plain_name};
use crate::guidelines::{revealed, single_spaced};
use crate::recorder::Recorder;
use crate::session::{lock, new_id};
use phoenix_protocol::{EventKind, SkillChanged, SkillSuggestionOutcome};
use phoenix_store::StoreError;
use serde_json::{Value, json};
use std::collections::HashSet;
use std::hash::{BuildHasher, RandomState};
use std::sync::{Arc, Mutex};
use thiserror::Error;

/// In characters. Longer than any skill that is read before work.
const LONGEST_TEXT: usize = 12_000;
const LONGEST_DESCRIPTION: usize = 300;

/// Why an answer to a suggestion settled nothing.
#[derive(Debug, Error)]
pub enum SuggestionError {
    #[error("no such suggestion is open")]
    NotOpen,
    #[error("the suggestion is not the one that was shown")]
    NotWhatWasShown,
    #[error("Phoenix may not look for skills on GitHub")]
    Closed,
    #[error(transparent)]
    Store(#[from] StoreError),
}

pub(crate) struct SkillSuggestions {
    recorder: Arc<Recorder>,
    /// The sessions whose running turn has made one.
    made: Mutex<HashSet<String>>,
    /// Held from the look at the record to the entry in it, so that nothing
    /// is settled twice.
    settling: Mutex<()>,
    fingerprint_key: RandomState,
}

/// What an agent wrote, as it would be added.
#[derive(Debug, PartialEq, Eq)]
struct Draft {
    name: String,
    description: String,
    text: String,
}

impl SkillSuggestions {
    pub fn new(recorder: Arc<Recorder>) -> Self {
        Self {
            recorder,
            made: Mutex::default(),
            settling: Mutex::default(),
            fingerprint_key: RandomState::new(),
        }
    }

    /// The session's turn is over, or a new one starts.
    pub fn start_over(&self, session_id: &str) {
        lock(&self.made).remove(session_id);
    }

    /// Records the suggestion in `input` for the window to show.
    pub fn propose(&self, session_id: &str, input: &Value, skills: &OwnSkills) -> SkillAnswer {
        let draft = match read(input) {
            Ok(draft) => draft,
            Err(why) => return SkillAnswer::refused(why),
        };
        if skills.has(&draft.name) {
            return SkillAnswer::refused(
                "Not shown: Phoenix has a skill of this name already. Do not suggest it again.",
            );
        }
        let holds_secret = [&draft.description, &draft.text]
            .into_iter()
            .any(|text| self.recorder.holds_secret(session_id, text));
        if holds_secret {
            return SkillAnswer::refused(
                "Not shown: something in it looks like a secret. A skill is given to every agent; \
                 write it without.",
            );
        }
        if !lock(&self.made).insert(session_id.to_owned()) {
            return SkillAnswer::refused(
                "Not shown: this turn has made its suggestion. Do not call this again before the \
                 user's next message.",
            );
        }
        let Draft {
            name,
            description,
            text,
        } = draft;
        let whole = json!([name, description, text]).to_string();
        let suggested = EventKind::SkillSuggested {
            suggestion_id: new_id(),
            fingerprint: format!("{:016x}", self.fingerprint_key.hash_one(whole)),
            name,
            description,
            text,
        };
        let _settling = lock(&self.settling);
        if self.recorder.record(session_id, &suggested).is_err() {
            return SkillAnswer::refused("Not shown: the suggestion could not be recorded.");
        }
        SkillAnswer {
            done: true,
            text: "The user sees the suggestion. Nothing is kept unless they add it, and you will \
                   not hear whether they do. Go on without waiting."
                .to_owned(),
        }
    }

    /// Settles a suggestion the user answered, if it is open and what they
    /// saw. One that could not be added stays open.
    pub fn answer(
        &self,
        session_id: &str,
        suggestion_id: &str,
        fingerprint: &str,
        add_to: Option<&OwnSkills>,
    ) -> Result<Option<SkillChanged>, SuggestionError> {
        let _settling = lock(&self.settling);
        let (draft, shown) = self.open(session_id, suggestion_id)?;
        if shown != fingerprint {
            return Err(SuggestionError::NotWhatWasShown);
        }
        let changed =
            add_to.map(|skills| skills.write(&draft.name, &draft.description, &draft.text));
        if let Some(SkillChanged::Refused { .. }) = &changed {
            return Ok(changed);
        }
        let settled = EventKind::SkillSuggestionSettled {
            suggestion_id: suggestion_id.to_owned(),
            outcome: if changed.is_some() {
                SkillSuggestionOutcome::Added
            } else {
                SkillSuggestionOutcome::Dismissed
            },
        };
        self.recorder.record(session_id, &settled)?;
        Ok(changed)
    }

    fn open(&self, session_id: &str, wanted: &str) -> Result<(Draft, String), SuggestionError> {
        let mut open = None;
        for event in self.recorder.events_after(session_id, 0)? {
            match event.kind {
                EventKind::SkillSuggested {
                    suggestion_id,
                    fingerprint,
                    name,
                    description,
                    text,
                } if suggestion_id == wanted => {
                    let draft = Draft {
                        name,
                        description,
                        text,
                    };
                    open = Some((draft, fingerprint));
                }
                EventKind::SkillSuggestionSettled { suggestion_id, .. }
                    if suggestion_id == wanted =>
                {
                    open = None;
                }
                _ => {}
            }
        }
        open.ok_or(SuggestionError::NotOpen)
    }
}

/// The suggestion as it would be added; or what the agent has to do
/// otherwise.
fn read(input: &Value) -> Result<Draft, String> {
    let given = |name: &str| input[name].as_str().unwrap_or_default();
    let name = plain_name(given("name"))
        .ok_or("Not shown: a name is small letters, digits and hyphens, such as release-check.")?;
    let description = single_spaced(given("description")).trim().to_owned();
    let text = given("text").replace("\r\n", "\n").trim().to_owned();
    if description.is_empty() || text.is_empty() {
        return Err("Not shown: say when to use it, and how the work is done.".to_owned());
    }
    for (what, content, longest) in [
        ("description", &description, LONGEST_DESCRIPTION),
        ("text", &text, LONGEST_TEXT),
    ] {
        let length = content.chars().count();
        if length > longest {
            return Err(format!(
                "Not shown: the {what} may have {longest} characters, this one has {length}."
            ));
        }
        // The user must see all that an agent would read later.
        let hides_something = content
            .lines()
            .any(|line| revealed(&line.replace('\t', " ")).is_some());
        if hides_something {
            return Err(format!(
                "Not shown: the {what} has a character nobody can see."
            ));
        }
    }
    Ok(Draft {
        name,
        description,
        text,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn input(name: &str, description: &str, text: &str) -> Value {
        json!({ "name": name, "description": description, "text": text })
    }

    #[test]
    fn suggestion_is_read_as_it_would_be_added() {
        assert_eq!(
            read(&input(
                " Release_Check ",
                "Before\n a  release",
                "\r\n1. Test\r\n2. Tag\n"
            )),
            Ok(Draft {
                name: "release-check".to_owned(),
                description: "Before a release".to_owned(),
                text: "1. Test\n2. Tag".to_owned(),
            })
        );
    }

    #[test]
    fn what_the_user_could_not_judge_is_not_shown() {
        for input in [
            input("../a", "ne zaman", "nasıl"),
            input("a", " ", "nasıl"),
            input("a", "ne zaman", "\n"),
            input("a", "ne zaman", "gizli\u{200b}cümle"),
            input("a", "ne\u{202e} zaman", "nasıl"),
            input("a", &"a".repeat(LONGEST_DESCRIPTION + 1), "nasıl"),
            input("a", "ne zaman", &"a".repeat(LONGEST_TEXT + 1)),
            json!({ "name": "a" }),
            json!(null),
        ] {
            assert!(read(&input).is_err(), "{input}");
        }
        assert!(read(&input("a", "ne zaman", &"ğ".repeat(LONGEST_TEXT))).is_ok());
    }
}
