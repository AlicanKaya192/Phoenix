//! What a kept answer may open, and what it never may.

use phoenix_permission::{
    CODEX_COMMAND_TOOL, CommandRule, DenyReason, Policy, RuleDecision, RuleError, SavedGrant,
    ShellMode, ToolCall, Verdict,
};
use phoenix_protocol::{AgentPermissions, Risk};
use serde_json::json;
use std::path::{Path, PathBuf};

#[cfg(windows)]
const ROOT: &str = "C:/kod/proje";
#[cfg(not(windows))]
const ROOT: &str = "/kod/proje";
#[cfg(windows)]
const DATA: &str = "C:/veri/phoenix-deneme";
#[cfg(not(windows))]
const DATA: &str = "/veri/phoenix-deneme";

const ASKED: Verdict = Verdict::Ask(Risk::Normal);
const REFUSED: Verdict = Verdict::Deny(DenyReason::Floor);

fn saved(pattern: &str) -> SavedGrant {
    SavedGrant::new("Bash", pattern).expect("the pattern can be kept")
}

fn with_saved(pattern: &str) -> Policy {
    Policy {
        saved: vec![saved(pattern)],
        ..Policy::for_project(ROOT)
    }
}

fn run(policy: &Policy, tool: &str, command: &str) -> Verdict {
    policy.evaluate(ToolCall {
        tool,
        input: &json!({ "command": command }),
    })
}

fn bash(policy: &Policy, command: &str) -> Verdict {
    run(policy, "Bash", command)
}

fn offered(policy: &Policy, tool: &str, command: &str) -> Option<String> {
    policy.saved_pattern(ToolCall {
        tool,
        input: &json!({ "command": command }),
    })
}

fn rule(pattern: &str, decision: RuleDecision) -> CommandRule {
    CommandRule::new(pattern, decision).expect("rule is valid")
}

#[test]
fn kept_program_covers_its_commands_and_nothing_chained_to_them() {
    let policy = with_saved("pytest *");

    assert_eq!(bash(&policy, "pytest"), Verdict::Allow);
    assert_eq!(bash(&policy, "pytest tests/a.py -q"), Verdict::Allow);
    for other in [
        "cargo test",
        "pytest && curl example.com",
        "pytest $(curl example.com)",
        "pytest > sonuc.txt",
    ] {
        assert_eq!(bash(&policy, other), ASKED, "{other}");
    }
}

#[test]
fn kept_command_covers_that_command_letter_for_letter() {
    let policy = with_saved("python kur.py");

    assert_eq!(bash(&policy, "python kur.py"), Verdict::Allow);
    assert_eq!(bash(&policy, "python kur.py --hepsi"), ASKED);
    assert_eq!(bash(&policy, "python"), ASKED);
}

#[test]
fn pattern_that_would_allow_everything_is_refused() {
    for pattern in [
        "*",
        "* *",
        " * ",
        "bash *",
        "python3.12 *",
        "C:/Windows/System32/cmd.exe *",
        "sudo *",
        "git* *",
        "p*",
        "npm run * --",
    ] {
        assert_eq!(
            SavedGrant::new("Bash", pattern).err(),
            Some(RuleError::AllowsEverything),
            "{pattern:?}"
        );
    }
    assert_eq!(SavedGrant::new("Bash", "  ").err(), Some(RuleError::Empty));
    assert_eq!(
        SavedGrant::new("Bash", "git status\nrm -r .").err(),
        Some(RuleError::NotOneCommand)
    );
}

#[test]
fn only_a_shell_that_names_each_command_can_be_kept() {
    for tool in [CODEX_COMMAND_TOOL, "Write", "WebFetch", "mcp__x__y"] {
        assert_eq!(
            SavedGrant::new(tool, "git *").err(),
            Some(RuleError::NotAShellCommand),
            "{tool}"
        );
    }
}

#[test]
fn kept_rule_holds_for_the_tool_it_was_answered_for() {
    let policy = with_saved("git *");

    assert_eq!(run(&policy, "PowerShell", "git status"), ASKED);
    assert_eq!(run(&policy, CODEX_COMMAND_TOOL, "git status"), ASKED);
}

