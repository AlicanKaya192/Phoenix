//! The computer's own `curl`, for the few times Phoenix itself speaks to the
//! network.

use std::env;
use std::path::PathBuf;
use std::process::Command;

/// Some servers answer no request without a name.
const CALLED: &str = "Phoenix";

/// `curl` that reads no settings, follows no redirect and speaks HTTPS alone.
pub(crate) fn curl() -> Option<Command> {
    curl_over("=https")
}

pub(crate) fn curl_over(protocols: &str) -> Option<Command> {
    let mut command = Command::new(program()?);
    command.args(["-q", "--silent", "--show-error", "--proto", protocols]);
    command.args(["--user-agent", CALLED]);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }
    Some(command)
}

/// The system's own; on Windows it is not looked for in `PATH`, where another
/// may stand before it.
fn program() -> Option<PathBuf> {
    if cfg!(windows) {
        let system = PathBuf::from(env::var_os("SystemRoot")?);
        return Some(system.join("System32").join("curl.exe")).filter(|file| file.is_file());
    }
    let search_path = env::var_os("PATH")?;
    env::split_paths(&search_path)
        .filter(|folder| folder.is_absolute())
        .map(|folder| folder.join("curl"))
        .find(|file| file.is_file())
}
