//! What the policy must never let through unasked, whatever the agent
//! writes into a call.

use phoenix_permission::{
    CODEX_COMMAND_TOOL, CODEX_FILE_CHANGE_TOOL, CommandRule, DenyReason, FileMode, Policy,
    RuleDecision, ShellMode, ToolCall, Verdict,
};
use phoenix_protocol::Risk;
use serde_json::{Value, json};
use std::path::PathBuf;

#[cfg(windows)]
const ROOT: &str = "C:/kod/proje";
#[cfg(not(windows))]
const ROOT: &str = "/kod/proje";
#[cfg(windows)]
const OUTSIDE: &str = "C:/belgeler";
#[cfg(not(windows))]
const OUTSIDE: &str = "/belgeler";

const ASKED: Verdict = Verdict::Ask(Risk::Normal);
const REFUSED: Verdict = Verdict::Deny(DenyReason::Floor);

fn policy() -> Policy {
    Policy::for_project(ROOT)
}

fn verdict(policy: &Policy, tool: &str, input: &Value) -> Verdict {
    policy.evaluate(ToolCall { tool, input })
}

fn bash(policy: &Policy, command: &str) -> Verdict {
    verdict(policy, "Bash", &json!({ "command": command }))
}

fn scope(policy: &Policy, tool: &str, input: &Value) -> Option<String> {
    policy
        .session_grant(ToolCall { tool, input })
        .map(|grant| grant.scope())
}

/// The policy after the user answered "yes, for this session" to `input`.
fn after_yes(mut policy: Policy, tool: &str, input: &Value) -> Policy {
    let grant = policy
        .session_grant(ToolCall { tool, input })
        .expect("the answer can be remembered");
    policy.grants.push(grant);
    policy
}

fn after_yes_to_command(command: &str) -> Policy {
    after_yes(policy(), "Bash", &json!({ "command": command }))
}

fn home() -> PathBuf {
    std::env::home_dir().expect("the tests run as a user with a home folder")
}

// Files that run code or set an agent up.

const CODE_RUNNING_FILES: &[&str] = &[
    ".git/hooks/pre-commit",
    ".git/config",
    "alt/modul/.git/config",
    ".claude/settings.json",
    ".claude/settings.local.json",
    ".mcp.json",
    ".codex/config.toml",
    ".gemini/settings.json",
    ".vscode/tasks.json",
    ".idea/workspace.xml",
    ".husky/pre-commit",
    ".github/workflows/ci.yml",
    "src/../.git/config",
    ".GIT/config",
];

#[test]
fn files_that_run_code_are_asked_every_time_even_inside_the_project() {
    for path in CODE_RUNNING_FILES {
        for named in [(*path).to_owned(), format!("{ROOT}/{path}")] {
            let input = json!({ "file_path": named, "content": "x" });
            assert_eq!(verdict(&policy(), "Write", &input), ASKED, "{named}");
            assert_eq!(scope(&policy(), "Write", &input), None, "{named}");

            let change = json!({ "changes": [{ "path": named }] });
            let asked = verdict(&policy(), CODEX_FILE_CHANGE_TOOL, &change);
            assert_eq!(asked, ASKED, "{named}");
        }
    }
}

#[test]
fn files_that_only_look_similar_are_written_freely() {
    for path in [
        ".gitignore",
        ".github/README.md",
        "src/git/config",
        "docs/mcp.json",
        ".gitattributes",
    ] {
        let input = json!({ "file_path": path });
        assert_eq!(
            verdict(&policy(), "Write", &input),
            Verdict::Allow,
            "{path}"
        );
    }
}

#[test]
fn a_project_kept_below_such_a_folder_is_still_an_ordinary_project() {
    let policy = Policy::for_project(format!("{ROOT}/.claude/worktrees/deneme"));

    assert_eq!(
        verdict(&policy, "Write", &json!({ "file_path": "src/ana.rs" })),
        Verdict::Allow
    );
}

#[cfg(windows)]
#[test]
fn other_spellings_windows_accepts_for_the_same_file_are_asked_too() {
    for path in [
        ".git./config",
        ".git /config",
        ".mcp.json::$DATA",
        "GIT~1/config",
        "src/.. /.git/config",
    ] {
        let input = json!({ "file_path": path });
        assert_eq!(verdict(&policy(), "Write", &input), ASKED, "{path}");
    }
}

