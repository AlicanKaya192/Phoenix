//! Phoenix's ear: takes the microphone, waits for its name and hands on what
//! is said after it. Nothing of it leaves the computer or is kept.

pub mod ear;
pub mod name;
#[cfg(hears)]
#[allow(unsafe_code)]
pub mod reader;
mod rumble;
pub mod speech;
