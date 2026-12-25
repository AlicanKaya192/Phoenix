//! Sends the finish notice after each turn, beside everything else: a server
//! that does not answer keeps nobody waiting.

use phoenix_core::{AgentLauncher, Core};
use phoenix_protocol::{EndReason, Event, EventKind, FinishNotice, FinishState};
use std::collections::{HashMap, HashSet};
use std::sync::Arc;
use tokio::sync::broadcast::Receiver;
use tokio::sync::broadcast::error::RecvError;
use tokio::sync::mpsc;

/// How many may wait for a slow server; any more are not sent.
const MOST_WAITING: usize = 20;

/// When the turn of each session began.
#[derive(Default)]
struct Turns {
    began: HashMap<String, u64>,
    /// Those whose turn is about to fail for want of usage.
    dry: HashSet<String>,
}

impl Turns {
    /// The notice of a turn that ends with this event.
    fn note(&mut self, event: &Event) -> Option<FinishNotice> {
        let state = match &event.kind {
            EventKind::UserMessage { .. }
            | EventKind::HandoffDelivered { .. }
            | EventKind::TurnContinued => {
                // A word put in while it works begins no other turn.
                self.began
                    .entry(event.session_id.clone())
                    .or_insert(event.at_ms);
                return None;
            }
            EventKind::TurnFinished {
                is_error: false, ..
            } => FinishState::Finished,
            EventKind::QuotaReached { .. } => {
                self.dry.insert(event.session_id.clone());
                return None;
            }
            EventKind::TurnFinished { is_error: true, .. }
                if self.dry.remove(&event.session_id) =>
            {
                FinishState::NoQuota
            }
            EventKind::TurnFinished { is_error: true, .. } | EventKind::AgentLost { .. } => {
                FinishState::Failed
            }
            // Told only of a run nobody watches.
            EventKind::PermissionRequested { fingerprint, .. } if !fingerprint.is_empty() => {
                return Some(self.of_a_turn_that_goes_on(event));
            }
            EventKind::QuestionAsked { .. } | EventKind::SecretRequested { .. } => {
                return Some(self.of_a_turn_that_goes_on(event));
            }
            EventKind::SessionEnded {
                reason: EndReason::SpendingLimit,
            } => FinishState::OverLimit,
            EventKind::SessionEnded { .. } => {
                self.began.remove(&event.session_id);
                return None;
            }
            _ => return None,
        };
        let began = self.began.remove(&event.session_id);
        Some(FinishNotice {
            state,
            session: event.session_id.clone(),
            seconds: began.map(|began| event.at_ms.saturating_sub(began) / 1000),
        })
    }
}

impl Turns {
    fn of_a_turn_that_goes_on(&self, event: &Event) -> FinishNotice {
        let began = self.began.get(&event.session_id);
        FinishNotice {
            state: FinishState::NeedsUser,
            session: event.session_id.clone(),
            seconds: began.map(|began| event.at_ms.saturating_sub(*began) / 1000),
        }
    }
}

pub async fn tell_finishes<L: AgentLauncher>(core: Arc<Core<L>>, mut events: Receiver<Event>) {
    let (notices, mut waiting) = mpsc::channel::<FinishNotice>(MOST_WAITING);
    let telling = async {
        while let Some(notice) = waiting.recv().await {
            let core = Arc::clone(&core);
            let told = tokio::task::spawn_blocking(move || core.finish_notices().tell(&notice));
            if told.await.is_err() {
                eprintln!("phoenixd: a finish notice was not sent");
            }
        }
    };
    let listening = async {
        let mut turns = Turns::default();
        loop {
            match events.recv().await {
                Ok(event) => {
                    let notice = turns.note(&event);
                    if let Some(notice) = notice.filter(|notice| {
                        // Its chat tells of a thread itself.
                        let is_wanted = notice.state != FinishState::NeedsUser
                            || core.routines().is_run(&notice.session);
                        is_wanted
                            && core.finish_notices().is_on()
                            && !core.is_thread(&notice.session)
                    }) {
                        let _ = notices.try_send(notice);
                    }
                }
                Err(RecvError::Lagged(_)) => {}
                Err(RecvError::Closed) => return,
            }
        }
    };
    tokio::select! {
        () = telling => {}
        () = listening => {}
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn event(at_ms: u64, kind: EventKind) -> Event {
        Event {
            seq: 1,
            session_id: "a1".to_owned(),
            at_ms,
            kind,
        }
    }

    fn said(at_ms: u64) -> Event {
        let text = "gizli cümle".to_owned();
        event(at_ms, EventKind::UserMessage { text })
    }

    fn finished(at_ms: u64, is_error: bool) -> Event {
        let context = None;
        event(at_ms, EventKind::TurnFinished { is_error, context })
    }

    fn notice(state: FinishState, seconds: Option<u64>) -> Option<FinishNotice> {
        Some(FinishNotice {
            state,
            session: "a1".to_owned(),
            seconds,
        })
    }

    #[test]
    fn turn_is_timed_from_its_first_message_to_its_end() {
        let mut turns = Turns::default();
        assert_eq!(turns.note(&said(1_000)), None);
        assert_eq!(turns.note(&said(60_000)), None);
        assert_eq!(
            turns.note(&finished(135_900, false)),
            notice(FinishState::Finished, Some(134))
        );
        // The next one begins anew.
        assert_eq!(turns.note(&said(200_000)), None);
        assert_eq!(
            turns.note(&finished(203_000, true)),
            notice(FinishState::Failed, Some(3))
        );
        assert_eq!(
            turns.note(&finished(300_000, false)),
            notice(FinishState::Finished, None)
        );
    }

    #[test]
    fn card_is_told_while_the_turn_goes_on_and_so_is_the_spending_limit() {
        let mut turns = Turns::default();
        turns.note(&said(1_000));
        let card = |fingerprint: &str| EventKind::PermissionRequested {
            request_id: "k".to_owned(),
            fingerprint: fingerprint.to_owned(),
            tool_use_id: None,
            tool: "Bash".to_owned(),
            input: serde_json::json!({}),
            risk: phoenix_protocol::Risk::Normal,
            session_scope: None,
            project_scope: None,
        };
        assert_eq!(turns.note(&event(2_000, card(""))), None);
        assert_eq!(
            turns.note(&event(3_000, card("iz"))),
            notice(FinishState::NeedsUser, Some(2))
        );
        let ended = EventKind::SessionEnded {
            reason: EndReason::SpendingLimit,
        };
        assert_eq!(
            turns.note(&event(9_000, ended)),
            notice(FinishState::OverLimit, Some(8))
        );
    }

    #[test]
    fn turn_without_usage_left_is_told_as_that_once() {
        let mut turns = Turns::default();
        turns.note(&said(1_000));
        let reached = EventKind::QuotaReached { resets_at_ms: None };
        assert_eq!(turns.note(&event(2_000, reached)), None);
        let failed = EventKind::TurnFinished {
            is_error: true,
            context: None,
        };
        assert_eq!(
            turns.note(&event(3_000, failed.clone())),
            notice(FinishState::NoQuota, Some(2))
        );
        turns.note(&said(4_000));
        assert_eq!(
            turns.note(&event(5_000, failed)),
            notice(FinishState::Failed, Some(1))
        );
    }

    #[test]
    fn agent_that_is_lost_has_failed() {
        let mut turns = Turns::default();
        turns.note(&said(1_000));
        let lost = EventKind::AgentLost {
            interrupted: Vec::new(),
        };
        assert_eq!(
            turns.note(&event(3_000, lost)),
            notice(FinishState::Failed, Some(2))
        );
    }
}
