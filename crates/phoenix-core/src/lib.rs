//! The session manager behind the Phoenix core process.

mod agent;
mod awake;
mod core;
mod loop_guard;
mod recorder;
mod secret;
mod session;

pub use agent::{AgentLauncher, AgentOutput, AgentSession, ClaudeLauncher, LaunchRequest};
pub use awake::KeepAwake;
pub use core::{BrokerAnswer, Core, CoreError, PermissionSettings, SecretRun};
pub use loop_guard::{SUGGEST_STOP_AT, WARN_AT};
pub use recorder::Recorder;
