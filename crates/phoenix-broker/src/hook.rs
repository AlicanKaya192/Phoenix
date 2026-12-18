//! The `PreToolUse` hook: one tool call in on standard input, one decision
//! out on standard output.

use crate::Decision;
use phoenix_protocol::Request;
use serde_json::{Value, json};

/// The request for the core, from what the CLI hands its hook.
pub fn request_from(hook_input: &str) -> Result<Request, String> {
    let input: Value =
        serde_json::from_str(hook_input).map_err(|error| format!("hook input: {error}"))?;
    let text = |field: &str| input[field].as_str().map(str::to_owned);
    Ok(Request::AskPermission {
        agent_session_id: text("session_id"),
        tool_use_id: text("tool_use_id"),
        tool: text("tool_name").ok_or("hook input names no tool")?,
        input: input["tool_input"].clone(),
    })
}

/// What the hook prints. An explicit decision either way, so the CLI's own
/// permission mode never gets to decide.
pub fn output_for(decision: &Decision) -> Value {
    json!({ "hookSpecificOutput": {
        "hookEventName": "PreToolUse",
        "permissionDecision": if decision.allow { "allow" } else { "deny" },
        "permissionDecisionReason": decision.message,
    }})
}

#[cfg(test)]
mod tests {
    use super::*;

    const HOOK_INPUT: &str = r#"{"session_id":"91ab9d91","tool_name":"Write","tool_use_id":"toolu_01",
        "tool_input":{"file_path":"a.txt","content":"x"},"hook_event_name":"PreToolUse","cwd":"C:/x"}"#;

    #[test]
    fn hook_input_becomes_a_permission_question() {
        let request = request_from(HOOK_INPUT).expect("input is valid");
        assert_eq!(
            request,
            Request::AskPermission {
                agent_session_id: Some("91ab9d91".to_owned()),
                tool_use_id: Some("toolu_01".to_owned()),
                tool: "Write".to_owned(),
                input: json!({ "file_path": "a.txt", "content": "x" }),
            }
        );
    }

    #[test]
    fn input_that_is_not_a_tool_call_is_an_error() {
        assert!(request_from("not json").is_err());
        assert!(request_from(r#"{"session_id":"x"}"#).is_err());
    }

    #[test]
    fn both_decisions_are_stated_explicitly() {
        let allow = output_for(&Decision {
            allow: true,
            message: "yes".to_owned(),
        });
        let deny = output_for(&Decision {
            allow: false,
            message: "no".to_owned(),
        });
        assert_eq!(allow["hookSpecificOutput"]["permissionDecision"], "allow");
        assert_eq!(deny["hookSpecificOutput"]["permissionDecision"], "deny");
        assert_eq!(deny["hookSpecificOutput"]["permissionDecisionReason"], "no");
        assert_eq!(deny["hookSpecificOutput"]["hookEventName"], "PreToolUse");
    }
}
