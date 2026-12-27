//! The screen Phoenix's own small windows stand on.

use std::env;
use tauri::{AppHandle, Monitor};

/// The main screen. While Phoenix is being tried it can be another one, so
/// that whoever works at the main one is left alone.
pub fn usual(app: &AppHandle) -> tauri::Result<Option<Monitor>> {
    let main = app.primary_monitor()?;
    if !cfg!(debug_assertions) || env::var_os("PHOENIX_TRIED_ON_ANOTHER_SCREEN").is_none() {
        return Ok(main);
    }
    let is_another = |it: &Monitor| {
        main.as_ref()
            .is_none_or(|main| main.position() != it.position())
    };
    let other = app.available_monitors()?.into_iter().find(is_another);
    Ok(other.or(main))
}
