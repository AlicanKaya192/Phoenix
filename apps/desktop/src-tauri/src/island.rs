//! The island: a small window at the top edge of the screen that shows what
//! the agents do while Phoenix itself is behind other windows.
//!
//! The page inside decides what there is to show and how large it is; this
//! side decides whether and where the window stands. It takes the user's keys
//! only while they ask something on it, and gives them back after that; so a
//! game or a film goes on undisturbed.

use crate::screens;
use crate::tray::MAIN_WINDOW;
use serde::{Deserialize, Serialize};
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::thread;
use std::time::Duration;
use tauri::ipc::Channel;
use tauri::{
    AppHandle, LogicalSize, Manager, Monitor, PhysicalPosition, Webview, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder, Window,
};

pub const ISLAND_WINDOW: &str = "ada";
const PAGE: &str = "index.html?ada";
/// The space for the open island, with room for its shadow: as high as an
/// answer with the list of models needs.
const LARGEST: Size = Size {
    width: 720.0,
    height: 520.0,
};
/// How often the screen is checked for a full screen app, while it matters.
const LOOK_EVERY: Duration = Duration::from_secs(1);
/// How soon the island feels the pointer, while it is shown.
#[cfg(windows)]
const FOLLOW_EVERY: Duration = Duration::from_millis(20);

#[derive(Debug, Clone, Copy, PartialEq, Deserialize)]
pub struct Size {
    width: f64,
    height: f64,
}

impl Size {
    /// The page's wish, kept within the design's space. What is no size at
    /// all is nothing to show.
    fn bounded(self) -> Option<Self> {
        let is_size = |length: f64| length.is_finite() && length >= 1.0;
        (is_size(self.width) && is_size(self.height)).then(|| Self {
            width: self.width.min(LARGEST.width),
            height: self.height.min(LARGEST.height),
        })
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Screen {
    Primary,
    /// The one the pointer is on.
    Pointer,
}

/// Why the island is there.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Attention {
    /// By itself.
    None,
    /// The user spoke to it; they go on with what they do.
    Called,
    /// The user writes on it.
    Asking,
}

/// What the user chose in the settings.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
pub struct Options {
    screen: Screen,
    hide_from_capture: bool,
    hide_in_full_screen: bool,
}

#[derive(Debug, Default)]
struct State {
    /// `None` while the user does not want the island.
    options: Option<Options>,
    /// `None` while the page has nothing to show.
    size: Option<Size>,
    /// Phoenix's own window has the focus, so the island would only repeat it.
    main_in_front: bool,
    screen_taken: bool,
    /// Whether a thread is looking at the screen.
    watching: bool,
    /// It has something to say to the user whatever stands in front, for
    /// they spoke to it.
    called: bool,
    /// The user called the island to ask something on it.
    asking: bool,
    /// Whether it took the user's keys for that.
    has_keys: bool,
    /// The window they were in before.
    #[cfg(windows)]
    came_from: Option<isize>,
    /// Where on the screen the island itself is; `None` while it is hidden.
    #[cfg(windows)]
    part: Option<Part>,
    /// Whether a thread is following the pointer.
    #[cfg(windows)]
    following: bool,
}

impl State {
    /// How large the island stands now; `None` while it is hidden.
    fn shown(&self) -> Option<Size> {
        let options = self.options?;
        let covered = options.hide_in_full_screen && self.screen_taken;
        self.size
            .filter(|_| self.asking || self.called || (!self.main_in_front && !covered))
    }

    /// Whether what fills the screen can change what is shown.
    fn needs_watch(&self) -> bool {
        self.size.is_some()
            && self
                .options
                .is_some_and(|options| options.hide_in_full_screen)
    }
}

#[derive(Debug, Default)]
pub struct Island(Mutex<State>);

impl Island {
    fn lock(&self) -> MutexGuard<'_, State> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

/// What the user can choose to press with the space bar to ask on the island.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum AskKey {
    CtrlShift,
    Alt,
    CtrlAlt,
}

/// What became of the user's choice.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum AskKeyState {
    Off,
    Held,
    /// Another program has it.
    Taken,
    /// Phoenix cannot take a key on this system yet.
    #[cfg_attr(windows, allow(dead_code))]
    Unsupported,
}

/// How the key was pressed: a short press is to write, a held one to speak.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(not(windows), allow(dead_code))]
pub enum AskKeyPress {
    Short,
    Held,
    LetGo,
}

