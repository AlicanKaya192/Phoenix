//! The language that was picked in the installer. It leaves its number in a file
//! beside the program, and the windows begin in it until another one is picked
//! in the settings; without that file they begin in the computer's own.

use std::path::Path;
use tauri::{Runtime, plugin::TauriPlugin};

/// `installer.nsh` writes it.
const FILE: &str = "language";

/// The numbers Windows has for the languages the installer offers.
const LANGUAGES: &[(&str, &str)] = &[
    ("1033", "en"),
    ("1055", "tr"),
    ("1031", "de"),
    ("1036", "fr"),
    ("1057", "id"),
    ("1041", "ja"),
    ("1042", "ko"),
    ("1046", "pt-BR"),
    ("1049", "ru"),
    ("2052", "zh"),
];

/// Tells it every window before its page runs.
pub fn tell_windows<R: Runtime>() -> TauriPlugin<R> {
    let picked = std::env::current_exe()
        .ok()
        .and_then(|program| picked_in(program.parent()?));
    let script = picked.map_or_else(String::new, |language| {
        format!("window.__PHOENIX_DIL__ = \"{language}\";")
    });
    tauri::plugin::Builder::new("language")
        .js_init_script(script)
        .build()
}

fn picked_in(folder: &Path) -> Option<&'static str> {
    let number = std::fs::read_to_string(folder.join(FILE)).ok()?;
    LANGUAGES
        .iter()
        .find(|(it, _)| *it == number.trim())
        .map(|(_, language)| *language)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn what_was_picked_in_the_installer_is_known_and_nothing_else() {
        let folder = std::env::temp_dir().join(format!("phoenix-language-{}", std::process::id()));
        std::fs::create_dir_all(&folder).expect("a folder");
        assert_eq!(picked_in(&folder), None);
        for (number, language) in [
            ("1055", Some("tr")),
            ("2052\r\n", Some("zh")),
            ("1046", Some("pt-BR")),
            ("1032", None),
            ("\"; alert(1); \"", None),
        ] {
            std::fs::write(folder.join(FILE), number).expect("written");
            assert_eq!(picked_in(&folder), language, "{number}");
        }
        std::fs::remove_dir_all(&folder).expect("taken away");
    }

    #[test]
    fn the_installer_offers_a_language_for_each_number() {
        let bundle: serde_json::Value =
            serde_json::from_str(include_str!("../tauri.bundle.conf.json")).expect("json");
        let nsis = &bundle["bundle"]["windows"]["nsis"];
        assert_eq!(nsis["displayLanguageSelector"], true);
        assert_eq!(
            nsis["languages"].as_array().map(Vec::len),
            Some(LANGUAGES.len())
        );
        assert!(include_str!("../installer.nsh").contains("\"$INSTDIR\\language\""));
    }
}
