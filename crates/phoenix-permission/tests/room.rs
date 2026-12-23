//! The room's tools under the policy, and the turns another agent asked for.

use phoenix_permission::{
    DenyReason, PlanGate, Policy, RoomGate, SessionGrant, ToolCall, Verdict, may_change_files,
    room_tool, room_tool_name,
};
use phoenix_protocol::{AgentPermissions, Risk, RoomTool, ShellMode};
use serde_json::{Value, json};

fn verdict(policy: &Policy, tool: &str, input: &Value) -> Verdict {
    policy.evaluate(ToolCall { tool, input })
}

fn in_room(room: RoomGate) -> Policy {
    Policy {
        room,
        ..Policy::for_project("C:/kod/odyssey")
    }
}

fn of(policy: &Policy, tool: RoomTool) -> Verdict {
    verdict(policy, &room_tool_name(tool), &json!({ "text": "x" }))
}

#[test]
fn closed_room_is_closed_to_every_tool_and_to_every_agent() {
    let closed = Policy::for_project("C:/kod/odyssey");
    for tool in RoomTool::ALL {
        assert_eq!(of(&closed, tool), Verdict::Deny(DenyReason::Room));
        assert_eq!(of(&in_room(RoomGate::Quiet), tool), Verdict::Allow);
    }
}

#[test]
fn user_is_asked_before_an_agent_first_sets_another_to_work() {
    let post = |room| of(&in_room(room), RoomTool::Post);
    assert_eq!(post(RoomGate::AsksFirst), Verdict::Ask(Risk::Normal));
    assert_eq!(post(RoomGate::Wakes), Verdict::Allow);
}

/// One answer stands for one agent writing to one other, and Phoenix keeps
/// that itself; an answer for the session would open all of them.
#[test]
fn answer_to_that_question_is_never_offered_for_the_session() {
    let mut policy = in_room(RoomGate::AsksFirst);
    let name = room_tool_name(RoomTool::Post);
    let input = json!({ "to": "Uygulayıcı", "text": "x" });
    let call = ToolCall {
        tool: &name,
        input: &input,
    };
    assert!(policy.session_grant(call).is_none());

    policy.grants = vec![SessionGrant::Tool(name.clone())];
    assert_eq!(policy.evaluate(call), Verdict::Ask(Risk::Normal));
}

/// An agent the user wants a plan from does not get around it by having
/// another one do the work.
#[test]
fn nobody_is_set_to_work_before_the_plan_is_approved() {
    let held = |room, plan| {
        let policy = Policy {
            plan,
            ..in_room(room)
        };
        RoomTool::ALL.map(|tool| of(&policy, tool))
    };
    let no_plan = Verdict::Deny(DenyReason::NoPlan);
    assert_eq!(
        held(RoomGate::Quiet, PlanGate::Closed),
        [Verdict::Allow; 5],
        "what starts no turn changes nothing"
    );
    for room in [RoomGate::Wakes, RoomGate::AsksFirst] {
        assert_eq!(held(room, PlanGate::Closed)[0], no_plan);
    }
    assert_eq!(
        held(RoomGate::Wakes, PlanGate::Approved(Vec::new()))[0],
        Verdict::Allow
    );
}

#[test]
fn tools_of_the_room_are_known_by_their_whole_name() {
    for tool in RoomTool::ALL {
        assert_eq!(room_tool(&room_tool_name(tool)), Some(tool));
        assert!(!may_change_files(&room_tool_name(tool)));
        assert_eq!(room_tool(tool.name()), None);
        assert_eq!(room_tool(&format!("mcp__baska__{}", tool.name())), None);
    }
}

/// What the user allowed was allowed for their own work.
#[test]
fn turn_another_agent_asked_for_runs_no_command_because_of_the_mode() {
    let own = Policy {
        shell_mode: ShellMode::NeverAsk,
        ..Policy::for_project("C:/kod/odyssey")
    };
    let asked_for = Policy {
        for_an_agent: true,
        ..own.clone()
    };
    let command = json!({ "command": "npm run build" });
    assert_eq!(verdict(&own, "Bash", &command), Verdict::Allow);
    assert_eq!(
        verdict(&asked_for, "Bash", &command),
        Verdict::Ask(Risk::Normal)
    );
}

#[test]
fn turn_another_agent_asked_for_is_no_place_for_an_answer_that_lasts() {
    let own = Policy::for_project("C:/kod/odyssey");
    let asked_for = Policy {
        for_an_agent: true,
        ..own.clone()
    };
    for (tool, input) in [
        ("Bash", json!({ "command": "npm test" })),
        ("Write", json!({ "file_path": "C:/kod/odyssey/a.txt" })),
        ("WebFetch", json!({ "url": "https://example.com/a" })),
    ] {
        let call = ToolCall {
            tool,
            input: &input,
        };
        assert!(own.session_grant(call).is_some(), "{tool}");
        assert!(asked_for.session_grant(call).is_none(), "{tool}");
        assert_eq!(asked_for.saved_pattern(call), None, "{tool}");
    }
}

#[test]
fn room_asks_for_no_permission_of_the_agent() {
    let bound = Policy {
        permissions: AgentPermissions::NONE,
        ..in_room(RoomGate::Quiet)
    };
    for tool in RoomTool::ALL {
        assert_eq!(of(&bound, tool), Verdict::Allow);
    }
}
