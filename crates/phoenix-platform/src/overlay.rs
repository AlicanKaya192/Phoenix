//! A window that stands over the others without getting in their way: it lets
//! clicks through and takes the focus only while the user is to write in it.
//!
//! Each function takes a window handle (`HWND`); one that is no window is an
//! error.

use std::io;
use windows_sys::Win32::Foundation::{HWND, POINT};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    GWL_EXSTYLE, GetCursorPos, GetForegroundWindow, GetWindowLongPtrW, HWND_TOPMOST, LWA_ALPHA,
    SET_WINDOW_POS_FLAGS, SWP_HIDEWINDOW, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER,
    SWP_SHOWWINDOW, SetLayeredWindowAttributes, SetWindowLongPtrW, SetWindowPos, WINDOW_EX_STYLE,
    WS_EX_LAYERED, WS_EX_NOACTIVATE, WS_EX_TRANSPARENT,
};

const OPAQUE: u8 = u8::MAX;

/// Whether clicks go to what lies behind `window`, as if it were not there.
/// How it looks stays the same.
pub fn let_clicks_through(window: isize, through: bool) -> io::Result<()> {
    // Clicks pass only a layered window. It stays one: a window that turns
    // into one is drawn anew.
    let before = style(window)?;
    set_style(window, WS_EX_TRANSPARENT, through, WS_EX_LAYERED)?;
    if before & WS_EX_LAYERED as isize != 0 {
        return Ok(());
    }
    // SAFETY: the call takes no pointer but the handle, which the system
    // checks. Without it a new layered window shows nothing at all.
    #[allow(unsafe_code)]
    let done = unsafe { SetLayeredWindowAttributes(window as HWND, 0, OPAQUE, LWA_ALPHA) };
    if done == 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(())
}

/// Whether a click on `window` gives it the user's keys. Its place, its look
/// and who has the keys now stay the same.
pub fn let_take_focus(window: isize, takes: bool) -> io::Result<()> {
    set_style(window, WS_EX_NOACTIVATE, !takes, 0)
}

fn style(window: isize) -> io::Result<isize> {
    // SAFETY: the call takes no pointer but the handle, which the system
    // checks.
    #[allow(unsafe_code)]
    let style = unsafe { GetWindowLongPtrW(window as HWND, GWL_EXSTYLE) };
    if style == 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(style)
}

/// Gives or takes one style, and gives the ones that are `always` there.
fn set_style(
    window: isize,
    one: WINDOW_EX_STYLE,
    on: bool,
    always: WINDOW_EX_STYLE,
) -> io::Result<()> {
    let before = style(window)?;
    let after = (before & !(one as isize)) | always as isize | if on { one as isize } else { 0 };
    if after == before {
        return Ok(());
    }
    // SAFETY: as above; the values are styles the system knows.
    #[allow(unsafe_code)]
    let done = unsafe { SetWindowLongPtrW(window as HWND, GWL_EXSTYLE, after) };
    if done == 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(())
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

/// The window the user works in now; `None` for a moment between two.
pub fn in_front() -> Option<isize> {
    // SAFETY: the call takes nothing and gives a handle or null.
    #[allow(unsafe_code)]
    let front = unsafe { GetForegroundWindow() };
    (!front.is_null()).then_some(front as isize)
}

/// Whether the user works in `window` now.
pub fn is_in_front(window: isize) -> bool {
    in_front() == Some(window)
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
    fn may_take_the_keys_or_not_and_stays_as_it_was_otherwise() {
        with_window(|window| {
            let window = window as isize;
            let_clicks_through(window, true).expect("changed");
            let before = style(window).expect("it is there");

            for takes in [false, true, true, false] {
                let_take_focus(window, takes).expect("changed");
                let refuses = if takes { 0 } else { WS_EX_NOACTIVATE as isize };
                assert_eq!(style(window).expect("it is there"), before | refuses);
            }
        });
    }

    #[test]
    fn what_is_no_window_is_an_error() {
        assert!(let_clicks_through(0, true).is_err());
        assert!(let_take_focus(0, true).is_err());
        assert!(show_in_front(0).is_err());
        assert!(hide_window(0).is_err());
        assert!(!is_in_front(0));
    }
}
