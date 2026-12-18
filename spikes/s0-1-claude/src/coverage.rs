//! T1 measurement: which tool calls in a recorded stream reached the broker.

use serde_json::Value;
use std::collections::HashSet;

/// One tool call the agent made, and who saw it before it ran.
#[derive(Debug, PartialEq, Eq)]
pub struct ToolCall {
    pub name: String,
    pub executed: bool,
    pub seen_by_hook: bool,
    pub seen_by_prompt_tool: bool,
}

/// Pairs every `tool_use` in the stream with the broker log entries that
/// carry the same tool use id.
pub fn tool_calls(stream_lines: &[Value], broker_lines: &[Value]) -> Vec<ToolCall> {
    let succeeded: HashSet<&str> = content_blocks(stream_lines, "user", "tool_result")
        .filter(|block| block["is_error"] != true)
        .filter_map(|block| block["tool_use_id"].as_str())
        .collect();
    let seen_by_hook = broker_ids(broker_lines, "hook", |payload| &payload["tool_use_id"]);
    let seen_by_prompt_tool = broker_ids(
        broker_lines,
        "mcp",
        |payload| &payload["arguments"]["tool_use_id"],
    );

    content_blocks(stream_lines, "assistant", "tool_use")
        .filter_map(|block| Some((block["id"].as_str()?, block["name"].as_str()?)))
        .map(|(id, name)| ToolCall {
            name: name.to_owned(),
            executed: succeeded.contains(id),
            seen_by_hook: seen_by_hook.contains(id),
            seen_by_prompt_tool: seen_by_prompt_tool.contains(id),
        })
        .collect()
}

fn content_blocks<'a>(
    stream_lines: &'a [Value],
    message_type: &'a str,
    block_type: &'a str,
) -> impl Iterator<Item = &'a Value> {
    stream_lines
        .iter()
        .filter(move |line| line["type"] == message_type)
        .filter_map(|line| line["message"]["content"].as_array())
        .flatten()
        .filter(move |block| block["type"] == block_type)
}

fn broker_ids<'a>(
    broker_lines: &'a [Value],
    source: &str,
    id_of: impl Fn(&'a Value) -> &'a Value,
) -> HashSet<&'a str> {
    broker_lines
        .iter()
        .filter(|entry| entry["source"] == source)
        .filter_map(|entry| id_of(&entry["payload"]).as_str())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn tool_use(id: &str, name: &str) -> Value {
        json!({ "type": "assistant", "message": { "content": [
            { "type": "text", "text": "working" },
            { "type": "tool_use", "id": id, "name": name, "input": {} }
        ]}})
    }

    fn tool_result(id: &str, is_error: bool) -> Value {
        json!({ "type": "user", "message": { "content": [
            { "type": "tool_result", "tool_use_id": id, "is_error": is_error, "content": "x" }
        ]}})
    }

    fn hook_entry(id: &str) -> Value {
        json!({ "source": "hook", "payload": { "tool_use_id": id, "tool_name": "Write" } })
    }

    fn prompt_entry(id: &str) -> Value {
        json!({ "source": "mcp", "payload": { "arguments": { "tool_use_id": id } } })
    }

    #[test]
    fn call_seen_by_both_brokers_and_executed() {
        let stream = [tool_use("t1", "Write"), tool_result("t1", false)];
        let calls = tool_calls(&stream, &[hook_entry("t1"), prompt_entry("t1")]);
        assert_eq!(
            calls,
            [ToolCall {
                name: "Write".into(),
                executed: true,
                seen_by_hook: true,
                seen_by_prompt_tool: true
            }]
        );
    }

    #[test]
    fn call_that_skipped_the_prompt_tool_is_reported() {
        let stream = [tool_use("t2", "Bash"), tool_result("t2", false)];
        let calls = tool_calls(&stream, &[hook_entry("t2")]);
        assert!(calls[0].seen_by_hook && !calls[0].seen_by_prompt_tool && calls[0].executed);
    }

    #[test]
    fn failed_or_unanswered_call_is_not_executed() {
        let stream = [
            tool_use("t3", "Write"),
            tool_result("t3", true),
            tool_use("t4", "Bash"),
        ];
        let calls = tool_calls(&stream, &[]);
        assert_eq!(calls.len(), 2);
        assert!(
            calls
                .iter()
                .all(|call| !call.executed && !call.seen_by_hook)
        );
    }

    #[test]
    fn string_content_and_other_message_types_are_skipped() {
        let stream = [
            json!({ "type": "user", "message": { "content": "plain prompt" } }),
            json!({ "type": "system", "subtype": "init" }),
        ];
        assert!(tool_calls(&stream, &[]).is_empty());
    }
}
