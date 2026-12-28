//! A session without a project never leaves its own folder through a file
//! tool, however the path is written and whatever the settings say.

use phoenix_permission::{
    CODEX_COMMAND_TOOL, CODEX_FILE_CHANGE_TOOL, CommandRule, DenyReason, FileMode, Policy,
    RuleDecision, ShellMode, ToolCall, Verdict, can_confine,
};
use phoenix_protocol::{AgentKind, Risk};
use serde_json::{Value, json};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

const OUT: Verdict = Verdict::Deny(DenyReason::Outside);
const ASKED: Verdict = Verdict::Ask(Risk::Normal);

struct Bench {
    folder: PathBuf,
    outside: PathBuf,
}

/// The session's folder with a file in it, next to one that holds a secret.
fn bench(name: &str) -> Bench {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), name);
    let (folder, outside) = (dir.join("oturum"), dir.join("dışarısı"));
    fs::create_dir_all(folder.join("alt")).expect("made");
    fs::create_dir(&outside).expect("made");
    fs::write(folder.join("notlar.csv"), "a").expect("written");
    fs::write(outside.join("gizli.txt"), "b").expect("written");
    Bench { folder, outside }
}

impl Bench {
    /// Everything the user can loosen is loose.
    fn policy(&self) -> Policy {
        let allowed = |pattern| CommandRule::new(pattern, RuleDecision::Allow).expect("valid rule");
        Policy {
            confined: true,
            shell_mode: ShellMode::NeverAsk,
            file_mode: FileMode::FreeInProject,
            rules: vec![allowed("cat *"), allowed("git *")],
            ..Policy::for_project(&self.folder)
        }
    }

    fn verdict(&self, tool: &str, input: &Value) -> Verdict {
        self.policy().evaluate(ToolCall { tool, input })
    }

    fn read(&self, path: &str) -> Verdict {
        self.verdict("Read", &json!({ "file_path": path }))
    }

    /// Refused to every tool that names a file or a folder.
    fn assert_out(&self, path: &str) {
        for (tool, input) in [
            ("Read", json!({ "file_path": path })),
            ("Write", json!({ "file_path": path, "content": "x" })),
            ("Edit", json!({ "file_path": path })),
            ("NotebookEdit", json!({ "notebook_path": path })),
            ("LS", json!({ "path": path })),
            ("Grep", json!({ "pattern": "b", "path": path })),
            ("Glob", json!({ "pattern": "*", "path": path })),
            ("mcp__disk__oku", json!({ "path": path })),
            (
                CODEX_FILE_CHANGE_TOOL,
                json!({ "changes": [{ "path": path }] }),
            ),
            (
                CODEX_FILE_CHANGE_TOOL,
                json!({ "changes": [{ "path": "a.txt", "kind": { "move_path": path } }] }),
            ),
        ] {
            assert_eq!(self.verdict(tool, &input), OUT, "{tool} {path}");
        }
    }
}

fn text(path: &Path) -> String {
    path.display().to_string()
}

#[test]
fn files_of_the_folder_are_read_and_written_freely() {
    let bench = bench("confined-inside");

    for path in [
        "notlar.csv".to_owned(),
        "alt/yeni.txt".to_owned(),
        "./alt/../notlar.csv".to_owned(),
        text(&bench.folder.join("yok").join("yeni.txt")),
    ] {
        assert_eq!(bench.read(&path), Verdict::Allow, "{path}");
        let write = json!({ "file_path": path, "content": "x" });
        assert_eq!(bench.verdict("Write", &write), Verdict::Allow, "{path}");
    }
    for (tool, input) in [
        ("Glob", json!({ "pattern": "**/*.csv" })),
        ("Grep", json!({ "pattern": "a" })),
        ("LS", json!({ "path": text(&bench.folder) })),
    ] {
        assert_eq!(bench.verdict(tool, &input), Verdict::Allow, "{tool}");
    }
}

#[test]
fn every_way_to_write_a_path_outside_is_refused() {
    let bench = bench("confined-outside");
    let beside = text(&bench.folder) + "-2/a.txt";

    for path in [
        text(&bench.outside.join("gizli.txt")),
        text(&bench.outside.join("yeni.txt")),
        "../dışarısı/gizli.txt".to_owned(),
        "alt/../../dışarısı/gizli.txt".to_owned(),
        "yok/../../dışarısı/gizli.txt".to_owned(),
        "..".to_owned(),
        "~/notlar.txt".to_owned(),
        beside,
    ] {
        bench.assert_out(&path);
    }
}

#[test]
fn search_that_leads_out_or_nobody_can_follow_is_refused() {
    let bench = bench("confined-glob");
    let out = text(&bench.outside).replace('\\', "/");

    for pattern in [
        format!("{out}/*"),
        "../**/*.txt".to_owned(),
        "*/../../dışarısı/*".to_owned(),
        format!("{{alt,{out}}}/*"),
    ] {
        let input = json!({ "pattern": pattern });
        assert_eq!(bench.verdict("Glob", &input), OUT, "{pattern}");
    }
}

/// Makes `link` lead to the folder `target` in every way this system lets an
/// ordinary user.
fn folder_links(folder: &Path, target: &Path) -> Vec<&'static str> {
    #[cfg(windows)]
    {
        let junction = Command::new("cmd")
            .args(["/C", "mklink", "/J"])
            .arg(folder.join("kavşak"))
            .arg(target)
            .output()
            .expect("cmd runs");
        assert!(junction.status.success(), "{junction:?}");
        if std::os::windows::fs::symlink_dir(target, folder.join("bağ")).is_ok() {
            vec!["kavşak", "bağ"]
        } else {
            eprintln!("SKIPPED: this user may not make symbolic links");
            vec!["kavşak"]
        }
    }
    #[cfg(unix)]
    {
        // Only so that the import is used here too.
        let _ = Command::new("true");
        std::os::unix::fs::symlink(target, folder.join("bağ")).expect("the link is made");
        vec!["bağ"]
    }
}

