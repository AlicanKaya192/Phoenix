//! What makes the CLI ask before every tool call.
//!
//! Measured with `agy` 1.6.3. Three things hold together:
//!
//! - The CLI gets a settings folder of Phoenix's own, so nothing the user
//!   allowed for other programs counts here, and no plugin of theirs runs.
//!   Only their skills are named in it, which are texts for the model.
//! - `toolPermission: strict` makes it ask about files and commands. A hook
//!   makes it ask about every other tool too, and closes those that act
//!   later or through another agent. A hook that fails lets the call pass, so
//!   it adds to the setting and does not stand in for it.
//! - The session opens in an empty folder. The CLI runs the hooks and the
//!   servers a project brings in `.agents` as soon as a session opens there,
//!   and no setting turns that off. The model is told where the project is.

use crate::skills;
use serde_json::{Value, json};
use std::fs;
use std::io;
use std::path::{Path, PathBuf};

/// Tools that act when nobody watches, start agents whose calls look like
/// this one's, or wait for an answer Phoenix cannot give.
const CLOSED_TOOLS: &[&str] = &[
    "ask_question",
    "define_subagent",
    "invoke_subagent",
    "manage_subagents",
    "run_workflow",
    "schedule",
    "send_message",
    "swarm",
];
/// Seconds; the hook only prints a line.
const HOOK_TIMEOUT: u64 = 10;
/// How many folders may hold what earlier commands left in them.
const MOST_FOLDERS: usize = 1000;

