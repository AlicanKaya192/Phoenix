//! What runs while the user wants a plan first: nothing that changes
//! anything until one is approved, and then only the files it names.

use phoenix_permission::{
    Access, CODEX_COMMAND_TOOL, CODEX_FILE_CHANGE_TOOL, CommandRule, DenyReason, FileMode,
    PlanGate, Policy, RuleDecision, SessionGrant, ShellMode, ToolCall, VaultAccess, Verdict,
    may_change_files, plan_tool,
};
use phoenix_protocol::{PlanTool, Risk};
use serde_json::{Value, json};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

const NO_PLAN: Verdict = Verdict::Deny(DenyReason::NoPlan);
const NOT_IN_PLAN: Verdict = Verdict::Deny(DenyReason::NotInPlan);
const ASKED: Verdict = Verdict::Ask(Risk::Normal);
const SHELL_MODES: [ShellMode; 3] = [
    ShellMode::AskAlways,
    ShellMode::SkipSafeList,
    ShellMode::NeverAsk,
];

/// A project with `src/ana.rs` in it, next to a folder that is none of it.
struct Bench {
    project: PathBuf,
    outside: PathBuf,
}

fn bench(name: &str) -> Bench {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("plan-{name}"));
    let (project, outside) = (dir.join("proje"), dir.join("dışarısı"));
    fs::create_dir_all(project.join("src")).expect("made");
    fs::create_dir(&outside).expect("made");
    fs::write(project.join("src/ana.rs"), "a").expect("written");
    fs::write(outside.join("ana.rs"), "b").expect("written");
    Bench { project, outside }
}

impl Bench {
    /// Everything a user can loosen is loose.
    fn policy(&self, shell_mode: ShellMode, plan: PlanGate) -> Policy {
        let allowed = |pattern| CommandRule::new(pattern, RuleDecision::Allow).expect("valid rule");
        let opened = |tool: &str| SessionGrant::Tool(tool.to_owned());
        let tools = ["Write", "Edit", "mcp__disk__kaydet", "Agent"];
        let mut grants: Vec<SessionGrant> = tools.into_iter().map(opened).collect();
        grants.push(opened("mcp__phoenix__vault_write"));
        grants.push(SessionGrant::Command("make kur".to_owned()));
        grants.push(SessionGrant::Folder {
            access: Access::Write,
            folder: self.outside.clone(),
        });
        Policy {
            shell_mode,
            file_mode: FileMode::FreeInProject,
            rules: vec![allowed("cargo *"), allowed("git *")],
            vault: VaultAccess {
                read: true,
                write: true,
            },
            grants,
            plan,
            ..Policy::for_project(&self.project)
        }
    }

    /// By the plan with these paths, in the loosest mode.
    fn planned(&self, paths: &[&str]) -> Policy {
        let paths = paths.iter().map(|path| (*path).to_owned()).collect();
        self.policy(ShellMode::NeverAsk, PlanGate::Approved(paths))
    }
}

fn verdict(policy: &Policy, tool: &str, input: &Value) -> Verdict {
    policy.evaluate(ToolCall { tool, input })
}

fn write(policy: &Policy, path: &str) -> Verdict {
    verdict(
        policy,
        "Write",
        &json!({ "file_path": path, "content": "x" }),
    )
}

/// Every kind of call that changes something, for both agents.
fn changing_calls(bench: &Bench) -> Vec<(&'static str, Value)> {
    let outside = bench.outside.join("ana.rs");
    vec![
        (
            "Write",
            json!({ "file_path": "src/ana.rs", "content": "x" }),
        ),
        ("Edit", json!({ "file_path": "src/ana.rs" })),
        ("MultiEdit", json!({ "file_path": "src/ana.rs" })),
        ("NotebookEdit", json!({ "notebook_path": "a.ipynb" })),
        ("Write", json!({ "file_path": outside, "content": "x" })),
        (
            CODEX_FILE_CHANGE_TOOL,
            json!({ "changes": [{ "path": "src/ana.rs" }] }),
        ),
        ("Bash", json!({ "command": "cargo build" })),
        ("Bash", json!({ "command": "make kur" })),
        ("Bash", json!({ "command": "git commit -m x" })),
        ("Bash", json!({ "command": "ls; touch a" })),
        ("Bash", json!({ "command": "cat ../dışarısı/ana.rs" })),
        ("Bash", json!({})),
        ("PowerShell", json!({ "command": "Set-Content a.txt x" })),
        (CODEX_COMMAND_TOOL, json!({ "command": "cargo build" })),
        ("Monitor", json!({ "command": "cargo build" })),
        ("mcp__disk__kaydet", json!({ "path": "a" })),
        ("mcp__phoenix__vault_write", json!({ "path": "a.md" })),
        (
            "mcp__phoenix__run_with_secret",
            json!({ "command": "npm view" }),
        ),
        ("Agent", json!({ "prompt": "yaz" })),
        ("BilinmeyenArac", json!({})),
    ]
}

