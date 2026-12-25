//! The adapter must read every recorded session of the supported CLI version.

use phoenix_adapter_claude::{StreamError, StreamTranslator};
use phoenix_protocol::{AgentKind, ContextUsage, EventKind, ModelSpend, QuotaWindow, TurnTiming};
use serde_json::{Value, json};
use std::fs;
use std::path::PathBuf;

fn cassette_dir() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../tests/kasetler/claude-2.1.332")
}

fn translate_cassette(name: &str) -> Vec<EventKind> {
    let text = fs::read_to_string(cassette_dir().join(name)).expect("cassette is readable");
    let mut translator = StreamTranslator::new();
    text.lines()
        .flat_map(|line| {
            translator
                .translate(line)
                .expect("cassette line translates")
        })
        .collect()
}

#[test]
fn approved_write_becomes_the_expected_event_sequence() {
    let events = translate_cassette("izin-kabul.jsonl");

    let [
        started,
        tool_started,
        quota,
        tool_finished,
        answer,
        spent,
        finished,
    ] = events.as_slice()
    else {
        panic!("unexpected event count: {events:#?}");
    };
    assert!(matches!(
        started,
        EventKind::SessionStarted {
            agent: AgentKind::Claude,
            agent_session_id: Some(session),
            model: Some(model),
            cli_version: Some(version),
            ..
        } if session == "1aac1bdb-2cd5-494e-ba4c-55e03a42b782"
            && model == "claude-haiku-5-5" && version == "2.1.332"
    ));
    assert!(matches!(
        tool_started,
        EventKind::ToolStarted { tool_use_id, tool, input }
            if tool_use_id == "toolu_01Rj9vFG4pCE9UUKP25DTrSx" && tool == "Write"
                && input["content"] == json!("merhaba")
    ));
    assert!(matches!(quota, EventKind::QuotaUpdated { windows } if windows.len() == 2));
    assert!(matches!(
        tool_finished,
        EventKind::ToolFinished { tool_use_id, is_error: false, output }
            if tool_use_id == "toolu_01Rj9vFG4pCE9UUKP25DTrSx"
                && output.starts_with("File created successfully")
    ));
    assert!(matches!(answer, EventKind::AssistantText { text } if text.contains("izin-testi.txt")));
    // The cassette's `model_usage_since_last_result`; it cost $0.00213456.
    assert_eq!(
        *spent,
        EventKind::TokensSpent {
            models: vec![ModelSpend {
                model: "claude-haiku-5-5".to_owned(),
                input_tokens: 4,
                cache_read_tokens: 86_996,
                cache_write_tokens: 5_906,
                output_tokens: 166,
                cost_micro_usd: Some(2_135),
            }],
            timing: TurnTiming {
                first_token_ms: Some(1_568),
                model_ms: Some(2_353),
            },
        }
    );
    // 2 input + 46331 cache read + 240 cache creation, from the cassette's last model call.
    assert_eq!(
        *finished,
        EventKind::TurnFinished {
            is_error: false,
            context: Some(ContextUsage {
                used_tokens: 46_573,
                window_tokens: 1_000_000,
            }),
        }
    );
}

/// The numbers three short turns of one session ended with (CLI 2.1.332):
/// `duration_api_ms` counts on through the session, the others do not.
#[test]
fn each_turn_is_given_its_own_share_of_the_time_the_model_took() {
    let mut translator = StreamTranslator::new();
    let mut timing = |api_ms: Value, turn_ms: u64, first_token_ms: Value| {
        let line = json!({
            "type": "result",
            "is_error": false,
            "duration_ms": turn_ms,
            "duration_api_ms": api_ms,
            "ttft_ms": first_token_ms,
            "model_usage_since_last_result": { "claude-haiku-5-5": { "outputTokens": 3 } },
        });
        let events = translator
            .translate(&line.to_string())
            .expect("a result line is understood");
        match events.as_slice() {
            [EventKind::TokensSpent { timing, .. }, _] => (timing.first_token_ms, timing.model_ms),
            other => panic!("unexpected events: {other:?}"),
        }
    };

    assert_eq!(
        timing(json!(1_879), 3_242, json!(2_032)),
        (Some(2_032), Some(1_879))
    );
    assert_eq!(
        timing(json!(14_489), 14_232, json!(11_334)),
        (Some(11_334), Some(12_610))
    );
    assert_eq!(
        timing(json!(15_324), 2_464, json!(842)),
        (Some(842), Some(835))
    );
    // Nothing is made up: not told, no model call, and a share that cannot be this turn's.
    assert_eq!(timing(Value::Null, 2_000, Value::Null), (None, None));
    assert_eq!(timing(json!(15_324), 2_000, json!(0)), (None, None));
    assert_eq!(timing(json!(99_000), 2_000, json!(5)), (Some(5), None));
    assert_eq!(timing(json!(1_000), 2_000, json!(5)), (Some(5), None));
    assert_eq!(timing(json!(1_500), 2_000, json!(5)), (Some(5), Some(500)));
}

