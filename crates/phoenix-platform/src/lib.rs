//! The few things Phoenix asks of the operating system directly.

mod group;
mod sleep;

pub use group::ProcessGroup;
pub use sleep::SleepInhibitor;
