//! A program the user named, ready to be started without a shell.
//!
//! It is looked up here rather than by the system, for two reasons: the
//! folder a session works in must never decide which program runs, and on
//! Windows a script behind a bare name (`npx`) has to be found first to know
//! that it is one.

use std::env;
use std::ffi::{OsStr, OsString};
use std::path::{Path, PathBuf};
use std::process::Command;

/// What Windows can start, in the order a name is tried. Empty elsewhere.
#[cfg(windows)]
const SUFFIXES: &[&str] = &["exe", "com", "cmd", "bat"];
#[cfg(not(windows))]
const SUFFIXES: &[&str] = &[];
/// Files Windows hands to its shell, `cmd`.
const SHELL_SCRIPTS: &[&str] = &["cmd", "bat"];
/// What may mean something else to `cmd`, or to a script that passes its
/// arguments on, however it is quoted.
const NOT_SAFE_IN_A_SCRIPT: &[char] = &['"', '%', '&', '|', '<', '>', '^', '!', '\r', '\n'];

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ProgramError {
    /// A path that is neither whole nor a bare name.
    NotAbsolute,
    NotFound,
    /// The program is a script Windows runs through its shell, and this
    /// argument cannot be passed to it safely.
    ArgumentNotSafe(String),
}

/// Whether `command` is a bare name or a whole path, and nothing between.
pub fn names_a_program(command: &str) -> bool {
    is_bare_name(command) || Path::new(command).is_absolute()
}

/// How the variables begin with which Phoenix's helper reaches the core and
/// the user's vault. A program of somebody else's has nothing to ask there.
pub const OWN_VARIABLES: &str = "PHOENIX_";

/// A command that starts `command`, found in `PATH` unless it is a whole
/// path, with every argument passed on as it is and none of Phoenix's own
/// variables.
pub fn program(command: &str, args: &[String]) -> Result<Command, ProgramError> {
    let search_path = env::var_os("PATH").unwrap_or_default();
    let found = find(command, &search_path)?;
    if is_shell_script(&found)
        && let Some(unsafe_argument) = args
            .iter()
            .find(|argument| argument.contains(NOT_SAFE_IN_A_SCRIPT))
    {
        return Err(ProgramError::ArgumentNotSafe(unsafe_argument.clone()));
    }
    let mut ready = Command::new(found);
    ready.args(args);
    without_own_variables(&mut ready);
    Ok(ready)
}

/// Keeps every variable of Phoenix's own, keys among them, from what
/// `command` starts.
pub fn without_own_variables(command: &mut Command) {
    keep_own_variables_from(command, env::vars_os().map(|(name, _)| name));
}

fn keep_own_variables_from(command: &mut Command, inherited: impl Iterator<Item = OsString>) {
    for name in inherited {
        if name.to_string_lossy().starts_with(OWN_VARIABLES) {
            command.env_remove(name);
        }
    }
}

pub(crate) fn find(command: &str, search_path: &OsStr) -> Result<PathBuf, ProgramError> {
    if !names_a_program(command) {
        return Err(ProgramError::NotAbsolute);
    }
    if !is_bare_name(command) {
        return runnable(Path::new(command)).ok_or(ProgramError::NotFound);
    }
    env::split_paths(search_path)
        // An entry such as `.` would mean the folder the session works in.
        .filter(|folder| folder.is_absolute())
        .find_map(|folder| runnable(&folder.join(command)))
        .ok_or(ProgramError::NotFound)
}

fn is_bare_name(command: &str) -> bool {
    !command.is_empty()
        && !matches!(command, "." | "..")
        && !command.contains(['/', '\\'])
        // `C:name` is a path below the drive's current folder.
        && !(cfg!(windows) && command.contains(':'))
}

/// The file at `path` that can be started, with a suffix added where the
/// system needs one.
fn runnable(path: &Path) -> Option<PathBuf> {
    if SUFFIXES.is_empty() {
        return is_executable(path).then(|| path.to_owned());
    }
    if has_suffix(path, SUFFIXES) && path.is_file() {
        return Some(path.to_owned());
    }
    let name = path.file_name()?;
    SUFFIXES.iter().find_map(|suffix| {
        let mut with_suffix = name.to_owned();
        with_suffix.push(".");
        with_suffix.push(suffix);
        let candidate = path.with_file_name(with_suffix);
        candidate.is_file().then_some(candidate)
    })
}

#[cfg(unix)]
fn is_executable(path: &Path) -> bool {
    use std::os::unix::fs::PermissionsExt;
    const ANY_EXECUTE: u32 = 0o111;
    path.metadata()
        .is_ok_and(|file| file.is_file() && file.permissions().mode() & ANY_EXECUTE != 0)
}

