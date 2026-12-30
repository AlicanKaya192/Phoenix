//! The user's phones as far as agents may work on them: which are there, what
//! each chat was last told of the screen, and the steps on their way.
//!
//! It takes three yeses of the user before an agent can do anything there:
//! the right the phone has here, the switch in the phone's app, and Android's
//! own for a service that acts on the screen.

use crate::computer::tells_of_harm;
use crate::session::lock;
use phoenix_permission::PhoneGate;
use phoenix_protocol::{
    LONGEST_PHONE_TEXT, PHONE_USE_SINCE, PhoneScreen, PhoneStep, PhoneStepOutcome,
    PhoneStepRefusal, PhoneThing, Risk,
};
use serde_json::{Value, json};
use std::collections::HashMap;
use std::fmt::Write;
use std::sync::Mutex;
use std::sync::atomic::{AtomicU32, Ordering};
use std::time::Duration;
use tokio::sync::{mpsc, oneshot};
use tokio::time::timeout;

/// An app may have to start first.
const DONE_WITHIN: Duration = Duration::from_secs(25);
/// How many steps may wait for one phone.
const MOST_WAITING: usize = 8;
/// A name longer than this is cut where the agent reads it, in characters.
const LONGEST_NAME: usize = 200;
/// The apps that change how the phone itself is kept.
const OF_THE_SYSTEM: &[&str] = &["settings", "packageinstaller", "vending", "documentsui"];

/// What an agent hears of its step.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PhoneStepAnswer {
    pub done: bool,
    pub text: String,
}

impl PhoneStepAnswer {
    pub(crate) fn refused(why: &str) -> Self {
        Self {
            done: false,
            text: why.to_owned(),
        }
    }
}

struct Phone {
    steps: Option<mpsc::Sender<(u32, PhoneStep)>>,
    /// The protocol it speaks; none before it has said so.
    version: u32,
    /// The user lets the agents work on it.
    is_open: bool,
    /// The later, the higher.
    came: u32,
}

#[derive(Default)]
pub struct PhoneHands {
    phones: Mutex<HashMap<String, Phone>>,
    /// What each chat was told of the screen last.
    seen: Mutex<HashMap<String, PhoneScreen>>,
    passes: Mutex<HashMap<String, Value>>,
    /// By the phone the step went to and the step's number.
    waiting: Mutex<HashMap<(String, u32), oneshot::Sender<PhoneStepOutcome>>>,
    next: AtomicU32,
}

impl PhoneHands {
    /// The phone's line is open: the steps for it come out of what this gives.
    pub fn attach(&self, id: &str, is_open: bool) -> mpsc::Receiver<(u32, PhoneStep)> {
        let (steps, taken) = mpsc::channel(MOST_WAITING);
        let came = self.next.fetch_add(1, Ordering::Relaxed);
        let mut phones = lock(&self.phones);
        let version = phones.get(id).map_or(0, |phone| phone.version);
        let phone = Phone {
            steps: Some(steps),
            version,
            is_open,
            came,
        };
        phones.insert(id.to_owned(), phone);
        taken
    }

    /// The phone has said which protocol it speaks.
    pub(crate) fn heard(&self, id: &str, version: u32) {
        let mut phones = lock(&self.phones);
        let phone = phones.entry(id.to_owned()).or_insert(Phone {
            steps: None,
            version,
            is_open: false,
            came: 0,
        });
        phone.version = version;
    }

    /// The user lets the agents work on it now, or no longer.
    pub fn set_open(&self, id: &str, is_open: bool) {
        if let Some(phone) = lock(&self.phones).get_mut(id) {
            phone.is_open = is_open;
        }
    }

    /// The phone tells what became of a step. Only the one the step went to
    /// can: the numbers are easy to guess, and the agent believes the screen.
    pub(crate) fn settle(&self, id: &str, step: u32, outcome: PhoneStepOutcome) {
        if let Some(waiting) = lock(&self.waiting).remove(&(id.to_owned(), step)) {
            // Whoever asked may have given up.
            let _ = waiting.send(outcome);
        }
    }

    /// The phone the agents work on, which is the one that came last, and the
    /// line to it.
    fn line(&self) -> Option<(String, mpsc::Sender<(u32, PhoneStep)>)> {
        lock(&self.phones)
            .iter()
            .filter(|(_, phone)| phone.is_open && phone.version >= PHONE_USE_SINCE)
            .filter_map(|(id, phone)| Some((phone.came, id, phone.steps.as_ref()?)))
            .filter(|(_, _, steps)| !steps.is_closed())
            .max_by_key(|(came, _, _)| *came)
            .map(|(_, id, steps)| (id.clone(), steps.clone()))
    }

    pub(crate) fn has_one(&self) -> bool {
        self.line().is_some()
    }

