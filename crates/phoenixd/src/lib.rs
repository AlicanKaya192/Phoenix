//! The Phoenix core process: a loopback server in front of the session
//! manager.

mod api;
mod audit;
mod batches;
mod board;
mod bridge;
mod browser;
mod computer;
mod gate;
mod hooks;
mod making;
mod memory;
mod notice;
mod past;
mod phones;
mod plugins;
mod routines;
mod server;
mod service;
pub mod usage;
mod watcher;
mod web_page;
mod webhook;
mod workspace;

pub use api::API_PORTS;
pub use audit::AuditSources;
pub use bridge::tend_bridge;
pub use browser::ThisBrowser;
pub use gate::{Gate, Handshake, Rejection, Role};
pub use hooks::tend_hooks;
pub use making::making_programs;
pub use memory::merge_memories;
pub use notice::tell_finishes;
pub use past::OtherPrograms;
pub use phoenix_protocol::SUB_PROTOCOL;
pub use phones::PhonePlace;
pub use plugins::tend_plugins;
pub use routines::{tend_later, tend_routines};
pub use server::{Server, Service};
pub use service::CoreService;
pub use watcher::watch_agents;
pub use web_page::WEB_PAGE_PORTS;
pub use webhook::{WEBHOOK_PORTS, tend_github};
pub use workspace::{Workspace, WorkspaceError, keep_checkpoints};