#[cfg(windows)]
impl From<phoenix_platform::Press> for AskKeyPress {
    fn from(press: phoenix_platform::Press) -> Self {
        match press {
            phoenix_platform::Press::Short => Self::Short,
            phoenix_platform::Press::Held => Self::Held,
            phoenix_platform::Press::LetGo => Self::LetGo,
        }
    }
}

/// The key that calls the island, and the page that is told of it.
#[derive(Default)]
pub struct Asking {
    #[cfg(windows)]
    key: Mutex<Option<(AskKey, phoenix_platform::GlobalKey)>>,
    tell: Mutex<Option<Channel<AskKeyPress>>>,
}

fn lock<T>(held: &Mutex<T>) -> MutexGuard<'_, T> {
    held.lock().unwrap_or_else(PoisonError::into_inner)
}

/// Takes what the user chose and only then lets go of the one before, which
/// stays when another program has the new one.
#[cfg(windows)]
fn exchange<K: PartialEq + Copy, H>(
    held: &mut Option<(K, H)>,
    wanted: Option<K>,
    take: impl FnOnce(K) -> Option<H>,
) -> AskKeyState {
    let Some(wanted) = wanted else {
        *held = None;
        return AskKeyState::Off;
    };
    if held.as_ref().is_some_and(|(key, _)| *key == wanted) {
        return AskKeyState::Held;
    }
    match take(wanted) {
        Some(taken) => {
            *held = Some((wanted, taken));
            AskKeyState::Held
        }
        None => AskKeyState::Taken,
    }
}

/// Takes the key the user chose in place of the one before; `None` takes
/// none. Called by the main window, as `set_island` is.
#[tauri::command]
pub async fn set_ask_key(app: AppHandle, key: Option<AskKey>) -> AskKeyState {
    #[cfg(windows)]
    {
        use phoenix_platform::{Combination, GlobalKey};
        let asking = app.state::<Asking>();
        let handle = app.clone();
        exchange(&mut lock(&asking.key), key, |key| {
            let combination = match key {
                AskKey::CtrlShift => Combination::CTRL_SHIFT_SPACE,
                AskKey::Alt => Combination::ALT_SPACE,
                AskKey::CtrlAlt => Combination::CTRL_ALT_SPACE,
            };
            GlobalKey::watch_presses(combination, move |press| {
                if let Some(page) = &*lock(&handle.state::<Asking>().tell) {
                    let _ = page.send(press.into());
                }
            })
        })
    }
    #[cfg(not(windows))]
    {
        let _ = app;
        if key.is_some() {
            AskKeyState::Unsupported
        } else {
            AskKeyState::Off
        }
    }
}

/// The key that switches the microphone off and on.
#[derive(Default)]
pub struct MicrophoneKey(
    #[cfg(windows)] Mutex<Option<(AskKey, phoenix_platform::GlobalKey)>>,
    Mutex<Option<Channel<()>>>,
);

/// Takes the key the user chose for the microphone, pressed with F9 instead
/// of the space bar; `tell` hears of each press. Called by the main window,
/// which keeps whether the microphone is on.
#[tauri::command]
pub async fn set_microphone_key(
    app: AppHandle,
    key: Option<AskKey>,
    tell: Channel<()>,
) -> AskKeyState {
    #[cfg(windows)]
    {
        use phoenix_platform::{Combination, GlobalKey};
        let kept = app.state::<MicrophoneKey>();
        *lock(&kept.1) = Some(tell);
        let handle = app.clone();
        exchange(&mut lock(&kept.0), key, |key| {
            let combination = match key {
                AskKey::CtrlShift => Combination::CTRL_SHIFT_F9,
                AskKey::Alt => Combination::ALT_F9,
                AskKey::CtrlAlt => Combination::CTRL_ALT_F9,
            };
            GlobalKey::watch(combination, move || {
                if let Some(page) = &*lock(&handle.state::<MicrophoneKey>().1) {
                    let _ = page.send(());
                }
            })
        })
    }
    #[cfg(not(windows))]
    {
        *lock(&app.state::<MicrophoneKey>().0) = Some(tell);
        if key.is_some() {
            AskKeyState::Unsupported
        } else {
            AskKeyState::Off
        }
    }
}

/// The island's page is told on `tell` how the user presses the key.
#[tauri::command]
pub fn hear_ask_key(asking: tauri::State<'_, Asking>, tell: Channel<AskKeyPress>) {
    *lock(&asking.tell) = Some(tell);
}

