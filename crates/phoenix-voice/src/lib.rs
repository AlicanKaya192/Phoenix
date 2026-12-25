//! Says Phoenix's answers aloud, on this computer only. The models are those
//! of Supertonic 3; what runs them is a part of Windows.

mod numbers;
pub mod quiet;
pub mod reading;
#[cfg(windows)]
mod speaker;
pub mod text;
#[cfg(windows)]
mod voice;

#[cfg(windows)]
pub use speaker::{Speaker, Wish};
#[cfg(windows)]
pub use voice::{RATE, Voice};
