//! The few things Phoenix asks of the operating system directly.

mod full_screen;
mod group;
#[cfg(windows)]
mod overlay;
mod sleep;

pub use full_screen::is_screen_taken;
pub use group::ProcessGroup;
#[cfg(windows)]
pub use overlay::{hide_window, is_in_front, let_clicks_through, pointer, show_in_front};
pub use sleep::SleepInhibitor;
