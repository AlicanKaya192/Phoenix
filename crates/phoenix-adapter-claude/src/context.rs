//! Asks the CLI what fills its context. The answer comes in its stream; no
//! model is asked for it.

use phoenix_protocol::{
    ContextBreakdown, ContextItem, ContextLists, ContextPart, ContextPartKind, ContextUsage,
    EventKind,
};
use serde_json::{Value, json};

/// Phoenix's only question to a running session, so one id does for all.
const REQUEST_ID: &str = "phoenix-context";
/// A list is for looking at; what is behind its end counts in the part.
const LONGEST_LIST: usize = 300;

/// `summary` goes by the CLI's own estimates; `full` would ask the model's
/// server to count.
pub(crate) fn request() -> Value {
    json!({
        "type": "control_request",
        "request_id": REQUEST_ID,
        "request": { "subtype": "get_context_usage", "detail": "summary" },
    })
}

/// `None` for the answer to anything else, and for one that is not understood.
pub(crate) fn measured(message: &Value) -> Option<EventKind> {
    let answer = &message["response"];
    if answer["request_id"] != REQUEST_ID || answer["subtype"] != "success" {
        return None;
    }
    let told = &answer["response"];
    let usage = ContextUsage {
        used_tokens: told["totalTokens"].as_u64()?,
        window_tokens: told["rawMaxTokens"]
            .as_u64()
            .or_else(|| told["maxTokens"].as_u64())?,
    };
    let parts = told["categories"].as_array()?;
    let compacts = told["isAutoCompactEnabled"] == true;
    let context = ContextBreakdown {
        usage,
        compacts_at_tokens: told["autoCompactThreshold"].as_u64().filter(|_| compacts),
        parts: parts.iter().filter_map(part).collect(),
        lists: Some(ContextLists {
            mcp_tools: list(&told["mcpTools"], "name", "serverName"),
            memory_files: list(&told["memoryFiles"], "path", "type"),
            agents: list(&told["agents"], "agentType", "source"),
            skills: list(&told["skills"]["skillFrontmatter"], "name", "source"),
        }),
    };
    Some(EventKind::ContextMeasured { context })
}

fn part(told: &Value) -> Option<ContextPart> {
    let id = told["id"].as_str().or_else(|| told["name"].as_str())?;
    let kind = match told["kind"].as_str() {
        Some("deferred") => ContextPartKind::Deferred,
        Some("buffer") => ContextPartKind::Buffer,
        Some("free") => ContextPartKind::Free,
        _ => ContextPartKind::Used,
    };
    Some(ContextPart {
        id: id.to_owned(),
        name: told["name"].as_str().unwrap_or(id).to_owned(),
        tokens: told["tokens"].as_u64()?,
        kind,
    })
}

fn list(told: &Value, name: &str, from: &str) -> Vec<ContextItem> {
    let items = told.as_array().into_iter().flatten();
    items
        .filter_map(|item| {
            Some(ContextItem {
                name: item[name].as_str()?.to_owned(),
                from: item[from].as_str().map(str::to_owned),
                tokens: item["tokens"].as_u64()?,
            })
        })
        .take(LONGEST_LIST)
        .collect()
}
