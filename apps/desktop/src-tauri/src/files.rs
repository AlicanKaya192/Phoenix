//! Opens a file an agent names, without ever running one.

use std::path::Path;
use std::process::Command;

use crate::folders;

/// How a file is opened when the user presses it.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Way {
    /// In the program the user has for it.
    Program,
    /// As text: what the system keeps for a script would run it.
    Text,
    /// Only shown in its folder. Whatever is not known to be harmless is.
    Folder,
}

const DOCUMENTS: &[&str] = &[
    "pdf", "docx", "xlsx", "pptx", "odt", "ods", "odp", "rtf", "csv", "epub", "html", "htm", "png",
    "jpg", "jpeg", "gif", "webp", "bmp", "tif", "tiff", "svg", "ico", "avif", "mp3", "wav", "ogg",
    "flac", "m4a", "mp4", "webm", "mov", "mkv", "avi",
];

const TEXTS: &[&str] = &[
    "txt", "md", "markdown", "log", "json", "jsonl", "yaml", "yml", "toml", "ini", "cfg", "conf",
    "xml", "tsv", "tex", "bib", "rst", "ipynb", "py", "js", "mjs", "cjs", "ts", "tsx", "jsx",
    "css", "scss", "vue", "svelte", "rs", "go", "java", "kt", "swift", "c", "h", "cpp", "hpp",
    "cs", "rb", "php", "lua", "r", "jl", "dart", "sql", "sh", "ps1", "bat", "cmd", "diff", "patch",
];

pub fn way(file: &Path) -> Way {
    if file.is_dir() {
        return Way::Program;
    }
    let ending = file
        .extension()
        .map(|ending| ending.to_string_lossy().to_lowercase())
        .unwrap_or_default();
    if DOCUMENTS.contains(&ending.as_str()) {
        Way::Program
    } else if TEXTS.contains(&ending.as_str()) {
        Way::Text
    } else {
        Way::Folder
    }
}

/// `path` if there is a file or a folder there on this computer.
pub fn local_file(path: &str) -> Result<&Path, String> {
    if folders::is_named_here(path) && Path::new(path).exists() {
        Ok(Path::new(path))
    } else {
        Err(format!("Dosya bulunamadı: {path}"))
    }
}

/// Opens it in an editor; `false` where this computer has none that is known.
pub fn edit(file: &Path) -> Result<bool, String> {
    let Some(editor) = folders::vs_code().or_else(notepad) else {
        return Ok(false);
    };
    Command::new(editor)
        .arg(file)
        .spawn()
        .map(|_| true)
        .map_err(|error| format!("Dosya açılamadı: {error}"))
}

/// Every Windows has it.
fn notepad() -> Option<std::path::PathBuf> {
    let program = Path::new(&std::env::var_os("SystemRoot")?).join("System32/notepad.exe");
    program.is_file().then_some(program)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{env, fs};

    #[test]
    fn what_could_run_is_never_opened_in_its_own_program() {
        for (name, expected) in [
            ("odev.pdf", Way::Program),
            ("ODEV.PDF", Way::Program),
            ("not.md", Way::Text),
            ("betik.py", Way::Text),
            ("kur.ps1", Way::Text),
            ("kur.bat", Way::Text),
            ("kur.exe", Way::Folder),
            ("kur.msi", Way::Folder),
            ("odev.pdf.lnk", Way::Folder),
            ("sayfa.url", Way::Folder),
            ("makro.docm", Way::Folder),
            ("ekran.scr", Way::Folder),
            ("kur.exe.", Way::Folder),
            ("kur.exe ", Way::Folder),
            ("LICENSE", Way::Folder),
        ] {
            assert_eq!(way(Path::new(name)), expected, "{name}");
        }
    }

    #[test]
    fn only_a_file_that_is_on_this_computer_is_opened() {
        let folder = env::temp_dir().join(format!("phoenix-files-{}", std::process::id()));
        fs::create_dir_all(&folder).unwrap();
        let file = folder.join("ödev son.pdf");
        fs::write(&file, "").unwrap();
        let text = |path: &Path| path.to_str().unwrap().to_owned();

        assert_eq!(local_file(&text(&file)), Ok(file.as_path()));
        assert_eq!(local_file(&text(&folder)), Ok(folder.as_path()));
        for refused in [
            text(&folder.join("yok.pdf")),
            "odev.pdf".to_owned(),
            String::new(),
            r"\\baska-bilgisayar\paylasim\odev.pdf".to_owned(),
            "//baska-bilgisayar/paylasim/odev.pdf".to_owned(),
            r"\\?\C:\Windows\win.ini".to_owned(),
        ] {
            assert!(local_file(&refused).is_err(), "{refused}");
        }
    }
}
