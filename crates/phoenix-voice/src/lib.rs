//! Says Phoenix's answers aloud, on this computer only. The models are those
//! of Supertonic 3, for Turkish of EMA Lightning and for Chinese of MeloTTS;
//! what runs them is a part of Windows.

#[cfg(windows)]
mod chinese;
mod counted;
#[cfg_attr(not(windows), allow(dead_code))]
mod english;
#[cfg_attr(not(windows), allow(dead_code))]
mod names;
#[cfg(windows)]
mod noise;
mod numbers;
pub mod quiet;
pub mod reading;
#[cfg(windows)]
mod said;
#[cfg(windows)]
mod speaker;
pub mod text;
#[cfg_attr(not(windows), allow(dead_code))]
mod timeline;
#[cfg(windows)]
mod turkish;
#[cfg(windows)]
mod voice;
#[cfg(windows)]
mod voices;

#[cfg(windows)]
pub use said::Said;
#[cfg(windows)]
pub use speaker::{Speaker, Wish};
#[cfg(windows)]
pub use voices::Voices;