#[derive(Debug, thiserror::Error)]
pub enum GateError {
    #[error("the settings of the Gemini CLI could not be written: {0}")]
    Unwritten(#[source] io::Error),
    #[error("there is no empty folder left to open a Gemini session in")]
    NoEmptyFolder,
}

/// Where a session opens, and what the CLI starts with.
#[derive(Debug)]
pub(crate) struct Gate {
    pub arguments: Vec<String>,
    /// An empty folder, never the project.
    pub opened_in: PathBuf,
    /// Where the CLI keeps its settings and what it writes for itself.
    pub home: PathBuf,
}

impl Gate {
    /// Writes the settings into `folder`, which must be closed to agents.
    /// Every session shares them, so they say nothing of a project.
    pub fn lay(folder: &Path, user_home: Option<&Path>) -> Result<Self, GateError> {
        let home = folder.join("home");
        write_settings(&home, user_home).map_err(GateError::Unwritten)?;
        Ok(Self {
            arguments: [
                "acp",
                "--gemini-dir",
                &home.to_string_lossy(),
                "--disable-telemetry",
            ]
            .map(str::to_owned)
            .to_vec(),
            opened_in: empty_folder(folder)?,
            home,
        })
    }
}

fn write_settings(home: &Path, user_home: Option<&Path>) -> io::Result<()> {
    let config = home.join("config");
    let cli = home.join("antigravity-cli");
    fs::create_dir_all(&config)?;
    fs::create_dir_all(&cli)?;
    let write = |file: PathBuf, content: Value| fs::write(file, content.to_string());
    write(
        cli.join("settings.json"),
        json!({ "toolPermission": "strict" }),
    )?;
    write(config.join("hooks.json"), hooks())?;
    write(config.join("mcp_config.json"), json!({ "mcpServers": {} }))?;
    write(config.join("skills.json"), skills::settings(user_home))?;
    // It brings tools that start agents, and is on by default.
    write(
        config.join("config.json"),
        json!({ "plugins": { "swarm": { "enabled": false } } }),
    )
}

/// The CLI asks every hook that matches; a refusal stands above a question.
fn hooks() -> Value {
    let answering = |matcher: &str, answer: Value| {
        json!({
            "matcher": matcher,
            "hooks": [{ "type": "command", "command": printing(&answer), "timeout": HOOK_TIMEOUT }],
        })
    };
    json!({ "phoenix": { "PreToolUse": [
        answering("*", json!({ "decision": "force_ask" })),
        answering(
            &CLOSED_TOOLS.join("|"),
            json!({ "decision": "deny", "reason": "Phoenix does not offer this tool" }),
        ),
    ] } })
}

/// The command that prints `answer`: `cmd` keeps the quotes as they are.
fn printing(answer: &Value) -> String {
    if cfg!(windows) {
        format!("echo {answer}")
    } else {
        format!("echo '{answer}'")
    }
}

/// The first folder that holds nothing. A command that forgot to go to the
/// project leaves its files where it ran, and a later session must not find
/// hooks among them. Nothing is deleted.
fn empty_folder(folder: &Path) -> Result<PathBuf, GateError> {
    for number in 1..=MOST_FOLDERS {
        let candidate = folder.join(format!("empty-{number}"));
        fs::create_dir_all(&candidate).map_err(GateError::Unwritten)?;
        let mut entries = fs::read_dir(&candidate).map_err(GateError::Unwritten)?;
        if entries.next().is_none() {
            return Ok(candidate);
        }
    }
    Err(GateError::NoEmptyFolder)
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_testkit::fresh_dir;

    fn folder() -> PathBuf {
        fresh_dir(
            &std::env::temp_dir().to_string_lossy(),
            "phoenix-gemini-gate",
        )
    }

    fn written(folder: &Path, file: &str) -> Value {
        let text = fs::read_to_string(folder.join("home").join(file)).expect(file);
        serde_json::from_str(&text).expect("JSON")
    }

    #[test]
    fn cli_gets_settings_of_its_own_that_ask_about_everything() {
        let folder = folder();

        let gate = Gate::lay(&folder, None).expect("the gate is written");

        let at = gate
            .arguments
            .iter()
            .position(|it| it == "--gemini-dir")
            .expect("a folder of its own");
        assert_eq!(Path::new(&gate.arguments[at + 1]), folder.join("home"));
        assert_eq!(gate.arguments[0], "acp");
        assert_eq!(
            written(&folder, "antigravity-cli/settings.json"),
            json!({ "toolPermission": "strict" })
        );
        assert_eq!(
            written(&folder, "config/mcp_config.json"),
            json!({ "mcpServers": {} })
        );
        assert_eq!(
            written(&folder, "config/config.json")["plugins"]["swarm"]["enabled"],
            false
        );
    }

    #[test]
    fn hook_asks_about_every_tool_and_closes_those_that_act_unseen() {
        let folder = folder();
        Gate::lay(&folder, None).expect("the gate is written");

        let hooks = written(&folder, "config/hooks.json");
        let told = |group: &Value| -> (String, Value) {
            let command = group["hooks"][0]["command"].as_str().expect("a command");
            let printed = command.trim_start_matches("echo ").trim_matches('\'');
            (
                group["matcher"].as_str().expect("a matcher").to_owned(),
                serde_json::from_str(printed).expect("what it prints is JSON"),
            )
        };
        let groups = hooks["phoenix"]["PreToolUse"].as_array().expect("groups");

        assert_eq!(
            told(&groups[0]),
            ("*".to_owned(), json!({ "decision": "force_ask" }))
        );
        let (matcher, answer) = told(&groups[1]);
        assert_eq!(answer["decision"], "deny");
        let closed: Vec<&str> = matcher.split('|').collect();
        for tool in ["schedule", "invoke_subagent", "run_workflow", "swarm"] {
            assert!(closed.contains(&tool), "{closed:?}");
        }
    }

    #[test]
    fn changed_settings_are_written_anew() {
        let folder = folder();
        Gate::lay(&folder, None).expect("the gate is written");
        let loose = folder.join("home/antigravity-cli/settings.json");
        fs::write(&loose, r#"{"toolPermission":"always-proceed"}"#).expect("a file");

        Gate::lay(&folder, None).expect("the gate is written");

        assert_eq!(
            written(&folder, "antigravity-cli/settings.json"),
            json!({ "toolPermission": "strict" })
        );
    }

    #[test]
    fn session_never_opens_where_an_earlier_command_left_something() {
        let folder = folder();
        let first = Gate::lay(&folder, None)
            .expect("the gate is written")
            .opened_in;
        let again = Gate::lay(&folder, None)
            .expect("the gate is written")
            .opened_in;
        assert_eq!(first, again, "an empty one is used again");

        fs::create_dir(first.join(".agents")).expect("a folder");
        let next = Gate::lay(&folder, None)
            .expect("the gate is written")
            .opened_in;

        assert_ne!(next, first);
        assert_eq!(fs::read_dir(&next).expect("a folder").count(), 0);
        assert!(first.join(".agents").is_dir(), "nothing is deleted");
    }

    #[test]
    fn the_users_own_skills_are_told_and_nothing_else_of_theirs() {
        let folder = folder();
        let user = folder.join("ev");
        for skills in [".gemini/config/skills", ".gemini/skills"] {
            fs::create_dir_all(user.join(skills)).expect("a folder");
        }
        fs::write(user.join(".gemini/config/hooks.json"), "{}").expect("a file");

        Gate::lay(&folder, Some(&user)).expect("the gate is written");

        let gemini = user.join(".gemini");
        assert_eq!(
            written(&folder, "config/skills.json"),
            json!({ "entries": [
                { "path": gemini.join("config").join("skills") },
                { "path": gemini.join("skills") },
            ] })
        );
        assert_ne!(written(&folder, "config/hooks.json"), json!({}));

        // What an earlier session wrote does not stay.
        Gate::lay(&folder, None).expect("the gate is written");
        assert_eq!(
            written(&folder, "config/skills.json"),
            json!({ "entries": [] })
        );
    }
}
