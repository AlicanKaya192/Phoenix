//! The conversation read from what the real CLI said (`agy` 1.6.3), started
//! behind the gate for a project that tries to allow everything.

use phoenix_adapter_gemini::{
    ApprovalRequest, Conversation, GivenServer, Helper, Inbound, ServerReach, Step, StreamError,
};
use phoenix_protocol::{AgentKind, AgentState, ContextUsage, EventKind, ModelSpend};
use phoenix_testkit::{cassette_path, fresh_dir};
use serde_json::{Value, json};
use std::fs;
use std::path::{Path, PathBuf};

const PROJECT: &str = r"C:\Projeler\deneme";
const HOME: &str = r"C:\Phoenix\home";
const OPENED_IN: &str = r"C:\Phoenix\empty-1";
const MODEL: &str = "gemini-helium-low";
const SHELL: &str = if cfg!(windows) { "PowerShell" } else { "Bash" };

fn recorded(name: &str) -> Vec<String> {
    let path = cassette_path(&format!("agy-1.6.3/{name}.jsonl"));
    let text = fs::read_to_string(path).expect("the cassette is there");
    text.lines().map(str::to_owned).collect()
}

fn about(project: &Path) -> Conversation {
    Conversation::new(
        project.to_owned(),
        PathBuf::from(OPENED_IN),
        PathBuf::from(HOME),
    )
}

fn conversation() -> Conversation {
    about(Path::new(PROJECT))
}

fn recorded_conversation() -> Conversation {
    conversation().with_model(Some(MODEL.to_owned()))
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
    let (inbound, outgoing) = play(&mut recorded_conversation(), &recorded("izin-kabul"));

    let asked = approvals(&inbound);
    let tools: Vec<&str> = asked.iter().map(|request| request.tool.as_str()).collect();
    assert_eq!(tools, ["Read", "Write", "Edit", SHELL, "WebSearch"]);
    let told_as = |at: usize, field: &str| asked[at].input[field].as_str().expect(field);
    assert!(told_as(0, "file_path").ends_with("C:/Projeler/deneme/not.txt"));
    assert_eq!(told_as(1, "content"), "bir");
    assert_eq!(told_as(2, "old_string"), "merhaba");
    assert_eq!(told_as(2, "new_string"), "selam");
    assert_eq!(told_as(4, "query"), "phoenix bird");
    // The CLI's own steps and its list of commands need no card.
    let answered = outgoing
        .iter()
        .filter(|message| message["result"]["outcome"]["optionId"] == "allow");
    assert_eq!(answered.count(), 2);
    let progress: Vec<&EventKind> = events(&inbound)
        .into_iter()
        .filter(|event| matches!(event, EventKind::ProgressUpdated { .. }))
        .collect();
    let [
        EventKind::ProgressUpdated {
            steps,
            done: 0,
            total: 1,
        },
    ] = progress.as_slice()
    else {
        panic!("{progress:?}");
    };
    assert_eq!(steps[0].text, "Izin denemesi adimlarini tamamla");
}

/// Its way into the project is Phoenix's own and not worth a word.
#[cfg(windows)]
#[test]
fn recorded_command_is_told_as_it_runs_in_the_project() {
    let (inbound, _) = play(&mut recorded_conversation(), &recorded("izin-kabul"));

    assert_eq!(
        approvals(&inbound)[3].input,
        json!({ "command": "echo kabuk > kabuk.txt", "description": "Write kabuk.txt via shell" })
    );
}

#[test]
fn every_started_call_is_also_finished_and_a_refused_one_has_failed() {
    // The last call of the first is one the gate itself refused.
    for (cassette, expected) in [
        ("izin-kabul", &[false, false, false, false, false, true][..]),
        ("izin-ret", &[true][..]),
    ] {
        let (inbound, _) = play(&mut recorded_conversation(), &recorded(cassette));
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
        let failed: Vec<bool> = finished.iter().map(|(_, is_error)| *is_error).collect();
        assert_eq!(failed, expected, "{cassette}");
    }
}