/// Opens the island as the user wants it, or closes it. Called by the main
/// window at its start and whenever the settings change.
#[tauri::command]
pub async fn set_island(app: AppHandle, options: Option<Options>) -> Result<(), String> {
    let main_in_front = app
        .get_window(MAIN_WINDOW)
        .is_some_and(|main| is_in_front(&main));
    let before = {
        let island = app.state::<Island>();
        let mut state = island.lock();
        state.main_in_front = main_in_front;
        std::mem::replace(&mut state.options, options)
    };
    let window = app.get_webview_window(ISLAND_WINDOW);
    match (options, window) {
        (None, Some(window)) => {
            let island = app.state::<Island>();
            let mut state = island.lock();
            state.size = None;
            state.called = false;
            state.asking = false;
            state.has_keys = false;
            drop(state);
            window.destroy().map_err(|error| error.to_string())
        }
        (None, None) => Ok(()),
        (Some(options), Some(window)) => {
            if before.is_some_and(|before| before.hide_from_capture != options.hide_from_capture) {
                window
                    .set_content_protected(options.hide_from_capture)
                    .map_err(|error| error.to_string())?;
            }
            apply_soon(&app);
            Ok(())
        }
        (Some(options), None) => open(&app, options).map_err(|error| error.to_string()),
    }
}

/// The island's page says how much room it needs; `None` when there is
/// nothing to show. While it was called, it stands before anything else, and
/// has the user's keys if they ask something on it. Not `async`, so that the calls are taken
/// in the order the page made them.
#[tauri::command]
pub fn place_island(
    app: AppHandle,
    size: Option<Size>,
    attention: Attention,
) -> Result<(), String> {
    let watch = {
        let island = app.state::<Island>();
        let mut state = island.lock();
        state.size = size.and_then(Size::bounded);
        state.called = attention == Attention::Called;
        state.asking = attention == Attention::Asking && state.size.is_some();
        let start = state.needs_watch() && !state.watching;
        state.watching |= start;
        start
    };
    if watch {
        // Looked at once before the window appears over a film.
        app.state::<Island>().lock().screen_taken = phoenix_platform::is_screen_taken();
        let app = app.clone();
        thread::spawn(move || watch_the_screen(&app));
    }
    apply(&app).map_err(|error| error.to_string())
}

/// Brings Phoenix's own window forward.
#[tauri::command]
pub fn show_main_window(app: AppHandle) {
    crate::tray::show_main_window(&app);
}

/// Phoenix's own window came to the front or went behind another.
pub fn main_window_focused(app: &AppHandle, focused: bool) {
    app.state::<Island>().lock().main_in_front = focused;
    let _ = apply(app);
}

fn open(app: &AppHandle, options: Options) -> tauri::Result<()> {
    WebviewWindowBuilder::new(app, ISLAND_WINDOW, WebviewUrl::App(PAGE.into()))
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
        .content_protected(options.hide_from_capture)
        .inner_size(LARGEST.width, LARGEST.height)
        .build()?;
    Ok(())
}

/// The same as `apply`, from any thread.
fn apply_soon(app: &AppHandle) {
    let handle = app.clone();
    let _ = app.run_on_main_thread(move || {
        let _ = apply(&handle);
    });
}

/// Makes the window what the state says now. Only the main thread does it:
/// two threads could each act on a state of their own time, and the older one
/// would show again what the newer one had hidden.
fn apply(app: &AppHandle) -> tauri::Result<()> {
    let (shown, screen) = {
        let island = app.state::<Island>();
        let state = island.lock();
        (state.shown(), state.options.map(|options| options.screen))
    };
    let Some(window) = app.get_webview_window(ISLAND_WINDOW) else {
        return Ok(());
    };
    match (shown, screen) {
        (Some(size), Some(screen)) => {
            place(&window, size, screen)?;
            turn_keys(app, &window)
        }
        _ => {
            // Before it goes: the system would pick a window by itself.
            turn_keys(app, &window)?;
            #[cfg(windows)]
            {
                app.state::<Island>().lock().part = None;
            }
            hide(&window)
        }
    }
}

