//! The few things Phoenix asks of the operating system directly.

mod full_screen;
mod group;
mod output;
#[cfg(windows)]
mod overlay;
mod policy_place;
mod program;
mod scratch;
mod sleep;

pub use full_screen::is_screen_taken;
pub use group::ProcessGroup;
pub use output::next_until_exit;
#[cfg(windows)]
pub use overlay::{hide_window, is_in_front, let_clicks_through, pointer, show_in_front};
pub use policy_place::{may_be_changed, policy_file};
pub use program::{OWN_VARIABLES, ProgramError, names_a_program, program, without_own_variables};
pub use scratch::{
    copy_into_scratch, is_scratch_name, make_scratch_folder, names_scratch_folder,
    scratch_folder_of,
};
pub use sleep::SleepInhibitor;
