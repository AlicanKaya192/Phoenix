//! Spike S0.6 island: a frameless, transparent, always-on-top window that is
//! shown and hidden on a fixed timeline while an outside script measures focus,
//! hit testing and idle processor use.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde_json::json;
use std::env;
use std::error::Error;
use std::fs;
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Manager, WebviewWindow};

const WINDOW_LABEL: &str = "ada";
const SHOW_AFTER: Duration = Duration::from_secs(3);
const VISIBLE_FOR: Duration = Duration::from_secs(5);
/// Long enough for the script's 60 second idle measurement.
const HIDDEN_FOR: Duration = Duration::from_secs(70);

/// Tells the measuring script where the island is and that it is now visible.
fn record_bounds(window: &WebviewWindow) -> Result<(), Box<dyn Error>> {
    let (position, size) = (window.outer_position()?, window.outer_size()?);
    let record =
        json!({ "x": position.x, "y": position.y, "width": size.width, "height": size.height });
    fs::write(
        env::current_exe()?.with_file_name("ada.json"),
        record.to_string(),
    )?;
    Ok(())
}

fn run_timeline(app: AppHandle, window: WebviewWindow) -> Result<(), Box<dyn Error>> {
    thread::sleep(SHOW_AFTER);
    window.show()?;
    record_bounds(&window)?;
    thread::sleep(VISIBLE_FOR);
    window.hide()?;
    thread::sleep(HIDDEN_FOR);
    app.exit(0);
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let window = app
                .get_webview_window(WINDOW_LABEL)
                .ok_or("island window is configured")?;
            let handle = app.handle().clone();
            thread::spawn(move || {
                if let Err(error) = run_timeline(handle.clone(), window) {
                    eprintln!("island: {error}");
                    handle.exit(1);
                }
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("island runs");
}
