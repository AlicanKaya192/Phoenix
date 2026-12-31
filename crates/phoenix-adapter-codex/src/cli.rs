//! Finding the `codex` program and asking it which version it is.

use crate::version::CliVersion;
use phoenix_platform::{answer_of, search_path};
use phoenix_protocol::{AgentKind, AgentReport, AgentState};
use std::env;
use std::ffi::OsString;
use std::path::{Path, PathBuf};
use std::process::Output;
use tokio::process::Command;

const PROGRAM_NAME: &str = "codex";
/// What `codex login status` says when nobody is signed in.
const SIGNED_OUT_ANSWER: &str = "Not logged in";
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
    /// can be driven. A program that cannot be started, or whose answer is
    /// not a version, counts as missing.
    pub async fn state(&self) -> AgentState {
        self.report().await.state
    }

    /// The state, with the version the program reported.
    pub async fn report(&self) -> AgentReport {
        let version = self
            .run(&["--version"])
            .await
            .and_then(|output| CliVersion::parse(&String::from_utf8_lossy(&output.stdout)));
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
            agent: AgentKind::Codex,
            state,
            version: version.map(|version| version.to_string()),
            pays_by_use: None,
        }
    }

    /// Whether `codex login status` says plainly that nobody is signed in:
    /// it fails and its answer is exactly that sentence. The answer of a
    /// signed-in user names how, and may show part of an API key, so it is
    /// compared and dropped, never kept. Any other answer does not block:
    /// the CLI then reports a sign-in problem itself. Phoenix never opens
    /// the CLI's own sign-in files.
    async fn signed_out(&self) -> bool {
        let Some(output) = self.run(&["login", "status"]).await else {
            return false;
        };
        let answer = [&output.stdout, &output.stderr]
            .map(|stream| String::from_utf8_lossy(stream).trim().to_owned());
        !output.status.success() && answer.iter().any(|said| said == SIGNED_OUT_ANSWER)
    }

    /// The output of a short command, or `None` when it cannot start or does
    /// not answer.
    async fn run(&self, arguments: &[&str]) -> Option<Output> {
        answer_of(self.command().args(arguments)).await
    }
}
