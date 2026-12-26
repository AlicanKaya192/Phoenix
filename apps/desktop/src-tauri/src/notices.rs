//! Tells the user of a chat while Phoenix's window is behind another: that an
//! agent waits for them, or is done. The page writes the words; a click
//! brings the window forward and tells the page which chat it was about.

use crate::tray;
use serde::Deserialize;
use std::sync::{Mutex, PoisonError};
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager, State};

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
pub struct Notice {
    title: String,
    text: String,
    session_id: String,
    /// Phoenix makes a sound of its own.
    silent: bool,
}

#[derive(Default)]
pub struct Notices {
    /// The chat the last one was about: the system shows one at a time and
    /// does not say which was clicked.
    last: Mutex<Option<String>>,
    page: Mutex<Option<Channel<String>>>,
}

impl Notices {
    fn remember(&self, session_id: String) {
        *self.last.lock().unwrap_or_else(PoisonError::into_inner) = Some(session_id);
    }

    fn clicked(&self) {
        let last = self
            .last
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone();
        let page = self.page.lock().unwrap_or_else(PoisonError::into_inner);
        if let (Some(session_id), Some(page)) = (last, page.as_ref()) {
            // A page that is loading anew has no chat to open.
            let _ = page.send(session_id);
        }
    }
}

/// Shows it unless the user has Phoenix in front of them. Answers whether it
/// was shown.
#[tauri::command]
pub async fn show_notice(app: AppHandle, notice: Notice) -> Result<bool, String> {
    let is_in_front = app
        .get_window(tray::MAIN_WINDOW)
        .is_some_and(|window| window.is_focused().unwrap_or(false));
    if is_in_front {
        return Ok(false);
    }
    app.state::<Notices>().remember(notice.session_id.clone());
    show(&app, notice).map(|()| true)
}

/// The page hears of the clicks from now on.
#[tauri::command]
pub fn hear_notices(notices: State<'_, Notices>, tell: Channel<String>) {
    *notices.page.lock().unwrap_or_else(PoisonError::into_inner) = Some(tell);
}

#[cfg(windows)]
fn show(app: &AppHandle, notice: Notice) -> Result<(), String> {
    use phoenix_platform::show_notice;

    let failed = |error: String| format!("Bildirim gösterilemedi: {error}");
    tray::icon(app)
        .ok_or_else(|| failed("simge yok".to_owned()))?
        .with_inner_tray_icon(move |icon| {
            show_notice(
                icon.window_handle() as isize,
                phoenix_platform::Notice {
                    title: &notice.title,
                    text: &notice.text,
                    is_silent: notice.silent,
                },
            )
        })
        .map_err(|error| failed(error.to_string()))?
        .map_err(|error| failed(error.to_string()))
}

/// Has to be called where the icon was made: on the main thread.
#[cfg(windows)]
pub fn hear_clicks(app: &AppHandle) {
    let Some(icon) = tray::icon(app) else {
        return;
    };
    let app = app.clone();
    // Without it a click only takes the notification away.
    let _ = icon.with_inner_tray_icon(move |icon| {
        phoenix_platform::hear_notice_clicks(icon.window_handle() as isize, move || {
            tray::show_main_window(&app);
            app.state::<Notices>().clicked();
        })
    });
}

#[cfg(not(windows))]
fn show(_app: &AppHandle, _notice: Notice) -> Result<(), String> {
    Err("Bildirim bu sistemde gösterilemiyor.".to_owned())
}

#[cfg(not(windows))]
pub fn hear_clicks(_app: &AppHandle) {}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::mpsc;
    use tauri::ipc::InvokeResponseBody;

    #[test]
    fn click_opens_the_chat_the_last_one_was_about() {
        let notices = Notices::default();
        notices.remember("s-1".to_owned());
        // Nobody hears yet.
        notices.clicked();

        let (tell, told) = mpsc::channel();
        let page = Channel::new(move |body| {
            if let InvokeResponseBody::Json(text) = body {
                let _ = tell.send(text);
            }
            Ok(())
        });
        *notices.page.lock().expect("not poisoned") = Some(page);
        notices.clicked();
        notices.remember("s-2".to_owned());
        notices.clicked();

        let told: Vec<_> = told.try_iter().collect();
        assert_eq!(told, ["\"s-1\"", "\"s-2\""]);
    }
}
