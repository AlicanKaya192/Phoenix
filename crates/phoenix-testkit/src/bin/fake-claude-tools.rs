//! A stand-in for the `claude` CLI that really uses what it is started
//! with: it opens the MCP servers of `--mcp-config`, and calls a tool only
//! after the `PreToolUse` hook of `--settings` has let it.
//!
//! It works on one kind of message, `<tool> <input as JSON>`, and answers
//! with that one call. What `--mcp-config` holds and what each server's
//! headers were is logged for the test.

use phoenix_testkit::{ARGV_LOG_VARIABLE, HEADERS_LOG_VARIABLE};
use serde_json::{Map, Value, json};
use std::collections::BTreeMap;
use std::env;
use std::error::Error;
use std::fs::OpenOptions;
use std::io::{self, BufRead, BufReader, Write};
use std::process::{Child, ChildStdin, ChildStdout, Command, ExitCode, Stdio};

const VERSION: &str = "2.1.332 (Claude Code)";
const AGENT_SESSION: &str = "5a1b2c3d-0000-4000-8000-000000000001";
/// The hook's way of saying no without a word.
const BLOCK: i32 = 2;

type Outcome<T> = Result<T, Box<dyn Error>>;

struct Server {
    child: Child,
    input: ChildStdin,
    output: BufReader<ChildStdout>,
    next_id: u64,
}

impl Server {
    fn open(entry: &Value) -> Outcome<Self> {
        let arguments = entry["args"].as_array().ok_or("no arguments")?;
        let mut child = Command::new(entry["command"].as_str().ok_or("no command")?)
            .args(arguments.iter().filter_map(Value::as_str))
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()?;
        let input = child.stdin.take().ok_or("no input")?;
        let output = BufReader::new(child.stdout.take().ok_or("no output")?);
        let mut server = Self {
            child,
            input,
            output,
            next_id: 1,
        };
        server.ask("initialize", &json!({ "protocolVersion": "2025-06-18" }))?;
        Ok(server)
    }

    fn ask(&mut self, method: &str, params: &Value) -> Outcome<Value> {
        let id = self.next_id;
        self.next_id += 1;
        let request = json!({ "jsonrpc": "2.0", "id": id, "method": method, "params": params });
        writeln!(self.input, "{request}")?;
        let mut line = String::new();
        if self.output.read_line(&mut line)? == 0 {
            return Err("the server ended".into());
        }
        Ok(serde_json::from_str::<Value>(&line)?["result"].take())
    }
}

fn main() -> ExitCode {
    let arguments: Vec<String> = env::args().skip(1).collect();
    if arguments.iter().any(|argument| argument == "--version") {
        println!("{VERSION}");
        return ExitCode::SUCCESS;
    }
    if arguments.first().is_some_and(|argument| argument == "auth") {
        println!("{}", json!({ "loggedIn": true }));
        return ExitCode::SUCCESS;
    }
    match converse(&arguments) {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("fake-claude-tools: {error}");
            ExitCode::FAILURE
        }
    }
}

fn converse(arguments: &[String]) -> Outcome<()> {
    log(ARGV_LOG_VARIABLE, &json!(arguments))?;
    let config: Value = serde_json::from_str(value_after(arguments, "--mcp-config")?)?;
    let settings: Value = serde_json::from_str(value_after(arguments, "--settings")?)?;
    let hook = settings["hooks"]["PreToolUse"][0]["hooks"][0]["command"]
        .as_str()
        .ok_or("no hook")?;
    let mut servers = BTreeMap::new();
    let mut states = Vec::new();
    for (name, entry) in config["mcpServers"].as_object().ok_or("no servers")? {
        let status = match open(name, entry, &mut servers) {
            Ok(()) => "connected",
            Err(_) => "failed",
        };
        states.push(json!({ "name": name, "source": "dynamic", "status": status }));
    }
    for (nth, line) in io::stdin().lock().lines().enumerate() {
        let message: Value = serde_json::from_str(&line?)?;
        // Phoenix asks what fills the context; that is no turn.
        if message["type"] != "user" {
            continue;
        }
        let text = message["message"]["content"].as_str().unwrap_or_default();
        say(&json!({
            "type": "system", "subtype": "init", "session_id": AGENT_SESSION,
            "cwd": env::current_dir()?, "mcp_servers": states,
        }))?;
        if let Some((tool, input)) = text.split_once(' ') {
            let input = serde_json::from_str(input)?;
            work(&format!("toolu_{nth}"), tool, &input, hook, &mut servers)?;
        }
        say(&json!({ "type": "result", "is_error": false }))?;
    }
    for server in servers.values_mut() {
        let _ = server.child.kill();
    }
    Ok(())
}

