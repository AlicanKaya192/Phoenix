//! Where the policy file of this computer belongs, and whether the account
//! Phoenix runs as could change it.

use std::path::{Path, PathBuf};

const FILE_NAME: &str = "policy.json";

/// The place of the policy file: one whoever looks after the computer
/// writes to, the same for every user. No environment variable is asked, as
/// a program could set one for the user. `None` when the system does not
/// say.
pub fn policy_file() -> Option<PathBuf> {
    Some(platform::folder()?.join(FILE_NAME))
}

/// Whether this account may change the file at `path`, take it away or put
/// another in its place. Only the right to do so is asked for; nothing is
/// done with it. `None` when the system did not say.
pub fn may_be_changed(path: &Path) -> Option<bool> {
    let answers = [
        platform::may_change_file(path),
        path.parent().map_or(Some(false), platform::may_move_folder),
    ];
    if answers.contains(&Some(true)) {
        return Some(true);
    }
    answers.iter().all(Option::is_some).then_some(false)
}

#[cfg(windows)]
mod platform {
    use std::ffi::OsString;
    use std::fs::OpenOptions;
    use std::io::ErrorKind;
    use std::os::windows::ffi::OsStringExt;
    use std::os::windows::fs::OpenOptionsExt;
    use std::path::{Path, PathBuf};
    use std::ptr;
    use windows_sys::Win32::Foundation::S_OK;
    use windows_sys::Win32::System::Com::CoTaskMemFree;
    use windows_sys::Win32::UI::Shell::{FOLDERID_ProgramData, SHGetKnownFolderPath};
    use windows_sys::core::PWSTR;

    const FOLDER: &str = "Phoenix";
    /// The rights as Windows numbers them.
    const WRITE_DATA: u32 = 0x0000_0002;
    const DELETE: u32 = 0x0001_0000;
    const CHANGE_RIGHTS: u32 = 0x0004_0000;
    const TAKE_OWNERSHIP: u32 = 0x0008_0000;
    /// Without this flag a folder cannot be opened.
    const OPENS_FOLDERS: u32 = 0x0200_0000;

    pub fn folder() -> Option<PathBuf> {
        Some(program_data()?.join(FOLDER))
    }

    fn program_data() -> Option<PathBuf> {
        let mut text: PWSTR = ptr::null_mut();
        // SAFETY: the call reads the id and writes one pointer to `text`.
        #[allow(unsafe_code)]
        let result = unsafe {
            SHGetKnownFolderPath(&FOLDERID_ProgramData, 0, ptr::null_mut(), &raw mut text)
        };
        let found = (result == S_OK && !text.is_null()).then(|| {
            let mut letters = Vec::new();
            let mut next = text.cast_const();
            // SAFETY: the system gave a text that ends with a zero, and no
            // letter past that zero is read.
            #[allow(unsafe_code)]
            unsafe {
                while *next != 0 {
                    letters.push(*next);
                    next = next.add(1);
                }
            }
            PathBuf::from(OsString::from_wide(&letters))
        });
        // SAFETY: the text is the system's, is not used any more, and may be
        // null.
        #[allow(unsafe_code)]
        unsafe {
            CoTaskMemFree(text.cast_const().cast());
        }
        found.filter(|folder| folder.is_absolute())
    }

    pub fn may_change_file(path: &Path) -> Option<bool> {
        has_one_of(path, &[WRITE_DATA, DELETE, CHANGE_RIGHTS, TAKE_OWNERSHIP])
    }

    /// A file can be deleted with a right to its folder too; Windows then
    /// gives the right to the file itself.
    pub fn may_move_folder(path: &Path) -> Option<bool> {
        has_one_of(path, &[DELETE, CHANGE_RIGHTS, TAKE_OWNERSHIP])
    }

    fn has_one_of(path: &Path, rights: &[u32]) -> Option<bool> {
        let mut all_known = true;
        for right in rights {
            let opened = OpenOptions::new()
                .access_mode(*right)
                .custom_flags(OPENS_FOLDERS)
                .open(path);
            match opened {
                Ok(_) => return Some(true),
                Err(error) if error.kind() == ErrorKind::PermissionDenied => {}
                Err(_) => all_known = false,
            }
        }
        all_known.then_some(false)
    }

