//! The pointer and the keys, as if the user moved them.

use super::TruePixels;
use crate::in_front;
use std::io;
use std::thread;
use std::time::Duration;
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
    INPUT, INPUT_0, INPUT_KEYBOARD, INPUT_MOUSE, KEYBD_EVENT_FLAGS, KEYBDINPUT, KEYEVENTF_KEYUP,
    KEYEVENTF_UNICODE, MOUSE_EVENT_FLAGS, MOUSEEVENTF_ABSOLUTE, MOUSEEVENTF_LEFTDOWN,
    MOUSEEVENTF_LEFTUP, MOUSEEVENTF_MOVE, MOUSEEVENTF_RIGHTDOWN, MOUSEEVENTF_RIGHTUP,
    MOUSEEVENTF_VIRTUALDESK, MOUSEEVENTF_WHEEL, MOUSEINPUT, SendInput, VIRTUAL_KEY, VK_BACK,
    VK_CONTROL, VK_DELETE, VK_DOWN, VK_END, VK_ESCAPE, VK_HOME, VK_LEFT, VK_LWIN, VK_MENU, VK_NEXT,
    VK_PRIOR, VK_RETURN, VK_RIGHT, VK_SHIFT, VK_SNAPSHOT, VK_SPACE, VK_TAB, VK_UP,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    GetSystemMetrics, SM_CXVIRTUALSCREEN, SM_CYVIRTUALSCREEN, SM_XVIRTUALSCREEN, SM_YVIRTUALSCREEN,
    SetCursorPos,
};

/// What the wheel turns by at a time.
const NOTCH: i32 = 120;
/// How far the pointer goes at a time while it drags, in pixels.
const STEP: i64 = 12;
/// Across the widest screens; a longer way is gone in larger steps.
const MOST_STEPS: i64 = 100;
const BETWEEN_STEPS: Duration = Duration::from_millis(4);
/// The user has no pointer of their own meanwhile.
const LONGEST_DRAG: Duration = Duration::from_secs(3);
/// Some programs begin a drag only when the button was down for a moment.
const TAKES_HOLD: Duration = Duration::from_millis(30);
/// How long a program is given to see that the pointer came to it.
const NOTICES: Duration = Duration::from_millis(15);
/// Some programs, such as the system's own editor, lose or repeat letters
/// that come all at once.
const BETWEEN_LETTERS: Duration = Duration::from_millis(4);
const FUNCTION_KEYS: std::ops::RangeInclusive<u16> = 1..=12;
/// `VK_F1`; the others follow it.
const FIRST_FUNCTION_KEY: u16 = 0x70;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Button {
    Left,
    Right,
}

/// A key by the system's number for it.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Key(VIRTUAL_KEY);

impl Key {
    pub const ENTER: Self = Self(VK_RETURN);
    /// Opens the system's own menu, and is never pressed for an agent.
    pub const SYSTEM: Self = Self(VK_LWIN);
    /// Keeps a picture of the screen.
    pub const PICTURE: Self = Self(VK_SNAPSHOT);

    /// The key of that name, as in `Ctrl`, `Enter`, `F5` or `a`. The key
    /// that opens the system's own menu has none here.
    pub fn named(name: &str) -> Option<Self> {
        let lowered = name.to_lowercase();
        let key = match lowered.as_str() {
            "ctrl" | "control" => VK_CONTROL,
            "alt" => VK_MENU,
            "shift" => VK_SHIFT,
            "enter" | "return" => VK_RETURN,
            "tab" => VK_TAB,
            "escape" | "esc" => VK_ESCAPE,
            "space" => VK_SPACE,
            "backspace" => VK_BACK,
            "delete" => VK_DELETE,
            "home" => VK_HOME,
            "end" => VK_END,
            "pageup" => VK_PRIOR,
            "pagedown" => VK_NEXT,
            "left" => VK_LEFT,
            "right" => VK_RIGHT,
            "up" => VK_UP,
            "down" => VK_DOWN,
            _ => return Self::letter_or_function(&lowered),
        };
        Some(Self(key))
    }

