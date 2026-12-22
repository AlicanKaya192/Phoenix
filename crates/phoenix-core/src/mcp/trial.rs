//! Starting a server once to see which tools it offers.
//!
//! What it says is data from a program nobody has checked: it is read up to
//! a limit, cleaned and cut before anyone sees it.

use crate::guidelines::is_invisible;
use crate::secret;
use phoenix_platform::{ProcessGroup, ProgramError, program};
use phoenix_protocol::{McpLaunch, McpTool, McpTrial};
use phoenix_store::mask_secrets;
use serde_json::{Value, json};
use std::io;
use std::path::Path;
use std::process::Stdio;
use std::time::Duration;
use tokio::io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader};
use tokio::process::{Child, ChildStdin, ChildStdout, Command};

/// A first start may have to fetch the server itself (`npx`).
const TIME_LIMIT: Duration = Duration::from_secs(60);
/// More than any list of tools needs, in bytes.
const OUTPUT_LIMIT: u64 = 4 * 1024 * 1024;
const TOOL_LIMIT: usize = 200;
/// In characters.
const NAME_LIMIT: usize = 80;
const DESCRIPTION_LIMIT: usize = 200;
const PROTOCOL_VERSION: &str = "2025-06-18";
const INITIALIZE_ID: u64 = 1;
const TOOLS_ID: u64 = 2;
/// What Phoenix tells its own helper, which no server may learn.
const PHOENIX_VARIABLES: &str = "PHOENIX_";

pub(super) async fn run(launch: &McpLaunch, folder: &Path) -> McpTrial {
    run_within(TIME_LIMIT, launch, folder).await
}

async fn run_within(limit: Duration, launch: &McpLaunch, folder: &Path) -> McpTrial {
    let command = match program(&launch.command, &launch.args) {
        Ok(command) => command,
        Err(ProgramError::ArgumentNotSafe(argument)) => {
            return McpTrial::ArgumentNotSafe { argument };
        }
        Err(ProgramError::NotFound | ProgramError::NotAbsolute) => {
            return McpTrial::ProgramNotFound;
        }
    };
    let Ok((mut child, group)) = start(command.into(), launch, folder) else {
        return McpTrial::NotStarted;
    };
    let (Some(stdin), Some(stdout)) = (child.stdin.take(), child.stdout.take()) else {
        return McpTrial::NotStarted;
    };
    let outcome = match tokio::time::timeout(limit, tools(stdin, stdout)).await {
        Ok(Heard::Tools(result)) => listed(&result, launch),
        Ok(Heard::Nonsense) => McpTrial::NotUnderstood,
        Ok(Heard::TooMuch) => McpTrial::TooMuchOutput,
        Ok(Heard::End) => McpTrial::Ended {
            code: ended_with(&mut child).await,
        },
        Err(_) => McpTrial::TimedOut,
    };
    // Failure here means the processes are already gone.
    let _ = group.terminate();
    let _ = child.kill().await;
    outcome
}

/// Starts the server in a group of its own, so that nothing it starts can
/// outlive the trial; where no group can hold it, it does not run.
fn start(
    mut command: Command,
    launch: &McpLaunch,
    folder: &Path,
) -> io::Result<(Child, ProcessGroup)> {
    for (name, _) in std::env::vars_os() {
        if name.to_string_lossy().starts_with(PHOENIX_VARIABLES) {
            command.env_remove(name);
        }
    }
    command
        .current_dir(folder)
        .envs(
            launch
                .environment
                .iter()
                .map(|(name, value)| (name, &value.0)),
        )
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        // It may hold anything, a value the server was given included.
        .stderr(Stdio::null())
        .kill_on_drop(true);
    ProcessGroup::hold_back(command.as_std_mut());
    let child = command.spawn()?;
    let pid = child
        .id()
        .ok_or_else(|| io::Error::other("it has no process"))?;
    let group = ProcessGroup::let_go(pid)?
        .ok_or_else(|| io::Error::other("no group can hold the process"))?;
    Ok((child, group))
}

/// The exit code of a server that closed its output, if it is ending.
async fn ended_with(child: &mut Child) -> Option<i32> {
    const GOING: Duration = Duration::from_secs(2);
    let status = tokio::time::timeout(GOING, child.wait()).await;
    status.ok()?.ok()?.code()
}

enum Heard {
    /// The result that has the list.
    Tools(Value),
    /// An answer, but not one of an MCP server.
    Nonsense,
    TooMuch,
    End,
}

async fn tools(mut stdin: ChildStdin, stdout: ChildStdout) -> Heard {
    let mut lines = BufReader::new(stdout.take(OUTPUT_LIMIT));
    let initialize = json!({
        "jsonrpc": "2.0",
        "id": INITIALIZE_ID,
        "method": "initialize",
        "params": {
            "protocolVersion": PROTOCOL_VERSION,
            "capabilities": {},
            "clientInfo": { "name": "phoenix", "version": env!("CARGO_PKG_VERSION") },
        },
    });
    // A server that no longer reads has ended or is about to; the end of
    // its output tells.
    let _ = write(&mut stdin, &[initialize]).await;
    match answer_to(INITIALIZE_ID, &mut lines).await {
        Ok(result) if result["protocolVersion"].is_string() => {}
        Ok(_) => return Heard::Nonsense,
        Err(heard) => return heard,
    }
    let initialized = json!({ "jsonrpc": "2.0", "method": "notifications/initialized" });
    let list = json!({ "jsonrpc": "2.0", "id": TOOLS_ID, "method": "tools/list" });
    let _ = write(&mut stdin, &[initialized, list]).await;
    match answer_to(TOOLS_ID, &mut lines).await {
        Ok(result) if result["tools"].is_array() => Heard::Tools(result),
        Ok(_) => Heard::Nonsense,
        Err(heard) => heard,
    }
}

