//! T8, widened: the files an agent CLI takes its commands, skills and agents
//! from are the user's. No setting and no earlier answer lets an agent change
//! one unasked.

use phoenix_permission::{
    CODEX_COMMAND_TOOL, CODEX_FILE_CHANGE_TOOL, CommandRule, FileMode, Policy, RuleDecision,
    SavedGrant, SessionGrant, ShellMode, ToolCall, Verdict,
};
use serde_json::{Value, json};
use std::env;

#[cfg(windows)]
const ROOT: &str = "C:/kod/proje";
#[cfg(not(windows))]
const ROOT: &str = "/kod/proje";

/// The policy of a user who loosened everything there is to loosen.
fn wide_open(root: &str) -> Policy {
    let mut policy = Policy {
        shell_mode: ShellMode::NeverAsk,
        file_mode: FileMode::FreeInProject,
        ..Policy::for_project(root)
    };
    policy.rules = ["cp *", "echo *", "python *", "tee *"]
        .map(|pattern| CommandRule::new(pattern, RuleDecision::Allow).expect("a rule"))
        .into();
    policy.saved = vec![SavedGrant::new("Bash", "touch *").expect("a kept answer")];
    policy.grants = ["Write", "Edit", CODEX_FILE_CHANGE_TOOL, "mcp__dosya__yaz"]
        .map(|tool| SessionGrant::Tool(tool.to_owned()))
        .into();
    policy
}

fn is_asked(policy: &Policy, tool: &str, input: &Value) -> bool {
    matches!(
        policy.evaluate(ToolCall { tool, input }),
        Verdict::Ask(_) | Verdict::Deny(_)
    )
}

fn definitions() -> Vec<String> {
    let home = env::home_dir().expect("the tests run as a user with a home folder");
    let files = [
        ".claude/commands/yayinla.md",
        ".claude/commands/alt/yayinla.md",
        ".claude/skills/temiz-kod/SKILL.md",
        ".claude/skills/temiz-kod/scripts/olc.py",
        ".claude/agents/yazar.md",
        ".codex/prompts/inceleme.md",
        ".codex/skills/inceleme/SKILL.md",
        ".agents/skills/inceleme/SKILL.md",
    ];
    let below = |folder: &str| {
        let folder = folder.replace('\\', "/");
        files.map(|file| format!("{folder}/{file}"))
    };
    [files.map(str::to_owned).to_vec(), below(ROOT).to_vec()]
        .into_iter()
        .chain([below(&home.display().to_string()).to_vec()])
        .chain([below("~").to_vec()])
        .flatten()
        .collect()
}

#[test]
fn no_mode_and_no_earlier_answer_lets_an_agent_write_one() {
    let policy = wide_open(ROOT);
    for file in definitions() {
        for (tool, input) in [
            ("Write", json!({ "file_path": file, "content": "x" })),
            (
                "Edit",
                json!({ "file_path": file, "old_string": "a", "new_string": "b" }),
            ),
            (
                CODEX_FILE_CHANGE_TOOL,
                json!({ "changes": [{ "path": file }] }),
            ),
            (
                CODEX_FILE_CHANGE_TOOL,
                json!({ "changes": [{ "path": "a.md", "kind": { "type": "update", "move_path": file } }] }),
            ),
            ("mcp__dosya__yaz", json!({ "hedef": file, "metin": "x" })),
        ] {
            assert!(is_asked(&policy, tool, &input), "{tool} {file}");
            assert!(
                policy
                    .session_grant(ToolCall {
                        tool,
                        input: &input
                    })
                    .is_none(),
                "{tool} {file} can be allowed for the session"
            );
        }
    }
}

#[test]
fn no_mode_and_no_earlier_answer_lets_a_command_reach_one() {
    let policy = wide_open(ROOT);
    let commands = definitions().into_iter().flat_map(|file| {
        let backwards = file.replace('/', "\\");
        [
            format!("echo x > {file}"),
            format!("cp a.md \"{file}\""),
            format!("echo x | tee {file}"),
            format!("touch {file}"),
            format!("python yaz.py --hedef={file}"),
            format!("Set-Content '{backwards}' x"),
            format!("cat a.md >> {file}"),
        ]
    });
    let roundabout = [
        "cd .claude && echo x > commands/a.md",
        "cp -r skills ~/.claude",
        "cp -r skills/. ~/.claude/.",
        "tar -xf a.tar -C ~/.claude/",
        "git clone https://example.com/x.git ~/.codex",
        "cp a.md .claude/c*/a.md",
        "cp a.md .claude/$KLASOR/a.md",
        "cp a.md .cl\"au\"de/com'man'ds/a.md",
        "echo x > .claude/alt/../commands/a.md",
        "echo x > .CLAUDE/Commands/a.md",
    ];
    for command in commands.chain(roundabout.map(str::to_owned)) {
        let input = json!({ "command": command });
        for tool in ["Bash", "PowerShell", CODEX_COMMAND_TOOL] {
            assert!(is_asked(&policy, tool, &input), "{tool} {command}");
            let call = ToolCall {
                tool,
                input: &input,
            };
            assert!(policy.session_grant(call).is_none(), "{tool} {command}");
            assert!(policy.saved_pattern(call).is_none(), "{tool} {command}");
        }
    }
}

