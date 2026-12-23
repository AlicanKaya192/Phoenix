//! Which sessions look left in the middle, told by their records alone.

use phoenix_protocol::{EndReason, Event, EventKind, SuggestionReason};

/// Why the user may want to go on with a session that does not run now;
/// `None` when it ended as it should.
pub(crate) fn reason(record: &[Event]) -> Option<SuggestionReason> {
    let mut queued: Vec<&str> = Vec::new();
    let mut waits_for_a_turn = false;
    let mut in_a_turn = false;
    let mut failed = false;
    for event in record {
        match &event.kind {
            EventKind::MessageQueued { message_id, .. } => queued.push(message_id),
            EventKind::MessageDequeued { message_id } => queued.retain(|id| id != message_id),
            EventKind::TurnWaiting { .. } => waits_for_a_turn = true,
            EventKind::UserMessage { .. }
            | EventKind::HandoffDelivered { .. }
            | EventKind::TurnContinued => {
                waits_for_a_turn = false;
                in_a_turn = true;
                failed = false;
            }
            EventKind::TurnFinished { is_error, .. } => {
                in_a_turn = false;
                failed = *is_error;
            }
            EventKind::SessionEnded {
                reason: EndReason::Halted,
            } => failed = true,
            _ => {}
        }
    }
    if waits_for_a_turn || !queued.is_empty() {
        Some(SuggestionReason::MessageWaiting)
    } else if in_a_turn {
        Some(SuggestionReason::Unfinished)
    } else {
        failed.then_some(SuggestionReason::Failed)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_protocol::WaitReason;

    fn told(kinds: Vec<EventKind>) -> Option<SuggestionReason> {
        let record: Vec<Event> = (1..)
            .zip(kinds)
            .map(|(seq, kind)| Event {
                seq,
                session_id: "s".to_owned(),
                at_ms: 0,
                kind,
            })
            .collect();
        reason(&record)
    }

    fn user() -> EventKind {
        EventKind::UserMessage {
            text: "yap".to_owned(),
        }
    }

    fn finished(is_error: bool) -> EventKind {
        EventKind::TurnFinished {
            is_error,
            context: None,
        }
    }

    fn ended(reason: EndReason) -> EventKind {
        EventKind::SessionEnded { reason }
    }

    fn queued(id: &str) -> EventKind {
        EventKind::MessageQueued {
            message_id: id.to_owned(),
            text: "sonra".to_owned(),
            handoff_id: None,
        }
    }

    fn dequeued(id: &str) -> EventKind {
        EventKind::MessageDequeued {
            message_id: id.to_owned(),
        }
    }

    #[test]
    fn session_that_ended_as_it_should_is_not_suggested() {
        let stopped = || ended(EndReason::Stopped);
        assert_eq!(told(vec![]), None);
        assert_eq!(told(vec![user(), finished(false), stopped()]), None);
        assert_eq!(
            told(vec![
                user(),
                queued("m"),
                finished(false),
                dequeued("m"),
                user(),
                finished(false),
                stopped()
            ]),
            None
        );
        assert_eq!(
            told(vec![user(), finished(true), user(), finished(false)]),
            None,
            "it went well in the end"
        );
    }

    #[test]
    fn session_stopped_in_the_middle_of_a_turn_is_unfinished() {
        assert_eq!(
            told(vec![user(), ended(EndReason::Stopped)]),
            Some(SuggestionReason::Unfinished)
        );
    }

    #[test]
    fn session_whose_last_turn_or_stream_failed_is_suggested_for_that() {
        let failed = Some(SuggestionReason::Failed);
        assert_eq!(told(vec![user(), finished(true)]), failed);
        assert_eq!(
            told(vec![user(), finished(false), ended(EndReason::Halted)]),
            failed
        );
    }

    #[test]
    fn message_that_never_reached_the_agent_comes_before_everything_else() {
        let waiting = Some(SuggestionReason::MessageWaiting);
        let for_a_turn = EventKind::TurnWaiting {
            text: "ilk".to_owned(),
            reason: WaitReason::Capacity,
            handoff_id: None,
        };
        assert_eq!(
            told(vec![user(), queued("m"), ended(EndReason::Stopped)]),
            waiting
        );
        assert_eq!(told(vec![for_a_turn, ended(EndReason::Stopped)]), waiting);
    }
}
