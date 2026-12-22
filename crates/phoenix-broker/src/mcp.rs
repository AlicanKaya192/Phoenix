//! The MCP server the agent CLI starts: one tool answers the CLI's
//! permission prompts, the other runs a command with secrets the user
//! types into Phoenix.

use crate::Decision;
use phoenix_protocol::{Request, ResponseBody};
use serde_json::{Value, json};

pub const SERVER_NAME: &str = "phoenix";
pub const APPROVE_TOOL: &str = "approve";
pub const SECRET_TOOL: &str = "run_with_secret";
const METHOD_NOT_FOUND: i32 = -32601;

/// Answers one JSON-RPC message; `None` for a notification. `call` is how a
/// request reaches the core; its failure is a refusal. `session_id` is the
/// Phoenix session the CLI runs for.
pub fn handle(
    message: &Value,
    session_id: Option<&str>,
    call: impl FnOnce(Request) -> Result<ResponseBody, String>,
) -> Option<Value> {
    let id = message.get("id")?;
    let outcome = match message["method"].as_str() {
        Some("initialize") => Ok(json!({
            "protocolVersion": message["params"]["protocolVersion"],
            "capabilities": { "tools": {} },
            "serverInfo": { "name": SERVER_NAME, "version": env!("CARGO_PKG_VERSION") },
        })),
        Some("tools/list") => Ok(json!({ "tools": [approve_tool(), secret_tool()] })),
        Some("tools/call") => Ok(call_tool(&message["params"], session_id, call)),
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

fn secret_tool() -> Value {
    json!({
        "name": SECRET_TOOL,
        "description": "Runs a shell command that needs a secret such as an API key, a token or a \
            password. Phoenix asks the user for each value and hands it to the command as an \
            environment variable; neither you nor the conversation sees it. Never ask the user \
            to type a secret into the chat: use this tool and refer to each secret as $NAME in \
            the command. The output comes back with the values masked.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "command": { "type": "string", "description": "The shell command to run in the project folder." },
                "secret_names": {
                    "type": "array",
                    "items": { "type": "string", "pattern": "^[A-Za-z_][A-Za-z0-9_]*$" },
                    "description": "The environment variable names the command reads its secrets from.",
                },
            },
            "required": ["command", "secret_names"],
        },
    })
}

fn call_tool(
    params: &Value,
    session_id: Option<&str>,
    call: impl FnOnce(Request) -> Result<ResponseBody, String>,
) -> Value {
    match params["name"].as_str() {
        Some(APPROVE_TOOL) => approve(&params["arguments"], call),
        Some(SECRET_TOOL) => run_with_secret(&params["arguments"], session_id, call),
        _ => tool_result(true, "unknown tool"),
    }
}

fn tool_result(is_error: bool, text: &str) -> Value {
    json!({ "isError": is_error, "content": [{ "type": "text", "text": text }] })
}

fn approve(arguments: &Value, call: impl FnOnce(Request) -> Result<ResponseBody, String>) -> Value {
    let decision = match arguments["tool_name"].as_str() {
        Some(tool) => call(Request::AskPermission {
            agent_session_id: None,
            tool_use_id: arguments["tool_use_id"].as_str().map(str::to_owned),
            tool: tool.to_owned(),
            input: arguments["input"].clone(),
        })
        .and_then(crate::decision_from),
        None => Err("the prompt names no tool".to_owned()),
    };
    let body = match decision {
        Ok(Decision {
            allow: true,
            updated_input,
            ..
        }) => {
            let input = updated_input.unwrap_or_else(|| arguments["input"].clone());
            json!({ "behavior": "allow", "updatedInput": input })
        }
        Ok(Decision {
            allow: false,
            message,
            ..
        }) => json!({ "behavior": "deny", "message": message }),
        Err(error) => {
            json!({ "behavior": "deny", "message": format!("Phoenix could not decide: {error}") })
        }
    };
    json!({ "content": [{ "type": "text", "text": body.to_string() }] })
}

