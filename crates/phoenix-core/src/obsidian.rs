//! The vaults of Obsidian on this computer, from the file in which it keeps
//! where they are. The file is read when the user asks and never written.

use serde_json::Value;
use std::env;
use std::path::{Path, PathBuf};

const LIST_FILE: &str = "obsidian/obsidian.json";
/// Far longer than a list of folders gets.
const SIZE_LIMIT: u64 = 1024 * 1024;

/// Where Obsidian keeps its list for this user.
pub fn obsidian_list() -> Option<PathBuf> {
    let settings = if cfg!(windows) {
        env::var_os("APPDATA").map(PathBuf::from)
    } else if cfg!(target_os = "macos") {
        env::home_dir().map(|home| home.join("Library/Application Support"))
    } else {
        let named = env::var_os("XDG_CONFIG_HOME").map(PathBuf::from);
        named.or_else(|| env::home_dir().map(|home| home.join(".config")))
    };
    settings.map(|settings| settings.join(LIST_FILE))
}

/// The folders in the list that are there now, by name. A list that is
/// missing or not understood has none: the user can still pick a folder.
pub fn obsidian_vaults(list: &Path) -> Vec<PathBuf> {
    let read = || {
        let bytes = phoenix_vault::read_within(list, SIZE_LIMIT).ok()??;
        let list: Value = serde_json::from_slice(&bytes).ok()?;
        let vaults = list.get("vaults")?.as_object()?;
        Some(
            vaults
                .values()
                .filter_map(|vault| vault.get("path")?.as_str().map(PathBuf::from))
                .filter(|folder| folder.is_absolute() && folder.is_dir())
                .collect::<Vec<_>>(),
        )
    };
    let mut folders = read().unwrap_or_default();
    folders.sort();
    folders.dedup();
    folders
}
