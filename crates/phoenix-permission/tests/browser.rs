//! What may be done in the agent's own browser, by what the core knows of
//! the page.

use phoenix_permission::{
    BROWSER_TOOL, BrowserGate, DenyReason, PlanGate, Policy, ShellMode, ToolCall, UnwatchedRules,
    Verdict,
};
use phoenix_protocol::{AgentPermissions, Risk, RoutineRule};
use serde_json::json;

fn policy(browser: BrowserGate) -> Policy {
    Policy {
        browser,
        ..Policy::for_project("/kod/proje")
    }
}

fn verdict(policy: &Policy) -> Verdict {
    let input = json!({ "action": "click", "mark": 1 });
    let call = ToolCall {
        tool: BROWSER_TOOL,
        input: &input,
    };
    assert!(policy.session_grant(call).is_none(), "no yes may last");
    policy.evaluate(call)
}

#[test]
fn step_is_decided_by_the_site_and_what_stands_there() {
    for (gate, wanted) in [
        (BrowserGate::Closed, Verdict::Deny(DenyReason::Browser)),
        (
            BrowserGate::SecretField,
            Verdict::Deny(DenyReason::SecretField),
        ),
        (BrowserGate::Free, Verdict::Allow),
        (BrowserGate::Asks(Risk::Normal), Verdict::Ask(Risk::Normal)),
        (
            BrowserGate::Asks(Risk::Destructive),
            Verdict::Ask(Risk::Destructive),
        ),
    ] {
        assert_eq!(verdict(&policy(gate)), wanted, "{gate:?}");
        let asks_nothing = Policy {
            shell_mode: ShellMode::NeverAsk,
            ..policy(gate)
        };
        assert_eq!(
            verdict(&asks_nothing),
            wanted,
            "no setting skips a new site"
        );
    }
    let new = Policy::for_project("/kod/proje");
    assert_eq!(verdict(&new), Verdict::Deny(DenyReason::Browser));
}

#[test]
fn free_step_is_refused_without_the_web_without_a_plan_and_where_nobody_watches() {
    let without_web = Policy {
        permissions: AgentPermissions {
            use_web: false,
            ..AgentPermissions::ALL
        },
        ..policy(BrowserGate::Free)
    };
    let without_a_plan = Policy {
        plan: PlanGate::Closed,
        ..policy(BrowserGate::Free)
    };
    let rules = UnwatchedRules::new(&[RoutineRule::UseWeb]).expect("valid");
    let unwatched = policy(BrowserGate::Free).for_an_unwatched_run(rules);

    assert_eq!(verdict(&without_web), Verdict::Deny(DenyReason::Permission));
    assert_eq!(verdict(&without_a_plan), Verdict::Deny(DenyReason::NoPlan));
    assert_eq!(verdict(&unwatched), Verdict::Deny(DenyReason::Browser));
}
