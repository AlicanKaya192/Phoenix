//! Opens an agent CLI's own sign-in in a terminal window. Phoenix only starts
//! it: what the user types there goes to the CLI, never through Phoenix.

use phoenix_platform::search_path;
use serde::Deserialize;
use std::env;
use std::ffi::{OsStr, OsString};
use std::io;
use std::path::{Path, PathBuf};
use std::process::Command;

/// The agents whose sign-in can be opened. The window names one of these and
/// nothing else, so it cannot make the shell start another program.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Agent {
    Claude,
    Codex,
    Gemini,
}

impl Agent {
    fn program_name(self) -> &'static str {
        match self {
            Agent::Claude => "claude",
            Agent::Codex => "codex",
            // Google's CLI for the Gemini models.
            Agent::Gemini => "agy",
        }
    }

    fn sign_in_arguments(self) -> &'static [&'static str] {
        match self {
            Agent::Claude => &["auth", "login"],
            Agent::Codex | Agent::Gemini => &["login"],
        }
    }
}

/// Tried in order in every directory of `PATH`, as the core looks for them.
#[cfg(windows)]
const EXECUTABLE_SUFFIXES: &[&str] = &[".exe", ".cmd"];
#[cfg(not(windows))]
const EXECUTABLE_SUFFIXES: &[&str] = &[""];

const DOCKER: &str = "docker";
/// How the core names its containers.
const CONTAINER_PREFIX: &str = "phoenix-agent-";

/// Where the installer of `agy` puts it, below the home folder; the core
/// looks there too.
const GEMINI_INSTALLED_IN: &str = ".gemini/bin";

/// Terminals of the Linux desktops, with the option before the command to run.
const LINUX_TERMINALS: &[(&str, &str)] = &[
    ("x-terminal-emulator", "-e"),
    ("gnome-terminal", "--"),
    ("konsole", "-e"),
    ("xterm", "-e"),
];

/// Quotes the program itself, whose path may hold any character; the second
/// argument is one of the fixed sign-in commands above.
const MACOS_SCRIPT: &[&str] = &[
    "on run argv",
    "tell application \"Terminal\" to do script (quoted form of item 1 of argv) & \" \" & item 2 of argv",
    "tell application \"Terminal\" to activate",
    "end run",
];

/// A program and its arguments.
type Launch = (OsString, Vec<OsString>);

/// Opens the sign-in and waits until its window closes. On macOS, and with a
/// Linux terminal that hands over to one already open, it returns at once.
pub fn open(agent: Agent) -> Result<(), String> {
    let mut folders: Vec<PathBuf> = env::split_paths(&search_path()).collect();
    folders.extend(own_folder(agent, env::home_dir()));
    let search_path = env::join_paths(folders).map_err(|error| error.to_string())?;
    open_from(agent, &search_path)
}

/// Where an agent is installed without being in `PATH`.
fn own_folder(agent: Agent, home: Option<PathBuf>) -> Option<PathBuf> {
    home.filter(|_| agent == Agent::Gemini)
        .map(|home| home.join(GEMINI_INSTALLED_IN))
}

/// The sign-in of the CLI in `container`, which Phoenix's core has started
/// for it.
pub fn open_in(agent: Agent, container: &str) -> Result<(), String> {
    let arguments = arguments_in(agent, container).ok_or("Bu kapsayıcıda giriş yapılamaz.")?;
    let docker = locate(DOCKER, &search_path()).ok_or("Docker PATH içinde bulunamadı.")?;
    start(&docker, &arguments)
}

