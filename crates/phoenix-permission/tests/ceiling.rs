//! What the policy file holds down stays down, whatever the settings, the
//! rules and the answers say; and no tool reaches the file itself.

use phoenix_permission::{
    CODEX_COMMAND_TOOL, CODEX_FILE_CHANGE_TOOL, Ceiling, CommandRule, DenyReason, FileMode, Policy,
    RuleDecision, SavedGrant, SessionGrant, ShellMode, ToolCall, VaultAccess, Verdict,
};
use phoenix_protocol::Risk;
use serde_json::{Value, json};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

#[cfg(windows)]
const ROOT: &str = "C:/kod/proje";
#[cfg(not(windows))]
const ROOT: &str = "/kod/proje";
#[cfg(windows)]
const PLACE: &str = "C:/ProgramData/Phoenix";
#[cfg(not(windows))]
const PLACE: &str = "/etc/phoenix";

const ASKED: Verdict = Verdict::Ask(Risk::Normal);
const REFUSED: Verdict = Verdict::Deny(DenyReason::Floor);
const NOT_ALLOWED: Verdict = Verdict::Deny(DenyReason::PolicyFile);

/// Everything the user can open is open, below `ceiling`.
fn loosened(ceiling: Ceiling) -> Policy {
    let allowed = |pattern| CommandRule::new(pattern, RuleDecision::Allow).expect("valid rule");
    let program = Policy::for_project(ROOT)
        .session_grant(ToolCall {
            tool: "Bash",
            input: &json!({ "command": "cargo build" }),
        })
        .expect("such a command can be opened for the session");
    Policy {
        shell_mode: ShellMode::NeverAsk,
        file_mode: FileMode::FreeInProject,
        rules: vec![allowed("npm *")],
        grants: vec![
            program,
            SessionGrant::Tool("Write".to_owned()),
            SessionGrant::Tool("mcp__disk__oku".to_owned()),
            SessionGrant::Tool("mcp__phoenix__vault_write".to_owned()),
        ],
        saved: vec![SavedGrant::new("Bash", "pytest *").expect("it can be kept")],
        vault: VaultAccess {
            read: true,
            write: true,
        },
        ceiling,
        ..Policy::for_project(ROOT)
    }
}

fn verdict(policy: &Policy, tool: &str, input: Value) -> Verdict {
    let input = &input;
    policy.evaluate(ToolCall { tool, input })
}

fn bash(policy: &Policy, command: &str) -> Verdict {
    verdict(policy, "Bash", json!({ "command": command }))
}

fn grant(policy: &Policy, tool: &str, input: Value) -> Option<SessionGrant> {
    let input = &input;
    policy.session_grant(ToolCall { tool, input })
}

/// One command for each way past a card: the mode, the answer for the
/// session, the kept answer and the rule that allows.
const WAYS_PAST: [&str; 4] = ["make", "cargo build", "pytest -q", "npm test"];

#[test]
fn without_a_ceiling_every_way_past_a_card_is_open() {
    let policy = loosened(Ceiling::default());

    for command in WAYS_PAST {
        assert_eq!(bash(&policy, command), Verdict::Allow, "{command}");
    }
    let write = json!({ "file_path": "src/a.rs" });
    assert_eq!(verdict(&policy, "Write", write), Verdict::Allow);
}

#[test]
fn ceiling_that_asks_every_command_is_passed_by_nothing() {
    let policy = loosened(Ceiling {
        shell_mode: ShellMode::AskAlways,
        ..Ceiling::default()
    });

    for command in WAYS_PAST.into_iter().chain(["git status"]) {
        assert_eq!(bash(&policy, command), ASKED, "{command}");
        let input = json!({ "command": command });
        let codex = verdict(&policy, CODEX_COMMAND_TOOL, input.clone());
        assert_eq!(codex, ASKED, "{command}");
        // Nor is anything offered that would not hold.
        assert!(grant(&policy, "Bash", input.clone()).is_none(), "{command}");
        let call = ToolCall {
            tool: "Bash",
            input: &input,
        };
        assert_eq!(policy.saved_pattern(call), None, "{command}");
    }
}

#[test]
fn ceiling_at_the_safe_list_lets_only_that_by() {
    let policy = loosened(Ceiling {
        shell_mode: ShellMode::SkipSafeList,
        ..Ceiling::default()
    });

    assert_eq!(bash(&policy, "git status"), Verdict::Allow);
    for command in WAYS_PAST {
        assert_eq!(bash(&policy, command), ASKED, "{command}");
    }
    // It reads a file outside the project.
    assert_eq!(bash(&policy, "cat ../gizli.txt"), ASKED);
}

#[test]
fn ceiling_never_opens_what_the_user_asks_about_or_refuses() {
    let mut policy = Policy::for_project(ROOT);
    assert_eq!(bash(&policy, "git status"), ASKED);

    let banned = CommandRule::new("npm *", RuleDecision::Deny).expect("valid rule");
    policy.rules = vec![banned];
    policy.ceiling.shell_mode = ShellMode::AskAlways;
    assert_eq!(
        bash(&policy, "npm test"),
        Verdict::Deny(DenyReason::UserRule)
    );
}

