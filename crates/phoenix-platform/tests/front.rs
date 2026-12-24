//! Taking the user's keys while the program in front does nothing any more.
//! It is alone here: only one window is in front at a time.
#![cfg(windows)]
#![allow(unsafe_code)]

use phoenix_platform::{bring_to_front, in_front};
use std::ptr;
use std::sync::mpsc;
use std::thread;
use std::time::{Duration, Instant};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DestroyWindow, DispatchMessageW, MSG, PM_REMOVE, PeekMessageW,
    WS_EX_TOOLWINDOW, WS_POPUP, WS_VISIBLE,
};

/// How long the window in front does nothing. The system takes a program for
/// one that hangs after five seconds; this ends well before.
const HANGS: Duration = Duration::from_millis(2_500);

fn window(left: i32) -> isize {
    let class: Vec<u16> = "STATIC\0".encode_utf16().collect();
    // SAFETY: the window is this thread's own.
    let made = unsafe {
        CreateWindowExW(
            WS_EX_TOOLWINDOW,
            class.as_ptr(),
            ptr::null(),
            WS_POPUP | WS_VISIBLE,
            left,
            60,
            120,
            60,
            ptr::null_mut(),
            ptr::null_mut(),
            ptr::null_mut(),
            ptr::null(),
        )
    };
    assert!(!made.is_null());
    made as isize
}

fn answer_messages(during: Duration) {
    let since = Instant::now();
    while since.elapsed() < during {
        let mut message = MSG::default();
        // SAFETY: `message` is a valid place for the one that is read.
        unsafe {
            while PeekMessageW(&raw mut message, ptr::null_mut(), 0, 0, PM_REMOVE) != 0 {
                DispatchMessageW(&raw const message);
            }
        }
        thread::sleep(Duration::from_millis(5));
    }
}

/// Phoenix would hang with it, and with Phoenix every program whose keys it
/// had joined to its own.
#[test]
fn program_that_hangs_in_front_holds_up_nobody() {
    let before = in_front();
    let (tell, told) = mpsc::channel();
    let hangs = thread::spawn(move || {
        let window = window(40);
        let _ = bring_to_front(window);
        answer_messages(Duration::from_millis(100));
        tell.send(window).expect("somebody waits");
        thread::sleep(HANGS);
        answer_messages(Duration::from_millis(100));
        // SAFETY: the window is this thread's own.
        unsafe { DestroyWindow(window as *mut _) };
    });
    let hanging = told.recv().expect("it stands");
    let was_in_front = in_front() == Some(hanging);
    let own = window(200);
    let since = Instant::now();

    let came = bring_to_front(own);

    let took = since.elapsed();
    answer_messages(Duration::from_millis(50));
    let is_in_front = in_front() == Some(own);
    hangs.join().expect("it ends");
    // SAFETY: as above.
    unsafe { DestroyWindow(own as *mut _) };
    if let Some(before) = before {
        let _ = bring_to_front(before);
    }
    println!("in front before: {was_in_front}, came: {came:?}, now: {is_in_front}, took {took:?}");
    // On a computer nobody is signed in to, there is no front to take.
    if was_in_front {
        assert!(took < Duration::from_millis(500), "it took {took:?}");
        assert!(is_in_front, "{came:?}");
    }
}