#[test]
fn denied_write_reports_the_tool_as_failed() {
    let events = translate_cassette("izin-ret.jsonl");

    let failed_tools = events
        .iter()
        .filter(|event| matches!(event, EventKind::ToolFinished { is_error: true, .. }))
        .count();
    assert_eq!(failed_tools, 1);
}

#[test]
fn every_cassette_starts_a_session_and_finishes_a_turn() {
    let mut cassettes = 0;
    for entry in fs::read_dir(cassette_dir()).expect("cassette directory is readable") {
        let name = entry.expect("entry is readable").file_name();
        let events = translate_cassette(name.to_str().expect("cassette names are UTF-8"));

        assert!(
            matches!(events.first(), Some(EventKind::SessionStarted { .. })),
            "{name:?}"
        );
        assert!(
            matches!(events.last(), Some(EventKind::TurnFinished { .. })),
            "{name:?}"
        );
        cassettes += 1;
    }
    assert_eq!(cassettes, 9);
}

#[test]
fn quota_is_reported_in_percent_and_milliseconds() {
    let line = json!({"type": "rate_limit_event", "rate_limit_info": {"unifiedWindows": {
        "five_hour": {"utilization": 0.25, "resetsAt": 1_797_630_000u64, "status": "allowed"}
    }}});

    let events = StreamTranslator::new()
        .translate(&line.to_string())
        .expect("line translates");

    let [EventKind::QuotaUpdated { windows }] = events.as_slice() else {
        panic!("unexpected events: {events:#?}");
    };
    assert_eq!(
        *windows,
        [QuotaWindow {
            name: "five_hour".to_owned(),
            utilization: Some(25.0),
            resets_at_ms: Some(1_797_630_000_000),
            duration_mins: Some(300),
        }]
    );
}

/// The states are those the CLI's own schema names (2.1.332).
#[test]
fn quota_is_used_up_only_when_the_cli_refuses_and_the_turn_fails() {
    let limit = |status: &str, resets: u64| json!({"type": "rate_limit_event", "rate_limit_info": {"status": status, "resetsAt": resets}});
    let end =
        |is_error: bool| json!({"type": "result", "subtype": "success", "is_error": is_error});
    let reached = |lines: &[serde_json::Value]| {
        let mut translator = StreamTranslator::new();
        let events: Vec<EventKind> = lines
            .iter()
            .flat_map(|line| translator.translate(&line.to_string()).expect("known"))
            .collect();
        let found = events
            .iter()
            .position(|event| matches!(event, EventKind::QuotaReached { .. }))?;
        assert!(matches!(
            events[found + 1],
            EventKind::TurnFinished { is_error: true, .. }
        ));
        Some(events[found].clone())
    };
    let until = |resets_at_ms| Some(EventKind::QuotaReached { resets_at_ms });

    let refused = limit("rejected", 1_797_630_000);
    assert_eq!(
        reached(&[refused.clone(), end(true)]),
        until(Some(1_797_630_000_000))
    );
    assert_eq!(reached(&[limit("rejected", 0), end(true)]), until(None));
    // Paid for beyond the plan, the turn goes on.
    assert_eq!(reached(&[refused.clone(), end(false)]), None);
    assert_eq!(reached(&[limit("allowed_warning", 5), end(true)]), None);
    assert_eq!(reached(&[refused, limit("allowed", 5), end(true)]), None);
}

