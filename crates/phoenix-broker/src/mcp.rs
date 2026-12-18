//! The MCP server whose one tool answers the CLI's permission prompts.

use crate::Decision;
use phoenix_protocol::Request;
use serde_json::{Value, json};

pub const SERVER_NAME: &str = "phoenix";
pub const APPROVE_TOOL: &str = "approve";
const METHOD_NOT_FOUND: i32 = -32601;

/// Answers one JSON-RPC message; `None` for a notification. `ask` is how a
/// permission question reaches the core; its failure is a refusal.
pub fn handle(
    message: &Value,
    ask: impl FnOnce(Request) -> Result<Decision, String>,
) -> Option<Value> {
    let id = message.get("id")?;
    let outcome = match message["method"].as_str() {
        Some("initialize") => Ok(json!({
            "protocolVersion": message["params"]["protocolVersion"],
            "capabilities": { "tools": {} },
            "serverInfo": { "name": SERVER_NAME, "version": env!("CARGO_PKG_VERSION") },
        })),
        Some("tools/list") => Ok(json!({ "tools": [approve_tool()] })),
        Some("tools/call") => Ok(call_tool(&message["params"], ask)),
        _ => Err(json!({ "code": METHOD_NOT_FOUND, "message": "method not found" })),
    };
    Some(match outcome {
        Ok(result) => json!({ "jsonrpc": "2.0", "id": id, "result": result }),
        Err(error) => json!({ "jsonrpc": "2.0", "id": id, "error": error }),
    })
}

fn approve_tool() -> Value {
    json!({
        "name": APPROVE_TOOL,
        "description": "Decides whether a tool call may run.",
        "inputSchema": {
            "type": "object",
            "properties": { "tool_name": { "type": "string" }, "input": { "type": "object" } },
            "required": ["tool_name", "input"],
        },
    })
}

fn call_tool(params: &Value, ask: impl FnOnce(Request) -> Result<Decision, String>) -> Value {
    if params["name"] != APPROVE_TOOL {
        return json!({ "isError": true, "content": [{ "type": "text", "text": "unknown tool" }] });
    }
    let arguments = &params["arguments"];
    let decision = match arguments["tool_name"].as_str() {
        Some(tool) => ask(Request::AskPermission {
            agent_session_id: None,
            tool_use_id: arguments["tool_use_id"].as_str().map(str::to_owned),
            tool: tool.to_owned(),
            input: arguments["input"].clone(),
        }),
        None => Err("the prompt names no tool".to_owned()),
    };
    let body = match decision {
        Ok(Decision { allow: true, .. }) => {
            json!({ "behavior": "allow", "updatedInput": arguments["input"] })
        }
        Ok(Decision {
            allow: false,
            message,
        }) => json!({ "behavior": "deny", "message": message }),
        Err(error) => {
            json!({ "behavior": "deny", "message": format!("Phoenix could not decide: {error}") })
        }
    };
    json!({ "content": [{ "type": "text", "text": body.to_string() }] })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn call(decision: Result<Decision, String>) -> Value {
        let message = json!({ "jsonrpc": "2.0", "id": 7, "method": "tools/call", "params": {
            "name": APPROVE_TOOL,
            "arguments": { "tool_name": "Write", "tool_use_id": "toolu_01", "input": { "file_path": "a.txt" } },
        }});
        let reply = handle(&message, |request| {
            assert_eq!(
                request,
                Request::AskPermission {
                    agent_session_id: None,
                    tool_use_id: Some("toolu_01".to_owned()),
                    tool: "Write".to_owned(),
                    input: json!({ "file_path": "a.txt" }),
                }
            );
            decision
        })
        .expect("a request gets a reply");
        serde_json::from_str(
            reply["result"]["content"][0]["text"]
                .as_str()
                .expect("text body"),
        )
        .expect("body is JSON")
    }

    fn never_asked(_: Request) -> Result<Decision, String> {
        panic!("the core must not be asked")
    }

    #[test]
    fn yes_returns_the_unchanged_input() {
        let body = call(Ok(Decision {
            allow: true,
            message: String::new(),
        }));
        assert_eq!(
            body,
            json!({ "behavior": "allow", "updatedInput": { "file_path": "a.txt" } })
        );
    }

    #[test]
    fn no_returns_the_reason() {
        let body = call(Ok(Decision {
            allow: false,
            message: "The user said no.".to_owned(),
        }));
        assert_eq!(
            body,
            json!({ "behavior": "deny", "message": "The user said no." })
        );
    }

    #[test]
    fn core_that_cannot_be_reached_is_a_refusal() {
        let body = call(Err("cannot reach the core".to_owned()));
        assert_eq!(body["behavior"], "deny");
    }

    #[test]
    fn handshake_and_tool_list_are_answered_without_the_core() {
        let initialize = json!({ "jsonrpc": "2.0", "id": 1, "method": "initialize",
            "params": { "protocolVersion": "2025-06-18" } });
        let reply = handle(&initialize, never_asked).expect("reply");
        assert_eq!(reply["result"]["protocolVersion"], "2025-06-18");

        let list = json!({ "jsonrpc": "2.0", "id": 2, "method": "tools/list" });
        let reply = handle(&list, never_asked).expect("reply");
        assert_eq!(reply["result"]["tools"][0]["name"], APPROVE_TOOL);
    }

    #[test]
    fn notification_gets_no_reply_and_unknown_method_gets_an_error() {
        let notification = json!({ "jsonrpc": "2.0", "method": "notifications/initialized" });
        assert!(handle(&notification, never_asked).is_none());

        let unknown = json!({ "jsonrpc": "2.0", "id": 3, "method": "resources/list" });
        let reply = handle(&unknown, never_asked).expect("reply");
        assert_eq!(reply["error"]["code"], METHOD_NOT_FOUND);
    }
}
