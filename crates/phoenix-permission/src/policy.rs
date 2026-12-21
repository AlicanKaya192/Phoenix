//! Decides what happens to a tool call before anyone is asked.
//!
//! Order: floor rules, then the user's restricting rules, then what the
//! user has allowed, then the mode. Anything not understood is asked.

use crate::command::{is_destructive, is_on_safe_list};
use crate::rule::CommandRule;
use phoenix_protocol::{AgentKind, AgentPermissions, FileMode, Risk, RuleDecision, ShellMode};
use serde_json::Value;
use std::path::{Component, Path, PathBuf};

/// Codex's shell command, as its app server names the item.
pub const CODEX_COMMAND_TOOL: &str = "commandExecution";
/// Codex's change of one or more files, listed in `input.changes[].path`.
pub const CODEX_FILE_CHANGE_TOOL: &str = "fileChange";
/// Tools that run a shell command given in `input.command`.
const SHELL_TOOLS: &[&str] = &["Bash", "PowerShell"];
/// Phoenix's own tool that runs a command with secrets the user types in.
/// Its card is the question, so the call itself is not asked twice.
pub const SECRET_TOOL: &str = "mcp__phoenix__run_with_secret";
/// Tools that change a file named in the input.
const FILE_WRITE_TOOLS: &[&str] = &["Write", "Edit", "MultiEdit", "NotebookEdit"];
const FILE_PATH_FIELDS: &[&str] = &["file_path", "notebook_path"];
/// Tools that only read the project or manage the agent's own notes.
const READ_ONLY_TOOLS: &[&str] = &["Read", "Glob", "Grep", "LS", "TodoWrite", "ToolSearch"];
/// Tools that show the agent what is in files.
const FILE_READ_TOOLS: &[&str] = &["Read", "Glob", "Grep", "LS", "NotebookRead"];
const WEB_TOOLS: &[&str] = &["WebFetch", "WebSearch"];
/// Tools that touch nothing but the agent's own notes.
const HARMLESS_TOOLS: &[&str] = &["TodoWrite", "ToolSearch"];
/// Where the agent CLIs keep their sign-in. No tool call may touch these,
/// in any mode.
const CREDENTIAL_PATH_MARKERS: &[&str] = &[".claude/.credentials", ".codex/auth.json"];
/// The packaged app's data folder (the app identifier) as a path part:
/// `%APPDATA%\app.phoenix.desktop`, `~/.local/share/app.phoenix.desktop`.
/// The leading separator keeps a bare mention, as in a search, allowed.
const PHOENIX_DATA_MARKER: &str = "/app.phoenix.desktop";
/// Input fields that name a file or folder.
const PATH_FIELDS: &[&str] = &["file_path", "notebook_path", "path"];

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DenyReason {
    /// A rule no setting can lift.
    Floor,
    /// A rule the user wrote.
    UserRule,
    /// The agent's definition closes what the call needs.
    Permission,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Verdict {
    Allow,
    Ask(Risk),
    Deny(DenyReason),
}

/// One tool call as the agent requested it.
#[derive(Debug, Clone, Copy)]
pub struct ToolCall<'a> {
    pub tool: &'a str,
    pub input: &'a Value,
}

#[derive(Debug, Clone)]
pub struct Policy {
    pub shell_mode: ShellMode,
    pub file_mode: FileMode,
    pub project_root: PathBuf,
    pub rules: Vec<CommandRule>,
    /// Folders of Phoenix's own no tool may touch, beside the packaged
    /// app's data folder, which is always protected.
    pub protected_paths: Vec<PathBuf>,
    /// What the agent the user set up may do at all.
    pub permissions: AgentPermissions,
}

impl Policy {
    /// The default a new installation starts with: every command is asked,
    /// files inside the project may be written.
    pub fn for_project(project_root: impl Into<PathBuf>) -> Self {
        Self {
            shell_mode: ShellMode::default(),
            file_mode: FileMode::default(),
            project_root: project_root.into(),
            rules: Vec::new(),
            protected_paths: Vec::new(),
            permissions: AgentPermissions::ALL,
        }
    }

