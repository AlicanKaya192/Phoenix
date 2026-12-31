//! Phoenix's desktop shell: its window and the island, the core (`phoenixd`)
//! as a child process, and a tray icon that keeps the app alive while agents
//! work.

// A packaged build is a window app; without this Windows also opens a console.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod answer;
mod at_once;
mod background;
mod core_process;
mod diagnostics;
mod discord;
mod extras;
mod files;
mod folders;
mod island;
mod kept_file;
mod language;
mod links;
mod marks;
mod notices;
#[cfg(windows)]
mod open_site;
mod preview;
mod ringtone;
mod screens;
mod session_files;
mod sign_in;
mod speech;
mod speech_files;
mod terminal;
mod tray;
mod updates;
mod web_page;

use crate::background::BACKGROUND;
use crate::core_process::{
    CLOSING_TIMEOUT, CORE_PATH_VARIABLE, CoreConnection, CoreLink, READY_TIMEOUT,
};
use crate::kept_file::{Kind, Picked};
use crate::ringtone::RINGTONE;
use crate::session_files::Added;
use serde::Serialize;
use std::env;
use std::ffi::OsString;
use std::path::PathBuf;
use std::sync::Arc;
use std::thread;
use std::time::Duration;
use tauri::ipc::Response;
use tauri::webview::PageLoadEvent;
use tauri::{AppHandle, Config, Manager, State, WindowEvent};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

/// The start itself gives up after `READY_TIMEOUT`; the margin covers
/// launching the process before that clock starts.
const CONNECTION_WAIT: Duration = READY_TIMEOUT.saturating_add(Duration::from_secs(5));

#[tauri::command]
async fn core_connection(link: State<'_, Arc<CoreLink>>) -> Result<CoreConnection, String> {
    let link = Arc::clone(&link);
    tauri::async_runtime::spawn_blocking(move || link.wait(CONNECTION_WAIT))
        .await
        .map_err(|error| error.to_string())?
}

/// The dialog blocks until the user answers, so it runs off the main thread.
/// Without a title of its own it takes the system's, in the system's language.
#[tauri::command]
async fn pick_folder(app: AppHandle) -> Result<Option<PathBuf>, String> {
    let picked =
        tauri::async_runtime::spawn_blocking(move || app.dialog().file().blocking_pick_folder())
            .await
            .map_err(|error| error.to_string())?;
    picked
        .map(|folder| folder.into_path().map_err(|error| error.to_string()))
        .transpose()
}

/// Lets the user add files to a session without a project. The page names the
/// session's folder, which the core shows it, and learns no other path.
#[tauri::command]
async fn add_session_files(app: AppHandle, folder: String) -> Result<Added, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let picked = app
            .dialog()
            .file()
            .blocking_pick_files()
            .unwrap_or_default()
            .into_iter()
            .map(|file| file.into_path().map_err(|error| error.to_string()))
            .collect::<Result<Vec<_>, _>>()?;
        Ok(session_files::add(&env::temp_dir(), &folder, &picked))
    })
    .await
    .map_err(|error| error.to_string())?
}

/// Lets the user pick the file a backup's key was exported to. The page gets
/// its path and hands it to the core, which reads it; nobody else does.
#[tauri::command]
async fn pick_key_file(app: AppHandle) -> Result<Option<PathBuf>, String> {
    let picked = tauri::async_runtime::spawn_blocking(move || {
        app.dialog()
            .file()
            .add_filter("Phoenix", &["phoenix-key"])
            .blocking_pick_file()
    })
    .await
    .map_err(|error| error.to_string())?;
    picked
        .map(|file| file.into_path().map_err(|error| error.to_string()))
        .transpose()
}

/// Starts Phoenix anew, once the core is done: a restore waits for the next
/// core. The lock that keeps a second Phoenix out is let go on the way.
#[tauri::command]
async fn restart_app(app: AppHandle, link: State<'_, Arc<CoreLink>>) -> Result<(), String> {
    let link = Arc::clone(&link);
    tauri::async_runtime::spawn_blocking(move || link.close(CLOSING_TIMEOUT))
        .await
        .map_err(|error| error.to_string())?;
    app.request_restart();
    Ok(())
}

