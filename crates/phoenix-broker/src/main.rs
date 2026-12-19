//! usage: phoenix-broker hook | mcp

use phoenix_broker::{ask_core, call_core, hook, mcp};
use phoenix_protocol::SESSION_VARIABLE;
use std::io::{self, BufRead, Read, Write};
use std::panic;
use std::process::ExitCode;

/// The exit code with which a hook tells the CLI to block the tool call.
const BLOCK: u8 = 2;

fn main() -> ExitCode {
    // A panic must block the tool call like any other failure.
    let outcome = panic::catch_unwind(|| match std::env::args().nth(1).as_deref() {
        Some("hook") => run_hook(),
        Some("mcp") => serve_mcp().map_err(|error| error.to_string()),
        _ => Err("usage: phoenix-broker hook | mcp".to_owned()),
    });
    match outcome {
        Ok(Ok(())) => ExitCode::SUCCESS,
        Ok(Err(error)) => {
            eprintln!("Phoenix blocked this tool call: {error}");
            ExitCode::from(BLOCK)
        }
        Err(_) => ExitCode::from(BLOCK),
    }
}

fn run_hook() -> Result<(), String> {
    let mut input = String::new();
    io::stdin()
        .read_to_string(&mut input)
        .map_err(|error| error.to_string())?;
    let decision = ask_core(hook::request_from(&input)?)?;
    println!("{}", hook::output_for(&decision));
    Ok(())
}

fn serve_mcp() -> io::Result<()> {
    let session_id = std::env::var(SESSION_VARIABLE).ok();
    let mut output = io::stdout().lock();
    for line in io::stdin().lock().lines() {
        let Ok(message) = serde_json::from_str(&line?) else {
            continue;
        };
        if let Some(reply) = mcp::handle(&message, session_id.as_deref(), call_core) {
            writeln!(output, "{reply}")?;
            output.flush()?;
        }
    }
    Ok(())
}
