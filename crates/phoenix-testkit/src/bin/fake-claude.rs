//! A stand-in for the `claude` CLI; see the crate documentation.

use phoenix_testkit::{ARGV_LOG_VARIABLE, AUTH_FILE, CASSETTE_VARIABLE, VERSION_FILE};
use std::env;
use std::fs::{self, OpenOptions};
use std::io::{self, BufRead, Write};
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

/// Logs the arguments, then prints the cassette once per line of input.
fn replay(arguments: &[String]) -> io::Result<()> {
    if let Ok(log) = env::var(ARGV_LOG_VARIABLE) {
        let mut file = OpenOptions::new().create(true).append(true).open(log)?;
        writeln!(file, "{}", serde_json::json!(arguments))?;
    }
    let cassette = env::var(CASSETTE_VARIABLE)
        .map_err(|_| io::Error::other(format!("{CASSETTE_VARIABLE} is not set")))?;
    let recorded = fs::read_to_string(cassette)?;
    let mut output = io::stdout().lock();
    for message in io::stdin().lock().lines() {
        message?;
        output.write_all(recorded.as_bytes())?;
        output.flush()?;
    }
    Ok(())
}
