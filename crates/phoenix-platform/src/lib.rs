//! The few things Phoenix asks of the operating system directly.

#[cfg(windows)]
mod brightness;
#[cfg(windows)]
mod clipboard;
mod curl;
#[cfg(windows)]
mod desktop;
mod full_screen;
mod group;
#[cfg(windows)]
mod installed;
mod local_time;
#[cfg(windows)]
mod lock;
#[cfg(windows)]
mod loudness;
#[cfg(windows)]
mod media;
#[cfg(windows)]
mod microphone;
#[cfg(windows)]
mod notice;
mod output;
#[cfg(windows)]
mod overlay;
mod policy_place;
mod program;
mod scratch;
mod search_path;
mod sleep;
mod terminal;

#[cfg(windows)]
pub use brightness::{battery, brightness, set_brightness};
#[cfg(windows)]
pub use clipboard::{copied_text, copies_so_far, copy_text};
pub use curl::{curl, curl_over};
#[cfg(windows)]
pub use desktop::{
    Area, Button, Combination, Element, GlobalKey, Inside, Key, OpenWindow, Picture, Press,
    area_of, bring_to_front, click, drag, element_at, focused_element, hand_keys_to, inside,
    open_windows, picture_of, picture_of_part, press, scroll, start, start_with, type_text,
    window_at,
};
pub use full_screen::is_screen_taken;
pub use group::ProcessGroup;
#[cfg(windows)]
pub use installed::{InstalledProgram, installed_programs, open_installed};
pub use local_time::utc_offset_secs;
#[cfg(windows)]
pub use lock::lock_screen;
#[cfg(windows)]
pub use loudness::{amplification, loudness, set_loudness, set_muted};
#[cfg(windows)]
pub use media::{Media, media};
#[cfg(windows)]
pub use microphone::{Loudspeaker, Microphone};
#[cfg(windows)]
pub use notice::{Notice, hear_notice_clicks, show_notice};
pub use output::{GrowingText, OutputLines, answer_of, next_until_exit};
#[cfg(windows)]
pub use overlay::{
    hide_window, in_front, is_in_front, let_clicks_through, let_take_focus, pointer, show_in_front,
};
pub use policy_place::{may_be_changed, policy_file};
pub use program::{OWN_VARIABLES, ProgramError, names_a_program, program, without_own_variables};
pub use scratch::{
    copy_into_scratch, is_scratch_name, make_scratch_folder, names_scratch_folder,
    restore_scratch_folder, scratch_folder_of,
};
pub use search_path::search_path;
pub use sleep::SleepInhibitor;
pub use terminal::{Shell, Terminal, TerminalOutput, TerminalSize, users_shell};
