//! Opens the folder of a chat in a program the user has for it.

use serde::{Deserialize, Serialize};
use std::env;
use std::path::{Path, PathBuf};
use std::process::Command;

/// Where a folder can be opened. The window names one of these and nothing
/// else, so it cannot make the shell start another program.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Place {
    /// The system's own window for files.
    Files,
    Terminal,
    VsCode,
}

/// Where the installer of VS Code puts it: for one user, or for all.
const VS_CODE: &[(&str, &str)] = &[
    ("LOCALAPPDATA", "Programs/Microsoft VS Code/Code.exe"),
    ("ProgramFiles", "Microsoft VS Code/Code.exe"),
];

/// The places this computer has.
pub fn places() -> Vec<Place> {
    let mut places = vec![Place::Files];
    if cfg!(windows) {
        places.push(Place::Terminal);
    }
    if vs_code().is_some() {
        places.push(Place::VsCode);
    }
    places
}

pub(crate) fn vs_code() -> Option<PathBuf> {
    VS_CODE
        .iter()
        .filter_map(|(root, program)| Some(Path::new(&env::var_os(root)?).join(program)))
        .find(|program| program.is_file())
}

/// Whether it is the full name of a place on this computer: another one would
/// be told who the user is.
pub(crate) fn is_named_here(path: &str) -> bool {
    let is_elsewhere = path.starts_with(r"\\") || path.starts_with("//");
    Path::new(path).is_absolute() && !is_elsewhere
}

/// `folder` if it is one of this computer. A file would be run by what opens
/// it.
pub fn local_folder(folder: &str) -> Result<&Path, String> {
    let path = Path::new(folder);
    if is_named_here(folder) && path.is_dir() {
        Ok(path)
    } else {
        Err(format!("Klasör bulunamadı: {folder}"))
    }
}

/// Opens it in a program of its own; the files' window is the system's to
/// open.
pub fn open_in_program(folder: &Path, place: Place) -> Result<(), String> {
    let mut command = match place {
        Place::Files => return Err("Dosya penceresini sistem açar.".to_owned()),
        Place::Terminal => {
            let mut terminal = Command::new("powershell.exe");
            terminal.arg("-NoLogo").current_dir(folder);
            own_console(&mut terminal);
            terminal
        }
        Place::VsCode => {
            let mut editor = Command::new(vs_code().ok_or("VS Code bulunamadı.")?);
            editor.arg(folder);
            editor
        }
    };
    command
        .spawn()
        .map(drop)
        .map_err(|error| format!("Klasör açılamadı: {error}"))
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
    fn only_a_folder_of_this_computer_is_opened() {
        let folder = env::temp_dir().join(format!("phoenix-folders-{}", std::process::id()));
        fs::create_dir_all(&folder).unwrap();
        let file = folder.join("calistir.cmd");
        fs::write(&file, "").unwrap();
        let text = |path: &Path| path.to_str().unwrap().to_owned();

        assert_eq!(local_folder(&text(&folder)), Ok(folder.as_path()));
        for refused in [
            text(&file),
            text(&folder.join("yok")),
            ".".to_owned(),
            String::new(),
            r"\\baska-bilgisayar\paylasim".to_owned(),
            "//baska-bilgisayar/paylasim".to_owned(),
        ] {
            assert!(local_folder(&refused).is_err(), "{refused}");
        }
    }

    #[test]
    fn window_names_a_known_place_and_nothing_else() {
        let place = |name: &str| serde_json::from_str::<Place>(&format!("\"{name}\""));
        assert_eq!(place("terminal").unwrap(), Place::Terminal);
        assert!(place("cmd /c calc").is_err());
        assert_eq!(places()[0], Place::Files);
    }
}
