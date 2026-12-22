//! A window that stands over the others without getting in their way: it lets
//! clicks through and never takes the focus.
//!
//! Each function takes a window handle (`HWND`); one that is no window is an
//! error.

use std::io;
use windows_sys::Win32::Foundation::{HWND, POINT};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    GWL_EXSTYLE, GetCursorPos, GetForegroundWindow, GetWindowLongPtrW, HWND_TOPMOST, LWA_ALPHA,
    SET_WINDOW_POS_FLAGS, SWP_HIDEWINDOW, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER,
    SWP_SHOWWINDOW, SetLayeredWindowAttributes, SetWindowLongPtrW, SetWindowPos, WS_EX_LAYERED,
    WS_EX_TRANSPARENT,
};

const OPAQUE: u8 = u8::MAX;

/// Whether clicks go to what lies behind `window`, as if it were not there.
/// How it looks stays the same.
pub fn let_clicks_through(window: isize, through: bool) -> io::Result<()> {
    let window = window as HWND;
    // SAFETY: the call takes no pointer but the handle, which the system
    // checks.
    #[allow(unsafe_code)]
    let before = unsafe { GetWindowLongPtrW(window, GWL_EXSTYLE) };
    if before == 0 {
        return Err(io::Error::last_os_error());
    }
    // Clicks pass only a layered window. It stays one: a window that turns
    // into one is drawn anew.
    let passing = WS_EX_TRANSPARENT as isize;
    let after = (before & !passing) | WS_EX_LAYERED as isize | if through { passing } else { 0 };
    if after == before {
        return Ok(());
    }
    let becomes_layered = before & WS_EX_LAYERED as isize == 0;
    // SAFETY: as above; the values are styles the system knows.
    #[allow(unsafe_code)]
    let done = unsafe {
        SetWindowLongPtrW(window, GWL_EXSTYLE, after) != 0
            // Without this a new layered window shows nothing at all.
            && (!becomes_layered || SetLayeredWindowAttributes(window, 0, OPAQUE, LWA_ALPHA) != 0)
    };
    if done {
        Ok(())
    } else {
        Err(io::Error::last_os_error())
    }
}

/// Shows `window` over all others and leaves the focus where it is.
pub fn show_in_front(window: isize) -> io::Result<()> {
    change(window, SWP_SHOWWINDOW)
}

pub fn hide_window(window: isize) -> io::Result<()> {
    change(window, SWP_HIDEWINDOW | SWP_NOZORDER)
}

/// Where the pointer is on the screen, in physical pixels; `None` while the
/// system does not say, such as on its lock screen.
pub fn pointer() -> Option<(i32, i32)> {
    let mut at = POINT::default();
    // SAFETY: `at` is a valid place for the one value the call writes.
    #[allow(unsafe_code)]
    let told = unsafe { GetCursorPos(&raw mut at) };
    (told != 0).then_some((at.x, at.y))
}

/// Whether the user works in `window` now.
pub fn is_in_front(window: isize) -> bool {
    // SAFETY: the call takes nothing and gives a handle or null.
    #[allow(unsafe_code)]
    let front = unsafe { GetForegroundWindow() };
    !front.is_null() && front as isize == window
}

fn change(window: isize, flags: SET_WINDOW_POS_FLAGS) -> io::Result<()> {
    let flags = flags | SWP_NOACTIVATE | SWP_NOMOVE | SWP_NOSIZE;
    // SAFETY: the call takes no pointers but the handle, which the system
    // checks.
    #[allow(unsafe_code)]
    let done = unsafe { SetWindowPos(window as *mut _, HWND_TOPMOST, 0, 0, 0, 0, flags) };
    if done == 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::ptr;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::GetActiveWindow;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, DestroyWindow, GetLayeredWindowAttributes, IsWindowVisible, WS_EX_TOPMOST,
        WS_POPUP,
    };

    /// A hidden window of a class every system has, handed to `look`.
    #[allow(unsafe_code)]
    fn with_window<T>(look: impl FnOnce(HWND) -> T) -> T {
        let class: Vec<u16> = "STATIC\0".encode_utf16().collect();
        // SAFETY: the window is made, used and destroyed by this one thread.
        unsafe {
            let window = CreateWindowExW(
                WS_EX_TOPMOST,
                class.as_ptr(),
                ptr::null(),
                WS_POPUP,
                10,
                20,
                200,
                100,
                ptr::null_mut(),
                ptr::null_mut(),
                ptr::null_mut(),
                ptr::null(),
            );
            assert!(!window.is_null());
            let seen = look(window);
            DestroyWindow(window);
            seen
        }
    }

    #[test]
    #[allow(unsafe_code)]
    fn shown_again_and_again_it_never_takes_the_focus() {
        with_window(|window| {
            // SAFETY: both only ask, one about the window made above.
            let state = || unsafe { (IsWindowVisible(window) != 0, GetActiveWindow() == window) };
            for _ in 0..3 {
                show_in_front(window as isize).expect("shown");
                assert_eq!(state(), (true, false));
                assert!(!is_in_front(window as isize));
                hide_window(window as isize).expect("hidden");
                assert_eq!(state(), (false, false));
            }
        });
    }

    #[test]
    #[allow(unsafe_code)]
    fn clicks_pass_or_not_and_it_is_drawn_as_before() {
        with_window(|window| {
            let passes = || {
                let mut alpha = 0;
                // SAFETY: both only ask about the window made above; the one
                // place that is written is valid.
                let style = unsafe {
                    GetLayeredWindowAttributes(
                        window,
                        ptr::null_mut(),
                        &raw mut alpha,
                        ptr::null_mut(),
                    );
                    GetWindowLongPtrW(window, GWL_EXSTYLE)
                };
                (style & WS_EX_TRANSPARENT as isize != 0, alpha)
            };
            for through in [true, false, false, true] {
                let_clicks_through(window as isize, through).expect("changed");
                assert_eq!(passes(), (through, OPAQUE));
            }
        });
    }

    #[test]
    fn what_is_no_window_is_an_error() {
        assert!(let_clicks_through(0, true).is_err());
        assert!(show_in_front(0).is_err());
        assert!(hide_window(0).is_err());
        assert!(!is_in_front(0));
    }
}