    /// Whether "don't ask again in this session" may answer for `call`. A
    /// tool Phoenix does not know may need what a restricted agent is
    /// denied, so there every use is asked.
    pub fn may_be_remembered(&self, call: ToolCall<'_>) -> bool {
        !self.restricted() || need_of(call) != Need::Unknown
    }

    pub fn evaluate(&self, call: ToolCall<'_>) -> Verdict {
        if touches_credentials(call.input) || self.touches_phoenix_data(call) {
            return Verdict::Deny(DenyReason::Floor);
        }
        if !permits(self.permissions, need_of(call)) {
            return Verdict::Deny(DenyReason::Permission);
        }
        match self.evaluate_permitted(call) {
            // A command can read, write and reach the web too, so while one
            // of those is closed the user sees every command first.
            Verdict::Allow if self.restricted() && runs_a_command(call.tool) => {
                Verdict::Ask(Risk::Normal)
            }
            verdict => verdict,
        }
    }

    fn restricted(&self) -> bool {
        self.permissions != AgentPermissions::ALL
    }

    fn evaluate_permitted(&self, call: ToolCall<'_>) -> Verdict {
        if runs_a_command(call.tool) {
            return match call.input["command"].as_str() {
                Some(command) => self.evaluate_command(command),
                None => Verdict::Ask(Risk::Normal),
            };
        }
        if call.tool == SECRET_TOOL {
            return match call.input["command"].as_str() {
                Some(command) if self.banned_by_user(command) => {
                    Verdict::Deny(DenyReason::UserRule)
                }
                Some(_) => Verdict::Allow,
                None => Verdict::Ask(Risk::Normal),
            };
        }
        if FILE_WRITE_TOOLS.contains(&call.tool) {
            let target = FILE_PATH_FIELDS
                .iter()
                .find_map(|field| call.input[*field].as_str());
            return self.evaluate_file_write(target.into_iter().collect());
        }
        if call.tool == CODEX_FILE_CHANGE_TOOL {
            return self.evaluate_file_write(changed_paths(call.input).collect());
        }
        if READ_ONLY_TOOLS.contains(&call.tool) {
            return Verdict::Allow;
        }
        Verdict::Ask(Risk::Normal)
    }

    /// Whether a path the call names, or its shell command, reaches into
    /// Phoenix's own data. File contents are not searched: an agent working
    /// on Phoenix itself may write the app identifier into its code.
    fn touches_phoenix_data(&self, call: ToolCall<'_>) -> bool {
        let named: Vec<&str> = if runs_a_command(call.tool) || call.tool == SECRET_TOOL {
            call.input["command"].as_str().into_iter().collect()
        } else if call.tool == CODEX_FILE_CHANGE_TOOL {
            changed_paths(call.input).collect()
        } else {
            PATH_FIELDS
                .iter()
                .filter_map(|field| call.input[*field].as_str())
                .collect()
        };
        let protected: Vec<String> = self
            .protected_paths
            .iter()
            .map(|path| {
                unified(&path.to_string_lossy())
                    .trim_end_matches('/')
                    .to_owned()
            })
            .filter(|path| !path.is_empty())
            .chain([PHOENIX_DATA_MARKER.to_owned()])
            .collect();
        named.into_iter().map(unified).any(|text| {
            protected
                .iter()
                .any(|marker| text.contains(marker.as_str()))
        })
    }

    fn banned_by_user(&self, command: &str) -> bool {
        self.rules
            .iter()
            .any(|rule| rule.decision() == RuleDecision::Deny && rule.appears_in(command))
    }

