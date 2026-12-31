//! Phoenix's ear: takes the microphone, waits for its name and hands on what
//! is said after it. Nothing of it leaves the computer or is kept.

#[cfg(hears)]
mod before;
pub mod dictation;
pub mod ear;
pub mod echo;
pub mod language;
mod made_up;
pub mod name;
pub mod over;
#[cfg(hears)]
mod picture;
#[cfg_attr(not(hears), allow(dead_code))]
pub mod played;
#[cfg(hears)]
#[allow(unsafe_code)]
pub mod reader;
mod rumble;
#[cfg(hears)]
pub mod scribe;
#[cfg(hears)]
pub mod slower;
pub mod speech;
