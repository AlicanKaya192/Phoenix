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
    "folder_places",
    "open_folder",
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
    "set_ear",
    "hear_ear",
    "order_ear",
    "start_dictation",
    "stop_dictation",
    "learn_to_say",
    "say",
    "be_quiet",
    "speak_on",
    "do_at_once",
    "hear_voice",
    "speech_files",
    "fetch_speech_files",
    "stop_fetching_speech_files",
    "show_answer",
    "hear_answer",
    "place_answer",
    "drag_answer",
    "close_answer",
    "centre_answer",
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
