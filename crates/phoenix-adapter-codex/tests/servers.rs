//! The MCP servers the user gave the CLI. It calls their tools without a
//! word when a tool says of itself that it only reads, so Phoenix has it ask
//! before every call. Measured with `codex-cli` 0.179.0; the messages here
//! are cut to the fields that are read.

use phoenix_adapter_codex::{
    ApprovalRequest, Conversation, GivenServer, Inbound, ServerReach, Step, StreamError,
    ThreadSettings,
};
use phoenix_protocol::EventKind;
use serde_json::{Value, json};
use std::path::PathBuf;

const CWD: &str = "C:/kod";

fn receive(conversation: &mut Conversation, message: &Value) -> Step {
    conversation
        .receive(&message.to_string())
        .expect("the line is JSON")
}

/// Up to the answer that tells which servers the user has.
fn told_of(servers: &Value) -> (Conversation, Step) {
    let mut conversation = Conversation::new(PathBuf::from(CWD), ThreadSettings::default());
    conversation.opening();
    receive(&mut conversation, &json!({ "id": 1, "result": {} }));
    let config = json!({ "id": 0, "result": { "config": { "mcp_servers": servers } } });
    let step = receive(&mut conversation, &config);
    (conversation, step)
}

fn with_notes() -> Conversation {
    told_of(&json!({ "notlar": { "command": "notlar.exe" } })).0
}

/// What the thread is told of the servers.
fn asked_for(servers: &Value) -> Value {
    let (_, step) = told_of(servers);
    step.outgoing[0]["params"]["config"]["mcp_servers"].clone()
}

fn item(server: &str, tool: &str, status: &str) -> Value {
    json!({
        "type": "mcpToolCall", "id": "c-1", "server": server, "tool": tool, "status": status,
        "arguments": { "ad": "a" }, "readOnlyHint": true,
        "result": { "content": [{ "type": "text", "text": "bir" }, { "type": "text", "text": "iki" }] },
    })
}

fn notice(method: &str, item: &Value) -> Value {
    json!({ "method": method, "params": { "item": item } })
}

fn starts(conversation: &mut Conversation, server: &str, tool: &str) -> Step {
    let item = item(server, tool, "inProgress");
    receive(conversation, &notice("item/started", &item))
}

fn ends(conversation: &mut Conversation, server: &str, tool: &str, status: &str) -> Step {
    let item = item(server, tool, status);
    receive(conversation, &notice("item/completed", &item))
}

fn question(server: &str, tool: &str, params: &Value) -> Value {
    json!({ "id": 9, "method": "mcpServer/elicitation/request", "params": {
        "serverName": server, "mode": "form",
        "_meta": {
            "codex_approval_kind": "mcp_tool_call", "tool_name": tool, "tool_params": params,
        },
        "message": "Allow?", "requestedSchema": { "type": "object", "properties": {} },
    }})
}

fn approval(step: Step) -> ApprovalRequest {
    match step.inbound.into_iter().next() {
        Some(Inbound::Approval(request)) => request,
        other => panic!("no approval: {other:?}"),
    }
}

#[test]
fn thread_is_asked_for_once_the_servers_are_known_and_every_one_of_them_asks() {
    let mut conversation = Conversation::new(PathBuf::from(CWD), ThreadSettings::default());
    conversation.opening();

    let first = receive(&mut conversation, &json!({ "id": 1, "result": {} }));

    let asked = json!({ "id": 0, "method": "config/read", "params": {
        "cwd": CWD, "includeLayers": false,
    }});
    assert_eq!(first.outgoing[1..], [asked]);
    // One tool that the user let run unasked in the CLI is asked for too.
    let servers = json!({
        "notlar": { "default_tools_approval_mode": "approve" },
        "disk": { "tools": { "sil": { "approval_mode": "approve", "output_token_limit": 5 } } },
    });
    assert_eq!(
        asked_for(&servers),
        json!({
            "notlar": { "default_tools_approval_mode": "prompt" },
            "disk": {
                "default_tools_approval_mode": "prompt",
                "tools": { "sil": { "approval_mode": "prompt" } },
            },
        })
    );
}

/// They bring servers of their own that the settings do not name.
#[test]
fn plugins_and_apps_of_the_cli_stay_closed() {
    for servers in [json!({}), Value::Null] {
        let (_, step) = told_of(&servers);
        assert_eq!(
            step.outgoing[0]["params"]["config"],
            json!({ "features": { "apps": false, "plugins": false } })
        );
    }
}

/// Its tools would bear the names of Phoenix's own, or could be read as
/// those of another server.
#[test]
fn server_whose_name_could_pass_for_another_is_closed() {
    for name in [
        "phoenix",
        "Phoenix",
        "phoenix__x",
        "codex",
        "a__b",
        "_a",
        "a_",
        "a b",
        "",
    ] {
        assert_eq!(
            asked_for(&json!({ name: {} })),
            json!({ name: { "enabled": false } }),
            "{name}"
        );
    }
}

