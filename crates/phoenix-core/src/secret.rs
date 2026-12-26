//! Running one command with secret values the user gave for it.
//!
//! The values go into that command's environment only, never into Phoenix's
//! own or the agent's, and the output comes back with them masked.

use phoenix_platform::ProcessGroup;
use phoenix_store::{MASK, mask_secrets};
use std::collections::BTreeMap;
use std::env;
use std::io;
use std::path::{Path, PathBuf};
use std::pin::pin;
use std::process::Stdio;
use std::time::Duration;
use tokio::process::Command;

/// A command that asked for secrets may run this long before it is stopped.
const RUN_LIMIT: Duration = Duration::from_secs(10 * 60);
/// Output past this many characters is cut; the agent gets the start.
const OUTPUT_LIMIT: usize = 100_000;

const BASE64: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
/// Fewer characters than this turn up in ordinary text by chance.
const SHORTEST_BASE64: usize = 4;
/// A value of a server is a setting as often as a secret; below this many
/// characters it is taken for one.
const SHORTEST_HIDDEN: usize = 8;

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
    run_within(RUN_LIMIT, cwd, command, values).await
}

async fn run_within(
    limit: Duration,
    cwd: &Path,
    command: &str,
    values: &BTreeMap<String, String>,
) -> String {
    let mut shell = shell(command);
    shell
        .current_dir(cwd)
        .envs(values)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true);
    ProcessGroup::hold_back(shell.as_std_mut());
    let started = shell.spawn().and_then(|child| {
        let pid = child
            .id()
            .ok_or_else(|| io::Error::other("it has no process"))?;
        Ok((child, ProcessGroup::let_go(pid)?))
    });
    let (child, group) = match started {
        Ok(started) => started,
        Err(error) => return mask(&format!("the command could not start: {error}"), values),
    };
    let mut finished = pin!(child.wait_with_output());
    let output = match tokio::time::timeout(limit, finished.as_mut()).await {
        Ok(Ok(output)) => {
            let mut text = String::from_utf8_lossy(&output.stdout).into_owned();
            text.push_str(&String::from_utf8_lossy(&output.stderr));
            text.push_str(&format!("\n[exit status: {}]", output.status));
            text
        }
        Ok(Err(error)) => format!("the command's output could not be read: {error}"),
        Err(_) => {
            if let Some(group) = group {
                // Failure here means the processes are already gone.
                let _ = group.terminate();
            }
            format!("the command was stopped after {} seconds", limit.as_secs())
        }
    };
    shown(&output, values)
}

/// What the agent gets of the output. It is cut last: the cut may leave only
/// a part of a secret, which nothing would know for one.
fn shown(output: &str, values: &BTreeMap<String, String>) -> String {
    cut(mask(output, values))
}

/// Hides each value, also where a tool has encoded it, then anything else
/// shaped like a secret.
fn mask(text: &str, values: &BTreeMap<String, String>) -> String {
    let mut masked = text.to_owned();
    for value in values.values().filter(|value| !value.is_empty()) {
        masked = hide(&masked, value);
    }
    mask_secrets(&masked).into_owned()
}

/// Hides `value` as it is and as tools may encode it.
pub(crate) fn hide(text: &str, value: &str) -> String {
    hide_in_base64(&hide_plain_or_in_address(text, value), value)
}

/// Hides those of `values` that are long enough not to stand in ordinary
/// text by chance, such as `true` or a port would.
pub(crate) fn hide_all<'a>(text: &str, values: impl Iterator<Item = &'a str>) -> String {
    values
        .filter(|value| value.chars().count() >= SHORTEST_HIDDEN)
        .fold(text.to_owned(), |text, value| hide(&text, value))
}

/// Hides `value` as it is and as web addresses and forms write it, whichever
/// of its characters they escape.
fn hide_plain_or_in_address(text: &str, value: &str) -> String {
    let mut shown = String::new();
    let mut rest = text;
    while let Some(first) = rest.chars().next() {
        if let Some(length) = length_in_address(rest.as_bytes(), value.as_bytes()) {
            shown.push_str(MASK);
            rest = &rest[length..];
        } else {
            shown.push(first);
            rest = &rest[first.len_utf8()..];
        }
    }
    shown
}

/// How many bytes `value` takes at the start of `text`; `None` when it is not there.
fn length_in_address(text: &[u8], value: &[u8]) -> Option<usize> {
    let mut length = 0;
    for &byte in value {
        length += match &text[length..] {
            [plain, ..] if *plain == byte => 1,
            [b'+', ..] if byte == b' ' => 1,
            [b'%', high, low, ..] if escaped(*high, *low) == Some(byte) => 3,
            _ => return None,
        };
    }
    Some(length)
}

fn escaped(high: u8, low: u8) -> Option<u8> {
    let digit = |code: u8| char::from(code).to_digit(16);
    u8::try_from(digit(high)? * 16 + digit(low)?).ok()
}

