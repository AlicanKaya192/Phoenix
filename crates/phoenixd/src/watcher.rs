//! Shows the watcher what the agents do, beside everything else: no agent
//! waits for it.

use phoenix_core::{AgentLauncher, Core, Said, Watched, WatchedCall};
use phoenix_protocol::{Event, EventKind};
use std::collections::{HashMap, VecDeque};
use std::sync::Arc;
use tokio::sync::broadcast::Receiver;
use tokio::sync::broadcast::error::RecvError;
use tokio::sync::mpsc;

/// A long turn is looked at after so many calls, not only at its end.
const CALLS_A_LOOK: usize = 10;
/// The newest calls of a session that wait for a look.
const MOST_CALLS: usize = 30;
const MOST_SAID: usize = 4;
/// How many looks may wait for a slow model. What finds no place waits for
/// the session's next one.
const MOST_WAITING: usize = 8;

#[derive(Default)]
struct Sight {
    said: VecDeque<Said>,
    calls: VecDeque<WatchedCall>,
}

impl Sight {
    /// Whether it is time for a look after this event.
    fn note(&mut self, kind: &EventKind) -> bool {
        match kind {
            EventKind::UserMessage { text } => self.hear(true, text),
            EventKind::AssistantText { text } => self.hear(false, text),
            EventKind::ToolStarted {
                tool_use_id,
                tool,
                input,
            } => {
                if self.calls.len() == MOST_CALLS {
                    self.calls.pop_front();
                }
                self.calls.push_back(WatchedCall {
                    tool_use_id: tool_use_id.clone(),
                    tool: tool.clone(),
                    input: input.clone(),
                });
                return self.calls.len() >= CALLS_A_LOOK;
            }
            EventKind::TurnFinished { .. }
            | EventKind::AgentLost { .. }
            | EventKind::SessionEnded { .. } => return !self.calls.is_empty(),
            _ => {}
        }
        false
    }

    fn hear(&mut self, by_user: bool, text: &str) {
        if self.said.len() == MOST_SAID {
            self.said.pop_front();
        }
        self.said.push_back(Said {
            by_user,
            text: text.to_owned(),
        });
    }

    fn shown(&self, session_id: &str) -> Watched {
        Watched {
            session_id: session_id.to_owned(),
            said: self.said.iter().cloned().collect(),
            calls: self.calls.iter().cloned().collect(),
        }
    }
}

pub async fn watch_agents<L: AgentLauncher>(core: Arc<Core<L>>, mut events: Receiver<Event>) {
    let (looks, mut waiting) = mpsc::channel::<Watched>(MOST_WAITING);
    let looking = async {
        while let Some(seen) = waiting.recv().await {
            if core.watch(&seen).await.is_err() {
                eprintln!("phoenixd: a warning of the watcher was not kept");
            }
        }
    };
    let listening = async {
        let mut sights: HashMap<String, Sight> = HashMap::new();
        loop {
            let event = match events.recv().await {
                Ok(event) => event,
                Err(RecvError::Lagged(_)) => continue,
                Err(RecvError::Closed) => return,
            };
            if !core.watching().is_some() {
                sights.clear();
                continue;
            }
            let sight = sights.entry(event.session_id.clone()).or_default();
            if sight.note(&event.kind) && looks.try_send(sight.shown(&event.session_id)).is_ok() {
                sight.calls.clear();
            }
            if matches!(event.kind, EventKind::SessionEnded { .. }) {
                sights.remove(&event.session_id);
            }
        }
    };
    tokio::select! {
        () = looking => {}
        () = listening => {}
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn call(number: usize) -> EventKind {
        EventKind::ToolStarted {
            tool_use_id: number.to_string(),
            tool: "Bash".to_owned(),
            input: json!({}),
        }
    }

    fn said(text: &str) -> EventKind {
        EventKind::AssistantText {
            text: text.to_owned(),
        }
    }

    fn ended() -> EventKind {
        EventKind::SessionEnded {
            reason: phoenix_protocol::EndReason::Stopped,
        }
    }

    #[test]
    fn looks_after_enough_calls_and_at_the_end() {
        let mut sight = Sight::default();
        assert!(!sight.note(&ended()));
        for number in 1..CALLS_A_LOOK {
            assert!(!sight.note(&call(number)), "{number}");
        }
        assert!(sight.note(&ended()));
        assert!(sight.note(&call(CALLS_A_LOOK)));
    }

    #[test]
    fn keeps_the_newest_only() {
        let mut sight = Sight::default();
        for number in 0..=MOST_CALLS {
            sight.note(&call(number));
            sight.note(&said(&number.to_string()));
        }

        let seen = sight.shown("s1");
        assert_eq!(seen.calls.len(), MOST_CALLS);
        assert_eq!(seen.calls[0].tool_use_id, "1");
        assert_eq!(seen.said.len(), MOST_SAID);
        assert_eq!(seen.said.last().unwrap().text, MOST_CALLS.to_string());
    }
}
