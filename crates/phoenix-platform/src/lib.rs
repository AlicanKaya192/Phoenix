//! The few things Phoenix asks of the operating system directly.

mod full_screen;
mod group;
#[cfg(windows)]
mod overlay;
mod program;
mod sleep;

pub use full_screen::is_screen_taken;
pub use group::ProcessGroup;
#[cfg(windows)]
pub use overlay::{Area, clip_window, hide_window, is_in_front, show_in_front};
pub use program::{ProgramError, names_a_program, program};
pub use sleep::SleepInhibitor;
