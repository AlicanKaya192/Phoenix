//! The folders programs are looked for in, as they are now.
//!
//! A program keeps the `PATH` it was started with. An agent's CLI installed
//! while Phoenix runs would stay unseen until the user signs in again, and
//! the installer of Claude Code does not enter its folder at all: it only
//! says that the user should.

use std::collections::HashSet;
use std::env;
use std::ffi::{OsStr, OsString};
use std::path::PathBuf;

/// `PATH` as Phoenix was started with, then what was added to it since, then
/// the folders the agents' installers use. A program found in an earlier one
/// wins, so nothing that was found before is found elsewhere now.
pub fn search_path() -> OsString {
    let inherited = env::var_os("PATH").unwrap_or_default();
    joined(
        &inherited,
        &saved(),
        installers_folders(|name| env::var_os(name).map(PathBuf::from)),
    )
}

fn joined(inherited: &OsStr, saved: &[OsString], known: Vec<PathBuf>) -> OsString {
    let mut seen = HashSet::new();
    let folders = env::split_paths(inherited)
        .chain(
            saved
                .iter()
                .flat_map(|path| env::split_paths(path).collect::<Vec<_>>()),
        )
        .chain(known)
        // An entry such as `.` would mean the folder a session works in.
        .filter(|folder| folder.is_absolute() && seen.insert(folder.clone()));
    env::join_paths(folders).unwrap_or_else(|_| inherited.to_owned())
}

/// Where the installers of the agents put them, whether or not they say so
/// to the system.
fn installers_folders(variable: impl Fn(&str) -> Option<PathBuf>) -> Vec<PathBuf> {
    let home = variable(if cfg!(windows) { "USERPROFILE" } else { "HOME" });
    let mut folders = Vec::from_iter(home.map(|home| home.join(".local").join("bin")));
    if cfg!(windows) {
        folders.extend(variable("APPDATA").map(|data| data.join("npm")));
        folders.extend(variable("LOCALAPPDATA").map(|data| data.join(r"Microsoft\WinGet\Links")));
    } else {
        // An app opened from the desktop of macOS is not told of these.
        folders.extend(["/opt/homebrew/bin", "/usr/local/bin"].map(PathBuf::from));
    }
    folders
}

/// What the system would give a program that starts now: the part of
/// everybody and the part of this user.
#[cfg(windows)]
fn saved() -> Vec<OsString> {
    use windows_sys::Win32::System::Registry::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE};
    const OF_EVERYBODY: &str = r"SYSTEM\CurrentControlSet\Control\Session Manager\Environment";
    [
        (HKEY_LOCAL_MACHINE, OF_EVERYBODY),
        (HKEY_CURRENT_USER, "Environment"),
    ]
    .into_iter()
    .filter_map(|(root, key)| text_in_registry(root, key, "Path"))
    .collect()
}

#[cfg(not(windows))]
fn saved() -> Vec<OsString> {
    Vec::new()
}

/// Reads one text; names of variables in it are replaced by what they hold.
#[cfg(windows)]
fn text_in_registry(
    root: windows_sys::Win32::System::Registry::HKEY,
    key: &str,
    name: &str,
) -> Option<OsString> {
    use std::os::windows::ffi::OsStringExt;
    use std::ptr::null_mut;
    use windows_sys::Win32::Foundation::ERROR_SUCCESS;
    use windows_sys::Win32::System::Registry::{RRF_RT_REG_SZ, RegGetValueW};
    /// More than a variable can hold.
    const LONGEST: usize = 32_768;
    let wide = |text: &str| text.encode_utf16().chain([0]).collect::<Vec<u16>>();
    let (key, name) = (wide(key), wide(name));
    let mut text = vec![0_u16; LONGEST];
    let mut size = u32::try_from(LONGEST * size_of::<u16>()).ok()?;
    // SAFETY: both names end with a zero, and `size` is that of `text` in
    // bytes, which the function does not write beyond.
    #[allow(unsafe_code)]
    let answer = unsafe {
        RegGetValueW(
            root,
            key.as_ptr(),
            name.as_ptr(),
            RRF_RT_REG_SZ,
            null_mut(),
            text.as_mut_ptr().cast(),
            &raw mut size,
        )
    };
    let end = text.iter().position(|&unit| unit == 0)?;
    (answer == ERROR_SUCCESS && end > 0).then(|| OsString::from_wide(&text[..end]))
}

#[cfg(test)]
mod tests {
    use super::*;

    const ROOT: &str = if cfg!(windows) { r"C:\" } else { "/" };

    fn path(folders: &[&str]) -> OsString {
        env::join_paths(folders.iter().map(|name| format!("{ROOT}{name}"))).expect("a path")
    }

    #[test]
    fn folder_added_after_the_start_comes_after_the_ones_that_were_there() {
        let found = joined(
            &path(&["a", "b"]),
            &[path(&["b", "yeni"])],
            vec![format!("{ROOT}kurulum").into(), format!("{ROOT}a").into()],
        );

        assert_eq!(found, path(&["a", "b", "yeni", "kurulum"]));
    }

    #[test]
    fn folder_that_is_not_whole_is_left_out() {
        let inherited = env::join_paths([".", "", "alt"]).expect("a path");

        assert_eq!(joined(&inherited, &[], Vec::new()), OsString::new());
    }

    #[test]
    fn claude_is_looked_for_where_its_installer_puts_it() {
        let folders = installers_folders(|name| Some(PathBuf::from(format!("{ROOT}{name}"))));

        let home = if cfg!(windows) { "USERPROFILE" } else { "HOME" };
        let own = PathBuf::from(format!("{ROOT}{home}"))
            .join(".local")
            .join("bin");
        assert_eq!(folders.first(), Some(&own));
        assert!(
            installers_folders(|_| None)
                .iter()
                .all(|folder| folder.is_absolute())
        );
    }

    #[cfg(windows)]
    #[test]
    fn what_the_system_keeps_is_read_with_its_variables_replaced() {
        let kept = saved();

        let folders: Vec<_> = kept.iter().flat_map(env::split_paths).collect();
        let system =
            PathBuf::from(env::var_os("SystemRoot").expect("Windows says")).join("System32");
        let same = |folder: &PathBuf| folder.as_os_str().eq_ignore_ascii_case(&system);
        assert!(folders.iter().any(same), "{folders:?}");
    }
}