/// What Docker is told; `None` for a container that is not one of Phoenix's
/// or holds no CLI of `agent`.
fn arguments_in(agent: Agent, container: &str) -> Option<Vec<&str>> {
    let sign_in: &[&str] = match agent {
        Agent::Claude => &["claude", "auth", "login"],
        // It has no browser to come back from.
        Agent::Codex => &["codex", "login", "--device-auth"],
        Agent::Gemini => return None,
    };
    let number = container.strip_prefix(&format!("{CONTAINER_PREFIX}{}-", sign_in[0]))?;
    let is_number = |part: &str| !part.is_empty() && part.bytes().all(|it| it.is_ascii_digit());
    number.split('-').all(is_number).then(|| {
        let exec = ["exec", "--interactive", "--tty", container];
        exec.iter().chain(sign_in).copied().collect()
    })
}

fn open_from(agent: Agent, search_path: &OsStr) -> Result<(), String> {
    let program = locate(agent.program_name(), search_path)
        .ok_or_else(|| format!("{} PATH içinde bulunamadı.", agent.program_name()))?;
    start(&program, agent.sign_in_arguments())
}

fn start(program: &Path, arguments: &[&str]) -> Result<(), String> {
    let failed = |error: io::Error| format!("Giriş terminali açılamadı: {error}");
    let mut last_error = io::Error::from(io::ErrorKind::NotFound);
    for (terminal, arguments) in launches(env::consts::OS, program, arguments) {
        let mut command = Command::new(terminal);
        // A CLI from npm is a script that needs `node` from there.
        command.args(arguments).env("PATH", search_path());
        if let Some(home) = env::home_dir() {
            command.current_dir(home);
        }
        own_console(&mut command);
        match command.spawn() {
            // How the sign-in ended is asked from the CLI afterwards.
            Ok(mut window) => return window.wait().map(drop).map_err(failed),
            Err(error) => last_error = error,
        }
    }
    Err(failed(last_error))
}

fn locate(name: &str, search_path: &OsStr) -> Option<PathBuf> {
    env::split_paths(search_path)
        .flat_map(|dir| {
            EXECUTABLE_SUFFIXES
                .iter()
                .map(move |suffix| dir.join(format!("{name}{suffix}")))
        })
        .find(|candidate| candidate.is_file())
}

/// The commands that open `program` in a terminal on `os`, tried in order.
fn launches(os: &str, program: &Path, arguments: &[&str]) -> Vec<Launch> {
    let sign_in = || arguments.iter().map(OsString::from);
    match os {
        // The CLI is a console program; Windows gives it a window of its own.
        "windows" => vec![(program.into(), sign_in().collect())],
        "macos" => {
            let script = MACOS_SCRIPT
                .iter()
                .flat_map(|line| ["-e".into(), OsString::from(line)]);
            let values = [program.into(), arguments.join(" ").into()];
            vec![("osascript".into(), script.chain(values).collect())]
        }
        _ => LINUX_TERMINALS
            .iter()
            .map(|(terminal, option)| {
                let command = [option.into(), program.into()];
                (
                    terminal.into(),
                    command.into_iter().chain(sign_in()).collect(),
                )
            })
            .collect(),
    }
}

#[cfg(windows)]
fn own_console(command: &mut Command) {
    use std::os::windows::process::CommandExt;
    const CREATE_NEW_CONSOLE: u32 = 0x0000_0010;
    command.creation_flags(CREATE_NEW_CONSOLE);
}

