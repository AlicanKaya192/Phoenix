//! Running one command with secret values the user gave for it.
//!
//! The values go into that command's environment only, never into Phoenix's
//! own or the agent's, and the output comes back with them masked.

use phoenix_store::{MASK, mask_secrets};
use std::collections::BTreeMap;
use std::env;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::time::Duration;
use tokio::process::Command;

/// A command that asked for secrets may run this long before it is stopped.
const RUN_LIMIT: Duration = Duration::from_secs(10 * 60);
/// Output past this many characters is cut; the agent gets the start.
const OUTPUT_LIMIT: usize = 100_000;

/// A name a value can be given under: an environment variable name.
pub(crate) fn is_variable_name(name: &str) -> bool {
    let mut characters = name.chars();
    characters
        .next()
        .is_some_and(|first| first.is_ascii_alphabetic() || first == '_')
        && characters.all(|character| character.is_ascii_alphanumeric() || character == '_')
}

/// Runs `command` in `cwd` with `values` in its environment and returns its
/// output, exit status included, with every value masked.
pub(crate) async fn run(cwd: &Path, command: &str, values: &BTreeMap<String, String>) -> String {
    let mut shell = shell(command);
    shell
        .current_dir(cwd)
        .envs(values)
        .stdin(Stdio::null())
        .kill_on_drop(true);
    let output = match tokio::time::timeout(RUN_LIMIT, shell.output()).await {
        Ok(Ok(output)) => {
            let mut text = String::from_utf8_lossy(&output.stdout).into_owned();
            text.push_str(&String::from_utf8_lossy(&output.stderr));
            text.push_str(&format!("\n[exit status: {}]", output.status));
            text
        }
        Ok(Err(error)) => format!("the command could not start: {error}"),
        Err(_) => format!(
            "the command was stopped after {} seconds",
            RUN_LIMIT.as_secs()
        ),
    };
    mask(&cut(output), values)
}

/// Hides each value, then anything else shaped like a secret.
fn mask(text: &str, values: &BTreeMap<String, String>) -> String {
    let mut masked = text.to_owned();
    for value in values.values().filter(|value| !value.is_empty()) {
        masked = masked.replace(value.as_str(), MASK);
    }
    mask_secrets(&masked).into_owned()
}

fn cut(mut text: String) -> String {
    if let Some((index, _)) = text.char_indices().nth(OUTPUT_LIMIT) {
        text.truncate(index);
    }
    text
}

/// The shell the agent's own commands run in: Git Bash on Windows, as the
/// Claude CLI uses, else `cmd`; `sh` elsewhere.
fn shell(command: &str) -> Command {
    if cfg!(windows) {
        if let Some(bash) = git_bash() {
            let mut shell = Command::new(bash);
            shell.args(["-c", command]);
            return shell;
        }
        let mut shell = Command::new("cmd");
        shell.args(["/C", command]);
        return shell;
    }
    let mut shell = Command::new("sh");
    shell.args(["-c", command]);
    shell
}

/// Git Bash: where the Claude CLI is told to find it, else next to `git`.
fn git_bash() -> Option<PathBuf> {
    if let Some(path) = env::var_os("CLAUDE_CODE_GIT_BASH_PATH").map(PathBuf::from)
        && path.is_file()
    {
        return Some(path);
    }
    let git = env::split_paths(&env::var_os("PATH")?)
        .map(|dir| dir.join("git.exe"))
        .find(|candidate| candidate.is_file())?;
    bash_beside(&git)
}

/// The `bin/bash.exe` of the Git install `git` belongs to. git.exe sits in
/// `cmd`, `bin` or `mingw64/bin` of the install, so a few levels up are
/// searched.
fn bash_beside(git: &Path) -> Option<PathBuf> {
    git.ancestors()
        .skip(2)
        .take(2)
        .map(|install| install.join("bin").join("bash.exe"))
        .find(|bash| bash.is_file())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn variable_names_are_letters_digits_and_underscores() {
        for name in ["TOKEN", "_x", "ODYSSEY_E2E_TOKEN", "a1"] {
            assert!(is_variable_name(name), "{name}");
        }
        for name in ["", "1A", "../x", "A B", "A=B", "Ö"] {
            assert!(!is_variable_name(name), "{name}");
        }
    }

    #[test]
    fn every_given_value_is_masked() {
        let values = BTreeMap::from([("A".to_owned(), "deger-bir".to_owned())]);
        assert_eq!(mask("x deger-bir y", &values), format!("x {MASK} y"));
    }

    #[test]
    fn git_bash_is_found_from_each_folder_git_is_installed_in() {
        let temp = std::env::temp_dir();
        let root = phoenix_testkit::fresh_dir(&temp.to_string_lossy(), "phoenix-git-bash");
        let bash = root.join("bin").join("bash.exe");
        for folder in [
            root.join("bin"),
            root.join("cmd"),
            root.join("mingw64").join("bin"),
        ] {
            std::fs::create_dir_all(&folder).expect("folder is created");
        }
        std::fs::write(&bash, "").expect("bash is written");

        for git in [
            root.join("cmd").join("git.exe"),
            root.join("bin").join("git.exe"),
            root.join("mingw64").join("bin").join("git.exe"),
        ] {
            assert_eq!(
                bash_beside(&git).as_deref(),
                Some(bash.as_path()),
                "{}",
                git.display()
            );
        }
    }
}
