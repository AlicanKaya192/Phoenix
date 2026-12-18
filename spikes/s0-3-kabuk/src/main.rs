//! Spike S0.3 window: starts the core as a child process, hands its endpoint
//! to the page and records what the page reports back.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde_json::{Value, json};
use std::env;
use std::error::Error;
use std::fs;
use std::io::{BufRead, BufReader};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};

/// Origins the bundled page can have, depending on the platform's WebView.
const WINDOW_ORIGINS: [&str; 3] = [
    "http://tauri.localhost",
    "https://tauri.localhost",
    "tauri://localhost",
];
const AUTO_CLOSE_VARIABLE: &str = "PHOENIX_SPIKE_AUTOCLOSE";

struct Core {
    endpoint: Value,
    /// Held so the child's standard input stays open while the window lives;
    /// the core exits when that pipe closes.
    child: Mutex<Child>,
}

fn start_core() -> Result<Core, Box<dyn Error>> {
    let program =
        env::current_exe()?.with_file_name(format!("spike-s0-3-core{}", env::consts::EXE_SUFFIX));
    let mut child = Command::new(program)
        .args(WINDOW_ORIGINS)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()?;
    let mut first_line = String::new();
    BufReader::new(child.stdout.take().ok_or("stdout is piped")?).read_line(&mut first_line)?;
    Ok(Core {
        endpoint: serde_json::from_str(&first_line)?,
        child: Mutex::new(child),
    })
}

#[tauri::command]
fn core_endpoint(core: State<'_, Core>) -> Value {
    core.endpoint.clone()
}

#[tauri::command]
fn report(app: AppHandle, core: State<'_, Core>, result: Value) -> Result<(), String> {
    let core_pid = core.child.lock().map_err(|error| error.to_string())?.id();
    let record = json!({ "page": result, "core_pid": core_pid, "port": core.endpoint["port"] });
    let path = env::current_exe()
        .map_err(|error| error.to_string())?
        .with_file_name("sonuc.json");
    fs::write(path, record.to_string()).map_err(|error| error.to_string())?;
    if env::var_os(AUTO_CLOSE_VARIABLE).is_some() {
        app.exit(0);
    }
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            app.manage(start_core()?);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![core_endpoint, report])
        .run(tauri::generate_context!())
        .expect("window runs");
}