fn helper() -> ServerReach {
    ServerReach::Helper {
        program: PathBuf::from("yardimci.exe"),
        arguments: vec!["server".to_owned(), "db".to_owned()],
        environment: vec![("OTURUM".to_owned(), "s-1".to_owned())],
    }
}

/// The thread of a user with these servers, given `given` by Phoenix.
fn given(servers: &Value, given: &[(&str, ServerReach)]) -> (Conversation, Value) {
    let given = given.iter().map(|(name, reach)| GivenServer {
        name: (*name).to_owned(),
        reach: reach.clone(),
    });
    let mut conversation = Conversation::new(PathBuf::from(CWD), ThreadSettings::default())
        .with_servers(given.collect());
    conversation.opening();
    receive(&mut conversation, &json!({ "id": 1, "result": {} }));
    let config = json!({ "id": 0, "result": { "config": { "mcp_servers": servers } } });
    let step = receive(&mut conversation, &config);
    let told = step.outgoing[0]["params"]["config"]["mcp_servers"].clone();
    (conversation, told)
}

#[test]
fn server_phoenix_gives_is_opened_and_asks_before_every_call() {
    let address = ServerReach::Address {
        url: "https://ornek.test/mcp".to_owned(),
    };

    let (mut conversation, told) = given(&Value::Null, &[("db", helper()), ("ag", address)]);

    assert_eq!(
        told,
        json!({
            "db": {
                "command": "yardimci.exe", "args": ["server", "db"], "env": { "OTURUM": "s-1" },
                "default_tools_approval_mode": "prompt",
            },
            "ag": { "url": "https://ornek.test/mcp", "default_tools_approval_mode": "prompt" },
        })
    );
    assert!(starts(&mut conversation, "db", "oku").halt.is_none());
}

fn opening(name: &str, status: &str) -> Value {
    json!({
        "method": "mcpServer/startupStatus/updated",
        "params": { "name": name, "status": status, "error": "yok", "threadId": "t-1" },
    })
}

fn failed(step: &Step) -> Vec<Vec<String>> {
    let names = |inbound: &Inbound| match inbound {
        Inbound::Event(EventKind::McpServersFailed { names }) => Some(names.clone()),
        _ => None,
    };
    step.inbound.iter().filter_map(names).collect()
}

#[test]
fn server_phoenix_gave_that_does_not_open_is_told_once_and_after_the_start() {
    let own = json!({ "kendi": {} });
    let (mut conversation, _) = given(&own, &[("db", helper()), ("ag", helper())]);
    for (name, status) in [("db", "starting"), ("db", "failed"), ("kendi", "failed")] {
        let step = receive(&mut conversation, &opening(name, status));
        assert!(step.inbound.is_empty(), "{:?}", step.inbound);
    }

    let started = json!({ "id": 2, "result": {
        "thread": { "id": "t-1" }, "approvalPolicy": "untrusted", "approvalsReviewer": "user",
        "sandbox": { "type": "workspaceWrite" },
    } });
    let step = receive(&mut conversation, &started);
    assert!(step.halt.is_none(), "{:?}", step.halt);
    assert!(matches!(
        step.inbound[0],
        Inbound::Event(EventKind::SessionStarted { .. })
    ));
    assert_eq!(failed(&step), [["db"]]);

    assert_eq!(
        failed(&receive(&mut conversation, &opening("ag", "failed"))),
        [["ag"]]
    );
    for name in ["db", "ag", "kendi"] {
        let again = receive(&mut conversation, &opening(name, "failed"));
        assert!(again.inbound.is_empty(), "{name}");
    }
}

#[test]
fn server_phoenix_gives_takes_the_place_of_no_other() {
    let own = json!({ "DB": { "command": "kendi.exe" } });
    let (_, told) = given(&own, &[("db", helper()), ("phoenix", helper())]);

    assert_eq!(
        told,
        json!({ "DB": { "default_tools_approval_mode": "prompt" } })
    );
}

#[test]
fn no_thread_is_opened_while_the_servers_are_unknown() {
    for answer in [
        json!({ "id": 0, "error": { "code": -32600, "message": "no" } }),
        json!({ "id": 0, "result": {} }),
        json!({ "id": 0, "result": { "config": { "mcp_servers": ["notlar"] } } }),
    ] {
        let mut conversation = Conversation::new(PathBuf::from(CWD), ThreadSettings::default());
        conversation.opening();
        receive(&mut conversation, &json!({ "id": 1, "result": {} }));

        let step = receive(&mut conversation, &answer);

        assert!(
            matches!(&step.halt, Some(StreamError::StartFailed { method, .. }) if method == "config/read"),
            "{answer}"
        );
        assert!(step.outgoing.is_empty());
    }
}

