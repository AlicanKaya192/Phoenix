fn main() {
    let commands = tauri_build::AppManifest::new().commands(&[
        "phone_state",
        "begin_pairing",
        "finish_pairing",
        "phone_call",
        "wake_phone",
        "forget_computer",
    ]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(commands))
        .expect("the app's own files are whole");
}