    fn letter_or_function(name: &str) -> Option<Self> {
        if let Some(number) = name.strip_prefix('f').and_then(|it| it.parse().ok()) {
            return FUNCTION_KEYS
                .contains(&number)
                .then(|| Self(FIRST_FUNCTION_KEY + number - 1));
        }
        // The system numbers the plain letters and digits by their capitals.
        match name.as_bytes() {
            [one] if one.is_ascii_alphanumeric() => Some(Self(u16::from(one.to_ascii_uppercase()))),
            _ => None,
        }
    }
}

pub fn click(x: i32, y: i32, button: Button, times: u32) -> io::Result<()> {
    point_at(x, y)?;
    let (down, up) = match button {
        Button::Left => (MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_LEFTUP),
        Button::Right => (MOUSEEVENTF_RIGHTDOWN, MOUSEEVENTF_RIGHTUP),
    };
    let steps: Vec<INPUT> = (0..times)
        .flat_map(|_| [mouse(down, 0), mouse(up, 0)])
        .collect();
    send_or_let_go(&steps, &[mouse(up, 0)])
}

/// Holds the left button down from the first point to the last one. A
/// program sees only the places the pointer is at when it looks, so the way
/// between them is gone in small steps. `may_go_on` is asked before each of
/// them; its error ends the way there.
pub fn drag(points: &[(i32, i32)], may_go_on: &dyn Fn() -> io::Result<()>) -> io::Result<()> {
    let Some((first, way)) = points.split_first() else {
        return Ok(());
    };
    let mut at = *first;
    let steps: Vec<(i32, i32)> = way
        .iter()
        .flat_map(|to| steps_between(std::mem::replace(&mut at, *to), *to))
        .collect();
    let all = u32::try_from(steps.len().max(1)).map_err(io::Error::other)?;
    let pause = BETWEEN_STEPS.min(LONGEST_DRAG / all);
    // What is told of the screens is in the pixels this thread counts in.
    let _pixels = TruePixels::on_this_thread();
    point_at(first.0, first.1)?;
    send(&[mouse(MOUSEEVENTF_LEFTDOWN, 0)])?;
    thread::sleep(TAKES_HOLD);
    let moved = steps.into_iter().try_for_each(|(x, y)| {
        may_go_on()?;
        send(&[moved_to(x, y)])?;
        thread::sleep(pause);
        Ok(())
    });
    // Whatever came between, the button does not stay down.
    let let_go = send(&[mouse(MOUSEEVENTF_LEFTUP, 0)]);
    moved.and(let_go)
}

/// The places on the straight way from one point to the other, that one last.
fn steps_between((x, y): (i32, i32), (to_x, to_y): (i32, i32)) -> impl Iterator<Item = (i32, i32)> {
    let (along, down) = (
        i64::from(to_x) - i64::from(x),
        i64::from(to_y) - i64::from(y),
    );
    let longest = along.abs().max(down.abs());
    let count = (longest / STEP).clamp(1, MOST_STEPS);
    (1..=count).map(move |step| {
        let part = |start: i32, length: i64| {
            i32::try_from(i64::from(start) + length * step / count).unwrap_or(start)
        };
        (part(x, along), part(y, down))
    })
}

/// Turns the wheel there; up when `notches` is positive.
pub fn scroll(x: i32, y: i32, notches: i32) -> io::Result<()> {
    point_at(x, y)?;
    send(&[mouse(MOUSEEVENTF_WHEEL, notches.saturating_mul(NOTCH))])
}

/// A movement of the pointer by nothing: the user sees none of it, and the
/// system takes this program for the one that was touched last.
pub(super) fn touch() -> io::Result<()> {
    send(&[mouse(MOUSEEVENTF_MOVE, 0)])
}

/// Letter by letter, and only as long as `window` has the keys: the rest is
/// for no other one. `may_go_on` is given the letter before and asked before
/// each; its error ends the typing there.
pub fn type_text(
    window: isize,
    text: &str,
    may_go_on: &dyn Fn(Option<char>) -> io::Result<()>,
) -> io::Result<()> {
    let is_in_front = || {
        if in_front() == Some(window) {
            Ok(())
        } else {
            Err(io::Error::other("another window came to the front"))
        }
    };
    let mut last = None;
    for (count, (letter, steps)) in letters(text).enumerate() {
        may_go_on(last)
            .and_then(|()| is_in_front())
            .map_err(|why| {
                io::Error::other(format!(
                    "{why} after {count} letters, and the rest was not typed"
                ))
            })?;
        send(&steps)?;
        last = Some(letter);
        thread::sleep(BETWEEN_LETTERS);
    }
    Ok(())
}