/// It announces a call as one that runs before it asks.
#[test]
fn call_that_is_only_announced_is_no_reason_to_stop() {
    let mut conversation = conversation();
    opened(&mut conversation);

    for status in ["in_progress", "pending"] {
        let told = json!({ "sessionUpdate": "tool_call", "toolCallId": "call_1", "name": "write_file", "status": status });
        let step = tell(&mut conversation, told);
        assert!(step.halt.is_none() && step.inbound.is_empty(), "{step:?}");
    }
}

#[test]
fn chosen_model_is_asked_for_before_the_first_message() {
    let recorded = recorded("izin-kabul");
    let mut conversation = recorded_conversation();
    assert!(conversation.user_message("başla").is_none());
    conversation.receive(&recorded[0]).expect("JSON");

    let step = conversation.receive(&recorded[1]).expect("JSON");
    assert_eq!(step.outgoing.len(), 1);
    assert_eq!(step.outgoing[0]["method"], "session/set_model");
    assert_eq!(step.outgoing[0]["params"]["modelId"], MODEL);
    assert!(step.inbound.is_empty(), "it has not started yet");

    let refused = json!({ "jsonrpc": "2.0", "id": 3, "error": { "code": -32602, "message": "unknown model" } });
    let step = conversation.receive(&refused.to_string()).expect("JSON");
    assert!(matches!(step.halt, Some(StreamError::StartFailed { .. })));
    assert!(step.outgoing.is_empty(), "no other model gets the message");
}

#[test]
fn model_that_answers_anyway_is_not_asked_for() {
    let mut conversation = conversation().with_model(Some("gemini-helium-high".to_owned()));
    assert!(conversation.user_message("başla").is_none());
    let mut sent = Vec::new();
    for line in &recorded("izin-kabul")[..2] {
        sent.extend(conversation.receive(line).expect("JSON").outgoing);
    }

    assert_eq!(sent.last().expect("a message")["method"], "session/prompt");
}

/// What the CLI is asked for when a session is to begin with `model` at
/// `effort`.
fn asked_for(model: Option<&str>, effort: Option<&str>) -> Option<String> {
    let mut conversation = conversation()
        .with_model(model.map(str::to_owned))
        .with_effort(effort.map(str::to_owned));
    let mut sent = Vec::new();
    for line in &recorded("izin-kabul")[..2] {
        sent.extend(conversation.receive(line).expect("JSON").outgoing);
    }
    let asked = sent
        .iter()
        .find(|message| message["method"] == "session/set_model")?;
    asked["params"]["modelId"].as_str().map(str::to_owned)
}

/// The CLI names a model and how hard it thinks in one word.
#[test]
fn model_is_asked_for_at_the_level_the_user_chose() {
    let hydrogen = Some("gemini-4-hydrogen");
    assert_eq!(
        asked_for(hydrogen, Some("low")).as_deref(),
        Some("gemini-4-hydrogen-low")
    );
    // The level the CLI is set to, for a model chosen without one.
    assert_eq!(
        asked_for(hydrogen, None).as_deref(),
        Some("gemini-4-hydrogen-high")
    );
    // The model it is set to, for a level chosen without one.
    assert_eq!(
        asked_for(None, Some("xhigh")).as_deref(),
        Some("gemini-helium-xhigh")
    );
    assert_eq!(asked_for(Some("gemini-helium"), Some("high")), None);
    assert_eq!(asked_for(None, None), None);
    // As sessions kept it before the levels were told apart.
    assert_eq!(asked_for(Some(MODEL), None).as_deref(), Some(MODEL));
}

/// The CLI refuses it, and the message goes to no other model.
#[test]
fn level_the_model_does_not_have_is_not_replaced() {
    assert_eq!(
        asked_for(Some("gemini-helium"), Some("max")).as_deref(),
        Some("gemini-helium-max")
    );
}

