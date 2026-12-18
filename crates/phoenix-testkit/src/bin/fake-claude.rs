//! A stand-in for the `claude` CLI; see the crate documentation.

use phoenix_testkit::{ARGV_LOG_VARIABLE, CASSETTE_VARIABLE, VERSION_FILE};
use std::env;
use std::fs::{self, OpenOptions};
use std::io::{self, BufRead, Write};
use std::process::ExitCode;

const DEFAULT_VERSION: &str = "2.1.332 (Claude Code)";

fn main() -> ExitCode {
    let arguments: Vec<String> = env::args().skip(1).collect();
    if arguments.iter().any(|argument| argument == "--version") {
        println!("{}", installed_version());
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
    env::current_exe()
        .ok()
        .and_then(|program| fs::read_to_string(program.with_file_name(VERSION_FILE)).ok())
        .unwrap_or_else(|| DEFAULT_VERSION.to_owned())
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
