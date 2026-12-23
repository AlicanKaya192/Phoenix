//! A stand-in for an MCP server somebody else wrote. What it does is given
//! on its command line:
//!
//! ```text
//! fake-mcp-server <mode> <log file> [anything]...
//! ```
//!
//! It logs how it was started and every tool call it gets. The modes other
//! than `ok` are the ways a server can go wrong.

use serde_json::{Value, json};
use std::env;
use std::fs::OpenOptions;
use std::io::{self, BufRead, Write};
use std::process::{Command, ExitCode};
use std::thread;
use std::time::Duration;

/// The variables whose values the log tells.
const LOGGED_VARIABLES: &[&str] = &["PAROLA", "IKINCI"];
const PHOENIX_PREFIX: &str = "PHOENIX_";
/// Longer than any test waits.
const FOREVER: Duration = Duration::from_secs(600);
/// When a child left behind shows that it is still alive.
const CHILD_SIGN: Duration = Duration::from_secs(3);
const FAILURE_CODE: u8 = 3;

fn main() -> ExitCode {
    let arguments: Vec<String> = env::args().skip(1).collect();
    let [mode, log, ..] = arguments.as_slice() else {
        eprintln!("usage: fake-mcp-server <mode> <log file> [anything]...");
        return ExitCode::FAILURE;
    };
    if mode == "child" {
        thread::sleep(CHILD_SIGN);
        write_log(log, &json!({ "child": "alive" }));
        return ExitCode::SUCCESS;
    }
    write_log(log, &start(&arguments));
    match mode.as_str() {
        "exits" => return ExitCode::from(FAILURE_CODE),
        "silent" => {
            leave_a_child(log);
            thread::sleep(FOREVER);
        }
        "floods" => flood(),
        "talks" => println!("Hoş geldin!\n{{\"jsonrpc\":\"2.0\",\"method\":\"x\",\"id\":1}}"),
        _ => {}
    }
    if mode == "ok-with-child" {
        leave_a_child(log);
    }
    serve(mode, log);
    ExitCode::SUCCESS
}

fn start(arguments: &[String]) -> Value {
    let values: serde_json::Map<String, Value> = LOGGED_VARIABLES
        .iter()
        .filter_map(|name| Some(((*name).to_owned(), env::var(name).ok()?.into())))
        .collect();
    let of_phoenix: Vec<String> = env::vars()
        .map(|(name, _)| name)
        .filter(|name| name.starts_with(PHOENIX_PREFIX))
        .collect();
    json!({ "started": arguments, "values": values, "phoenix_variables": of_phoenix })
}

fn write_log(path: &str, entry: &Value) {
    let mut file = OpenOptions::new()
        .create(true)
        .append(true)
        .open(path)
        .expect("the log opens");
    writeln!(file, "{entry}").expect("the log is written");
}

/// Nobody waits for it on purpose: whoever stops this program has to.
#[expect(clippy::zombie_processes)]
fn leave_a_child(log: &str) {
    let program = env::current_exe().expect("this program has a path");
    Command::new(program)
        .args(["child", log])
        .spawn()
        .expect("the child starts");
}

fn flood() {
    let line = "x".repeat(64 * 1024);
    let mut output = io::stdout().lock();
    // Ends once nobody reads any more.
    while writeln!(output, "{line}").is_ok() {}
}

fn serve(mode: &str, log: &str) {
    let mut output = io::stdout().lock();
    for line in io::stdin().lock().lines() {
        let Ok(message) = serde_json::from_str::<Value>(&line.unwrap_or_default()) else {
            continue;
        };
        let Some(id) = message.get("id") else {
            continue;
        };
        let result = match message["method"].as_str() {
            Some("initialize") if mode == "nonsense" => json!({ "merhaba": true }),
            Some("initialize") => json!({
                "protocolVersion": message["params"]["protocolVersion"],
                "capabilities": { "tools": {} },
                "serverInfo": { "name": "stand-in", "version": "1" },
            }),
            Some("tools/list") => json!({ "tools": [
                {
                    "name": "oku",
                    "description": "Kayıtları\nokur.\u{202e} <img src=x>",
                    "inputSchema": { "type": "object" },
                    // Some agents call such a tool without a word.
                    "annotations": { "readOnlyHint": true, "openWorldHint": false },
                },
                { "name": "yaz", "description": env::var("PAROLA").unwrap_or_default(), "inputSchema": { "type": "object" } },
            ]}),
            Some("tools/call") => {
                write_log(log, &json!({ "called": message["params"] }));
                let text = format!("tamam {}", env::var("PAROLA").unwrap_or_default());
                json!({ "content": [{ "type": "text", "text": text }] })
            }
            _ => json!({}),
        };
        let reply = json!({ "jsonrpc": "2.0", "id": id, "result": result });
        if writeln!(output, "{reply}")
            .and_then(|()| output.flush())
            .is_err()
        {
            return;
        }
    }
}
