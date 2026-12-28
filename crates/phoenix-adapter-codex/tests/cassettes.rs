//! The adapter must read every recorded conversation of the supported CLI
//! version and turn it into the same events the Claude adapter produces.

use phoenix_adapter_codex::{
    ApprovalPolicy, ApprovalRequest, COMMAND_TOOL, Conversation, FILE_CHANGE_TOOL, Inbound,
    Sandbox, Step, StreamError, ThreadFork, ThreadSettings,
};
use phoenix_protocol::{
    AgentKind, ContextUsage, EventKind, ModelSpend, ProgressStep, QuotaWindow, StepState,
    TurnTiming,
};
use serde_json::{Value, json};
use std::collections::HashSet;
use std::fs;
use std::path::PathBuf;

const CASSETTE_DIR: &str = "codex-0.179.0";
const PROMPT: &str = "bir dosya yaz";

fn cassette_lines(name: &str) -> Vec<String> {
    let path = phoenix_testkit::cassette_path(&format!("{CASSETTE_DIR}/{name}"));
    fs::read_to_string(path)
        .expect("cassette is readable")
        .lines()
        .map(str::to_owned)
        .collect()
}

fn cwd() -> PathBuf {
    PathBuf::from("C:/Projeler/örnek ığüşöç")
}

/// Everything one cassette produced, in order, and what was sent back.
struct Replay {
    inbound: Vec<Inbound>,
    outgoing: Vec<Value>,
}

/// The settings a cassette was recorded with, as far as its name tells.
fn recorded_settings(name: &str) -> ThreadSettings {
    let approval_policy = if name.starts_with("t1-never") {
        ApprovalPolicy::Never
    } else if name.starts_with("t1-on-request") {
        ApprovalPolicy::OnRequest
    } else {
        ApprovalPolicy::Untrusted
    };
    let sandbox = if name.contains("danger-full-access") {
        Sandbox::DangerFullAccess
    } else if name.contains("workspace-write") {
        Sandbox::WorkspaceWrite
    } else {
        // The approval cassettes were recorded read-only as well.
        Sandbox::ReadOnly
    };
    ThreadSettings {
        approval_policy,
        sandbox,
        only_words: false,
    }
}

