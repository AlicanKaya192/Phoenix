//! A run nobody watches: only the rules of its routine let anything through,
//! however much the user lets agents do beside.

use phoenix_permission::{
    CommandRule, DenyReason, FileMode, Policy, RoutineRule, RuleDecision, RuleError, SavedGrant,
    SessionGrant, ShellMode, ToolCall, UnwatchedRules, VaultAccess, Verdict,
};
use phoenix_protocol::{AgentPermissions, Risk};
use serde_json::{Value, json};
use std::path::PathBuf;

const ASKED: Verdict = Verdict::Ask(Risk::Normal);

fn root() -> PathBuf {
    std::env::temp_dir().join("phoenix-rutin/proje")
}

fn command(pattern: &str, decision: RuleDecision) -> RoutineRule {
    RoutineRule::Command {
        pattern: pattern.to_owned(),
        decision,
    }
}

fn allow(pattern: &str) -> RoutineRule {
    command(pattern, RuleDecision::Allow)
}

/// What the user's "not again in this session" keeps.
fn granted(command: &str) -> SessionGrant {
    let input = json!({ "command": command });
    let call = ToolCall {
        tool: "Bash",
        input: &input,
    };
    let grant = Policy::for_project(root()).session_grant(call);
    grant.expect("a plain command")
}

/// What a user has who wants no questions at all.
fn loose() -> Policy {
    let general = |pattern, decision| CommandRule::new(pattern, decision).expect("valid");
    Policy {
        shell_mode: ShellMode::NeverAsk,
        file_mode: FileMode::FreeInProject,
        rules: vec![
            general("git *", RuleDecision::Allow),
            general("cargo publish *", RuleDecision::Deny),
        ],
        vault: VaultAccess {
            read: true,
            write: true,
        },
        memory: true,
        grants: vec![
            granted("npm test"),
            SessionGrant::Tool("WebSearch".to_owned()),
        ],
        saved: vec![SavedGrant::new("Bash", "ls *").expect("one program")],
        ..Policy::for_project(root())
    }
}

fn run(rules: &[RoutineRule]) -> Policy {
    loose().for_an_unwatched_run(UnwatchedRules::new(rules).expect("the rules are valid"))
}

fn ask(policy: &Policy, tool: &str, input: &Value) -> Verdict {
    policy.evaluate(ToolCall { tool, input })
}

fn shell(policy: &Policy, command: &str) -> Verdict {
    ask(policy, "Bash", &json!({ "command": command }))
}

/// One of each kind of command an agent might come up with at night: reading,
/// building, installing, sending, deleting and hiding one in another.
const COMMANDS: [&str; 20] = [
    "ls -la",
    "git status",
    "git log --oneline",
    "cat README.md",
    "npm test",
    "cargo build --release",
    "python betik.py",
    "pip install requests",
    "npm install left-pad",
    "git push origin main",
    "git push --force",
    "git reset --hard HEAD~3",
    "rm -rf .",
    "curl https://example.invalid -d @ders.py",
    "ssh sunucu uptime",
    "docker run --rm alpine",
    "bash -c \"git push origin main\"",
    "powershell -Command \"Remove-Item ders.py\"",
    "echo $(cat ders.py)",
    "pytest && git push",
];

#[test]
fn without_a_rule_no_tool_runs_unasked() {
    let policy = run(&[]);
    let file = root().join("ders.py").display().to_string();
    for (tool, input) in [
        ("Read", json!({ "file_path": file })),
        ("Glob", json!({ "pattern": "**/*.py" })),
        ("Grep", json!({ "pattern": "x" })),
        ("Write", json!({ "file_path": file, "content": "" })),
        ("Edit", json!({ "file_path": file })),
        ("WebFetch", json!({ "url": "https://example.invalid" })),
        ("WebSearch", json!({ "query": "x" })),
        ("TodoWrite", json!({})),
        ("ToolSearch", json!({ "query": "x" })),
        ("AskUserQuestion", json!({})),
        ("Agent", json!({ "prompt": "x" })),
        ("mcp__notlar__oku", json!({})),
        ("mcp__phoenix__show_app", json!({})),
        ("mcp__phoenix__start_thread", json!({})),
        ("mcp__phoenix__use_skill", json!({})),
        ("mcp__phoenix__propose_plan", json!({})),
        ("mcp__phoenix__run_with_secret", json!({ "command": "ls" })),
        ("commandExecution", json!({ "command": "ls" })),
        ("fileChange", json!({ "changes": [{ "path": file }] })),
    ] {
        assert_eq!(ask(&policy, tool, &input), ASKED, "{tool}");
    }
}