/// Hands the user's keys to the island when they begin to ask on it, and back
/// to where they were when they are done. Whoever clicked into another window
/// meanwhile stays there.
#[cfg(windows)]
fn turn_keys(app: &AppHandle, window: &WebviewWindow) -> tauri::Result<()> {
    let handle = window.hwnd()?.0 as isize;
    let front = phoenix_platform::in_front();
    let (asking, came_from) = {
        let island = app.state::<Island>();
        let mut state = island.lock();
        if state.asking == state.has_keys {
            return Ok(());
        }
        state.has_keys = state.asking;
        if state.asking {
            state.came_from = front.filter(|front| *front != handle);
        }
        (state.asking, state.came_from)
    };
    phoenix_platform::let_take_focus(handle, asking)?;
    let next = if asking {
        Some(handle)
    } else {
        came_from.filter(|_| front == Some(handle))
    };
    if let Some(next) = next {
        // Refused, the user still gets there with a click. This thread draws
        // every window of Phoenix, so it waits for no other program.
        phoenix_platform::hand_keys_to(next);
    }
    if asking {
        // They would stay with the window's frame, where nobody can write.
        let page: &Webview = window.as_ref();
        page.set_focus()?;
    }
    Ok(())
}

#[cfg(not(windows))]
fn turn_keys(app: &AppHandle, window: &WebviewWindow) -> tauri::Result<()> {
    let asking = {
        let island = app.state::<Island>();
        let mut state = island.lock();
        if state.asking == state.has_keys {
            return Ok(());
        }
        state.has_keys = state.asking;
        state.asking
    };
    window.set_focusable(asking)?;
    if asking {
        window.set_focus()?;
        let page: &Webview = window.as_ref();
        page.set_focus()?;
    }
    Ok(())
}

fn place(window: &WebviewWindow, size: Size, screen: Screen) -> tauri::Result<()> {
    if let Some(monitor) = monitor(window, screen)? {
        let area = (*monitor.position(), monitor.size().width);
        fit(window, size, area, monitor.scale_factor())?;
    }
    if !window.is_visible()? {
        show(window)?;
    }
    Ok(())
}

/// Asked of the system itself: the window library says no while the page in
/// the window has the focus, which is nearly always.
#[cfg(windows)]
fn is_in_front(window: &Window) -> bool {
    window
        .hwnd()
        .is_ok_and(|handle| phoenix_platform::is_in_front(handle.0 as isize))
}

#[cfg(not(windows))]
fn is_in_front(window: &Window) -> bool {
    window.is_focused().unwrap_or(false)
}

/// Asked of the system itself: the window library keeps the focus away only
/// the first time it shows a window, and would hand it to the island each
/// time after that.
#[cfg(windows)]
fn show(window: &WebviewWindow) -> tauri::Result<()> {
    Ok(phoenix_platform::show_in_front(window.hwnd()?.0 as isize)?)
}

/// The library does not know that `show` showed the window, and would not
/// hide it.
#[cfg(windows)]
fn hide(window: &WebviewWindow) -> tauri::Result<()> {
    Ok(phoenix_platform::hide_window(window.hwnd()?.0 as isize)?)
}

#[cfg(not(windows))]
fn show(window: &WebviewWindow) -> tauri::Result<()> {
    window.show()?;
    // Some systems put a window that is shown again behind the others.
    window.set_always_on_top(true)
}

#[cfg(not(windows))]
fn hide(window: &WebviewWindow) -> tauri::Result<()> {
    window.hide()
}

/// Gives the island `size` at the top of a screen. The window itself always
/// stays as large as the design's space and lets clicks through beside the
/// island: a window that changes its size is drawn a moment later than it
/// moves, which shows as a flicker at every step of the agents.
#[cfg(windows)]
fn fit(
    window: &WebviewWindow,
    size: Size,
    screen: (PhysicalPosition<i32>, u32),
    scale: f64,
) -> tauri::Result<()> {
    let place = top_centre(screen, LARGEST.width, scale);
    if window.outer_position()? != place {
        window.set_position(place)?;
    }
    let room = LogicalSize::new(LARGEST.width, LARGEST.height).to_physical::<u32>(scale);
    if window.inner_size()? != room {
        window.set_size(room)?;
    }
    let app = window.app_handle();
    let start = {
        let island = app.state::<Island>();
        let mut state = island.lock();
        state.part = Some(part(place, size, scale));
        !std::mem::replace(&mut state.following, true)
    };
    if start {
        phoenix_platform::let_clicks_through(window.hwnd()?.0 as isize, true)?;
        let app = app.clone();
        thread::spawn(move || follow_the_pointer(&app));
    }
    Ok(())
}

