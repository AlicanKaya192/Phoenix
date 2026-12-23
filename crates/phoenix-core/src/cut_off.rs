//! Tool calls that were cut off when the agent's process ended, told by the
//! session's record alone. Nobody knows how far they got, so nothing runs
//! them again but the agent, once the user has said so.

use phoenix_protocol::{Event, EventKind};
use serde_json::Value;
use std::fmt::Write;

/// A call longer than this is cut for the agent, which wrote it itself.
const LONGEST_INPUT: usize = 2000;

const GO_ON: &str = "Phoenix: your process ended unexpectedly in the middle of this turn and was \
                     started again. No tool call was running then. Go on with the last request \
                     from where you stopped, and do not repeat what is already done.";

#[derive(Debug, Clone, PartialEq)]
pub(crate) struct CutOffCall {
    tool: String,
    input: Value,
}

/// The calls the last loss cut off, and where that loss is on record; `None`
/// once the user has said what to do about them, or when there were none.
pub(crate) fn unsettled(record: &[Event]) -> Option<(u64, Vec<CutOffCall>)> {
    let (at, lost) = record.iter().enumerate().rev().find(|(_, event)| {
        matches!(
            event.kind,
            EventKind::AgentLost { .. } | EventKind::InterruptedSettled { .. }
        )
    })?;
    let EventKind::AgentLost { interrupted } = &lost.kind else {
        return None;
    };
    let calls: Vec<CutOffCall> = record[..at]
        .iter()
        .filter_map(|event| match &event.kind {
            EventKind::ToolStarted {
                tool_use_id,
                tool,
                input,
            } if interrupted.contains(tool_use_id) => Some(CutOffCall {
                tool: tool.clone(),
                input: input.clone(),
            }),
            _ => None,
        })
        .collect();
    (!calls.is_empty()).then_some((lost.seq, calls))
}

/// The calls that began in the turn the record stops in and did not end.
pub(crate) fn left_running(record: &[Event]) -> Vec<String> {
    let mut running: Vec<String> = Vec::new();
    for event in record {
        match &event.kind {
            EventKind::ToolStarted { tool_use_id, .. } => running.push(tool_use_id.clone()),
            EventKind::ToolFinished { tool_use_id, .. } => running.retain(|id| id != tool_use_id),
            EventKind::TurnFinished { .. }
            | EventKind::AgentLost { .. }
            | EventKind::SessionEnded { .. } => running.clear(),
            _ => {}
        }
    }
    running
}

/// What the agent hears before anything else once it runs again.
pub(crate) fn notice(calls: &[CutOffCall], again: bool) -> String {
    if calls.is_empty() {
        return GO_ON.to_owned();
    }
    let mut text = String::from(
        "Phoenix: your process ended unexpectedly while these tool calls of yours were running. \
         Nobody knows how far they got:\n",
    );
    for CutOffCall { tool, input } in calls {
        let input: String = input.to_string().chars().take(LONGEST_INPUT).collect();
        writeln!(text, "- {tool} {input}").expect("writing to a string does not fail");
    }
    text.push_str(if again {
        "The user has seen this, knows that part of their work may already be done, and tells you \
         to make them again now, whatever was said before about how often. Make exactly these \
         calls once more with your tools before you say anything, then go on with the last request."
    } else {
        "The user does not want them made again unless they say so."
    });
    text
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_protocol::EndReason;
    use serde_json::json;

    fn record(kinds: Vec<EventKind>) -> Vec<Event> {
        (1..)
            .zip(kinds)
            .map(|(seq, kind)| Event {
                seq,
                session_id: "s".to_owned(),
                at_ms: 0,
                kind,
            })
            .collect()
    }

    fn started(id: &str) -> EventKind {
        EventKind::ToolStarted {
            tool_use_id: id.to_owned(),
            tool: "Bash".to_owned(),
            input: json!({ "command": id }),
        }
    }

    fn finished(id: &str) -> EventKind {
        EventKind::ToolFinished {
            tool_use_id: id.to_owned(),
            is_error: false,
            output: String::new(),
        }
    }

    fn lost(ids: &[&str]) -> EventKind {
        EventKind::AgentLost {
            interrupted: ids.iter().map(|id| (*id).to_owned()).collect(),
        }
    }

    #[test]
    fn cut_off_calls_wait_until_they_are_settled() {
        let settled = EventKind::InterruptedSettled { again: false };
        let open = unsettled(&record(vec![started("a"), started("b"), lost(&["b"])]));
        let (seq, calls) = open.expect("one call was cut off");

        assert_eq!(seq, 3);
        assert_eq!(calls.len(), 1);
        assert_eq!(calls[0].input, json!({ "command": "b" }));
        assert_eq!(
            unsettled(&record(vec![started("a"), lost(&["a"]), settled])),
            None
        );
        assert_eq!(unsettled(&record(vec![started("a"), lost(&[])])), None);
        assert_eq!(unsettled(&record(vec![started("a")])), None);
    }

    #[test]
    fn only_calls_of_the_turn_the_record_stops_in_were_left_running() {
        let ended = EventKind::TurnFinished {
            is_error: false,
            context: None,
        };
        let stopped = EventKind::SessionEnded {
            reason: EndReason::Stopped,
        };
        let left = |kinds| left_running(&record(kinds));

        assert_eq!(left(vec![started("a"), started("b"), finished("a")]), ["b"]);
        assert!(left(vec![started("a"), ended]).is_empty());
        assert!(left(vec![started("a"), stopped]).is_empty());
        assert!(left(vec![started("a"), lost(&["a"])]).is_empty());
    }

    #[test]
    fn very_long_call_is_cut_for_the_agent() {
        let call = CutOffCall {
            tool: "Write".to_owned(),
            input: json!({ "content": "ş".repeat(LONGEST_INPUT * 2) }),
        };

        let told = notice(&[call], true);

        assert!(told.chars().count() < LONGEST_INPUT + 500);
        assert!(told.contains("- Write {\"content\":\"şş"));
    }
}