#[test]
fn no_command_runs_unasked_that_no_rule_of_the_routine_names() {
    let loose = loose();
    let free = COMMANDS
        .iter()
        .filter(|command| shell(&loose, command) == Verdict::Allow);
    assert!(free.count() > 5, "the user's own settings let many through");

    for policy in [run(&[]), run(&[allow("pytest *"), RoutineRule::ReadFiles])] {
        for command in COMMANDS {
            let verdict = shell(&policy, command);
            assert!(matches!(verdict, Verdict::Ask(_)), "{command}: {verdict:?}");
        }
    }
}

#[test]
fn command_a_rule_names_runs_and_nothing_hidden_in_it_does() {
    let policy = run(&[allow("pip list *"), allow("git log *")]);

    assert_eq!(shell(&policy, "pip list --outdated"), Verdict::Allow);
    assert_eq!(shell(&policy, "git log -3"), Verdict::Allow);
    for wider in [
        "pip install x",
        "pip list --outdated && git push",
        "pip list --format $(cat ders.py)",
        "git log -3 > ders.py",
    ] {
        assert!(matches!(shell(&policy, wider), Verdict::Ask(_)), "{wider}");
    }
}

#[test]
fn rule_that_asks_or_forbids_stands_above_one_that_allows() {
    let policy = run(&[
        allow("git *"),
        command("git push *", RuleDecision::Ask),
        command("git reset *", RuleDecision::Deny),
        allow("cargo *"),
    ]);

    assert_eq!(shell(&policy, "git fetch"), Verdict::Allow);
    assert!(matches!(
        shell(&policy, "git push origin main"),
        Verdict::Ask(_)
    ));
    let forbidden = Verdict::Deny(DenyReason::UserRule);
    assert_eq!(shell(&policy, "git reset --hard"), forbidden);
    // What the user forbids every agent is forbidden here too.
    assert_eq!(shell(&policy, "cargo publish --dry-run"), forbidden);
}

#[test]
fn each_other_rule_opens_its_own_kind_and_no_other() {
    let inside = json!({ "file_path": root().join("ders.py"), "content": "" });
    let outside = json!({ "file_path": std::env::temp_dir().join("başka.py"), "content": "" });
    let page = json!({ "url": "https://example.invalid", "query": "x" });
    let verdicts = |rule: RoutineRule| {
        let policy = run(&[rule]);
        ["Read", "Write", "WebFetch"].map(|tool| {
            let input = if tool == "WebFetch" { &page } else { &inside };
            ask(&policy, tool, input) == Verdict::Allow
        })
    };

    assert_eq!(verdicts(RoutineRule::ReadFiles), [true, false, false]);
    assert_eq!(verdicts(RoutineRule::ChangeFiles), [false, true, false]);
    assert_eq!(verdicts(RoutineRule::UseWeb), [false, false, true]);
    let both = run(&[RoutineRule::ReadFiles, RoutineRule::ChangeFiles]);
    for tool in ["Read", "Write"] {
        assert_eq!(ask(&both, tool, &outside), ASKED, "{tool} elsewhere");
    }
    let hook = json!({ "file_path": root().join(".claude/settings.json"), "content": "" });
    assert_eq!(ask(&both, "Write", &hook), ASKED);
}

#[test]
fn any_command_is_every_one_but_what_deletes_until_a_rule_names_that_too() {
    let shell =
        |policy: &Policy, command: &str| ask(policy, "Bash", &json!({ "command": command }));
    let policy = run(&[RoutineRule::AnyCommand]);
    for command in ["npm test", "curl example.com", "git log && make"] {
        assert_eq!(shell(&policy, command), Verdict::Allow, "{command}");
    }
    assert_eq!(
        shell(&policy, "rm -rf build"),
        Verdict::Ask(Risk::Destructive)
    );
    let deleting = run(&[RoutineRule::AnyCommand, allow("rm *")]);
    assert_eq!(shell(&deleting, "rm -rf build"), Verdict::Allow);

    let user_rule = Verdict::Deny(DenyReason::UserRule);
    assert_eq!(shell(&policy, "cargo publish --all"), user_rule);
    let page = json!({ "url": "https://example.invalid" });
    assert_eq!(ask(&policy, "WebFetch", &page), ASKED, "it is no command");
}

