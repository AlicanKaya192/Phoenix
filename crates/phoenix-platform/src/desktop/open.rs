//! The windows a user sees on the desktop.

use super::TruePixels;
use super::input::touch;
use std::ffi::{OsString, c_void};
use std::io;
use std::os::windows::ffi::OsStringExt;
use std::path::{Path, PathBuf};
use std::ptr;
use std::thread;
use std::time::{Duration, Instant};
use windows_sys::Win32::Foundation::{CloseHandle, HWND, LPARAM, POINT, RECT};
use windows_sys::Win32::Graphics::Dwm::{DWMWA_CLOAKED, DwmGetWindowAttribute};
use windows_sys::Win32::System::Threading::{
    OpenProcess, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION, QueryFullProcessImageNameW,
};
use windows_sys::Win32::UI::Shell::ShellExecuteW;
use windows_sys::Win32::UI::WindowsAndMessaging::{
    EnumChildWindows, EnumWindows, GA_ROOT, GUITHREADINFO, GWL_EXSTYLE, GetAncestor,
    GetForegroundWindow, GetGUIThreadInfo, GetWindowLongPtrW, GetWindowRect, GetWindowTextW,
    GetWindowThreadProcessId, IsIconic, IsWindowVisible, SW_RESTORE, SW_SHOWNORMAL,
    SetForegroundWindow, ShowWindowAsync, WS_EX_TOOLWINDOW, WindowFromPoint,
};
use windows_sys::core::BOOL;

const GO_ON: BOOL = 1;
/// The system shows the windows of its newer apps inside those of this one.
const FRAME: &str = "ApplicationFrameHost";
const LONGEST_TITLE: usize = 512;
const LONGEST_PATH: usize = 32_768;
/// A program that works takes them at once; one that hangs is not waited for.
const TAKES_KEYS_WITHIN: Duration = Duration::from_millis(400);
const BETWEEN_LOOKS: Duration = Duration::from_millis(5);

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OpenWindow {
    pub handle: isize,
    pub title: String,
    /// The program it belongs to, by its full path.
    pub program: PathBuf,
}

/// A part of the screen.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Area {
    pub left: i32,
    pub top: i32,
    pub width: u32,
    pub height: u32,
}

impl Area {
    pub(super) fn holds(&self, x: i32, y: i32) -> bool {
        let inside = |at: i32, from: i32, length: u32| {
            let along = i64::from(at) - i64::from(from);
            (0..i64::from(length)).contains(&along)
        };
        inside(x, self.left, self.width) && inside(y, self.top, self.height)
    }

    /// Whether they have a part of the screen in common.
    pub(super) fn touches(&self, other: &Self) -> bool {
        let meet = |a: i32, long: u32, b: i32, wide: u32| {
            let (a, b) = (i64::from(a), i64::from(b));
            a < b + i64::from(wide) && b < a + i64::from(long)
        };
        meet(self.left, self.width, other.left, other.width)
            && meet(self.top, self.height, other.top, other.height)
    }

    /// `None` when it holds nothing.
    pub(super) fn of(place: &RECT) -> Option<Self> {
        let length = |from: i32, to: i32| {
            (i64::from(to) - i64::from(from))
                .try_into()
                .ok()
                .filter(|length| *length > 0)
        };
        Some(Self {
            left: place.left,
            top: place.top,
            width: length(place.left, place.right)?,
            height: length(place.top, place.bottom)?,
        })
    }
}

/// The windows with a title that stand on the desktop, front to back. One
/// whose program the system does not name is left out: nobody could say
/// what it is.
pub fn open_windows() -> Vec<OpenWindow> {
    let mut handles: Vec<isize> = Vec::new();
    // SAFETY: the system calls `collect` before `EnumWindows` returns, with
    // the pointer to `handles`, which lives until then and is used by
    // nobody else meanwhile.
    #[allow(unsafe_code)]
    unsafe {
        EnumWindows(Some(collect), &raw mut handles as LPARAM)
    };
    handles
        .into_iter()
        .filter(|window| stands_on_the_desktop(*window))
        .filter_map(described)
        .collect()
}

