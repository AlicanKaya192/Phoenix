//! Runs one `claude` session over stream-json and records it.
//!
//! usage: drive --name <scenario> --mode <permission mode> --decision <allow|deny>
//!              --prompt <text> [--resume <session id>] [--sources <setting sources>]

use serde_json::{Value, json};
use spike_s0_1_claude::broker::{APPROVE_TOOL, DECISION_VARIABLE, LOG_VARIABLE, SERVER_NAME};
use spike_s0_1_claude::redact::Redactor;
use std::collections::HashMap;
use std::env;
use std::error::Error;
use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::{ExitCode, Stdio};
use std::time::Duration;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::{Child, Command};

type Failure = Box<dyn Error>;

const RUN_TIMEOUT: Duration = Duration::from_secs(300);
const WORK_ROOT: &str = "spikes/s0-1-claude/calisma";
/// Non-ASCII letters and a space on purpose: paths like this must work.
const WORK_DIR_SUFFIX: &str = " ığüşöç";
const EXTRA_IDENTIFIERS_VARIABLE: &str = "PHOENIX_SPIKE_REDACT";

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
            eprintln!("drive: {error}");
            ExitCode::FAILURE
        }
    }
}

struct Scenario {
    name: String,
    mode: String,
    decision: String,
    prompt: String,
    resume: Option<String>,
    sources: Option<String>,
}

impl Scenario {
    fn from_args() -> Result<Self, Failure> {
        let arguments: Vec<String> = env::args().skip(1).collect();
        let mut options: HashMap<&str, &str> = HashMap::new();
        for pair in arguments.chunks(2) {
            match pair {
                [key, value] => options.insert(key.trim_start_matches("--"), value),
                _ => return Err("every option needs a value".into()),
            };
        }
        let required = |key: &str| {
            options
                .get(key)
                .map(|value| value.to_string())
                .ok_or_else(|| format!("missing --{key}"))
        };
        Ok(Self {
            name: required("name")?,
            mode: required("mode")?,
            decision: required("decision")?,
            prompt: required("prompt")?,
            resume: options.get("resume").map(|value| value.to_string()),
            sources: options.get("sources").map(|value| value.to_string()),
        })
    }
}

async fn run() -> Result<Value, Failure> {
    let scenario = Scenario::from_args()?;
    let work_dir = env::current_dir()?
        .join(WORK_ROOT)
        .join(format!("{}{WORK_DIR_SUFFIX}", scenario.name));
    fs::create_dir_all(&work_dir)?;
    let broker_log = work_dir.join("broker.jsonl");

    let mut child = spawn_claude(&scenario, &work_dir, &broker_log)?;
    let recording = record(&mut child, &scenario.prompt, &work_dir);
    let outcome = tokio::time::timeout(RUN_TIMEOUT, recording).await;
    if outcome.is_err() {
        child.kill().await?;
        return Err(format!("no result within {RUN_TIMEOUT:?}; session stopped").into());
    }
    let (lines, result) = outcome??;
    Ok(json!({
        "scenario": scenario.name,
        "lines": lines,
        "session_id": result["session_id"],
        "subtype": result["subtype"],
        "is_error": result["is_error"],
        "exit": child.wait().await?.code(),
    }))
}

fn spawn_claude(scenario: &Scenario, work_dir: &Path, broker_log: &Path) -> Result<Child, Failure> {
    let broker = env::current_exe()?.with_file_name(format!("broker{}", env::consts::EXE_SUFFIX));
    let mcp_config = json!({ "mcpServers": { SERVER_NAME: {
        "command": broker,
        "args": ["mcp"],
        "env": { DECISION_VARIABLE: scenario.decision, LOG_VARIABLE: broker_log }
    }}});
    let hook_command = format!(
        "\"{}\" hook",
        broker.display().to_string().replace('\\', "/")
    );
    let settings = json!({ "hooks": { "PreToolUse": [{
        "matcher": "*",
        "hooks": [{ "type": "command", "command": hook_command }]
    }]}});

    let mut command = Command::new("claude");
    command
        .args(["-p", "--verbose", "--include-hook-events"])
        .args([
            "--input-format",
            "stream-json",
            "--output-format",
            "stream-json",
        ])
        .args(["--model", "haiku", "--permission-mode", &scenario.mode])
        .args([
            "--mcp-config",
            &mcp_config.to_string(),
            "--strict-mcp-config",
        ])
        .arg("--permission-prompt-tool")
        .arg(format!("mcp__{SERVER_NAME}__{APPROVE_TOOL}"))
        .args(["--settings", &settings.to_string()]);
    if let Some(session) = &scenario.resume {
        command.args(["--resume", session]);
    }
    if let Some(sources) = &scenario.sources {
        command.args(["--setting-sources", sources]);
    }
    let stderr = File::create(work_dir.join("stderr.txt"))?;
    Ok(command
        .current_dir(work_dir)
        .env(LOG_VARIABLE, broker_log)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::from(stderr))
        .kill_on_drop(true)
        .spawn()?)
}

/// Sends the prompt, then copies the stream to a raw file and a redacted
/// cassette until the turn's `result` message arrives.
async fn record(
    child: &mut Child,
    prompt: &str,
    work_dir: &Path,
) -> Result<(usize, Value), Failure> {
    let mut stdin = child.stdin.take().ok_or("stdin is piped")?;
    let stdout = child.stdout.take().ok_or("stdout is piped")?;
    let message = json!({ "type": "user", "message": { "role": "user", "content": prompt } });
    stdin.write_all(format!("{message}\n").as_bytes()).await?;

    let redactor = Redactor::new(
        &machine_identifiers()
            .iter()
            .map(String::as_str)
            .collect::<Vec<_>>(),
    );
    let mut raw = File::create(work_dir.join("ham.jsonl"))?;
    let mut cassette = File::create(cassette_path(work_dir))?;
    let mut lines = BufReader::new(stdout).lines();
    let mut count = 0;
    while let Some(line) = lines.next_line().await? {
        count += 1;
        writeln!(raw, "{line}")?;
        writeln!(cassette, "{}", redactor.redact_line(&line))?;
        let parsed: Value = serde_json::from_str(&line).unwrap_or(Value::Null);
        if parsed["type"] == "result" {
            // Closing stdin tells the CLI no further turn is coming.
            drop(stdin);
            return Ok((count, parsed));
        }
    }
    Err("stream ended without a result message".into())
}

fn cassette_path(work_dir: &Path) -> PathBuf {
    work_dir.join("kaset.jsonl")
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
