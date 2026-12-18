//! Finding the `claude` program and asking it which version it is.

use crate::version::CliVersion;
use phoenix_protocol::AgentState;
use std::env;
use std::ffi::OsString;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use tokio::process::Command;

const PROGRAM_NAME: &str = "claude";
/// Tried in order in every directory of `PATH`.
#[cfg(windows)]
const EXECUTABLE_SUFFIXES: &[&str] = &[".exe", ".cmd"];
#[cfg(not(windows))]
const EXECUTABLE_SUFFIXES: &[&str] = &[""];

/// The installed `claude` program.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ClaudeCli {
    program: PathBuf,
}

impl ClaudeCli {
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
    /// driven. A program that cannot be started counts as missing.
    pub async fn state(&self) -> AgentState {
        let output = Command::new(&self.program)
            .arg("--version")
            .stdin(Stdio::null())
            .output()
            .await;
        match output {
            Ok(output) => match CliVersion::parse(&String::from_utf8_lossy(&output.stdout)) {
                Some(version) => version.gate(),
                None => AgentState::CliMissing,
            },
            Err(_) => AgentState::CliMissing,
        }
    }
}
