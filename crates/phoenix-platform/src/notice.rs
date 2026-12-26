//! A notification from Phoenix's icon beside the clock. The system shows it
//! under Phoenix's name; nothing has to be installed or registered for it.

use std::io;
use windows_sys::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
use windows_sys::Win32::UI::Shell::{
    DefSubclassProc, NIF_INFO, NIIF_NOSOUND, NIIF_RESPECT_QUIET_TIME, NIIF_USER, NIM_MODIFY,
    NIN_BALLOONUSERCLICK, NOTIFYICONDATAW, RemoveWindowSubclass, SetWindowSubclass,
    Shell_NotifyIconW,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{WM_NCDESTROY, WM_USER};

/// An icon is known by a number beside its window. Phoenix has one icon, and
/// whoever made it counted from one.
const ICON_NUMBERS: std::ops::RangeInclusive<u32> = 1..=8;
const OURS: usize = 1;

/// What is written in it.
#[derive(Debug, Clone, Copy)]
pub struct Notice<'a> {
    pub title: &'a str,
    pub text: &'a str,
    pub is_silent: bool,
}

/// Shows it from the icon that belongs to `window`; the system keeps it back
/// while the user is not to be disturbed.
pub fn show_notice(window: isize, notice: Notice) -> io::Result<()> {
    let mut data = NOTIFYICONDATAW {
        cbSize: u32::try_from(size_of::<NOTIFYICONDATAW>()).expect("the structure is small"),
        hWnd: window as HWND,
        uFlags: NIF_INFO,
        dwInfoFlags: NIIF_USER
            | NIIF_RESPECT_QUIET_TIME
            | if notice.is_silent { NIIF_NOSOUND } else { 0 },
        ..Default::default()
    };
    write_into(&mut data.szInfoTitle, notice.title);
    write_into(&mut data.szInfo, notice.text);
    let is_shown = ICON_NUMBERS.into_iter().any(|number| {
        data.uID = number;
        #[allow(unsafe_code)]
        // SAFETY: the structure says how long it is and outlives the call; a
        // window or a number without an icon is only refused.
        unsafe {
            Shell_NotifyIconW(NIM_MODIFY, &raw const data) != 0
        }
    });
    if is_shown {
        Ok(())
    } else {
        Err(io::Error::other("there is no icon to show it from"))
    }
}

/// Fills a place that ends in a zero; what is too long is cut between two
/// letters and says so.
fn write_into(place: &mut [u16], text: &str) {
    const CUT: char = '…';
    let room = place.len() - 1;
    let fits = text.encode_utf16().count() <= room;
    let room = if fits { room } else { room - CUT.len_utf16() };
    let mut length = 0;
    let letters = text.chars().take_while(|letter| {
        length += letter.len_utf16();
        length <= room
    });
    let cut = (!fits).then_some(CUT);
    let units: Vec<u16> = letters
        .chain(cut)
        .flat_map(|letter| letter.encode_utf16(&mut [0; 2]).to_vec())
        .collect();
    place[..units.len()].copy_from_slice(&units);
    place[units.len()..].fill(0);
}

type Heard = Box<dyn Fn()>;

/// Calls `clicked` whenever the user clicks one, for as long as the window
/// is there. Has to be called on the thread the window belongs to.
pub fn hear_notice_clicks(window: isize, clicked: impl Fn() + 'static) -> io::Result<()> {
    let heard: *mut Heard = Box::into_raw(Box::new(Box::new(clicked)));
    #[allow(unsafe_code)]
    // SAFETY: the pointer is a box of the kind `hear` takes it for. The
    // window hands it over on its own thread alone and gives it back with
    // its last message; a window that was refused never saw it.
    unsafe {
        if SetWindowSubclass(window as HWND, Some(hear), OURS, heard as usize) == 0 {
            drop(Box::from_raw(heard));
            return Err(io::Error::other(
                "the window does not belong to this thread",
            ));
        }
    }
    Ok(())
}

#[allow(unsafe_code)]
// SAFETY: only `hear_notice_clicks` passes it on, with a box of `Heard`.
unsafe extern "system" fn hear(
    window: HWND,
    message: u32,
    first: WPARAM,
    second: LPARAM,
    id: usize,
    heard: usize,
) -> LRESULT {
    let heard = heard as *mut Heard;
    // The icon tells its window of what happens to it in the second value of
    // a message of the window's own.
    if message >= WM_USER && second == NIN_BALLOONUSERCLICK as LPARAM {
        // SAFETY: the box is given back with the last message, not before.
        unsafe { (*heard)() };
    }
    // SAFETY: the values are the system's own, passed on as they came. After
    // its last message the window calls nobody, so the box is ours again.
    unsafe {
        let answer = DefSubclassProc(window, message, first, second);
        if message == WM_NCDESTROY {
            RemoveWindowSubclass(window, Some(hear), id);
            drop(Box::from_raw(heard));
        }
        answer
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn written(text: &str) -> String {
        let mut place = [u16::MAX; 8];
        write_into(&mut place, text);
        assert_eq!(place.last(), Some(&0));
        let length = place.iter().position(|unit| *unit == 0).expect("an end");
        assert!(place[length..].iter().all(|unit| *unit == 0));
        String::from_utf16(&place[..length]).expect("whole letters")
    }

    #[test]
    fn long_text_is_cut_between_letters_and_says_so() {
        assert_eq!(written(""), "");
        assert_eq!(written("yedi ha"), "yedi ha");
        assert_eq!(written("sekiz ha"), "sekiz …");
        // A letter of two units is not split.
        assert_eq!(written("beş b😀😀"), "beş b…");
    }

    #[test]
    fn window_without_an_icon_is_an_error() {
        let notice = Notice {
            title: "Testler",
            text: "Bitti",
            is_silent: true,
        };
        assert!(show_notice(0, notice).is_err());
    }
}
