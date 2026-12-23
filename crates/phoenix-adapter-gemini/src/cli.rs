//! Finding the `gemini` program and asking it which version it is.

use crate::version::CliVersion;
use phoenix_protocol::{AgentKind, AgentReport, AgentState};
use serde_json::Value;
use std::env;
use std::ffi::OsString;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use tokio::process::Command;

const PROGRAM_NAME: &str = "gemini";
/// Tried in order in every directory of `PATH`. npm installs the CLI as a
/// command script on Windows.
#[cfg(windows)]
const EXECUTABLE_SUFFIXES: &[&str] = &[".exe", ".cmd"];
#[cfg(not(windows))]
const EXECUTABLE_SUFFIXES: &[&str] = &[""];
/// Where the CLI keeps its settings instead of the home folder.
const HOME_VARIABLE: &str = "GEMINI_CLI_HOME";
/// Each of them lets the CLI work although nobody chose a way to sign in.
const KEY_VARIABLES: &[&str] = &["GEMINI_API_KEY", "GOOGLE_GEMINI_BASE_URL"];

/// The installed `gemini` program.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GeminiCli {
    program: PathBuf,
    /// The CLI's settings, which say whether a way to sign in was chosen.
    settings: Option<PathBuf>,
    /// Whether the environment holds a key.
    has_key: bool,
    /// Set for the program beside what it inherits.
    environment: Vec<(String, String)>,
}

impl GeminiCli {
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
        let home = env::var_os(HOME_VARIABLE)
            .filter(|home| !home.is_empty())
            .map(PathBuf::from)
            .or_else(env::home_dir);
        Self {
            program: program.into(),
            settings: home.map(|home| home.join(".gemini").join("settings.json")),
            has_key: KEY_VARIABLES.iter().any(|name| env::var_os(name).is_some()),
            environment: Vec::new(),
        }
    }

    /// Reads the CLI's settings from `file`, and no key from the environment.
    pub fn with_settings(self, file: PathBuf) -> Self {
        Self {
            settings: Some(file),
            has_key: false,
            ..self
        }
    }

    pub fn with_environment(self, environment: Vec<(String, String)>) -> Self {
        Self {
            environment,
            ..self
        }
    }

    /// The program with its environment, ready for arguments.
    pub(crate) fn command(&self) -> Command {
        let mut command = Command::new(&self.program);
        command.envs(self.environment.iter().map(|(name, value)| (name, value)));
        command
    }

    pub fn program(&self) -> &Path {
        &self.program
    }

    /// Whether the program can be driven. One that cannot be started, or
    /// whose answer is not a version, counts as missing.
    pub async fn state(&self) -> AgentState {
        self.report().await.state
    }

    /// The state, with the version the program reported.
    pub async fn report(&self) -> AgentReport {
        let version = self.version().await;
        let state = match version.map(CliVersion::gate) {
            Some(AgentState::Ready | AgentState::VersionUntested { .. }) if self.signed_out() => {
                AgentState::LoginRequired
            }
            Some(state) => state,
            None => AgentState::CliMissing,
        };
        AgentReport {
            agent: AgentKind::Gemini,
            state,
            version: version.map(|version| version.to_string()),
        }
    }

    /// Whether nobody ever chose a way to sign in. The CLI has no command
    /// that tells; a sign-in that ran out shows when a session starts.
    /// Phoenix never opens the CLI's own sign-in files.
    fn signed_out(&self) -> bool {
        let chosen = || {
            let text = fs::read_to_string(self.settings.as_ref()?).ok()?;
            let settings: Value = serde_json::from_str(&text).ok()?;
            let way = settings["security"]["auth"]["selectedType"].as_str()?;
            Some(!way.is_empty())
        };
        !self.has_key && !chosen().unwrap_or(false)
    }

    async fn version(&self) -> Option<CliVersion> {
        let output = self
            .command()
            .arg("--version")
            .stdin(Stdio::null())
            .output()
            .await
            .ok()?;
        CliVersion::parse(&String::from_utf8_lossy(&output.stdout))
    }
}