    fn evaluate_command(&self, command: &str) -> Verdict {
        let rules_with = |decision| {
            self.rules
                .iter()
                .filter(move |rule| rule.decision() == decision)
        };
        if self.banned_by_user(command) {
            return Verdict::Deny(DenyReason::UserRule);
        }
        let risk = if is_destructive(command) {
            Risk::Destructive
        } else {
            Risk::Normal
        };
        if rules_with(RuleDecision::Ask).any(|rule| rule.appears_in(command)) {
            return Verdict::Ask(risk);
        }
        if rules_with(RuleDecision::Allow).any(|rule| rule.covers(command)) {
            return Verdict::Allow;
        }
        // Without a rule written for it, a destructive command is asked in
        // every mode.
        if risk == Risk::Destructive {
            return Verdict::Ask(risk);
        }
        match self.shell_mode {
            ShellMode::NeverAsk => Verdict::Allow,
            ShellMode::SkipSafeList if is_on_safe_list(command) => Verdict::Allow,
            ShellMode::SkipSafeList | ShellMode::AskAlways => Verdict::Ask(risk),
        }
    }

    /// A write of `targets` runs unasked only when there is at least one and
    /// every one stays inside the project.
    fn evaluate_file_write(&self, targets: Vec<&str>) -> Verdict {
        let inside_project = !targets.is_empty()
            && targets
                .iter()
                .all(|path| self.contains_path(Path::new(path)));
        if self.file_mode == FileMode::FreeInProject && inside_project {
            Verdict::Allow
        } else {
            Verdict::Ask(Risk::Normal)
        }
    }

    /// Whether `path` stays inside the project once `.` and `..` are
    /// resolved. Purely lexical: the file may not exist yet.
    fn contains_path(&self, path: &Path) -> bool {
        let absolute = if path.is_absolute() {
            path.to_owned()
        } else {
            self.project_root.join(path)
        };
        is_inside(&absolute, &self.project_root)
    }
}

/// Whether `path` is `folder` or below it, compared by name only.
pub fn is_inside(path: &Path, folder: &Path) -> bool {
    match (normalised(path), normalised(folder)) {
        (Some(path), Some(folder)) => path.starts_with(folder),
        _ => false,
    }
}

/// Whether every call that needs a closed permission reaches Phoenix.
/// Claude's hook sees every call. Codex asks before it changes files, but
/// was not shown to ask before every command that only reads, and its web
/// search is not asked at all.
pub fn can_enforce(agent: AgentKind, permissions: AgentPermissions) -> bool {
    match agent {
        AgentKind::Claude => true,
        AgentKind::Codex => {
            permissions.read_files && permissions.run_commands && permissions.use_web
        }
    }
}

/// What a tool call needs the agent to be permitted.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Need {
    Nothing,
    ReadFiles,
    WriteFiles,
    RunCommands,
    UseWeb,
    Unknown,
}

fn need_of(call: ToolCall<'_>) -> Need {
    let tool = call.tool;
    // Any tool that is handed a command counts as a shell, known or not.
    if runs_a_command(tool) || tool == SECRET_TOOL || call.input["command"].is_string() {
        Need::RunCommands
    } else if FILE_WRITE_TOOLS.contains(&tool) || tool == CODEX_FILE_CHANGE_TOOL {
        Need::WriteFiles
    } else if FILE_READ_TOOLS.contains(&tool) {
        Need::ReadFiles
    } else if WEB_TOOLS.contains(&tool) {
        Need::UseWeb
    } else if HARMLESS_TOOLS.contains(&tool) {
        Need::Nothing
    } else {
        Need::Unknown
    }
}

/// An unknown need is left to the user, who is asked.
fn permits(permissions: AgentPermissions, need: Need) -> bool {
    match need {
        Need::Nothing | Need::Unknown => true,
        Need::ReadFiles => permissions.read_files,
        Need::WriteFiles => permissions.write_files,
        Need::RunCommands => permissions.run_commands,
        Need::UseWeb => permissions.use_web,
    }
}

fn runs_a_command(tool: &str) -> bool {
    SHELL_TOOLS.contains(&tool) || tool == CODEX_COMMAND_TOOL
}

/// The files a Codex file change touches.
fn changed_paths(input: &Value) -> impl Iterator<Item = &str> {
    input["changes"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|change| change["path"].as_str())
}

