//! Windows of other programs, tried on one made here. Nothing here moves the
//! user's pointer or presses a key.
#![cfg(windows)]
#![allow(unsafe_code)]

use phoenix_platform::{
    Area, Combination, GlobalKey, area_of, element_at, hidden_fields, open_windows, picture_of,
    picture_of_part, window_at,
};
use std::ptr;
use std::thread;
use std::time::{Duration, Instant};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DestroyWindow, DispatchMessageW, ES_PASSWORD, MSG, PM_REMOVE, PeekMessageW,
    SW_MINIMIZE, ShowWindow, WS_CHILD, WS_EX_NOACTIVATE, WS_EX_TOPMOST, WS_POPUP, WS_VISIBLE,
};

const TITLE: &str = "Phoenix deneme ğş";

/// Does what the system asks of this thread's windows.
fn answer_messages() {
    let mut message = MSG::default();
    // SAFETY: `message` is a valid place for the one that is read.
    unsafe {
        while PeekMessageW(&raw mut message, ptr::null_mut(), 0, 0, PM_REMOVE) != 0 {
            DispatchMessageW(&raw const message);
        }
    }
}

/// What `asked` comes back with. This thread's windows answer meanwhile, as
/// those of a program that works do.
fn while_answering<T>(asked: thread::JoinHandle<T>) -> T {
    while !asked.is_finished() {
        answer_messages();
        thread::sleep(Duration::from_millis(1));
    }
    asked.join().expect("it comes back")
}

/// A box in `window` that hides what is typed when it has that `style`.
fn text_box(window: isize, left: i32, style: i32) {
    let class: Vec<u16> = "EDIT\0".encode_utf16().collect();
    // SAFETY: the box goes with the window, which is this thread's own.
    let made = unsafe {
        CreateWindowExW(
            0,
            class.as_ptr(),
            ptr::null(),
            WS_CHILD | WS_VISIBLE | style.cast_unsigned(),
            left,
            20,
            120,
            30,
            window as *mut _,
            ptr::null_mut(),
            ptr::null_mut(),
            ptr::null(),
        )
    };
    assert!(!made.is_null());
}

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
        answer_messages();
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
fn part_of_a_window_is_pictured_alone() {
    with_window(|window| {
        let area = area_of(window).expect("it is there");
        let part = Area {
            left: area.left + 10,
            top: area.top + 20,
            width: 80,
            height: 40,
        };

        let whole = picture_of_part(window, part, 4_000).expect("a picture");
        let small = picture_of_part(window, part, 40).expect("a picture");

        assert_eq!((whole.width, whole.height, whole.area), (80, 40, part));
        assert_eq!((small.width, small.height), (40, 20));
        assert!(whole.png.starts_with(b"\x89PNG\r\n\x1a\n"));
    });
}

#[test]
fn picture_shows_the_window_no_longer_than_asked_and_leads_back_to_it() {
    with_window(|window| {
        let area = area_of(window).expect("it is there");

        let whole = picture_of(window, 4_000, &[]).expect("a picture");
        let small = picture_of(window, 100, &[]).expect("a picture");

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
        assert!(picture_of(window, 100, &[]).is_err());
        window
    });
    assert_eq!(area_of(gone), None);
    assert!(picture_of(gone, 100, &[]).is_err());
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
        let asked = thread::spawn(move || element_at(x, y));
        if let Some(element) = while_answering(asked) {
            assert!(!element.is_password, "{element:?}");
        }
    });
}

#[test]
fn only_the_box_that_hides_what_is_typed_is_told_of() {
    with_window(|window| {
        let area = area_of(window).expect("it is there");
        // The window was made 400 wide; the screen may show it enlarged.
        let on_screen = |length: u32| (length * area.width + 200) / 400;
        text_box(window, 10, 0);
        text_box(window, 200, ES_PASSWORD);

        let hidden = Area {
            left: area.left + on_screen(200).cast_signed(),
            top: area.top + on_screen(20).cast_signed(),
            width: on_screen(120),
            height: on_screen(30),
        };
        // More than one chat may ask at once.
        let asked: Vec<_> = (0..4)
            .map(|_| thread::spawn(move || hidden_fields(window)))
            .collect();
        for told in asked {
            assert_eq!(while_answering(told), Some(vec![hidden]));
        }
    });
}

#[test]
fn covered_part_is_not_in_the_picture() {
    with_window(|window| {
        let area = area_of(window).expect("it is there");
        let half = Area {
            width: area.width / 2,
            ..area
        };
        let larger = Area {
            left: area.left - 50,
            top: area.top - 50,
            width: area.width + 100,
            height: area.height + 100,
        };
        let png = |covered: &[Area]| picture_of(window, 4_000, covered).expect("a picture").png;

        let (plain, part, all) = (png(&[]), png(&[half]), png(&[area]));
        assert_ne!(plain, part);
        assert_ne!(part, all);
        // What reaches over the window is cut off.
        assert_eq!(png(&[larger]), all);
    });
}

/// How long the programs that are open here take; run by hand.
#[test]
#[ignore = "asks the programs of whoever runs it"]
fn programs_tell_in_time() {
    for open in open_windows() {
        let since = Instant::now();
        let fields = hidden_fields(open.handle).map(|fields| fields.len());
        println!(
            "{:?}: {fields:?} in {} ms",
            open.program.file_stem().unwrap_or_default(),
            since.elapsed().as_millis()
        );
    }
}