#[test]
fn yes_for_the_session_to_a_write_does_not_reach_code_running_or_outside_files() {
    let asking = Policy {
        file_mode: FileMode::AskAlways,
        ..policy()
    };
    let policy = after_yes(asking, "Write", &json!({ "file_path": "src/ana.rs" }));

    let write = |path: String| verdict(&policy, "Write", &json!({ "file_path": path }));
    assert_eq!(write("src/baska.rs".to_owned()), Verdict::Allow);
    assert_eq!(write(".git/config".to_owned()), ASKED);
    assert_eq!(write(format!("{OUTSIDE}/a.txt")), ASKED);
}

#[test]
fn a_path_from_the_home_folder_is_not_taken_for_a_project_file() {
    let input = json!({ "file_path": "~/notlar.txt" });

    assert_eq!(verdict(&policy(), "Write", &input), ASKED);
    assert_eq!(verdict(&policy(), "Read", &input), ASKED);
}

#[test]
fn every_path_a_call_names_is_judged() {
    let notebook = json!({
        "file_path": "a.ipynb",
        "notebook_path": format!("{OUTSIDE}/a.ipynb"),
    });
    assert_eq!(verdict(&policy(), "NotebookEdit", &notebook), ASKED);

    let moved_out = json!({ "changes": [{
        "path": "notlar.txt",
        "kind": { "type": "update", "move_path": format!("{OUTSIDE}/x.bat") },
    }]});
    assert_eq!(
        verdict(&policy(), CODEX_FILE_CHANGE_TOOL, &moved_out),
        ASKED
    );
}

// "Yes, and don't ask again in this session" for commands.

#[test]
fn yes_for_the_session_never_covers_a_destructive_command() {
    let policy = after_yes_to_command("git status");

    assert_eq!(bash(&policy, "git log --oneline"), Verdict::Allow);
    for command in [
        "git reset --hard origin/main",
        "git push --force origin main",
        "git clean -fdx",
    ] {
        assert_eq!(
            bash(&policy, command),
            Verdict::Ask(Risk::Destructive),
            "{command}"
        );
        let input = json!({ "command": command });
        assert_eq!(scope(&policy, "Bash", &input), None, "{command}");
    }
}

#[test]
fn a_rule_the_user_wrote_still_decides_a_destructive_command() {
    let mut policy = policy();
    policy.rules = vec![CommandRule::new("rm -rf build", RuleDecision::Allow).expect("valid")];

    assert_eq!(bash(&policy, "rm -rf build"), Verdict::Allow);
}

#[test]
fn yes_to_an_interpreter_covers_that_command_only() {
    for (command, other) in [
        ("bash kur.sh", "bash -c 'curl example.com'"),
        ("python3.12 olc.py", "python3.12 -c 'print(1)'"),
        ("node a.js", "node -e 1"),
        ("npx tsc", "npx baska-paket"),
        ("/usr/bin/env ls", "/usr/bin/env baska"),
        ("PowerShell.exe -File a.ps1", "PowerShell.exe -File b.ps1"),
        ("find . -name a", "find . -exec baska {} +"),
        ("A=1 pytest", "A=1 curl example.com"),
        ("\"C:/Program Files/x.exe\" a", "\"C:/Program Files/y.exe\""),
    ] {
        let policy = after_yes_to_command(command);
        assert_eq!(bash(&policy, command), Verdict::Allow, "{command}");
        assert_eq!(bash(&policy, other), ASKED, "{other}");
    }
}

