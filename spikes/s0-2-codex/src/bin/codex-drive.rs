//! Runs one Codex turn through `codex app-server` and records it.
//!
//! usage: codex-drive --name <scenario> --approval <policy> --sandbox <mode>
//!                    --decision <accept|decline> --prompt <text>

use serde_json::{Value, json};
use spike_s0_1_claude::redact::Redactor;
use spike_s0_2_codex::{APPROVAL_METHODS, Decision, reply_to_server};
use std::collections::HashMap;
use std::env;
use std::error::Error;
use std::fs::{self, File};
use std::io::Write;
use std::path::Path;
use std::process::{ExitCode, Stdio};
use std::time::Duration;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader, Lines};
use tokio::process::{ChildStdin, ChildStdout, Command};

type Failure = Box<dyn Error>;

const RUN_TIMEOUT: Duration = Duration::from_secs(300);
const WORK_ROOT: &str = "spikes/s0-2-codex/calisma";
/// Non-ASCII letters and a space on purpose: paths like this must work.
const WORK_DIR_SUFFIX: &str = " ığüşöç";
/// npm installs Codex as a command script on Windows.
const CODEX_PROGRAM: &str = if cfg!(windows) { "codex.cmd" } else { "codex" };
const EXTRA_IDENTIFIERS_VARIABLE: &str = "PHOENIX_SPIKE_REDACT";
const TOOL_ITEM_TYPES: [&str; 2] = ["commandExecution", "fileChange"];

fn main() -> ExitCode {
    let runtime = tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
        .expect("runtime starts");
    match runtime.block_on(run()) {
        Ok(summary) => {
            println!("{summary}");
            ExitCode::SUCCESS
        }
        Err(error) => {
            eprintln!("codex-drive: {error}");
            ExitCode::FAILURE
        }
    }
}

fn options() -> Result<HashMap<String, String>, Failure> {
    let arguments: Vec<String> = env::args().skip(1).collect();
    arguments
        .chunks(2)
        .map(|pair| match pair {
            [key, value] => Ok((key.trim_start_matches("--").to_owned(), value.clone())),
            _ => Err("every option needs a value".into()),
        })
        .collect()
}

async fn run() -> Result<Value, Failure> {
    let options = options()?;
    let option = |key: &str| {
        options
            .get(key)
            .cloned()
            .ok_or_else(|| format!("missing --{key}"))
    };
    let name = option("name")?;
    let work_dir = env::current_dir()?
        .join(WORK_ROOT)
        .join(format!("{name}{WORK_DIR_SUFFIX}"));
    fs::create_dir_all(&work_dir)?;

    let mut child = Command::new(CODEX_PROGRAM)
        .arg("app-server")
        .current_dir(&work_dir)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::from(File::create(work_dir.join("stderr.txt"))?))
        .kill_on_drop(true)
        .spawn()?;
    let mut session = Session::open(
        child.stdin.take().ok_or("stdin is piped")?,
        child.stdout.take().ok_or("stdout is piped")?,
        &work_dir,
        Decision::from_setting(&option("decision")?),
    )?;
    let (approval, sandbox, prompt) = (option("approval")?, option("sandbox")?, option("prompt")?);
    let turn = session.run_turn(&work_dir, &approval, &sandbox, &prompt);
    let outcome = tokio::time::timeout(RUN_TIMEOUT, turn).await;
    // The app server keeps running after a turn; stop the process this spike started.
    child.kill().await?;
    match outcome {
        Ok(turn_status) => Ok(session.summary(&name, turn_status?)),
        Err(_) => Err(format!("turn did not complete within {RUN_TIMEOUT:?}").into()),
    }
}

/// One app-server connection: records every line and answers server requests.
struct Session {
    stdin: ChildStdin,
    lines: Lines<BufReader<ChildStdout>>,
    raw: File,
    cassette: File,
    redactor: Redactor,
    decision: Decision,
    approvals: Vec<Value>,
    tool_items: Vec<Value>,
    token_usage: Value,
}

impl Session {
    fn open(
        stdin: ChildStdin,
        stdout: ChildStdout,
        work_dir: &Path,
        decision: Decision,
    ) -> Result<Self, Failure> {
        let identifiers = machine_identifiers();
        Ok(Self {
            stdin,
            lines: BufReader::new(stdout).lines(),
            raw: File::create(work_dir.join("ham.jsonl"))?,
            cassette: File::create(work_dir.join("kaset.jsonl"))?,
            redactor: Redactor::new(&identifiers.iter().map(String::as_str).collect::<Vec<_>>()),
            decision,
            approvals: Vec::new(),
            tool_items: Vec::new(),
            token_usage: Value::Null,
        })
    }

