//! Says Phoenix's answers aloud, on this computer only. The models are those
//! of Supertonic 3; what runs them is a part of Windows.

#[cfg(windows)]
mod runtime;
#[cfg(windows)]
mod speaker;
pub mod text;
#[cfg(windows)]
mod voice;

#[cfg(windows)]
pub use speaker::Speaker;
#[cfg(windows)]
pub use voice::{RATE, Voice};
