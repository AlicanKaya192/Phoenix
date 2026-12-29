//! Listens to the bot while the bridge is on, and tells whoever wrote what
//! became of it.

use phoenix_core::{AgentLauncher, Core};
use phoenix_protocol::{BridgeTrouble, EndReason, Event, EventKind};
use std::collections::HashMap;
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::broadcast::{Receiver, error::RecvError};
use tokio::sync::mpsc;
use tokio::task::spawn_blocking;
use tokio::time::sleep;

/// How long after a failure it is tried again.
const AGAIN: Duration = Duration::from_secs(10);
/// A token that is refused does not get better soon.
const AGAIN_LATE: Duration = Duration::from_secs(5 * 60);
/// How many replies may wait for a slow line; any more are not sent.
const MOST_WAITING: usize = 100;

/// A turn somebody asked for from there.
struct Asked {
    person: String,
    /// The words that began it are still to come on record.
    begins: bool,
    last: Option<String>,
    told_to_wait: bool,
}

/// What a person is told.
#[derive(Debug, PartialEq, Eq)]
enum Told {
    Said(String),
    WantsPermission,
    Asks(String),
    Failed,
    NothingSaid,
}

#[derive(Default)]
struct Turns(HashMap<String, Asked>);

impl Turns {
    fn note(&mut self, event: &Event) -> Option<(String, Told)> {
        let session = &event.session_id;
        if let EventKind::WrittenByBridge {
            writer_id,
            by_phone: false,
            ..
        } = &event.kind
        {
            let asked = Asked {
                person: writer_id.clone(),
                begins: true,
                last: None,
                told_to_wait: false,
            };
            self.0.insert(session.clone(), asked);
            return None;
        }
        let asked = self.0.get_mut(session)?;
        let person = asked.person.clone();
        let told = match &event.kind {
            EventKind::UserMessage { .. } if asked.begins => {
                asked.begins = false;
                return None;
            }
            // The user goes on at the computer, and reads the answer there; or
            // stopped it, which whoever wrote `/stop` was told.
            EventKind::UserMessage { .. }
            | EventKind::HandoffDelivered { .. }
            | EventKind::SessionEnded {
                reason: EndReason::Stopped,
            } => {
                self.0.remove(session);
                return None;
            }
            EventKind::AssistantText { text } => {
                asked.last = Some(text.clone());
                return None;
            }
            EventKind::PermissionRequested { fingerprint, .. } if !fingerprint.is_empty() => {
                return wait_for_a_yes(asked, person);
            }
            EventKind::SecretRequested { .. } | EventKind::PlanProposed { .. } => {
                return wait_for_a_yes(asked, person);
            }
            EventKind::QuestionAsked { questions, .. } => {
                let asked: Vec<&str> = questions.iter().map(|it| it.question.as_str()).collect();
                return Some((person, Told::Asks(asked.join("\n"))));
            }
            EventKind::TurnFinished { is_error: true, .. }
            | EventKind::AgentLost { .. }
            | EventKind::SessionEnded { .. } => Told::Failed,
            EventKind::TurnFinished { .. } => {
                asked.last.take().map_or(Told::NothingSaid, Told::Said)
            }
            _ => return None,
        };
        self.0.remove(session);
        Some((person, told))
    }
}

/// Once in a turn is enough.
fn wait_for_a_yes(asked: &mut Asked, person: String) -> Option<(String, Told)> {
    let is_first = !std::mem::replace(&mut asked.told_to_wait, true);
    is_first.then_some((person, Told::WantsPermission))
}

/// Goes on for as long as the core lives.
pub async fn tend_bridge<L: AgentLauncher>(core: Arc<Core<L>>, events: Receiver<Event>) {
    let mut changes = core.bridge().changes();
    let telling = tell(Arc::clone(&core), events);
    let hearing = async {
        loop {
            changes.mark_unchanged();
            let is_on = core.bridge().is_on();
            tokio::select! {
                () = hear(Arc::clone(&core)), if is_on => {}
                changed = changes.changed() => if changed.is_err() {
                    return;
                },
            }
        }
    };
    tokio::select! {
        () = telling => {}
        () = hearing => {}
    }
}