async fn write(stdin: &mut ChildStdin, messages: &[Value]) -> io::Result<()> {
    let text: String = messages
        .iter()
        .map(|message| format!("{message}\n"))
        .collect();
    stdin.write_all(text.as_bytes()).await?;
    stdin.flush().await
}

/// The result of the request `id`, past whatever else the server writes.
async fn answer_to(
    id: u64,
    lines: &mut BufReader<tokio::io::Take<ChildStdout>>,
) -> Result<Value, Heard> {
    let mut line = Vec::new();
    loop {
        line.clear();
        let read = lines.read_until(b'\n', &mut line).await;
        if lines.get_ref().limit() == 0 {
            return Err(Heard::TooMuch);
        }
        if !matches!(read, Ok(length) if length > 0) {
            return Err(Heard::End);
        }
        // Many servers greet on their output although they should not.
        let Ok(mut message) = serde_json::from_slice::<Value>(&line) else {
            continue;
        };
        // A request of the server's own may carry the same id.
        if message["id"] == id && message.get("method").is_none() {
            return match message.get_mut("result") {
                Some(result) => Ok(result.take()),
                None => Err(Heard::Nonsense),
            };
        }
    }
}

fn listed(result: &Value, launch: &McpLaunch) -> McpTrial {
    let all = result["tools"].as_array().map_or(&[][..], Vec::as_slice);
    let values: Vec<&str> = launch
        .environment
        .values()
        .map(|value| value.0.as_str())
        .collect();
    McpTrial::Answered {
        more: all.len() > TOOL_LIMIT || result["nextCursor"].is_string(),
        tools: all
            .iter()
            .take(TOOL_LIMIT)
            .map(|tool| McpTool {
                name: shown(&tool["name"], NAME_LIMIT, &values),
                description: shown(&tool["description"], DESCRIPTION_LIMIT, &values),
            })
            .collect(),
    }
}

/// One line of the text, without what does not show and without any of the
/// `values` the server was given, cut to `limit`.
fn shown(text: &Value, limit: usize, values: &[&str]) -> String {
    let visible: String = text
        .as_str()
        .unwrap_or_default()
        .chars()
        .filter(|char| char.is_whitespace() || !is_invisible(*char))
        .collect();
    // Before anything is cut: a part of a value would not be recognised.
    let hidden = secret::hide_all(&visible, values.iter().copied());
    let words = mask_secrets(&hidden)
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    if words.chars().count() <= limit {
        return words;
    }
    let start: String = words.chars().take(limit - 1).collect();
    format!("{}…", start.trim_end())
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_protocol::SecretText;
    use phoenix_store::MASK;
    use std::collections::BTreeMap;

    fn launch(value: &str) -> McpLaunch {
        McpLaunch {
            command: String::new(),
            args: Vec::new(),
            environment: BTreeMap::from([("A".to_owned(), SecretText(value.to_owned()))]),
        }
    }

    #[test]
    fn what_a_server_says_is_one_cleaned_line_of_a_readable_length() {
        let said = json!("Notlarda\n  arar.\u{202e}\u{200b} <b>kalın</b>");
        assert_eq!(
            shown(&said, DESCRIPTION_LIMIT, &[]),
            "Notlarda arar. <b>kalın</b>"
        );
        assert_eq!(shown(&json!(null), NAME_LIMIT, &[]), "");

        let long = shown(&json!("ş".repeat(500)), NAME_LIMIT, &[]);
        assert_eq!(long.chars().count(), NAME_LIMIT);
        assert!(long.ends_with('…'));
    }

    #[test]
    fn value_the_server_was_given_is_not_in_what_it_says() {
        let value = "cok-gizli-deger";
        // Cut in the middle, the value would no longer be found.
        let filler = "a".repeat(DESCRIPTION_LIMIT - 8);
        let result = json!({ "tools": [
            { "name": value, "description": format!("{filler} {value}") },
        ]});

        let trial = listed(&result, &launch(value));

        let McpTrial::Answered { tools, .. } = trial else {
            panic!("the list is read");
        };
        assert_eq!(tools[0].name, MASK);
        assert!(!tools[0].description.contains("cok-g"), "{tools:?}");
    }

    #[test]
    fn list_longer_than_shown_says_so() {
        let many: Vec<Value> = (0..=TOOL_LIMIT)
            .map(|nth| json!({ "name": format!("arac-{nth}") }))
            .collect();
        let is_more = |result: Value| match listed(&result, &launch("")) {
            McpTrial::Answered { tools, more } => (tools.len(), more),
            other => panic!("the list is read: {other:?}"),
        };

        assert_eq!(is_more(json!({ "tools": many })), (TOOL_LIMIT, true));
        assert_eq!(
            is_more(json!({ "tools": [], "nextCursor": "2" })),
            (0, true)
        );
        assert_eq!(is_more(json!({ "tools": many[..2] })), (2, false));
    }
}