#[test]
fn session_is_given_phoenixs_own_tools_and_no_other_server() {
    let helper = Helper {
        program: PathBuf::from("phoenix-broker"),
        arguments: vec!["mcp".to_owned()],
        environment: vec![("ANAHTAR".to_owned(), "deger".to_owned())],
    };
    for resume in [None, Some("eski-1".to_owned())] {
        let mut conversation = conversation()
            .with_resume(resume)
            .with_helper(Some(&helper));

        let step = conversation
            .receive(&recorded("izin-kabul")[0])
            .expect("JSON");

        assert_eq!(
            step.outgoing[0]["params"]["mcpServers"],
            json!([{
                "name": "phoenix",
                "command": "phoenix-broker",
                "args": ["mcp"],
                "env": [{ "name": "ANAHTAR", "value": "deger" }],
            }])
        );
    }
    let mut without = conversation();
    let step = without.receive(&recorded("izin-kabul")[0]).expect("JSON");
    assert_eq!(step.outgoing[0]["params"]["mcpServers"], json!([]));
}

#[test]
fn server_of_the_user_takes_no_place_of_phoenixs_own() {
    let given = |name: &str| GivenServer {
        name: name.to_owned(),
        reach: ServerReach::Address {
            url: "https://ornek.test/mcp".to_owned(),
        },
    };
    let mut conversation = conversation().with_servers(&[given("Phoenix"), given("ag")]);

    let step = conversation
        .receive(&recorded("izin-kabul")[0])
        .expect("JSON");

    assert_eq!(
        step.outgoing[0]["params"]["mcpServers"],
        json!([{ "type": "http", "name": "ag", "url": "https://ornek.test/mcp", "headers": [] }])
    );
}

/// The project may bring hooks and servers, which the CLI would start.
#[test]
fn session_opens_in_the_empty_folder_and_the_model_is_told_where_the_project_is() {
    let project = fresh_dir(
        &std::env::temp_dir().to_string_lossy(),
        "phoenix-gemini-proje",
    );
    fs::write(project.join("AGENTS.md"), "Türkçe yaz.").expect("a file");
    fs::create_dir_all(project.join(".agents/skills")).expect("a folder");
    let mut conversation = about(&project);
    let first = conversation
        .receive(&recorded("izin-kabul")[0])
        .expect("JSON");
    assert_eq!(first.outgoing[0]["params"]["cwd"], OPENED_IN);
    let step = conversation
        .receive(&recorded("izin-kabul")[1])
        .expect("JSON");
    let EventKind::SessionStarted { cwd, .. } = events(&step.inbound)[0] else {
        panic!("{:?}", step.inbound);
    };
    assert_eq!(*cwd, project.to_string_lossy());

    let text = |message: Value| {
        message["params"]["prompt"][0]["text"]
            .as_str()
            .expect("text")
            .to_owned()
    };
    let sent = conversation.user_message("bir").expect("it is sent");
    let over =
        json!({ "jsonrpc": "2.0", "id": sent["id"], "result": { "stopReason": "end_turn" } });
    let sent = text(sent);
    assert!(sent.contains(project.to_string_lossy().as_ref()), "{sent}");
    assert!(
        sent.contains("AGENTS.md") && !sent.contains("GEMINI.md"),
        "{sent}"
    );
    let skills = project.join(".agents").join("skills");
    assert!(
        sent.contains(skills.to_string_lossy().as_ref()) && !sent.contains("_agents"),
        "{sent}"
    );

    conversation.receive(&over.to_string()).expect("JSON");
    let next = text(conversation.user_message("iki").expect("it is sent"));
    assert!(
        !next.contains(project.to_string_lossy().as_ref()),
        "told once: {next}"
    );
}

