//! Running the user's `git` so that nothing but git itself runs.

use std::collections::BTreeSet;
use std::env;
use std::ffi::OsString;
use std::io::{self, BufRead, BufReader, Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, ChildStdout, Command, ExitStatus, Stdio};
use std::thread;

/// Environment variables of git's own that are kept: where it and the
/// user's settings are. Any other could point it at another repository or
/// name a program to run.
const KEPT_VARIABLES: &[&str] = &[
    "GIT_CONFIG_GLOBAL",
    "GIT_CONFIG_NOSYSTEM",
    "GIT_CONFIG_SYSTEM",
    "GIT_EXEC_PATH",
];

/// A folder that cannot exist, so no hook is found in it: `?` is not
/// allowed in a Windows name, and `/dev/null` is no folder.
const NO_HOOKS: &str = if cfg!(windows) {
    "core.hooksPath=C:/no?hooks"
} else {
    "core.hooksPath=/dev/null"
};

/// Settings that hold for every call, whatever the repository says.
const SETTINGS: &[&str] = &[
    NO_HOOKS,
    "core.fsmonitor=false",
    "core.longpaths=true",
    "submodule.recurse=false",
    "gc.auto=0",
    "maintenance.auto=false",
    "color.ui=false",
    // Without it a file that was only touched counts as changed.
    "diff.autoRefreshIndex=true",
    // Larger files are not read to be compared; `MAX_FILE_BYTES` is the same.
    "core.bigFileThreshold=10m",
];

/// Who makes the commits that are Phoenix's own.
const OWN_NAME: [(&str, &str); 4] = [
    ("GIT_AUTHOR_NAME", "Phoenix"),
    ("GIT_AUTHOR_EMAIL", "phoenix@localhost"),
    ("GIT_COMMITTER_NAME", "Phoenix"),
    ("GIT_COMMITTER_EMAIL", "phoenix@localhost"),
];

/// Git reads this as an empty file, on Windows too.
const EMPTY_FILE: &str = "/dev/null";
/// `git` answers a question with this code when the answer is no.
const NO: i32 = 1;

#[derive(Debug, thiserror::Error)]
pub enum GitError {
    #[error("git could not be run: {0}")]
    NotRun(#[source] io::Error),
    #[error("git {command} failed: {message}")]
    Failed { command: String, message: String },
    #[error("git {command} gave an answer that was not understood")]
    NotUnderstood { command: String },
}

impl GitError {
    pub(crate) fn not_understood(command: &str) -> Self {
        Self::NotUnderstood {
            command: command.to_owned(),
        }
    }
}

/// Calls of `git` in one folder.
#[derive(Debug, Clone)]
pub(crate) struct Git {
    folder: PathBuf,
    /// Settings on top of `SETTINGS`.
    settings: Vec<String>,
    variables: Vec<(OsString, OsString)>,
}

impl Git {
    /// Git in a folder of the user's. The filters and hooks its settings
    /// name are read here and switched off for every call, so make a new
    /// one for each piece of work: settings may depend on the branch.
    pub fn in_folder(folder: &Path) -> Result<Self, GitError> {
        let mut git = Self {
            folder: folder.to_path_buf(),
            settings: Vec::new(),
            variables: Vec::new(),
        };
        let names = git.run(&["config", "--list", "--name-only", "-z"])?;
        git.settings = switched_off(&names)?;
        Ok(git)
    }

    /// Git that does not read the user's settings: what Phoenix stores
    /// for itself must not depend on them.
    pub fn without_settings(folder: &Path) -> Self {
        let variables = [
            ("GIT_CONFIG_GLOBAL", EMPTY_FILE),
            ("GIT_CONFIG_NOSYSTEM", "1"),
            ("GIT_ATTR_NOSYSTEM", "1"),
        ];
        Self {
            folder: folder.to_path_buf(),
            settings: Vec::new(),
            variables: variables
                .into_iter()
                .chain(OWN_NAME)
                .map(|(name, value)| (name.into(), value.into()))
                .collect(),
        }
    }