#[cfg(not(unix))]
fn is_executable(path: &Path) -> bool {
    path.is_file()
}

fn is_shell_script(path: &Path) -> bool {
    cfg!(windows) && has_suffix(path, SHELL_SCRIPTS)
}

fn has_suffix(path: &Path, suffixes: &[&str]) -> bool {
    path.extension()
        .and_then(OsStr::to_str)
        .is_some_and(|found| {
            suffixes
                .iter()
                .any(|suffix| found.eq_ignore_ascii_case(suffix))
        })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn folder(name: &str) -> PathBuf {
        phoenix_testkit::fresh_dir(&env::temp_dir().to_string_lossy(), name)
    }

    #[test]
    fn path_below_the_working_folder_is_not_a_program() {
        for command in ["./server", "tools/server", "..", "", "."] {
            assert!(!names_a_program(command), "{command}");
            assert_eq!(
                find(command, OsStr::new("")),
                Err(ProgramError::NotAbsolute),
                "{command}"
            );
        }
        assert!(names_a_program("npx"));
    }

    #[test]
    fn folder_of_the_search_path_that_is_not_whole_is_passed_over() {
        use std::path::Component;
        // The test itself is the program, reached from the working folder.
        let this = env::current_exe().expect("the test has a path");
        let name = this.file_name().and_then(OsStr::to_str).expect("a name");
        let folder = this.parent().expect("it is in a folder");
        let working = env::current_dir().expect("there is a working folder");
        let is_normal = |part: &Component| matches!(part, Component::Normal(_));
        let relative: PathBuf = working
            .components()
            .filter(is_normal)
            .map(|_| Component::ParentDir)
            .chain(folder.components().filter(is_normal))
            .collect();
        assert!(relative.join(name).is_file(), "{}", relative.display());

        assert_eq!(
            find(name, relative.as_os_str()),
            Err(ProgramError::NotFound)
        );
        assert_eq!(find(name, folder.as_os_str()), Ok(this.clone()));
    }

    #[test]
    fn program_does_not_inherit_phoenixs_own_variables() {
        let mut command = Command::new("kullanilmaz");
        let inherited = ["PATH", "PHOENIX_BROKER_TOKEN", "PHOENIX_VAULT_KEY", "HOME"];

        keep_own_variables_from(&mut command, inherited.into_iter().map(OsString::from));

        let changed: Vec<_> = command.get_envs().collect();
        assert_eq!(
            changed,
            [
                (OsStr::new("PHOENIX_BROKER_TOKEN"), None),
                (OsStr::new("PHOENIX_VAULT_KEY"), None),
            ]
        );
    }

    #[cfg(windows)]
    #[test]
    fn drive_relative_path_is_not_a_program() {
        assert!(!names_a_program("C:server.exe"));
        assert!(names_a_program(r"C:\araclar\server.exe"));
    }

    #[cfg(windows)]
    #[test]
    fn script_is_found_by_its_bare_name_and_a_program_goes_before_it() {
        let folder = folder("program-suffix");
        fs::write(folder.join("arac.cmd"), "").expect("script is written");
        assert_eq!(
            find("arac", folder.as_os_str()),
            Ok(folder.join("arac.cmd"))
        );

        fs::write(folder.join("arac.exe"), "").expect("program is written");
        assert_eq!(
            find("arac", folder.as_os_str()),
            Ok(folder.join("arac.exe"))
        );
    }

    #[cfg(windows)]
    #[test]
    fn script_gets_its_arguments_as_they_are_and_refuses_what_it_could_misread() {
        let folder = folder("program-script");
        let script = folder.join("yankı.cmd");
        fs::write(&script, "@echo off\r\necho [%~1]\r\n").expect("script is written");
        let script = script.to_string_lossy().into_owned();

        let told = program(&script, &["--klasor=C:\\iki kelime (1)".to_owned()])
            .expect("it is safe")
            .output()
            .expect("it runs");
        assert_eq!(
            String::from_utf8_lossy(&told.stdout).trim(),
            "[--klasor=C:\\iki kelime (1)]"
        );

        for argument in ["a & calc", "a|b", "a\" & calc", "%PATH%", "a\nb"] {
            assert_eq!(
                program(&script, &["tamam".to_owned(), argument.to_owned()]).map(|_| ()),
                Err(ProgramError::ArgumentNotSafe(argument.to_owned())),
            );
        }
    }

    #[cfg(unix)]
    #[test]
    fn file_that_may_not_be_executed_is_not_a_program() {
        let folder = folder("program-mode");
        fs::write(folder.join("arac"), "").expect("file is written");

        assert_eq!(
            find("arac", folder.as_os_str()),
            Err(ProgramError::NotFound)
        );
    }
}