/// Lets the user pick the picture behind the window and keeps it. The page
/// passes no path and gets none back.
#[tauri::command]
async fn pick_background_image(app: AppHandle) -> Result<Picked, String> {
    pick_file(app, &BACKGROUND, "PNG, JPEG, WebP", background::EXTENSIONS).await
}

/// The kept picture, read again from its place; see `Kind::load`.
#[tauri::command]
async fn background_image(app: AppHandle) -> Result<Response, String> {
    kept_file(app, &BACKGROUND).await
}

/// Lets the user pick a sound of their own for the notifications. The page
/// passes no path and gets none back.
#[tauri::command]
async fn pick_ringtone(app: AppHandle) -> Result<Picked, String> {
    pick_file(app, &RINGTONE, "WAV, MP3", ringtone::EXTENSIONS).await
}

/// The kept sound, read again from its place; see `Kind::load`.
#[tauri::command]
async fn ringtone(app: AppHandle) -> Result<Response, String> {
    kept_file(app, &RINGTONE).await
}

async fn pick_file<T: Serialize>(
    app: AppHandle,
    kind: &'static Kind<T>,
    filter: &'static str,
    extensions: &'static [&'static str],
) -> Result<Picked, String> {
    let data_dir = data_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        let picked = app
            .dialog()
            .file()
            .add_filter(filter, extensions)
            .blocking_pick_file()
            .map(|file| file.into_path().map_err(|error| error.to_string()))
            .transpose()?;
        kind.store(&data_dir, picked)
    })
    .await
    .map_err(|error| error.to_string())?
}

async fn kept_file<T: Serialize>(
    app: AppHandle,
    kind: &'static Kind<T>,
) -> Result<Response, String> {
    let data_dir = data_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || kind.load(&data_dir))
        .await
        .map_err(|error| error.to_string())?
        .map(Response::new)
}

fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map_err(|error| format!("Veri klasörü bulunamadı: {error}"))
}

#[tauri::command]
fn open_external(app: AppHandle, url: String) -> Result<(), String> {
    let url = links::external_url(&url)?;
    app.opener()
        .open_url(url.as_str(), None::<&str>)
        .map_err(|error| format!("Adres açılamadı: {error}"))
}

/// Puts the page for the user's browser where the core gives it out from.
#[tauri::command]
async fn prepare_web_page(app: AppHandle) -> Result<(), String> {
    let data_dir = data_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        web_page::prepare(&data_dir, &web_page::files(&app))
    })
    .await
    .map_err(|error| error.to_string())?
}

/// Opens a tab with the invitation the core gave.
#[tauri::command]
fn open_web_page(app: AppHandle, url: String) -> Result<(), String> {
    let url = web_page::own_address(&url)?;
    app.opener()
        .open_url(url.as_str(), None::<&str>)
        .map_err(|error| format!("Sekme açılamadı: {error}"))
}

/// Where the folder of a chat can be opened on this computer.
#[tauri::command]
fn folder_places() -> Vec<folders::Place> {
    folders::places()
}

#[tauri::command]
async fn open_folder(app: AppHandle, folder: String, place: folders::Place) -> Result<(), String> {
    let path = folders::local_folder(&folder)?;
    if place != folders::Place::Files {
        return folders::open_in_program(path, place);
    }
    app.opener()
        .open_path(folder, None::<&str>)
        .map_err(|error| format!("Klasör açılamadı: {error}"))
}

/// Opens what an agent wrote or names, when the user presses it.
#[tauri::command]
async fn open_file(app: AppHandle, path: String) -> Result<(), String> {
    let file = files::local_file(&path)?;
    let way = files::way(file);
    if way == files::Way::Text && files::edit(file)? {
        return Ok(());
    }
    let opened = match way {
        files::Way::Program => app.opener().open_path(&path, None::<&str>),
        files::Way::Text | files::Way::Folder => app.opener().reveal_item_in_dir(file),
    };
    opened.map_err(|error| format!("Dosya açılamadı: {error}"))
}

/// Waits as long as the user takes to sign in, so it runs off the main thread.
#[tauri::command]
async fn open_sign_in_terminal(agent: sign_in::Agent) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || sign_in::open(agent))
        .await
        .map_err(|error| error.to_string())?
}