#[cfg(not(windows))]
fn own_console(_command: &mut Command) {}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn only_the_known_agents_can_be_named() {
        let agent = |name: &str| serde_json::from_str::<Agent>(&format!("\"{name}\""));

        assert_eq!(agent("claude").unwrap(), Agent::Claude);
        assert_eq!(agent("codex").unwrap(), Agent::Codex);
        assert_eq!(agent("gemini").unwrap(), Agent::Gemini);
        assert!(agent("cmd").is_err());
        assert!(agent("claude & calc").is_err());
    }

    #[test]
    fn program_is_found_by_its_full_path() {
        let folder = env::temp_dir().join(format!("phoenix-sign-in-{}", std::process::id()));
        fs::create_dir_all(&folder).unwrap();
        let program = folder.join(format!("codex{}", EXECUTABLE_SUFFIXES.last().unwrap()));
        fs::write(&program, "").unwrap();
        let search_path = env::join_paths([folder.join("missing"), folder]).unwrap();

        assert_eq!(locate("codex", &search_path), Some(program));
        assert_eq!(locate("claude", &search_path), None);
    }

    #[cfg(windows)]
    #[test]
    fn sign_in_runs_in_its_own_window_and_is_waited_for() {
        let folder = env::temp_dir().join(format!("phoenix-sign-in-run-{}", std::process::id()));
        fs::create_dir_all(&folder).unwrap();
        fs::write(
            folder.join("claude.cmd"),
            "@echo %* > \"%~dp0arguments.txt\"\r\n",
        )
        .unwrap();

        open_from(Agent::Claude, folder.as_os_str()).unwrap();

        let arguments = fs::read_to_string(folder.join("arguments.txt")).unwrap();
        assert_eq!(arguments.trim(), "auth login");
    }

    #[test]
    fn gemini_is_also_looked_for_where_its_installer_puts_it() {
        let home = || Some(PathBuf::from("ev"));

        let own = own_folder(Agent::Gemini, home()).unwrap();
        assert_eq!(own, Path::new("ev").join(".gemini/bin"));
        assert_eq!(own_folder(Agent::Claude, home()), None);
        assert_eq!(own_folder(Agent::Gemini, None), None);
    }

    #[test]
    fn container_is_one_that_the_core_named_for_this_agent() {
        let opened = arguments_in(Agent::Claude, "phoenix-agent-claude-12-1798-0").unwrap();
        assert_eq!(
            opened,
            [
                "exec",
                "--interactive",
                "--tty",
                "phoenix-agent-claude-12-1798-0",
                "claude",
                "auth",
                "login"
            ]
        );
        assert!(arguments_in(Agent::Codex, "phoenix-agent-codex-1-2-3").is_some());
        for (agent, container) in [
            (Agent::Claude, "phoenix-agent-codex-1-2-3"),
            (Agent::Claude, "phoenix-agent-claude-"),
            (Agent::Claude, "phoenix-agent-claude-1 --privileged"),
            (Agent::Claude, "phoenix-agent-claude-1;calc"),
            (Agent::Claude, "dvwa"),
            (Agent::Gemini, "phoenix-agent-gemini-1-2-3"),
        ] {
            assert_eq!(arguments_in(agent, container), None, "{container}");
        }
    }

    #[test]
    fn missing_cli_is_an_error() {
        let error = open_from(Agent::Codex, OsStr::new("")).unwrap_err();
        assert!(error.contains("codex"), "{error}");
    }

    #[test]
    fn windows_starts_the_cli_itself() {
        let program = Path::new("C:/bin/claude.exe");

        assert_eq!(
            launches("windows", program, Agent::Claude.sign_in_arguments()),
            [(program.into(), vec!["auth".into(), "login".into()])]
        );
    }

    #[test]
    fn macos_passes_the_path_as_a_value_and_never_inside_the_script() {
        let program = Path::new("/Users/a b/\"; rm x/codex");
        let opened = launches("macos", program, Agent::Codex.sign_in_arguments());

        let (terminal, arguments) = &opened[0];
        assert_eq!(terminal, "osascript");
        assert_eq!(
            arguments[arguments.len() - 2..],
            [OsString::from(program), "login".into()]
        );
        let (script, _) = arguments.split_at(arguments.len() - 2);
        assert!(
            script
                .iter()
                .all(|line| !line.to_string_lossy().contains("rm x"))
        );
    }

    #[test]
    fn linux_tries_the_terminals_in_order() {
        let opened = launches("linux", Path::new("/usr/bin/codex"), &["login"]);

        assert_eq!(opened.len(), LINUX_TERMINALS.len());
        assert_eq!(
            opened[0],
            (
                "x-terminal-emulator".into(),
                vec!["-e".into(), "/usr/bin/codex".into(), "login".into()]
            )
        );
    }
}
