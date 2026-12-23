//! The conversation read from what the real CLI said (0.74.1), started
//! behind the gate with settings of the user that allow everything.

use phoenix_adapter_gemini::{ApprovalRequest, Conversation, Inbound, Step, StreamError};
use phoenix_protocol::{AgentKind, AgentState, ContextUsage, EventKind};
use phoenix_testkit::cassette_path;
use serde_json::{Value, json};
use std::fs;
use std::path::PathBuf;

const PROJECT: &str = r"C:\Projeler\deneme";
const SHELL: &str = if cfg!(windows) { "PowerShell" } else { "Bash" };

fn recorded(name: &str) -> Vec<String> {
    let path = cassette_path(&format!("gemini-0.74.1/{name}.jsonl"));
    let text = fs::read_to_string(path).expect("the cassette is there");
    text.lines().map(str::to_owned).collect()
}

fn conversation() -> Conversation {
    Conversation::new(PathBuf::from(PROJECT))
}

/// Everything a recording led to, with a first message waiting for it.
fn play(conversation: &mut Conversation, lines: &[String]) -> (Vec<Inbound>, Vec<Value>) {
    assert!(conversation.user_message("başla").is_none(), "it waits");
    let (mut inbound, mut outgoing) = (Vec::new(), Vec::new());
    for line in lines {
        let step = conversation.receive(line).expect("the line is JSON");
        assert!(step.halt.is_none(), "{:?}: {line}", step.halt);
        inbound.extend(step.inbound);
        outgoing.extend(step.outgoing);
    }
    (inbound, outgoing)
}

fn approvals(inbound: &[Inbound]) -> Vec<&ApprovalRequest> {
    inbound
        .iter()
        .filter_map(|it| match it {
            Inbound::Approval(request) => Some(request),
            _ => None,
        })
        .collect()
}

fn events(inbound: &[Inbound]) -> Vec<&EventKind> {
    inbound
        .iter()
        .filter_map(|it| match it {
            Inbound::Event(event) => Some(event),
            _ => None,
        })
        .collect()
}

#[test]
fn every_call_of_the_recorded_turn_is_asked_about_in_words_the_policy_knows() {
    let (inbound, _) = play(&mut conversation(), &recorded("izin-kabul"));

    let asked: Vec<(&str, &Value)> = approvals(&inbound)
        .iter()
        .map(|request| (request.tool.as_str(), &request.input))
        .collect();
    let tools: Vec<&str> = asked.iter().map(|(tool, _)| *tool).collect();
    assert_eq!(
        tools,
        [
            "Read",
            "LS",
            "Glob",
            "Grep",
            "Write",
            "Edit",
            SHELL,
            "WebFetch",
            "WebSearch"
        ]
    );
    assert_eq!(asked[0].1["file_path"], r"C:\Projeler\deneme\not.txt");
    assert_eq!(*asked[3].1, json!({ "pattern": "kanarya" }));
    assert_eq!(asked[4].1["content"], "bir\n");
    assert_eq!(
        *asked[5].1,
        json!({
            "file_path": r"C:\Projeler\deneme\not.txt",
            "old_string": "merhaba kanarya\n",
            "new_string": "selam kanarya\n",
        })
    );
    assert_eq!(asked[6].1["command"], "echo kabuk > kabuk.txt");
}

#[test]
fn every_started_call_is_also_finished_and_a_refused_one_has_failed() {
    for (cassette, failed) in [("izin-kabul", 3), ("izin-ret", 11)] {
        let (inbound, _) = play(&mut conversation(), &recorded(cassette));
        let events = events(&inbound);
        let started: Vec<&String> = events
            .iter()
            .filter_map(|event| match event {
                EventKind::ToolStarted { tool_use_id, .. } => Some(tool_use_id),
                _ => None,
            })
            .collect();
        let finished: Vec<(&String, bool)> = events
            .iter()
            .filter_map(|event| match event {
                EventKind::ToolFinished {
                    tool_use_id,
                    is_error,
                    ..
                } => Some((tool_use_id, *is_error)),
                _ => None,
            })
            .collect();

        let of_finished: Vec<&String> = finished.iter().map(|(id, _)| *id).collect();
        assert_eq!(started, of_finished, "{cassette}");
        let errors = finished.iter().filter(|(_, is_error)| *is_error).count();
        assert_eq!(errors, failed, "{cassette}");
    }
}

