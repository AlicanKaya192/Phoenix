//! Drives an agent a plugin brought: any program that speaks the Agent Client
//! Protocol over its input and output. Reports what it does as normalised
//! events and hands every approval it asks for to the caller.
//!
//! What it asks about is up to the program. Nothing here can make it ask, so
//! nobody may count on that; see `can_enforce` of the policy.

mod protocol;
mod session;

pub use protocol::{ApprovalRequest, Conversation, Inbound, Step, StreamError};
pub use session::{AcpProgram, AcpSession, AdapterError, PendingApproval, SessionOutput};
