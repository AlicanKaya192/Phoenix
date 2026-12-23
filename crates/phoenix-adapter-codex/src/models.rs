//! Asking the app server what it knows without a turn: which models it
//! offers and how much of the account's quota is used.

use crate::cli::CodexCli;
use crate::protocol::{INITIALIZE_ID, initialize_request, initialized, quota_windows, request};
use phoenix_platform::ProcessGroup;
use phoenix_protocol::{AgentModel, QuotaWindow, efforts_to_choose};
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
        let mut running = Running::start(self)?;
        let models = timeout(ANSWER_TIMEOUT, ask_for_models(&mut running.server)).await;
        running.end().await;
        models.ok().flatten()
    }

    /// The account's windows now; empty when the app server does not say.
    pub async fn usage(&self) -> Vec<QuotaWindow> {
        let Some(mut running) = Running::start(self) else {
            return Vec::new();
        };
        let limits = timeout(ANSWER_TIMEOUT, ask_for_limits(&mut running.server)).await;
        running.end().await;
        limits.ok().flatten().unwrap_or_default()
    }
}

/// An app server started for one question.
struct Running {
    server: Server,
    child: Child,
    group: Option<ProcessGroup>,
}

impl Running {
    fn start(cli: &CodexCli) -> Option<Self> {
        let mut command = Command::new(cli.program());
        command
            .arg("app-server")
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .kill_on_drop(true);
        // A folder nobody can put project settings in who could not replace
        // the CLI itself.
        if let Some(folder) = cli.program().parent() {
            command.current_dir(folder);
        }
        ProcessGroup::hold_back(command.as_std_mut());
        let mut child = command.spawn().ok()?;
        let group = ProcessGroup::let_go(child.id()?).ok()?;
        let server = Server {
            stdin: child.stdin.take()?,
            lines: BufReader::new(child.stdout.take()?).lines(),
        };
        Some(Self {
            server,
            child,
            group,
        })
    }

    async fn end(mut self) {
        if let Some(group) = self.group {
            // Failure here means the processes are already gone.
            let _ = group.terminate();
        }
        let _ = self.child.kill().await;
    }
}

async fn ask_for_limits(server: &mut Server) -> Option<Vec<QuotaWindow>> {
    server.greet().await?;
    let id = INITIALIZE_ID + 1;
    let question = request(id, "account/rateLimits/read", Value::Null);
    server.send(&question).await?;
    let result = server.answer_to(id).await?;
    Some(quota_windows(&result["rateLimits"]))
}

async fn ask_for_models(server: &mut Server) -> Option<Vec<AgentModel>> {
    server.greet().await?;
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
    async fn greet(&mut self) -> Option<()> {
        self.send(&initialize_request()).await?;
        self.answer_to(INITIALIZE_ID).await?;
        self.send(&initialized()).await
    }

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
        efforts: efforts_to_choose(
            entry["supportedReasoningEfforts"]
                .as_array()
                .into_iter()
                .flatten()
                .filter_map(|level| level["reasoningEffort"].as_str().map(str::to_owned)),
        ),
    })
}