    /// Git on a repository of Phoenix's own, with `project` as the folder
    /// its files come from.
    pub fn in_store(store: &Path, project: &Path) -> Self {
        let mut git = Self::without_settings(project);
        git.variables.extend([
            ("GIT_DIR".into(), store.into()),
            ("GIT_WORK_TREE".into(), project.into()),
        ]);
        git
    }

    /// The same, with another file as the index.
    pub fn with_index(mut self, index: &Path) -> Self {
        self.variables.push(("GIT_INDEX_FILE".into(), index.into()));
        self
    }

    /// The same, allowed to reach other repositories over one protocol.
    pub fn speaking(mut self, protocol: &str) -> Self {
        let allowed = ("GIT_ALLOW_PROTOCOL".into(), protocol.into());
        self.variables.push(allowed);
        self
    }

    /// The same, with commits made by Phoenix at `seconds` since 1970: the
    /// same content is then the same commit.
    pub fn committing_at(mut self, seconds: u64) -> Self {
        let own = OWN_NAME.map(|(name, value)| (name.into(), value.into()));
        self.variables.extend(own);
        let date = OsString::from(format!("{seconds} +0000"));
        for name in ["GIT_AUTHOR_DATE", "GIT_COMMITTER_DATE"] {
            self.variables.push((name.into(), date.clone()));
        }
        self
    }

    /// The same, with one more setting; it wins over the others.
    pub fn with_setting(mut self, setting: &str) -> Self {
        self.settings.push(setting.to_owned());
        self
    }

    /// The same, with Phoenix as the author where the user has not said who
    /// they are; git would refuse or make a name up.
    pub fn with_an_author(mut self) -> Result<Self, GitError> {
        let is_known = |key| {
            self.ask(&["config", "--get", key])
                .map(|value| value.is_some_and(|value| !value.is_empty()))
        };
        if !is_known("user.name")? || !is_known("user.email")? {
            let own = OWN_NAME.map(|(name, value)| (name.into(), value.into()));
            self.variables.extend(own);
        }
        Ok(self)
    }

    /// What `git` writes for `args`.
    pub fn run(&self, args: &[&str]) -> Result<Vec<u8>, GitError> {
        self.run_with_input(args, &[])
    }

    /// The first line `git` writes for `args`.
    pub fn line(&self, args: &[&str]) -> Result<String, GitError> {
        self.run(args).map(|output| first_line(&output))
    }

    /// The first line `git` writes, or `None` when its answer is no.
    pub fn ask(&self, args: &[&str]) -> Result<Option<String>, GitError> {
        let (is_yes, output) = self.answer(args)?;
        Ok(is_yes.then(|| first_line(&output)))
    }

    /// Whether the answer is yes, and all that `git` writes with it.
    pub fn answer(&self, args: &[&str]) -> Result<(bool, Vec<u8>), GitError> {
        let (status, output, message) = self.finish(args, &[])?;
        match status.code() {
            Some(0) => Ok((true, output)),
            Some(NO) => Ok((false, output)),
            _ => Err(failed(args, &message)),
        }
    }

    /// The id of the commit `name` stands for, if it stands for one.
    pub fn commit(&self, name: &str) -> Result<Option<String>, GitError> {
        if name.is_empty() || name.starts_with('-') {
            return Ok(None);
        }
        let commit = format!("{name}^{{commit}}");
        let question = [
            "rev-parse",
            "--verify",
            "--quiet",
            "--end-of-options",
            &commit,
        ];
        match self.ask(&question) {
            // What cannot be a name at all is no commit either.
            Err(GitError::Failed { .. }) => Ok(None),
            answer => answer,
        }
    }

    pub fn run_with_input(&self, args: &[&str], input: &[u8]) -> Result<Vec<u8>, GitError> {
        let (status, output, message) = self.finish(args, input)?;
        if status.success() {
            Ok(output)
        } else {
            Err(failed(args, &message))
        }
    }