/// Takes clicks only while the pointer is on the island, until it is hidden.
#[cfg(windows)]
fn follow_the_pointer(app: &AppHandle) {
    let mut was_on = false;
    loop {
        let part = {
            let island = app.state::<Island>();
            let mut state = island.lock();
            let Some(part) = state.part else {
                state.following = false;
                return;
            };
            part
        };
        // Asked of the system itself: the window library would ask the main
        // thread, which may be the one that waits.
        let is_on = phoenix_platform::pointer()
            .is_some_and(|(x, y)| part.holds(f64::from(x), f64::from(y)));
        if is_on != was_on {
            was_on = is_on;
            let handle = app.clone();
            let _ = app.run_on_main_thread(move || {
                if let Some(Ok(window)) = handle
                    .get_webview_window(ISLAND_WINDOW)
                    .map(|window| window.hwnd())
                {
                    let _ = phoenix_platform::let_clicks_through(window.0 as isize, !is_on);
                }
            });
        }
        thread::sleep(FOLLOW_EVERY);
    }
}

#[cfg(not(windows))]
fn fit(
    window: &WebviewWindow,
    size: Size,
    screen: (PhysicalPosition<i32>, u32),
    scale: f64,
) -> tauri::Result<()> {
    window.set_size(LogicalSize::new(size.width, size.height))?;
    window.set_position(top_centre(screen, size.width, scale))
}

/// A part of the screen in physical pixels.
#[cfg(windows)]
#[derive(Debug, Clone, Copy, PartialEq)]
struct Part {
    left: f64,
    top: f64,
    right: f64,
    bottom: f64,
}

#[cfg(windows)]
impl Part {
    fn holds(self, x: f64, y: f64) -> bool {
        (self.left..self.right).contains(&x) && (self.top..self.bottom).contains(&y)
    }
}

/// Where the page draws an island of `size`: in the middle of the top edge
/// of its window, which stands at `place`.
#[cfg(windows)]
fn part(place: PhysicalPosition<i32>, size: Size, scale: f64) -> Part {
    let left = f64::from(place.x) + (LARGEST.width - size.width) / 2.0 * scale;
    let top = f64::from(place.y);
    Part {
        left,
        top,
        right: left + size.width * scale,
        bottom: top + size.height * scale,
    }
}

fn monitor(window: &WebviewWindow, screen: Screen) -> tauri::Result<Option<Monitor>> {
    if screen == Screen::Pointer {
        let pointer = window.cursor_position()?;
        if let Some(monitor) = window.monitor_from_point(pointer.x, pointer.y)? {
            return Ok(Some(monitor));
        }
    }
    screens::usual(window.app_handle())
}

/// The place of a window `width` wide in the middle of a screen's top edge.
fn top_centre(
    (origin, screen_width): (PhysicalPosition<i32>, u32),
    width: f64,
    scale: f64,
) -> PhysicalPosition<i32> {
    let free = f64::from(screen_width) - width * scale;
    #[allow(clippy::cast_possible_truncation)]
    let left = (free / 2.0).round() as i32;
    PhysicalPosition::new(origin.x + left, origin.y)
}

/// Looks for a full screen app until the island has nothing to show.
fn watch_the_screen(app: &AppHandle) {
    loop {
        thread::sleep(LOOK_EVERY);
        let taken = phoenix_platform::is_screen_taken();
        let changed = {
            let island = app.state::<Island>();
            let mut state = island.lock();
            if !state.needs_watch() {
                state.watching = false;
                return;
            }
            std::mem::replace(&mut state.screen_taken, taken) != taken
        };
        if changed {
            apply_soon(app);
        }
    }
}

