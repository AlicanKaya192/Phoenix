//! A stand-in for the `claude` CLI; see the crate documentation.

use phoenix_testkit::{
    ANSWER_ARGV_FILE, ANSWER_FILE, ARGV_LOG_VARIABLE, AUTH_FILE, CASSETTE_VARIABLE,
    HEARD_LOG_VARIABLE, INITIALIZE_FILE, VERSION_FILE,
};
use serde_json::{Value, json};
use std::env;
use std::fs::{self, OpenOptions};
use std::io::{self, BufRead, Write};
use std::path::PathBuf;
use std::process::ExitCode;

const DEFAULT_VERSION: &str = "2.1.332 (Claude Code)";
const DEFAULT_AUTH: &str = r#"{"loggedIn": true}"#;

fn main() -> ExitCode {
    let arguments: Vec<String> = env::args().skip(1).collect();
    if arguments.iter().any(|argument| argument == "--version") {
        println!("{}", installed_version());
        return ExitCode::SUCCESS;
    }
    if arguments.starts_with(&["auth".to_owned(), "status".to_owned()]) {
        println!(
            "{}",
            next_to_executable(AUTH_FILE).unwrap_or_else(|| DEFAULT_AUTH.to_owned())
        );
        return ExitCode::SUCCESS;
    }
    match replay(&arguments) {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("fake-claude: {error}");
            ExitCode::FAILURE
        }
    }
}

/// The version written next to this executable, or the supported default.
fn installed_version() -> String {
    next_to_executable(VERSION_FILE).unwrap_or_else(|| DEFAULT_VERSION.to_owned())
}

fn next_to_executable(file_name: &str) -> Option<String> {
    let program = env::current_exe().ok()?;
    fs::read_to_string(program.with_file_name(file_name)).ok()
}

/// Logs the arguments, and beside them which model `opus` is to mean if it
/// is told, then prints the cassette once per message. Control
/// requests are answered on their own and need no cassette.
fn replay(arguments: &[String]) -> io::Result<()> {
    let answers = next_to_executable(ANSWER_FILE).is_some();
    let beside = || Some(env::current_exe().ok()?.with_file_name(ANSWER_ARGV_FILE));
    let log = env::var_os(ARGV_LOG_VARIABLE).map(PathBuf::from);
    if let Some(log) = log.or_else(|| beside().filter(|_| answers)) {
        if let Ok(opus) = env::var("ANTHROPIC_DEFAULT_OPUS_MODEL") {
            fs::write(log.with_extension("opus"), opus)?;
        }
        let mut file = OpenOptions::new().create(true).append(true).open(log)?;
        writeln!(file, "{}", serde_json::json!(arguments))?;
    }
    let mut output = io::stdout().lock();
    for message in io::stdin().lock().lines() {
        let message: Value = serde_json::from_str(&message?).map_err(io::Error::other)?;
        if message["type"] == "control_request" {
            writeln!(
                output,
                "{}",
                json!({ "type": "system", "subtype": "status" })
            )?;
            writeln!(output, "{}", control_response(&message["request_id"])?)?;
        } else {
            if let Some(log) = env::var_os(HEARD_LOG_VARIABLE) {
                let mut file = OpenOptions::new().create(true).append(true).open(log)?;
                writeln!(file, "{message}")?;
            }
            output.write_all(recorded()?.as_bytes())?;
        }
        output.flush()?;
    }
    Ok(())
}

fn recorded() -> io::Result<String> {
    if env::var_os(CASSETTE_VARIABLE).is_none()
        && let Some(answer) = next_to_executable(ANSWER_FILE)
    {
        return Ok(answer);
    }
    let cassette = env::var(CASSETTE_VARIABLE)
        .map_err(|_| io::Error::other(format!("{CASSETTE_VARIABLE} is not set")))?;
    fs::read_to_string(cassette)
}

fn control_response(request_id: &Value) -> io::Result<Value> {
    let response = match next_to_executable(INITIALIZE_FILE) {
        Some(answer) => {
            let answer: Value = serde_json::from_str(&answer).map_err(io::Error::other)?;
            json!({ "subtype": "success", "request_id": request_id, "response": answer })
        }
        None => json!({ "subtype": "error", "request_id": request_id, "error": "unknown" }),
    };
    Ok(json!({ "type": "control_response", "response": response }))
}
