//! Permission broker used by the spike: an MCP `approve` tool that answers
//! Claude's permission prompts, and a PreToolUse hook entry that only observes.

use serde_json::{Value, json};
use std::fs::OpenOptions;
use std::io::{self, Write};
use std::path::Path;

pub const SERVER_NAME: &str = "phoenix";
pub const APPROVE_TOOL: &str = "approve";
/// Environment variables the driver uses to configure the broker process.
pub const DECISION_VARIABLE: &str = "PHOENIX_SPIKE_DECISION";
pub const LOG_VARIABLE: &str = "PHOENIX_SPIKE_LOG";
/// When set, the hook decides by itself instead of only observing.
pub const HOOK_DECISION_VARIABLE: &str = "PHOENIX_SPIKE_HOOK";
const METHOD_NOT_FOUND: i64 = -32601;

/// What the broker answers when Claude asks for permission.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Decision {
    Allow,
    Deny,
}

impl Decision {
    /// Anything other than an explicit "allow" denies, so a missing or
    /// mistyped setting fails closed.
    pub fn from_setting(setting: Option<&str>) -> Self {
        match setting {
            Some("allow") => Decision::Allow,
            _ => Decision::Deny,
        }
    }
}

/// Body the permission prompt tool returns for one request.
pub fn permission_result(decision: Decision, tool_input: &Value) -> Value {
    match decision {
        Decision::Allow => json!({ "behavior": "allow", "updatedInput": tool_input }),
        Decision::Deny => json!({ "behavior": "deny", "message": "Denied by the spike broker." }),
    }
}

/// Answers one JSON-RPC message of the MCP stdio transport. Notifications
/// get no reply.
pub fn handle_mcp_request(request: &Value, decision: Decision) -> Option<Value> {
    let id = request.get("id")?;
    let outcome = match request["method"].as_str() {
        Some("initialize") => Ok(json!({
            "protocolVersion": request["params"]["protocolVersion"],
            "capabilities": { "tools": {} },
            "serverInfo": { "name": SERVER_NAME, "version": env!("CARGO_PKG_VERSION") }
        })),
        Some("tools/list") => Ok(json!({ "tools": [approve_tool_definition()] })),
        Some("tools/call") => Ok(call_tool(&request["params"], decision)),
        _ => Err(json!({ "code": METHOD_NOT_FOUND, "message": "method not found" })),
    };
    Some(match outcome {
        Ok(result) => json!({ "jsonrpc": "2.0", "id": id, "result": result }),
        Err(error) => json!({ "jsonrpc": "2.0", "id": id, "error": error }),
    })
}

fn approve_tool_definition() -> Value {
    json!({
        "name": APPROVE_TOOL,
        "description": "Decides whether a tool call may run.",
        "inputSchema": {
            "type": "object",
            "properties": { "tool_name": { "type": "string" }, "input": { "type": "object" } },
            "required": ["tool_name", "input"]
        }
    })
}

fn call_tool(params: &Value, decision: Decision) -> Value {
    if params["name"] != APPROVE_TOOL {
        return json!({ "isError": true, "content": [{ "type": "text", "text": "unknown tool" }] });
    }
    let body = permission_result(decision, &params["arguments"]["input"]);
    json!({ "content": [{ "type": "text", "text": body.to_string() }] })
}

/// What the PreToolUse hook prints: nothing when it only observes, a deny
/// decision when the hook itself is told to block.
pub fn hook_output(decision: Option<Decision>) -> Option<Value> {
    (decision == Some(Decision::Deny)).then(|| {
        json!({ "hookSpecificOutput": {
            "hookEventName": "PreToolUse",
            "permissionDecision": "deny",
            "permissionDecisionReason": "Denied by the spike hook."
        }})
    })
}