/// Whether `label` is the window whose focus hides the island.
pub fn is_main(label: &str) -> bool {
    label == MAIN_WINDOW
}

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(windows)]
    #[test]
    fn key_that_cannot_be_had_leaves_the_one_before() {
        let mut held = None;
        let has = |held: &Option<(u8, &'static str)>| held.map(|(_, key)| key);
        assert_eq!(
            exchange(&mut held, Some(1), |_| Some("ilk")),
            AskKeyState::Held
        );
        assert_eq!(exchange(&mut held, Some(2), |_| None), AskKeyState::Taken);
        assert_eq!(has(&held), Some("ilk"));
        // It is not taken a second time: it is held already.
        let again = exchange(&mut held, Some(1), |_| panic!("it is held"));
        assert_eq!(again, AskKeyState::Held);
        assert_eq!(
            exchange(&mut held, Some(2), |_| Some("yeni")),
            AskKeyState::Held
        );
        assert_eq!(has(&held), Some("yeni"));
        assert_eq!(exchange(&mut held, None, |_| None), AskKeyState::Off);
        assert_eq!(has(&held), None);
    }

    const SIZE: Size = Size {
        width: 290.0,
        height: 50.0,
    };
    const OPTIONS: Options = Options {
        screen: Screen::Primary,
        hide_from_capture: true,
        hide_in_full_screen: true,
    };

    fn state() -> State {
        State {
            options: Some(OPTIONS),
            size: Some(SIZE),
            ..State::default()
        }
    }

    #[test]
    fn stands_while_there_is_something_to_show() {
        assert_eq!(state().shown(), Some(SIZE));
        assert_eq!(
            State {
                size: None,
                ..state()
            }
            .shown(),
            None
        );
    }

    #[test]
    fn is_gone_while_the_user_does_not_want_it() {
        let unwanted = State {
            options: None,
            ..state()
        };
        assert_eq!(unwanted.shown(), None);
        assert!(!unwanted.needs_watch());
    }

    #[test]
    fn leaves_the_screen_to_phoenix_itself() {
        let in_front = State {
            main_in_front: true,
            ..state()
        };
        assert_eq!(in_front.shown(), None);
    }

    #[test]
    fn leaves_the_screen_to_a_film_unless_told_otherwise() {
        let film = State {
            screen_taken: true,
            ..state()
        };
        assert_eq!(film.shown(), None);

        let over_films = Options {
            hide_in_full_screen: false,
            ..OPTIONS
        };
        let over = State {
            options: Some(over_films),
            ..film
        };
        assert_eq!(over.shown(), Some(SIZE));
        assert!(!over.needs_watch());
    }

    #[test]
    fn stands_before_everything_while_the_user_speaks_to_it_or_asks_on_it() {
        let asking = State {
            asking: true,
            main_in_front: true,
            screen_taken: true,
            ..state()
        };
        assert_eq!(asking.shown(), Some(SIZE));
        let called = State {
            asking: false,
            called: true,
            ..asking
        };
        assert_eq!(called.shown(), Some(SIZE));
        assert_eq!(
            State {
                options: None,
                ..called
            }
            .shown(),
            None
        );
    }

    #[test]
    fn the_screen_is_looked_at_only_while_the_island_has_something_to_show() {
        assert!(state().needs_watch());
        assert!(
            !State {
                size: None,
                ..state()
            }
            .needs_watch()
        );
    }

    #[test]
    fn the_page_cannot_ask_for_more_than_the_designs_space() {
        let size = |width, height| Size { width, height }.bounded();
        assert_eq!(size(5000.0, 5000.0), Some(LARGEST));
        assert_eq!(size(290.0, 50.0), Some(SIZE));
        for (width, height) in [
            (0.0, 50.0),
            (-3.0, 50.0),
            (290.0, f64::NAN),
            (f64::INFINITY, 50.0),
        ] {
            assert_eq!(size(width, height), None, "{width} x {height}");
        }
    }

    #[cfg(windows)]
    #[test]
    fn takes_clicks_only_where_the_island_is_drawn() {
        let size = Size {
            width: 320.0,
            height: 78.0,
        };
        // The window of a screen left of the first one, at 125 %.
        let part = part(PhysicalPosition::new(-1410, -200), size, 1.25);

        // 250 beside the island, which is 400 wide and 97.5 high.
        assert!(part.holds(-1160.0, -200.0));
        assert!(part.holds(-761.0, -103.0));
        for (x, y) in [
            (-1161.0, -200.0),
            (-760.0, -200.0),
            (-1000.0, -201.0),
            (-1000.0, -102.0),
        ] {
            assert!(!part.holds(x, y), "{x}, {y}");
        }
    }

    #[test]
    fn stands_in_the_middle_of_the_top_edge_of_its_screen() {
        let at = |x, y, screen_width, width, scale| {
            let place = top_centre((PhysicalPosition::new(x, y), screen_width), width, scale);
            (place.x, place.y)
        };
        assert_eq!(at(0, 0, 1920, 320.0, 1.0), (800, 0));
        assert_eq!(at(0, 0, 3840, 320.0, 2.0), (1600, 0));
        // A second screen to the left of and above the first.
        assert_eq!(at(-1920, -200, 1920, 320.0, 1.0), (-1120, -200));
    }
}
