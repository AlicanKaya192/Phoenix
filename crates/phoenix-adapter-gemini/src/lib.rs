//! Drives `agy acp`, the Antigravity CLI, as a child process, reports what it
//! does as normalised events and hands every approval it asks for to the
//! caller. It is Google's CLI for the Gemini models: the older `gemini` signs
//! in no personal account any more.
//!
//! The CLI runs what its settings allow without asking, and those of the user
//! may allow anything. [`gate`] is what makes it ask every time.

mod call;
mod cli;
mod gate;
mod models;
mod protocol;
mod session;
mod skills;
mod usage;
mod version;

pub use cli::GeminiCli;
pub use gate::GateError;
pub use protocol::{ApprovalRequest, Conversation, Inbound, Step, StreamError};
pub use session::{
    AdapterError, GeminiSession, GivenServer, Helper, PendingApproval, ServerReach, SessionConfig,
    SessionOutput,
};
pub use skills::{SKILLS_IN_HOME, SKILLS_IN_PROJECT};
pub use version::{CliVersion, MINIMUM_SUPPORTED, NEWEST_KNOWN};