#[test]
fn ceiling_that_asks_every_change_is_passed_by_nothing() {
    let policy = loosened(Ceiling {
        file_mode: FileMode::AskAlways,
        ..Ceiling::default()
    });
    let write = json!({ "file_path": "src/a.rs" });
    let change = json!({ "changes": [{ "path": "src/a.rs" }] });
    let note = json!({ "path": "a.md", "text": "x" });

    for (tool, input) in [
        ("Write", write),
        (CODEX_FILE_CHANGE_TOOL, change),
        ("mcp__phoenix__vault_write", note),
    ] {
        assert_eq!(verdict(&policy, tool, input.clone()), ASKED, "{tool}");
        assert!(grant(&policy, tool, input).is_none(), "{tool}");
    }
    // Reading is not a change.
    let read = json!({ "file_path": "src/a.rs" });
    assert_eq!(verdict(&policy, "Read", read), Verdict::Allow);
}

#[test]
fn servers_that_are_not_allowed_answer_no_call() {
    let policy = loosened(Ceiling {
        mcp_servers: false,
        ..Ceiling::default()
    });

    for tool in [
        "mcp__disk__oku",
        "mcp__phoenix__baska__oku",
        "mcp__phoenix-2__oku",
        "ListMcpResourcesTool",
        "ReadMcpResourceTool",
    ] {
        assert_eq!(verdict(&policy, tool, json!({})), NOT_ALLOWED, "{tool}");
    }
    let own = json!({ "query": "x" });
    let search = verdict(&policy, "mcp__phoenix__vault_search", own);
    assert_eq!(search, Verdict::Allow);
    assert_eq!(bash(&policy, "make"), Verdict::Allow);
}

#[test]
fn agent_of_a_provider_that_is_not_allowed_does_nothing() {
    let policy = loosened(Ceiling {
        agent_allowed: false,
        ..Ceiling::default()
    });

    for (tool, input) in [
        ("Bash", json!({ "command": "make" })),
        ("Read", json!({ "file_path": "a" })),
        ("TodoWrite", json!({})),
        ("AskUserQuestion", json!({})),
    ] {
        assert_eq!(verdict(&policy, tool, input), NOT_ALLOWED, "{tool}");
    }
}

fn guarding(folder: &Path) -> Policy {
    Policy {
        protected_paths: vec![folder.to_owned()],
        ..loosened(Ceiling::default())
    }
}

#[test]
fn policy_file_and_its_folder_are_closed_to_every_tool() {
    let policy = guarding(Path::new(PLACE));

    for path in [PLACE.to_owned(), format!("{PLACE}/policy.json")] {
        for (tool, input) in [
            ("Read", json!({ "file_path": path })),
            ("Write", json!({ "file_path": path, "content": "{}" })),
            ("Edit", json!({ "file_path": path })),
            (
                CODEX_FILE_CHANGE_TOOL,
                json!({ "changes": [{ "path": path }] }),
            ),
            ("mcp__disk__yaz", json!({ "path": path })),
            ("Bash", json!({ "command": format!("echo x > '{path}'") })),
            (
                CODEX_COMMAND_TOOL,
                json!({ "command": format!("rm {path}") }),
            ),
        ] {
            assert_eq!(verdict(&policy, tool, input), REFUSED, "{tool} {path}");
        }
    }
}

#[test]
fn command_that_names_the_place_in_other_words_is_refused() {
    let policy = guarding(Path::new(PLACE));

    for command in [
        r#"echo {} > "%ProgramData%\Phoenix\policy.json""#,
        r"Set-Content $env:ProgramData\Phoenix\policy.json '{}'",
        r"Set-Content ${env:ALLUSERSPROFILE}\Phoenix\policy.json '{}'",
        "Remove-Item (Join-Path $env:ProgramData Phoenix) -Recurse",
        r"cd C:\ProgramData; ren Phoenix eski",
        r#"echo {} > C:\"ProgramData"\Phoenix\policy.json"#,
        "echo {} > /c/programdata/PHOENIX/policy.json",
        "cd /etc && tee phoenix/policy.json",
        r"tee /Library/Application\ Support/Phoenix/policy.json",
    ] {
        assert_eq!(bash(&policy, command), REFUSED, "{command}");
    }
    for command in [
        r"dir C:\ProgramData\baska",
        "cat policy.json",
        "cd Phoenix && make",
        "grep -rn programdata crates/phoenix-core",
    ] {
        assert_eq!(bash(&policy, command), Verdict::Allow, "{command}");
    }
}

/// A folder of the project that is really `target`.
fn link(target: &Path, at: &Path) {
    #[cfg(windows)]
    let made = Command::new("cmd")
        .args(["/C", "mklink", "/J"])
        .args([at, target])
        .output();
    #[cfg(not(windows))]
    let made = Command::new("ln").arg("-s").args([target, at]).output();
    assert!(made.expect("the tool runs").status.success());
}

#[test]
fn link_in_the_project_leads_no_tool_to_the_file() {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), "tavan-baglanti");
    let (project, place): (PathBuf, PathBuf) = (dir.join("proje"), dir.join("yonetici"));
    fs::create_dir(&project).expect("made");
    fs::create_dir(&place).expect("made");
    link(&place, &project.join("ayar"));
    let policy = Policy {
        project_root: project,
        ..guarding(&place)
    };

    // The file need not be there yet.
    for tool in ["Write", "Read", "Edit"] {
        let input = json!({ "file_path": "ayar/policy.json", "content": "{}" });
        assert_eq!(verdict(&policy, tool, input), REFUSED, "{tool}");
    }
    let beside = json!({ "file_path": "baska/policy.json", "content": "{}" });
    assert_eq!(verdict(&policy, "Write", beside), Verdict::Allow);
}
