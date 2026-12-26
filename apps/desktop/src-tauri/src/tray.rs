//! The tray icon. Closing the window only hides it, because agents keep
//! working in the core; the tray is how the window comes back and how the
//! app really quits.

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager};

pub const MAIN_WINDOW: &str = "main";
const ICON: &str = "phoenix";
const SHOW: &str = "show";
const QUIT: &str = "quit";

pub fn install(app: &AppHandle) -> tauri::Result<()> {
    let show = MenuItem::with_id(app, SHOW, "Göster", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, QUIT, "Çık", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &quit])?;
    let mut tray = TrayIconBuilder::with_id(ICON)
        .tooltip("Phoenix")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            SHOW => show_main_window(app),
            QUIT => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main_window(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    Ok(())
}

/// Phoenix's icon beside the clock, once it is there.
pub fn icon(app: &AppHandle) -> Option<TrayIcon> {
    app.tray_by_id(ICON)
}

/// Brings the window back from the tray, from the taskbar or from behind
/// other windows. A failure leaves the window where it was; there is nothing
/// better to fall back to.
pub fn show_main_window(app: &AppHandle) {
    if let Some(window) = app.get_window(MAIN_WINDOW) {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}