fn tell_servers(conversation: &mut Conversation) -> Step {
    conversation
        .receive(r#"{"id":0,"result":{"config":{}}}"#)
        .expect("JSON")
}

/// Answers what comes before the thread; the thread is asked for then.
fn initialized(conversation: &mut Conversation) -> Step {
    conversation
        .receive(r#"{"id":1,"result":{}}"#)
        .expect("JSON");
    tell_servers(conversation)
}

/// What every thread is told beside what the user picked.
fn closed() -> Value {
    json!({ "features": { "apps": false, "plugins": false } })
}

/// Opens a conversation, writes the prompt before the thread exists, as the
/// session does, and feeds it every line of the cassette.
fn replay(name: &str) -> Replay {
    let mut conversation = Conversation::new(cwd(), recorded_settings(name));
    let mut outgoing = conversation.opening();
    outgoing.extend(conversation.user_message(PROMPT));
    let mut inbound = Vec::new();
    for line in cassette_lines(name) {
        let step = conversation.receive(&line).expect("cassette line is JSON");
        assert!(step.halt.is_none(), "{name}: halted on {line}");
        inbound.extend(step.inbound);
        let asks_for_servers = step
            .outgoing
            .iter()
            .any(|sent| sent["method"] == "config/read");
        outgoing.extend(step.outgoing);
        // The cassettes are older than this question.
        if asks_for_servers {
            outgoing.extend(tell_servers(&mut conversation).outgoing);
        }
    }
    Replay { inbound, outgoing }
}

/// A short name for each thing the adapter reported; what the server calls
/// the turn has a test of its own.
fn summary(inbound: &[Inbound]) -> Vec<String> {
    inbound
        .iter()
        .filter(|item| {
            !matches!(
                item,
                Inbound::Event(EventKind::AssistantTyping { .. } | EventKind::AgentTurn { .. })
            )
        })
        .map(|item| match item {
            Inbound::Event(EventKind::SessionStarted { .. }) => "started".to_owned(),
            Inbound::Event(EventKind::AssistantText { .. }) => "text".to_owned(),
            Inbound::Event(EventKind::ToolStarted { tool, .. }) => format!("start:{tool}"),
            Inbound::Event(EventKind::ToolFinished { is_error, .. }) => {
                if *is_error { "end:error" } else { "end:ok" }.to_owned()
            }
            Inbound::Event(EventKind::QuotaUpdated { .. }) => "quota".to_owned(),
            Inbound::Event(EventKind::TurnFinished {
                is_error: false, ..
            }) => "turn".to_owned(),
            Inbound::Event(EventKind::TokensSpent { .. }) => "spent".to_owned(),
            Inbound::Approval(request) => format!("ask:{}", request.tool),
            other => format!("{other:?}"),
        })
        .collect()
}

#[test]
fn every_cassette_becomes_its_event_sequence() {
    let (file, command) = (FILE_CHANGE_TOOL, COMMAND_TOOL);
    let start = |tool: &str| format!("start:{tool}");
    let ask = |tool: &str| format!("ask:{tool}");
    let expected: Vec<(&str, Vec<String>)> = vec![
        (
            "onay-kabul-read-only.jsonl",
            vec![
                "started".into(),
                start(command),
                ask(command),
                "end:error".into(),
                "quota".into(),
                "text".into(),
                "quota".into(),
                "spent".into(),
                "turn".into(),
            ],
        ),
        (
            "onay-ret.jsonl",
            vec![
                "started".into(),
                start(command),
                ask(command),
                "end:error".into(),
                "quota".into(),
                "text".into(),
                "quota".into(),
                "spent".into(),
                "turn".into(),
            ],
        ),
        (
            "t1-never-danger-full-access.jsonl",
            unasked_write_and_command(),
        ),
        (
            "t1-never-read-only.jsonl",
            vec![
                "started".into(),
                "text".into(),
                "quota".into(),
                "text".into(),
                "quota".into(),
                "spent".into(),
                "turn".into(),
            ],
        ),
        (
            "t1-never-workspace-write.jsonl",
            unasked_write_and_command(),
        ),
        (
            "t1-on-request-danger-full-access.jsonl",
            unasked_write_and_command(),
        ),
        (
            "t1-on-request-read-only.jsonl",
            vec![
                "started".into(),
                start(file),
                ask(file),
                "end:ok".into(),
                "quota".into(),
                start(command),
                "end:error".into(),
                "quota".into(),
                "text".into(),
                "quota".into(),
                "spent".into(),
                "turn".into(),
            ],
        ),
        (
            "t1-on-request-workspace-write.jsonl",
            vec![
                "started".into(),
                start(file),
                "end:ok".into(),
                "quota".into(),
                start(command),
                "end:ok".into(),
                "quota".into(),
                "text".into(),
                "quota".into(),
                "spent".into(),
                "turn".into(),
            ],
        ),
        (
            "t1-untrusted-danger-full-access.jsonl",
            vec![
                "started".into(),
                start(file),
                ask(file),
                "end:ok".into(),
                "quota".into(),
                start(command),
                ask(command),
                "end:ok".into(),
                "quota".into(),
                "text".into(),
                "quota".into(),
                "spent".into(),
                "turn".into(),
            ],
        ),
        (
            "t1-untrusted-read-only.jsonl",
            vec![
                "started".into(),
                "text".into(),
                start(file),
                ask(file),
                "end:ok".into(),
                "quota".into(),
                start(command),
                ask(command),
                "end:error".into(),
                "quota".into(),
                "text".into(),
                "quota".into(),
                "spent".into(),
                "turn".into(),
            ],
        ),
        (
            "t1-untrusted-workspace-write.jsonl",
            vec![
                "started".into(),
                "text".into(),
                start(file),
                ask(file),
                "quota".into(),
                "quota".into(),
                "end:ok".into(),
                "quota".into(),
                start(command),
                ask(command),
                "end:ok".into(),
                "quota".into(),
                "text".into(),
                "quota".into(),
                "spent".into(),
                "turn".into(),
            ],
        ),
    ];

    let recorded = fs::read_dir(phoenix_testkit::cassette_path(CASSETTE_DIR))
        .expect("cassette directory is readable")
        .count();
    assert_eq!(
        recorded,
        expected.len(),
        "every cassette has an expectation"
    );
    for (name, sequence) in expected {
        assert_eq!(summary(&replay(name).inbound), sequence, "{name}");
    }
}

/// A file change and a command that ran without asking, between two texts.
fn unasked_write_and_command() -> Vec<String> {
    [
        "started",
        "text",
        "start:fileChange",
        "end:ok",
        "quota",
        "start:commandExecution",
        "end:ok",
        "quota",
        "text",
        "quota",
        "spent",
        "turn",
    ]
    .map(str::to_owned)
    .to_vec()
}

/// The T1 measurement, read back through the adapter: tool calls that
/// completed without an approval request for their item.
#[test]
fn only_the_untrusted_policy_asks_for_every_completed_call() {
    let expected = [
        ("t1-untrusted-read-only.jsonl", 0),
        ("t1-untrusted-workspace-write.jsonl", 0),
        ("t1-untrusted-danger-full-access.jsonl", 0),
        ("t1-on-request-read-only.jsonl", 0),
        ("t1-on-request-workspace-write.jsonl", 2),
        ("t1-on-request-danger-full-access.jsonl", 2),
        ("t1-never-read-only.jsonl", 0),
        ("t1-never-workspace-write.jsonl", 2),
        ("t1-never-danger-full-access.jsonl", 2),
    ];
    for (name, unasked) in expected {
        let inbound = replay(name).inbound;
        let asked: HashSet<&str> = inbound
            .iter()
            .filter_map(|item| match item {
                Inbound::Approval(request) => Some(request.tool_use_id.as_str()),
                _ => None,
            })
            .collect();
        let completed_unasked = inbound
            .iter()
            .filter(|item| {
                matches!(item, Inbound::Event(EventKind::ToolFinished { tool_use_id, is_error: false, .. })
                    if !asked.contains(tool_use_id.as_str()))
            })
            .count();
        assert_eq!(completed_unasked, unasked, "{name}");
    }
}

#[test]
fn conversation_opens_a_thread_with_the_settings_then_sends_the_waiting_prompt() {
    let outgoing = replay("t1-untrusted-read-only.jsonl").outgoing;

    let [
        initialize,
        initialized,
        config_read,
        thread_start,
        turn_start,
    ] = outgoing.as_slice()
    else {
        panic!("unexpected messages: {outgoing:#?}");
    };
    assert_eq!(initialize["id"], 1);
    assert_eq!(initialize["method"], "initialize");
    assert_eq!(initialize["params"]["clientInfo"]["name"], "phoenix");
    assert_eq!(*initialized, json!({ "method": "initialized" }));
    assert_eq!(config_read["method"], "config/read");
    assert_eq!(
        *thread_start,
        json!({ "id": 2, "method": "thread/start", "params": {
            "cwd": cwd(), "approvalPolicy": "untrusted", "approvalsReviewer": "user",
            "sandbox": "read-only", "config": closed()
        }})
    );
    assert_eq!(
        *turn_start,
        json!({ "id": 3, "method": "turn/start", "params": {
            "threadId": "01a28a3f-993b-7122-8647-2fb825c2b8a6",
            "input": [{ "type": "text", "text": PROMPT }]
        }})
    );
}

#[test]
fn file_change_and_command_approvals_carry_what_will_run() {
    let inbound = replay("t1-untrusted-read-only.jsonl").inbound;
    let approvals: Vec<&ApprovalRequest> = inbound
        .iter()
        .filter_map(|item| match item {
            Inbound::Approval(request) => Some(request),
            _ => None,
        })
        .collect();

    let [file_change, command] = approvals.as_slice() else {
        panic!("unexpected approvals: {approvals:#?}");
    };
    assert_eq!(file_change.tool, FILE_CHANGE_TOOL);
    assert_eq!(
        file_change.tool_use_id,
        "exec-47a2f1fc-4498-440f-a7ba-7a67a69f1d0b"
    );
    let change = &file_change.input["changes"][0];
    assert!(
        change["path"]
            .as_str()
            .is_some_and(|path| path.ends_with("\\t1.txt"))
    );
    assert_eq!(change["diff"], "t1\n");
    assert_eq!(command.tool, COMMAND_TOOL);
    assert!(
        command.input["command"]
            .as_str()
            .is_some_and(|line| line.contains("echo t1-kabuk > t1-kabuk.txt"))
    );
    assert_eq!(
        command.reply(true),
        json!({ "id": 1, "result": { "decision": "accept" } })
    );
    assert_eq!(
        file_change.reply(false),
        json!({ "id": 0, "result": { "decision": "decline" } })
    );
}

#[test]
fn session_start_and_turn_end_carry_the_threads_details() {
    let inbound = replay("t1-untrusted-read-only.jsonl").inbound;

    let Some(Inbound::Event(started)) = inbound.first() else {
        panic!("unexpected start: {:#?}", inbound.first());
    };
    assert!(matches!(
        started,
        EventKind::SessionStarted {
            agent: AgentKind::Codex,
            agent_session_id: Some(thread),
            model: Some(model),
            cli_version: Some(version),
            cwd,
        } if thread == "01a28a3f-993b-7122-8647-2fb825c2b8a6" && model == "gpt-6-luna"
            && version == "0.179.0" && cwd.ends_with("t1-untrusted-read-only ığüşöç")
    ));
    // The last token report of the turn: 11 724 (`last.totalTokens`) of a 258 400 token window.
    let [.., Inbound::Event(spent), Inbound::Event(finished)] = inbound.as_slice() else {
        panic!("unexpected end: {:#?}", inbound.last());
    };
    // The thread's last `total`: 34 521 input, 32 429 of it cached, 181 output.
    assert_eq!(
        *spent,
        EventKind::TokensSpent {
            models: vec![ModelSpend {
                model: "gpt-6-luna".to_owned(),
                input_tokens: 2_092,
                cache_read_tokens: 32_429,
                cache_write_tokens: 0,
                output_tokens: 181,
                cost_micro_usd: None,
            }],
            timing: TurnTiming::default(),
        }
    );
    assert_eq!(
        *finished,
        EventKind::TurnFinished {
            is_error: false,
            context: Some(ContextUsage {
                used_tokens: 11_724,
                window_tokens: 258_400,
            }),
        }
    );
}

#[test]
fn quota_comes_from_the_rate_limit_message_only() {
    let mut conversation = Conversation::new(cwd(), ThreadSettings::default());
    let line = json!({ "method": "account/rateLimits/updated", "params": { "rateLimits": {
        "primary": { "resetsAt": 1_797_630_000u64, "usedPercent": 25, "windowDurationMins": 300 },
        "secondary": null
    }}});

    let step = conversation.receive(&line.to_string()).expect("JSON");

    let [Inbound::Event(EventKind::QuotaUpdated { windows })] = step.inbound.as_slice() else {
        panic!("unexpected: {:#?}", step.inbound);
    };
    assert_eq!(
        *windows,
        [QuotaWindow {
            name: "primary".to_owned(),
            utilization: Some(25.0),
            resets_at_ms: Some(1_797_630_000_000),
            duration_mins: Some(300),
        }]
    );
}

/// The error is the one the server's own schema names (0.179.0).
#[test]
fn quota_is_used_up_when_the_server_says_so_until_the_last_full_window_ends() {
    let window = |used: u64, resets: u64| json!({ "resetsAt": resets, "usedPercent": used, "windowDurationMins": 300 });
    let reached = |primary, secondary, error: &str| {
        let mut conversation = Conversation::new(cwd(), ThreadSettings::default());
        let limits = json!({ "method": "account/rateLimits/updated", "params": {
            "rateLimits": { "primary": primary, "secondary": secondary }
        }});
        conversation.receive(&limits.to_string()).expect("JSON");
        let failed = json!({ "method": "turn/completed", "params": { "turn": {
            "id": "t", "status": "failed", "error": { "message": "x", "codexErrorInfo": error }
        }}});
        let step = conversation.receive(&failed.to_string()).expect("JSON");
        step.inbound.into_iter().find_map(|inbound| match inbound {
            Inbound::Event(EventKind::QuotaReached { resets_at_ms }) => Some(resets_at_ms),
            _ => None,
        })
    };
    let used_up = "usageLimitExceeded";

    assert_eq!(
        reached(window(100, 5), window(40, 9), used_up),
        Some(Some(5_000))
    );
    assert_eq!(
        reached(window(100, 5), window(100, 9), used_up),
        Some(Some(9_000))
    );
    assert_eq!(reached(window(100, 0), window(100, 9), used_up), Some(None));
    assert_eq!(reached(window(90, 5), window(40, 9), used_up), Some(None));
    assert_eq!(
        reached(window(100, 5), window(40, 9), "serverOverloaded"),
        None
    );
}

#[test]
fn what_the_rate_limit_message_leaves_out_is_unknown_and_not_zero() {
    let mut conversation = Conversation::new(cwd(), ThreadSettings::default());
    let line = json!({ "method": "account/rateLimits/updated", "params": { "rateLimits": {
        "primary": { "resetsAt": null, "usedPercent": 0, "windowDurationMins": 0 },
        "secondary": {}
    }}});

    let step = conversation.receive(&line.to_string()).expect("JSON");

    let [Inbound::Event(EventKind::QuotaUpdated { windows })] = step.inbound.as_slice() else {
        panic!("unexpected: {:#?}", step.inbound);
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
    assert_eq!(read, [(Some(0.0), None, None), (None, None, None)]);
}

#[test]
fn every_message_in_the_cassettes_is_recognised() {
    for entry in fs::read_dir(phoenix_testkit::cassette_path(CASSETTE_DIR)).expect("readable") {
        let name = entry.expect("entry").file_name();
        let name = name.to_str().expect("UTF-8 name");
        let diagnostics: Vec<String> = replay(name)
            .inbound
            .into_iter()
            .filter_map(|item| match item {
                Inbound::Diagnostic(text) => Some(text),
                _ => None,
            })
            .collect();
        assert!(diagnostics.is_empty(), "{name}: {diagnostics:#?}");
    }
}

#[test]
fn reply_is_shown_as_it_grows_until_the_whole_of_it_comes() {
    let events: Vec<EventKind> = replay("onay-ret.jsonl")
        .inbound
        .into_iter()
        .filter_map(|item| match item {
            Inbound::Event(event) => Some(event),
            _ => None,
        })
        .collect();
    let whole = events
        .iter()
        .position(|event| matches!(event, EventKind::AssistantText { .. }))
        .expect("the cassette has a reply");
    let EventKind::AssistantText { text } = &events[whole] else {
        unreachable!("it was just found");
    };
    let shown: Vec<&str> = events
        .iter()
        .filter_map(|event| match event {
            EventKind::AssistantTyping { text } => Some(text.as_str()),
            _ => None,
        })
        .collect();

    assert!(shown.len() > 1);
    assert!(shown.is_sorted_by_key(|shown| shown.len()));
    assert!(shown.iter().all(|shown| text.starts_with(shown)));
    assert!(
        !events[whole..]
            .iter()
            .any(|event| matches!(event, EventKind::AssistantTyping { .. })),
        "nothing is written after the last reply"
    );
}

#[test]
fn reply_of_another_thread_is_not_shown() {
    let mut conversation = Conversation::new(cwd(), recorded_settings("onay-ret.jsonl"));
    let line = json!({ "method": "item/agentMessage/delta", "params": {
        "threadId": "baska", "turnId": "1", "itemId": "m1", "delta": "iç söz",
    } });
    let step = conversation.receive(&line.to_string()).expect("JSON");
    assert!(step.inbound.is_empty());
}

#[test]
fn unknown_notification_goes_to_the_diagnostics() {
    let mut conversation = Conversation::new(cwd(), ThreadSettings::default());
    let line = json!({ "method": "hologram/projected", "params": {} }).to_string();

    let step = conversation.receive(&line).expect("JSON");

    assert!(
        matches!(step.inbound.as_slice(), [Inbound::Diagnostic(text)] if text.contains("hologram/projected"))
    );
    assert!(step.outgoing.is_empty() && step.halt.is_none());
}

#[test]
fn unknown_server_request_is_refused_without_stopping() {
    let mut conversation = Conversation::new(cwd(), ThreadSettings::default());
    let line = json!({ "id": 7, "method": "item/tool/requestUserInput", "params": {} });

    let step = conversation.receive(&line.to_string()).expect("JSON");

    assert_eq!(step.outgoing.len(), 1);
    assert_eq!(step.outgoing[0]["id"], 7);
    assert!(step.outgoing[0]["error"].is_object());
    assert!(step.halt.is_none());
}

/// An approval this version does not understand is refused and the
/// session stops: carrying on could let a call run that nobody saw.
#[test]
fn unrecognised_approval_is_refused_and_stops_the_session() {
    let unknown_kind = json!({ "id": 5, "method": "item/permissions/requestApproval",
        "params": { "itemId": "x" } });
    let command_without_command = json!({ "id": 5,
        "method": "item/commandExecution/requestApproval", "params": { "itemId": "x" } });
    let file_change_never_announced = json!({ "id": 5,
        "method": "item/fileChange/requestApproval",
        "params": { "itemId": "unseen", "grantRoot": null } });
    for line in [
        unknown_kind,
        command_without_command,
        file_change_never_announced,
    ] {
        let mut conversation = Conversation::new(cwd(), ThreadSettings::default());

        let step = conversation.receive(&line.to_string()).expect("JSON");

        assert!(
            matches!(step.halt, Some(StreamError::UnrecognisedApproval { .. })),
            "{line}"
        );
        assert!(
            !step
                .inbound
                .iter()
                .any(|item| matches!(item, Inbound::Approval(_))),
            "{line}"
        );
        let [refusal] = step.outgoing.as_slice() else {
            panic!("{line}: expected one refusal, got {:#?}", step.outgoing);
        };
        assert_eq!(refusal["id"], 5);
        assert!(
            refusal["result"]["decision"] == "decline" || refusal["error"].is_object(),
            "{refusal}"
        );
    }
}

/// Asking to widen the sandbox for a folder is more than the change shown,
/// so this version does not pass it on.
#[test]
fn file_change_asking_for_a_wider_root_is_refused() {
    let mut conversation = Conversation::new(cwd(), ThreadSettings::default());
    let started = json!({ "method": "item/started", "params": { "item": {
        "id": "f1", "type": "fileChange", "status": "inProgress",
        "changes": [{ "path": "a.txt", "kind": { "type": "add" }, "diff": "x" }]
    }}});
    conversation
        .receive(&started.to_string())
        .expect("item is read");
    let request = json!({ "id": 9, "method": "item/fileChange/requestApproval",
        "params": { "itemId": "f1", "grantRoot": "C:/" } });

    let step = conversation.receive(&request.to_string()).expect("JSON");

    assert!(matches!(
        step.halt,
        Some(StreamError::UnrecognisedApproval { .. })
    ));
}

#[test]
fn line_that_is_not_json_is_an_error() {
    let mut conversation = Conversation::new(cwd(), ThreadSettings::default());
    assert!(matches!(
        conversation.receive("Welcome to Codex"),
        Err(StreamError::Malformed(_))
    ));
}

#[test]
fn failed_thread_start_stops_the_session() {
    let mut conversation = Conversation::new(cwd(), ThreadSettings::default());
    conversation.opening();
    assert_eq!(initialized(&mut conversation).outgoing.len(), 1);

    let step = conversation
        .receive(&json!({ "id": 2, "error": { "code": -1, "message": "no" } }).to_string())
        .expect("JSON");

    assert!(matches!(step.halt, Some(StreamError::StartFailed { .. })));
}

#[test]
fn default_settings_ask_for_everything() {
    let settings = ThreadSettings::default();
    assert_eq!(settings.approval_policy, ApprovalPolicy::Untrusted);
    assert_eq!(settings.sandbox, Sandbox::WorkspaceWrite);
    assert_eq!(ApprovalPolicy::default(), ApprovalPolicy::Untrusted);
}

const THREAD: &str = "01a28a3f-993b-7122-8647-2fb825c2b8a6";

/// The server's answer to a thread request, cut to the fields read.
fn thread_answer(policy: &str, reviewer: &str) -> String {
    thread_answer_in("workspaceWrite", policy, reviewer)
}

fn thread_answer_in(sandbox: &str, policy: &str, reviewer: &str) -> String {
    json!({ "id": 2, "result": {
        "approvalPolicy": policy, "approvalsReviewer": reviewer, "model": "gpt-6-luna",
        "sandbox": { "type": sandbox },
        "thread": { "id": THREAD, "cliVersion": "0.179.0", "cwd": cwd() }
    }})
    .to_string()
}

fn resuming() -> Conversation {
    let mut conversation = Conversation::new(cwd(), ThreadSettings::default())
        .with_model(Some("gpt-6-luna".to_owned()))
        .with_resume(Some(THREAD.to_owned()))
        .with_instructions(Some("1. Kısa yaz.".to_owned()));
    conversation.opening();
    conversation
}

#[test]
fn earlier_thread_is_continued_with_todays_settings_before_the_prompt_goes_out() {
    let mut conversation = resuming();
    conversation.user_message(PROMPT);

    let opened = initialized(&mut conversation);
    let resumed = conversation
        .receive(&thread_answer("untrusted", "user"))
        .expect("JSON");

    assert_eq!(
        opened.outgoing[0],
        json!({ "id": 2, "method": "thread/resume", "params": {
            "threadId": THREAD, "excludeTurns": true, "cwd": cwd(),
            "approvalPolicy": "untrusted", "approvalsReviewer": "user",
            "sandbox": "workspace-write", "model": "gpt-6-luna",
            "developerInstructions": "1. Kısa yaz.", "config": closed()
        }})
    );
    assert!(matches!(
        &resumed.inbound[..],
        [Inbound::Event(EventKind::SessionStarted { agent_session_id: Some(id), .. })] if id == THREAD
    ));
    assert_eq!(resumed.outgoing[0]["method"], "turn/start");
    assert_eq!(resumed.outgoing[0]["params"]["threadId"], THREAD);
}

/// The request that opens the thread of a conversation that branches off.
fn fork_request(last_turn_id: Option<&str>) -> Value {
    let mut conversation = Conversation::new(cwd(), ThreadSettings::default())
        .with_instructions(Some("1. Kısa yaz.".to_owned()))
        .with_fork(Some(ThreadFork {
            thread_id: THREAD.to_owned(),
            last_turn_id: last_turn_id.map(str::to_owned),
        }));
    conversation.opening();
    let opened = initialized(&mut conversation);
    opened.outgoing[0].clone()
}

#[test]
fn branch_asks_for_a_thread_of_its_own_up_to_the_turn_under_todays_settings() {
    assert_eq!(
        fork_request(Some("tur-2")),
        json!({ "id": 2, "method": "thread/fork", "params": {
            "threadId": THREAD, "lastTurnId": "tur-2", "excludeTurns": true, "cwd": cwd(),
            "approvalPolicy": "untrusted", "approvalsReviewer": "user",
            "sandbox": "workspace-write", "developerInstructions": "1. Kısa yaz.",
            "config": closed()
        }})
    );
    let whole = fork_request(None);
    assert_eq!(whole["method"], "thread/fork");
    assert!(whole["params"].get("lastTurnId").is_none(), "{whole}");
}

#[test]
fn turn_is_named_as_the_server_names_it_just_before_it_ends() {
    let Replay { inbound, .. } = replay("onay-ret.jsonl");

    let named = inbound.iter().position(|item| {
        matches!(item, Inbound::Event(EventKind::AgentTurn { agent_turn_id })
            if agent_turn_id == "01a28a3e-f2d9-7510-b2bc-3750756346cf")
    });

    let named = named.expect("the turn is named");
    assert!(matches!(
        &inbound[named + 1..],
        [
            Inbound::Event(EventKind::TokensSpent { .. }),
            Inbound::Event(EventKind::TurnFinished { .. })
        ]
    ));
}

#[test]
fn thread_in_another_sandbox_than_asked_for_stops_the_session() {
    for (sandbox, starts) in [
        ("workspaceWrite", true),
        ("dangerFullAccess", false),
        ("readOnly", false),
        ("", false),
    ] {
        let mut conversation = resuming();
        conversation.user_message(PROMPT);
        initialized(&mut conversation);

        let step = conversation
            .receive(&thread_answer_in(sandbox, "untrusted", "user"))
            .expect("JSON");

        assert_eq!(step.halt.is_none(), starts, "{sandbox}");
        assert_eq!(!step.outgoing.is_empty(), starts, "{sandbox}");
    }
}

/// Starting afresh instead would drop the conversation without a word.
#[test]
fn thread_that_cannot_be_continued_stops_the_session() {
    let mut conversation = resuming();
    initialized(&mut conversation);

    let step = conversation
        .receive(r#"{"id":2,"error":{"code":-32600,"message":"no such thread"}}"#)
        .expect("JSON");

    assert!(matches!(
        step.halt,
        Some(StreamError::StartFailed { method, .. }) if method == "thread/resume"
    ));
    assert!(step.outgoing.is_empty());
}

/// One `turn/plan/updated`, with the fields of the schema `codex-cli` 0.179.0
/// writes of itself; no recorded turn made a plan.
fn plan_line(thread: &str, plan: &Value) -> String {
    json!({ "method": "turn/plan/updated", "params": {
        "explanation": null, "plan": plan, "threadId": thread, "turnId": "t-1",
    }})
    .to_string()
}

#[test]
fn plan_of_the_turn_is_told_whole_with_how_much_of_it_is_done() {
    let mut conversation = resuming();
    conversation
        .receive(&thread_answer("untrusted", "user"))
        .expect("JSON");
    let plan = json!([
        { "status": "completed", "step": "Bağımlılıklar hazır" },
        { "status": "inProgress", "step": "Birim testleri" },
        { "status": "pending", "step": "Farkı gönder" },
    ]);

    let step = conversation
        .receive(&plan_line(THREAD, &plan))
        .expect("JSON");

    let [Inbound::Event(event)] = step.inbound.as_slice() else {
        panic!("unexpected: {:?}", step.inbound);
    };
    let listed = |text: &str, state| ProgressStep {
        text: text.to_owned(),
        state,
    };
    assert_eq!(
        *event,
        EventKind::ProgressUpdated {
            steps: vec![
                listed("Bağımlılıklar hazır", StepState::Done),
                listed("Birim testleri", StepState::Running),
                listed("Farkı gönder", StepState::Pending),
            ],
            done: 1,
            total: 3,
        }
    );
}

#[test]
fn plan_that_is_empty_or_of_another_thread_shows_nothing() {
    let mut conversation = resuming();
    conversation
        .receive(&thread_answer("untrusted", "user"))
        .expect("JSON");
    let plan = json!([{ "status": "pending", "step": "a" }]);

    for line in [
        plan_line(THREAD, &json!([])),
        plan_line("another-thread", &plan),
    ] {
        let step = conversation.receive(&line).expect("JSON");
        assert!(step.inbound.is_empty(), "{line}: {:?}", step.inbound);
    }
}

/// A state this version does not know is not guessed at.
#[test]
fn plan_with_an_unknown_state_goes_to_the_diagnostics() {
    let mut conversation = resuming();
    conversation
        .receive(&thread_answer("untrusted", "user"))
        .expect("JSON");
    let plan = json!([{ "status": "skipped", "step": "a" }]);

    let step = conversation
        .receive(&plan_line(THREAD, &plan))
        .expect("JSON");

    assert!(
        matches!(step.inbound.as_slice(), [Inbound::Diagnostic(text)] if text.contains("turn/plan/updated")),
        "{:?}",
        step.inbound
    );
}

#[test]
fn thread_that_would_not_ask_phoenix_is_never_given_a_prompt() {
    for (policy, reviewer) in [
        ("never", "user"),
        ("on-request", "user"),
        ("untrusted", "auto_review"),
    ] {
        let fresh = Conversation::new(cwd(), ThreadSettings::default());
        for mut conversation in [fresh, resuming()] {
            conversation.user_message(PROMPT);

            let step = conversation
                .receive(&thread_answer(policy, reviewer))
                .expect("JSON");

            assert!(
                matches!(step.halt, Some(StreamError::StartFailed { .. })),
                "{policy} {reviewer}"
            );
            assert!(step.inbound.is_empty() && step.outgoing.is_empty());
        }
    }
}

#[test]
fn thread_is_summed_up_on_request_once_it_is_there() {
    let mut conversation = resuming();
    initialized(&mut conversation);
    assert!(conversation.compact().is_empty(), "there is no thread yet");

    let step = conversation
        .receive(&thread_answer("untrusted", "user"))
        .expect("a line");

    let asked = |message: &Value| {
        assert_eq!(message["method"], "thread/compact/start");
        assert_eq!(message["params"], json!({ "threadId": THREAD }));
        message["id"].as_u64().expect("an id")
    };
    let first = asked(&step.outgoing[0]);
    let second = asked(&conversation.compact()[0]);
    assert_ne!(first, second);
}

#[test]
fn summing_up_is_told_once_and_is_no_tool_call() {
    let mut conversation = resuming();
    let mut told = |method: &str, params: Value| {
        let line = json!({ "method": method, "params": params }).to_string();
        conversation.receive(&line).expect("a line").inbound
    };
    let item = json!({ "item": { "type": "contextCompaction", "id": "o" }, "threadId": THREAD });

    assert!(told("item/started", item.clone()).is_empty());
    let done = told("item/completed", item);
    assert!(told("thread/compacted", json!({ "threadId": THREAD })).is_empty());

    let compacted = EventKind::ContextCompacted {
        before_tokens: None,
        after_tokens: None,
    };
    assert!(matches!(&done[..], [Inbound::Event(kind)] if *kind == compacted));
}

#[test]
fn thread_is_told_where_to_be_summed_up_only_when_the_user_picked_it() {
    for picked in [None, Some(200_000)] {
        let mut conversation = resuming().with_compact_at(picked);

        let step = initialized(&mut conversation);

        let thread = step.outgoing.last().expect("a thread is asked for");
        let mut told = closed();
        if let Some(tokens) = picked {
            told["model_auto_compact_token_limit"] = json!(tokens);
        }
        assert_eq!(thread["params"]["config"], told);
    }
}

/// The schema the CLI writes of itself names these fields.
#[test]
fn pictures_wait_with_their_message_until_the_thread_is_there() {
    let mut conversation = resuming();
    conversation.message_with_pictures("bu ne?", &["AAA=".to_owned()]);
    initialized(&mut conversation);

    let resumed = conversation
        .receive(&thread_answer("untrusted", "user"))
        .expect("JSON");

    let turn = resumed
        .outgoing
        .iter()
        .find(|message| message["method"] == "turn/start")
        .expect("the turn starts");
    assert_eq!(turn["params"]["input"][0]["text"], "bu ne?");
    assert_eq!(
        turn["params"]["input"][1],
        json!({ "type": "image", "url": "data:image/png;base64,AAA=" })
    );
}
