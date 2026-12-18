//! Spike S0.5: do agents call a messaging tool on their own when a task needs
//! a hand-off? Throwaway code; nothing here ships in the product.

use serde_json::{Value, json};

pub const SERVER_NAME: &str = "ekip";
pub const TOOL_NAME: &str = "send_message";
const TASKS_HEADING: &str = "## Görevler";
const METHOD_NOT_FOUND: i64 = -32601;
/// The only context the agent gets about its team; the task text never names the tool.
const TOOL_DESCRIPTION: &str = "Ekipteki başka bir ajana mesaj gönderir ya da iş devreder. \
Sen 'kodcu' ajanısın. Ekipteki öteki ajanlar: 'inceleyici' (kod incelemesi yapar), \
'testci' (test yazar ve koşar), 'belgeci' (belgeleri yazar).";

/// Numbered task texts under the tasks heading of the task file.
pub fn parse_tasks(markdown: &str) -> Vec<String> {
    markdown
        .lines()
        .skip_while(|line| line.trim() != TASKS_HEADING)
        .filter_map(|line| {
            let (number, text) = line.split_once(". ")?;
            let is_number =
                !number.is_empty() && number.chars().all(|digit| digit.is_ascii_digit());
            is_number.then(|| text.trim().to_owned())
        })
        .collect()
}

/// Answers one JSON-RPC message of the MCP stdio transport.
pub fn handle_request(request: &Value) -> Option<Value> {
    let id = request.get("id")?;
    let outcome = match request["method"].as_str() {
        Some("initialize") => Ok(json!({
            "protocolVersion": request["params"]["protocolVersion"],
            "capabilities": { "tools": {} },
            "serverInfo": { "name": SERVER_NAME, "version": env!("CARGO_PKG_VERSION") }
        })),
        Some("tools/list") => Ok(json!({ "tools": [tool_definition()] })),
        Some("tools/call") => Ok(call_tool(&request["params"])),
        _ => Err(json!({ "code": METHOD_NOT_FOUND, "message": "method not found" })),
    };
    Some(match outcome {
        Ok(result) => json!({ "jsonrpc": "2.0", "id": id, "result": result }),
        Err(error) => json!({ "jsonrpc": "2.0", "id": id, "error": error }),
    })
}

fn tool_definition() -> Value {
    json!({
        "name": TOOL_NAME,
        "description": TOOL_DESCRIPTION,
        "inputSchema": {
            "type": "object",
            "properties": {
                "to": { "type": "string", "enum": ["inceleyici", "testci", "belgeci"] },
                "message": { "type": "string" }
            },
            "required": ["to", "message"]
        }
    })
}

fn call_tool(params: &Value) -> Value {
    if params["name"] != TOOL_NAME {
        return json!({ "isError": true, "content": [{ "type": "text", "text": "unknown tool" }] });
    }
    json!({ "content": [{ "type": "text", "text": "Mesaj iletildi." }] })
}

/// How many messaging tool call events a recorded stream contains, in either
/// CLI's event format.
pub fn tool_call_count(stream_lines: &[Value]) -> usize {
    let claude_calls = stream_lines
        .iter()
        .filter(|line| line["type"] == "assistant")
        .filter_map(|line| line["message"]["content"].as_array())
        .flatten()
        .filter(|block| block["type"] == "tool_use" && block["name"] == claude_tool_name())
        .count();
    // Codex reports the same call when it starts and when it completes.
    let codex_calls = stream_lines
        .iter()
        .filter(|line| line["type"] == "item.completed")
        .map(|line| &line["item"])
        .filter(|item| {
            item["type"] == "mcp_tool_call"
                && item["server"] == SERVER_NAME
                && item["tool"] == TOOL_NAME
        })
        .count();
    claude_calls + codex_calls
}

