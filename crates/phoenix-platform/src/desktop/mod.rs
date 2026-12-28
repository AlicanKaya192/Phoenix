//! The windows of other programs: which are open, what one looks like, what
//! stands at a point of it, and the pointer and keys to work in it with.
//!
//! Everything is in physical pixels of the whole screen. A window is its
//! handle (`HWND`).

mod element;
mod global_key;
mod input;
mod open;
mod picture;

pub use element::{Element, element_at, focused_element, hidden_fields, parts_of};
pub(crate) use element::{function, release};
pub use global_key::{Combination, GlobalKey, Press};
pub use input::{Button, Key, click, drag, press, scroll, type_text};
pub(crate) use open::program_of_process;
pub use open::{
    Area, OpenWindow, area_of, bring_to_front, hand_keys_to, open_windows, start, start_with,
    window_at,
};
pub use picture::{Picture, picture_of, picture_of_part};

use windows_sys::Win32::UI::HiDpi::{
    DPI_AWARENESS_CONTEXT, DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2, SetThreadDpiAwarenessContext,
};

/// Without it the system would tell this thread of a smaller screen than
/// there is, whenever the user has text and windows enlarged.
struct TruePixels(DPI_AWARENESS_CONTEXT);

impl TruePixels {
    fn on_this_thread() -> Self {
        // SAFETY: the call takes a value the system knows and changes this
        // thread only.
        #[allow(unsafe_code)]
        Self(unsafe { SetThreadDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2) })
    }
}

impl Drop for TruePixels {
    fn drop(&mut self) {
        if !self.0.is_null() {
            // SAFETY: as above; the value is the one the system gave.
            #[allow(unsafe_code)]
            unsafe {
                SetThreadDpiAwarenessContext(self.0)
            };
        }
    }
}
