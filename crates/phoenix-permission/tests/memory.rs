//! The tools for the project's memory at the policy.

use phoenix_permission::{
    DenyReason, PlanGate, Policy, ToolCall, Verdict, may_change_files, memory_tool,
    memory_tool_name,
};
use phoenix_protocol::{AgentPermissions, MemoryTool, ShellMode};
use serde_json::{Value, json};

fn call(tool: MemoryTool) -> (String, Value) {
    let input = match tool {
        MemoryTool::Propose => json!({ "text": "Testler pytest ile çalışır." }),
        MemoryTool::Search | MemoryTool::AskPast => json!({ "query": "test" }),
    };
    (memory_tool_name(tool), input)
}

fn verdict(policy: &Policy, tool: MemoryTool) -> Verdict {
    let (tool, input) = call(tool);
    policy.evaluate(ToolCall {
        tool: &tool,
        input: &input,
    })
}

#[test]
fn memory_is_closed_until_the_user_opens_it_whatever_the_mode() {
    let closed = Policy {
        shell_mode: ShellMode::NeverAsk,
        ..Policy::for_project("C:/kod")
    };
    let open = Policy {
        memory: true,
        ..Policy::for_project("C:/kod")
    };

    for tool in MemoryTool::ALL {
        assert_eq!(
            verdict(&closed, tool),
            Verdict::Deny(DenyReason::Memory),
            "{tool:?}"
        );
        assert_eq!(verdict(&open, tool), Verdict::Allow, "{tool:?}");
    }
}

#[test]
fn agent_that_may_not_read_files_looks_through_no_memory() {
    let blind = Policy {
        memory: true,
        permissions: AgentPermissions {
            read_files: false,
            ..AgentPermissions::ALL
        },
        ..Policy::for_project("C:/kod")
    };

    for tool in [MemoryTool::Search, MemoryTool::AskPast] {
        assert_eq!(verdict(&blind, tool), Verdict::Deny(DenyReason::Permission));
    }
    assert_eq!(verdict(&blind, MemoryTool::Propose), Verdict::Allow);
}

/// A proposal changes nothing until the user agrees, so no plan holds it.
#[test]
fn plan_holds_neither_tool_back() {
    let planned = Policy {
        memory: true,
        plan: PlanGate::Closed,
        ..Policy::for_project("C:/kod")
    };

    for tool in MemoryTool::ALL {
        assert_eq!(verdict(&planned, tool), Verdict::Allow, "{tool:?}");
    }
}

#[test]
fn only_phoenixs_own_tools_are_the_memorys() {
    for tool in MemoryTool::ALL {
        assert_eq!(memory_tool(&memory_tool_name(tool)), Some(tool));
        assert!(!may_change_files(&memory_tool_name(tool)));
        assert_eq!(memory_tool(tool.name()), None);
        assert_eq!(memory_tool(&format!("mcp__baska__{}", tool.name())), None);
    }
}
