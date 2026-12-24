//! A window whose program does nothing any more. It is alone here: the system
//! takes the whole program for one that hangs, its other windows too.
#![cfg(windows)]
#![allow(unsafe_code)]

use phoenix_platform::hidden_fields;
use std::ptr;
use std::time::{Duration, Instant};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DestroyWindow, ES_PASSWORD, WS_EX_NOACTIVATE, WS_POPUP, WS_VISIBLE,
};

#[test]
fn window_that_does_not_answer_is_not_waited_for_long() {
    let class: Vec<u16> = "EDIT\0".encode_utf16().collect();
    // SAFETY: the window is made, used and destroyed by this one thread.
    let window = unsafe {
        CreateWindowExW(
            WS_EX_NOACTIVATE,
            class.as_ptr(),
            ptr::null(),
            WS_POPUP | WS_VISIBLE | ES_PASSWORD.cast_unsigned(),
            40,
            60,
            120,
            30,
            ptr::null_mut(),
            ptr::null_mut(),
            ptr::null_mut(),
            ptr::null(),
        )
    };
    assert!(!window.is_null());
    let since = Instant::now();

    // Nobody does what the system asks of the window meanwhile.
    let _ = hidden_fields(window as isize);

    assert!(since.elapsed() < Duration::from_secs(6));
    // SAFETY: as above.
    unsafe { DestroyWindow(window) };
}