    /// Gives what `git` writes to `read` as it comes, for answers that may
    /// be too large to hold.
    pub fn read_from<T>(
        &self,
        args: &[&str],
        read: impl FnOnce(&mut BufReader<ChildStdout>) -> io::Result<T>,
    ) -> Result<T, GitError> {
        let mut child = self
            .command(args)
            .stdin(Stdio::null())
            .spawn()
            .map_err(GitError::NotRun)?;
        let mut output = BufReader::new(child.stdout.take().expect("the output is piped"));
        let mut errors = child.stderr.take().expect("the errors are piped");
        let (answer, message) = thread::scope(|scope| {
            let message = scope.spawn(move || {
                let mut message = Vec::new();
                errors.read_to_end(&mut message).map(|_| message)
            });
            let answer = read(&mut output).and_then(|answer| {
                // Git would fail if its output were closed early.
                io::copy(&mut output, &mut io::sink())?;
                Ok(answer)
            });
            drop(output);
            (answer, message.join())
        });
        let status = child.wait().map_err(GitError::NotRun)?;
        if !status.success() {
            let message = message.ok().and_then(Result::ok).unwrap_or_default();
            return Err(failed(args, &message));
        }
        answer.map_err(|_| GitError::not_understood(args[0]))
    }

    fn finish(
        &self,
        args: &[&str],
        input: &[u8],
    ) -> Result<(ExitStatus, Vec<u8>, Vec<u8>), GitError> {
        let mut child = self.command(args).spawn().map_err(GitError::NotRun)?;
        let mut stdin = child.stdin.take().expect("the input is piped");
        let output = thread::scope(|scope| {
            // Git may answer before it has read everything. A write that
            // fails means it stopped early; its exit code tells why.
            scope.spawn(move || {
                let _ = stdin.write_all(input);
            });
            child.wait_with_output()
        })
        .map_err(GitError::NotRun)?;
        Ok((output.status, output.stdout, output.stderr))
    }

    fn command(&self, args: &[&str]) -> Command {
        let mut command = Command::new("git");
        for (name, _) in env::vars_os() {
            let is_kept = KEPT_VARIABLES.iter().any(|kept| name == *kept);
            if !is_kept && name.to_string_lossy().starts_with("GIT_") {
                command.env_remove(name);
            }
        }
        command
            .current_dir(&self.folder)
            .env("LC_ALL", "C")
            .env("GIT_TERMINAL_PROMPT", "0")
            // Looking at a repository must not write to its index.
            .env("GIT_OPTIONAL_LOCKS", "0")
            // A clone can name a program to fetch missing objects with.
            .env("GIT_NO_LAZY_FETCH", "1")
            .env("GIT_ALLOW_PROTOCOL", "none")
            .envs(self.variables.iter().map(|(name, value)| (name, value)))
            .arg("--no-pager")
            .args(SETTINGS.iter().flat_map(|setting| ["-c", setting]))
            .args(self.settings.iter().flat_map(|setting| ["-c", setting]))
            .args(args)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        without_window(&mut command);
        command
    }
}

/// The settings that keep every filter, hook and merge driver in a list of
/// setting names from running: a filter whose command is empty passes
/// content as it is, and a driver that fails leaves a conflict. A name that
/// cannot be said on the command line is an error, not a gap.
fn switched_off(names: &[u8]) -> Result<Vec<String>, GitError> {
    let mut sections = BTreeSet::new();
    for name in names.split(|byte| *byte == 0) {
        let is_driver = name.starts_with(b"merge.") && name.ends_with(b".driver");
        if !name.starts_with(b"filter.") && !name.starts_with(b"hook.") && !is_driver {
            continue;
        }
        let name = std::str::from_utf8(name)
            .ok()
            .filter(|name| !name.contains('='))
            .ok_or_else(|| GitError::Failed {
                command: "config".to_owned(),
                message: "a filter, hook or merge driver has a name that cannot be switched off"
                    .to_owned(),
            })?;
        // `merge.driver` names no driver.
        if let Some((section, _)) = name.rsplit_once('.').filter(|(it, _)| *it != "merge") {
            sections.insert(section);
        }
    }
    let settings = sections.into_iter().flat_map(|section| {
        if section.starts_with("filter.") {
            vec![
                format!("{section}.clean="),
                format!("{section}.smudge="),
                format!("{section}.process="),
                format!("{section}.required=false"),
            ]
        } else if section.starts_with("merge.") {
            // An empty command would take one side for the whole answer.
            vec![format!("{section}.driver=exit 1")]
        } else {
            // Hooks in the settings run whatever `core.hooksPath` says.
            vec![format!("{section}.enabled=false")]
        }
    });
    Ok(settings.collect())
}

/// Content of objects in one repository, asked for one after another.
pub(crate) struct Objects {
    child: Child,
    requests: Option<ChildStdin>,
    answers: BufReader<ChildStdout>,
}

impl Objects {
    pub fn of(git: &Git) -> Result<Self, GitError> {
        let mut child = git
            .command(&["cat-file", "--batch"])
            .stderr(Stdio::null())
            .spawn()
            .map_err(GitError::NotRun)?;
        Ok(Self {
            requests: child.stdin.take(),
            answers: BufReader::new(child.stdout.take().expect("the output is piped")),
            child,
        })
    }