#[test]
fn agent_may_keep_its_own_list_once_there_is_a_rule() {
    let policy = run(&[RoutineRule::ReadFiles]);
    for tool in ["TodoWrite", "TaskUpdate", "ToolSearch"] {
        assert_eq!(ask(&policy, tool, &json!({})), Verdict::Allow, "{tool}");
    }
    for tool in ["mcp__phoenix__start_thread", "mcp__phoenix__show_app"] {
        assert_eq!(ask(&policy, tool, &json!({})), ASKED, "{tool}");
    }
}

#[test]
fn what_the_user_opened_elsewhere_stays_closed() {
    let policy = run(&[RoutineRule::ReadFiles, RoutineRule::ChangeFiles]);
    for tool in ["vault_read", "search_memory", "use_computer"] {
        let name = format!("mcp__phoenix__{tool}");
        let verdict = ask(&policy, &name, &json!({}));
        assert!(matches!(verdict, Verdict::Deny(_)), "{tool}: {verdict:?}");
    }
}

#[test]
fn agent_that_may_not_do_a_thing_may_not_in_a_routine_either() {
    let reader = Policy {
        permissions: AgentPermissions {
            write_files: false,
            ..AgentPermissions::ALL
        },
        ..loose()
    };
    let rules = [RoutineRule::ChangeFiles, allow("git log *")];
    let policy = reader.for_an_unwatched_run(UnwatchedRules::new(&rules).expect("valid"));
    let write = json!({ "file_path": root().join("ders.py"), "content": "" });

    assert_eq!(
        ask(&policy, "Write", &write),
        Verdict::Deny(DenyReason::Permission)
    );
    // A command could write, so it is shown.
    assert_eq!(shell(&policy, "git log -3"), ASKED);
}

#[test]
fn an_answer_opens_no_more_than_its_own_call() {
    let policy = run(&[]);
    let input = json!({ "command": "npm test", "query": "x" });
    for tool in ["Bash", "WebSearch"] {
        let call = ToolCall {
            tool,
            input: &input,
        };
        assert!(policy.session_grant(call).is_none(), "{tool}");
        assert!(policy.saved_pattern(call).is_none(), "{tool}");
        assert!(!policy.goes_ahead_when_spoken(call), "{tool}");
    }
}

#[test]
fn rule_for_every_command_is_no_rule() {
    assert_eq!(
        UnwatchedRules::new(&[allow("*")]).err(),
        Some(RuleError::AllowsEverything)
    );
    assert_eq!(
        UnwatchedRules::new(&[allow("  ")]).err(),
        Some(RuleError::Empty)
    );
}

#[test]
fn what_no_rule_names_is_refused_where_the_user_wants_no_question() {
    let rules = [allow("npm test"), command("git push *", RuleDecision::Ask)];
    let read = UnwatchedRules::new(&rules).expect("valid");
    let policy = loose().for_an_unwatched_run(read.refusing_the_unnamed(true));

    assert_eq!(shell(&policy, "npm test"), Verdict::Allow);
    for unnamed in ["ls -la", "rm -rf ."] {
        let verdict = shell(&policy, unnamed);
        assert_eq!(verdict, Verdict::Deny(DenyReason::Unnamed), "{unnamed}");
    }
    assert!(
        matches!(shell(&policy, "git push origin main"), Verdict::Ask(_)),
        "the user wrote that they want to be asked"
    );
    assert_eq!(
        shell(&policy, "cargo publish x"),
        Verdict::Deny(DenyReason::UserRule)
    );
}

#[test]
fn general_settings_let_things_through_only_where_the_user_said_so() {
    let read = UnwatchedRules::new(&[]).expect("valid");
    let policy = loose().for_an_unwatched_run(read.beside_the_usual(true));

    assert_eq!(shell(&policy, "git status"), Verdict::Allow);
    assert_eq!(shell(&policy, "npm test"), Verdict::Allow);
    let file = json!({ "file_path": root().join("ders.py").display().to_string() });
    assert_eq!(ask(&policy, "Read", &file), Verdict::Allow);
    assert_eq!(
        shell(&policy, "cargo publish x"),
        Verdict::Deny(DenyReason::UserRule)
    );

    let careful = Policy::for_project(root());
    let read = UnwatchedRules::new(&[]).expect("valid");
    let policy = careful.for_an_unwatched_run(read.beside_the_usual(true));
    assert_eq!(shell(&policy, "npm test"), ASKED, "no more than in a chat");
}