    #[cfg(test)]
    mod tests {
        use super::*;
        use std::env;
        use std::process::Command;

        /// Set for the copy of this test that prints what it finds.
        const PRINT: &str = "POLICY_PLACE_PRINT";
        const MARK: &str = "found=";

        #[test]
        fn variable_a_program_sets_does_not_move_the_place() {
            let found = folder().expect("Windows has the folder");
            if env::var_os(PRINT).is_some() {
                println!("{MARK}{}", found.display());
                return;
            }
            let name = "policy_place::platform::tests::\
                        variable_a_program_sets_does_not_move_the_place";
            let output = Command::new(env::current_exe().expect("the test has a path"))
                .args(["--exact", name, "--nocapture"])
                .env(PRINT, "1")
                .env("ProgramData", "C:\\baska")
                .env("ALLUSERSPROFILE", "C:\\baska")
                .output()
                .expect("the test runs again");

            let text = String::from_utf8_lossy(&output.stdout).into_owned();
            let printed = text
                .lines()
                .find_map(|line| line.split_once(MARK))
                .map(|(_, path)| path.to_owned());
            assert_eq!(printed, Some(found.display().to_string()), "{text}");
        }

        #[test]
        fn file_of_windows_itself_is_not_this_accounts_to_change() {
            let windows = env::var_os("SystemRoot").expect("Windows has a folder");
            let file = PathBuf::from(windows).join("System32").join("ntdll.dll");

            assert_eq!(may_change_file(&file), Some(false));
        }
    }
}

#[cfg(unix)]
mod platform {
    use std::ffi::CString;
    use std::io::{Error, ErrorKind};
    use std::os::unix::ffi::OsStrExt;
    use std::path::{Path, PathBuf};

    #[cfg(target_os = "macos")]
    const FOLDER: &str = "/Library/Application Support/Phoenix";
    #[cfg(not(target_os = "macos"))]
    const FOLDER: &str = "/etc/phoenix";

    // The other systems give the same answer as an option.
    #[allow(clippy::unnecessary_wraps)]
    pub fn folder() -> Option<PathBuf> {
        Some(PathBuf::from(FOLDER))
    }

    pub fn may_change_file(path: &Path) -> Option<bool> {
        may_write(path)
    }

    /// Whoever may write to the folder can put another file in place of one
    /// of its own.
    pub fn may_move_folder(path: &Path) -> Option<bool> {
        may_write(path)
    }

    fn may_write(path: &Path) -> Option<bool> {
        let path = CString::new(path.as_os_str().as_bytes()).ok()?;
        #[allow(unsafe_code)]
        // SAFETY: the path ends with a zero and lives through the call.
        let answer = unsafe { libc::access(path.as_ptr(), libc::W_OK) };
        if answer == 0 {
            return Some(true);
        }
        let error = Error::last_os_error();
        let is_refused = matches!(
            error.kind(),
            ErrorKind::PermissionDenied | ErrorKind::ReadOnlyFilesystem
        );
        is_refused.then_some(false)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::env;
    use std::fs;

    #[test]
    fn place_is_the_same_whole_path_each_time() {
        let place = policy_file().expect("the system says");

        assert!(place.is_absolute(), "{}", place.display());
        assert!(place.ends_with("policy.json"));
        assert_eq!(policy_file(), Some(place));
    }

    #[test]
    fn users_own_file_may_be_changed_and_asking_changes_nothing() {
        let folder = phoenix_testkit::fresh_dir(&env::temp_dir().to_string_lossy(), "politika");
        let file = folder.join("policy.json");
        fs::write(&file, "{}").expect("the file is written");
        let written = fs::metadata(&file).and_then(|file| file.modified());

        assert_eq!(may_be_changed(&file), Some(true));

        assert_eq!(fs::read_to_string(&file).ok().as_deref(), Some("{}"));
        let now = fs::metadata(&file).and_then(|file| file.modified());
        assert_eq!(now.ok(), written.ok());
    }

    #[test]
    fn file_that_is_not_there_is_not_judged() {
        let folder = env::temp_dir().join("phoenix-boyle-bir-klasor-yok");

        assert_eq!(may_be_changed(&folder.join("policy.json")), None);
    }
}
