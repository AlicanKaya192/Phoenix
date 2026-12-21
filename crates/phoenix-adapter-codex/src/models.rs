//! Asking the app server which models it offers.

use crate::cli::CodexCli;
use crate::protocol::{INITIALIZE_ID, initialize_request, initialized, request};
use phoenix_platform::ProcessGroup;
use phoenix_protocol::AgentModel;
use serde_json::{Value, json};
use std::process::Stdio;
use std::time::Duration;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader, Lines};
use tokio::process::{Child, ChildStdin, ChildStdout, Command};
use tokio::time::timeout;

const ANSWER_TIMEOUT: Duration = Duration::from_secs(30);
/// More pages than any account's list has; a server that never ends its
/// list is not followed for ever.
const MAX_PAGES: u64 = 20;

impl CodexCli {
    /// The models the app server offers this account now, without the ones
    /// it hides; no thread is started. `None` when it gives no list in time.
    pub async fn models(&self) -> Option<Vec<AgentModel>> {
        let mut command = Command::new(self.program());
        command
            .arg("app-server")
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .kill_on_drop(true);
        // A folder nobody can put project settings in who could not replace
        // the CLI itself.
        if let Some(folder) = self.program().parent() {
            command.current_dir(folder);
        }
        #[cfg(unix)]
        command.process_group(0);
        let mut child = command.spawn().ok()?;
        let group = child.id().and_then(|pid| ProcessGroup::holding(pid).ok());

        let models = timeout(ANSWER_TIMEOUT, ask(&mut child)).await;

        if let Some(group) = group {
            // Failure here means the processes are already gone.
            let _ = group.terminate();
        }
        let _ = child.kill().await;
        models.ok().flatten()
    }
}

async fn ask(child: &mut Child) -> Option<Vec<AgentModel>> {
    let mut server = Server {
        stdin: child.stdin.take()?,
        lines: BufReader::new(child.stdout.take()?).lines(),
    };
    server.send(&initialize_request()).await?;
    server.answer_to(INITIALIZE_ID).await?;
    server.send(&initialized()).await?;

    let mut models = Vec::new();
    let mut cursor = Value::Null;
    for page in 1..=MAX_PAGES {
        let id = INITIALIZE_ID + page;
        let params = json!({ "cursor": cursor });
        server.send(&request(id, "model/list", params)).await?;
        let result = server.answer_to(id).await?;
        models.extend(result["data"].as_array()?.iter().filter_map(model));
        cursor = result["nextCursor"].clone();
        if cursor.is_null() {
            break;
        }
    }
    Some(models)
}

struct Server {
    stdin: ChildStdin,
    lines: Lines<BufReader<ChildStdout>>,
}

impl Server {
    async fn send(&mut self, message: &Value) -> Option<()> {
        self.stdin
            .write_all(format!("{message}\n").as_bytes())
            .await
            .ok()
    }

    /// The result of request `id`; `None` when it failed or the server
    /// ended. What else the server says meanwhile is not for this list.
    async fn answer_to(&mut self, id: u64) -> Option<Value> {
        while let Some(line) = self.lines.next_line().await.ok()? {
            let Ok(mut message) = serde_json::from_str::<Value>(&line) else {
                continue;
            };
            if message["id"] == id && message.get("method").is_none() {
                return message.get_mut("result").map(Value::take);
            }
        }
        None
    }
}

/// `None` for a model the server hides from pickers or gives no id for.
fn model(entry: &Value) -> Option<AgentModel> {
    if entry["hidden"] == true {
        return None;
    }
    let id = entry["model"].as_str()?;
    Some(AgentModel {
        id: id.to_owned(),
        name: entry["displayName"].as_str().unwrap_or(id).to_owned(),
        description: entry["description"].as_str().unwrap_or_default().to_owned(),
        is_default: entry["isDefault"] == true,
    })
}