/// Hides every run of base64, in either alphabet, that has `value` in it, as a
/// name and password are sent together.
fn hide_in_base64(text: &str, value: &str) -> String {
    let forms: Vec<String> = (0..3)
        .map(|before| base64_within(value.as_bytes(), before))
        .filter(|form| form.len() >= SHORTEST_BASE64)
        .collect();
    let standard = text.replace('-', "+").replace('_', "/");
    let is_base64 = |char: char| char.is_ascii_alphanumeric() || matches!(char, '+' | '/');
    let mut shown = String::new();
    let mut from = 0;
    while let Some((start, end)) = forms
        .iter()
        .filter_map(|form| {
            let start = from + standard[from..].find(form)?;
            Some((start, start + form.len()))
        })
        .min()
    {
        let run_start = from + standard[from..start].trim_end_matches(is_base64).len();
        let after = standard[end..]
            .trim_start_matches(is_base64)
            .trim_start_matches('=');
        shown.push_str(&text[from..run_start]);
        shown.push_str(MASK);
        from = standard.len() - after.len();
    }
    shown + &text[from..]
}

/// The base64 characters that depend on `value` alone when `before` bytes (up
/// to two; a third changes nothing) stand in front of it.
fn base64_within(value: &[u8], before: usize) -> String {
    let start = before * 8;
    let bit = |at: usize| (value[(at - start) / 8] >> (7 - (at - start) % 8)) & 1;
    (start.div_ceil(6)..(start + value.len() * 8) / 6)
        .map(|index| {
            let code = (0..6).fold(0, |code, offset| (code << 1) | bit(index * 6 + offset));
            char::from(BASE64[usize::from(code)])
        })
        .collect()
}

fn cut(mut text: String) -> String {
    if let Some((index, _)) = text.char_indices().nth(OUTPUT_LIMIT) {
        text.truncate(index);
    }
    text
}

/// The shell the agent's own commands run in: Git Bash on Windows, as the
/// Claude CLI uses, else `cmd`; `sh` elsewhere.
pub(crate) fn shell(command: &str) -> Command {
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

/// Whether [`shell`] takes `"$NAME"` for one word, whatever it holds. `cmd`
/// would read the value as a part of the command.
pub(crate) fn shell_reads_variables() -> bool {
    !cfg!(windows) || git_bash().is_some()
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
    fn a_value_the_cut_goes_through_is_masked_as_well() {
        let values = BTreeMap::from([("A".to_owned(), "deger-bir".to_owned())]);
        let output = format!("{}deger-bir", "a".repeat(OUTPUT_LIMIT - 5));

        let shown = shown(&output, &values);

        assert_eq!(shown.chars().count(), OUTPUT_LIMIT);
        assert!(!shown.contains("deger"));
    }

    #[test]
    fn a_given_value_is_masked_in_every_form_it_can_come_back_in() {
        let values = BTreeMap::from([("A".to_owned(), "çok gizli/değer+1".to_owned())]);
        for form in [
            // Base64, with nothing, one to three bytes before it and more after it.
            "w6dvayBnaXpsaS9kZcSfZXIrMQ==",
            "YTrDp29rIGdpemxpL2RlxJ9lcisx",
            "YWQ6w6dvayBnaXpsaS9kZcSfZXIrMQ==",
            "YWQ6w6dvayBnaXpsaS9kZcSfZXIrMSBzb24=",
            "Pj4_w6dvayBnaXpsaS9kZcSfZXIrMQ==",
            // In a web address.
            "%C3%A7ok%20gizli%2Fde%C4%9Fer%2B1",
            "%C3%A7ok+gizli%2Fde%C4%9Fer%2B1",
            "%c3%a7ok%20gizli/de%c4%9fer+1",
        ] {
            assert_eq!(
                mask(&format!("önce {form} sonra"), &values),
                format!("önce {MASK} sonra"),
                "{form}"
            );
        }
    }

    #[test]
    fn a_short_value_does_not_hide_ordinary_words() {
        let values = BTreeMap::from([("A".to_owned(), "42".to_owned())]);
        let text = "commit 098fb37a1c2d NDIx tests/oda";
        assert_eq!(mask(text, &values), text);
    }

    #[tokio::test]
    async fn a_command_past_its_limit_is_stopped_with_all_it_started() {
        let temp = std::env::temp_dir();
        let folder = phoenix_testkit::fresh_dir(&temp.to_string_lossy(), "phoenix-secret-limit");
        let command = "(sleep 2; echo alive > left-behind) & wait";

        let output = run_within(Duration::from_secs(1), &folder, command, &BTreeMap::new()).await;

        assert_eq!(output, "the command was stopped after 1 seconds");
        tokio::time::sleep(Duration::from_secs(2)).await;
        assert!(!folder.join("left-behind").exists());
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
