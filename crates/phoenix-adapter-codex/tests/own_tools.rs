//! The tools Phoenix gives a thread of its own: how they are offered, how a
//! call of one comes and what goes back. Written after the schema of
//! `codex-cli` 0.179.0; no recording holds such a call.

use phoenix_adapter_codex::{ClientTool, Conversation, Inbound, Step, StreamError, ThreadSettings};
use phoenix_protocol::EventKind;
use serde_json::{Value, json};
use std::path::PathBuf;

const TOOL: &str = "propose_plan";

fn conversation() -> Conversation {
    let tool = ClientTool {
        name: TOOL,
        description: "Shows the plan.",
        input_schema: json!({ "type": "object" }),
    };
    Conversation::new(PathBuf::from("C:/kod"), ThreadSettings::default()).with_tools(vec![tool])
}

fn receive(conversation: &mut Conversation, message: &Value) -> Step {
    conversation
        .receive(&message.to_string())
        .expect("the line is JSON")
}

/// The request for a thread, once `initialize` is answered.
fn thread_request(conversation: &mut Conversation) -> Value {
    receive(conversation, &json!({ "id": 1, "result": {} }));
    let step = receive(
        conversation,
        &json!({ "id": 0, "result": { "config": {} } }),
    );
    step.outgoing.last().expect("a thread is asked for").clone()
}

fn call(tool: &str, namespace: Value) -> Value {
    json!({ "id": 7, "method": "item/tool/call", "params": {
        "arguments": { "steps": [] }, "callId": "cagri-1", "namespace": namespace,
        "threadId": "t", "tool": tool, "turnId": "u",
    }})
}

#[test]
fn new_thread_is_offered_the_tools_under_the_capability_they_need() {
    let mut conversation = conversation();

    let initialize = &conversation.opening()[0];
    assert_eq!(
        initialize["params"]["capabilities"],
        json!({ "experimentalApi": true })
    );
    let thread = thread_request(&mut conversation);
    assert_eq!(thread["method"], "thread/start");
    assert_eq!(
        thread["params"]["dynamicTools"],
        json!([{
            "type": "function", "name": TOOL, "description": "Shows the plan.",
            "inputSchema": { "type": "object" },
        }])
    );
}

#[test]
fn continued_thread_is_offered_nothing_but_its_calls_are_understood() {
    let mut conversation = conversation().with_resume(Some("eski".to_owned()));
    conversation.opening();

    let thread = thread_request(&mut conversation);

    assert_eq!(thread["method"], "thread/resume");
    assert!(thread["params"].get("dynamicTools").is_none());
    let step = receive(&mut conversation, &call(TOOL, Value::Null));
    assert!(matches!(step.inbound[..], [Inbound::ToolCall(_)]));
}

#[test]
fn server_that_takes_no_tools_gives_a_thread_without_them() {
    let mut conversation = conversation();
    conversation.opening();
    thread_request(&mut conversation);
    let refused = json!({ "id": 2, "error": { "code": -32600, "message": "no tools" } });

    let step = receive(&mut conversation, &refused);

    assert!(step.halt.is_none());
    assert_eq!(step.outgoing.len(), 1);
    assert_eq!(step.outgoing[0]["method"], "thread/start");
    assert!(step.outgoing[0]["params"].get("dynamicTools").is_none());
    // The second refusal is about something else.
    let step = receive(&mut conversation, &refused);
    assert!(matches!(step.halt, Some(StreamError::StartFailed { .. })));
    assert!(step.outgoing.is_empty());
}

#[test]
fn call_is_handed_out_and_its_answer_has_the_shape_the_server_reads() {
    let mut conversation = conversation();

    let step = receive(&mut conversation, &call(TOOL, Value::Null));

    assert!(step.outgoing.is_empty());
    let [Inbound::ToolCall(request)] = &step.inbound[..] else {
        panic!("{:#?}", step.inbound);
    };
    assert_eq!(request.tool, TOOL);
    assert_eq!(request.input, json!({ "steps": [] }));
    assert_eq!(
        request.reply(false, "hayır", None),
        json!({ "id": 7, "result": {
            "success": false, "contentItems": [{ "type": "inputText", "text": "hayır" }],
        }})
    );
}

#[test]
fn tool_phoenix_did_not_give_is_refused_and_the_session_goes_on() {
    let mut conversation = conversation();

    for message in [call("baska", Value::Null), call(TOOL, json!("yabanci"))] {
        let step = receive(&mut conversation, &message);

        assert!(step.halt.is_none());
        assert_eq!(step.outgoing[0]["id"], 7);
        assert!(step.outgoing[0]["error"].is_object());
        assert!(!matches!(step.inbound[..], [Inbound::ToolCall(_)]));
    }
}

#[test]
fn call_is_shown_under_the_name_it_has_for_every_agent() {
    let mut conversation = conversation();
    let mut item = json!({
        "type": "dynamicToolCall", "id": "cagri-1", "tool": TOOL, "namespace": null,
        "arguments": { "steps": [] }, "status": "inProgress",
    });
    let mut about = |method: &str, item: &Value| {
        let message = json!({ "method": method, "params": { "item": item } });
        let step = receive(&mut conversation, &message);
        step.inbound.into_iter().next()
    };

    let started = about("item/started", &item);
    item["status"] = json!("completed");
    item["success"] = json!(false);
    item["contentItems"] = json!([{ "type": "inputText", "text": "hayır" }]);
    let finished = about("item/completed", &item);

    assert!(matches!(
        started,
        Some(Inbound::Event(EventKind::ToolStarted { tool, input, .. }))
            if tool == "mcp__phoenix__propose_plan" && input == json!({ "steps": [] })
    ));
    assert!(matches!(
        finished,
        Some(Inbound::Event(EventKind::ToolFinished { is_error: true, output, .. }))
            if output == "hayır"
    ));
}

/// The capability also lets the server ask for more than the sandbox gives a
/// command, which the card would not show.
#[test]
fn command_that_wants_more_than_the_sandbox_gives_is_not_passed_on() {
    let ask = |extra: Value| {
        json!({ "id": 5, "method": "item/commandExecution/requestApproval", "params": {
            "itemId": "k", "command": "ls", "cwd": "C:/kod", "additionalPermissions": extra,
        }})
    };

    let plain = receive(&mut conversation(), &ask(Value::Null));
    assert!(matches!(plain.inbound[..], [Inbound::Approval(_)]));

    let more = json!({ "network": { "enabled": true } });
    let step = receive(&mut conversation(), &ask(more));
    assert!(step.inbound.is_empty());
    assert_eq!(step.outgoing[0]["result"]["decision"], "decline");
    assert!(matches!(
        step.halt,
        Some(StreamError::UnrecognisedApproval { .. })
    ));
}