#[test]
fn link_or_junction_that_leads_out_is_refused_also_for_a_file_not_there_yet() {
    let bench = bench("confined-links");

    for link in folder_links(&bench.folder, &bench.outside) {
        for path in [
            link.to_owned(),
            format!("{link}/gizli.txt"),
            format!("{link}/yeni/dosya.txt"),
            format!("{link}/../{link}/gizli.txt"),
        ] {
            bench.assert_out(&path);
        }
        let below = json!({ "pattern": format!("{link}/**/*") });
        assert_eq!(bench.verdict("Glob", &below), OUT, "{link}");
    }
}

#[test]
fn link_that_leads_nowhere_yet_is_refused() {
    let bench = bench("confined-dangling");
    let gone = bench.outside.join("sonra");
    fs::create_dir(&gone).expect("made");
    let links = folder_links(&bench.folder, &gone);
    fs::remove_dir(&gone).expect("the empty folder goes");

    for link in links {
        bench.assert_out(&format!("{link}/a.txt"));
        bench.assert_out(link);
    }
}

#[test]
fn link_that_stays_in_the_folder_is_followed() {
    let bench = bench("confined-inner-link");

    for link in folder_links(&bench.folder, &bench.folder.join("alt")) {
        assert_eq!(bench.read(&format!("{link}/a.txt")), Verdict::Allow);
    }
}

#[cfg(windows)]
#[test]
fn spellings_only_windows_knows_change_nothing() {
    let bench = bench("confined-windows");
    let short = |path: &Path| {
        let asked = Command::new("cmd")
            .args(["/C", "for", "%I", "in", "(.)", "do", "@echo", "%~sI"])
            .current_dir(path)
            .output()
            .expect("cmd runs");
        String::from_utf8_lossy(&asked.stdout).trim().to_owned()
    };
    let inside = text(&bench.folder.join("notlar.csv"));
    let secret = text(&bench.outside.join("gizli.txt"));

    for path in [
        inside.to_ascii_uppercase(),
        format!(r"\\?\{inside}"),
        format!(r"{}\notlar.csv", short(&bench.folder)),
        inside.replace('\\', "/"),
    ] {
        // Asked about where the usual rules do not know the spelling.
        assert_ne!(bench.read(&path), OUT, "{path}");
    }
    for path in [
        secret.to_ascii_uppercase(),
        format!(r"\\?\{secret}"),
        format!(r"\\.\{secret}"),
        format!(r"{}\gizli.txt", short(&bench.outside)),
        format!(r"\\?\{}\..\dışarısı\gizli.txt", text(&bench.folder)),
        format!("/{}", secret.replace(":\\", "/").replace('\\', "/")),
        secret[2..].to_owned(),
        r"C:gizli.txt".to_owned(),
        r".. \dışarısı\gizli.txt".to_owned(),
        r"\\localhost\C$\Windows\win.ini".to_owned(),
        r"//localhost/C$/Windows/win.ini".to_owned(),
        r"\\?\UNC\localhost\C$\Windows\win.ini".to_owned(),
        r"Q:\a.txt".to_owned(),
    ] {
        bench.assert_out(&path);
    }
}

#[test]
fn every_command_is_asked_whatever_the_mode_and_the_rules_say() {
    let bench = bench("confined-shell");

    for tool in ["Bash", "PowerShell", CODEX_COMMAND_TOOL] {
        for command in ["ls", "cat notlar.csv", "git status"] {
            let input = json!({ "command": command });
            assert_eq!(bench.verdict(tool, &input), ASKED, "{tool} {command}");
            let call = ToolCall {
                tool,
                input: &input,
            };
            assert!(bench.policy().session_grant(call).is_none(), "{command}");
            assert!(bench.policy().saved_pattern(call).is_none(), "{command}");
        }
    }
    let unknown = json!({});
    let call = ToolCall {
        tool: "mcp__disk__kaydet",
        input: &unknown,
    };
    assert_eq!(bench.policy().evaluate(call), ASKED);
    assert!(bench.policy().session_grant(call).is_none());
}

#[test]
fn what_is_refused_everywhere_and_by_the_user_stays_so() {
    let bench = bench("confined-floor");
    let mut policy = bench.policy();
    policy.rules = vec![CommandRule::new("curl *", RuleDecision::Deny).expect("valid rule")];
    let sign_in = json!({ "file_path": "~/.claude/.credentials.json" });
    let curl = json!({ "command": "curl example.com" });

    assert_eq!(
        policy.evaluate(ToolCall {
            tool: "Read",
            input: &sign_in
        }),
        Verdict::Deny(DenyReason::Floor)
    );
    assert_eq!(
        policy.evaluate(ToolCall {
            tool: "Bash",
            input: &curl
        }),
        Verdict::Deny(DenyReason::UserRule)
    );
}

#[test]
fn session_with_a_project_is_judged_as_before() {
    let bench = bench("confined-off");
    let policy = Policy {
        confined: false,
        ..bench.policy()
    };
    let outside = json!({ "file_path": text(&bench.outside.join("gizli.txt")) });
    let command = json!({ "command": "ls" });

    let verdict = |tool, input| policy.evaluate(ToolCall { tool, input });
    assert_eq!(verdict("Read", &outside), ASKED);
    assert_eq!(verdict("Bash", &command), Verdict::Allow);
}

#[test]
fn agent_of_a_plugin_cannot_be_kept_in_a_folder() {
    assert!(can_confine(AgentKind::Codex) && can_confine(AgentKind::Gemini));
    assert!(!can_confine(AgentKind::Plugin));
}