    pub fn content(&mut self, id: &str) -> Result<Vec<u8>, GitError> {
        self.read(id)
            .ok()
            .flatten()
            .ok_or_else(|| GitError::Failed {
                command: "cat-file".to_owned(),
                message: format!("the object {id} could not be read"),
            })
    }

    fn read(&mut self, id: &str) -> io::Result<Option<Vec<u8>>> {
        let requests = self.requests.as_mut().expect("open until dropped");
        writeln!(requests, "{id}")?;
        requests.flush()?;
        let mut header = Vec::new();
        self.answers.read_until(b'\n', &mut header)?;
        // "<id> blob <size>", or "<id> missing".
        let header = String::from_utf8_lossy(&header).trim_end().to_owned();
        let Some(size) = header
            .split_once(" blob ")
            .and_then(|(_, size)| size.parse().ok())
        else {
            return Ok(None);
        };
        let mut content = vec![0; size];
        self.answers.read_exact(&mut content)?;
        self.answers.read_exact(&mut [0])?;
        Ok(Some(content))
    }
}

impl Drop for Objects {
    fn drop(&mut self) {
        // Closing its input ends the process.
        self.requests = None;
        let _ = self.child.wait();
    }
}

/// The parts of an answer given with `-z`.
pub(crate) fn fields(output: &[u8]) -> Vec<String> {
    output
        .split(|byte| *byte == 0)
        .filter(|field| !field.is_empty())
        .map(|field| String::from_utf8_lossy(field).into_owned())
        .collect()
}

fn first_line(output: &[u8]) -> String {
    String::from_utf8_lossy(output)
        .lines()
        .next()
        .unwrap_or_default()
        .to_owned()
}

fn failed(args: &[&str], message: &[u8]) -> GitError {
    GitError::Failed {
        command: args[0].to_owned(),
        message: String::from_utf8_lossy(message).trim().to_owned(),
    }
}

#[cfg(windows)]
fn without_window(command: &mut Command) {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    command.creation_flags(CREATE_NO_WINDOW);
}

#[cfg(not(windows))]
fn without_window(_command: &mut Command) {}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_filter_and_hook_is_switched_off_by_its_full_name() {
        let names = b"core.bare\0filter.a.b.clean\0filter.a.b.smudge\0hook.x.event\0hook.jobs\0";

        let settings = switched_off(names).expect("the names can be said");

        assert_eq!(
            settings,
            [
                "filter.a.b.clean=",
                "filter.a.b.smudge=",
                "filter.a.b.process=",
                "filter.a.b.required=false",
                "hook.enabled=false",
                "hook.x.enabled=false",
            ]
        );
    }

    #[test]
    fn a_name_that_cannot_be_said_is_an_error() {
        assert!(switched_off(b"filter.a=b.clean\0").is_err());
        assert!(switched_off(b"hook.\xff.command\0").is_err());
        assert!(switched_off(b"merge.a=b.driver\0").is_err());
        assert!(switched_off(b"alias.a=b\0").is_ok());
    }

    #[test]
    fn merge_driver_is_made_to_leave_a_conflict_and_other_merge_settings_stay() {
        let names = b"merge.ff\0merge.driver\0merge.a.b.driver\0merge.text.driver\0merge.x.name\0";

        let settings = switched_off(names).expect("the names can be said");

        assert_eq!(
            settings,
            ["merge.a.b.driver=exit 1", "merge.text.driver=exit 1"]
        );
    }
}
