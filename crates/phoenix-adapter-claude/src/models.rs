//! Asking the CLI which models it offers.

use crate::cli::ClaudeCli;
use phoenix_platform::ProcessGroup;
use phoenix_protocol::AgentModel;
use serde_json::{Value, json};
use std::process::Stdio;
use std::time::Duration;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::{Child, Command};
use tokio::time::timeout;

/// The CLI's own entry for "whatever it would use anyway".
pub(crate) const DEFAULT_MODEL: &str = "default";
const REQUEST_ID: &str = "phoenix-models";
const ANSWER_TIMEOUT: Duration = Duration::from_secs(30);

impl ClaudeCli {
    /// The models the CLI offers this account now, from its answer to
    /// `initialize`; no message is sent, so no turn runs. The answer also
    /// describes the account, which is not read. `None` when the CLI gives
    /// no list in time.
    pub async fn models(&self) -> Option<Vec<AgentModel>> {
        let mut command = Command::new(self.program());
        command
            .args(["-p", "--verbose"])
            .args(["--input-format", "stream-json"])
            .args(["--output-format", "stream-json"])
            .args(["--setting-sources", "project"])
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .kill_on_drop(true);
        // Project settings may start programs. Nobody who could not replace
        // the CLI itself can put any in the folder it is installed in.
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
    let request = json!({
        "type": "control_request",
        "request_id": REQUEST_ID,
        "request": { "subtype": "initialize" },
    });
    let mut stdin = child.stdin.take()?;
    stdin
        .write_all(format!("{request}\n").as_bytes())
        .await
        .ok()?;
    let mut lines = BufReader::new(child.stdout.take()?).lines();
    while let Some(line) = lines.next_line().await.ok()? {
        let Ok(message) = serde_json::from_str::<Value>(&line) else {
            continue;
        };
        if message["type"] == "control_response" && message["response"]["request_id"] == REQUEST_ID
        {
            let listed = message["response"]["response"]["models"].as_array()?;
            return Some(listed.iter().filter_map(model).collect());
        }
    }
    None
}

/// An entry without an id cannot be chosen, so it is left out.
fn model(entry: &Value) -> Option<AgentModel> {
    let id = entry["value"].as_str()?;
    Some(AgentModel {
        id: id.to_owned(),
        name: entry["displayName"].as_str().unwrap_or(id).to_owned(),
        description: entry["description"].as_str().unwrap_or_default().to_owned(),
        is_default: id == DEFAULT_MODEL,
    })
}
