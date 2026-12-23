//! Drives `codex app-server` as a child process, reports what it does as
//! normalised events and hands every approval it asks for to the caller.

mod cli;
mod models;
mod protocol;
mod session;
mod version;

pub use cli::CodexCli;
pub use protocol::{
    ApprovalPolicy, ApprovalRequest, COMMAND_TOOL, Conversation, FILE_CHANGE_TOOL, Inbound,
    Sandbox, Step, StreamError, ThreadFork, ThreadSettings,
};
pub use session::{AdapterError, CodexSession, PendingApproval, SessionConfig, SessionOutput};
pub use version::{CliVersion, MINIMUM_SUPPORTED, NEWEST_KNOWN};
