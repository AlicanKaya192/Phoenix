//! The protocol cassette is read by this test and by the desktop UI's test,
//! so both sides are held to the same wire format.

use phoenix_protocol::{AgentKind, Event, EventKind, read_event_line};
use std::fs;
use std::path::PathBuf;

const KNOWN_EVENTS_IN_CASSETTE: usize = 14;
const UNKNOWN_EVENT_SEQ: u64 = 6;

fn cassette_lines() -> Vec<String> {
    let path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../../tests/kasetler/protokol-v1/olaylar.jsonl");
    let text = fs::read_to_string(path).expect("protocol cassette is readable");
    text.lines().map(str::to_owned).collect()
}

#[test]
fn unknown_event_type_is_skipped_and_the_next_event_is_read() {
    let events: Vec<Event> = cassette_lines()
        .iter()
        .filter_map(|line| read_event_line(line).expect("every cassette line is valid JSON"))
        .collect();

    assert_eq!(events.len(), KNOWN_EVENTS_IN_CASSETTE);
    assert!(events.iter().all(|event| event.seq != UNKNOWN_EVENT_SEQ));
    let after_unknown = events
        .iter()
        .find(|event| event.seq == UNKNOWN_EVENT_SEQ + 1)
        .expect("the event after the unknown one is delivered");
    assert!(matches!(
        after_unknown.kind,
        EventKind::PermissionResolved { .. }
    ));
}

#[test]
fn known_events_survive_a_round_trip_unchanged() {
    for line in cassette_lines() {
        let Some(event) = read_event_line(&line).expect("valid JSON") else {
            continue;
        };
        let written = serde_json::to_value(&event).expect("event serialises");
        let original: serde_json::Value = serde_json::from_str(&line).expect("valid JSON");
        assert_eq!(written, original, "seq {}", event.seq);
    }
}

/// Events recorded before windows carried their length are still in the
/// user's store.
#[test]
fn quota_event_from_before_the_window_length_is_still_read() {
    let line = r#"{"seq":1,"session_id":"s-1","at_ms":1,"type":"quota_updated","windows":[{"name":"five_hour","utilization":12.5,"resets_at_ms":5}]}"#;

    let event = read_event_line(line).expect("valid JSON").expect("known");

    let EventKind::QuotaUpdated { windows } = event.kind else {
        panic!("unexpected: {event:?}");
    };
    assert_eq!(windows[0].utilization, Some(12.5));
    assert_eq!(windows[0].resets_at_ms, Some(5));
    assert_eq!(windows[0].duration_mins, None);
}

/// The names are in every record on disk, so a new kind must not rename the
/// ones before it.
#[test]
fn records_of_every_kind_of_agent_are_read_by_the_name_they_were_written_with() {
    let kinds = [
        ("claude", AgentKind::Claude),
        ("codex", AgentKind::Codex),
        ("local", AgentKind::Local),
    ];
    for (name, expected) in kinds {
        let line = format!(
            r#"{{"seq":1,"session_id":"s-1","at_ms":1,"type":"session_started","agent":"{name}","agent_session_id":null,"model":null,"cli_version":null,"cwd":"C:/p"}}"#
        );

        let event = read_event_line(&line).expect("valid JSON").expect("known");

        let EventKind::SessionStarted { agent, .. } = &event.kind else {
            panic!("unexpected: {event:?}");
        };
        assert_eq!(*agent, expected);
        let written = serde_json::to_value(&event).expect("event serialises");
        assert_eq!(written["agent"], name);
    }
}

#[test]
fn a_line_that_is_not_an_event_is_an_error_not_a_skip() {
    assert!(read_event_line("{\"seq\":\"one\"}").is_err());
    assert!(read_event_line("not json").is_err());
}

/// Versions before the timing wrote what a turn used without it.
#[test]
fn a_record_of_a_turn_without_its_timing_is_still_read() {
    let line = r#"{"seq":1,"session_id":"s-1","at_ms":1,"type":"tokens_spent","models":[]}"#;

    let event = read_event_line(line).expect("valid JSON").expect("known");

    let EventKind::TokensSpent { timing, .. } = event.kind else {
        panic!("unexpected: {event:?}");
    };
    assert_eq!((timing.first_token_ms, timing.model_ms), (None, None));
}
