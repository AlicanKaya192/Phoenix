//! MCP stdio server offering the single team messaging tool. Every call is
//! appended to the file named by PHOENIX_SPIKE_LOG.

use serde_json::Value;
use spike_s0_1_claude::broker::{LOG_VARIABLE, append_log};
use spike_s0_5_messaging::handle_request;
use std::env;
use std::io::{self, BufRead, Write};
use std::path::PathBuf;

fn main() -> io::Result<()> {
    let log = env::var_os(LOG_VARIABLE)
        .map(PathBuf::from)
        .ok_or_else(|| io::Error::other(format!("{LOG_VARIABLE} is not set")))?;
    let mut stdout = io::stdout().lock();
    for line in io::stdin().lock().lines() {
        let request: Value = serde_json::from_str(&line?)?;
        if request["method"] == "tools/call" {
            append_log(&log, "mcp", &request["params"])?;
        }
        if let Some(reply) = handle_request(&request) {
            writeln!(stdout, "{reply}")?;
            stdout.flush()?;
        }
    }
    Ok(())
}