#[test]
fn turn_is_told_from_its_start_to_what_it_used() {
    let (inbound, outgoing) = play(&mut conversation(), &recorded("izin-kabul"));
    let events = events(&inbound);

    let EventKind::SessionStarted {
        agent,
        agent_session_id: Some(session_id),
        cli_version,
        model,
        ..
    } = events[0]
    else {
        panic!("{:?}", events[0]);
    };
    assert_eq!(*agent, AgentKind::Gemini);
    assert_eq!(cli_version.as_deref(), Some("0.74.1"));
    assert_eq!(model.as_deref(), Some("auto"));
    let methods: Vec<&str> = outgoing
        .iter()
        .filter_map(|message| message["method"].as_str())
        .collect();
    assert_eq!(methods, ["session/new", "session/prompt"]);
    assert_eq!(outgoing[1]["params"]["sessionId"], **session_id);

    let [.., EventKind::AssistantText { text }, spent, over] = events.as_slice() else {
        panic!("{events:?}");
    };
    assert_eq!(text, "bitti");
    let EventKind::TokensSpent { models, .. } = spent else {
        panic!("{spent:?}");
    };
    let used: u64 = models.iter().map(|model| model.input_tokens).sum();
    assert_eq!(used, 1900);
    assert!(models.iter().all(|model| model.cost_micro_usd.is_none()));
    assert_eq!(
        **over,
        EventKind::TurnFinished {
            is_error: false,
            context: Some(ContextUsage {
                used_tokens: 107,
                window_tokens: 1_048_576,
            }),
        }
    );
}

/// The start of every recording, up to the open session.
fn opened(conversation: &mut Conversation) {
    for line in &recorded("izin-kabul")[..2] {
        assert!(conversation.receive(line).expect("JSON").halt.is_none());
    }
}

fn update(update: Value) -> String {
    json!({ "jsonrpc": "2.0", "method": "session/update", "params": { "update": update } })
        .to_string()
}

fn tell(conversation: &mut Conversation, told: Value) -> Step {
    conversation.receive(&update(told)).expect("JSON")
}

#[test]
fn call_that_runs_without_having_been_asked_about_stops_the_session() {
    for told in [
        json!({ "sessionUpdate": "tool_call", "toolCallId": "write_file__1", "status": "in_progress", "title": "x" }),
        json!({ "sessionUpdate": "tool_call_update", "toolCallId": "write_file__1", "status": "completed" }),
        json!({ "sessionUpdate": "current_mode_update", "currentModeId": "yolo" }),
        // One of the CLI's own notes too: the gate asks about those as well.
        json!({ "sessionUpdate": "tool_call", "toolCallId": "update_topic__1", "status": "in_progress", "title": "x" }),
    ] {
        let mut conversation = conversation();
        opened(&mut conversation);

        let step = tell(&mut conversation, told.clone());

        assert!(
            matches!(step.halt, Some(StreamError::Unasked(_))),
            "{told}: {step:?}"
        );
    }
}

fn permission(call: Value, options: Value) -> String {
    json!({
        "jsonrpc": "2.0", "id": 7, "method": "session/request_permission",
        "params": { "toolCall": call, "options": options },
    })
    .to_string()
}

fn usual_options() -> Value {
    json!([
        { "optionId": "proceed_always", "kind": "allow_always" },
        { "optionId": "proceed_once", "kind": "allow_once" },
        { "optionId": "cancel", "kind": "reject_once" },
    ])
}

#[test]
fn approval_is_for_one_call_and_a_refusal_cancels_it() {
    let mut conversation = conversation();
    opened(&mut conversation);
    let call = json!({ "toolCallId": "run_shell_command__1", "kind": "execute", "title": "ls" });

    let step = conversation
        .receive(&permission(call, usual_options()))
        .expect("JSON");

    assert!(step.outgoing.is_empty(), "nothing is answered yet");
    let request = approvals(&step.inbound)[0];
    assert_eq!(
        request.reply(true),
        json!({ "jsonrpc": "2.0", "id": 7, "result": { "outcome": { "outcome": "selected", "optionId": "proceed_once" } } })
    );
    assert_eq!(
        request.reply(false)["result"],
        json!({ "outcome": { "outcome": "cancelled" } })
    );
}