/// Runs until it is dropped.
async fn hear<L: AgentLauncher>(core: Arc<Core<L>>) {
    loop {
        let listening = Arc::clone(&core);
        let heard = spawn_blocking(move || listening.bridge().listen()).await;
        let messages = match heard {
            Ok(Ok(messages)) => messages,
            Ok(Err(BridgeTrouble::TokenRefused | BridgeTrouble::TokenLost)) => {
                sleep(AGAIN_LATE).await;
                continue;
            }
            Ok(Err(_)) | Err(_) => {
                sleep(AGAIN).await;
                continue;
            }
        };
        for message in messages {
            let Some(answer) = core.take_from_bridge(&message).await else {
                continue;
            };
            let core = Arc::clone(&core);
            let _ = spawn_blocking(move || core.bridge().reply(&message, &answer)).await;
        }
    }
}

async fn tell<L: AgentLauncher>(core: Arc<Core<L>>, mut events: Receiver<Event>) {
    let (replies, mut waiting) = mpsc::channel::<(String, Told)>(MOST_WAITING);
    let sending = async {
        while let Some((person, told)) = waiting.recv().await {
            let core = Arc::clone(&core);
            let _ = spawn_blocking(move || {
                let bridge = core.bridge();
                let text = match told {
                    Told::Said(text) => text,
                    Told::WantsPermission => bridge.waits_for_a_yes().to_owned(),
                    Told::Asks(question) => bridge.asks(&question),
                    Told::Failed => bridge.failed().to_owned(),
                    Told::NothingSaid => bridge.said_nothing().to_owned(),
                };
                bridge.say(&person, &text);
            })
            .await;
        }
    };
    let listening = async {
        let mut turns = Turns::default();
        loop {
            match events.recv().await {
                Ok(event) => {
                    if let Some(told) = turns.note(&event) {
                        let _ = replies.try_send(told);
                    }
                }
                Err(RecvError::Lagged(_)) => {}
                Err(RecvError::Closed) => return,
            }
        }
    };
    tokio::select! {
        () = sending => {}
        () = listening => {}
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{Value, json};

    fn told(turns: &mut Turns, event: Value) -> Option<Told> {
        let mut whole = json!({ "seq": 1, "session_id": "s", "at_ms": 0 });
        if let (Some(whole), Some(event)) = (whole.as_object_mut(), event.as_object()) {
            whole.extend(event.clone());
        }
        let event: Event = serde_json::from_value(whole).expect("an event");
        turns.note(&event).map(|(person, told)| {
            assert_eq!(person, "k");
            told
        })
    }

    fn begun() -> Turns {
        let mut turns = Turns::default();
        let written = json!({ "type": "written_by_bridge", "writer_id": "k", "name": "Ayşe", "is_held": true });
        assert_eq!(told(&mut turns, written), None);
        assert_eq!(
            told(&mut turns, json!({ "type": "user_message", "text": "a" })),
            None
        );
        turns
    }

    fn finished(is_error: bool) -> Value {
        json!({ "type": "turn_finished", "is_error": is_error })
    }

    #[test]
    fn whoever_asked_gets_the_last_words_of_the_turn() {
        let mut turns = begun();
        for text in ["bakıyorum", "bitti"] {
            let said = json!({ "type": "assistant_text", "text": text });
            assert_eq!(told(&mut turns, said), None);
        }
        assert_eq!(
            told(&mut turns, finished(false)),
            Some(Told::Said("bitti".to_owned()))
        );
        assert_eq!(
            told(&mut turns, finished(false)),
            None,
            "the next is the user's own"
        );
        assert_eq!(told(&mut begun(), finished(false)), Some(Told::NothingSaid));
        assert_eq!(told(&mut begun(), finished(true)), Some(Told::Failed));
    }

    #[test]
    fn turn_the_user_stopped_is_not_told_as_a_failure() {
        let ended = |reason: &str| json!({ "type": "session_ended", "reason": reason });
        assert_eq!(told(&mut begun(), ended("stopped")), None);
        assert_eq!(
            told(&mut begun(), ended("agent_exited")),
            Some(Told::Failed)
        );
    }

    #[test]
    fn answer_to_what_was_written_at_the_computer_goes_nowhere() {
        let mut turns = begun();
        let own = json!({ "type": "user_message", "text": "ben devam ediyorum" });
        assert_eq!(told(&mut turns, own), None);
        let said = json!({ "type": "assistant_text", "text": "gizli" });
        assert_eq!(told(&mut turns, said), None);
        assert_eq!(told(&mut turns, finished(false)), None);
    }
}
