//! The questions agents ask when they are stuck: whom each waits for, and
//! when it goes on to the user. An answer decides something; it never gives
//! a permission.

use crate::session::lock;
use phoenix_protocol::{AgentPermissions, AskedBefore};
use std::collections::{HashMap, HashSet};
use std::sync::Mutex;
use tokio::sync::oneshot;

/// A question on its way to a decision.
pub(crate) struct Asking {
    pub question: String,
    pub choices: Vec<String>,
    /// The agents that had it before the user.
    pub asked: Vec<AskedBefore>,
    /// What the turn was held to in which it was asked. An answer opens no
    /// more than that.
    pub limit: Option<AgentPermissions>,
    waits_for: Option<Other>,
    /// Dropped with the question, so that its card closes.
    _open: Option<oneshot::Sender<()>>,
}

struct Other {
    session_id: String,
    mail_id: String,
    /// Its turn with the question has begun.
    has_it: bool,
}

impl Asking {
    pub fn new(question: String, choices: Vec<String>, limit: Option<AgentPermissions>) -> Self {
        Self {
            question,
            choices,
            asked: Vec::new(),
            limit,
            waits_for: None,
            _open: None,
        }
    }

    /// The choice `text` stands for: its number, or its words.
    fn chosen(&self, text: &str) -> Option<&str> {
        let text = text.trim();
        let numbered = text
            .parse::<usize>()
            .ok()
            .and_then(|number| self.choices.get(number.checked_sub(1)?));
        numbered
            .or_else(|| self.choices.iter().find(|choice| *choice == text))
            .map(String::as_str)
    }
}

/// A choice another agent made for the one that asked. Phoenix words it, so
/// nothing that agent wrote comes with it.
pub(crate) struct Chosen {
    pub question: String,
    pub choice: String,
    pub limit: Option<AgentPermissions>,
}

#[derive(Default)]
pub(crate) struct Askings {
    /// By the session that asked; it has one at a time.
    open: Mutex<HashMap<String, Asking>>,
    /// What each session has asked, so that no question goes round again.
    asked: Mutex<HashMap<String, HashSet<String>>>,
}

impl Askings {
    pub fn is_open(&self, session_id: &str) -> bool {
        lock(&self.open).contains_key(session_id)
    }

    /// Whether the session asks this for the first time; from now on it has.
    pub fn is_new(&self, session_id: &str, question: &str) -> bool {
        lock(&self.asked)
            .entry(session_id.to_owned())
            .or_default()
            .insert(question.to_lowercase())
    }

    pub fn wait_for_agent(
        &self,
        session_id: &str,
        mut asking: Asking,
        other: AskedBefore,
        other_session_id: String,
        mail_id: String,
    ) {
        asking.asked.push(other);
        asking.waits_for = Some(Other {
            session_id: other_session_id,
            mail_id,
            has_it: false,
        });
        lock(&self.open).insert(session_id.to_owned(), asking);
    }

    /// The question is with the user until the receiver's other end is gone.
    pub fn wait_for_user(&self, session_id: &str, mut asking: Asking) -> oneshot::Receiver<()> {
        let (open, closed) = oneshot::channel();
        asking.waits_for = None;
        asking._open = Some(open);
        lock(&self.open).insert(session_id.to_owned(), asking);
        closed
    }

    /// Whether `session_id` waits, itself or through others, for `other`.
    pub fn waits_for(&self, session_id: &str, other: &str) -> bool {
        let open = lock(&self.open);
        let mut at = session_id;
        for _ in 0..=open.len() {
            let Some(next) = open.get(at).and_then(|asking| asking.waits_for.as_ref()) else {
                return false;
            };
            if next.session_id == other {
                return true;
            }
            at = &next.session_id;
        }
        false
    }

    /// The choice `by` makes for `asker` by writing `text` to it.
    pub fn chosen(&self, by: &str, asker: &str, text: &str) -> Option<Chosen> {
        let open = lock(&self.open);
        let asking = open.get(asker)?;
        if asking.waits_for.as_ref()?.session_id != by {
            return None;
        }
        Some(Chosen {
            question: asking.question.clone(),
            choice: asking.chosen(text)?.to_owned(),
            limit: asking.limit,
        })
    }

    /// `by` has written to `asker`: the question it was asked is answered.
    pub fn answered(&self, by: &str, asker: &str) {
        lock(&self.open).retain(|session, asking| {
            session != asker
                || asking
                    .waits_for
                    .as_ref()
                    .is_none_or(|other| other.session_id != by)
        });
    }

    pub fn delivered(&self, mail_id: &str) {
        for asking in lock(&self.open).values_mut() {
            if let Some(other) = &mut asking.waits_for {
                other.has_it |= other.mail_id == mail_id;
            }
        }
    }

    /// The questions `session_id` had and left unanswered, with who asked
    /// them. One that still waits for its turn stays, unless the session is
    /// gone.
    pub fn left_by(&self, session_id: &str, is_gone: bool) -> Vec<(String, Asking)> {
        lock(&self.open)
            .extract_if(|_, asking| {
                asking.waits_for.as_ref().is_some_and(|other| {
                    other.session_id == session_id && (other.has_it || is_gone)
                })
            })
            .collect()
    }

    /// The question is no longer with the user; one that is with another
    /// agent stays there.
    pub fn close_card(&self, session_id: &str) {
        lock(&self.open)
            .retain(|session, asking| session != session_id || asking.waits_for.is_some());
    }

    /// Nobody waits for the answer any more.
    pub fn close(&self, session_id: &str) {
        lock(&self.open).remove(session_id);
    }
}
