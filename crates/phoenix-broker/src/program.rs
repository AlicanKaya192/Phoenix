//! The helper as a program:
//! `phoenix-broker hook | mcp | server <name> | headers <name> | account <name>`.

use crate::{ask_core, call_core, hook, mcp, server};
use phoenix_protocol::{
    BROWSER_KEY_VARIABLE, COMPUTER_KEY_VARIABLE, CONTAINED_VARIABLE, MEMORY_KEY_VARIABLE,
    PHONE_VARIABLE, PLAN_KEY_VARIABLE, ROOM_KEY_VARIABLE, SESSION_VARIABLE, SETUP_VARIABLE,
    SPOKEN_VARIABLE, SUGGEST_SKILLS_VARIABLE, THREADS_VARIABLE, VAULT_KEY_VARIABLE,
    VAULT_WRITE_VARIABLE,
};
use std::io::{self, BufRead, Read, Write};
use std::panic;
use std::process::ExitCode;

/// The exit code with which a hook tells the CLI to block the tool call.
const BLOCK: u8 = 2;

/// Does what the first argument says.
pub fn run() -> ExitCode {
    let arguments: Vec<String> = std::env::args().skip(1).collect();
    if let [task, name] = arguments.as_slice()
        && matches!(task.as_str(), "server" | "headers" | "account")
    {
        return stand_in(task, name);
    }
    // A panic must block the tool call like any other failure.
    let outcome = panic::catch_unwind(|| match arguments.first().map(String::as_str) {
        Some("hook") => run_hook(),
        Some("mcp") => serve_mcp().map_err(|error| error.to_string()),
        _ => Err("usage: phoenix-broker hook | mcp | server <name> | headers <name>".to_owned()),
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

/// Does for one of the user's MCP servers what `task` asks.
fn stand_in(task: &str, name: &str) -> ExitCode {
    let session_id = std::env::var(SESSION_VARIABLE).ok();
    let outcome = if task == "headers" {
        server::headers_for(session_id.as_deref(), name, &call_core).map(|headers| {
            println!("{headers}");
            0
        })
    } else if task == "account" {
        let (input, output) = (io::stdin().lock(), io::stdout());
        server::relay(session_id.as_deref(), name, input, output, call_core).map(|()| 0)
    } else {
        server::command_for(session_id.as_deref(), name, &call_core).and_then(server::become_server)
    };
    match outcome {
        Ok(code) => ExitCode::from(code),
        Err(error) => {
            eprintln!("Phoenix did not open the MCP server {name}: {error}");
            ExitCode::FAILURE
        }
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
    let session = mcp::Session {
        id: std::env::var(SESSION_VARIABLE).ok(),
        vault_key: std::env::var(VAULT_KEY_VARIABLE).ok(),
        may_write_vault: std::env::var_os(VAULT_WRITE_VARIABLE).is_some(),
        plan_key: std::env::var(PLAN_KEY_VARIABLE).ok(),
        memory_key: std::env::var(MEMORY_KEY_VARIABLE).ok(),
        room_key: std::env::var(ROOM_KEY_VARIABLE).ok(),
        computer_key: std::env::var(COMPUTER_KEY_VARIABLE).ok(),
        browser_key: std::env::var(BROWSER_KEY_VARIABLE).ok(),
        suggests_skills: std::env::var_os(SUGGEST_SKILLS_VARIABLE).is_some(),
        sets_up: std::env::var_os(SETUP_VARIABLE).is_some(),
        is_spoken: std::env::var_os(SPOKEN_VARIABLE).is_some(),
        starts_threads: std::env::var_os(THREADS_VARIABLE).is_some(),
        uses_phone: std::env::var_os(PHONE_VARIABLE).is_some(),
        is_contained: std::env::var_os(CONTAINED_VARIABLE).is_some(),
    };
    let mut output = io::stdout().lock();
    for line in io::stdin().lock().lines() {
        let Ok(message) = serde_json::from_str(&line?) else {
            continue;
        };
        if let Some(reply) = mcp::handle(&message, &session, call_core) {
            writeln!(output, "{reply}")?;
            output.flush()?;
        }
    }
    Ok(())
}