    async fn run_turn(
        &mut self,
        work_dir: &Path,
        approval: &str,
        sandbox: &str,
        prompt: &str,
    ) -> Result<Value, Failure> {
        let client =
            json!({ "name": "phoenix-spike", "title": "Phoenix spike", "version": "0.0.0" });
        self.request(1, "initialize", json!({ "clientInfo": client }))
            .await?;
        self.send(&json!({ "method": "initialized" })).await?;
        let thread = self
            .request(
                2,
                "thread/start",
                json!({ "cwd": work_dir, "approvalPolicy": approval, "sandbox": sandbox }),
            )
            .await?;
        let input = json!([{ "type": "text", "text": prompt }]);
        self.request(
            3,
            "turn/start",
            json!({ "threadId": thread["thread"]["id"], "input": input }),
        )
        .await?;
        loop {
            let message = self.next_message().await?;
            if message["method"] == "turn/completed" {
                return Ok(message["params"]["turn"]["status"].clone());
            }
        }
    }

    async fn request(&mut self, id: u64, method: &str, params: Value) -> Result<Value, Failure> {
        self.send(&json!({ "id": id, "method": method, "params": params }))
            .await?;
        loop {
            let message = self.next_message().await?;
            if message["id"] == id && message.get("method").is_none() {
                return match message.get("error") {
                    Some(error) => Err(format!("{method} failed: {error}").into()),
                    None => Ok(message["result"].clone()),
                };
            }
        }
    }

    async fn send(&mut self, message: &Value) -> Result<(), Failure> {
        writeln!(self.raw, "> {message}")?;
        Ok(self
            .stdin
            .write_all(format!("{message}\n").as_bytes())
            .await?)
    }

    async fn next_message(&mut self) -> Result<Value, Failure> {
        let line = self
            .lines
            .next_line()
            .await?
            .ok_or("app server closed its output")?;
        writeln!(self.raw, "{line}")?;
        writeln!(self.cassette, "{}", self.redactor.redact_line(&line))?;
        let message: Value = serde_json::from_str(&line)?;
        self.tally(&message);
        if let Some(reply) = reply_to_server(&message, self.decision) {
            self.send(&reply).await?;
        }
        Ok(message)
    }

    fn tally(&mut self, message: &Value) {
        let Some(method) = message["method"].as_str() else {
            return;
        };
        let params = &message["params"];
        if APPROVAL_METHODS.contains(&method) {
            self.approvals
                .push(json!({ "method": method, "itemId": params["itemId"] }));
        } else if method == "item/completed"
            && TOOL_ITEM_TYPES
                .iter()
                .any(|kind| params["item"]["type"] == *kind)
        {
            let item = &params["item"];
            self.tool_items
                .push(json!({ "id": item["id"], "type": item["type"], "status": item["status"] }));
        } else if method == "thread/tokenUsage/updated" {
            self.token_usage = params["tokenUsage"].clone();
        }
    }

    fn summary(&self, name: &str, turn_status: Value) -> Value {
        let asked = |item: &Value| {
            self.approvals
                .iter()
                .any(|approval| approval["itemId"] == item["id"])
        };
        let completed_unasked = self
            .tool_items
            .iter()
            .filter(|item| item["status"] == "completed" && !asked(item))
            .count();
        json!({
            "scenario": name,
            "turn": turn_status,
            "approvals": self.approvals.len(),
            "tool_items": self.tool_items.iter().map(|item| json!({
                "type": item["type"], "status": item["status"], "asked": asked(item)
            })).collect::<Vec<_>>(),
            "completed_without_approval": completed_unasked,
            "total_tokens": self.token_usage["total"]["totalTokens"],
            "last_tokens": self.token_usage["last"]["totalTokens"],
            "context_window": self.token_usage["modelContextWindow"],
        })
    }
}

fn machine_identifiers() -> Vec<String> {
    let from_variable = |name: &str| env::var(name).ok();
    let extra = from_variable(EXTRA_IDENTIFIERS_VARIABLE).unwrap_or_default();
    ["USERNAME", "USER", "COMPUTERNAME", "HOSTNAME"]
        .into_iter()
        .filter_map(from_variable)
        .chain(extra.split(',').map(str::to_owned))
        .collect()
}
