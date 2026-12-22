//! A window that stands over the others without getting in their way: only a
//! part of it is there, and it never takes the focus.
//!
//! Each function takes a window handle (`HWND`); one that is no window is an
//! error.

use std::io;
use windows_sys::Win32::Graphics::Gdi::{CreateRectRgn, DeleteObject, SetWindowRgn};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    GetForegroundWindow, HWND_TOPMOST, SET_WINDOW_POS_FLAGS, SWP_HIDEWINDOW, SWP_NOACTIVATE,
    SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER, SWP_SHOWWINDOW, SetWindowPos,
};

/// A part of a window in its own physical pixels.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Area {
    pub left: i32,
    pub top: i32,
    pub right: i32,
    pub bottom: i32,
}

/// Leaves only `area` of `window`: nothing is drawn beside it, and clicks
/// there go to what lies behind. The window itself neither moves nor changes
/// its size, so what it shows is not drawn anew.
pub fn clip_window(window: isize, area: Area) -> io::Result<()> {
    let Area {
        left,
        top,
        right,
        bottom,
    } = area;
    // SAFETY: the call takes numbers alone and gives a region or null.
    #[allow(unsafe_code)]
    let region = unsafe { CreateRectRgn(left, top, right, bottom) };
    if region.is_null() {
        return Err(io::Error::last_os_error());
    }
    // SAFETY: `region` is the one made above. The system checks `window`,
    // and owns the region once it has taken it.
    #[allow(unsafe_code)]
    let taken = unsafe { SetWindowRgn(window as *mut _, region, 1) };
    if taken != 0 {
        return Ok(());
    }
    let error = io::Error::last_os_error();
    // SAFETY: the system did not take the region, so it is still ours.
    #[allow(unsafe_code)]
    unsafe {
        DeleteObject(region)
    };
    Err(error)
}

/// Shows `window` over all others and leaves the focus where it is.
pub fn show_in_front(window: isize) -> io::Result<()> {
    change(window, SWP_SHOWWINDOW)
}

pub fn hide_window(window: isize) -> io::Result<()> {
    change(window, SWP_HIDEWINDOW | SWP_NOZORDER)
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
    use windows_sys::Win32::Foundation::{HWND, RECT};
    use windows_sys::Win32::Graphics::Gdi::GetWindowRgnBox;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::GetActiveWindow;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, DestroyWindow, GetWindowRect, IsWindowVisible, WS_POPUP,
    };

    const AREA: Area = Area {
        left: 30,
        top: 0,
        right: 170,
        bottom: 40,
    };

    /// A hidden window of a class every system has, handed to `look`.
    #[allow(unsafe_code)]
    fn with_window<T>(look: impl FnOnce(HWND) -> T) -> T {
        let class: Vec<u16> = "STATIC\0".encode_utf16().collect();
        // SAFETY: the window is made, used and destroyed by this one thread.
        unsafe {
            let window = CreateWindowExW(
                0,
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
    fn only_the_area_is_left_and_the_window_stays_as_large_as_it_was() {
        let (area, frame) = with_window(|window| {
            clip_window(window as isize, AREA).expect("the window is clipped");
            let (mut area, mut frame) = (RECT::default(), RECT::default());
            // SAFETY: both write one rectangle, each into its own.
            unsafe {
                GetWindowRgnBox(window, &raw mut area);
                GetWindowRect(window, &raw mut frame);
            }
            (area, frame)
        });

        assert_eq!(
            (area.left, area.top, area.right, area.bottom),
            (30, 0, 170, 40)
        );
        assert_eq!(
            (frame.left, frame.top, frame.right, frame.bottom),
            (10, 20, 210, 120)
        );
    }

    #[test]
    fn what_is_no_window_is_an_error() {
        assert!(clip_window(0, AREA).is_err());
        assert!(show_in_front(0).is_err());
        assert!(hide_window(0).is_err());
        assert!(!is_in_front(0));
    }
}
