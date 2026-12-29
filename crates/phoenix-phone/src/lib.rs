//! What the phone's app does beside drawing: it knows the computer it was
//! paired with, keeps a line to it open for as long as the app is awake, and
//! asks it for what the screen shows.
//!
//! It is a crate of its own so that it can be tried on a computer; the app
//! only passes its calls on.

mod kept;
mod phone;

pub use kept::Kept;
pub use phone::{CallTrouble, LineState, PairingTrouble, Phone, Told};