fn run_with_secret(
    arguments: &Value,
    session_id: Option<&str>,
    call: impl FnOnce(Request) -> Result<ResponseBody, String>,
) -> Value {
    let Some(session_id) = session_id else {
        return tool_result(true, "Phoenix does not know which session this is.");
    };
    let names: Option<Vec<String>> = arguments["secret_names"].as_array().and_then(|names| {
        names
            .iter()
            .map(|name| name.as_str().map(str::to_owned))
            .collect()
    });
    let (Some(command), Some(names)) = (arguments["command"].as_str(), names) else {
        return tool_result(true, "Give a command and a list of secret names.");
    };
    let request = Request::RunWithSecret {
        session_id: session_id.to_owned(),
        command: command.to_owned(),
        names,
    };
    match call(request) {
        Ok(ResponseBody::SecretCommand { ran, output }) => tool_result(!ran, &output),
        Ok(_) => tool_result(true, "The core sent an unexpected reply."),
        Err(error) => tool_result(true, &format!("Phoenix could not run the command: {error}")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn call(decision: Result<Decision, String>) -> Value {
        let decision = decision.map(|decision| ResponseBody::PermissionDecision {
            allow: decision.allow,
            message: decision.message,
            updated_input: decision.updated_input,
        });
        let message = json!({ "jsonrpc": "2.0", "id": 7, "method": "tools/call", "params": {
            "name": APPROVE_TOOL,
            "arguments": { "tool_name": "Write", "tool_use_id": "toolu_01", "input": { "file_path": "a.txt" } },
        }});
        let reply = handle(&message, None, |request| {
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

    fn never_asked(_: Request) -> Result<ResponseBody, String> {
        panic!("the core must not be asked")
    }

    #[test]
    fn yes_returns_the_unchanged_input() {
        let body = call(Ok(Decision {
            allow: true,
            message: String::new(),
            updated_input: None,
        }));
        assert_eq!(
            body,
            json!({ "behavior": "allow", "updatedInput": { "file_path": "a.txt" } })
        );
    }

    #[test]
    fn answers_given_on_a_card_replace_the_input() {
        let body = call(Ok(Decision {
            allow: true,
            message: String::new(),
            updated_input: Some(json!({ "answers": { "Hangi renk?": "Mavi" } })),
        }));
        assert_eq!(body["updatedInput"]["answers"]["Hangi renk?"], "Mavi");
    }

    #[test]
    fn no_returns_the_reason() {
        let body = call(Ok(Decision {
            allow: false,
            message: "The user said no.".to_owned(),
            updated_input: None,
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
        let reply = handle(&initialize, None, never_asked).expect("reply");
        assert_eq!(reply["result"]["protocolVersion"], "2025-06-18");

        let list = json!({ "jsonrpc": "2.0", "id": 2, "method": "tools/list" });
        let reply = handle(&list, None, never_asked).expect("reply");
        assert_eq!(reply["result"]["tools"][0]["name"], APPROVE_TOOL);
        assert_eq!(reply["result"]["tools"][1]["name"], SECRET_TOOL);
    }

    #[test]
    fn notification_gets_no_reply_and_unknown_method_gets_an_error() {
        let notification = json!({ "jsonrpc": "2.0", "method": "notifications/initialized" });
        assert!(handle(&notification, None, never_asked).is_none());

        let unknown = json!({ "jsonrpc": "2.0", "id": 3, "method": "resources/list" });
        let reply = handle(&unknown, None, never_asked).expect("reply");
        assert_eq!(reply["error"]["code"], METHOD_NOT_FOUND);
    }

    fn secret_call(arguments: Value) -> Value {
        json!({ "jsonrpc": "2.0", "id": 9, "method": "tools/call", "params": {
            "name": SECRET_TOOL, "arguments": arguments,
        }})
    }

    fn secret_arguments() -> Value {
        json!({ "command": "npm publish", "secret_names": ["NPM_TOKEN"] })
    }

    #[test]
    fn secret_request_names_the_session_and_returns_the_masked_output() {
        let reply = handle(
            &secret_call(secret_arguments()),
            Some("oturum-1"),
            |request| {
                assert_eq!(
                    request,
                    Request::RunWithSecret {
                        session_id: "oturum-1".to_owned(),
                        command: "npm publish".to_owned(),
                        names: vec!["NPM_TOKEN".to_owned()],
                    }
                );
                Ok(ResponseBody::SecretCommand {
                    ran: true,
                    output: "+ paket@1.0.0".to_owned(),
                })
            },
        )
        .expect("reply");

        assert_eq!(reply["result"]["isError"], false);
        assert_eq!(reply["result"]["content"][0]["text"], "+ paket@1.0.0");
    }

    #[test]
    fn command_that_did_not_run_is_an_error_with_the_reason() {
        let reply = handle(&secret_call(secret_arguments()), Some("oturum-1"), |_| {
            Ok(ResponseBody::SecretCommand {
                ran: false,
                output: "The user did not give the secret.".to_owned(),
            })
        })
        .expect("reply");

        assert_eq!(reply["result"]["isError"], true);
        assert_eq!(
            reply["result"]["content"][0]["text"],
            "The user did not give the secret."
        );
    }

    #[test]
    fn secret_request_without_a_session_or_with_bad_arguments_asks_nobody() {
        let no_session = handle(&secret_call(secret_arguments()), None, never_asked);
        let no_names = handle(
            &secret_call(json!({ "command": "ls" })),
            Some("oturum-1"),
            never_asked,
        );
        let not_text = handle(
            &secret_call(json!({ "command": "ls", "secret_names": [1] })),
            Some("oturum-1"),
            never_asked,
        );

        for reply in [no_session, no_names, not_text] {
            assert_eq!(reply.expect("reply")["result"]["isError"], true);
        }
    }

    #[test]
    fn secret_request_the_core_cannot_answer_is_an_error() {
        let reply = handle(&secret_call(secret_arguments()), Some("oturum-1"), |_| {
            Err("cannot reach the core".to_owned())
        })
        .expect("reply");

        assert_eq!(reply["result"]["isError"], true);
    }
}
