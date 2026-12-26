//! A stand-in for an agent somebody else wrote, which a plugin brings. It
//! speaks the Agent Client Protocol over its input and output:
//!
//! ```text
//! fake-acp <log file> [goes-on]
//! ```
//!
//! It logs how it was started and every line it is told. To a message that is
//! `asks <command>` it asks for the command and says whether it may; to
//! `runs <command>` it says it ran it, and asked nobody. Any other it says
//! back. With `goes-on` it can carry an earlier session on.

use serde_json::{Value, json};
use std::env;
use std::fs::OpenOptions;
use std::io::{self, BufRead, Write};
use std::process::ExitCode;

const VALUE_VARIABLE: &str = "PAROLA";
const PHOENIX_PREFIX: &str = "PHOENIX_";
const PERMISSION_ID: u64 = 900;

fn main() -> ExitCode {
    let arguments: Vec<String> = env::args().skip(1).collect();
    let Some((log, abilities)) = arguments.split_first() else {
        eprintln!("usage: fake-acp <log file> [goes-on]");
        return ExitCode::FAILURE;
    };
    let of_phoenix: Vec<String> = env::vars()
        .map(|(name, _)| name)
        .filter(|name| name.starts_with(PHOENIX_PREFIX))
        .collect();
    write_log(
        log,
        &json!({
            "started": env::current_dir().expect("a folder"),
            "value": env::var(VALUE_VARIABLE).ok(),
            "phoenix_variables": of_phoenix,
        }),
    );
    // The prompt whose command waits for a yes.
    let mut waits = Value::Null;
    for line in io::stdin().lock().lines() {
        let Ok(told) = serde_json::from_str::<Value>(&line.unwrap_or_default()) else {
            continue;
        };
        write_log(log, &json!({ "told": told }));
        let id = &told["id"];
        match told["method"].as_str() {
            Some("initialize") => answer(
                id,
                &json!({
                    "protocolVersion": 1,
                    "agentInfo": { "name": "sahte", "version": "0.1.0" },
                    "agentCapabilities": { "loadSession": abilities.iter().any(|it| it == "goes-on") },
                }),
            ),
            Some("session/new") => answer(id, &json!({ "sessionId": "sahte-1" })),
            Some("session/load") => answer(id, &json!({})),
            Some("session/prompt") => {
                let prompt = told["params"]["prompt"][0]["text"].as_str().unwrap_or("");
                let last = prompt.lines().last().unwrap_or_default();
                if let Some(command) = last.strip_prefix("asks ") {
                    waits = id.clone();
                    ask(command);
                    continue;
                }
                if let Some(command) = last.strip_prefix("runs ") {
                    update(&call(command, "in_progress"));
                    update(&call(command, "completed"));
                }
                say(last);
                answer(id, &json!({ "stopReason": "end_turn" }));
            }
            None if *id == PERMISSION_ID => {
                let is_allowed = told["result"]["outcome"]["optionId"] == "once";
                say(if is_allowed { "allowed" } else { "refused" });
                answer(&waits, &json!({ "stopReason": "end_turn" }));
            }
            _ => {}
        }
    }
    ExitCode::SUCCESS
}

fn call(command: &str, status: &str) -> Value {
    json!({
        "sessionUpdate": "tool_call",
        "toolCallId": "call-1",
        "title": "Runs a command",
        "kind": "execute",
        "status": status,
        "rawInput": { "command": command },
    })
}

fn ask(command: &str) {
    send(&json!({
        "jsonrpc": "2.0",
        "id": PERMISSION_ID,
        "method": "session/request_permission",
        "params": {
            "sessionId": "sahte-1",
            "toolCall": call(command, "pending"),
            "options": [
                { "optionId": "always", "name": "Always", "kind": "allow_always" },
                { "optionId": "once", "name": "Once", "kind": "allow_once" },
            ],
        },
    }));
}

fn say(text: &str) {
    update(&json!({
        "sessionUpdate": "agent_message_chunk",
        "content": { "type": "text", "text": text },
    }));
}

fn update(update: &Value) {
    send(&json!({
        "jsonrpc": "2.0",
        "method": "session/update",
        "params": { "sessionId": "sahte-1", "update": update },
    }));
}

fn answer(id: &Value, result: &Value) {
    send(&json!({ "jsonrpc": "2.0", "id": id, "result": result }));
}

fn send(message: &Value) {
    let mut out = io::stdout().lock();
    writeln!(out, "{message}")
        .and_then(|()| out.flush())
        .expect("the reader is there");
}

fn write_log(log: &str, line: &Value) {
    let mut file = OpenOptions::new()
        .create(true)
        .append(true)
        .open(log)
        .expect("the log opens");
    writeln!(file, "{line}").expect("the log is written");
}