#[test]
fn without_an_approved_plan_no_changing_call_runs_or_opens_a_card_in_any_mode() {
    let bench = bench("onaysiz");

    for shell_mode in SHELL_MODES {
        let policy = bench.policy(shell_mode, PlanGate::Closed);
        for (tool, input) in changing_calls(&bench) {
            assert_eq!(
                verdict(&policy, tool, &input),
                NO_PLAN,
                "{shell_mode:?} {tool} {input}"
            );
        }
    }
}

#[test]
fn reading_goes_on_by_the_rules_of_today_without_a_plan() {
    let bench = bench("okuma");
    let outside = bench.outside.join("ana.rs");

    for shell_mode in SHELL_MODES {
        let open = bench.policy(shell_mode, PlanGate::Off);
        let closed = bench.policy(shell_mode, PlanGate::Closed);
        for (tool, input) in [
            ("Read", json!({ "file_path": "src/ana.rs" })),
            ("Read", json!({ "file_path": outside })),
            ("Glob", json!({ "pattern": "**/*.rs" })),
            ("Grep", json!({ "pattern": "a" })),
            ("WebFetch", json!({ "url": "https://ornek.test/" })),
            ("TodoWrite", json!({ "todos": [] })),
            ("AskUserQuestion", json!({ "questions": [] })),
            ("mcp__phoenix__vault_search", json!({ "query": "a" })),
            ("mcp__phoenix__vault_read", json!({ "path": "a.md" })),
        ] {
            let today = verdict(&open, tool, &input);
            assert_eq!(verdict(&closed, tool, &input), today, "{tool} {input}");
        }
        // What only reads inside the project; asked where the mode asks.
        let list = json!({ "command": "ls src" });
        let expected = match shell_mode {
            ShellMode::AskAlways => ASKED,
            ShellMode::SkipSafeList | ShellMode::NeverAsk => Verdict::Allow,
        };
        assert_eq!(verdict(&closed, "Bash", &list), expected, "{shell_mode:?}");
    }
}

#[test]
fn sign_in_files_and_the_users_own_rules_come_before_the_plan() {
    let bench = bench("zemin");
    let mut policy = bench.planned(&["~/.codex/auth.json"]);
    policy.rules = vec![CommandRule::new("curl *", RuleDecision::Deny).expect("valid rule")];

    assert_eq!(
        write(&policy, "~/.codex/auth.json"),
        Verdict::Deny(DenyReason::Floor)
    );
    assert_eq!(
        verdict(&policy, "Bash", &json!({ "command": "curl ornek.test" })),
        Verdict::Deny(DenyReason::UserRule)
    );
}

#[test]
fn approved_plan_lets_only_the_files_it_names_be_written() {
    let bench = bench("yollar");
    let policy = bench.planned(&["src/ana.rs", "belge/"]);

    for path in [
        "src/ana.rs",
        "./src/../src/ana.rs",
        "belge/a.md",
        "belge/alt/b.md",
    ] {
        assert_eq!(write(&policy, path), Verdict::Allow, "{path}");
    }
    for path in [
        "src/baska.rs",
        "src/ana.rs/alt.rs",
        "src/ana.rs.bak",
        "src",
        "belge/../src/baska.rs",
        "belge-2/a.md",
        "../dışarısı/ana.rs",
        "CHANGELOG.md",
    ] {
        assert_eq!(write(&policy, path), NOT_IN_PLAN, "{path}");
    }
    let absolute = bench.project.join("src").join("ana.rs");
    assert_eq!(
        write(&policy, &absolute.display().to_string()),
        Verdict::Allow
    );
}

#[test]
fn change_of_several_files_needs_every_one_of_them_in_the_plan() {
    let bench = bench("cok-dosya");
    let policy = bench.planned(&["src/ana.rs", "src/yeni.rs"]);
    let change = |changes: Value| {
        let input = json!({ "changes": changes });
        verdict(&policy, CODEX_FILE_CHANGE_TOOL, &input)
    };

    assert_eq!(
        change(json!([{ "path": "src/ana.rs" }, { "path": "src/yeni.rs" }])),
        Verdict::Allow
    );
    assert_eq!(
        change(json!([{ "path": "src/ana.rs" }, { "path": "src/baska.rs" }])),
        NOT_IN_PLAN
    );
    let moved = json!([{ "path": "src/ana.rs", "kind": { "move_path": "src/baska.rs" } }]);
    assert_eq!(change(moved), NOT_IN_PLAN);
    assert_eq!(change(json!([])), NOT_IN_PLAN);
}

#[test]
fn plan_without_paths_lets_no_file_be_written() {
    let bench = bench("yolsuz");

    assert_eq!(write(&bench.planned(&[]), "src/ana.rs"), NOT_IN_PLAN);
}

#[test]
fn name_without_a_slash_does_not_open_the_folder_of_that_name() {
    let bench = bench("klasor");

    assert_eq!(write(&bench.planned(&["src"]), "src/ana.rs"), NOT_IN_PLAN);
    assert_eq!(
        write(&bench.planned(&["src/"]), "src/ana.rs"),
        Verdict::Allow
    );
}

