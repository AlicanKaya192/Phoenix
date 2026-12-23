//! A stand-in for the `codex` CLI; see the crate documentation.

use phoenix_testkit::{
    CODEX_CASSETTE_FILE, CODEX_LOGIN_FILE, CODEX_RECEIVED_FILE, CODEX_VERSION_FILE, replay,
};
use serde_json::{Value, json};
use std::env;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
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

/// A thread opens in the sandbox it was asked for, whichever the cassette
/// was recorded in, as every recorded one did.
fn serve() -> io::Result<()> {
    let cassette = next_to_executable(CODEX_CASSETTE_FILE)
        .ok_or_else(|| io::Error::other(format!("{CODEX_CASSETTE_FILE} is missing")))?;
    let log = beside_executable(CODEX_RECEIVED_FILE)
        .ok_or_else(|| io::Error::other("the program has no path"))?;
    let adjust = |message: &mut Value, received: &[Value]| {
        if message["result"]["thread"].is_object() {
            message["result"]["sandbox"]["type"] = asked_sandbox(received)?.into();
        }
        Ok(())
    };
    replay(Path::new(cassette.trim()), &log, adjust, tell_config)
}

/// The cassettes are older than Phoenix's question for the user's settings;
/// here the user has none.
fn tell_config(message: &Value) -> Option<Value> {
    (message["method"] == "config/read")
        .then(|| json!({ "id": message["id"], "result": { "config": {} } }))
}

/// The sandbox the thread was asked for, as the server's answer names it.
fn asked_sandbox(received: &[Value]) -> io::Result<Option<&'static str>> {
    let asked = received
        .iter()
        .rev()
        .find_map(|message| message["params"]["sandbox"].as_str());
    Ok(Some(match asked {
        None => return Ok(None),
        Some("read-only") => "readOnly",
        Some("workspace-write") => "workspaceWrite",
        Some("danger-full-access") => "dangerFullAccess",
        Some(asked) => return Err(io::Error::other(format!("unknown sandbox {asked}"))),
    }))
}
