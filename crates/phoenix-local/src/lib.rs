//! Finds the model servers that run on this computer and talks to the
//! models they offer. Nothing here ever connects to another computer.

mod chat;
mod http;
mod servers;
mod session;

pub use chat::{ChatMessage, ChatRole};
pub use servers::{
    Endpoint, FoundModel, KNOWN_ENDPOINTS, LOOK_WAIT, look, look_at, model_id, read_model_id,
};
pub use session::{ChatConfig, ChatOutput, ChatSession, HISTORY_LIMIT, answer};