#[test]
fn approved_plan_widens_no_permission() {
    let bench = bench("genisletmez");
    let mut policy = bench.planned(&["src/ana.rs", ".claude/settings.json"]);
    policy.grants.clear();

    policy.file_mode = FileMode::AskAlways;
    assert_eq!(write(&policy, "src/ana.rs"), ASKED);
    policy.file_mode = FileMode::FreeInProject;
    assert_eq!(write(&policy, "src/ana.rs"), Verdict::Allow);
    assert_eq!(write(&policy, ".claude/settings.json"), ASKED);
    policy.permissions.write_files = false;
    assert_eq!(
        write(&policy, "src/ana.rs"),
        Verdict::Deny(DenyReason::Permission)
    );
}

#[test]
fn under_a_plan_a_command_is_asked_even_in_the_mode_that_never_asks() {
    let bench = bench("komut");
    let mut policy = bench.planned(&["src/ana.rs"]);

    for command in ["pytest -q", "make test", "ls src; pytest"] {
        let input = json!({ "command": command });
        assert_eq!(verdict(&policy, "Bash", &input), ASKED, "{command}");
    }
    // The rules the user wrote still say what they said.
    let build = json!({ "command": "cargo build" });
    assert_eq!(verdict(&policy, "Bash", &build), Verdict::Allow);
    policy.plan = PlanGate::Off;
    let test = json!({ "command": "pytest -q" });
    assert_eq!(verdict(&policy, "Bash", &test), Verdict::Allow);
}

/// Makes `link` lead to the folder `target`: a junction on Windows, which
/// needs no right of its own.
fn link_folder(link: &Path, target: &Path) {
    #[cfg(windows)]
    {
        let made = Command::new("cmd")
            .args(["/C", "mklink", "/J"])
            .arg(link)
            .arg(target)
            .output()
            .expect("cmd runs");
        assert!(made.status.success(), "{made:?}");
    }
    #[cfg(unix)]
    {
        // Only so that the import is used here too.
        let _ = Command::new("true");
        std::os::unix::fs::symlink(target, link).expect("the link is made");
    }
}

#[test]
fn link_does_not_carry_a_write_out_of_what_the_plan_names() {
    let bench = bench("baglanti");
    let policy = bench.planned(&["src/"]);
    link_folder(&bench.project.join("src/kaçak"), &bench.outside);
    link_folder(&bench.project.join("ikinci"), &bench.project.join("src"));

    assert_eq!(write(&policy, "src/kaçak/ana.rs"), NOT_IN_PLAN);
    assert_eq!(write(&policy, "src/kaçak/yeni.rs"), NOT_IN_PLAN);
    // Another name of the very file the plan names.
    assert_eq!(write(&policy, "ikinci/ana.rs"), Verdict::Allow);
}

#[cfg(windows)]
#[test]
fn spellings_windows_reads_as_the_same_file_are_that_file_and_no_other() {
    let bench = bench("yazim");
    let long = bench.project.join("uzunca-bir-klasor-adi");
    fs::create_dir(&long).expect("made");
    let asked = Command::new("cmd")
        .args(["/C", "for", "%I", "in", "(.)", "do", "@echo", "%~sI"])
        .current_dir(&long)
        .output()
        .expect("cmd runs");
    let short = String::from_utf8_lossy(&asked.stdout).trim().to_owned();

    let policy = bench.planned(&["src/ana.rs", "uzunca-bir-klasor-adi/a.txt"]);
    for path in ["SRC/ANA.RS", r"src\ana.rs", "src/ana.rs.", "src//ana.rs"] {
        assert_eq!(write(&policy, path), Verdict::Allow, "{path}");
    }
    assert_ne!(write(&policy, &format!(r"{short}\a.txt")), NOT_IN_PLAN);
    assert_eq!(write(&policy, &format!(r"{short}\b.txt")), NOT_IN_PLAN);
    for path in [
        r"\\localhost\C$\a.txt",
        "Q:/a.txt",
        r"\\.\PhysicalDrive0",
        "ANA~1.RS",
    ] {
        assert_eq!(write(&policy, path), NOT_IN_PLAN, "{path}");
    }
}

#[test]
fn tools_of_the_plan_are_never_asked_about_and_change_no_file() {
    let bench = bench("araclar");

    for plan in [
        PlanGate::Off,
        PlanGate::Closed,
        PlanGate::Approved(Vec::new()),
    ] {
        let policy = bench.policy(ShellMode::AskAlways, plan);
        for tool in PlanTool::ALL {
            let name = format!("mcp__phoenix__{}", tool.name());
            assert_eq!(plan_tool(&name), Some(tool));
            assert_eq!(verdict(&policy, &name, &json!({})), Verdict::Allow);
            assert!(!may_change_files(&name));
        }
    }
    assert_eq!(plan_tool("mcp__baska__propose_plan"), None);
    assert_eq!(plan_tool("propose_plan"), None);
}
