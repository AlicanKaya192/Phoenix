//! Keys that belong to Phoenix whatever program the user is in: the one that
//! stops agents, the one the user asks on the island with, and the one that
//! switches the microphone.

use std::ptr;
use std::sync::mpsc;
use std::thread;
use std::time::Duration;
use windows_sys::Win32::System::Threading::GetCurrentThreadId;
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
    GetAsyncKeyState, HOT_KEY_MODIFIERS, MOD_ALT, MOD_CONTROL, MOD_NOREPEAT, MOD_SHIFT,
    RegisterHotKey, UnregisterHotKey, VIRTUAL_KEY, VK_ESCAPE, VK_F9, VK_SPACE,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    GetMessageW, MSG, PM_NOREMOVE, PeekMessageW, PostThreadMessageW, WM_HOTKEY, WM_QUIT,
};

/// The key's number among those of its thread, which has no other.
const ID: i32 = 1;
/// One that was just let go may take a moment to be free again.
const TRIES: u32 = 10;
const BETWEEN_TRIES: Duration = Duration::from_millis(20);

/// The keys that are pressed together. Only the ones below are taken: none
/// of them types a letter on any keyboard, as Ctrl+Alt with a letter does.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Combination {
    modifiers: HOT_KEY_MODIFIERS,
    key: VIRTUAL_KEY,
}

impl Combination {
    pub const CTRL_ALT_ESC: Self = Self {
        modifiers: MOD_CONTROL | MOD_ALT,
        key: VK_ESCAPE,
    };
    pub const CTRL_SHIFT_SPACE: Self = Self {
        modifiers: MOD_CONTROL | MOD_SHIFT,
        key: VK_SPACE,
    };
    pub const CTRL_ALT_SPACE: Self = Self {
        modifiers: MOD_CONTROL | MOD_ALT,
        key: VK_SPACE,
    };
    pub const ALT_SPACE: Self = Self {
        modifiers: MOD_ALT,
        key: VK_SPACE,
    };
    pub const CTRL_SHIFT_F9: Self = Self {
        modifiers: MOD_CONTROL | MOD_SHIFT,
        key: VK_F9,
    };
    pub const CTRL_ALT_F9: Self = Self {
        modifiers: MOD_CONTROL | MOD_ALT,
        key: VK_F9,
    };
    pub const ALT_F9: Self = Self {
        modifiers: MOD_ALT,
        key: VK_F9,
    };
}

/// How the keys were pressed, for whoever wants to know.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Press {
    /// And let go at once.
    Short,
    /// They are still down.
    Held,
    /// After they were held.
    LetGo,
}

/// Longer than anyone presses a key that they do not want to hold.
const HELD_AFTER: Duration = Duration::from_millis(300);
/// Nobody holds them so long; something keeps them down.
const HELD_FOR: Duration = Duration::from_secs(120);
const BETWEEN_LOOKS: Duration = Duration::from_millis(15);

/// Tells of one press, from its begin on.
fn follow(mut is_down: impl FnMut() -> bool, tell: impl Fn(Press)) {
    let mut held_for = Duration::ZERO;
    let mut is_held = false;
    while is_down() && held_for < HELD_FOR {
        if !is_held && held_for >= HELD_AFTER {
            is_held = true;
            tell(Press::Held);
        }
        thread::sleep(BETWEEN_LOOKS);
        held_for += BETWEEN_LOOKS;
    }
    tell(if is_held { Press::LetGo } else { Press::Short });
}

/// The combination belongs to Phoenix for as long as this is kept.
#[derive(Debug)]
pub struct GlobalKey {
    thread: u32,
}

impl GlobalKey {
    /// Calls `pressed` each time the user presses the combination; `None`
    /// when another program has it.
    pub fn watch(combination: Combination, pressed: impl Fn() + Send + 'static) -> Option<Self> {
        let (tell, told) = mpsc::channel();
        thread::spawn(move || {
            if !take(combination) {
                return;
            }
            // SAFETY: the call only asks for this thread's own number.
            #[allow(unsafe_code)]
            let thread = unsafe { GetCurrentThreadId() };
            if tell.send(thread).is_ok() {
                while next_press() {
                    pressed();
                }
            }
            // SAFETY: the key was taken by this thread.
            #[allow(unsafe_code)]
            unsafe {
                UnregisterHotKey(ptr::null_mut(), ID)
            };
        });
        told.recv().ok().map(|thread| Self { thread })
    }

    /// The same, but tells also how long the combination is held.
    pub fn watch_presses(
        combination: Combination,
        tell: impl Fn(Press) + Send + 'static,
    ) -> Option<Self> {
        Self::watch(combination, move || {
            follow(|| is_down(combination.key), &tell);
        })
    }
}

impl Drop for GlobalKey {
    fn drop(&mut self) {
        // SAFETY: the thread has a queue since before its number was told
        // and lives until it reads this message.
        #[allow(unsafe_code)]
        unsafe {
            PostThreadMessageW(self.thread, WM_QUIT, 0, 0)
        };
    }
}

/// Whether the key is down now, whoever it was pressed for.
fn is_down(key: VIRTUAL_KEY) -> bool {
    // SAFETY: the call only asks for the state of a key.
    #[allow(unsafe_code)]
    let state = unsafe { GetAsyncKeyState(i32::from(key)) };
    // The highest bit is the one for now.
    state < 0
}

fn take(Combination { modifiers, key }: Combination) -> bool {
    let mut message = MSG::default();
    // SAFETY: `message` is a valid place; asking for one gives the thread
    // the queue that `Drop` writes to.
    #[allow(unsafe_code)]
    unsafe {
        PeekMessageW(&raw mut message, ptr::null_mut(), 0, 0, PM_NOREMOVE)
    };
    (0..TRIES).any(|attempt| {
        if attempt > 0 {
            thread::sleep(BETWEEN_TRIES);
        }
        // SAFETY: without a window the key is told to this thread itself.
        #[allow(unsafe_code)]
        let taken = unsafe {
            RegisterHotKey(
                ptr::null_mut(),
                ID,
                modifiers | MOD_NOREPEAT,
                u32::from(key),
            )
        };
        taken != 0
    })
}

/// Waits for the key; `false` once it is no longer wanted.
fn next_press() -> bool {
    loop {
        let mut message = MSG::default();
        // SAFETY: `message` is a valid place for the one that is read.
        #[allow(unsafe_code)]
        let read = unsafe { GetMessageW(&raw mut message, ptr::null_mut(), 0, 0) };
        if read <= 0 {
            return false;
        }
        if message.message == WM_HOTKEY {
            return true;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::{Cell, RefCell};

    fn told_of(looks: u128) -> Vec<Press> {
        let (left, told) = (Cell::new(looks), RefCell::new(Vec::new()));
        let is_down = || {
            let before = left.get();
            left.set(before.saturating_sub(1));
            before > 0
        };
        follow(is_down, |press| told.borrow_mut().push(press));
        told.into_inner()
    }

    #[test]
    fn a_key_is_held_only_after_a_moment_and_told_of_once() {
        let moment = HELD_AFTER.as_millis() / BETWEEN_LOOKS.as_millis();

        assert_eq!(told_of(0), [Press::Short]);
        assert_eq!(told_of(moment), [Press::Short]);
        assert_eq!(told_of(moment + 5), [Press::Held, Press::LetGo]);
    }
}
