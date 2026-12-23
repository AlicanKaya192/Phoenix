//! Finding the `agy` program and asking it which version it is and whether
//! somebody is signed in.

use crate::version::CliVersion;
use phoenix_protocol::{AgentKind, AgentReport, AgentState};
use std::env;
use std::ffi::OsString;
use std::path::{Path, PathBuf};
use std::process::{Output, Stdio};
use tokio::process::Command;

const PROGRAM_NAME: &str = if cfg!(windows) { "agy.exe" } else { "agy" };
/// Where its installer puts it, below the home folder. It enters `PATH` only
/// when the user lets the installer do so.
const INSTALLED_IN: &str = ".gemini/bin";
/// What `agy login --status` exits with when nobody is signed in.
const SIGNED_OUT_CODE: i32 = 1;

/// The installed Antigravity CLI, Google's own for the Gemini models.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GeminiCli {
    program: PathBuf,
}

impl GeminiCli {
    /// Looks the program up in `PATH` and then where its installer puts it;
    /// `None` when it is not installed.
    pub fn locate() -> Option<Self> {
        let search_path = env::var_os("PATH").unwrap_or_default();
        Self::locate_in(&search_path, env::home_dir().as_deref())
    }

    pub fn locate_in(search_path: &OsString, home: Option<&Path>) -> Option<Self> {
        env::split_paths(search_path)
            .chain(home.map(|home| home.join(INSTALLED_IN)))
            .map(|folder| folder.join(PROGRAM_NAME))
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

    /// Whether the program can be driven. One that cannot be started, or
    /// whose answer is not a version, counts as missing.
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
            agent: AgentKind::Gemini,
            state,
            version: version.map(|version| version.to_string()),
        }
    }

    /// Whether the CLI says that nobody is signed in. Its answer names the
    /// account of a signed-in user, so only how it exits is looked at. Any
    /// other failure does not block: a session then tells the problem itself.
    async fn signed_out(&self) -> bool {
        self.run(&["login", "--status"])
            .await
            .is_some_and(|output| output.status.code() == Some(SIGNED_OUT_CODE))
    }

    /// The output of a short command, or `None` when it cannot start.
    pub(crate) async fn run(&self, arguments: &[&str]) -> Option<Output> {
        Command::new(&self.program)
            .args(arguments)
            .stdin(Stdio::null())
            .kill_on_drop(true)
            .output()
            .await
            .ok()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_testkit::fresh_dir;
    use std::fs;

    #[test]
    fn program_is_found_in_the_path_first_and_then_where_it_is_installed() {
        let root = fresh_dir(&env::temp_dir().to_string_lossy(), "phoenix-gemini-cli");
        let installed = root.join("ev").join(INSTALLED_IN);
        let on_path = root.join("yol");
        fs::create_dir_all(&installed).expect("a folder");
        fs::create_dir_all(&on_path).expect("a folder");
        let search_path = env::join_paths([&on_path]).expect("a path");
        let home = root.join("ev");
        let found = || GeminiCli::locate_in(&search_path, Some(&home));

        assert_eq!(found(), None);
        fs::write(installed.join(PROGRAM_NAME), "").expect("a file");
        assert_eq!(
            found(),
            Some(GeminiCli::at(home.join(INSTALLED_IN).join(PROGRAM_NAME)))
        );
        fs::write(on_path.join(PROGRAM_NAME), "").expect("a file");
        assert_eq!(found(), Some(GeminiCli::at(on_path.join(PROGRAM_NAME))));
        assert_eq!(GeminiCli::locate_in(&OsString::new(), None), None);
    }
}