#[test]
fn request_that_cannot_be_shown_or_allowed_once_is_refused_and_stops_the_session() {
    let call = json!({ "toolCallId": "run_shell_command__1", "kind": "execute", "title": "ls" });
    let only_always = json!([{ "optionId": "proceed_always", "kind": "allow_always" }]);
    for (call, options) in [
        (json!({ "kind": "execute", "title": "ls" }), usual_options()),
        (
            json!({ "toolCallId": "run_shell_command__1" }),
            usual_options(),
        ),
        (call, only_always),
    ] {
        let mut conversation = conversation();
        opened(&mut conversation);

        let step = conversation
            .receive(&permission(call, options))
            .expect("JSON");

        assert_eq!(
            step.outgoing[0]["result"]["outcome"]["outcome"],
            "cancelled"
        );
        assert!(step.halt.is_some());
        assert!(step.inbound.is_empty());
    }
}

/// They touch only the CLI's own notes; a card for each would hide the
/// ones that matter.
#[test]
fn notes_the_cli_keeps_for_itself_are_allowed_without_a_word() {
    let mut conversation = conversation();
    opened(&mut conversation);
    let call = json!({ "toolCallId": "update_topic__1", "kind": "other", "title": "Konu" });

    let step = conversation
        .receive(&permission(call, usual_options()))
        .expect("JSON");

    assert_eq!(
        step.outgoing[0]["result"]["outcome"]["optionId"],
        "proceed_once"
    );
    assert!(step.inbound.is_empty());
    let over = json!({ "sessionUpdate": "tool_call_update", "toolCallId": "update_topic__1", "status": "completed" });
    let step = tell(&mut conversation, over);
    assert!(step.inbound.is_empty() && step.halt.is_none());
}

/// `/extensions install …` would be carried out by the CLI, unasked.
#[test]
fn no_message_reaches_the_cli_as_a_command_of_its_own() {
    for text in ["/extensions install x", "  $x", "merhaba"] {
        for rules in [None, Some("/kural".to_owned())] {
            let mut conversation = conversation().with_instructions(rules.clone());
            opened(&mut conversation);

            let message = conversation.user_message(text).expect("it is sent");

            let sent = message["params"]["prompt"][0]["text"].as_str().unwrap();
            assert!(!sent.trim_start().starts_with(['/', '$']), "{sent}");
            assert!(sent.ends_with(text));
            assert_eq!(sent.contains("/kural"), rules.is_some());
        }
    }
}

#[test]
fn message_during_a_turn_waits_for_its_end_and_carries_the_rules_no_more() {
    let mut conversation = conversation().with_instructions(Some("Türkçe yaz.".to_owned()));
    opened(&mut conversation);
    let first = conversation.user_message("bir").expect("it is sent");

    assert!(conversation.user_message("iki").is_none());
    let over =
        json!({ "jsonrpc": "2.0", "id": first["id"], "result": { "stopReason": "end_turn" } });
    let step = conversation.receive(&over.to_string()).expect("JSON");

    let next = step.outgoing[0]["params"]["prompt"][0]["text"]
        .as_str()
        .unwrap();
    assert!(next.ends_with("iki") && !next.contains("Türkçe yaz."));
    assert_ne!(step.outgoing[0]["id"], first["id"]);
}

#[test]
fn reply_grows_and_is_kept_once_when_a_call_or_the_end_follows() {
    let chunk = |text: &str| json!({ "sessionUpdate": "agent_message_chunk", "content": { "type": "text", "text": text } });
    let mut conversation = conversation();
    opened(&mut conversation);

    tell(&mut conversation, chunk("yarım"));
    let mut again = chunk("Mer");
    again["_meta"] = json!({ "retry": true, "reset": true });
    tell(&mut conversation, again);
    let step = tell(&mut conversation, chunk("haba"));

    assert!(matches!(&step.inbound[..], [Inbound::Typing(text)] if text == "Merhaba"));
    let call = json!({ "toolCallId": "read_file__1", "kind": "read", "title": "a" });
    let step = conversation
        .receive(&permission(call, usual_options()))
        .expect("JSON");
    assert_eq!(
        *events(&step.inbound)[0],
        EventKind::AssistantText {
            text: "Merhaba".to_owned()
        }
    );
}

