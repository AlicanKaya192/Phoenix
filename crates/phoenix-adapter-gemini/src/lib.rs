//! Drives `gemini --acp` as a child process, reports what it does as
//! normalised events and hands every approval it asks for to the caller.
//!
//! The CLI runs what its own policy allows without asking, and the user's
//! settings may allow anything. [`gate`] is what makes it ask every time.

mod call;
mod cli;
mod gate;
mod models;
mod protocol;
mod session;
mod version;

pub use cli::GeminiCli;
pub use gate::GateError;
pub use protocol::{ApprovalRequest, Conversation, Inbound, Step, StreamError};
pub use session::{AdapterError, GeminiSession, PendingApproval, SessionConfig, SessionOutput};
pub use version::{CliVersion, MINIMUM_SUPPORTED, NEWEST_KNOWN};