    pub(crate) fn leave_pass(&self, session_id: &str, input: &Value) {
        lock(&self.passes).insert(session_id.to_owned(), input.clone());
    }

    pub(crate) fn take_pass(&self, session_id: &str, input: &Value) -> bool {
        lock(&self.passes)
            .remove(session_id)
            .is_some_and(|pass| pass == *input)
    }

    fn told(&self, session_id: &str, mark: u32) -> Option<(PhoneThing, String)> {
        let seen = lock(&self.seen);
        let screen = seen.get(session_id)?;
        let thing = screen.things.iter().find(|thing| thing.mark == mark)?;
        Some((thing.clone(), screen.package.clone()))
    }

    /// What the step needs, by what the agent was told of the screen last.
    pub(crate) fn gate(&self, session_id: &str, input: &Value) -> PhoneGate {
        if !self.has_one() {
            return PhoneGate::Closed;
        }
        // One that cannot be read does nothing; `serve` says why.
        let (mark, is_written, sends) = match read(input) {
            Ok(PhoneStep::Tap { mark }) => (mark, false, false),
            Ok(PhoneStep::Write { mark, send, .. }) => (mark, true, send),
            _ => return PhoneGate::Free,
        };
        let Some((thing, package)) = self.told(session_id, mark) else {
            return PhoneGate::Free;
        };
        let is_of_the_system = OF_THE_SYSTEM.iter().any(|part| package.contains(part));
        if thing.closed && is_written {
            PhoneGate::SecretField
        } else if !is_written && tells_of_harm(&thing.name) {
            PhoneGate::Asks(Risk::Destructive)
        } else if !is_written && thing.name.trim().is_empty() {
            // Nobody can tell what it does.
            PhoneGate::Asks(Risk::Normal)
        } else if is_of_the_system || (sends && !looks_for_something(&thing.name)) {
            PhoneGate::Asks(Risk::Normal)
        } else {
            PhoneGate::Free
        }
    }

    /// The step with what the thing is called, for the user's card.
    pub(crate) fn shown_with(&self, session_id: &str, input: &Value) -> Value {
        let mark = match read(input) {
            Ok(PhoneStep::Tap { mark } | PhoneStep::Write { mark, .. }) => mark,
            _ => return input.clone(),
        };
        let app = lock(&self.seen)
            .get(session_id)
            .map(|screen| screen.app.clone());
        let name = self.told(session_id, mark).map(|(thing, _)| thing.name);
        let mut shown = input.clone();
        if let Some(fields) = shown.as_object_mut() {
            fields.insert("shown".to_owned(), json!({ "app": app, "element": name }));
        }
        shown
    }

    /// Has the phone do the step and tells what is on its screen then.
    pub(crate) async fn serve(&self, session_id: &str, input: &Value) -> PhoneStepAnswer {
        let step = match read(input) {
            Ok(step) => step,
            Err(why) => return PhoneStepAnswer::refused(&why),
        };
        let Some((phone, line)) = self.line() else {
            return PhoneStepAnswer::refused(
                "Refused: the user's phone is not connected. Phoenix has to be open on it.",
            );
        };
        let id = self.next.fetch_add(1, Ordering::Relaxed);
        let (settled, outcome) = oneshot::channel();
        let asked = (phone, id);
        lock(&self.waiting).insert(asked.clone(), settled);
        let done = async {
            line.send((id, step)).await.ok()?;
            outcome.await.ok()
        };
        let outcome = timeout(DONE_WITHIN, done).await.ok().flatten();
        lock(&self.waiting).remove(&asked);
        match outcome {
            Some(PhoneStepOutcome::Done { screen }) => {
                let text = written(&screen);
                lock(&self.seen).insert(session_id.to_owned(), screen);
                PhoneStepAnswer { done: true, text }
            }
            Some(PhoneStepOutcome::Refused { why }) => PhoneStepAnswer::refused(refusal(why)),
            None => PhoneStepAnswer::refused(
                "The phone did not answer. Whether the step was done is not known: look first.",
            ),
        }
    }
}

fn read(input: &Value) -> Result<PhoneStep, String> {
    let mut plain = input.clone();
    // Phoenix's own addition for the card.
    if let Some(fields) = plain.as_object_mut() {
        fields.remove("shown");
    }
    let step: PhoneStep = serde_json::from_value(plain)
        .map_err(|error| format!("Phoenix could not read the step: {error}"))?;
    if let PhoneStep::Write { text, .. } = &step
        && text.chars().count() > LONGEST_PHONE_TEXT
    {
        return Err(format!(
            "At most {LONGEST_PHONE_TEXT} characters are written in one step."
        ));
    }
    Ok(step)
}