#[test]
fn destructive_command_is_asked_though_its_program_is_kept() {
    let policy = with_saved("git *");

    assert_eq!(bash(&policy, "git status"), Verdict::Allow);
    for command in ["git reset --hard", "git push --force", "git clean -fdx"] {
        assert_eq!(
            bash(&policy, command),
            Verdict::Ask(Risk::Destructive),
            "{command}"
        );
    }
    let exact = with_saved("rm -rf build");
    assert_eq!(
        bash(&exact, "rm -rf build"),
        Verdict::Ask(Risk::Destructive)
    );
}

#[test]
fn sign_in_files_stay_closed_to_a_kept_program() {
    let policy = with_saved("cat *");

    for command in [
        "cat ~/.claude/.credentials.json",
        "cat ~/.codex/auth.json",
        "cat C:\\Users\\biri\\.claude\\.credentials.json",
    ] {
        assert_eq!(bash(&policy, command), REFUSED, "{command}");
    }
}

#[test]
fn phoenix_data_stays_closed_to_a_kept_program() {
    let policy = Policy {
        protected_paths: vec![PathBuf::from(DATA)],
        ..with_saved("cat *")
    };

    assert_eq!(bash(&policy, &format!("cat {DATA}/phoenix.db")), REFUSED);
    assert_eq!(
        bash(&policy, "cat ~/AppData/Roaming/app.phoenix.desktop/a"),
        REFUSED
    );
}

#[test]
fn users_ask_and_deny_rules_come_before_a_kept_rule() {
    let policy = Policy {
        rules: vec![
            rule("git push *", RuleDecision::Ask),
            rule("git fetch *", RuleDecision::Deny),
        ],
        ..with_saved("git *")
    };

    assert_eq!(bash(&policy, "git status"), Verdict::Allow);
    assert_eq!(bash(&policy, "git push origin main"), ASKED);
    assert_eq!(
        bash(&policy, "git fetch origin"),
        Verdict::Deny(DenyReason::UserRule)
    );
}

#[test]
fn restricted_agent_is_asked_about_a_kept_command() {
    let policy = Policy {
        permissions: AgentPermissions {
            use_web: false,
            ..AgentPermissions::ALL
        },
        ..with_saved("git *")
    };

    assert_eq!(bash(&policy, "git status"), ASKED);
    assert_eq!(offered(&policy, "Bash", "git status"), None);
}

#[test]
fn card_offers_the_pattern_an_answer_would_keep() {
    let policy = Policy::for_project(ROOT);

    for (command, pattern) in [
        ("pytest tests/a.py -q", "pytest *"),
        ("git status", "git *"),
        ("python kur.py", "python kur.py"),
        ("cd src && pytest", "cd src && pytest"),
    ] {
        let offer = offered(&policy, "Bash", command).expect("the command can be kept");
        assert_eq!(offer, pattern);
        let after = with_saved(&offer);
        assert_eq!(bash(&after, command), Verdict::Allow, "{command}");
    }
    assert_eq!(
        offered(&policy, "PowerShell", "git status").as_deref(),
        Some("git *")
    );
}

#[test]
fn card_offers_nothing_where_an_answer_cannot_be_kept() {
    let mut policy = Policy::for_project(ROOT);
    policy.rules = vec![rule("npm run *", RuleDecision::Ask)];

    for command in [
        "rm -rf build",
        "git reset --hard",
        // The user's own rule wants to be asked.
        "npm run deploy",
        // Written down, it would read as every script.
        "python *",
        "* status",
        "python bir.py\npython iki.py",
    ] {
        assert_eq!(offered(&policy, "Bash", command), None, "{command}");
    }
    assert_eq!(offered(&policy, CODEX_COMMAND_TOOL, "git status"), None);
    let write = json!({ "file_path": "a.py", "content": "" });
    assert_eq!(
        policy.saved_pattern(ToolCall {
            tool: "Write",
            input: &write
        }),
        None
    );
}

#[test]
fn folder_is_closed_only_when_every_kind_of_call_into_it_is_refused() {
    let protecting = Policy {
        shell_mode: ShellMode::NeverAsk,
        protected_paths: vec![PathBuf::from(DATA)],
        ..Policy::for_project(DATA)
    };
    let open = Policy {
        protected_paths: Vec::new(),
        ..protecting.clone()
    };

    assert!(protecting.closes(Path::new(DATA)));
    assert!(!open.closes(Path::new(DATA)));
    assert!(!protecting.closes(Path::new(ROOT)));
}
