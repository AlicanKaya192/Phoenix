//! The Phoenix core process: a loopback server in front of the session
//! manager.

mod computer;
mod gate;
mod server;
mod service;
pub mod usage;

pub use gate::{Gate, Handshake, Rejection, Role};
pub use phoenix_protocol::SUB_PROTOCOL;
pub use server::{Server, Service};
pub use service::CoreService;
