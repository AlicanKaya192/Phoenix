//! What a tool call of the CLI is about, in the names Phoenix's policy
//! knows.
//!
//! The CLI tells a call with its own tool name and the very arguments it will
//! run with. What cannot be read for certain keeps the CLI's name, which the
//! policy does not know and asks about.

use phoenix_protocol::{ProgressStep, StepState};
use serde_json::{Value, json};
use std::path::{Component, Path, PathBuf};

/// The CLI's own list of steps.
const STEPS_TOOL: &str = "update_steps";
/// Its commands that still run. Input for one of them is a command itself.
const TASKS_TOOL: &str = "manage_task";
const QUIET_TASK_ACTIONS: &[&str] = &["kill", "list", "status"];
/// Its way to a tool of an MCP server.
const SERVER_TOOL: &str = "call_mcp_tool";
/// Phoenix's own server.
pub(crate) const OWN_SERVER: &str = "phoenix";
/// Before it calls a tool of a server, the model reads what it takes from a
/// file the CLI wrote below its settings, in a folder by the server's name.
const TOOL_DOCS: &str = "antigravity-cli/mcp";
/// The CLI runs commands in the system's usual shell.
pub(crate) const SHELL_TOOL: &str = if cfg!(windows) { "PowerShell" } else { "Bash" };

/// Where a session's calls act.
#[derive(Debug, Clone)]
pub(crate) struct Place {
    pub project: PathBuf,
    /// The empty folder the CLI was started in; a relative path means one
    /// below it.
    pub opened_in: PathBuf,
    /// The CLI's settings folder.
    pub home: PathBuf,
    /// The names of the MCP servers the session is given.
    pub servers: Vec<String>,
}

impl Place {
    /// Whether `path` is one of the files that describe the tools of a server
    /// the session was given.
    fn describes_a_tool(&self, path: &str) -> bool {
        let path = Path::new(path);
        let docs = self.home.join(TOOL_DOCS);
        self.servers
            .iter()
            .any(|server| path.starts_with(docs.join(server)))
            && !path.components().any(|part| part == Component::ParentDir)
    }

    /// What every command must begin with to run in the project.
    pub fn to_project(&self) -> String {
        let project = self.project.to_string_lossy();
        if cfg!(windows) {
            format!(
                "Set-Location -LiteralPath '{}';",
                project.replace('\'', "''")
            )
        } else {
            format!("cd '{}' &&", project.replace('\'', r"'\''"))
        }
    }

    /// The file `path` names, as a full path. `~` is left to the policy,
    /// which knows the home folder.
    fn file(&self, path: &str) -> String {
        if path.starts_with('~') || Path::new(path).is_absolute() {
            return path.to_owned();
        }
        self.opened_in.join(path).to_string_lossy().into_owned()
    }
}

#[derive(Debug, Clone, PartialEq)]
pub(crate) struct Call {
    pub id: String,
    pub tool: String,
    pub input: Value,
}

impl Call {
    /// `None` without an id or a name: there is then nothing to show.
    pub fn read(told: &Value, place: &Place) -> Option<Self> {
        let id = filled(&told["toolCallId"])?;
        let name = filled(&told["name"])?;
        let arguments = &told["rawInput"];
        let (tool, input) = known(name, arguments, place)
            .map(|(tool, input)| (tool.to_owned(), input))
            .or_else(|| server_tool(name, arguments, place))
            .unwrap_or_else(|| (name.to_owned(), arguments.clone()));
        Some(Self {
            id: id.to_owned(),
            tool,
            input,
        })
    }
}

fn filled(value: &Value) -> Option<&str> {
    value.as_str().filter(|text| !text.trim().is_empty())
}

/// A call of a tool of a server the session was given, as Claude names it.
fn server_tool(name: &str, arguments: &Value, place: &Place) -> Option<(String, Value)> {
    if name != SERVER_TOOL {
        return None;
    }
    let server = arguments["ServerName"].as_str()?;
    if !place.servers.iter().any(|given| given == server) {
        return None;
    }
    let tool = arguments["ToolName"].as_str()?;
    let is_plain = |sign: char| sign.is_ascii_alphanumeric() || matches!(sign, '_' | '-');
    if tool.is_empty() || !tool.chars().all(is_plain) {
        return None;
    }
    let input = match &arguments["Arguments"] {
        Value::Null => json!({}),
        input => input.clone(),
    };
    Some((format!("mcp__{server}__{tool}"), input))
}

