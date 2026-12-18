//! Prints, for one recorded run, every tool call and who saw it.
//!
//! usage: coverage <work dir containing ham.jsonl and broker.jsonl>

use serde_json::Value;
use spike_s0_1_claude::coverage::tool_calls;
use std::env;
use std::fs;
use std::io;
use std::path::Path;
use std::process::ExitCode;

fn main() -> ExitCode {
    let Some(work_dir) = env::args().nth(1) else {
        eprintln!("usage: coverage <work dir>");
        return ExitCode::FAILURE;
    };
    match report(Path::new(&work_dir)) {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("coverage: {error}");
            ExitCode::FAILURE
        }
    }
}

fn report(work_dir: &Path) -> io::Result<()> {
    let stream = json_lines(&work_dir.join("ham.jsonl"))?;
    // A run in which the broker was never reached leaves no log file.
    let broker = json_lines(&work_dir.join("broker.jsonl")).unwrap_or_default();
    for call in tool_calls(&stream, &broker) {
        println!(
            "{:<16} executed={:<5} hook={:<5} prompt_tool={}",
            call.name, call.executed, call.seen_by_hook, call.seen_by_prompt_tool
        );
    }
    Ok(())
}

fn json_lines(path: &Path) -> io::Result<Vec<Value>> {
    fs::read_to_string(path)?
        .lines()
        .map(|line| serde_json::from_str(line).map_err(io::Error::from))
        .collect()
}