/// Appends one observation to the broker log shared by both entry points.
pub fn append_log(path: &Path, source: &str, payload: &Value) -> io::Result<()> {
    let mut file = OpenOptions::new().create(true).append(true).open(path)?;
    writeln!(file, "{}", json!({ "source": source, "payload": payload }))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn call(decision: Decision) -> Value {
        let request = json!({
            "jsonrpc": "2.0", "id": 7, "method": "tools/call",
            "params": { "name": APPROVE_TOOL, "arguments": {
                "tool_name": "Write", "input": { "file_path": "a.txt", "content": "x" }
            }}
        });
        handle_mcp_request(&request, decision).expect("a call gets a reply")
    }

    fn reply_body(reply: &Value) -> Value {
        let text = reply["result"]["content"][0]["text"]
            .as_str()
            .expect("text content");
        serde_json::from_str(text).expect("body is JSON")
    }

    #[test]
    fn only_explicit_allow_allows() {
        assert_eq!(Decision::from_setting(Some("allow")), Decision::Allow);
        assert_eq!(Decision::from_setting(Some("deny")), Decision::Deny);
        assert_eq!(Decision::from_setting(Some("ALLOW ")), Decision::Deny);
        assert_eq!(Decision::from_setting(None), Decision::Deny);
    }

    #[test]
    fn allow_returns_the_unchanged_tool_input() {
        let reply = call(Decision::Allow);
        assert_eq!(reply["id"], 7);
        assert_eq!(
            reply_body(&reply),
            json!({ "behavior": "allow", "updatedInput": { "file_path": "a.txt", "content": "x" } })
        );
    }

    #[test]
    fn deny_returns_a_message() {
        let body = reply_body(&call(Decision::Deny));
        assert_eq!(body["behavior"], "deny");
        assert!(
            body["message"]
                .as_str()
                .is_some_and(|message| !message.is_empty())
        );
    }

    #[test]
    fn initialize_echoes_protocol_version_and_offers_tools() {
        let request = json!({ "jsonrpc": "2.0", "id": 1, "method": "initialize",
            "params": { "protocolVersion": "2025-06-18", "capabilities": {} } });
        let reply = handle_mcp_request(&request, Decision::Deny).expect("reply");
        assert_eq!(reply["result"]["protocolVersion"], "2025-06-18");
        assert!(reply["result"]["capabilities"]["tools"].is_object());
        assert_eq!(reply["result"]["serverInfo"]["name"], SERVER_NAME);
    }

    #[test]
    fn tools_list_contains_the_approve_tool() {
        let request = json!({ "jsonrpc": "2.0", "id": 2, "method": "tools/list" });
        let reply = handle_mcp_request(&request, Decision::Deny).expect("reply");
        assert_eq!(reply["result"]["tools"][0]["name"], APPROVE_TOOL);
        assert_eq!(reply["result"]["tools"][0]["inputSchema"]["type"], "object");
    }

    #[test]
    fn notification_gets_no_reply() {
        let request = json!({ "jsonrpc": "2.0", "method": "notifications/initialized" });
        assert_eq!(handle_mcp_request(&request, Decision::Allow), None);
    }

    #[test]
    fn unknown_method_and_unknown_tool_are_errors() {
        let unknown_method = json!({ "jsonrpc": "2.0", "id": 3, "method": "resources/list" });
        let reply = handle_mcp_request(&unknown_method, Decision::Allow).expect("reply");
        assert_eq!(reply["error"]["code"], METHOD_NOT_FOUND);

        let unknown_tool = json!({ "jsonrpc": "2.0", "id": 4, "method": "tools/call",
            "params": { "name": "other", "arguments": {} } });
        let reply = handle_mcp_request(&unknown_tool, Decision::Allow).expect("reply");
        assert_eq!(reply["result"]["isError"], true);
    }

    #[test]
    fn hook_stays_silent_unless_told_to_deny() {
        assert_eq!(hook_output(None), None);
        assert_eq!(hook_output(Some(Decision::Allow)), None);
        let output = hook_output(Some(Decision::Deny)).expect("deny prints a decision");
        assert_eq!(output["hookSpecificOutput"]["hookEventName"], "PreToolUse");
        assert_eq!(output["hookSpecificOutput"]["permissionDecision"], "deny");
    }
}
