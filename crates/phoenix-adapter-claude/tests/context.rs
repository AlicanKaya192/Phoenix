//! What the CLI answers when it is asked what fills its context, as
//! `claude` 2.1.332 gave it.

use phoenix_adapter_claude::StreamTranslator;
use phoenix_protocol::{ContextItem, ContextPartKind, ContextUsage, EventKind};
use serde_json::{Value, json};

fn answer() -> Value {
    json!({ "type": "control_response", "response": {
        "subtype": "success", "request_id": "phoenix-context", "response": {
            "categories": [
                { "id": "system_prompt", "name": "System prompt", "tokens": 3879, "color": "x", "kind": "used" },
                { "id": "mcp_tools_deferred", "name": "MCP tools (deferred)", "tokens": 127_681, "kind": "deferred", "isDeferred": true },
                { "id": "autocompact_buffer", "name": "Autocompact buffer", "tokens": 33_000, "kind": "buffer" },
                { "id": "free_space", "name": "Free space", "tokens": 927_209, "kind": "free" },
            ],
            "totalTokens": 39_791, "maxTokens": 1_000_000, "rawMaxTokens": 1_000_000,
            "autoCompactThreshold": 967_000, "isAutoCompactEnabled": true,
            "memoryFiles": [{ "path": "C:/kod/CLAUDE.md", "type": "Project", "tokens": 1200 }],
            "mcpTools": [{ "name": "search", "serverName": "docs", "tokens": 310, "isLoaded": false }],
            "agents": [{ "agentType": "kasif", "source": "userSettings", "tokens": 90 }],
            "skills": { "totalSkills": 1, "tokens": 40,
                "skillFrontmatter": [{ "name": "pano", "source": "userSettings", "tokens": 40 }] },
        },
    }})
}

fn events(line: &Value) -> Vec<EventKind> {
    StreamTranslator::new()
        .translate(&line.to_string())
        .expect("it is no permission message")
}

#[test]
fn answer_tells_every_part_and_what_stands_behind_it() {
    let events = events(&answer());
    let [EventKind::ContextMeasured { context }] = events.as_slice() else {
        panic!("{events:?}");
    };

    let usage = ContextUsage {
        used_tokens: 39_791,
        window_tokens: 1_000_000,
    };
    assert_eq!(context.usage, usage);
    assert_eq!(context.compacts_at_tokens, Some(967_000));
    let parts: Vec<_> = context
        .parts
        .iter()
        .map(|part| (part.id.as_str(), part.tokens, part.kind))
        .collect();
    assert_eq!(
        parts,
        [
            ("system_prompt", 3879, ContextPartKind::Used),
            ("mcp_tools_deferred", 127_681, ContextPartKind::Deferred),
            ("autocompact_buffer", 33_000, ContextPartKind::Buffer),
            ("free_space", 927_209, ContextPartKind::Free),
        ]
    );
    let item = |name: &str, from: &str, tokens| {
        vec![ContextItem {
            name: name.to_owned(),
            from: Some(from.to_owned()),
            tokens,
        }]
    };
    let lists = context.lists.as_ref().expect("the lists come along");
    assert_eq!(lists.mcp_tools, item("search", "docs", 310));
    assert_eq!(
        lists.memory_files,
        item("C:/kod/CLAUDE.md", "Project", 1200)
    );
    assert_eq!(lists.agents, item("kasif", "userSettings", 90));
    assert_eq!(lists.skills, item("pano", "userSettings", 40));
}

#[test]
fn agent_that_does_not_sum_up_by_itself_has_no_point_where_it_does() {
    let mut line = answer();
    line["response"]["response"]["isAutoCompactEnabled"] = json!(false);

    let events = events(&line);

    let [EventKind::ContextMeasured { context }] = events.as_slice() else {
        panic!("{events:?}");
    };
    assert_eq!(context.compacts_at_tokens, None);
}

#[test]
fn other_answers_and_refusals_tell_nothing() {
    let mut other = answer();
    other["response"]["request_id"] = json!("1");
    let mut refused = answer();
    refused["response"]["subtype"] = json!("error");
    let mut unknown = answer();
    unknown["response"]["response"] = json!({ "text": "39k" });

    for line in [other, refused, unknown] {
        assert_eq!(events(&line), []);
    }
}

#[test]
fn boundary_tells_how_much_the_summing_up_took_off() {
    let line = json!({ "type": "system", "subtype": "compact_boundary", "compact_metadata":
        { "trigger": "manual", "pre_tokens": 36_973, "post_tokens": 8260 } });

    assert_eq!(
        events(&line),
        [EventKind::ContextCompacted {
            before_tokens: Some(36_973),
            after_tokens: Some(8260),
        }]
    );
}