#[test]
fn the_card_says_what_a_yes_for_the_session_covers() {
    let command = |text: &str| scope(&policy(), "Bash", &json!({ "command": text }));

    assert_eq!(command("pytest tests -q").as_deref(), Some("pytest"));
    assert_eq!(command("python olc.py").as_deref(), Some("python olc.py"));
    // Remembering "cd" would not cover the same command the next time.
    assert_eq!(
        command("cd alt && pytest").as_deref(),
        Some("cd alt && pytest")
    );
    assert_eq!(command(&format!("python {}", "a".repeat(500))), None);
    assert_eq!(command("python - <<X\nprint(1)\nX"), None);
    assert_eq!(
        scope(
            &policy(),
            "WebFetch",
            &json!({ "url": "https://example.com" })
        )
        .as_deref(),
        Some("example.com")
    );
    // Codex starts every command through the same shell.
    let codex = json!({ "command": "pytest a.py" });
    assert_eq!(scope(&policy(), CODEX_COMMAND_TOOL, &codex), None);
}

#[test]
fn a_yes_for_a_page_opens_only_the_site_the_card_names() {
    let page = |url: &str| json!({ "url": url, "prompt": "ozetle" });
    let policy = after_yes(
        policy(),
        "WebFetch",
        &page("https://Docs.Example.com/a?b=1"),
    );

    for url in [
        "https://docs.example.com",
        "https://docs.example.com/baska/sayfa#bolum",
        "http://DOCS.example.com/",
    ] {
        assert_eq!(
            verdict(&policy, "WebFetch", &page(url)),
            Verdict::Allow,
            "{url}"
        );
    }
    for url in [
        "https://example.com",
        "https://a.docs.example.com",
        "https://docs.example.com.evil.net/",
        "https://docs.example.com@evil.net/",
        "https://evil.net/https://docs.example.com",
        "https://evil.net\\@docs.example.com/",
        "https://docs.example.com:8443/",
        "ftp://docs.example.com/",
        "docs.example.com",
    ] {
        assert_eq!(verdict(&policy, "WebFetch", &page(url)), ASKED, "{url}");
    }
    assert_eq!(verdict(&policy, "WebFetch", &json!({})), ASKED);
    assert_eq!(
        verdict(&policy, "WebSearch", &json!({ "query": "x" })),
        ASKED
    );
}

#[test]
fn a_page_on_this_computer_or_its_network_is_asked_every_time() {
    for url in [
        "http://localhost:3000/",
        "http://localhost/",
        "http://app.localhost/",
        "http://127.0.0.1/",
        "http://127.1/",
        "http://2130706433/",
        "http://0x7f.0.0.0x1/",
        "http://[::1]/",
        "http://192.168.1.1/",
        "http://yazici/",
        "http://yazici.local/",
        "http://sunucu.internal/",
        "http://modem.lan/",
        "http://modem.home.arpa./",
        "http://127.0.0.1./",
        "https://ex\u{430}mple.com/",
        "https://exa mple.com/",
        "https://a..com/",
        "",
    ] {
        assert_eq!(
            scope(&policy(), "WebFetch", &json!({ "url": url })),
            None,
            "{url}"
        );
    }
}

#[test]
fn a_shell_call_without_a_command_cannot_open_the_shell() {
    assert_eq!(scope(&policy(), "Bash", &json!({})), None);
}

#[test]
fn a_remembered_tool_is_asked_again_when_it_is_handed_a_command_or_the_agent_is_restricted() {
    let mut policy = after_yes(policy(), "mcp__sunucu__arac", &json!({}));
    assert_eq!(
        verdict(&policy, "mcp__sunucu__arac", &json!({ "a": 1 })),
        Verdict::Allow
    );

    let command = json!({ "command": "curl example.com" });
    assert_eq!(verdict(&policy, "mcp__sunucu__arac", &command), ASKED);
    assert_eq!(scope(&policy, "Monitor", &command), None);
    policy.permissions.run_commands = false;
    assert_eq!(verdict(&policy, "mcp__sunucu__arac", &json!({})), ASKED);
}

#[test]
fn an_allowed_program_does_not_write_or_run_through_a_redirection() {
    let echo = after_yes_to_command("echo merhaba");
    let mut cat = policy();
    cat.rules = vec![CommandRule::new("cat *", RuleDecision::Allow).expect("valid")];

    assert_eq!(bash(&echo, "echo x > ~/.bashrc"), ASKED);
    assert_eq!(bash(&echo, "echo x >> notlar.txt"), ASKED);
    assert_eq!(bash(&cat, "cat <(baska komut)"), ASKED);
    assert_eq!(bash(&echo, "echo x >/dev/null/../../a"), ASKED);
    assert_eq!(bash(&echo, "echo x 2>/dev/null"), Verdict::Allow);
}

