//! What the user wants of sessions on the list: a name of their own, a place
//! at the top, a sign to come back to it. It is theirs, and no agent hears
//! of it.

use crate::recorder::Recorder;
use phoenix_protocol::{SessionMark, SessionSummary};
use std::collections::BTreeMap;

/// The store's name for them.
pub(crate) const SESSION_MARKS: &str = "session_marks";
/// As long as a line of the list can be; in characters.
const LONGEST_TITLE: usize = 120;
const LONGEST_GROUP: usize = 40;

/// By the session's id.
pub(crate) type Marks = BTreeMap<String, SessionMark>;

/// What is to be another way; the rest stays.
#[derive(Debug, Clone, Default)]
pub struct MarkChange {
    pub title: Option<String>,
    pub pinned: Option<bool>,
    pub unread: Option<bool>,
    pub group: Option<String>,
}

pub(crate) fn changed(mark: SessionMark, change: MarkChange) -> SessionMark {
    SessionMark {
        title: change
            .title
            .map_or(mark.title, |title| tidy(&title, LONGEST_TITLE)),
        group: change
            .group
            .map_or(mark.group, |group| tidy(&group, LONGEST_GROUP)),
        pinned: change.pinned.unwrap_or(mark.pinned),
        unread: change.unread.unwrap_or(mark.unread),
    }
}

pub(crate) fn put_on(session: &mut SessionSummary, mark: &SessionMark) {
    if let Some(title) = &mark.title {
        session.title.clone_from(title);
    }
    (session.pinned, session.unread) = (mark.pinned, mark.unread);
    session.group.clone_from(&mark.group);
}

/// On one line; `None` when nothing is left.
fn tidy(name: &str, longest: usize) -> Option<String> {
    let name = name.split_whitespace().collect::<Vec<_>>().join(" ");
    let name: String = name.chars().take(longest).collect();
    (!name.is_empty()).then(|| name.trim_end().to_owned())
}

/// Without a readable answer there are none.
pub(crate) fn load(recorder: &Recorder) -> Marks {
    recorder
        .setting(SESSION_MARKS)
        .ok()
        .flatten()
        .and_then(|saved| serde_json::from_str(&saved).ok())
        .unwrap_or_default()
}
