//! The session manager behind the Phoenix core process.

mod agent;
mod awake;
mod core;
mod diagnostics;
mod fork;
mod guidelines;
mod handoff;
mod local;
mod loop_guard;
mod question;
mod recorder;
mod saved_rules;
mod secret;
mod session;
mod slots;
mod suggest;
mod transfer;
mod tree;
mod vault;

pub use agent::{
    AgentApproval, AgentFork, AgentLauncher, AgentOutput, AgentSession, ClaudeLauncher,
    CodexLauncher, EitherSession, LaunchRequest, Launchers, ModelsError,
};
pub use awake::KeepAwake;
pub use core::{
    BrokerAnswer, Core, CoreError, NewSession, PermissionSettings, SecretRun, guideline_candidates,
};
pub use loop_guard::{SUGGEST_STOP_AT, WARN_AT};
pub use phoenix_adapter_claude::Answer;
pub use phoenix_permission::may_change_files;
pub use recorder::{Recorder, now_ms};
pub use slots::HeldTurns;
pub use vault::{DoorError, VaultAnswer, VaultDoor, VaultKey};