#[test]
fn what_the_quota_message_leaves_out_is_unknown_and_not_zero() {
    let line = json!({"type": "rate_limit_event", "rate_limit_info": {"unifiedWindows": {
        "five_hour": {"utilization": 0, "resetsAt": 0},
        "seven_day": {"status": "allowed"},
        "yeni_pencere": {}
    }}});

    let events = StreamTranslator::new()
        .translate(&line.to_string())
        .expect("line translates");

    let [EventKind::QuotaUpdated { windows }] = events.as_slice() else {
        panic!("unexpected events: {events:#?}");
    };
    let read: Vec<_> = windows
        .iter()
        .map(|window| {
            (
                window.utilization,
                window.resets_at_ms,
                window.duration_mins,
            )
        })
        .collect();
    assert_eq!(
        read,
        [
            (Some(0.0), None, Some(300)),
            (None, None, Some(10_080)),
            (None, None, None),
        ]
    );
}

/// As the CLI wrote them (2.1.332).
#[test]
fn list_of_steps_is_told_instead_of_the_calls_that_make_it() {
    let told = |parent: &str| {
        let mut translator = StreamTranslator::new();
        let call = format!(
            r#"{{"type":"assistant","parent_tool_use_id":{parent},"message":{{"content":[{{"type":"tool_use","id":"t-1","name":"TaskCreate","input":{{"subject":"Duvarlar"}}}}]}}}}"#
        );
        let answer = format!(
            r#"{{"type":"user","parent_tool_use_id":{parent},"message":{{"content":[{{"type":"tool_result","tool_use_id":"t-1","content":"Task #1 created successfully: Duvarlar"}}]}}}}"#
        );
        [call, answer]
            .iter()
            .flat_map(|line| translator.translate(line).expect("a known line"))
            .collect::<Vec<_>>()
    };
    let list = told("null");
    let [EventKind::ProgressUpdated { steps, .. }] = list.as_slice() else {
        panic!("one list, and no call");
    };
    assert_eq!(steps[0].text, "Duvarlar");
    // An agent it has work for it is seen by its calls, as before.
    let calls = told(r#""toolu_1""#);
    assert!(matches!(
        calls.as_slice(),
        [
            EventKind::ToolStarted { .. },
            EventKind::ToolFinished { .. }
        ]
    ));
}

#[test]
fn unknown_message_type_is_ignored() {
    let line = json!({"type": "hologram", "subtype": "projected"}).to_string();
    assert!(
        StreamTranslator::new()
            .translate(&line)
            .expect("line translates")
            .is_empty()
    );
}

/// The CLI lists its servers at the start of every turn.
#[test]
fn server_phoenix_gave_and_the_cli_could_not_open_is_told_once() {
    let init = |states: &[(&str, &str, &str)]| {
        let servers: Vec<_> = states
            .iter()
            .map(|(name, source, status)| json!({"name": name, "source": source, "status": status}))
            .collect();
        json!({"type": "system", "subtype": "init", "mcp_servers": servers}).to_string()
    };
    let first = init(&[
        ("phoenix", "dynamic", "connected"),
        ("db", "dynamic", "failed"),
        ("uzak", "dynamic", "needs-auth"),
        ("yavas", "dynamic", "pending"),
        ("kullanicinin", "user", "failed"),
    ]);
    let later = init(&[
        ("db", "dynamic", "connected"),
        ("yavas", "dynamic", "failed"),
    ]);
    let mut translator = StreamTranslator::new();
    let mut told = |line: &str| -> Vec<Vec<String>> {
        let events = translator.translate(line).expect("line translates");
        assert!(matches!(events[0], EventKind::SessionStarted { .. }));
        events
            .into_iter()
            .filter_map(|event| match event {
                EventKind::McpServersFailed { names } => Some(names),
                _ => None,
            })
            .collect()
    };

    assert_eq!(told(&first), [["db", "uzak"]]);
    assert!(told(&first).is_empty());
    assert_eq!(told(&later), [["yavas"]]);
}

#[test]
fn unrecognised_permission_message_stops_the_stream() {
    let lines = [
        json!({"type": "control_request", "request": {"subtype": "can_use_tool"}}),
        json!({"type": "system", "subtype": "permission_prompt_v2"}),
    ];
    for line in lines {
        let outcome = StreamTranslator::new().translate(&line.to_string());
        assert!(
            matches!(
                outcome,
                Err(StreamError::UnrecognisedPermissionMessage { .. })
            ),
            "{line}"
        );
    }
}

#[test]
fn line_that_is_not_json_is_an_error() {
    let outcome = StreamTranslator::new().translate("Welcome to Claude Code!");
    assert!(matches!(outcome, Err(StreamError::Malformed(_))));
}
