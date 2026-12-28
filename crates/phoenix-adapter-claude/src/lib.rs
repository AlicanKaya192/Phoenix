//! Drives the `claude` CLI as a child process and reports what it does as
//! normalised events.

mod answer;
mod cli;
mod context;
mod history;
mod instructions;
mod models;
mod newer;
mod pictures;
mod servers;
mod session;
mod steps;
mod translate;
mod usage;
mod version;
mod writing;

pub use answer::{Answer, AnswerError};
pub use cli::ClaudeCli;
pub use history::{ClaudeHistory, HistoryError, is_session_id};
pub use newer::NewerModels;
pub use pictures::clear_pictures;
pub use servers::{ServerReach, ToolServer};
pub use session::{
    APPROVE_TOOL, AdapterError, BROKER_SERVER, BrokerLink, ClaudeSession, HOOK_TIMEOUT,
    Instructions, PermissionMode, SessionConfig, SessionOutput,
};
pub use translate::{StreamError, StreamTranslator};
pub use version::{CliVersion, MINIMUM_SUPPORTED, NEWEST_KNOWN};