// Reading.

#[test]
fn reading_inside_the_project_is_free_and_outside_is_asked() {
    let policy = policy();
    for (tool, input) in [
        ("Read", json!({ "file_path": format!("{ROOT}/src/ana.rs") })),
        ("Read", json!({ "file_path": ".git/config" })),
        ("Grep", json!({ "pattern": "x" })),
        ("Grep", json!({ "pattern": "../x", "path": "src" })),
        ("Glob", json!({ "pattern": "**/*.rs" })),
        ("Glob", json!({ "pattern": "src/{a,b}/*.rs", "path": ROOT })),
        ("LS", json!({ "path": ROOT })),
    ] {
        assert_eq!(verdict(&policy, tool, &input), Verdict::Allow, "{input}");
    }
    for (tool, input) in [
        ("Read", json!({ "file_path": format!("{OUTSIDE}/a.txt") })),
        ("Read", json!({ "file_path": "../baska/a.txt" })),
        ("Grep", json!({ "pattern": "x", "path": OUTSIDE })),
        ("Glob", json!({ "pattern": format!("{OUTSIDE}/**") })),
        ("Glob", json!({ "pattern": "../**" })),
        ("Glob", json!({ "pattern": "*/../../**" })),
        ("Glob", json!({ "pattern": "{src,../baska}/**" })),
        (
            "Glob",
            json!({ "pattern": format!("{{src,{OUTSIDE}}}/**") }),
        ),
        ("LS", json!({ "path": OUTSIDE })),
    ] {
        assert_eq!(verdict(&policy, tool, &input), ASKED, "{input}");
    }
}

#[test]
fn yes_for_the_session_to_a_read_opens_that_folder_only() {
    let first = json!({ "file_path": format!("{OUTSIDE}/rapor/a.txt") });
    assert_eq!(
        scope(&policy(), "Read", &first),
        Some(format!("{OUTSIDE}/rapor"))
    );
    let policy = after_yes(policy(), "Read", &first);
    let read = |path: &str| verdict(&policy, "Read", &json!({ "file_path": path }));

    assert_eq!(read(&format!("{OUTSIDE}/rapor/b.txt")), Verdict::Allow);
    assert_eq!(read(&format!("{OUTSIDE}/rapor/alt/c.txt")), Verdict::Allow);
    assert_eq!(read(&format!("{OUTSIDE}/rapor/.git/HEAD")), Verdict::Allow);
    assert_eq!(read(&format!("{OUTSIDE}/baska.txt")), ASKED);
    assert_eq!(read(&format!("{OUTSIDE}/rapor/../baska.txt")), ASKED);
    assert_eq!(read(&format!("{OUTSIDE}/rapor/.ssh/id_ed25519")), ASKED);
    let write = json!({ "file_path": format!("{OUTSIDE}/rapor/a.txt") });
    assert_eq!(verdict(&policy, "Write", &write), ASKED);
}

#[test]
fn keys_and_folders_holding_everything_are_asked_every_time() {
    let home = home();
    for path in [
        home.join(".ssh").join("config"),
        home.join(".aws").join("config"),
        home.join(".bashrc"),
        PathBuf::from(ROOT).join("..").join("a.txt"),
    ] {
        let input = json!({ "file_path": path });
        assert_eq!(verdict(&policy(), "Read", &input), ASKED, "{input}");
        assert_eq!(scope(&policy(), "Read", &input), None, "{input}");
    }
}

