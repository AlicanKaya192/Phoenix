//! Small pages agents show in the chat.
//!
//! The tool permits nothing and reads nothing, so nobody is asked; what it
//! may put on the screen is held here instead. A page is read down to known
//! elements, attributes and style rules before it is recorded, and a turn
//! shows only so many. The window draws what is left in a frame that may do
//! nothing, whatever got past this.

mod address;
mod css;
mod html;

use crate::recorder::Recorder;
use crate::session::lock;
use crate::text::one_line;
use phoenix_protocol::{AppPage, AppPart, EventKind};
use std::collections::HashMap;
use std::ops::RangeInclusive;
use std::sync::Mutex;

/// In bytes, as the agent wrote it.
const LARGEST_PAGE: usize = 128 * 1024;
const LONGEST_TITLE: usize = 80;
/// Of one session in one turn; updates of the same page count too.
const MOST_IN_A_TURN: u32 = 50;
/// In pixels. A higher page scrolls inside its frame, so that no page pushes
/// a permission card off the screen.
const HEIGHTS: RangeInclusive<u32> = 60..=420;
const USUAL_HEIGHT: u32 = 240;
/// Elements that show something without any text.
const SHOWN_WITHOUT_TEXT: &[&str] = &["meter", "progress"];

/// What the tool says to the agent.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AppAnswer {
    pub shown: bool,
    pub text: String,
}

impl AppAnswer {
    pub(crate) fn refused(text: &str) -> Self {
        Self {
            shown: false,
            text: text.to_owned(),
        }
    }
}

/// A page as the agent handed it over.
#[derive(Debug, Clone)]
pub struct AppDraft {
    pub title: String,
    pub html: String,
    pub height: Option<u32>,
}

/// How many pages each session has shown in its running turn.
#[derive(Default)]
pub(crate) struct PagesShown(Mutex<HashMap<String, u32>>);

impl PagesShown {
    /// The session's turn is over, or a new one starts.
    pub fn start_over(&self, session_id: &str) {
        lock(&self.0).remove(session_id);
    }

    /// Counts one more; `false` when the turn has had enough.
    fn count_one(&self, session_id: &str) -> bool {
        let mut shown = lock(&self.0);
        let count = shown.entry(session_id.to_owned()).or_default();
        *count += 1;
        *count <= MOST_IN_A_TURN
    }
}

/// Records the page for the window to show.
pub(crate) fn show(
    recorder: &Recorder,
    pages: &PagesShown,
    session_id: &str,
    draft: &AppDraft,
) -> AppAnswer {
    if draft.html.len() > LARGEST_PAGE {
        return AppAnswer::refused("Not shown: the page is too large. It may have 128 KB.");
    }
    if !pages.count_one(session_id) {
        return AppAnswer::refused(
            "Not shown: this turn has shown enough pages. Do not call this again before the \
             user's next message.",
        );
    }
    let hide = |text: &str| recorder.masked(session_id, text);
    let title = one_line(&draft.title, LONGEST_TITLE, hide);
    if title.is_empty() {
        return AppAnswer::refused("Not shown: give the page a title.");
    }
    let read = html::read(&draft.html);
    if !shows_something(&read.parts) {
        return AppAnswer::refused(
            "Not shown: nothing was left of the page. It may hold plain HTML only.",
        );
    }
    let left_out = read.left_out || read.link_removed;
    let shown = EventKind::AppShown {
        title,
        page: AppPage {
            style: read.style,
            parts: read.parts,
        },
        height: draft
            .height
            .unwrap_or(USUAL_HEIGHT)
            .clamp(*HEIGHTS.start(), *HEIGHTS.end()),
        link_removed: read.link_removed,
    };
    if recorder.record(session_id, &shown).is_err() {
        return AppAnswer::refused("Not shown: the page could not be recorded.");
    }
    AppAnswer {
        shown: true,
        text: if left_out {
            "The user sees the page. Some of it was left out: only plain HTML is shown, without \
             scripts, forms, pictures, links and addresses."
        } else {
            "The user sees the page."
        }
        .to_owned(),
    }
}

fn shows_something(parts: &[AppPart]) -> bool {
    parts.iter().any(|part| match part {
        AppPart::Text { text } => !text.trim().is_empty(),
        AppPart::Open { tag, .. } => SHOWN_WITHOUT_TEXT.contains(&tag.as_str()),
        AppPart::Close { .. } => false,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_protocol::{ProgressStep, SecretText, StepState};
    use phoenix_store::{DatabaseKey, KEY_LEN, MASK, Store};

    /// Nobody's; it has no shape the mask knows, and signs markup escapes.
    const GIVEN: &str = "ab&cd<ef-12345";

    /// A recorder of a session whose programs were given a value.
    fn recorder(name: &str) -> Recorder {
        let root = concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../target/test-data/phoenix-core"
        );
        let database = phoenix_testkit::fresh_dir(root, name).join("phoenix.db");
        let key = DatabaseKey::from_bytes(&[4; KEY_LEN]).expect("valid length");
        let recorder = Recorder::new(Store::open(&database, &key).expect("store opens"));
        recorder.hide("s-1", [&SecretText(GIVEN.to_owned())]);
        recorder
    }

    #[test]
    fn value_a_program_was_given_shows_on_no_page_and_in_no_list() {
        let recorder = recorder("page-hidden");
        let escaped = GIVEN.replace('&', "&amp;").replace('<', "&lt;");
        let draft = AppDraft {
            title: format!("Anahtar {GIVEN}"),
            html: format!("<p title=\"{escaped}\">{escaped}</p>"),
            height: None,
        };

        let answer = show(&recorder, &PagesShown::default(), "s-1", &draft);
        let list = EventKind::progress(vec![ProgressStep {
            text: GIVEN.to_owned(),
            state: StepState::Running,
        }]);
        recorder
            .record("s-1", &list.expect("a step"))
            .expect("recorded");

        assert!(answer.shown);
        let events = recorder.events_after("s-1", 0).expect("read");
        let EventKind::AppShown { title, page, .. } = &events[0].kind else {
            panic!("unexpected: {:?}", events[0]);
        };
        assert_eq!(*title, format!("Anahtar {MASK}"));
        let AppPart::Open { attributes, .. } = &page.parts[0] else {
            panic!("unexpected: {page:?}");
        };
        assert_eq!(attributes["title"], MASK);
        assert_eq!(
            page.parts[1],
            AppPart::Text {
                text: MASK.to_owned()
            }
        );
        assert!(matches!(
            &events[1].kind,
            EventKind::ProgressUpdated { steps, .. } if steps[0].text == MASK
        ));
    }
}