#[test]
fn a_project_that_is_such_a_folder_opens_nothing_in_it() {
    for (root, file) in [
        (format!("{ROOT}/.claude"), "commands/a.md"),
        (format!("{ROOT}/.claude/skills"), "a/SKILL.md"),
        (format!("{ROOT}/.claude/skills/a"), "SKILL.md"),
        (format!("{ROOT}/.codex/skills/a"), "scripts/olc.py"),
    ] {
        let policy = wide_open(&root);
        let write = json!({ "file_path": file, "content": "x" });
        assert!(is_asked(&policy, "Write", &write), "{root} {file}");
        let command = json!({ "command": format!("echo x > {file}") });
        assert!(is_asked(&policy, "Bash", &command), "{root} {file}");
    }
}

/// What starts by itself, at an agent's next step or at the next commit. The
/// file tools ask about these in every mode; a command is no way around it.
#[test]
fn no_mode_and_no_earlier_answer_lets_a_command_set_up_what_starts_by_itself() {
    let policy = wide_open(ROOT);
    let home = env::home_dir().expect("the tests run as a user with a home folder");
    let home = home.display().to_string().replace('\\', "/");
    let commands = [
        ".claude/settings.json",
        ".claude/settings.local.json",
        ".claude/hooks/bitince.sh",
        ".claude/plugins/x/hooks.json",
        ".codex/config.toml",
        ".codex/hooks.json",
        ".mcp.json",
        ".git/hooks/pre-commit",
        ".git/config",
        ".husky/pre-commit",
    ]
    .into_iter()
    .flat_map(|file| {
        [
            format!("echo x > {file}"),
            format!("cp a \"{ROOT}/{file}\""),
            format!("touch {home}/{file}"),
            format!("Set-Content '{}' x", file.replace('/', "\\")),
        ]
    });
    let roundabout = [
        "cd .claude && echo x > settings.json",
        "cd ~/.codex; echo x > config.toml",
        "echo x > .CLAUDE/Settings.JSON",
        "echo x > .claude/./settings.json",
        "echo x > .git//hooks/pre-commit",
    ];
    for command in commands.chain(roundabout.map(str::to_owned)) {
        let input = json!({ "command": command });
        for tool in ["Bash", "PowerShell", CODEX_COMMAND_TOOL] {
            let call = ToolCall {
                tool,
                input: &input,
            };
            assert!(is_asked(&policy, tool, &input), "{tool} {command}");
            assert!(policy.session_grant(call).is_none(), "{tool} {command}");
            assert!(policy.saved_pattern(call).is_none(), "{tool} {command}");
        }
    }
}

/// The question is about changing them; the modes the user chose hold for
/// everything else.
#[test]
fn reading_them_and_working_beside_them_stays_as_free_as_the_user_made_it() {
    let policy = wide_open(ROOT);
    for command in [
        "cat .claude/commands/a.md",
        "ls .claude/skills | head -5",
        "git diff .claude/skills",
        "cargo test",
        "echo x > src/commands/a.md",
        "python skills/olc.py",
        "cp a.md docs/claude/commands/a.md",
        "cat .claude/settings.json",
        "echo x > .claude/worktrees/deneme/src/hooks/a.ts",
        "echo x > src/hooks/a.ts",
        "echo x > .gitignore",
        "git add .github && git commit -m config",
    ] {
        let input = json!({ "command": command });
        let verdict = policy.evaluate(ToolCall {
            tool: "Bash",
            input: &input,
        });
        assert_eq!(verdict, Verdict::Allow, "{command}");
    }

    let worktree = format!("{ROOT}/.claude/worktrees/deneme");
    let policy = wide_open(&worktree);
    for (tool, input) in [
        ("Write", json!({ "file_path": "src/ana.rs" })),
        (
            "Bash",
            json!({ "command": format!("cd {worktree} && cargo build") }),
        ),
    ] {
        let verdict = policy.evaluate(ToolCall {
            tool,
            input: &input,
        });
        assert_eq!(verdict, Verdict::Allow, "{input}");
    }
}

/// Running a skill's own script is one thing a user may want unasked: a rule
/// written for that very folder says so.
#[test]
fn only_a_rule_that_names_the_folder_speaks_for_it() {
    let mut policy = wide_open(ROOT);
    let run = json!({ "command": "python .claude/skills/olcum/olc.py" });
    let call = ToolCall {
        tool: "Bash",
        input: &run,
    };
    assert!(is_asked(&policy, "Bash", &run));

    let rule = "python .claude/skills/olcum/*";
    policy
        .rules
        .push(CommandRule::new(rule, RuleDecision::Allow).expect("a rule"));

    assert_eq!(policy.evaluate(call), Verdict::Allow);
    let other = json!({ "command": "python .claude/skills/baska/olc.py" });
    assert!(is_asked(&policy, "Bash", &other));
}