/// Whether what is written in the field of that name only looks for
/// something.
fn looks_for_something(name: &str) -> bool {
    const LOOKS: &[&str] = &[
        "search",
        "ara",
        "such",
        "recherch",
        "cari",
        "検索",
        "검색",
        "pesquis",
        "busc",
        "поиск",
        "найти",
        "искать",
        "搜索",
        "url",
        "http",
    ];
    let name = name.to_lowercase();
    LOOKS.iter().any(|word| {
        name.match_indices(word).any(|(at, _)| {
            !name[..at].ends_with(char::is_alphanumeric)
                || word.starts_with(|first| first > '\u{2E7F}')
        })
    })
}

fn refusal(why: PhoneStepRefusal) -> &'static str {
    match why {
        PhoneStepRefusal::Off => {
            "Refused: agents are not switched on at the phone. The user does that in the phone's \
             Phoenix app, under Settings."
        }
        PhoneStepRefusal::Locked => "The phone is locked. Ask the user to unlock it.",
        PhoneStepRefusal::NoSuchApp => "There is no app of that name on the phone.",
        PhoneStepRefusal::NoSuchThing => "That mark is not on the screen any more. Look again.",
        PhoneStepRefusal::PasswordField => {
            "Refused: only the user writes in a field for a password."
        }
        PhoneStepRefusal::ClosedApp => {
            "Refused: this app answers for the user, such as Phoenix's own. Only they use it."
        }
        PhoneStepRefusal::Failed => "The phone could not do that. Look, and try another way.",
    }
}

fn cut(text: &str) -> String {
    let line = text.split_whitespace().collect::<Vec<_>>().join(" ");
    match line.char_indices().nth(LONGEST_NAME) {
        Some((end, _)) => format!("{}…", &line[..end]),
        None => line,
    }
}

/// The screen as the agent reads it. Its words come from any app, so they
/// stand in quotation marks.
fn written(screen: &PhoneScreen) -> String {
    let mut text = format!(
        "On the phone now: {} ({}).\n",
        cut(&screen.app),
        cut(&screen.package)
    );
    for thing in &screen.things {
        let _ = write!(text, "{} {:?}", thing.mark, cut(&thing.name));
        if thing.closed {
            text.push_str(" field, closed");
        } else if thing.writes {
            text.push_str(" field");
        } else if thing.taps {
            text.push_str(" tap");
        }
        if let Some(value) = thing.value.as_deref().filter(|_| !thing.closed) {
            let _ = write!(text, " = {:?}", cut(value));
        }
        match thing.on {
            Some(true) => text.push_str(" (on)"),
            Some(false) => text.push_str(" (off)"),
            None => {}
        }
        text.push('\n');
    }
    if screen.things.is_empty() {
        text.push_str("Nothing on it can be read.\n");
    }
    if screen.cut {
        text.push_str("There is more; scroll to see it.\n");
    }
    text
}

#[cfg(test)]
mod tests {
    use super::*;

    const CHAT: &str = "s";

    fn thing(mark: u32, name: &str) -> PhoneThing {
        PhoneThing {
            mark,
            name: name.to_owned(),
            taps: true,
            ..PhoneThing::default()
        }
    }

    fn field(mark: u32, name: &str) -> PhoneThing {
        PhoneThing {
            writes: true,
            taps: false,
            ..thing(mark, name)
        }
    }

    fn screen(package: &str) -> PhoneScreen {
        PhoneScreen {
            app: "Uygulama".to_owned(),
            package: package.to_owned(),
            things: vec![
                thing(1, "Gönder"),
                thing(2, "Kanallar"),
                thing(3, ""),
                field(4, "YouTube'da ara"),
                field(5, "Mesaj"),
                PhoneThing {
                    closed: true,
                    value: Some("gizli".to_owned()),
                    ..field(6, "Şifre")
                },
            ],
            cut: true,
        }
    }

    fn hands(version: u32, is_open: bool) -> (PhoneHands, mpsc::Receiver<(u32, PhoneStep)>) {
        let hands = PhoneHands::default();
        let steps = hands.attach("telefon", is_open);
        hands.heard("telefon", version);
        (hands, steps)
    }

    #[test]
    fn phone_is_offered_only_open_connected_and_new_enough() {
        assert!(!PhoneHands::default().has_one());
        let (closed, _steps) = hands(PHONE_USE_SINCE, false);
        assert!(!closed.has_one());
        closed.set_open("telefon", true);
        assert!(closed.has_one());
        let (old, _steps) = hands(PHONE_USE_SINCE - 1, true);
        assert!(!old.has_one());
        let (gone, steps) = hands(PHONE_USE_SINCE, true);
        drop(steps);
        assert!(!gone.has_one());
        let look = json!({ "action": "look" });
        assert_eq!(gone.gate(CHAT, &look), PhoneGate::Closed);
    }

