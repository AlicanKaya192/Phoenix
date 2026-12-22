//! What "yes, and don't ask again in this session" opens.

use crate::paths::{is_inside, needs_a_look_every_time};
use crate::rule::CommandRule;
use phoenix_protocol::RuleDecision;
use std::path::{Path, PathBuf};

/// Programs that run whatever they are handed. Allowing one by name would
/// allow everything, so a yes covers only the command that was shown.
const RUNS_ANYTHING: &[&str] = &[
    "ash",
    "awk",
    "bash",
    "bun",
    "bunx",
    "cmd",
    "command",
    "csh",
    "dash",
    "deno",
    "doas",
    "docker",
    "env",
    "eval",
    "exec",
    "find",
    "fish",
    "gawk",
    "iex",
    "ksh",
    "lua",
    "nice",
    "node",
    "nohup",
    "npx",
    "osascript",
    "perl",
    "php",
    "pnpx",
    "podman",
    "powershell",
    "pwsh",
    "py",
    "python",
    "pythonw",
    "ruby",
    "sed",
    "sh",
    "source",
    "ssh",
    "start",
    "start-process",
    "sudo",
    "time",
    "timeout",
    "uv",
    "uvx",
    "wsl",
    "xargs",
    "zsh",
];
/// A longer command would not fit the card that names it.
const LONGEST_NAMED_COMMAND: usize = 120;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Access {
    Read,
    Write,
}

/// One remembered answer. It lasts as long as the session.
#[derive(Debug, Clone)]
pub enum SessionGrant {
    /// Commands that start with this program.
    Program { name: String, rule: CommandRule },
    /// This command, letter for letter.
    Command(String),
    /// Files below a folder outside the project.
    Folder { access: Access, folder: PathBuf },
    /// Pages of one web site.
    Site(String),
    /// Every ordinary use of a tool.
    Tool(String),
}

impl SessionGrant {
    /// What a yes to `command` covers next time; `None` when there is
    /// nothing short and exact to name on the card.
    pub(crate) fn for_command(command: &str) -> Option<Self> {
        let command = command.trim();
        let name = command.split_whitespace().next()?;
        if let Some(program) = Self::program(name)
            && program.covers_command(command)
        {
            return Some(program);
        }
        Self::exact(command)
    }

    /// Every command of the program; `None` for one that runs whatever it
    /// is handed.
    pub(crate) fn program(name: &str) -> Option<Self> {
        if !names_one_program(name) {
            return None;
        }
        let rule = CommandRule::new(&format!("{name} *"), RuleDecision::Allow).ok()?;
        let name = name.to_owned();
        Some(Self::Program { name, rule })
    }

    /// This command alone; `None` when it is empty or cannot be shown whole.
    pub(crate) fn exact(command: &str) -> Option<Self> {
        let command = command.trim();
        let can_be_named = !command.is_empty()
            && command.chars().count() <= LONGEST_NAMED_COMMAND
            && !command.contains(['\n', '\r']);
        can_be_named.then(|| Self::Command(command.to_owned()))
    }

    /// The program, command, folder, site or tool, as the card names it.
    pub fn scope(&self) -> String {
        match self {
            Self::Program { name, .. } => name.clone(),
            Self::Command(command) => command.clone(),
            Self::Folder { folder, .. } => folder.display().to_string(),
            Self::Site(name) | Self::Tool(name) => name.clone(),
        }
    }

    pub(crate) fn covers_command(&self, command: &str) -> bool {
        match self {
            Self::Program { name, rule } => rule.covers(command) || name == command.trim(),
            Self::Command(allowed) => allowed == command.trim(),
            Self::Folder { .. } | Self::Site(_) | Self::Tool(_) => false,
        }
    }

    pub(crate) fn covers_file(&self, path: &Path, needed: Access) -> bool {
        match self {
            Self::Folder { access, folder } => {
                *access == needed
                    && is_inside(path, folder)
                    && !needs_a_look_every_time(path, folder, needed)
            }
            _ => false,
        }
    }

    pub(crate) fn covers_site(&self, site: &str) -> bool {
        matches!(self, Self::Site(allowed) if allowed == site)
    }

    pub(crate) fn covers_tool(&self, tool: &str) -> bool {
        matches!(self, Self::Tool(allowed) if allowed == tool)
    }
}

/// Whether the first word of a command names a program of its own, rather
/// than something that runs what follows it.
fn names_one_program(word: &str) -> bool {
    let is_plain = word
        .chars()
        .all(|c| c.is_alphanumeric() || "-_./\\:+".contains(c));
    let file = word
        .rsplit(['/', '\\'])
        .next()
        .unwrap_or(word)
        .to_lowercase();
    let program = [".exe", ".cmd", ".bat"]
        .iter()
        .find_map(|ending| file.strip_suffix(ending))
        .unwrap_or(&file);
    // `python3.12` is `python`.
    let unversioned = program.trim_end_matches(|c: char| c.is_ascii_digit() || c == '.');
    is_plain && !unversioned.is_empty() && !RUNS_ANYTHING.contains(&unversioned)
}
