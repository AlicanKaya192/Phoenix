//! The `docker` program: whether it is there, whether its engine runs, and
//! what is asked of it.

use crate::image::{Cli, PREFIX, STATE_FOLDER};
use crate::running::sign_in_volume;
use phoenix_platform::program;
use std::process::{Command as Plain, Stdio};
use std::time::Duration;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::Command;
use tokio::time::timeout;

const PROGRAM: &str = "docker";
/// An engine that is just starting answers late, or not at all.
const TIME_TO_ANSWER: Duration = Duration::from_secs(10);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DockerState {
    Missing,
    /// The program is there, and its engine does not answer.
    NotRunning,
    /// It runs containers of Windows, in which no CLI's image runs.
    WindowsContainers,
    Ready,
}

/// The program, which was there when this was made.
#[derive(Debug, Clone)]
pub struct Docker {
    program: std::path::PathBuf,
}

impl Docker {
    pub fn locate() -> Option<Self> {
        let found = program(PROGRAM, &[]).ok()?;
        Some(Self {
            program: found.get_program().into(),
        })
    }

    pub async fn state() -> DockerState {
        let Some(docker) = Self::locate() else {
            return DockerState::Missing;
        };
        match docker
            .says(&["version", "--format", "{{.Server.Os}}"])
            .await
        {
            None => DockerState::NotRunning,
            Some(system) if system == "windows" => DockerState::WindowsContainers,
            Some(_) => DockerState::Ready,
        }
    }

    /// Without a window of its own, and without what opens Phoenix's core.
    pub(crate) fn plain(&self) -> Plain {
        let mut command = Plain::new(&self.program);
        phoenix_platform::without_own_variables(&mut command);
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x0800_0000;
            command.creation_flags(CREATE_NO_WINDOW);
        }
        command.stdin(Stdio::null());
        command
    }

    /// What a short question is answered with; `None` when it fails.
    pub(crate) async fn says(&self, arguments: &[&str]) -> Option<String> {
        let mut command = Command::from(self.plain());
        command.args(arguments).kill_on_drop(true);
        let output = timeout(TIME_TO_ANSWER, command.output()).await.ok()?.ok()?;
        let text = String::from_utf8_lossy(&output.stdout).trim().to_owned();
        output.status.success().then_some(text)
    }

    pub async fn has_image(&self, name: &str) -> bool {
        self.says(&["image", "inspect", "--format", "{{.Id}}", name])
            .await
            .is_some()
    }

    /// Makes the image `name` from `recipe`, and tells each line of the way.
    /// The last ones say why when it comes to nothing.
    pub async fn build(
        &self,
        name: &str,
        recipe: &str,
        mut tell: impl FnMut(&str),
    ) -> std::io::Result<bool> {
        let mut command = Command::from(self.plain());
        let mut child = command
            .args(["build", "--progress", "plain", "--tag", name, "-"])
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .stderr(Stdio::piped())
            .kill_on_drop(true)
            .spawn()?;
        let mut input = child.stdin.take().expect("stdin is piped");
        input.write_all(recipe.as_bytes()).await?;
        drop(input);
        let mut lines = BufReader::new(child.stderr.take().expect("stderr is piped")).lines();
        while let Some(line) = lines.next_line().await? {
            tell(&line);
        }
        Ok(child.wait().await?.success())
    }

    /// Whether `question`, put to the CLI where it is signed in by itself,
    /// ends well; `None` when it could not be put.
    pub async fn succeeds_in(&self, cli: Cli, image: &str, question: &[&str]) -> Option<bool> {
        /// What the engine says for itself, and not for the program.
        const NOT_RUN: std::ops::RangeInclusive<i32> = 125..=127;
        let mut command = Command::from(self.plain());
        command
            .args(["run", "--rm", "--network", "none", "--pull", "never"])
            .args(["--cap-drop", "ALL", "--env"])
            .arg(format!("{}={STATE_FOLDER}", cli.state_variable))
            .arg("--mount")
            .arg(format!(
                "type=volume,source={},target={STATE_FOLDER}",
                sign_in_volume(cli)
            ))
            .arg(image)
            .args(question)
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .kill_on_drop(true);
        let ended = timeout(TIME_TO_ANSWER, command.status()).await.ok()?.ok()?;
        let code = ended.code()?;
        (!NOT_RUN.contains(&code)).then_some(code == 0)
    }

    /// Takes away Phoenix's own images and volumes, and nothing else; whether
    /// all of them are gone.
    pub async fn clear(&self) -> bool {
        let filter = format!("reference={PREFIX}*");
        let listed = [
            "image",
            "ls",
            "--format",
            "{{.Repository}}:{{.Tag}}",
            "--filter",
            &filter,
        ];
        let images = self.gone(&listed, &["image", "rm"]).await;
        let filter = format!("name={PREFIX}");
        let listed = ["volume", "ls", "--quiet", "--filter", &filter];
        self.gone(&listed, &["volume", "rm"]).await && images
    }

    async fn gone(&self, list: &[&str], remove: &[&str]) -> bool {
        let Some(found) = self.says(list).await else {
            return false;
        };
        // The filter finds the words anywhere in a name.
        let names: Vec<&str> = found
            .lines()
            .filter(|name| name.starts_with(PREFIX))
            .collect();
        names.is_empty() || self.says(&[remove, &names].concat()).await.is_some()
    }
}
