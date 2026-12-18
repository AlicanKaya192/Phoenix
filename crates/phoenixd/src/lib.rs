//! The Phoenix core process: a loopback server in front of the session
//! manager.

mod gate;
mod server;

pub use gate::{Gate, Handshake, Rejection, Role, SUB_PROTOCOL};
pub use server::{Server, Service};