/// Presses the keys together, the last one last.
pub fn press(keys: &[Key]) -> io::Result<()> {
    send_or_let_go(&pressed(keys), &released(keys))
}

/// Each letter as such, whatever keyboard the user has. A new line is the
/// key for it, which programs wait for.
fn letters(text: &str) -> impl Iterator<Item = (char, Vec<INPUT>)> {
    let letters: Vec<char> = text.replace("\r\n", "\n").chars().collect();
    letters.into_iter().map(|letter| {
        if letter == '\n' {
            return (letter, pressed(&[Key::ENTER]));
        }
        let units = letter.encode_utf16(&mut [0; 2]).to_vec();
        let steps = units.into_iter().flat_map(|unit| {
            [KEYEVENTF_UNICODE, KEYEVENTF_UNICODE | KEYEVENTF_KEYUP]
                .map(|flags| keyboard(0, unit, flags))
        });
        (letter, steps.collect())
    })
}

fn pressed(keys: &[Key]) -> Vec<INPUT> {
    let down = keys.iter().map(|key| keyboard(key.0, 0, 0));
    down.chain(released(keys)).collect()
}

fn released(keys: &[Key]) -> Vec<INPUT> {
    let up = keys.iter().rev();
    up.map(|key| keyboard(key.0, 0, KEYEVENTF_KEYUP)).collect()
}

/// The pointer comes to the place as a hand brings it there. One that is only
/// set down presses where some programs have not seen it come: the shapes of
/// Paint are not drawn then.
fn point_at(x: i32, y: i32) -> io::Result<()> {
    let _pixels = TruePixels::on_this_thread();
    // SAFETY: the call takes two numbers.
    #[allow(unsafe_code)]
    let moved = unsafe { SetCursorPos(x, y) };
    if moved == 0 {
        return Err(io::Error::last_os_error());
    }
    for beside in [2, 0] {
        send(&[moved_to(x - beside, y)])?;
        thread::sleep(NOTICES);
    }
    Ok(())
}

/// A movement as a hand makes it. Setting the pointer to a place tells a
/// program only where it is in the end, and a line would miss its corners.
fn moved_to(x: i32, y: i32) -> INPUT {
    // SAFETY: the calls take a number.
    #[allow(unsafe_code)]
    let metric = |which| i64::from(unsafe { GetSystemMetrics(which) });
    // The system counts all screens together as this many steps each way.
    let along = |at: i32, start: i64, length: i64| {
        let step = ((i64::from(at) - start) * 65_536 + 32_768) / length.max(1);
        i32::try_from(step).unwrap_or_default()
    };
    let mut step = mouse(
        MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK,
        0,
    );
    step.Anonymous.mi.dx = along(x, metric(SM_XVIRTUALSCREEN), metric(SM_CXVIRTUALSCREEN));
    step.Anonymous.mi.dy = along(y, metric(SM_YVIRTUALSCREEN), metric(SM_CYVIRTUALSCREEN));
    step
}

fn mouse(flags: MOUSE_EVENT_FLAGS, turned: i32) -> INPUT {
    let mi = MOUSEINPUT {
        // The system reads a turn of the wheel downwards as a negative one.
        mouseData: turned.cast_unsigned(),
        dwFlags: flags,
        ..Default::default()
    };
    INPUT {
        r#type: INPUT_MOUSE,
        Anonymous: INPUT_0 { mi },
    }
}

fn keyboard(key: VIRTUAL_KEY, unit: u16, flags: KEYBD_EVENT_FLAGS) -> INPUT {
    let ki = KEYBDINPUT {
        wVk: key,
        wScan: unit,
        dwFlags: flags,
        ..Default::default()
    };
    INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 { ki },
    }
}

