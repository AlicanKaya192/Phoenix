//! Test doubles shared by the product crates' tests.
//!
//! The `fake-claude` binary stands in for the real CLI: it answers
//! `--version` and `auth status`, records how it was started and replays a cassette for every
//! message it receives.
//!
//! The `fake-codex` binary stands in for `codex app-server`: it answers
//! `--version` and `login status`, logs every message it receives and replays a cassette,
//! waiting for the client's request before each recorded answer and for
//! the client's answer after each recorded approval request.
//!
//! The `fake-gemini` binary stands in for `agy acp` in the same way,
//! and writes down the arguments it was started with.

mod model_server;
mod replay;

pub use model_server::{
    ModelServer, Step, model_list, reply, silent_port, stream_end, stream_event, stream_finish,
    stream_head, stream_text, whole,
};
pub use replay::replay;

use std::env::consts::EXE_SUFFIX;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU32, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

/// A file next to the `fake-claude` executable holding the version line it
/// reports; without it the supported version is reported.
pub const VERSION_FILE: &str = "fake-claude-version.txt";
/// A file next to the `fake-claude` executable holding what it prints for
/// `auth status`; without it the stand-in reports a signed-in user.
pub const AUTH_FILE: &str = "fake-claude-auth.json";
/// A file next to the `fake-claude` executable holding what it answers to
/// an `initialize` control request; without it the request is refused.
pub const INITIALIZE_FILE: &str = "fake-claude-initialize.json";
/// Files next to the `fake-claude` executable for a start that is no session,
/// and so sets none of the variables below: what it prints for a message,
/// and where it writes how it was started.
pub const ANSWER_FILE: &str = "fake-claude-answer.jsonl";
pub const ANSWER_ARGV_FILE: &str = "fake-claude-answer-argv.jsonl";
/// Environment variables that steer a `fake-claude` session.
pub const CASSETTE_VARIABLE: &str = "FAKE_CLAUDE_CASSETTE";
pub const ARGV_LOG_VARIABLE: &str = "FAKE_CLAUDE_ARGV_LOG";
/// Where the stand-in Claude CLI writes down what the user says to it.
pub const HEARD_LOG_VARIABLE: &str = "PHOENIX_FAKE_CLAUDE_HEARD_LOG";
/// Where `fake-claude-tools`, the stand-in that opens the MCP servers it is
/// given, logs the headers it was handed for each server at an address.
pub const HEADERS_LOG_VARIABLE: &str = "FAKE_CLAUDE_HEADERS_LOG";

/// Files next to the `fake-codex` executable: the version line it reports
/// (default: the supported version), the path of the cassette it replays,
/// and the log of every message it received.
pub const CODEX_VERSION_FILE: &str = "fake-codex-version.txt";
pub const CODEX_CASSETTE_FILE: &str = "fake-codex-cassette.txt";
pub const CODEX_RECEIVED_FILE: &str = "fake-codex-received.jsonl";
/// A file next to the `fake-codex` executable holding what it says, and
/// fails with, for `login status`; without it the stand-in reports a
/// signed-in user.
pub const CODEX_LOGIN_FILE: &str = "fake-codex-login.txt";

/// Files next to the `fake-gemini` executable, as for `fake-codex`, and the
/// arguments of its last start, one on a line.
pub const GEMINI_VERSION_FILE: &str = "fake-gemini-version.txt";
pub const GEMINI_CASSETTE_FILE: &str = "fake-gemini-cassette.txt";
pub const GEMINI_RECEIVED_FILE: &str = "fake-gemini-received.jsonl";
pub const GEMINI_ARGV_FILE: &str = "fake-gemini-argv.txt";
/// While it is there, nobody is signed in.
pub const GEMINI_SIGNED_OUT_FILE: &str = "fake-gemini-signed-out.txt";
/// What the stand-in says for `usage --json`; nothing without it.
pub const GEMINI_USAGE_FILE: &str = "fake-gemini-usage.json";

static NEXT_DIR: AtomicU32 = AtomicU32::new(0);

/// A fresh directory under `root`. The name carries a space and non-ASCII
/// letters on purpose: paths like this must work. It is unique across test
/// runs too: process ids are reused, and a directory left by an earlier
/// run must never be mistaken for a new one.
pub fn fresh_dir(root: &str, name: &str) -> PathBuf {
    let unique = NEXT_DIR.fetch_add(1, Ordering::Relaxed);
    let started = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| elapsed.as_nanos())
        .unwrap_or_default();
    let dir = PathBuf::from(root).join(format!("{name}-{started}-{unique} ığüşöç"));
    fs::create_dir_all(&dir).expect("test directory is created");
    dir
}

/// A cassette recorded from the real CLI, by its path under `tests/kasetler`.
pub fn cassette_path(relative: &str) -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../../tests/kasetler")
        .join(relative)
}

/// A hard link, not a copy: a copy is written through an open file, and on
/// Linux a process another test thread forks meanwhile inherits that file
/// and makes running it fail with "text file busy". A copy is the fallback
/// where links are not possible.
fn link(fake: &Path, dir: &Path, name: &str) -> PathBuf {
    let program = dir.join(format!("{name}{EXE_SUFFIX}"));
    if fs::hard_link(fake, &program).is_err() {
        fs::copy(fake, &program).expect("stand-in CLI is copied");
    }
    program
}

/// Installs the stand-in CLI as `claude` in `dir`, reporting
/// `version_line` when one is given, and returns the installed program.
pub fn install_fake_claude(fake: &Path, dir: &Path, version_line: Option<&str>) -> PathBuf {
    let program = link(fake, dir, "claude");
    if let Some(version_line) = version_line {
        fs::write(dir.join(VERSION_FILE), version_line).expect("version file is written");
    }
    program
}

/// Installs the stand-in Codex CLI as `codex` in `dir`, replaying
/// `cassette`, and returns the installed program.
pub fn install_fake_codex(
    fake: &Path,
    dir: &Path,
    cassette: &Path,
    version_line: Option<&str>,
) -> PathBuf {
    let program = link(fake, dir, "codex");
    fs::write(
        dir.join(CODEX_CASSETTE_FILE),
        cassette.display().to_string(),
    )
    .expect("cassette file is written");
    if let Some(version_line) = version_line {
        fs::write(dir.join(CODEX_VERSION_FILE), version_line).expect("version file is written");
    }
    program
}

/// Installs the stand-in Gemini CLI as `agy` in `dir`, replaying
/// `cassette`, and returns the installed program.
pub fn install_fake_gemini(fake: &Path, dir: &Path, cassette: &Path) -> PathBuf {
    let program = link(fake, dir, "agy");
    fs::write(
        dir.join(GEMINI_CASSETTE_FILE),
        cassette.display().to_string(),
    )
    .expect("cassette file is written");
    program
}

/// Every message the stand-in Codex CLI installed in `dir` received.
pub fn codex_received(dir: &Path) -> Vec<serde_json::Value> {
    received(dir, CODEX_RECEIVED_FILE)
}

/// Every message the stand-in Gemini CLI installed in `dir` received.
pub fn gemini_received(dir: &Path) -> Vec<serde_json::Value> {
    received(dir, GEMINI_RECEIVED_FILE)
}

fn received(dir: &Path, log: &str) -> Vec<serde_json::Value> {
    fs::read_to_string(dir.join(log))
        .unwrap_or_default()
        .lines()
        .map(|line| serde_json::from_str(line).expect("the stand-in logs JSON lines"))
        .collect()
}
