//! Finding the `claude` program and asking it which version it is.

use crate::version::CliVersion;
use phoenix_protocol::{AgentKind, AgentReport, AgentState};
use serde_json::Value;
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

    /// Asks the program for its version and sign-in and decides whether it
    /// can be driven. A program that cannot be started counts as missing.
    pub async fn state(&self) -> AgentState {
        self.report().await.state
    }

    /// The state, with the version the program reported.
    pub async fn report(&self) -> AgentReport {
        let version = match self.run(&["--version"]).await {
            Some(output) => CliVersion::parse(&output),
            None => None,
        };
        let state = match version.map(CliVersion::gate) {
            Some(AgentState::Ready | AgentState::VersionUntested { .. })
                if self.signed_out().await =>
            {
                AgentState::LoginRequired
            }
            Some(state) => state,
            None => AgentState::CliMissing,
        };
        AgentReport {
            agent: AgentKind::Claude,
            state,
            version: version.map(|version| version.to_string()),
        }
    }

    /// Whether the CLI says plainly that nobody is signed in. Only that one
    /// field is read; the answer also names the account, which Phoenix
    /// neither needs nor keeps. An answer that cannot be read does not
    /// block: the CLI then reports a sign-in problem itself.
    async fn signed_out(&self) -> bool {
        let Some(output) = self.run(&["auth", "status", "--json"]).await else {
            return false;
        };
        serde_json::from_str::<Value>(&output)
            .is_ok_and(|status| status["loggedIn"] == Value::Bool(false))
    }

    /// Standard output of a short command, or `None` when it cannot start.
    async fn run(&self, arguments: &[&str]) -> Option<String> {
        let output = Command::new(&self.program)
            .args(arguments)
            .stdin(Stdio::null())
            .output()
            .await
            .ok()?;
        Some(String::from_utf8_lossy(&output.stdout).into_owned())
    }
}