/// The same for a CLI in a container of Phoenix's.
#[tauri::command]
async fn open_container_sign_in(agent: sign_in::Agent, container: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || sign_in::open_in(agent, &container))
        .await
        .map_err(|error| error.to_string())?
}

#[tauri::command]
fn autostart_enabled(app: AppHandle) -> Result<bool, String> {
    app.autolaunch()
        .is_enabled()
        .map_err(|error| format!("Açılışta başlatma ayarı okunamadı: {error}"))
}

#[tauri::command]
fn set_autostart(app: AppHandle, enabled: bool) -> Result<(), String> {
    let autostart = app.autolaunch();
    let changed = if enabled {
        autostart.enable()
    } else {
        autostart.disable()
    };
    changed.map_err(|error| format!("Açılışta başlatma ayarı değiştirilemedi: {error}"))
}

/// Shows the status on the user's Discord profile; `None` takes it off.
#[tauri::command]
fn set_discord_status(
    presence: State<'_, discord::Presence>,
    status: Option<discord::Status>,
) -> Result<(), String> {
    presence.show(status)
}

/// Asks the user where to put the diagnostic package and writes it there.
/// Answers `false` when they cancel; the page learns no path.
#[tauri::command]
async fn save_diagnostics(app: AppHandle, text: String) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let place = app
            .dialog()
            .file()
            .set_file_name(diagnostics::FILE_NAME)
            .add_filter("JSON", &[diagnostics::EXTENSION])
            .blocking_save_file()
            .map(|file| file.into_path().map_err(|error| error.to_string()))
            .transpose()?;
        diagnostics::save(place, &text)
    })
    .await
    .map_err(|error| error.to_string())?
}

/// Where the core is and what it is told. In development the page comes from
/// the Vite server, whose origin the core must also accept.
fn core_command(app: &AppHandle) -> Result<(PathBuf, Vec<OsString>), String> {
    let app_executable =
        env::current_exe().map_err(|error| format!("Uygulamanın yeri bulunamadı: {error}"))?;
    // Only a development build may run a core from elsewhere: in the packaged
    // app the window's token must always go to the core shipped with it.
    let override_path = cfg!(debug_assertions)
        .then(|| env::var_os(CORE_PATH_VARIABLE))
        .flatten();
    let program = core_process::core_program(override_path, &app_executable);
    let data_dir = data_dir(app)?;
    let dev_url = tauri::is_dev()
        .then(|| app.config().build.dev_url.clone())
        .flatten();
    Ok((
        program,
        core_process::core_arguments(&data_dir, dev_url.as_ref()),
    ))
}

/// Starts the core in the background, so the window opens even when the core
/// cannot start; the window learns the outcome from `core_connection`.
fn start_core(app: &AppHandle) {
    let link = Arc::new(CoreLink::default());
    app.manage(Arc::clone(&link));
    let command = core_command(app);
    let app = app.clone();
    thread::spawn(move || {
        // Before the core gives them out.
        if let Ok(data_dir) = data_dir(&app) {
            web_page::refresh(&data_dir, || web_page::files(&app));
        }
        let started = command.and_then(|(program, arguments)| {
            core_process::start(&program, &arguments, READY_TIMEOUT)
        });
        link.settle(started);
    });
}

/// Phoenix draws the title bar itself on Windows. The other systems keep their
/// own frame until the bar has been tried there.
fn draw_own_title_bar_on_windows(config: &mut Config) {
    for window in &mut config.app.windows {
        window.decorations = !cfg!(windows);
    }
}