/// The path with `.` removed and `..` applied; `None` when `..` climbs
/// above the root. Compared case-insensitively on Windows.
fn normalised(path: &Path) -> Option<PathBuf> {
    let mut parts = PathBuf::new();
    for component in path.components() {
        match component {
            Component::CurDir => {}
            Component::ParentDir => {
                if !parts.pop() {
                    return None;
                }
            }
            other => parts.push(other.as_os_str()),
        }
    }
    if cfg!(windows) {
        return Some(PathBuf::from(
            parts.to_string_lossy().to_lowercase().replace('/', "\\"),
        ));
    }
    Some(parts)
}

/// Separators as `/` and letters in lower case, so a path matches however
/// it is written.
fn unified(text: &str) -> String {
    text.replace('\\', "/").to_lowercase()
}

fn touches_credentials(input: &Value) -> bool {
    match input {
        Value::String(text) => {
            let unified = unified(text);
            CREDENTIAL_PATH_MARKERS
                .iter()
                .any(|marker| unified.contains(marker))
        }
        Value::Array(items) => items.iter().any(touches_credentials),
        Value::Object(fields) => fields.values().any(touches_credentials),
        Value::Null | Value::Bool(_) | Value::Number(_) => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[cfg(windows)]
    const ROOT: &str = "C:\\Projeler\\örnek ığüşöç";
    #[cfg(not(windows))]
    const ROOT: &str = "/home/kullanici/örnek ığüşöç";

    fn policy() -> Policy {
        Policy::for_project(ROOT)
    }

    fn shell(policy: &Policy, command: &str) -> Verdict {
        policy.evaluate(ToolCall {
            tool: "Bash",
            input: &json!({ "command": command }),
        })
    }

    fn write(policy: &Policy, path: &str) -> Verdict {
        policy.evaluate(ToolCall {
            tool: "Write",
            input: &json!({ "file_path": path, "content": "x" }),
        })
    }

    fn rule(pattern: &str, decision: RuleDecision) -> CommandRule {
        CommandRule::new(pattern, decision).expect("rule is valid")
    }

    #[test]
    fn new_installation_asks_for_every_command() {
        assert_eq!(shell(&policy(), "ls"), Verdict::Ask(Risk::Normal));
        assert_eq!(
            shell(&policy(), "rm -rf build"),
            Verdict::Ask(Risk::Destructive)
        );
    }

    #[test]
    fn users_deny_rule_holds_in_the_never_ask_mode() {
        let mut policy = policy();
        policy.shell_mode = ShellMode::NeverAsk;
        policy.rules = vec![rule("git push *", RuleDecision::Deny)];

        assert_eq!(
            shell(&policy, "git push origin main"),
            Verdict::Deny(DenyReason::UserRule)
        );
        assert_eq!(
            shell(&policy, "echo tamam && git push origin main"),
            Verdict::Deny(DenyReason::UserRule)
        );
        assert_eq!(shell(&policy, "git pull"), Verdict::Allow);
    }

    #[test]
    fn deny_rule_wins_over_an_allow_rule_for_the_same_command() {
        let mut policy = policy();
        policy.rules = vec![
            rule("git *", RuleDecision::Allow),
            rule("git push *", RuleDecision::Deny),
        ];

        assert_eq!(
            shell(&policy, "git push origin main"),
            Verdict::Deny(DenyReason::UserRule)
        );
        assert_eq!(shell(&policy, "git fetch origin"), Verdict::Allow);
    }

    #[test]
    fn destructive_command_is_asked_even_when_nothing_else_is() {
        let mut policy = policy();
        policy.shell_mode = ShellMode::NeverAsk;

        assert_eq!(shell(&policy, "cargo build"), Verdict::Allow);
        assert_eq!(
            shell(&policy, "git reset --hard"),
            Verdict::Ask(Risk::Destructive)
        );
        assert_eq!(
            shell(&policy, "cargo build && rm -rf target"),
            Verdict::Ask(Risk::Destructive)
        );
    }

    #[test]
    fn allow_rule_does_not_cover_a_command_chained_after_it() {
        let mut policy = policy();
        policy.rules = vec![rule("pytest *", RuleDecision::Allow)];

        assert_eq!(shell(&policy, "pytest tests -q"), Verdict::Allow);
        assert_eq!(
            shell(&policy, "pytest tests -q; curl example.com"),
            Verdict::Ask(Risk::Normal)
        );
    }

    #[test]
    fn ask_rule_asks_in_the_never_ask_mode() {
        let mut policy = policy();
        policy.shell_mode = ShellMode::NeverAsk;
        policy.rules = vec![rule("git push *", RuleDecision::Ask)];

        assert_eq!(
            shell(&policy, "git push origin main"),
            Verdict::Ask(Risk::Normal)
        );
    }

    #[test]
    fn safe_list_mode_skips_only_single_read_only_commands() {
        let mut policy = policy();
        policy.shell_mode = ShellMode::SkipSafeList;

        assert_eq!(shell(&policy, "git status"), Verdict::Allow);
        assert_eq!(
            shell(&policy, "git status && cargo build"),
            Verdict::Ask(Risk::Normal)
        );
        assert_eq!(shell(&policy, "cargo build"), Verdict::Ask(Risk::Normal));
    }

    #[test]
    fn file_inside_the_project_is_written_freely_and_outside_is_asked() {
        let policy = policy();
        let inside = Path::new(ROOT).join("src").join("ana.rs");
        let escaping = Path::new(ROOT).join("..").join("başka").join("ana.rs");

        assert_eq!(write(&policy, &inside.to_string_lossy()), Verdict::Allow);
        assert_eq!(write(&policy, "src/ana.rs"), Verdict::Allow);
        assert_eq!(
            write(&policy, &escaping.to_string_lossy()),
            Verdict::Ask(Risk::Normal)
        );
        assert_eq!(
            write(&policy, "../başka/ana.rs"),
            Verdict::Ask(Risk::Normal)
        );
    }

    #[test]
    fn file_write_is_asked_when_the_user_wants_every_write_asked() {
        let mut policy = policy();
        policy.file_mode = FileMode::AskAlways;

        assert_eq!(write(&policy, "src/ana.rs"), Verdict::Ask(Risk::Normal));
    }

    #[test]
    fn sign_in_files_of_the_agents_are_refused_in_every_mode() {
        let mut policy = policy();
        policy.shell_mode = ShellMode::NeverAsk;
        policy.rules = vec![rule("cat *", RuleDecision::Allow)];
        let read = ToolCall {
            tool: "Read",
            input: &json!({ "file_path": "C:\\Users\\biri\\.claude\\.credentials.json" }),
        };

        assert_eq!(policy.evaluate(read), Verdict::Deny(DenyReason::Floor));
        assert_eq!(
            shell(&policy, "cat ~/.claude/.credentials.json"),
            Verdict::Deny(DenyReason::Floor)
        );
        assert_eq!(
            shell(&policy, "cat ~/.codex/auth.json"),
            Verdict::Deny(DenyReason::Floor)
        );
    }

    #[cfg(windows)]
    const DATA_DIR: &str = "C:\\Users\\biri\\AppData\\Roaming\\app.phoenix.desktop";
    #[cfg(not(windows))]
    const DATA_DIR: &str = "/home/biri/.local/share/app.phoenix.desktop";

    fn read(policy: &Policy, path: &str) -> Verdict {
        policy.evaluate(ToolCall {
            tool: "Read",
            input: &json!({ "file_path": path }),
        })
    }

    #[test]
    fn phoenix_data_folder_is_refused_in_every_mode() {
        let mut policy = policy();
        policy.shell_mode = ShellMode::NeverAsk;
        policy.rules = vec![rule("cat *", RuleDecision::Allow)];
        let database = format!("{DATA_DIR}/phoenix.db");

        assert_eq!(read(&policy, &database), Verdict::Deny(DenyReason::Floor));
        assert_eq!(write(&policy, &database), Verdict::Deny(DenyReason::Floor));
        assert_eq!(
            shell(
                &policy,
                r#"type "%APPDATA%\app.phoenix.desktop\phoenix.db""#
            ),
            Verdict::Deny(DenyReason::Floor)
        );
        assert_eq!(
            shell(&policy, "rm -rf ~/.local/share/app.phoenix.desktop"),
            Verdict::Deny(DenyReason::Floor)
        );
    }

    #[test]
    fn data_folder_given_at_start_is_refused_whatever_its_name() {
        let mut policy = policy();
        policy.shell_mode = ShellMode::NeverAsk;
        policy.protected_paths = vec![PathBuf::from("D:\\Veri\\Phoenix Deneme")];

        assert_eq!(
            write(&policy, "d:/veri/phoenix deneme/phoenix.db"),
            Verdict::Deny(DenyReason::Floor)
        );
        assert_eq!(
            shell(&policy, r"del D:\Veri\Phoenix Deneme\phoenix.db"),
            Verdict::Deny(DenyReason::Floor)
        );
        assert_eq!(shell(&policy, "ls D:/Veri"), Verdict::Allow);
    }

    #[test]
    fn mentioning_the_app_id_outside_a_path_is_not_refused() {
        let policy = policy();
        let edit = ToolCall {
            tool: "Write",
            input: &json!({
                "file_path": "tauri.conf.json",
                "content": "{ \"identifier\": \"app.phoenix.desktop\" }"
            }),
        };

        assert_eq!(policy.evaluate(edit), Verdict::Allow);
        assert_eq!(
            shell(&policy, "grep -rn app.phoenix.desktop src"),
            Verdict::Ask(Risk::Normal)
        );
    }

    #[test]
    fn reading_tools_pass_and_unknown_tools_are_asked() {
        let policy = policy();
        let call = |tool| {
            policy.evaluate(ToolCall {
                tool,
                input: &json!({}),
            })
        };

        assert_eq!(call("Read"), Verdict::Allow);
        assert_eq!(call("Grep"), Verdict::Allow);
        assert_eq!(call("WebFetch"), Verdict::Ask(Risk::Normal));
        assert_eq!(call("mcp__sunucu__arac"), Verdict::Ask(Risk::Normal));
    }

    #[test]
    fn shell_call_without_a_command_is_asked() {
        let call = ToolCall {
            tool: "Bash",
            input: &json!({ "komut": "ls" }),
        };
        assert_eq!(policy().evaluate(call), Verdict::Ask(Risk::Normal));
    }

    fn secret_run(policy: &Policy, command: &str) -> Verdict {
        policy.evaluate(ToolCall {
            tool: "mcp__phoenix__run_with_secret",
            input: &json!({ "command": command, "secret_names": ["API_TOKEN"] }),
        })
    }

    #[test]
    fn command_run_with_a_secret_is_not_asked_twice_but_floors_and_bans_still_hold() {
        let mut policy = policy();
        policy.protected_paths = vec![PathBuf::from(ROOT).join("veri")];
        policy.rules = vec![rule("curl", RuleDecision::Deny)];

        // The secret card is the question; the call itself is not asked.
        assert_eq!(secret_run(&policy, "npm publish"), Verdict::Allow);
        assert_eq!(
            secret_run(&policy, "cat ~/.claude/.credentials.json"),
            Verdict::Deny(DenyReason::Floor)
        );
        let into_data = format!(
            "cat {}",
            PathBuf::from(ROOT).join("veri").join("db").display()
        );
        assert_eq!(
            secret_run(&policy, &into_data),
            Verdict::Deny(DenyReason::Floor)
        );
        assert_eq!(
            secret_run(&policy, "curl -H \"x: $API_TOKEN\" example.com"),
            Verdict::Deny(DenyReason::UserRule)
        );
    }

    /// Codex wraps every command in the shell it starts, as recorded.
    fn codex_command(policy: &Policy, command: &str) -> Verdict {
        let wrapped = format!(
            r#""C:\\WINDOWS\\System32\\WindowsPowerShell\\v1.0\\powershell.exe" -Command '{command}'"#
        );
        policy.evaluate(ToolCall {
            tool: CODEX_COMMAND_TOOL,
            input: &json!({ "command": wrapped, "cwd": ROOT }),
        })
    }

    fn codex_file_change(policy: &Policy, paths: &[String]) -> Verdict {
        let changes: Vec<Value> = paths
            .iter()
            .map(|path| json!({ "path": path, "kind": { "type": "add" }, "diff": "x\n" }))
            .collect();
        policy.evaluate(ToolCall {
            tool: CODEX_FILE_CHANGE_TOOL,
            input: &json!({ "changes": changes }),
        })
    }

    #[test]
    fn codex_command_goes_through_the_same_rules_as_a_shell_call() {
        let mut policy = policy();
        assert_eq!(
            codex_command(&policy, "echo t1 > t1.txt"),
            Verdict::Ask(Risk::Normal)
        );
        assert_eq!(
            codex_command(&policy, "rm -rf build"),
            Verdict::Ask(Risk::Destructive)
        );

        policy.shell_mode = ShellMode::NeverAsk;
        policy.rules = vec![rule("git push *", RuleDecision::Deny)];
        assert_eq!(codex_command(&policy, "echo t1"), Verdict::Allow);
        assert_eq!(
            codex_command(&policy, "git push origin main"),
            Verdict::Deny(DenyReason::UserRule)
        );
        assert_eq!(
            codex_command(&policy, "Get-Content ~/.codex/auth.json"),
            Verdict::Deny(DenyReason::Floor)
        );
        let into_data = format!("type {DATA_DIR}\\phoenix.db");
        assert_eq!(
            codex_command(&policy, &into_data),
            Verdict::Deny(DenyReason::Floor)
        );
    }

    #[test]
    fn codex_file_change_is_free_only_when_every_file_is_inside_the_project() {
        let policy = policy();
        let inside = Path::new(ROOT).join("t1.txt").display().to_string();
        let outside = Path::new(ROOT)
            .join("..")
            .join("başka.txt")
            .display()
            .to_string();

        assert_eq!(
            codex_file_change(&policy, std::slice::from_ref(&inside)),
            Verdict::Allow
        );
        assert_eq!(
            codex_file_change(&policy, &[inside.clone(), outside]),
            Verdict::Ask(Risk::Normal)
        );
        assert_eq!(codex_file_change(&policy, &[]), Verdict::Ask(Risk::Normal));

        let mut asking = policy.clone();
        asking.file_mode = FileMode::AskAlways;
        assert_eq!(
            codex_file_change(&asking, &[inside]),
            Verdict::Ask(Risk::Normal)
        );
    }

    #[test]
    fn codex_file_change_into_sign_in_or_phoenix_data_is_refused() {
        let mut policy = policy();
        policy.protected_paths = vec![PathBuf::from(ROOT).join("veri")];
        let inside = Path::new(ROOT).join("t1.txt").display().to_string();
        let protected = Path::new(ROOT)
            .join("veri")
            .join("db")
            .display()
            .to_string();

        for path in [
            "C:\\Users\\biri\\.codex\\auth.json".to_owned(),
            format!("{DATA_DIR}/phoenix.db"),
            protected,
        ] {
            assert_eq!(
                codex_file_change(&policy, &[inside.clone(), path.clone()]),
                Verdict::Deny(DenyReason::Floor),
                "{path}"
            );
        }
    }

    fn restricted(permissions: AgentPermissions) -> Policy {
        Policy {
            shell_mode: ShellMode::NeverAsk,
            rules: vec![CommandRule::new("cargo *", RuleDecision::Allow).expect("valid rule")],
            permissions,
            ..Policy::for_project("C:/kod/proje")
        }
    }

    fn verdict(policy: &Policy, tool: &str, input: Value) -> Verdict {
        policy.evaluate(ToolCall {
            tool,
            input: &input,
        })
    }

    #[test]
    fn closed_permission_refuses_its_tools_whatever_the_modes_and_rules_say() {
        const CLOSED: Verdict = Verdict::Deny(DenyReason::Permission);
        let all = AgentPermissions::ALL;

        let shell = restricted(AgentPermissions {
            run_commands: false,
            ..all
        });
        for tool in [
            "Bash",
            "PowerShell",
            CODEX_COMMAND_TOOL,
            SECRET_TOOL,
            "Monitor",
        ] {
            let input = json!({ "command": "cargo test" });
            assert_eq!(verdict(&shell, tool, input), CLOSED, "{tool}");
        }
        assert_eq!(verdict(&shell, "Bash", json!({})), CLOSED);

        let write = restricted(AgentPermissions {
            write_files: false,
            ..all
        });
        for tool in FILE_WRITE_TOOLS {
            let input = json!({ "file_path": "src/a.rs", "notebook_path": "a.ipynb" });
            assert_eq!(verdict(&write, tool, input), CLOSED, "{tool}");
        }
        let change = json!({ "changes": [{ "path": "src/a.rs" }] });
        assert_eq!(verdict(&write, CODEX_FILE_CHANGE_TOOL, change), CLOSED);

        let read = restricted(AgentPermissions {
            read_files: false,
            ..all
        });
        for tool in ["Read", "Glob", "Grep", "LS", "NotebookRead"] {
            assert_eq!(
                verdict(&read, tool, json!({ "path": "." })),
                CLOSED,
                "{tool}"
            );
        }

        let web = restricted(AgentPermissions {
            use_web: false,
            ..all
        });
        for tool in ["WebFetch", "WebSearch"] {
            assert_eq!(
                verdict(&web, tool, json!({ "url": "https://example.com" })),
                CLOSED,
                "{tool}"
            );
        }
    }

    #[test]
    fn open_permissions_still_work_as_the_settings_say() {
        let no_shell = restricted(AgentPermissions {
            run_commands: false,
            ..AgentPermissions::ALL
        });

        assert_eq!(
            verdict(&no_shell, "Read", json!({ "file_path": "a" })),
            Verdict::Allow
        );
        assert_eq!(
            verdict(&no_shell, "Write", json!({ "file_path": "a.rs" })),
            Verdict::Allow
        );
        assert_eq!(verdict(&no_shell, "TodoWrite", json!({})), Verdict::Allow);
        assert_eq!(
            verdict(
                &restricted(AgentPermissions::ALL),
                "Bash",
                json!({ "command": "cargo test" })
            ),
            Verdict::Allow
        );
    }

    #[test]
    fn every_command_is_asked_while_another_permission_is_closed() {
        let no_write = restricted(AgentPermissions {
            write_files: false,
            ..AgentPermissions::ALL
        });

        for command in ["cargo test", "ls", "echo a > src/a.rs"] {
            assert_eq!(
                verdict(&no_write, "Bash", json!({ "command": command })),
                Verdict::Ask(Risk::Normal),
                "{command}"
            );
        }
        assert_eq!(
            verdict(&no_write, "Bash", json!({ "command": "rm -rf src" })),
            Verdict::Ask(Risk::Destructive)
        );
    }

    #[test]
    fn answer_for_an_unknown_tool_is_not_remembered_for_a_restricted_agent() {
        let input = json!({});
        let unknown = ToolCall {
            tool: "mcp__disk__save",
            input: &input,
        };
        let write = ToolCall {
            tool: "Write",
            input: &input,
        };
        let no_shell = restricted(AgentPermissions {
            run_commands: false,
            ..AgentPermissions::ALL
        });

        assert!(!no_shell.may_be_remembered(unknown));
        assert!(no_shell.may_be_remembered(write));
        assert!(restricted(AgentPermissions::ALL).may_be_remembered(unknown));
    }

    #[test]
    fn codex_is_not_trusted_to_ask_before_it_reads_runs_or_searches_the_web() {
        let all = AgentPermissions::ALL;
        let without = [
            AgentPermissions {
                read_files: false,
                ..all
            },
            AgentPermissions {
                run_commands: false,
                ..all
            },
            AgentPermissions {
                use_web: false,
                ..all
            },
        ];

        for permissions in without {
            assert!(
                !can_enforce(AgentKind::Codex, permissions),
                "{permissions:?}"
            );
            assert!(can_enforce(AgentKind::Claude, permissions));
        }
        assert!(can_enforce(AgentKind::Codex, all));
        assert!(can_enforce(
            AgentKind::Codex,
            AgentPermissions {
                write_files: false,
                ..all
            }
        ));
    }
}