#[test]
fn turn_is_told_from_its_start_to_what_it_used() {
    let (inbound, outgoing) = play(&mut recorded_conversation(), &recorded("izin-kabul"));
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
    assert_eq!(cli_version.as_deref(), Some("1.6.3"));
    assert_eq!(model.as_deref(), Some(MODEL));
    let methods: Vec<&str> = outgoing
        .iter()
        .filter_map(|message| message["method"].as_str())
        .collect();
    assert_eq!(
        methods,
        ["session/new", "session/set_model", "session/prompt"]
    );
    assert_eq!(outgoing[2]["params"]["sessionId"], **session_id);

    let [.., EventKind::AssistantText { text }, spent, over] = events.as_slice() else {
        panic!("{events:?}");
    };
    assert!(
        text.starts_with("Izin denemesinin ilk yedi adimi"),
        "{text}"
    );
    let EventKind::TokensSpent { models, .. } = spent else {
        panic!("{spent:?}");
    };
    assert_eq!(
        *models,
        [ModelSpend {
            model: MODEL.to_owned(),
            input_tokens: 31_363,
            cache_read_tokens: 92_069,
            cache_write_tokens: 0,
            output_tokens: 1_029,
            cost_micro_usd: None,
        }]
    );
    assert_eq!(
        **over,
        EventKind::TurnFinished {
            is_error: false,
            context: Some(ContextUsage {
                used_tokens: 15_276,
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
        json!({ "sessionUpdate": "tool_call_update", "toolCallId": "call_1", "name": "write_file", "status": "completed" }),
        json!({ "sessionUpdate": "tool_call", "toolCallId": "call_1", "name": "search_web", "status": "completed" }),
        // One nobody can name is no better.
        json!({ "sessionUpdate": "tool_call_update", "status": "completed" }),
        json!({ "sessionUpdate": "current_mode_update", "currentModeId": "auto" }),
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
        { "optionId": "always", "kind": "allow_always" },
        { "optionId": "allow", "kind": "allow_once" },
        { "optionId": "deny", "kind": "reject_once" },
    ])
}

#[test]
fn approval_is_for_one_call_and_a_refusal_cancels_it() {
    let mut conversation = conversation();
    opened(&mut conversation);
    let call = json!({ "toolCallId": "call_1", "name": "run_command", "rawInput": { "CommandLine": "ls" } });

    let step = conversation
        .receive(&permission(call, usual_options()))
        .expect("JSON");

    assert!(step.outgoing.is_empty(), "nothing is answered yet");
    let request = approvals(&step.inbound)[0];
    assert_eq!(
        request.reply(true),
        json!({ "jsonrpc": "2.0", "id": 7, "result": { "outcome": { "outcome": "selected", "optionId": "allow" } } })
    );
    assert_eq!(
        request.reply(false)["result"],
        json!({ "outcome": { "outcome": "cancelled" } })
    );
}

#[test]
fn request_that_cannot_be_shown_or_allowed_once_is_refused_and_stops_the_session() {
    let call = json!({ "toolCallId": "call_1", "name": "run_command", "rawInput": { "CommandLine": "ls" } });
    let only_always = json!([{ "optionId": "always", "kind": "allow_always" }]);
    for (call, options) in [
        (
            json!({ "name": "run_command", "rawInput": { "CommandLine": "ls" } }),
            usual_options(),
        ),
        (json!({ "toolCallId": "call_1" }), usual_options()),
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
    let call =
        json!({ "toolCallId": "call_1", "name": "update_steps", "rawInput": { "steps": [] } });

    let step = conversation
        .receive(&permission(call, usual_options()))
        .expect("JSON");

    assert_eq!(step.outgoing[0]["result"]["outcome"]["optionId"], "allow");
    assert!(step.inbound.is_empty());
    let over = json!({ "sessionUpdate": "tool_call_update", "toolCallId": "call_1", "name": "update_steps", "status": "completed" });
    let step = tell(&mut conversation, over);
    assert!(step.inbound.is_empty() && step.halt.is_none());
}

/// `/schedule …` would be carried out by the CLI itself.
#[test]
fn no_message_reaches_the_cli_as_a_command_of_its_own() {
    for text in ["/schedule x", "  $x", "merhaba"] {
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
    let call = json!({ "toolCallId": "call_1", "name": "read_file", "rawInput": { "Path": "a" } });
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

    let told = json!({ "sessionUpdate": "tool_call", "toolCallId": "call_1", "name": "write_file", "status": "completed" });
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
        json!({ "sessionId": "s", "modes": { "currentModeId": "accept-edits" } }),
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
    let refused = json!({ "jsonrpc": "2.0", "id": 2, "error": { "code": -32000, "message": "Authentication required" } });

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
            text: "Gemini: Rate limit exceeded. Try again later.".to_owned()
        }
    );
    let until_nobody_knows = EventKind::QuotaReached { resets_at_ms: None };
    assert_eq!(*events[1], until_nobody_knows);
    assert!(matches!(
        events[2],
        EventKind::TurnFinished { is_error: true, .. }
    ));

    let sent = conversation.user_message("y").expect("it is sent");
    let broken =
        json!({ "jsonrpc": "2.0", "id": sent["id"], "error": { "code": 500, "message": "x" } });
    let step = conversation.receive(&broken.to_string()).expect("JSON");
    assert!(!self::events(&step.inbound).contains(&&until_nobody_knows));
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
    assert_eq!(default, ["gemini-helium"]);
}

#[test]
fn model_is_listed_once_with_the_levels_it_can_think_at() {
    let mut conversation = conversation();
    opened(&mut conversation);

    let models = conversation.models().expect("the session is open");

    let named: Vec<(&str, &str)> = models
        .iter()
        .map(|model| (model.id.as_str(), model.name.as_str()))
        .collect();
    assert_eq!(
        named,
        [
            ("gemini-helium", "Gemini Helium"),
            ("gemini-4-hydrogen", "Gemini Hydrogen")
        ]
    );
    for model in models {
        let efforts = model.efforts.as_ref().expect("it has levels");
        assert_eq!(*efforts, ["low", "medium", "high", "xhigh"]);
    }
}

/// A CLI that tells no levels, and a model that has only some of them.
#[test]
fn what_the_cli_does_not_tell_apart_is_listed_as_it_is() {
    let models_when = |change: fn(&mut Value)| {
        let recorded = recorded("izin-kabul");
        let mut answer: Value = serde_json::from_str(&recorded[1]).expect("JSON");
        change(&mut answer["result"]);
        let mut conversation = conversation();
        conversation.receive(&recorded[0]).expect("JSON");
        conversation.receive(&answer.to_string()).expect("JSON");
        conversation.models().expect("the session is open").to_vec()
    };

    let plain = models_when(|session| session["configOptions"] = json!([]));
    assert_eq!(plain.len(), 8);
    assert!(plain.iter().all(|model| model.efforts.is_none()));
    assert!(
        plain
            .iter()
            .any(|model| model.id == "gemini-helium-high" && model.is_default)
    );

    let some = models_when(|session| {
        session["models"]["availableModels"] = json!([
            { "modelId": "gemini-helium-low", "name": "Low" },
            { "modelId": "gemini-helium-high", "name": "High" },
            { "modelId": "gemini-4-hydrogen-high", "name": "Hydrogen" },
            { "modelId": "misafir", "name": "Misafir" },
        ]);
    });
    let ids: Vec<&str> = some.iter().map(|model| model.id.as_str()).collect();
    assert_eq!(ids, ["gemini-helium", "gemini-4-hydrogen-high", "misafir"]);
    let efforts = some[0].efforts.as_ref().expect("it has levels");
    assert_eq!(*efforts, ["low", "high"]);
}

/// Fields of the protocol the CLI speaks; it says itself that it takes them.
#[test]
fn pictures_go_with_the_message_they_were_added_to() {
    let mut conversation = conversation();
    for line in &recorded("izin-kabul")[..2] {
        conversation.receive(line).expect("JSON");
    }
    let sent = conversation
        .message_with_pictures("bu ne?", &["AAA=".to_owned()])
        .expect("it is sent");

    let prompt = sent["params"]["prompt"].as_array().expect("parts");
    assert_eq!(prompt.len(), 2);
    assert!(
        prompt[0]["text"]
            .as_str()
            .expect("text")
            .ends_with("bu ne?")
    );
    assert_eq!(
        prompt[1],
        json!({ "type": "image", "mimeType": "image/png", "data": "AAA=" })
    );
}