    #[test]
    fn step_that_may_do_harm_is_asked_about_and_a_password_is_never_written() {
        let (hands, _steps) = hands(PHONE_USE_SINCE, true);
        lock(&hands.seen).insert(CHAT.to_owned(), screen("com.ornek"));
        let tap = |mark: u32| hands.gate(CHAT, &json!({ "action": "tap", "mark": mark }));
        let write = |mark: u32, send: bool| {
            let input = json!({ "action": "write", "mark": mark, "text": "a", "send": send });
            hands.gate(CHAT, &input)
        };

        assert_eq!(tap(1), PhoneGate::Asks(Risk::Destructive));
        assert_eq!(tap(2), PhoneGate::Free);
        assert_eq!(tap(3), PhoneGate::Asks(Risk::Normal));
        assert_eq!(write(4, true), PhoneGate::Free);
        assert_eq!(write(5, false), PhoneGate::Free);
        assert_eq!(write(5, true), PhoneGate::Asks(Risk::Normal));
        assert_eq!(write(6, false), PhoneGate::SecretField);
        lock(&hands.seen).insert(CHAT.to_owned(), screen("com.android.settings"));
        assert_eq!(tap(2), PhoneGate::Asks(Risk::Normal));
        let shown = hands.shown_with(CHAT, &json!({ "action": "tap", "mark": 1 }));
        assert_eq!(shown["shown"]["element"], "Gönder");
        assert_eq!(read(&shown), Ok(PhoneStep::Tap { mark: 1 }));
    }

    #[tokio::test]
    async fn step_goes_to_the_phone_and_its_screen_comes_back() {
        let (hands, mut steps) = hands(PHONE_USE_SINCE, true);
        let input = json!({ "action": "open", "app": "YouTube" });
        let phone = async {
            let (id, step) = steps.recv().await.expect("a step comes");
            assert_eq!(
                step,
                PhoneStep::Open {
                    app: "YouTube".to_owned()
                }
            );
            let screen = screen("com.google.android.youtube");
            hands.settle("telefon", id, PhoneStepOutcome::Done { screen });
        };

        let (answer, ()) = tokio::join!(hands.serve(CHAT, &input), phone);

        assert!(answer.done);
        assert!(
            answer.text.contains("2 \"Kanallar\" tap\n"),
            "{}",
            answer.text
        );
        assert!(answer.text.contains("6 \"Şifre\" field, closed\n"));
        assert!(!answer.text.contains("gizli"));
        assert!(answer.text.ends_with("scroll to see it.\n"));
    }

    #[tokio::test]
    async fn step_is_settled_only_by_the_phone_it_went_to() {
        let (hands, mut steps_of_other) = hands(PHONE_USE_SINCE, true);
        let mut steps = hands.attach("son gelen", true);
        hands.heard("son gelen", PHONE_USE_SINCE);
        let input = json!({ "action": "look" });
        let phones = async {
            let (id, _) = steps.recv().await.expect("a step comes");
            let screen_of_other = PhoneStepOutcome::Done {
                screen: screen("com.oteki"),
            };
            hands.settle("telefon", id, screen_of_other);
            let its_screen = PhoneStepOutcome::Done {
                screen: screen("com.ornek"),
            };
            hands.settle("son gelen", id, its_screen);
        };

        let (answer, ()) = tokio::join!(hands.serve(CHAT, &input), phones);

        assert!(steps_of_other.try_recv().is_err());
        assert!(answer.done);
        assert!(answer.text.contains("(com.ornek)"), "{}", answer.text);
        assert!(!answer.text.contains("com.oteki"), "{}", answer.text);
    }

    #[tokio::test]
    async fn step_that_makes_no_sense_never_reaches_the_phone() {
        let (hands, mut steps) = hands(PHONE_USE_SINCE, true);
        for input in [
            json!({ "action": "delete_everything" }),
            json!({ "action": "tap" }),
            json!({ "action": "write", "mark": 1, "text": "a".repeat(LONGEST_PHONE_TEXT + 1) }),
        ] {
            assert!(!hands.serve(CHAT, &input).await.done, "{input}");
        }
        assert!(steps.try_recv().is_err());
    }

    #[test]
    fn field_to_search_in_is_known_in_the_ten_languages() {
        for name in [
            "Search YouTube",
            "Ara",
            "Suchen",
            "Rechercher",
            "Cari",
            "検索",
            "검색",
            "Pesquisar",
            "Поиск",
            "搜索",
        ] {
            assert!(looks_for_something(name), "{name}");
        }
        for name in ["Mesaj", "Karar", "Nachricht"] {
            assert!(
                !looks_for_something(name) || name.starts_with("Research"),
                "{name}"
            );
        }
    }
}
