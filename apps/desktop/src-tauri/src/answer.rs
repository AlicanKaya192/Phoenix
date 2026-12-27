//! Phoenix's answer to what the user said, as text over the other windows.
//! It begins in the middle of the screen, the user puts it where they like,
//! and it is there again the next time. It never takes the keys.

use crate::screens;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard, PoisonError};
use tauri::ipc::Channel;
use tauri::{
    AppHandle, LogicalSize, Manager, Monitor, PhysicalPosition, PhysicalSize, WebviewUrl,
    WebviewWindow, WebviewWindowBuilder, WindowEvent,
};

pub const ANSWER_WINDOW: &str = "cevap";
const PAGE: &str = "index.html?cevap";
const PLACE_FILE: &str = "answer-place.json";
/// The page makes no more use of the screen than this.
const LARGEST: LogicalSize<f64> = LogicalSize::new(680.0, 560.0);
const SMALLEST: LogicalSize<f64> = LogicalSize::new(120.0, 40.0);

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Answer {
    /// What the user said.
    question: String,
    text: String,
    /// Nothing more is to come.
    is_whole: bool,
    /// It ends in a question, and stays until that is answered.
    asks: bool,
}

/// The upper left corner, in pixels of all of the screens.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
struct Place {
    x: i32,
    y: i32,
}

#[derive(Default)]
struct State {
    answer: Option<Answer>,
    page: Option<Channel<Answer>>,
    /// `None` until the page has said how much room it needs.
    size: Option<LogicalSize<f64>>,
    /// Where the user put it; `None` is the middle.
    place: Option<Place>,
    /// The user moved it while this answer stands there. It then goes where
    /// they pull it and nowhere else.
    is_moved: bool,
}

#[derive(Default)]
pub struct Answers(Mutex<State>);

