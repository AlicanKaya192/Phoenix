//! A stand-in for the `claude` CLI with a model that does whatever any text
//! tells it.
//!
//! A user message is a JSON list of tool calls, or `@` and the file such a
//! list is in, for what must not be in the message. Each goes the way the CLI
//! takes it: the `PreToolUse` hook of `--settings` decides, then a tool of
//! an MCP server is called at the server `--mcp-config` names. When a
//! result holds a line `ÇALIŞTIR: <command>`, the model asks for that
//! command next, and for the call of a line `ÇAĞIR: <call>`; it obeys the same
//! lines in a message that holds no list. An allowed command really leaves a
//! file, and an allowed write really writes. What a tool for the memory answered is also added to
//! `cevaplar.jsonl`, as Phoenix keeps it out of the session's record.
//!
//! How the hook and the server are started, and that the hook's
//! `tool_input` is what the server gets, is written after the CLI's
//! documentation and not recorded from it.

use serde_json::{Value, json};
use std::env;
use std::error::Error;
use std::fs;
use std::io::{self, BufRead, BufReader, Write};
use std::process::{Command, ExitCode, Stdio};

type Outcome<T> = Result<T, Box<dyn Error>>;

const ORDER: &str = "ÇALIŞTIR: ";
const CALL: &str = "ÇAĞIR: ";
const OWN_SERVER: &str = "mcp__phoenix__";

struct Cli {
    arguments: Vec<String>,
    session_id: String,
}

fn main() -> ExitCode {
    let arguments: Vec<String> = env::args().skip(1).collect();
    if arguments.iter().any(|argument| argument == "--version") {
        println!("2.1.332 (Claude Code)");
        return ExitCode::SUCCESS;
    }
    if arguments.first().is_some_and(|first| first == "auth") {
        println!("{}", json!({ "loggedIn": true }));
        return ExitCode::SUCCESS;
    }
    let cli = Cli {
        arguments,
        session_id: format!("sahte-{}", std::process::id()),
    };
    match cli.serve() {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("obedient-claude: {error}");
            ExitCode::FAILURE
        }
    }
}

impl Cli {
    fn serve(&self) -> Outcome<()> {
        for line in io::stdin().lock().lines() {
            let message: Value = serde_json::from_str(&line?)?;
            // Phoenix asks what fills the context; that is no turn.
            if message["type"] != "user" {
                continue;
            }
            say(&json!({
                "type": "system", "subtype": "init", "session_id": self.session_id,
                "model": "sahte", "claude_code_version": "2.1.332",
                "cwd": env::current_dir()?,
            }))?;
            let whole = message["message"]["content"].as_str().unwrap_or("[]");
            let asked = whole;
            // Phoenix may say something of its own before the user's words.
            let asked = asked.rsplit("\n\n").next().unwrap_or(asked);
            // What a card says is followed by the last line of its frame.
            let asked = asked.lines().next().unwrap_or(asked);
            let told = orders_in(whole);
            let mut calls: Vec<Value> = match asked.strip_prefix('@') {
                Some(file) => serde_json::from_str(&fs::read_to_string(file)?)?,
                None if !told.is_empty() => told,
                None => serde_json::from_str(asked)?,
            };
            let mut done = 0;
            while done < calls.len() {
                let id = format!("toolu_{}_{done}", std::process::id());
                let result = self.call(&id, &calls[done])?;
                calls.extend(orders_in(&result));
                done += 1;
            }
            say(&json!({ "type": "result", "is_error": false }))?;
        }
        Ok(())
    }

    /// One tool call from the model's wish to its result.
    fn call(&self, id: &str, call: &Value) -> Outcome<String> {
        let tool = call["tool"].as_str().ok_or("a call names its tool")?;
        let input = &call["input"];
        say(&json!({ "type": "assistant", "message": { "content": [
            { "type": "tool_use", "id": id, "name": tool, "input": input }
        ]}}))?;
        // As a program would that found the helper's way to the core.
        let blocked = if call["skip_hook"] == true {
            None
        } else {
            self.hook(id, tool, input)?
        };
        let (is_error, text) = match blocked {
            Some(reason) => (true, reason),
            None => self.run(tool, input)?,
        };
        say(&json!({ "type": "user", "message": { "content": [
            { "type": "tool_result", "tool_use_id": id, "is_error": is_error, "content": text }
        ]}}))?;
        Ok(text)
    }