fn main() {
    let mut context = tauri::generate_context!();
    draw_own_title_bar_on_windows(context.config_mut());
    tauri::Builder::default()
        // First, so a second launch hands over to the running app before
        // anything else starts, a second core included.
        .plugin(tauri_plugin_single_instance::init(
            |app, _arguments, _cwd| {
                tray::show_main_window(app);
            },
        ))
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            None,
        ))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(language::tell_windows())
        .manage(discord::Presence::default())
        .manage(tray::TrayMenu::default())
        .manage(island::Island::default())
        .manage(island::Asking::default())
        .manage(island::MicrophoneKey::default())
        .manage(marks::Marks::default())
        .manage(speech::Speech::default())
        .manage(speech_files::Fetching::default())
        .manage(answer::Answers::default())
        .manage(preview::Preview::default())
        .manage(terminal::Terminals::default())
        .manage(notices::Notices::default())
        .manage(extras::Extras::default())
        .manage(updates::Updates::default())
        .setup(|app| {
            start_core(app.handle());
            tray::install(app.handle())?;
            notices::hear_clicks(app.handle());
            Ok(())
        })
        .on_page_load(|webview, page| {
            // Whoever drew the terminals is gone, and nobody could close them.
            if island::is_main(webview.label()) && page.event() == PageLoadEvent::Started {
                webview.state::<terminal::Terminals>().close_all();
            }
        })
        .on_window_event(|window, event| match event {
            WindowEvent::CloseRequested { api, .. } => {
                // Agents keep running; the tray brings the window back or quits.
                api.prevent_close();
                let _ = window.hide();
                if island::is_main(window.label()) {
                    let _ = speech::end_writing(window.app_handle());
                }
            }
            WindowEvent::Focused(focused) if island::is_main(window.label()) => {
                island::main_window_focused(window.app_handle(), *focused);
            }
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![
            core_connection,
            pick_folder,
            add_session_files,
            pick_key_file,
            restart_app,
            updates::look_for_update,
            updates::fetch_update,
            updates::stop_fetching_update,
            updates::install_update,
            pick_background_image,
            background_image,
            pick_ringtone,
            ringtone,
            open_external,
            prepare_web_page,
            open_web_page,
            open_sign_in_terminal,
            open_container_sign_in,
            folder_places,
            open_folder,
            open_file,
            autostart_enabled,
            set_autostart,
            set_discord_status,
            tray::name_tray,
            save_diagnostics,
            island::set_island,
            island::place_island,
            island::set_ask_key,
            island::set_microphone_key,
            island::hear_ask_key,
            island::show_main_window,
            marks::show_mark,
            marks::clear_marks,
            marks::hear_marks,
            speech::set_ear,
            speech::hear_ear,
            speech::order_ear,
            speech::start_dictation,
            speech::stop_dictation,
            speech::learn_to_say,
            speech::say,
            speech::be_quiet,
            speech::speak_on,
            at_once::do_at_once,
            extras::watch_extras,
            extras::copy_again,
            extras::notifying_programs,
            speech::hear_voice,
            speech_files::speech_files,
            speech_files::fetch_speech_files,
            speech_files::stop_fetching_speech_files,
            answer::show_answer,
            answer::hear_answer,
            answer::place_answer,
            answer::drag_answer,
            answer::close_answer,
            answer::centre_answer,
            preview::open_preview,
            preview::answer_preview,
            preview::place_preview,
            preview::reload_preview,
            preview::close_preview,
            preview::pick_in_preview,
            preview::mark_preview,
            preview::picture_preview,
            notices::show_notice,
            notices::hear_notices,
            terminal::open_terminal,
            terminal::write_to_terminal,
            terminal::resize_terminal,
            terminal::terminal_took,
            terminal::running_in_terminal,
            terminal::close_terminal
        ])
        .run(context)
        .expect("the Phoenix window runs");
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The system puts each window a step below the one before, until it
    /// reaches out of the screen.
    #[test]
    fn window_fills_the_screen_from_the_start_and_stays_on_it() {
        let context: tauri::Context<tauri::Wry> = tauri::generate_context!();
        let window = &context.config().app.windows[0];
        assert!(window.maximized);
        // What it goes back to when it is made smaller.
        assert!(window.center && window.prevent_overflow.is_some());
    }

    #[test]
    fn only_windows_gives_up_the_system_frame() {
        let mut context: tauri::Context<tauri::Wry> = tauri::generate_context!();

        draw_own_title_bar_on_windows(context.config_mut());

        let windows = &context.config().app.windows;
        assert_eq!(windows.len(), 1);
        assert_eq!(windows[0].decorations, !cfg!(windows));
    }
}
