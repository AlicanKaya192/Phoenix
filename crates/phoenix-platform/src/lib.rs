//! The few things Phoenix asks of the operating system directly.

mod full_screen;
mod group;
mod sleep;

pub use full_screen::is_screen_taken;
pub use group::ProcessGroup;
pub use sleep::SleepInhibitor;
