//! A stand-in for the `codex` CLI; see the crate documentation.

use phoenix_testkit::{
    CODEX_CASSETTE_FILE, CODEX_LOGIN_FILE, CODEX_RECEIVED_FILE, CODEX_VERSION_FILE,
};
use serde_json::Value;
use std::collections::HashSet;
use std::env;
use std::fs::{self, File, OpenOptions};
use std::io::{self, BufRead, Lines, StdinLock, Write};
use std::path::PathBuf;
use std::process::ExitCode;

const DEFAULT_VERSION: &str = "codex-cli 0.179.0";
const SIGNED_IN_ANSWER: &str = "Logged in using ChatGPT";

fn main() -> ExitCode {
    let arguments: Vec<String> = env::args().skip(1).collect();
    if arguments.iter().any(|argument| argument == "--version") {
        println!(
            "{}",
            next_to_executable(CODEX_VERSION_FILE).unwrap_or_else(|| DEFAULT_VERSION.to_owned())
        );
        return ExitCode::SUCCESS;
    }
    if arguments == ["login", "status"] {
        return login_status();
    }
    if arguments.first().map(String::as_str) != Some("app-server") {
        eprintln!("fake-codex: only --version, login status and app-server are known");
        return ExitCode::FAILURE;
    }
    match serve() {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("fake-codex: {error}");
            ExitCode::FAILURE
        }
    }
}

/// Says what the login file holds and fails, or reports a signed-in user.
fn login_status() -> ExitCode {
    match next_to_executable(CODEX_LOGIN_FILE) {
        Some(answer) => {
            eprint!("{answer}");
            ExitCode::FAILURE
        }
        None => {
            eprintln!("{SIGNED_IN_ANSWER}");
            ExitCode::SUCCESS
        }
    }
}

fn beside_executable(file_name: &str) -> Option<PathBuf> {
    Some(env::current_exe().ok()?.with_file_name(file_name))
}

fn next_to_executable(file_name: &str) -> Option<String> {
    fs::read_to_string(beside_executable(file_name)?).ok()
}

/// What the client has sent so far.
struct Client {
    lines: Lines<StdinLock<'static>>,
    log: File,
    /// Ids of the client's requests, and of its answers to ours.
    requests: HashSet<String>,
    answers: HashSet<String>,
    /// The sandbox the thread was asked for, as the server's answer names it.
    sandbox: Option<&'static str>,
}

impl Client {
    /// Reads the next message and logs it; `false` once input has ended.
    fn read_one(&mut self) -> io::Result<bool> {
        let Some(line) = self.lines.next().transpose()? else {
            return Ok(false);
        };
        writeln!(self.log, "{line}")?;
        let message: Value = serde_json::from_str(&line).map_err(io::Error::other)?;
        let id = message["id"].to_string();
        if let Some(asked) = message["params"]["sandbox"].as_str() {
            self.sandbox = Some(match asked {
                "read-only" => "readOnly",
                "workspace-write" => "workspaceWrite",
                "danger-full-access" => "dangerFullAccess",
                _ => return Err(io::Error::other(format!("unknown sandbox {asked}"))),
            });
        }
        if message.get("method").is_some() {
            self.requests.insert(id);
        } else if message.get("id").is_some() {
            self.answers.insert(id);
        }
        Ok(true)
    }

    /// Waits until `seen` holds `id`; `false` if input ends first.
    fn wait_for(&mut self, id: &str, answer: bool) -> io::Result<bool> {
        loop {
            let seen = if answer {
                &self.answers
            } else {
                &self.requests
            };
            if seen.contains(id) {
                return Ok(true);
            }
            if !self.read_one()? {
                return Ok(false);
            }
        }
    }
}

/// Plays the cassette as the app server would: an answer to one of the
/// client's requests waits for that request, and every request of the
/// server waits for the client's answer. A thread opens in the sandbox it was
/// asked for, whichever the cassette was recorded in, as every recorded one
/// did. Then it waits for input to end.
fn serve() -> io::Result<()> {
    let cassette = next_to_executable(CODEX_CASSETTE_FILE)
        .ok_or_else(|| io::Error::other(format!("{CODEX_CASSETTE_FILE} is missing")))?;
    let recorded = fs::read_to_string(cassette.trim())?;
    let log_path = beside_executable(CODEX_RECEIVED_FILE)
        .ok_or_else(|| io::Error::other("the program has no path"))?;
    let mut client = Client {
        lines: io::stdin().lock().lines(),
        log: OpenOptions::new()
            .create(true)
            .append(true)
            .open(log_path)?,
        requests: HashSet::new(),
        answers: HashSet::new(),
        sandbox: None,
    };
    let mut output = io::stdout().lock();
    for line in recorded.lines() {
        let mut message: Value = serde_json::from_str(line).map_err(io::Error::other)?;
        let id = message["id"].to_string();
        let is_request = message.get("method").is_some();
        if message.get("id").is_some() && !is_request && !client.wait_for(&id, false)? {
            return Ok(());
        }
        if message["result"]["thread"].is_object() {
            message["result"]["sandbox"]["type"] = client.sandbox.into();
        }
        writeln!(output, "{message}")?;
        output.flush()?;
        if message.get("id").is_some() && is_request && !client.wait_for(&id, true)? {
            return Ok(());
        }
    }
    while client.read_one()? {}
    Ok(())
}