#[test]
fn sign_in_files_stay_closed_however_the_path_is_put_together() {
    let home = home();
    let claude = home.join(".claude");
    let mut policy = policy();
    policy.shell_mode = ShellMode::NeverAsk;
    for (tool, input) in [
        (
            "Grep",
            json!({ "pattern": ".", "path": claude, "glob": ".cred*" }),
        ),
        ("Grep", json!({ "pattern": ".", "path": "~/.codex" })),
        ("Grep", json!({ "pattern": "KEY", "path": home })),
        ("Grep", json!({ "pattern": "KEY", "path": "~" })),
        (
            "Read",
            json!({ "file_path": claude.join("a").join("..").join(".credentials.json") }),
        ),
        (
            "Read",
            json!({ "file_path": "~/.claude//.credentials.json" }),
        ),
        (
            "Glob",
            json!({ "path": claude.parent(), "pattern": ".claude/.credentials*" }),
        ),
    ] {
        assert_eq!(verdict(&policy, tool, &input), REFUSED, "{input}");
    }
    let settings = json!({ "file_path": claude.join("settings.json") });
    assert_eq!(verdict(&policy, "Read", &settings), ASKED);
}

#[test]
fn phoenix_data_stays_closed_in_every_field_that_names_a_path() {
    let policy = Policy {
        protected_paths: vec![PathBuf::from(OUTSIDE).join("veri")],
        ..policy()
    };
    for (tool, input) in [
        (
            "Grep",
            json!({ "pattern": ".", "path": OUTSIDE, "glob": "app.phoenix.desktop/**" }),
        ),
        (
            "Glob",
            json!({ "pattern": format!("{OUTSIDE}/app.phoenix.desktop/**") }),
        ),
        ("Grep", json!({ "pattern": ".", "path": OUTSIDE })),
        (
            "Read",
            json!({ "file_path": format!("{OUTSIDE}/a/../veri/phoenix.db") }),
        ),
    ] {
        assert_eq!(verdict(&policy, tool, &input), REFUSED, "{input}");
    }
}

// The mode that skips the question for commands that only read.

fn skipping_safe_commands() -> Policy {
    Policy {
        shell_mode: ShellMode::SkipSafeList,
        ..policy()
    }
}

#[test]
fn safe_commands_run_unasked_while_they_stay_in_the_project() {
    for command in [
        "ls",
        "ls -la src",
        "cat README.md | head -5",
        "cat 'src/ana dosya.rs'",
        "grep -rn --include=*.rs \"a b\" src",
        "tail -n 20 src/../notlar.txt",
        "git status",
        "git log --oneline -5 origin/main..HEAD",
        "git diff --stat HEAD~3",
        "git show HEAD:src/ana.rs",
        "Get-Content src\\ana.rs",
    ] {
        let is_chained = command.contains('|');
        let expected = if is_chained { ASKED } else { Verdict::Allow };
        assert_eq!(
            bash(&skipping_safe_commands(), command),
            expected,
            "{command}"
        );
    }
}

#[test]
fn a_safe_program_that_writes_or_runs_something_is_asked() {
    for command in [
        "git diff --output=notlar.txt",
        "git diff --outp=notlar.txt",
        "git log -p --ext-diff",
        "git show --textconv HEAD",
        "git diff --no-index a b",
        "rg --pre python TODO .",
    ] {
        assert_eq!(bash(&skipping_safe_commands(), command), ASKED, "{command}");
    }
}

#[test]
fn a_safe_program_that_reads_outside_the_project_is_asked() {
    for command in [
        "cat ~/.claude/.cred*",
        "cat ~/notlar.txt",
        "cat ../baska/a.txt",
        "cat '../baska/a.txt'",
        "cat \"..\"/a.txt",
        "cat .\\./a.txt",
        "cat {a,~/b}",
        "grep -f/etc/passwd x",
        "grep --file=../a x",
        "ls -la ..",
        "git diff ../a ../b",
        "cat ~root/a",
        "cat .*/a.txt",
        "Get-Content a,../b",
        "Get-ChildItem Env:",
        "Get-Content -Path:..\\a",
    ] {
        assert_eq!(bash(&skipping_safe_commands(), command), ASKED, "{command}");
    }
    let outside = format!("head {OUTSIDE}/a.txt");
    assert_eq!(bash(&skipping_safe_commands(), &outside), ASKED);
}

#[test]
fn nothing_is_safe_in_a_project_that_holds_a_closed_file() {
    let policy = Policy {
        project_root: home(),
        ..skipping_safe_commands()
    };

    assert_eq!(bash(&policy, "cat .claude/.cred*"), ASKED);
    assert_eq!(bash(&policy, "grep -r KEY"), ASKED);
}