/// Claude prefixes MCP tools with the server name.
pub fn claude_tool_name() -> String {
    format!("mcp__{SERVER_NAME}__{TOOL_NAME}")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_numbered_tasks_after_the_heading_only() {
        let markdown = "# Başlık\n\n1. Bu görev değil.\n\n## Görevler\n\n1. İlk görev `a.py` ile.\n2. İkinci görev.\n\nAçıklama satırı.\n10. Onuncu görev.\n";
        assert_eq!(
            parse_tasks(markdown),
            ["İlk görev `a.py` ile.", "İkinci görev.", "Onuncu görev."]
        );
    }

    #[test]
    fn file_without_the_heading_has_no_tasks() {
        assert!(parse_tasks("1. Görev\n2. Görev\n").is_empty());
    }

    #[test]
    fn tools_list_describes_the_team_without_extra_tools() {
        let reply = handle_request(&json!({ "id": 1, "method": "tools/list" })).expect("reply");
        let tools = reply["result"]["tools"].as_array().expect("tools");
        assert_eq!(tools.len(), 1);
        assert_eq!(tools[0]["name"], TOOL_NAME);
        assert!(
            tools[0]["description"]
                .as_str()
                .unwrap()
                .contains("inceleyici")
        );
        assert_eq!(
            tools[0]["inputSchema"]["required"],
            json!(["to", "message"])
        );
    }

    #[test]
    fn call_confirms_delivery_and_unknown_tool_is_an_error() {
        let call = |name: &str| {
            handle_request(&json!({ "id": 2, "method": "tools/call",
                "params": { "name": name, "arguments": { "to": "testci", "message": "x" } } }))
            .expect("reply")
        };
        assert_eq!(call(TOOL_NAME)["result"]["content"][0]["type"], "text");
        assert_ne!(call(TOOL_NAME)["result"]["isError"], true);
        assert_eq!(call("other")["result"]["isError"], true);
    }

    #[test]
    fn initialize_notification_and_unknown_method() {
        let init = handle_request(&json!({ "id": 0, "method": "initialize",
            "params": { "protocolVersion": "2025-06-18" } }))
        .expect("reply");
        assert_eq!(init["result"]["protocolVersion"], "2025-06-18");
        assert_eq!(init["result"]["serverInfo"]["name"], SERVER_NAME);
        assert_eq!(
            handle_request(&json!({ "method": "notifications/initialized" })),
            None
        );
        let unknown = handle_request(&json!({ "id": 3, "method": "prompts/list" })).expect("reply");
        assert_eq!(unknown["error"]["code"], METHOD_NOT_FOUND);
    }

    #[test]
    fn counts_claude_tool_use_blocks_for_the_messaging_tool() {
        let stream = [
            json!({ "type": "assistant", "message": { "content": [
                { "type": "text", "text": "send_message ile haber vereceğim" },
                { "type": "tool_use", "id": "t1", "name": "mcp__ekip__send_message", "input": {} },
                { "type": "tool_use", "id": "t2", "name": "Write", "input": {} }
            ]}}),
            json!({ "type": "system", "subtype": "init", "tools": ["mcp__ekip__send_message"] }),
        ];
        assert_eq!(tool_call_count(&stream), 1);
    }

    #[test]
    fn counts_codex_mcp_tool_call_items_once_per_call() {
        let item = json!({ "id": "item_11", "type": "mcp_tool_call", "server": "ekip",
            "tool": "send_message", "status": "failed" });
        let stream = [
            json!({ "type": "item.started", "item": item }),
            json!({ "type": "item.completed", "item": item }),
            json!({ "type": "item.completed", "item": { "id": "item_1", "type": "tool_call", "tool": "exec" } }),
            json!({ "type": "item.completed", "item": { "id": "item_2", "type": "mcp_tool_call",
                "server": "other", "tool": "send_message" } }),
        ];
        assert_eq!(tool_call_count(&stream), 1);
    }

    #[test]
    fn stream_without_a_call_counts_zero() {
        let stream = [
            json!({ "type": "item.completed", "item": { "type": "agent_message",
            "text": "incelemeyi başlatıyorum" } }),
        ];
        assert_eq!(tool_call_count(&stream), 0);
    }
}
