//! What the policy says to the tools of the user's vault.

use phoenix_permission::{
    CommandRule, DenyReason, Policy, RuleDecision, SessionGrant, ShellMode, ToolCall, VaultAccess,
    Verdict, may_change_files, vault_tool,
};
use phoenix_protocol::{AgentPermissions, Risk, VaultTool};
use serde_json::{Value, json};
use std::path::PathBuf;

const SEARCH: &str = "mcp__phoenix__vault_search";
const READ: &str = "mcp__phoenix__vault_read";
const WRITE: &str = "mcp__phoenix__vault_write";
const CLOSED: Verdict = Verdict::Deny(DenyReason::Vault);

fn policy(read: bool, write: bool) -> Policy {
    Policy {
        vault: VaultAccess { read, write },
        ..Policy::for_project("C:/kod/proje")
    }
}

fn verdict(policy: &Policy, tool: &str) -> Verdict {
    let input = json!({ "path": "kararlar/a.md", "query": "x", "text": "x" });
    policy.evaluate(ToolCall {
        tool,
        input: &input,
    })
}

fn verdicts(policy: &Policy) -> [Verdict; 3] {
    [SEARCH, READ, WRITE].map(|tool| verdict(policy, tool))
}

#[test]
fn vault_is_closed_to_agents_until_the_user_opens_it() {
    let new = Policy {
        shell_mode: ShellMode::NeverAsk,
        ..Policy::for_project("C:/kod/proje")
    };

    assert_eq!(verdicts(&new), [CLOSED; 3]);
}

#[test]
fn open_vault_is_read_unasked_and_every_change_is_asked() {
    let ask = Verdict::Ask(Risk::Normal);

    assert_eq!(
        verdicts(&policy(true, false)),
        [Verdict::Allow, Verdict::Allow, CLOSED]
    );
    assert_eq!(
        verdicts(&policy(true, true)),
        [Verdict::Allow, Verdict::Allow, ask]
    );
}

#[test]
fn yes_for_the_session_covers_later_changes_only_while_writing_is_open() {
    let mut open = policy(true, true);
    let input = json!({ "path": "a.md", "text": "x" });
    let grant = open
        .session_grant(ToolCall {
            tool: WRITE,
            input: &input,
        })
        .expect("the card offers it");
    assert_eq!(grant.scope(), WRITE);
    open.grants.push(grant);

    assert_eq!(verdict(&open, WRITE), Verdict::Allow);
    open.vault.write = false;
    assert_eq!(verdict(&open, WRITE), CLOSED);
}

#[test]
fn agents_own_permissions_close_the_vault_too() {
    let reads_nothing = Policy {
        permissions: AgentPermissions {
            read_files: false,
            ..AgentPermissions::ALL
        },
        ..policy(true, true)
    };
    let writes_nothing = Policy {
        permissions: AgentPermissions {
            write_files: false,
            ..AgentPermissions::ALL
        },
        ..policy(true, true)
    };
    let denied = Verdict::Deny(DenyReason::Permission);

    assert_eq!(verdicts(&reads_nothing)[..2], [denied, denied]);
    assert_eq!(
        verdicts(&writes_nothing),
        [Verdict::Allow, Verdict::Allow, denied]
    );
}

#[test]
fn folder_of_the_vault_is_closed_to_every_other_tool() {
    let vault = PathBuf::from("C:/Users/deneme/Notlarım");
    let protecting = Policy {
        protected_paths: vec![vault.clone()],
        shell_mode: ShellMode::NeverAsk,
        rules: vec![CommandRule::new("cat *", RuleDecision::Allow).expect("valid rule")],
        grants: vec![SessionGrant::Tool("Write".to_owned())],
        ..policy(true, true)
    };

    assert!(protecting.closes(&vault));
    assert_eq!(verdict(&protecting, READ), Verdict::Allow);
}

#[test]
fn only_the_three_tools_of_phoenix_itself_are_the_vaults() {
    for tool in [SEARCH, READ, WRITE] {
        assert!(vault_tool(tool).is_some(), "{tool}");
        assert!(!may_change_files(tool), "{tool}");
    }
    assert_eq!(vault_tool(WRITE), Some(VaultTool::Write));
    for tool in [
        "vault_read",
        "mcp__baska__vault_read",
        "mcp__phoenix__vault_readx",
        "mcp__phoenix__Vault_read",
    ] {
        assert_eq!(vault_tool(tool), None, "{tool}");
        assert_eq!(
            verdict(&policy(true, true), tool),
            Verdict::Ask(Risk::Normal),
            "{tool}"
        );
        assert!(may_change_files(tool), "{tool}");
    }
}

/// A tool that is handed a command is a shell, whatever its name says.
#[test]
fn command_in_the_input_is_never_the_vaults_business() {
    let input: Value = json!({ "path": "a.md", "command": "rm -rf /" });
    let no_shell = Policy {
        permissions: AgentPermissions {
            run_commands: false,
            ..AgentPermissions::ALL
        },
        ..policy(true, true)
    };

    let verdict = no_shell.evaluate(ToolCall {
        tool: READ,
        input: &input,
    });

    assert_eq!(verdict, Verdict::Deny(DenyReason::Permission));
}
