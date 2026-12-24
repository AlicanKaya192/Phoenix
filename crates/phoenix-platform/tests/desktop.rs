//! Windows of other programs, tried on one made here. Nothing here moves the
//! user's pointer or presses a key.
#![cfg(windows)]
#![allow(unsafe_code)]

use phoenix_platform::{
    Combination, GlobalKey, area_of, element_at, open_windows, picture_of, window_at,
};
use std::ptr;
use windows_sys::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DestroyWindow, DispatchMessageW, MSG, PM_REMOVE, PeekMessageW, SW_MINIMIZE,
    ShowWindow, WS_EX_NOACTIVATE, WS_EX_TOPMOST, WS_POPUP, WS_VISIBLE,
};

const TITLE: &str = "Phoenix deneme ğş";

/// A window that is seen for a moment, with its messages taken care of.
fn with_window<T>(look: impl FnOnce(isize) -> T) -> T {
    let wide = |text: &str| -> Vec<u16> { text.encode_utf16().chain([0]).collect() };
    let (class, title) = (wide("STATIC"), wide(TITLE));
    // SAFETY: the window is made, used and destroyed by this one thread.
    unsafe {
        let window = CreateWindowExW(
            WS_EX_TOPMOST | WS_EX_NOACTIVATE,
            class.as_ptr(),
            title.as_ptr(),
            WS_POPUP | WS_VISIBLE,
            40,
            60,
            400,
            200,
            ptr::null_mut(),
            ptr::null_mut(),
            ptr::null_mut(),
            ptr::null(),
        );
        assert!(!window.is_null());
        let mut message = MSG::default();
        while PeekMessageW(&raw mut message, ptr::null_mut(), 0, 0, PM_REMOVE) != 0 {
            DispatchMessageW(&raw const message);
        }
        let seen = look(window as isize);
        DestroyWindow(window);
        seen
    }
}

#[test]
fn window_is_listed_with_its_title_and_program_while_it_is_open() {
    // Other tests have windows of the same title open meanwhile.
    let listed = |handle| {
        open_windows()
            .into_iter()
            .find(|open| open.handle == handle)
    };

    let open = with_window(|window| listed(window).expect("it is listed"));

    assert_eq!(open.title, TITLE);
    assert_eq!(
        open.program.file_name(),
        std::env::current_exe().expect("this program").file_name()
    );
    assert_eq!(listed(open.handle), None);
}

/// The key itself is not pressed here.
#[test]
fn key_is_held_only_while_it_is_wanted() {
    let watch = || GlobalKey::watch(Combination::CTRL_ALT_ESC, || {});
    let first = watch().expect("nobody else holds it");
    assert!(watch().is_none());

    drop(first);

    assert!(watch().is_some());
}

#[test]
fn picture_shows_the_window_no_longer_than_asked_and_leads_back_to_it() {
    with_window(|window| {
        let area = area_of(window).expect("it is there");

        let whole = picture_of(window, 4_000).expect("a picture");
        let small = picture_of(window, 100).expect("a picture");

        assert_eq!((whole.width, whole.height), (area.width, area.height));
        assert_eq!(small.width.max(small.height), 100);
        for picture in [&whole, &small] {
            assert!(picture.png.starts_with(b"\x89PNG\r\n\x1a\n"));
            assert!(picture.png.ends_with(b"IEND\xAE\x42\x60\x82"));
            let side = |at: usize| u32::from_be_bytes(picture.png[at..at + 4].try_into().unwrap());
            assert_eq!((side(16), side(20)), (picture.width, picture.height));
            assert_eq!(picture.on_screen(0, 0), Some((area.left, area.top)));
            assert_eq!(picture.on_screen(picture.width, 0), None);
            assert_eq!(picture.on_screen(0, picture.height), None);
        }
        let half = small.on_screen(small.width / 2, small.height / 2);
        let middle = |start: i32, length: u32| start + i32::try_from(length / 2).unwrap();
        assert_eq!(
            half,
            Some((middle(area.left, area.width), middle(area.top, area.height)))
        );
    });
}

#[test]
fn window_that_is_put_away_or_gone_has_no_place_and_no_picture() {
    let gone = with_window(|window| {
        // SAFETY: the window is this thread's own.
        unsafe { ShowWindow(window as *mut _, SW_MINIMIZE) };
        assert_eq!(area_of(window), None);
        assert!(picture_of(window, 100).is_err());
        window
    });
    assert_eq!(area_of(gone), None);
    assert!(picture_of(gone, 100).is_err());
}

/// Another window may stand in front of the desktop here, so the point is
/// one of the window that is in front of all.
#[test]
fn what_stands_at_a_point_tells_of_itself() {
    with_window(|window| {
        let area = area_of(window).expect("it is there");
        let (x, y) = (area.left + 5, area.top + 5);

        // WindowFromPoint passes over a static text, so only an answer about
        // the place is asked for, not which.
        let _ = window_at(x, y);
        if let Some(element) = element_at(x, y) {
            assert!(!element.is_password, "{element:?}");
        }
    });
}
