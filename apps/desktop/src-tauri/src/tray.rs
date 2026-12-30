//! The tray icon. Closing the window only hides it, because agents keep
//! working in the core; the tray is how the window comes back and how the
//! app really quits.

use serde::Deserialize;
use std::sync::{Mutex, PoisonError};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, State, Wry};

pub const MAIN_WINDOW: &str = "main";
const ICON: &str = "phoenix";
const SHOW: &str = "show";
const QUIT: &str = "quit";
/// The longest a line of the menu may be, in characters.
const LONGEST_LABEL: usize = 40;

/// The lines of the menu, kept so that the window can name them: the shell
/// does not know which language the interface shows.
#[derive(Default)]
pub struct TrayMenu(Mutex<Option<Lines>>);

struct Lines {
    show: MenuItem<Wry>,
    quit: MenuItem<Wry>,
}

/// What the window calls the lines of the menu.
#[derive(Deserialize)]
pub struct TrayLabels {
    show: String,
    quit: String,
}

/// The menu is in English until the window has named it.
pub fn install(app: &AppHandle) -> tauri::Result<()> {
    let show = MenuItem::with_id(app, SHOW, "Show", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, QUIT, "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &quit])?;
    if let Some(kept) = app.try_state::<TrayMenu>() {
        let lines = Lines {
            show: show.clone(),
            quit: quit.clone(),
        };
        *kept.0.lock().unwrap_or_else(PoisonError::into_inner) = Some(lines);
    }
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

/// Names the lines of the menu in the language the window shows. Neither
/// changes unless both can be read.
#[tauri::command]
pub fn name_tray(menu: State<'_, TrayMenu>, labels: TrayLabels) -> Result<(), String> {
    let (Some(show), Some(quit)) = (readable(&labels.show), readable(&labels.quit)) else {
        return Err("a line of the tray menu has to be one short line".to_owned());
    };
    let kept = menu.0.lock().unwrap_or_else(PoisonError::into_inner);
    let Some(lines) = kept.as_ref() else {
        return Ok(());
    };
    let named = lines.show.set_text(show).and(lines.quit.set_text(quit));
    named.map_err(|error| format!("the tray menu was not named: {error}"))
}

/// The label as it goes into the menu; `None` for one that is empty, too
/// long or more than a line.
fn readable(label: &str) -> Option<&str> {
    let label = label.trim();
    let fits = !label.is_empty()
        && label.chars().count() <= LONGEST_LABEL
        && !label.chars().any(char::is_control);
    fits.then_some(label)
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn line_of_the_menu_is_taken_in_any_language_without_the_space_around_it() {
        for (given, shown) in [
            ("Göster", "Göster"),
            (" 表示 ", "表示"),
            ("Показать\n", "Показать"),
        ] {
            assert_eq!(readable(given), Some(shown));
        }
        let longest = "ğ".repeat(LONGEST_LABEL);
        assert_eq!(readable(&longest), Some(longest.as_str()));
    }

    #[test]
    fn line_nobody_could_read_in_a_menu_is_not_taken() {
        let too_long = "a".repeat(LONGEST_LABEL + 1);
        for given in ["", "   ", "Göster\nÇık", "Çık\u{7}", too_long.as_str()] {
            assert_eq!(readable(given), None, "{given:?}");
        }
    }
}