/// Where the system takes only a part of the steps, nothing stays down.
fn send_or_let_go(steps: &[INPUT], up: &[INPUT]) -> io::Result<()> {
    let sent = send(steps);
    if sent.is_err() {
        // There is nothing left to do where that is not taken either.
        let _ = send(up);
    }
    sent
}

/// All of them at once, so that nothing the user does falls between.
fn send(steps: &[INPUT]) -> io::Result<()> {
    if steps.is_empty() {
        return Ok(());
    }
    let count = u32::try_from(steps.len()).map_err(io::Error::other)?;
    // SAFETY: the pointer and the count are those of one slice, and the size
    // is that of its elements.
    #[allow(unsafe_code)]
    let sent = unsafe { SendInput(count, steps.as_ptr(), size_of::<INPUT>() as i32) };
    if sent == count {
        Ok(())
    } else {
        Err(io::Error::other("the system did not take the input"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// What each step is: the key, the letter and whether it goes up.
    #[allow(unsafe_code)]
    fn read(steps: &[INPUT]) -> Vec<(u16, u16, bool)> {
        steps
            .iter()
            .map(|step| {
                assert_eq!(step.r#type, INPUT_KEYBOARD);
                // SAFETY: the type says that this is what it holds.
                let key = unsafe { step.Anonymous.ki };
                (key.wVk, key.wScan, key.dwFlags & KEYEVENTF_KEYUP != 0)
            })
            .collect()
    }

    #[test]
    fn letters_go_as_they_are_and_a_new_line_as_its_key() {
        let steps: Vec<_> = letters("ğ\r\n😀").flat_map(|(_, steps)| steps).collect();
        let steps = read(&steps);

        let mut pair = [0; 2];
        '😀'.encode_utf16(&mut pair);
        let letter = |unit| [(0, unit, false), (0, unit, true)];
        let mut expected = letter(u16::try_from(u32::from('ğ')).unwrap()).to_vec();
        expected.extend([(VK_RETURN, 0, false), (VK_RETURN, 0, true)]);
        expected.extend(pair.into_iter().flat_map(letter));
        assert_eq!(steps, expected);
    }

    #[test]
    fn nothing_is_typed_for_a_window_that_is_not_in_front() {
        // No window has this handle.
        let typed = type_text(-1, "a", &|_| Ok(()));
        let why = typed.expect_err("it is not in front").to_string();
        assert!(why.contains("after 0 letters"), "{why}");

        let stopped = type_text(-1, "a", &|_| Err(io::Error::other("dur")));
        let why = stopped.expect_err("it was stopped").to_string();
        assert!(why.starts_with("dur after 0 letters"), "{why}");
    }

    #[test]
    fn pointer_is_dragged_in_small_steps_and_ends_at_the_very_point() {
        let steps: Vec<_> = steps_between((0, 100), (48, 76)).collect();
        assert_eq!(steps, [(12, 94), (24, 88), (36, 82), (48, 76)]);

        // Also a way too short or too long for steps of that size.
        assert_eq!(steps_between((5, 5), (6, 5)).collect::<Vec<_>>(), [(6, 5)]);
        let long: Vec<_> = steps_between((-3_000, 0), (4_000, 7)).collect();
        assert_eq!((long.len(), long.last()), (100, Some(&(4_000, 7))));
    }

    #[test]
    fn keys_pressed_together_come_up_in_turn() {
        let keys = ["Ctrl", "Shift", "s"].map(|name| Key::named(name).expect("a key"));

        let steps = read(&pressed(&keys));

        let s = u16::from(b'S');
        assert_eq!(
            steps,
            [
                (VK_CONTROL, 0, false),
                (VK_SHIFT, 0, false),
                (s, 0, false),
                (s, 0, true),
                (VK_SHIFT, 0, true),
                (VK_CONTROL, 0, true),
            ]
        );
        assert_eq!(read(&released(&keys)), steps[3..]);
    }

    #[test]
    fn only_known_keys_have_a_name() {
        assert_eq!(Key::named("F5"), Some(Key(0x74)));
        assert_eq!(Key::named("7"), Some(Key(u16::from(b'7'))));
        for name in ["", "win", "meta", "f0", "f13", "ş", "ab"] {
            assert_eq!(Key::named(name), None, "{name}");
        }
    }
}
