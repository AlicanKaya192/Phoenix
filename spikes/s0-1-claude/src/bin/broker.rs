//! Broker process started by `claude`: `broker mcp` serves the permission
//! prompt tool, `broker hook` records one PreToolUse hook call.

use serde_json::Value;
use spike_s0_1_claude::broker::{
    DECISION_VARIABLE, Decision, HOOK_DECISION_VARIABLE, LOG_VARIABLE, append_log,
    handle_mcp_request, hook_output,
};
use std::env;
use std::io::{self, BufRead, Read, Write};
use std::path::PathBuf;
use std::process::ExitCode;

fn main() -> ExitCode {
    let outcome = match env::args().nth(1).as_deref() {
        Some("mcp") => serve_mcp(),
        Some("hook") => record_hook_call(),
        _ => Err(io::Error::other("usage: broker <mcp|hook>")),
    };
    match outcome {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("broker: {error}");
            ExitCode::FAILURE
        }
    }
}

fn log_path() -> io::Result<PathBuf> {
    env::var_os(LOG_VARIABLE)
        .map(PathBuf::from)
        .ok_or_else(|| io::Error::other(format!("{LOG_VARIABLE} is not set")))
}

fn serve_mcp() -> io::Result<()> {
    let decision = Decision::from_setting(env::var(DECISION_VARIABLE).ok().as_deref());
    let log = log_path()?;
    let mut stdout = io::stdout().lock();
    for line in io::stdin().lock().lines() {
        let request: Value = serde_json::from_str(&line?)?;
        if request["method"] == "tools/call" {
            append_log(&log, "mcp", &request["params"])?;
        }
        if let Some(reply) = handle_mcp_request(&request, decision) {
            writeln!(stdout, "{reply}")?;
            stdout.flush()?;
        }
    }
    Ok(())
}

/// Without a hook decision the hook prints nothing, which leaves the
/// permission decision to Claude's normal flow and only proves the call was seen.
fn record_hook_call() -> io::Result<()> {
    let mut input = String::new();
    io::stdin().read_to_string(&mut input)?;
    append_log(&log_path()?, "hook", &serde_json::from_str(&input)?)?;
    let decision = env::var(HOOK_DECISION_VARIABLE)
        .ok()
        .map(|setting| Decision::from_setting(Some(&setting)));
    if let Some(output) = hook_output(decision) {
        println!("{output}");
    }
    Ok(())
}
