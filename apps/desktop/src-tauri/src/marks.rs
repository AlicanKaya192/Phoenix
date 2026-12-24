//! Marks over the screen: where an agent points, and its words. Their window
//! lies over one whole screen, lets every click through and never takes the
//! keys. It is there only while there is a mark.

use serde::{Deserialize, Serialize};
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::thread;
use std::time::Duration;
use tauri::ipc::Channel;
use tauri::{
    AppHandle, Manager, Monitor, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder,
};

pub const MARK_WINDOW: &str = "isaret";
const PAGE: &str = "index.html?isaret";
/// Long enough to read it and to find the place.
const STANDS: Duration = Duration::from_secs(12);

/// Where to point: for the main window in pixels of all of the screen, for
/// the window of the marks in its page's own.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Mark {
    left: f64,
    top: f64,
    width: f64,
    height: f64,
    who: String,
    text: String,
}

impl Mark {
    /// The same mark on the page over the screen that begins at `origin`.
    fn on_page(self, origin: PhysicalPosition<i32>, scale: f64) -> Self {
        Self {
            left: (self.left - f64::from(origin.x)) / scale,
            top: (self.top - f64::from(origin.y)) / scale,
            width: self.width / scale,
            height: self.height / scale,
            ..self
        }
    }

    fn middle(&self) -> (f64, f64) {
        (self.left + self.width / 2.0, self.top + self.height / 2.0)
    }
}

#[derive(Default)]
struct State {
    /// How often something was shown or taken away; a mark whose time is up
    /// takes away none that came after it.
    turn: u64,
    /// What stands there now.
    mark: Option<Mark>,
    /// The page, once it listens.
    page: Option<Channel<Mark>>,
}

#[derive(Default)]
pub struct Marks(Mutex<State>);

impl Marks {
    fn lock(&self) -> MutexGuard<'_, State> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

/// Shows a mark in the place of the one before. Called by the main window.
#[tauri::command]
pub async fn show_mark(app: AppHandle, mark: Mark) -> Result<(), String> {
    let (x, y) = mark.middle();
    let monitor = app
        .monitor_from_point(x, y)
        .and_then(|found| found.map_or_else(|| app.primary_monitor(), |one| Ok(Some(one))))
        .map_err(|error| error.to_string())?
        .ok_or("there is no screen to point at")?;
    let mark = mark.on_page(*monitor.position(), monitor.scale_factor());
    let turn = {
        let marks = app.state::<Marks>();
        let mut state = marks.lock();
        state.turn += 1;
        state.mark = Some(mark);
        state.turn
    };
    lay_over(&app, &monitor).map_err(|error| error.to_string())?;
    draw(&app).map_err(|error| error.to_string())?;
    thread::spawn(move || {
        thread::sleep(STANDS);
        let is_last = app.state::<Marks>().lock().turn == turn;
        if is_last {
            let _ = take_away(&app);
        }
    });
    Ok(())
}

/// Takes the mark away. Called by the main window.
#[tauri::command]
pub async fn clear_marks(app: AppHandle) -> Result<(), String> {
    take_away(&app).map_err(|error| error.to_string())
}

/// The page of the marks is ready to draw them.
#[tauri::command]
pub fn hear_marks(app: AppHandle, tell: Channel<Mark>) -> Result<(), String> {
    app.state::<Marks>().lock().page = Some(tell);
    draw(&app).map_err(|error| error.to_string())
}

fn take_away(app: &AppHandle) -> tauri::Result<()> {
    {
        let marks = app.state::<Marks>();
        let mut state = marks.lock();
        state.turn += 1;
        state.mark = None;
        state.page = None;
    }
    app.get_webview_window(MARK_WINDOW)
        .map_or(Ok(()), |window| window.destroy())
}

/// The window as large as the screen, not shown yet when it is new.
fn lay_over(app: &AppHandle, monitor: &Monitor) -> tauri::Result<()> {
    let window = match app.get_webview_window(MARK_WINDOW) {
        Some(window) => window,
        None => WebviewWindowBuilder::new(app, MARK_WINDOW, WebviewUrl::App(PAGE.into()))
            .title("Phoenix")
            .visible(false)
            .focused(false)
            .focusable(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .decorations(false)
            .shadow(false)
            .transparent(true)
            .resizable(false)
            .build()?,
    };
    let_through(&window)?;
    let (place, size): (PhysicalPosition<i32>, PhysicalSize<u32>) =
        (*monitor.position(), *monitor.size());
    window.set_position(place)?;
    window.set_size(size)
}

/// Hands the mark to the page; before the page listens there is nothing to
/// see, and the window stays hidden.
fn draw(app: &AppHandle) -> tauri::Result<()> {
    let sent = {
        let marks = app.state::<Marks>();
        let state = marks.lock();
        match (&state.page, &state.mark) {
            (Some(page), Some(mark)) => page.send(mark.clone()).is_ok(),
            _ => false,
        }
    };
    match app.get_webview_window(MARK_WINDOW) {
        Some(window) if sent => show(&window),
        _ => Ok(()),
    }
}

#[cfg(windows)]
fn let_through(window: &WebviewWindow) -> tauri::Result<()> {
    Ok(phoenix_platform::let_clicks_through(
        window.hwnd()?.0 as isize,
        true,
    )?)
}

#[cfg(windows)]
fn show(window: &WebviewWindow) -> tauri::Result<()> {
    Ok(phoenix_platform::show_in_front(window.hwnd()?.0 as isize)?)
}

#[cfg(not(windows))]
fn let_through(window: &WebviewWindow) -> tauri::Result<()> {
    window.set_ignore_cursor_events(true)
}

#[cfg(not(windows))]
fn show(window: &WebviewWindow) -> tauri::Result<()> {
    window.show()?;
    window.set_always_on_top(true)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mark(left: f64, top: f64, width: f64, height: f64) -> Mark {
        Mark {
            left,
            top,
            width,
            height,
            who: "Claude".to_owned(),
            text: "Buraya".to_owned(),
        }
    }

    #[test]
    fn stands_at_the_same_place_of_a_second_and_enlarged_screen() {
        let on_page = |mark: Mark, x, y, scale| mark.on_page(PhysicalPosition::new(x, y), scale);
        assert_eq!(
            on_page(mark(100.0, 50.0, 20.0, 10.0), 0, 0, 1.0),
            mark(100.0, 50.0, 20.0, 10.0)
        );
        // Left of and above the first screen, at 125 %.
        assert_eq!(
            on_page(mark(-1820.0, -150.0, 200.0, 100.0), -1920, -200, 1.25),
            mark(80.0, 40.0, 160.0, 80.0)
        );
    }

    #[test]
    fn screen_is_the_one_its_middle_is_on() {
        assert_eq!(mark(1900.0, 10.0, 100.0, 20.0).middle(), (1950.0, 20.0));
        assert_eq!(mark(5.0, 6.0, 0.0, 0.0).middle(), (5.0, 6.0));
    }
}
