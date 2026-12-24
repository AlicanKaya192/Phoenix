//! What may be done in the windows of other programs, by what the core
//! found on the screen.

use phoenix_permission::{
    COMPUTER_TOOL, ComputerGate, DenyReason, PlanGate, Policy, ToolCall, Verdict,
};
use phoenix_protocol::{AgentPermissions, Risk};
use serde_json::json;

fn policy(computer: ComputerGate) -> Policy {
    Policy {
        computer,
        ..Policy::for_project("/kod/proje")
    }
}

fn verdict(policy: &Policy) -> Verdict {
    let input = json!({ "action": "click", "app": "notepad", "x": 1, "y": 1 });
    let call = ToolCall {
        tool: COMPUTER_TOOL,
        input: &input,
    };
    assert!(policy.session_grant(call).is_none(), "no yes may last");
    policy.evaluate(call)
}

#[test]
fn step_is_decided_by_what_is_open_and_what_stands_there() {
    for (gate, wanted) in [
        (ComputerGate::Closed, Verdict::Deny(DenyReason::Computer)),
        (
            ComputerGate::NotOpened,
            Verdict::Deny(DenyReason::ProgramClosed),
        ),
        (
            ComputerGate::Password,
            Verdict::Deny(DenyReason::PasswordField),
        ),
        (
            ComputerGate::OnlyShown,
            Verdict::Deny(DenyReason::OnlyShown),
        ),
        (ComputerGate::Free, Verdict::Allow),
        (ComputerGate::Asks(Risk::Normal), Verdict::Ask(Risk::Normal)),
        (
            ComputerGate::Asks(Risk::Destructive),
            Verdict::Ask(Risk::Destructive),
        ),
    ] {
        assert_eq!(verdict(&policy(gate)), wanted, "{gate:?}");
    }
    assert_eq!(
        verdict(&Policy::for_project("/kod/proje")),
        Verdict::Deny(DenyReason::Computer)
    );
}

/// Each would open a way around what holds for commands and files.
#[test]
fn free_step_is_refused_for_another_agent_without_a_plan_and_without_commands() {
    let for_an_agent = Policy {
        for_an_agent: true,
        ..policy(ComputerGate::Free)
    };
    let without_a_plan = Policy {
        plan: PlanGate::Closed,
        ..policy(ComputerGate::Free)
    };
    let without_commands = Policy {
        permissions: AgentPermissions {
            run_commands: false,
            ..policy(ComputerGate::Free).permissions
        },
        ..policy(ComputerGate::Free)
    };

    assert_eq!(verdict(&for_an_agent), Verdict::Deny(DenyReason::Computer));
    assert_eq!(verdict(&without_a_plan), Verdict::Deny(DenyReason::NoPlan));
    assert_eq!(
        verdict(&without_commands),
        Verdict::Deny(DenyReason::Permission)
    );
}
