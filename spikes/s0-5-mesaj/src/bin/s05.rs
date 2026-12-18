//! Helper for the run script.
//!
//! usage: s05 task <task file> <number>     prints one task text
//!        s05 count <stream file>           prints the messaging tool call count
//!        s05 redact <stream file> <out>    writes a masked copy for the cassette folder

use serde_json::Value;
use spike_s0_1_claude::redact::Redactor;
use spike_s0_5_messaging::{parse_tasks, tool_call_count};
use std::env;
use std::error::Error;
use std::fs;
use std::process::ExitCode;

type Failure = Box<dyn Error>;

const EXTRA_IDENTIFIERS_VARIABLE: &str = "PHOENIX_SPIKE_REDACT";

fn main() -> ExitCode {
    let arguments: Vec<String> = env::args().skip(1).collect();
    let arguments: Vec<&str> = arguments.iter().map(String::as_str).collect();
    let outcome = match arguments.as_slice() {
        ["task", file, number] => print_task(file, number),
        ["count", file] => print_count(file),
        ["redact", file, out] => write_redacted(file, out),
        _ => Err("usage: s05 <task|count|redact> ...".into()),
    };
    match outcome {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("s05: {error}");
            ExitCode::FAILURE
        }
    }
}

fn print_task(file: &str, number: &str) -> Result<(), Failure> {
    let tasks = parse_tasks(&fs::read_to_string(file)?);
    let index = number
        .parse::<usize>()?
        .checked_sub(1)
        .ok_or("task numbers start at 1")?;
    println!("{}", tasks.get(index).ok_or("no task with that number")?);
    Ok(())
}

fn print_count(file: &str) -> Result<(), Failure> {
    // Lines that are not JSON (CLI notices) cannot hold a tool call.
    let lines: Vec<Value> = fs::read_to_string(file)?
        .lines()
        .filter_map(|line| serde_json::from_str(line).ok())
        .collect();
    println!("{}", tool_call_count(&lines));
    Ok(())
}

fn write_redacted(file: &str, out: &str) -> Result<(), Failure> {
    let identifiers = machine_identifiers();
    let redactor = Redactor::new(&identifiers.iter().map(String::as_str).collect::<Vec<_>>());
    let masked: Vec<String> = fs::read_to_string(file)?
        .lines()
        .map(|line| redactor.redact_line(line))
        .collect();
    Ok(fs::write(out, masked.join("\n") + "\n")?)
}

fn machine_identifiers() -> Vec<String> {
    let from_variable = |name: &str| env::var(name).ok();
    let extra = from_variable(EXTRA_IDENTIFIERS_VARIABLE).unwrap_or_default();
    ["USERNAME", "USER", "COMPUTERNAME", "HOSTNAME"]
        .into_iter()
        .filter_map(from_variable)
        .chain(extra.split(',').map(str::to_owned))
        .collect()
}
