//! The one key that stops agents, whatever program the user is in.

use std::ptr;
use std::sync::mpsc;
use std::thread;
use std::time::Duration;
use windows_sys::Win32::System::Threading::GetCurrentThreadId;
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
    MOD_ALT, MOD_CONTROL, MOD_NOREPEAT, RegisterHotKey, UnregisterHotKey, VK_ESCAPE,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    GetMessageW, MSG, PM_NOREMOVE, PeekMessageW, PostThreadMessageW, WM_HOTKEY, WM_QUIT,
};

/// The key's number among those of its thread, which has no other.
const ID: i32 = 1;
/// One that was just let go may take a moment to be free again.
const TRIES: u32 = 10;
const BETWEEN_TRIES: Duration = Duration::from_millis(20);

/// Ctrl+Alt+Esc belongs to Phoenix for as long as this is kept.
#[derive(Debug)]
pub struct StopKey {
    thread: u32,
}

impl StopKey {
    /// Calls `pressed` each time the user presses it; `None` when another
    /// program has it.
    pub fn watch(pressed: impl Fn() + Send + 'static) -> Option<Self> {
        let (tell, told) = mpsc::channel();
        thread::spawn(move || {
            if !take_key() {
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
}

impl Drop for StopKey {
    fn drop(&mut self) {
        // SAFETY: the thread has a queue since before its number was told
        // and lives until it reads this message.
        #[allow(unsafe_code)]
        unsafe {
            PostThreadMessageW(self.thread, WM_QUIT, 0, 0)
        };
    }
}

fn take_key() -> bool {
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
                MOD_CONTROL | MOD_ALT | MOD_NOREPEAT,
                u32::from(VK_ESCAPE),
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
