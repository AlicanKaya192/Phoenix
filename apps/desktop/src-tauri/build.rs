/// Every command the window may call. Listing them makes Tauri generate one
/// `allow-<command>` permission each, so the capability file can grant them
/// one by one instead of opening every command to the page.
const COMMANDS: &[&str] = &[
    "core_connection",
    "pick_folder",
    "add_session_files",
    "pick_key_file",
    "restart_app",
    "pick_background_image",
    "background_image",
    "pick_ringtone",
    "ringtone",
    "open_external",
    "open_sign_in_terminal",
    "autostart_enabled",
    "set_autostart",
    "set_discord_status",
    "save_diagnostics",
    "set_island",
    "place_island",
    "set_ask_key",
    "hear_ask_key",
    "show_main_window",
    "show_mark",
    "clear_marks",
    "hear_marks",
    "open_preview",
    "answer_preview",
    "place_preview",
    "reload_preview",
    "close_preview",
    "pick_in_preview",
];

fn main() {
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .app_manifest(tauri_build::AppManifest::new().commands(COMMANDS)),
    )
    .expect("the Tauri build step runs");
}
