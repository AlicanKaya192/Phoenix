//! Sidecar started by the spike window.
//!
//! usage: spike-s0-3-core <allowed origin>...
//!
//! Prints one JSON line with the port and token, serves until its standard
//! input closes, then exits. The parent keeps that pipe open, so the core
//! cannot outlive the window even if the window crashes.

use serde_json::json;
use spike_s0_3_core::{Expected, new_token, serve};
use std::env;
use std::io::{self, Read, Write};
use std::net::TcpListener;
use std::sync::Arc;
use std::thread;

fn main() -> io::Result<()> {
    let listener = TcpListener::bind("127.0.0.1:0")?;
    let port = listener.local_addr()?.port();
    let token = new_token()?;
    let expected = Expected {
        host: format!("127.0.0.1:{port}"),
        token: token.clone(),
        allowed_origins: env::args().skip(1).collect(),
    };
    thread::spawn(move || serve(listener, Arc::new(expected)));

    let mut stdout = io::stdout().lock();
    writeln!(stdout, "{}", json!({ "port": port, "token": token }))?;
    stdout.flush()?;
    drop(stdout);

    io::copy(&mut io::stdin().lock().by_ref(), &mut io::sink())?;
    Ok(())
}
