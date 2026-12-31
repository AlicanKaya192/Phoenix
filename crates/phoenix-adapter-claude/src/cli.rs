//! Finding the `claude` program and asking it which version it is.

use crate::version::CliVersion;
use phoenix_platform::{answer_of, search_path};
use phoenix_protocol::{AgentKind, AgentReport, AgentState};
use serde_json::Value;
use std::env;
use std::ffi::OsString;
use std::path::{Path, PathBuf};
use tokio::process::Command;

const PROGRAM_NAME: &str = "claude";
/// Tried in order in every directory of `PATH`.
#[cfg(windows)]
const EXECUTABLE_SUFFIXES: &[&str] = &[".exe", ".cmd"];
#[cfg(not(windows))]
const EXECUTABLE_SUFFIXES: &[&str] = &[""];

/// Whether a sign-in is billed for what it uses: it goes through a key, or
/// through another company than the one that sells the memberships.
fn pays(sign_in: &Value) -> Option<bool> {
    let provider = sign_in["apiProvider"].as_str()?;
    Some(provider != "firstParty" || sign_in["apiKeySource"].is_string())
}

/// The installed `claude` program.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ClaudeCli {
    program: PathBuf,
}

impl ClaudeCli {
    /// Looks the program up where programs are now; `None` when it is not
    /// installed.
    pub fn locate() -> Option<Self> {
        Self::locate_in(&search_path())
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

    /// A command that starts the program. npm installs it as a script that
    /// needs `node`, which is looked for in the same folders.
    pub(crate) fn command(&self) -> Command {
        let mut command = Command::new(&self.program);
        command.env("PATH", search_path());
        command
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
        let mut state = version.map_or(AgentState::CliMissing, CliVersion::gate);
        let mut pays_by_use = None;
        if matches!(
            state,
            AgentState::Ready | AgentState::VersionUntested { .. }
        ) {
            let sign_in = self.sign_in().await;
            if sign_in["loggedIn"] == Value::Bool(false) {
                state = AgentState::LoginRequired;
            } else {
                pays_by_use = pays(&sign_in);
            }
        }
        AgentReport {
            agent: AgentKind::Claude,
            state,
            version: version.map(|version| version.to_string()),
            pays_by_use,
        }
    }

    /// What the CLI says of the sign-in. It also names the account, which
    /// Phoenix neither needs nor keeps. An answer that cannot be read is
    /// null and does not block: the CLI then reports a problem itself.
    async fn sign_in(&self) -> Value {
        let output = self.run(&["auth", "status", "--json"]).await;
        output
            .and_then(|output| serde_json::from_str(&output).ok())
            .unwrap_or_default()
    }

    /// Standard output of a short command, or `None` when it cannot start or
    /// does not answer.
    async fn run(&self, arguments: &[&str]) -> Option<String> {
        let output = answer_of(self.command().args(arguments)).await?;
        Some(String::from_utf8_lossy(&output.stdout).into_owned())
    }
}