#[allow(unsafe_code)]
unsafe extern "system" fn collect(window: HWND, handles: LPARAM) -> BOOL {
    // SAFETY: `open_windows` passes a pointer to a `Vec<isize>` of its own.
    let handles = unsafe { &mut *(handles as *mut Vec<isize>) };
    handles.push(window as isize);
    GO_ON
}

fn stands_on_the_desktop(window: isize) -> bool {
    let window = window as HWND;
    let mut cloaked: u32 = 0;
    // SAFETY: each call only asks about a handle, which the system checks;
    // `cloaked` is a valid place of the size that is given.
    #[allow(unsafe_code)]
    unsafe {
        DwmGetWindowAttribute(
            window,
            DWMWA_CLOAKED as u32,
            (&raw mut cloaked).cast::<c_void>(),
            size_of::<u32>() as u32,
        );
        IsWindowVisible(window) != 0
            // One of another virtual desktop, or an app that is put to sleep.
            && cloaked == 0
            && GetWindowLongPtrW(window, GWL_EXSTYLE) & WS_EX_TOOLWINDOW as isize == 0
    }
}

fn described(handle: isize) -> Option<OpenWindow> {
    let title = title_of(handle);
    let program = program_of(handle)?;
    (!title.trim().is_empty()).then_some(OpenWindow {
        handle,
        title,
        program,
    })
}

fn title_of(window: isize) -> String {
    let mut title = [0_u16; LONGEST_TITLE];
    // SAFETY: the place that is written is as long as is said.
    #[allow(unsafe_code)]
    let length =
        unsafe { GetWindowTextW(window as HWND, title.as_mut_ptr(), LONGEST_TITLE as i32) };
    String::from_utf16_lossy(&title[..usize::try_from(length).unwrap_or(0)])
}

/// The program the user would say it is: of a frame, the one inside.
fn program_of(window: isize) -> Option<PathBuf> {
    let program = own_program_of(window)?;
    if !is_frame(&program) {
        return Some(program);
    }
    let mut inside: Vec<isize> = Vec::new();
    // SAFETY: as in `open_windows`.
    #[allow(unsafe_code)]
    unsafe {
        EnumChildWindows(window as HWND, Some(collect), &raw mut inside as LPARAM)
    };
    let app = inside
        .into_iter()
        .filter_map(own_program_of)
        .find(|program| !is_frame(program));
    // An app that is just starting is not in its frame yet.
    Some(app.unwrap_or(program))
}

fn is_frame(program: &Path) -> bool {
    program
        .file_stem()
        .is_some_and(|name| name.eq_ignore_ascii_case(FRAME))
}

fn own_program_of(window: isize) -> Option<PathBuf> {
    let mut process = 0;
    // SAFETY: the place written to is valid; an old handle leaves it as it is.
    #[allow(unsafe_code)]
    unsafe {
        GetWindowThreadProcessId(window as HWND, &raw mut process);
    }
    program_of_process(process)
}

/// The full path of what runs as `process`.
pub(crate) fn program_of_process(process: u32) -> Option<PathBuf> {
    let mut path = vec![0_u16; LONGEST_PATH];
    let mut length = LONGEST_PATH as u32;
    // SAFETY: every place that is written is valid and as long as is said;
    // the handle that is opened is closed here.
    #[allow(unsafe_code)]
    let told = unsafe {
        let process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, process);
        if process.is_null() {
            return None;
        }
        let told = QueryFullProcessImageNameW(
            process,
            PROCESS_NAME_WIN32,
            path.as_mut_ptr(),
            &raw mut length,
        );
        CloseHandle(process);
        told
    };
    (told != 0).then(|| PathBuf::from(OsString::from_wide(&path[..length as usize])))
}

/// Starts a program by the name the system knows it by, as the user would.
pub fn start(program: &str) -> io::Result<()> {
    execute(program, None)
}