#[test]
fn call_of_a_servers_tool_is_shown_asked_for_and_told_how_it_ended() {
    let mut conversation = with_notes();

    let started = starts(&mut conversation, "notlar", "oku");
    let asked = receive(
        &mut conversation,
        &question("notlar", "oku", &json!({ "ad": "a" })),
    );
    let ended = ends(&mut conversation, "notlar", "oku", "completed");

    assert!(matches!(
        &started.inbound[..],
        [Inbound::Event(EventKind::ToolStarted { tool_use_id, tool, input })]
            if tool_use_id == "c-1" && tool == "mcp__notlar__oku" && *input == json!({ "ad": "a" })
    ));
    let request = approval(asked);
    assert_eq!(
        (request.tool_use_id.as_str(), request.tool.as_str()),
        ("c-1", "mcp__notlar__oku")
    );
    assert_eq!(request.input, json!({ "ad": "a" }));
    assert_eq!(
        request.reply(true),
        json!({ "id": 9, "result": { "action": "accept", "content": {} } })
    );
    assert_eq!(
        request.reply(false),
        json!({ "id": 9, "result": { "action": "decline" } })
    );
    assert!(ended.halt.is_none());
    assert!(matches!(
        &ended.inbound[..],
        [Inbound::Event(EventKind::ToolFinished { tool_use_id, is_error: false, output })]
            if tool_use_id == "c-1" && output == "bir\niki"
    ));
}

/// What the user would see must be what then runs.
#[test]
fn question_that_fits_no_call_is_declined_and_the_session_goes_on() {
    for (server, tool, params) in [
        ("baska", "oku", json!({ "ad": "a" })),
        ("notlar", "yaz", json!({ "ad": "a" })),
        ("notlar", "oku", json!({ "ad": "b" })),
    ] {
        let mut conversation = with_notes();
        starts(&mut conversation, "notlar", "oku");

        let step = receive(&mut conversation, &question(server, tool, &params));

        assert_eq!(
            step.outgoing,
            [json!({ "id": 9, "result": { "action": "decline" } })]
        );
        assert!(step.halt.is_none());
        assert!(matches!(step.inbound[..], [Inbound::Diagnostic(_)]));
    }
}

#[test]
fn call_is_asked_for_once() {
    let mut conversation = with_notes();
    starts(&mut conversation, "notlar", "oku");
    let asked = question("notlar", "oku", &json!({ "ad": "a" }));
    approval(receive(&mut conversation, &asked));

    let again = receive(&mut conversation, &asked);

    assert_eq!(again.outgoing[0]["result"]["action"], "decline");
}

/// A form of the server's own is no approval, and Phoenix fills in none.
#[test]
fn form_of_a_server_is_declined() {
    let mut conversation = with_notes();
    starts(&mut conversation, "notlar", "oku");
    let mut form = question("notlar", "oku", &json!({ "ad": "a" }));
    form["params"]["_meta"]["codex_approval_kind"] = Value::Null;

    let step = receive(&mut conversation, &form);

    assert_eq!(step.outgoing[0]["result"]["action"], "decline");
    assert!(step.halt.is_none());
}

#[test]
fn call_that_ran_unasked_stops_the_session() {
    let mut conversation = with_notes();
    assert!(starts(&mut conversation, "notlar", "oku").halt.is_none());

    let step = ends(&mut conversation, "notlar", "oku", "completed");

    // It is shown all the same.
    assert!(matches!(
        step.inbound[..],
        [Inbound::Event(EventKind::ToolFinished { .. })]
    ));
    assert!(
        matches!(&step.halt, Some(StreamError::UnaskedCall { tool }) if tool == "mcp__notlar__oku")
    );
}

#[test]
fn call_that_failed_before_it_was_asked_for_ends_nothing() {
    let mut conversation = with_notes();
    starts(&mut conversation, "notlar", "oku");

    let step = ends(&mut conversation, "notlar", "oku", "failed");

    assert!(step.halt.is_none());
    assert!(matches!(
        step.inbound[..],
        [Inbound::Event(EventKind::ToolFinished {
            is_error: true,
            ..
        })]
    ));
}

#[test]
fn server_nobody_told_of_stops_the_session_at_its_first_call() {
    let mut conversation = with_notes();

    let step = starts(&mut conversation, "cua_repl", "js");

    assert!(
        matches!(&step.halt, Some(StreamError::UnaskedCall { tool }) if tool == "mcp__cua_repl__js")
    );
}

/// The CLI's own look at what the servers offer; it changes nothing.
#[test]
fn list_of_what_servers_offer_is_shown_and_not_asked_for() {
    let mut conversation = with_notes();

    let started = starts(&mut conversation, "codex", "list_mcp_resources");
    let ended = ends(
        &mut conversation,
        "codex",
        "list_mcp_resources",
        "completed",
    );
    let other = starts(&mut conversation, "codex", "sil");

    assert!(matches!(
        &started.inbound[..],
        [Inbound::Event(EventKind::ToolStarted { tool, .. })] if tool == "mcp__codex__list_mcp_resources"
    ));
    assert!(started.halt.is_none() && ended.halt.is_none());
    assert!(other.halt.is_some());
}