impl Answers {
    fn lock(&self) -> MutexGuard<'_, State> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

/// Shows an answer in the place of the one before, or takes it away. Called
/// by the island's page, again and again while the answer grows.
#[tauri::command]
pub async fn show_answer(
    app: AppHandle,
    answer: Option<Answer>,
    hide_from_capture: bool,
) -> Result<(), String> {
    let Some(answer) = answer else {
        return take_away(&app).map_err(|error| error.to_string());
    };
    {
        let answers = app.state::<Answers>();
        let mut state = answers.lock();
        let is_next = state
            .answer
            .as_ref()
            .is_some_and(|before| before.question != answer.question);
        if is_next && std::mem::take(&mut state.is_moved) {
            keep(&app, state.place);
        }
        state.answer = Some(answer.clone());
    }
    if app.get_webview_window(ANSWER_WINDOW).is_none() {
        return open(&app, hide_from_capture).map_err(|error| error.to_string());
    }
    if let Some(page) = &app.state::<Answers>().lock().page {
        let _ = page.send(answer);
    }
    Ok(())
}

/// The page is ready for the answer.
#[tauri::command]
pub fn hear_answer(app: AppHandle, tell: Channel<Answer>) {
    let answers = app.state::<Answers>();
    let mut state = answers.lock();
    if let Some(answer) = &state.answer {
        let _ = tell.send(answer.clone());
    }
    state.page = Some(tell);
}

/// How much room the text needs. The window is shown with the first of it.
#[tauri::command]
pub async fn place_answer(app: AppHandle, width: f64, height: f64) -> Result<(), String> {
    let size = bounded(width, height).ok_or("that is no size")?;
    app.state::<Answers>().lock().size = Some(size);
    place(&app).map_err(|error| error.to_string())
}

/// The user took it by the mouse and pulls.
#[tauri::command]
pub fn drag_answer(app: AppHandle) -> Result<(), String> {
    app.state::<Answers>().lock().is_moved = true;
    app.get_webview_window(ANSWER_WINDOW)
        .map_or(Ok(()), |window| window.start_dragging())
        .map_err(|error| error.to_string())
}

/// The user has read it.
#[tauri::command]
pub async fn close_answer(app: AppHandle) -> Result<(), String> {
    take_away(&app).map_err(|error| error.to_string())
}

/// Puts it into the middle again. Called by the main window.
#[tauri::command]
pub async fn centre_answer(app: AppHandle) -> Result<(), String> {
    let file = place_file(&app)?;
    {
        let answers = app.state::<Answers>();
        let mut state = answers.lock();
        state.place = None;
        state.is_moved = false;
    }
    match fs::remove_file(file) {
        Err(error) if error.kind() != std::io::ErrorKind::NotFound => Err(error.to_string()),
        _ => place(&app).map_err(|error| error.to_string()),
    }
}

fn place_file(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(crate::data_dir(app)?.join(PLACE_FILE))
}

fn open(app: &AppHandle, hide_from_capture: bool) -> tauri::Result<()> {
    {
        let kept = place_file(app).ok().and_then(|file| kept_place(&file));
        let answers = app.state::<Answers>();
        let mut state = answers.lock();
        state.place = kept;
        state.size = None;
        state.is_moved = false;
    }
    let window = WebviewWindowBuilder::new(app, ANSWER_WINDOW, WebviewUrl::App(PAGE.into()))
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
        .maximizable(false)
        .minimizable(false)
        .content_protected(hide_from_capture)
        .inner_size(LARGEST.width, LARGEST.height)
        .build()?;
    let handle = app.clone();
    window.on_window_event(move |event| {
        if let WindowEvent::Moved(to) = event {
            let answers = handle.state::<Answers>();
            let mut state = answers.lock();
            if state.is_moved {
                state.place = Some(Place { x: to.x, y: to.y });
            }
        }
    });
    Ok(())
}

fn take_away(app: &AppHandle) -> tauri::Result<()> {
    let moved = {
        let answers = app.state::<Answers>();
        let mut state = answers.lock();
        state.answer = None;
        state.page = None;
        state.place.filter(|_| state.is_moved)
    };
    keep(app, moved);
    app.get_webview_window(ANSWER_WINDOW)
        .map_or(Ok(()), |window| window.destroy())
}

fn place(app: &AppHandle) -> tauri::Result<()> {
    let Some(window) = app.get_webview_window(ANSWER_WINDOW) else {
        return Ok(());
    };
    let (size, wanted, is_moved) = {
        let answers = app.state::<Answers>();
        let state = answers.lock();
        (state.size, state.place, state.is_moved)
    };
    let Some(size) = size else {
        return Ok(());
    };
    // Its screen may be gone since the user put it there.
    let on_screen = |place: Place| {
        app.monitor_from_point(f64::from(place.x), f64::from(place.y))
            .ok()
            .flatten()
    };
    let (monitor, wanted) = match wanted.and_then(|it| Some((on_screen(it)?, it))) {
        Some((monitor, place)) => (Some(monitor), Some(place)),
        None => (screens::usual(app)?, None),
    };
    let Some(monitor) = monitor else {
        return Ok(());
    };
    let room = size.to_physical::<u32>(monitor.scale_factor());
    window.set_size(room)?;
    if !is_moved {
        window.set_position(corner(area(&monitor), room, wanted))?;
    }
    if window.is_visible()? {
        Ok(())
    } else {
        show(&window)
    }
}

type Area = (PhysicalPosition<i32>, PhysicalSize<u32>);

fn area(monitor: &Monitor) -> Area {
    let work = monitor.work_area();
    (work.position, work.size)
}

/// Where the user put it, or the middle; moved in where it would reach out of
/// the screen.
fn corner(
    (from, screen): Area,
    room: PhysicalSize<u32>,
    wanted: Option<Place>,
) -> PhysicalPosition<i32> {
    let along = |from: i32, screen: u32, room: u32, wanted: Option<i32>| {
        let free = screen.saturating_sub(room).cast_signed();
        let at = wanted.map_or(free / 2, |wanted| wanted - from);
        from + at.clamp(0, free)
    };
    PhysicalPosition::new(
        along(from.x, screen.width, room.width, wanted.map(|it| it.x)),
        along(from.y, screen.height, room.height, wanted.map(|it| it.y)),
    )
}

fn bounded(width: f64, height: f64) -> Option<LogicalSize<f64>> {
    (width.is_finite() && height.is_finite()).then(|| {
        LogicalSize::new(
            width.clamp(SMALLEST.width, LARGEST.width),
            height.clamp(SMALLEST.height, LARGEST.height),
        )
    })
}

fn kept_place(file: &Path) -> Option<Place> {
    serde_json::from_slice(&fs::read(file).ok()?).ok()
}

/// For the next time, also after a restart. Where that fails, it begins in
/// the middle again.
fn keep(app: &AppHandle, place: Option<Place>) {
    if let (Some(place), Ok(file)) = (place, place_file(app))
        && let Ok(text) = serde_json::to_vec(&place)
    {
        let _ = fs::write(file, text);
    }
}

#[cfg(windows)]
fn show(window: &WebviewWindow) -> tauri::Result<()> {
    Ok(phoenix_platform::show_in_front(window.hwnd()?.0 as isize)?)
}

#[cfg(not(windows))]
fn show(window: &WebviewWindow) -> tauri::Result<()> {
    window.show()?;
    window.set_always_on_top(true)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn begins_in_the_middle_and_stays_where_it_was_put_but_on_the_screen() {
        let second = (
            PhysicalPosition::new(1920, -100),
            PhysicalSize::new(1000, 800),
        );
        let room = PhysicalSize::new(600, 200);
        let at = |wanted: Option<(i32, i32)>| {
            let PhysicalPosition { x, y } =
                corner(second, room, wanted.map(|(x, y)| Place { x, y }));
            (x, y)
        };
        assert_eq!(at(None), (2120, 200));
        assert_eq!(at(Some((1950, 10))), (1950, 10));
        // Grown since, it moves up and to the left as far as it has to.
        assert_eq!(at(Some((2800, 690))), (2320, 500));

        let larger = corner(second, PhysicalSize::new(1200, 900), None);
        assert_eq!((larger.x, larger.y), (1920, -100));
    }

    #[test]
    fn page_cannot_ask_for_more_than_there_is_nor_for_nothing() {
        assert_eq!(bounded(9_000.0, 1.0), Some(LogicalSize::new(680.0, 40.0)));
        assert_eq!(bounded(f64::NAN, 100.0), None);
    }
}