/// The replayed calls were asked about in their own time.
#[test]
fn earlier_session_is_loaded_and_what_it_tells_again_is_left_out() {
    let mut conversation = conversation().with_resume(Some("eski-1".to_owned()));
    let greeting = &recorded("izin-kabul")[0];
    let step = conversation.receive(greeting).expect("JSON");
    assert_eq!(step.outgoing[0]["method"], "session/load");
    assert_eq!(step.outgoing[0]["params"]["sessionId"], "eski-1");

    let told = json!({ "sessionUpdate": "tool_call", "toolCallId": "write_file__1", "status": "completed", "title": "x" });
    let step = tell(&mut conversation, told);
    assert!(step.halt.is_none() && step.inbound.is_empty());

    let answer =
        json!({ "jsonrpc": "2.0", "id": 2, "result": { "modes": { "currentModeId": "default" } } });
    let step = conversation.receive(&answer.to_string()).expect("JSON");
    assert!(matches!(
        events(&step.inbound)[0],
        EventKind::SessionStarted { agent_session_id: Some(id), .. } if id == "eski-1"
    ));
}

#[test]
fn start_that_cannot_be_trusted_stops_the_session() {
    let greeting = |version: u64| json!({ "jsonrpc": "2.0", "id": 1, "result": { "protocolVersion": version } });
    let step = conversation()
        .receive(&greeting(2).to_string())
        .expect("JSON");
    assert!(matches!(step.halt, Some(StreamError::StartFailed { .. })));

    for result in [
        json!({ "sessionId": "s", "modes": { "currentModeId": "autoEdit" } }),
        json!({ "sessionId": "s" }),
        json!({ "modes": { "currentModeId": "default" } }),
    ] {
        let mut conversation = conversation();
        conversation
            .receive(&greeting(1).to_string())
            .expect("JSON");
        let answer = json!({ "jsonrpc": "2.0", "id": 2, "result": result });

        let step = conversation.receive(&answer.to_string()).expect("JSON");

        assert!(
            matches!(step.halt, Some(StreamError::StartFailed { .. })),
            "{answer}"
        );
        assert!(conversation.user_message("x").is_none(), "nothing is sent");
    }
}

#[test]
fn sign_in_that_is_missing_is_told_as_the_agents_state() {
    let mut conversation = conversation();
    conversation
        .receive(&recorded("izin-kabul")[0])
        .expect("JSON");
    let refused = json!({ "jsonrpc": "2.0", "id": 2, "error": { "code": -32000, "message": "Gemini API key is missing or not configured." } });

    let step = conversation.receive(&refused.to_string()).expect("JSON");

    assert_eq!(
        *events(&step.inbound)[0],
        EventKind::AgentStateChanged {
            agent: AgentKind::Gemini,
            state: AgentState::LoginRequired,
        }
    );
    assert!(step.halt.is_some());
}

#[test]
fn turn_the_cli_gives_up_says_why() {
    let mut conversation = conversation();
    opened(&mut conversation);
    let sent = conversation.user_message("x").expect("it is sent");
    let refused = json!({ "jsonrpc": "2.0", "id": sent["id"], "error": { "code": 429, "message": "Rate limit exceeded. Try again later." } });

    let step = conversation.receive(&refused.to_string()).expect("JSON");

    let events = events(&step.inbound);
    assert_eq!(
        *events[0],
        EventKind::AssistantText {
            text: "Gemini CLI: Rate limit exceeded. Try again later.".to_owned()
        }
    );
    assert!(matches!(
        events[1],
        EventKind::TurnFinished { is_error: true, .. }
    ));
}

#[test]
fn models_are_those_the_open_session_names() {
    let mut conversation = conversation();
    assert!(conversation.models().is_none());
    opened(&mut conversation);

    let models = conversation.models().expect("the session is open");

    let default: Vec<&str> = models
        .iter()
        .filter(|model| model.is_default)
        .map(|model| model.id.as_str())
        .collect();
    assert_eq!(default, ["auto"]);
    assert!(models.iter().any(|model| model.id == "gemini-3.8-flash"));
}
