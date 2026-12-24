//! Where the CLI looks for skills, asked of `agy` 1.6.3 by opening sessions
//! beside made-up ones and reading the commands it offered.
//!
//! A session of Phoenix finds none of them by itself: it has settings of its
//! own and opens in an empty folder, see [`crate::gate`]. The user's are named
//! in those settings. A project's cannot be, for the settings are the same for
//! every session; the model is told where they are instead.

use serde_json::{Value, json};
use std::path::{Path, PathBuf};

/// Below the home folder.
pub const SKILLS_IN_HOME: &[&[&str]] = &[
    &[".gemini", "config", "skills"],
    &[".gemini", "skills"],
    &[".gemini", "antigravity-cli", "skills"],
];
/// Below a project. Codex reads the first one too.
pub const SKILLS_IN_PROJECT: &[&[&str]] = &[
    &[".agents", "skills"],
    &[".agent", "skills"],
    &["_agents", "skills"],
    &["_agent", "skills"],
];

/// The settings that name the user's own folders of skills.
pub(crate) fn settings(user_home: Option<&Path>) -> Value {
    let entries: Vec<Value> = user_home
        .map(|home| there(home, SKILLS_IN_HOME))
        .unwrap_or_default()
        .iter()
        .map(|folder| json!({ "path": folder }))
        .collect();
    json!({ "entries": entries })
}

/// The folders of skills `project` brings.
pub(crate) fn of_project(project: &Path) -> Vec<PathBuf> {
    there(project, SKILLS_IN_PROJECT)
}

fn there(root: &Path, folders: &[&[&str]]) -> Vec<PathBuf> {
    folders
        .iter()
        .map(|names| root.join(names.iter().collect::<PathBuf>()))
        .filter(|folder| folder.is_dir())
        .collect()
}
