//! A stand-in for the `gemini` CLI; see the crate documentation.

use phoenix_testkit::{
    GEMINI_ARGV_FILE, GEMINI_CASSETTE_FILE, GEMINI_RECEIVED_FILE, GEMINI_VERSION_FILE, replay,
};
use std::env;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::process::ExitCode;

const DEFAULT_VERSION: &str = "0.74.1";

fn main() -> ExitCode {
    let arguments: Vec<String> = env::args().skip(1).collect();
    if arguments.iter().any(|argument| argument == "--version") {
        let version = beside_executable(GEMINI_VERSION_FILE).and_then(fs::read_to_string);
        println!("{}", version.unwrap_or_else(|_| DEFAULT_VERSION.to_owned()));
        return ExitCode::SUCCESS;
    }
    match serve(&arguments) {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("fake-gemini: {error}");
            ExitCode::FAILURE
        }
    }
}

fn beside_executable(file_name: &str) -> io::Result<PathBuf> {
    Ok(env::current_exe()?.with_file_name(file_name))
}

fn serve(arguments: &[String]) -> io::Result<()> {
    if !arguments.iter().any(|argument| argument == "--acp") {
        return Err(io::Error::other("only --version and --acp are known"));
    }
    fs::write(beside_executable(GEMINI_ARGV_FILE)?, arguments.join("\n"))?;
    let cassette = fs::read_to_string(beside_executable(GEMINI_CASSETTE_FILE)?)?;
    replay(
        Path::new(cassette.trim()),
        &beside_executable(GEMINI_RECEIVED_FILE)?,
        |_, _| Ok(()),
    )
}