/// Whether the call touches nothing but the CLI's own notes and the commands
/// the user already allowed.
pub(crate) fn is_quiet(told: &Value, place: &Place) -> bool {
    match told["name"].as_str() {
        Some("read_file") => told["rawInput"]["Path"]
            .as_str()
            .is_some_and(|path| place.describes_a_tool(path)),
        Some(STEPS_TOOL) => true,
        Some(TASKS_TOOL) => told["rawInput"]["Action"]
            .as_str()
            .is_some_and(|action| QUIET_TASK_ACTIONS.contains(&action)),
        _ => false,
    }
}

/// The CLI's own list of what it is doing, whole; `None` when the call is
/// not about it or a part of it is not understood.
pub(crate) fn steps(told: &Value) -> Option<Vec<ProgressStep>> {
    if told["name"] != STEPS_TOOL {
        return None;
    }
    let mut steps = Vec::new();
    for step in told["rawInput"]["steps"].as_array()? {
        let state = match step["status"].as_str()? {
            // One that failed is still to be done.
            "pending" | "failed" => StepState::Pending,
            "in_progress" => StepState::Running,
            "done" => StepState::Done,
            "skipped" => continue,
            _ => return None,
        };
        steps.push(ProgressStep {
            text: step["title"].as_str()?.to_owned(),
            state,
        });
    }
    Some(steps)
}

fn known(name: &str, arguments: &Value, place: &Place) -> Option<(&'static str, Value)> {
    let file = || filled(&arguments["Path"]).map(|path| place.file(path));
    Some(match name {
        "read_file" => ("Read", json!({ "file_path": file()? })),
        "write_file" => {
            let content = arguments["Content"].as_str()?;
            if arguments["Append"] == true {
                (
                    "Edit",
                    json!({ "file_path": file()?, "old_string": "", "new_string": content }),
                )
            } else {
                ("Write", json!({ "file_path": file()?, "content": content }))
            }
        }
        "edit_file" => edit(file()?, arguments)?,
        "run_command" => (
            SHELL_TOOL,
            command(filled(&arguments["CommandLine"])?, arguments, place),
        ),
        "search_web" => (
            "WebSearch",
            json!({ "query": filled(&arguments["query"])? }),
        ),
        _ => return None,
    })
}

/// One change, or several to the same file.
fn edit(file: String, arguments: &Value) -> Option<(&'static str, Value)> {
    let change = |part: &Value| {
        Some(json!({
            "old_string": part["Target"].as_str()?,
            "new_string": part["Replacement"].as_str()?,
        }))
    };
    let several = arguments["Edits"].as_array().filter(|all| !all.is_empty());
    let Some(several) = several else {
        let mut input = change(arguments)?;
        input["file_path"] = json!(file);
        return Some(("Edit", input));
    };
    // Both at once is nothing the CLI describes, so neither is told as all.
    if arguments.get("Target").is_some() {
        return None;
    }
    let edits: Option<Vec<Value>> = several.iter().map(change).collect();
    Some(("MultiEdit", json!({ "file_path": file, "edits": edits? })))
}

/// A command as it runs in the project. One that does not go there first
/// runs in the empty folder, and its card says so.
fn command(line: &str, arguments: &Value, place: &Place) -> Value {
    let purpose = arguments["toolSummary"].as_str().unwrap_or_default();
    match in_project(line, place) {
        Some(line) => json!({ "command": line, "description": purpose }),
        None => json!({
            "command": line,
            "description": format!("{purpose} [in {}]", place.opened_in.display()).trim(),
        }),
    }
}

/// What follows the step into the project. The model may write the path with
/// the other slashes; any other difference counts as another folder.
fn in_project<'a>(line: &'a str, place: &Place) -> Option<&'a str> {
    let step = place.to_project();
    let start = line.trim_start();
    let head = start.get(..step.len())?;
    let same = if cfg!(windows) {
        head.replace('/', "\\")
            .eq_ignore_ascii_case(&step.replace('/', "\\"))
    } else {
        head == step
    };
    let rest = start[step.len()..].trim();
    (same && !rest.is_empty()).then_some(rest)
}