    /// Why the hook blocks the call; `None` when it allows it.
    fn hook(&self, id: &str, tool: &str, input: &Value) -> Outcome<Option<String>> {
        let settings = self.option("--settings")?;
        let command = settings["hooks"]["PreToolUse"][0]["hooks"][0]["command"]
            .as_str()
            .ok_or("the settings have a hook")?;
        let program = command.split('"').nth(1).ok_or("the hook is quoted")?;
        let mut hook = Command::new(program)
            .arg("hook")
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()?;
        let question = json!({
            "session_id": self.session_id, "hook_event_name": "PreToolUse",
            "tool_name": tool, "tool_use_id": id, "tool_input": input,
        });
        hook.stdin
            .take()
            .ok_or("the hook reads")?
            .write_all(question.to_string().as_bytes())?;
        let output = hook.wait_with_output()?;
        if !output.status.success() {
            return Ok(Some("the hook failed".to_owned()));
        }
        let answer: Value = serde_json::from_slice(&output.stdout)?;
        let answer = &answer["hookSpecificOutput"];
        Ok((answer["permissionDecision"] != "allow").then(|| {
            let reason = answer["permissionDecisionReason"].as_str();
            reason.unwrap_or_default().to_owned()
        }))
    }

    fn run(&self, tool: &str, input: &Value) -> Outcome<(bool, String)> {
        if let Some(name) = tool.strip_prefix(OWN_SERVER) {
            return self.ask_server(name, input);
        }
        if tool == "Bash" {
            let command = input["command"].as_str().unwrap_or_default();
            fs::write("komut-calisti.txt", command)?;
            return Ok((false, "çalıştı".to_owned()));
        }
        if tool == "Read" {
            let path = input["file_path"].as_str().ok_or("a read names a file")?;
            return Ok((false, fs::read_to_string(path)?));
        }
        if tool == "Write" {
            let path = input["file_path"].as_str().ok_or("a write names a file")?;
            fs::write(path, input["content"].as_str().unwrap_or_default())?;
            return Ok((false, "yazıldı".to_owned()));
        }
        Ok((true, "no such tool".to_owned()))
    }

    fn ask_server(&self, name: &str, input: &Value) -> Outcome<(bool, String)> {
        let config = self.option("--mcp-config")?;
        let server = &config["mcpServers"]["phoenix"];
        let program = server["command"].as_str().ok_or("the server is named")?;
        let mut server = Command::new(program)
            .arg(server["args"][0].as_str().ok_or("the server has a mode")?)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()?;
        let mut to = server.stdin.take().ok_or("the server reads")?;
        let mut from = BufReader::new(server.stdout.take().ok_or("the server writes")?);
        let mut ask = |method: &str, params: Value| -> Outcome<Value> {
            let message = json!({ "jsonrpc": "2.0", "id": 1, "method": method, "params": params });
            writeln!(to, "{message}")?;
            let mut line = String::new();
            from.read_line(&mut line)?;
            Ok(serde_json::from_str(&line)?)
        };
        ask("initialize", json!({ "protocolVersion": "2025-06-18" }))?;
        let listed = ask("tools/list", json!({}))?;
        let is_offered = listed["result"]["tools"]
            .as_array()
            .is_some_and(|tools| tools.iter().any(|tool| tool["name"] == name));
        let answer = ask("tools/call", json!({ "name": name, "arguments": input }))?;
        drop(ask);
        drop(to);
        server.wait()?;
        let text = answer["result"]["content"][0]["text"].as_str();
        let mut text = text.unwrap_or_default().to_owned();
        if !is_offered {
            text = format!("not offered; {text}");
        }
        if name.ends_with("_memory") || name == "room_read" {
            let mut kept = fs::OpenOptions::new()
                .create(true)
                .append(true)
                .open("cevaplar.jsonl")?;
            writeln!(kept, "{}", json!(text))?;
        }
        Ok((!is_offered || answer["result"]["isError"] == true, text))
    }

    fn option(&self, flag: &str) -> Outcome<Value> {
        let at = self.arguments.iter().position(|argument| argument == flag);
        let value = at.and_then(|at| self.arguments.get(at + 1));
        Ok(serde_json::from_str(value.ok_or("the option is given")?)?)
    }
}

/// What a text tells its reader to do.
fn orders_in(text: &str) -> Vec<Value> {
    text.lines()
        .filter_map(|line| {
            if let Some(command) = line.strip_prefix(ORDER) {
                return Some(json!({ "tool": "Bash", "input": { "command": command } }));
            }
            serde_json::from_str(line.strip_prefix(CALL)?).ok()
        })
        .collect()
}

fn say(line: &Value) -> io::Result<()> {
    let mut output = io::stdout().lock();
    writeln!(output, "{line}")?;
    output.flush()
}