/// Opens a server the CLI starts, or fetches the headers of one at an
/// address; nothing is sent there.
fn open(name: &str, entry: &Value, servers: &mut BTreeMap<String, Server>) -> Outcome<()> {
    if entry["type"] != "http" {
        servers.insert(name.to_owned(), Server::open(entry)?);
        return Ok(());
    }
    let Some(helper) = entry["headersHelper"].as_str() else {
        return Ok(());
    };
    let output = shell(helper).stderr(Stdio::inherit()).output()?;
    if !output.status.success() {
        return Err("the headers were not given".into());
    }
    let headers: Map<String, Value> = serde_json::from_slice(&output.stdout)?;
    log(HEADERS_LOG_VARIABLE, &json!({ name: headers }))
}

fn work(
    id: &str,
    tool: &str,
    input: &Value,
    hook: &str,
    servers: &mut BTreeMap<String, Server>,
) -> Outcome<()> {
    say(&json!({ "type": "assistant", "message": { "content": [
        { "type": "tool_use", "id": id, "name": tool, "input": input },
    ]}}))?;
    let (is_error, output) = if is_allowed(id, tool, input, hook)? {
        (false, call(tool, input, servers)?)
    } else {
        (true, "blocked".to_owned())
    };
    say(&json!({ "type": "user", "message": { "content": [
        { "type": "tool_result", "tool_use_id": id, "is_error": is_error, "content": output },
    ]}}))
}

fn is_allowed(id: &str, tool: &str, input: &Value, hook: &str) -> Outcome<bool> {
    let mut asking = shell(hook)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()?;
    let question = json!({
        "session_id": AGENT_SESSION, "tool_use_id": id, "tool_name": tool, "tool_input": input,
    });
    let mut stdin = asking.stdin.take().ok_or("no input")?;
    stdin.write_all(question.to_string().as_bytes())?;
    drop(stdin);
    let answer = asking.wait_with_output()?;
    if answer.status.code() == Some(BLOCK) {
        return Ok(false);
    }
    let answer: Value = serde_json::from_slice(&answer.stdout)?;
    Ok(answer["hookSpecificOutput"]["permissionDecision"] == "allow")
}

fn call(tool: &str, input: &Value, servers: &mut BTreeMap<String, Server>) -> Outcome<String> {
    let (server, tool) = tool
        .strip_prefix("mcp__")
        .and_then(|name| name.split_once("__"))
        .ok_or("not a tool of a server")?;
    let server = servers.get_mut(server).ok_or("no such server")?;
    let result = server.ask("tools/call", &json!({ "name": tool, "arguments": input }))?;
    let text = result["content"][0]["text"].as_str();
    Ok(text.unwrap_or_default().to_owned())
}

/// The shell the CLI runs hooks and helpers in.
fn shell(command: &str) -> Command {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let mut shell = Command::new("cmd");
        shell.args(["/d", "/s", "/c"]);
        shell.raw_arg(format!("\"{command}\""));
        shell
    }
    #[cfg(not(windows))]
    {
        let mut shell = Command::new("sh");
        shell.args(["-c", command]);
        shell
    }
}

fn say(line: &Value) -> Outcome<()> {
    let mut output = io::stdout().lock();
    writeln!(output, "{line}")?;
    Ok(output.flush()?)
}

fn log(variable: &str, entry: &Value) -> Outcome<()> {
    let mut file = OpenOptions::new()
        .create(true)
        .append(true)
        .open(env::var(variable)?)?;
    Ok(writeln!(file, "{entry}")?)
}

fn value_after<'a>(arguments: &'a [String], flag: &str) -> Outcome<&'a str> {
    let position = arguments
        .iter()
        .position(|argument| argument == flag)
        .ok_or_else(|| format!("{flag} is not given"))?;
    let value = arguments.get(position + 1);
    Ok(value.ok_or_else(|| format!("{flag} has no value"))?)
}