/// What the tool or the CLI said in words.
pub(crate) fn said(told: &Value) -> String {
    let texts: Vec<&str> = told["content"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|part| part["content"]["text"].as_str())
        .collect();
    texts.join("\n")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(windows)]
    const PROJECT: &str = r"C:\Projeler\ali'nin işi";
    #[cfg(windows)]
    const EMPTY: &str = r"C:\Phoenix\empty-1";
    #[cfg(windows)]
    const HOME: &str = r"C:\Phoenix\home";
    #[cfg(windows)]
    const STEP: &str = r"Set-Location -LiteralPath 'C:\Projeler\ali''nin işi';";
    #[cfg(not(windows))]
    const PROJECT: &str = "/projeler/ali'nin işi";
    #[cfg(not(windows))]
    const EMPTY: &str = "/phoenix/empty-1";
    #[cfg(not(windows))]
    const HOME: &str = "/phoenix/home";
    #[cfg(not(windows))]
    const STEP: &str = r"cd '/projeler/ali'\''nin işi' &&";

    fn place() -> Place {
        Place {
            project: PathBuf::from(PROJECT),
            opened_in: PathBuf::from(EMPTY),
            home: PathBuf::from(HOME),
            servers: vec!["phoenix".to_owned(), "db".to_owned()],
        }
    }

    fn told(name: &str, arguments: Value) -> Value {
        json!({ "toolCallId": "call_1", "name": name, "rawInput": arguments })
    }

    fn read(name: &str, arguments: Value) -> (String, Value) {
        let call = Call::read(&told(name, arguments), &place()).expect("a call");
        (call.tool, call.input)
    }

    fn command_input(line: &str) -> Value {
        let (tool, input) = read(
            "run_command",
            json!({ "CommandLine": line, "toolSummary": "Lists files" }),
        );
        assert_eq!(tool, SHELL_TOOL);
        input
    }

    #[test]
    fn command_that_goes_to_the_project_first_is_shown_as_it_runs_there() {
        assert_eq!(place().to_project(), STEP);
        assert_eq!(
            command_input(&format!("{STEP} git status; rm b")),
            json!({ "command": "git status; rm b", "description": "Lists files" })
        );
    }

    #[test]
    fn command_that_runs_anywhere_else_says_where() {
        for line in [
            "git status".to_owned(),
            STEP.to_owned(),
            // The words of the step, with something of its own in between.
            format!("{} x", STEP.replace("ali", "veli")),
            format!("echo a {STEP} rm b"),
        ] {
            let input = command_input(&line);
            assert_eq!(input["command"], line, "nothing is cut off");
            assert!(
                input["description"].as_str().unwrap().contains(EMPTY),
                "{input}"
            );
        }
    }

    #[cfg(windows)]
    #[test]
    fn step_into_the_project_may_be_written_with_the_other_slashes() {
        let line = format!("{} dir", STEP.replace('\\', "/").to_lowercase());
        // Only ASCII letters are compared without their case.
        assert_eq!(command_input(&line)["command"], "dir");
    }

    #[test]
    fn relative_file_is_the_one_below_the_folder_the_cli_runs_in() {
        let file = |path: &str| read("read_file", json!({ "Path": path })).1["file_path"].clone();
        let below = Path::new(EMPTY).join("not.txt");
        let full = Path::new(PROJECT).join("not.txt");

        assert_eq!(file("not.txt"), below.to_string_lossy().as_ref());
        assert_eq!(
            file(&full.to_string_lossy()),
            full.to_string_lossy().as_ref()
        );
        assert_eq!(file("~/.ssh/id"), "~/.ssh/id");
    }

    #[test]
    fn new_file_and_added_lines_are_told_apart() {
        let path = Path::new(PROJECT).join("not.txt");
        let path = path.to_string_lossy();
        assert_eq!(
            read("write_file", json!({ "Path": path, "Content": "bir" })),
            (
                "Write".to_owned(),
                json!({ "file_path": path, "content": "bir" })
            )
        );
        assert_eq!(
            read(
                "write_file",
                json!({ "Path": path, "Content": "bir", "Append": true })
            ),
            (
                "Edit".to_owned(),
                json!({ "file_path": path, "old_string": "", "new_string": "bir" })
            )
        );
    }

    #[test]
    fn every_change_of_an_edit_is_told() {
        let path = Path::new(PROJECT).join("not.txt");
        let path = path.to_string_lossy();
        let one = json!({ "Path": path, "Target": "a", "Replacement": "b" });
        assert_eq!(
            read("edit_file", one.clone()),
            (
                "Edit".to_owned(),
                json!({ "file_path": path, "old_string": "a", "new_string": "b" })
            )
        );

        let parts =
            json!([{ "Target": "a", "Replacement": "b" }, { "Target": "c", "Replacement": "" }]);
        let (tool, input) = read("edit_file", json!({ "Path": path, "Edits": parts }));
        assert_eq!(tool, "MultiEdit");
        assert_eq!(
            input["edits"],
            json!([
                { "old_string": "a", "new_string": "b" },
                { "old_string": "c", "new_string": "" },
            ])
        );

        let mut both = one;
        both["Edits"] = parts;
        assert_eq!(read("edit_file", both).0, "edit_file");
    }

    #[test]
    fn call_that_cannot_be_read_keeps_the_name_the_policy_asks_about() {
        for (name, arguments) in [
            ("read_file", json!({})),
            ("write_file", json!({ "Path": "a" })),
            (
                "edit_file",
                json!({ "Path": "a", "Edits": [{ "Target": "a" }] }),
            ),
            ("run_command", json!({ "CommandLine": " " })),
            ("generate_image", json!({ "Prompt": "x" })),
        ] {
            assert_eq!(read(name, arguments.clone()), (name.to_owned(), arguments));
        }
        let mut nameless = told("read_file", json!({ "Path": "a" }));
        nameless["name"] = json!("");
        assert_eq!(Call::read(&nameless, &place()), None);
        let mut without_id = told("read_file", json!({ "Path": "a" }));
        without_id["toolCallId"] = Value::Null;
        assert_eq!(Call::read(&without_id, &place()), None);
    }

    #[test]
    fn search_of_the_web_is_told_with_its_words() {
        assert_eq!(
            read("search_web", json!({ "query": "phoenix" })),
            ("WebSearch".to_owned(), json!({ "query": "phoenix" }))
        );
    }

    #[test]
    fn list_of_steps_is_read_whole_or_not_at_all() {
        let step = |title: &str, status: &str| json!({ "title": title, "status": status });
        let read = |list: Value| steps(&told("update_steps", json!({ "steps": list })));
        let kept = |text: &str, state| ProgressStep {
            text: text.to_owned(),
            state,
        };

        assert_eq!(
            read(json!([
                step("a", "done"),
                step("b", "in_progress"),
                step("c", "pending"),
                step("d", "skipped"),
                step("e", "failed"),
            ])),
            Some(vec![
                kept("a", StepState::Done),
                kept("b", StepState::Running),
                kept("c", StepState::Pending),
                kept("e", StepState::Pending),
            ])
        );
        assert_eq!(read(json!([step("a", "done"), step("b", "paused")])), None);
        assert_eq!(read(json!([{ "status": "done" }])), None);
        assert_eq!(
            steps(&told(
                "manage_task",
                json!({ "steps": [step("a", "done")] })
            )),
            None
        );
    }

    /// Input for a running command is one more command.
    #[test]
    fn only_the_clis_own_notes_are_quiet() {
        let task = |action: &str| told("manage_task", json!({ "Action": action }));

        let is_quiet = |told: &Value| is_quiet(told, &place());
        assert!(is_quiet(&told("update_steps", json!({ "steps": [] }))));
        assert!(is_quiet(&task("list")) && is_quiet(&task("kill")));
        assert!(!is_quiet(&task("send_input")));
        assert!(!is_quiet(&told("manage_task", json!({}))));
        assert!(!is_quiet(&told("run_command", json!({ "Action": "list" }))));
    }

    #[test]
    fn what_describes_phoenixs_tools_is_read_without_a_word_and_nothing_beside_it() {
        let reading = |path: &str| {
            let path = format!("{HOME}/antigravity-cli/{path}");
            is_quiet(&told("read_file", json!({ "Path": path })), &place())
        };

        assert!(reading("mcp/phoenix/propose_plan.json"));
        assert!(reading("mcp/db/sorgula.json"));
        for other in [
            "settings.json",
            "mcp/baska/a.json",
            "mcp/phoenix2/a.json",
            "mcp/phoenix/../../settings.json",
        ] {
            assert!(!reading(other), "{other}");
        }
        let path = format!("{HOME}/antigravity-cli/mcp/phoenix/a.json");
        let writing = told("write_file", json!({ "Path": path, "Content": "x" }));
        assert!(!is_quiet(&writing, &place()));
    }

    #[test]
    fn tool_of_a_given_server_is_named_as_for_any_other_agent() {
        let call = |server: &str, tool: &str| {
            let steps = json!({ "steps": [] });
            json!({ "ServerName": server, "ToolName": tool, "Arguments": steps })
        };

        assert_eq!(
            read("call_mcp_tool", call("phoenix", "propose_plan")),
            (
                "mcp__phoenix__propose_plan".to_owned(),
                json!({ "steps": [] })
            )
        );
        let (name, _) = read("call_mcp_tool", call("db", "tablo-oku"));
        assert_eq!(name, "mcp__db__tablo-oku");
        for (server, tool) in [
            ("baska", "propose_plan"),
            ("Phoenix", "propose_plan"),
            ("phoenix", ""),
            ("phoenix", "a b"),
        ] {
            let (name, input) = read("call_mcp_tool", call(server, tool));
            assert_eq!(name, "call_mcp_tool", "{server} {tool}");
            assert_eq!(input, call(server, tool));
        }
    }
}
