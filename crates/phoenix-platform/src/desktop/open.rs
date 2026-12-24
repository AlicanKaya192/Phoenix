//! The windows a user sees on the desktop.

use super::TruePixels;
use std::ffi::{OsString, c_void};
use std::io;
use std::os::windows::ffi::OsStringExt;
use std::path::PathBuf;
use std::ptr;
use windows_sys::Win32::Foundation::{CloseHandle, HWND, LPARAM, POINT, RECT};
use windows_sys::Win32::Graphics::Dwm::{DWMWA_CLOAKED, DwmGetWindowAttribute};
use windows_sys::Win32::System::Threading::{
    AttachThreadInput, GetCurrentThreadId, OpenProcess, PROCESS_NAME_WIN32,
    PROCESS_QUERY_LIMITED_INFORMATION, QueryFullProcessImageNameW,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    BringWindowToTop, EnumWindows, GA_ROOT, GWL_EXSTYLE, GetAncestor, GetForegroundWindow,
    GetWindowLongPtrW, GetWindowRect, GetWindowTextW, GetWindowThreadProcessId, IsIconic,
    IsWindowVisible, SW_RESTORE, SetForegroundWindow, ShowWindow, WS_EX_TOOLWINDOW,
    WindowFromPoint,
};
use windows_sys::core::BOOL;

const GO_ON: BOOL = 1;
const LONGEST_TITLE: usize = 512;
const LONGEST_PATH: usize = 32_768;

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

fn program_of(window: isize) -> Option<PathBuf> {
    let mut process = 0;
    let mut path = vec![0_u16; LONGEST_PATH];
    let mut length = LONGEST_PATH as u32;
    // SAFETY: every place that is written is valid and as long as is said;
    // the handle that is opened is closed here.
    #[allow(unsafe_code)]
    let told = unsafe {
        GetWindowThreadProcessId(window as HWND, &raw mut process);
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

/// Has the user's keys go to `window`. The system lets only the program in
/// front hand that on, so this thread joins that program's for the moment.
pub fn bring_to_front(window: isize) -> io::Result<()> {
    let target = window as HWND;
    // SAFETY: the calls take handles, which the system checks, and thread
    // ids it gave; what is joined is parted again.
    #[allow(unsafe_code)]
    let is_there = unsafe {
        if IsIconic(target) != 0 {
            ShowWindow(target, SW_RESTORE);
        }
        let front = GetForegroundWindow();
        if front != target {
            let own = GetCurrentThreadId();
            let other = GetWindowThreadProcessId(front, ptr::null_mut());
            let joined = other != 0 && other != own && AttachThreadInput(own, other, 1) != 0;
            BringWindowToTop(target);
            SetForegroundWindow(target);
            if joined {
                AttachThreadInput(own, other, 0);
            }
        }
        GetForegroundWindow() == target
    };
    if is_there {
        Ok(())
    } else {
        Err(io::Error::other("the window did not come to the front"))
    }
}