/// The same with one thing to open. The caller answers for what stands in it.
pub fn start_with(program: &str, argument: &str) -> io::Result<()> {
    execute(program, Some(argument))
}

fn execute(program: &str, argument: Option<&str>) -> io::Result<()> {
    let wide = |text: &str| -> Vec<u16> { text.encode_utf16().chain([0]).collect() };
    let (program, argument) = (wide(program), argument.map(wide));
    // SAFETY: both texts end in a zero and outlive the call; the rest may be
    // missing.
    #[allow(unsafe_code)]
    let told = unsafe {
        ShellExecuteW(
            ptr::null_mut(),
            ptr::null(),
            program.as_ptr(),
            argument.as_ref().map_or(ptr::null(), |it| it.as_ptr()),
            ptr::null(),
            SW_SHOWNORMAL,
        )
    };
    // The system says no with a small number.
    if told as usize > 32 {
        Ok(())
    } else {
        Err(io::Error::other("the program did not start"))
    }
}

/// Where the window is; `None` when it is gone or put away.
pub fn area_of(window: isize) -> Option<Area> {
    let _pixels = TruePixels::on_this_thread();
    let window = window as HWND;
    let mut edges = RECT::default();
    // SAFETY: `edges` is a valid place for the one value that is written.
    #[allow(unsafe_code)]
    let told = unsafe { IsIconic(window) == 0 && GetWindowRect(window, &raw mut edges) != 0 };
    told.then(|| Area::of(&edges)).flatten()
}

/// The whole window that a click at the point would reach.
pub fn window_at(x: i32, y: i32) -> Option<isize> {
    let _pixels = TruePixels::on_this_thread();
    // SAFETY: both calls take values only and give a handle or null.
    #[allow(unsafe_code)]
    let window = unsafe { GetAncestor(WindowFromPoint(POINT { x, y }), GA_ROOT) };
    (!window.is_null()).then_some(window as isize)
}

/// Has the user's keys go to `window`, and waits for nobody.
///
/// The system lets only the program hand them on that the user touched last;
/// a movement of the pointer by nothing makes that this one. The other way,
/// joining the keys of the program in front with one's own
/// (`AttachThreadInput`), is never to be used: when either of the two waits,
/// both hang, and with them every program that is joined to one of them, up
/// to the whole desktop.
pub fn hand_keys_to(window: isize) {
    let target = window as HWND;
    // SAFETY: the calls take handles, which the system checks, and none of
    // them waits for the program the window belongs to.
    #[allow(unsafe_code)]
    unsafe {
        if IsIconic(target) != 0 {
            ShowWindowAsync(target, SW_RESTORE);
        }
        if GetForegroundWindow() == target {
            return;
        }
        SetForegroundWindow(target);
        if GetForegroundWindow() != target && touch().is_ok() {
            SetForegroundWindow(target);
        }
    }
}

/// The same, and waits a moment for the window to take the keys, so that
/// what is typed next goes there.
pub fn bring_to_front(window: isize) -> io::Result<()> {
    hand_keys_to(window);
    let since = Instant::now();
    while !has_keys(window) {
        if since.elapsed() > TAKES_KEYS_WITHIN {
            return Err(io::Error::other("the window did not come to the front"));
        }
        thread::sleep(BETWEEN_LOOKS);
    }
    Ok(())
}

/// Whether the window is in front and its program knows it.
fn has_keys(window: isize) -> bool {
    let target = window as HWND;
    let mut state = GUITHREADINFO {
        cbSize: size_of::<GUITHREADINFO>() as u32,
        ..Default::default()
    };
    // SAFETY: `state` says how large it is and is a valid place; the calls
    // only ask the system, not the program.
    #[allow(unsafe_code)]
    unsafe {
        GetForegroundWindow() == target
            && GetGUIThreadInfo(
                GetWindowThreadProcessId(target, ptr::null_mut()),
                &raw mut state,
            ) != 0
            && state.hwndActive == target
    }
}
