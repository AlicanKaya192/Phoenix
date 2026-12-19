//! Finding the `codex` program and asking it which version it is.

use crate::version::CliVersion;
use phoenix_protocol::AgentState;
use std::env;
use std::ffi::OsString;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use tokio::process::Command;

const PROGRAM_NAME: &str = "codex";
/// Tried in order in every directory of `PATH`. npm installs Codex as a
/// command script on Windows.
#[cfg(windows)]
const EXECUTABLE_SUFFIXES: &[&str] = &[".exe", ".cmd"];
#[cfg(not(windows))]
const EXECUTABLE_SUFFIXES: &[&str] = &[""];

/// The installed `codex` program.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CodexCli {
    program: PathBuf,
}

impl CodexCli {
    /// Looks the program up in `PATH`; `None` when it is not installed.
    pub fn locate() -> Option<Self> {
        Self::locate_in(&env::var_os("PATH")?)
    }

    pub fn locate_in(search_path: &OsString) -> Option<Self> {
        env::split_paths(search_path)
            .flat_map(|dir| {
                EXECUTABLE_SUFFIXES
                    .iter()
                    .map(move |suffix| dir.join(format!("{PROGRAM_NAME}{suffix}")))
            })
            .find(|candidate| candidate.is_file())
            .map(Self::at)
    }

    pub fn at(program: impl Into<PathBuf>) -> Self {
        Self {
            program: program.into(),
        }
    }

    pub fn program(&self) -> &Path {
        &self.program
    }

    /// Asks the program for its version and decides whether it can be
    /// driven. A program that cannot be started, or whose answer is not a
    /// version, counts as missing. Sign-in is not checked here: how the
    /// CLI reports a missing sign-in has not been recorded.
    pub async fn state(&self) -> AgentState {
        let output = Command::new(&self.program)
            .arg("--version")
            .stdin(Stdio::null())
            .output()
            .await;
        output
            .ok()
            .and_then(|output| CliVersion::parse(&String::from_utf8_lossy(&output.stdout)))
            .map_or(AgentState::CliMissing, CliVersion::gate)
    }
}
