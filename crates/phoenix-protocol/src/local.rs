//! Model servers on this computer and the models the user switched on.

use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;
use ts_rs::TS;

/// The servers Phoenix knows to look for, each at its own port.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum LocalServer {
    Ollama,
    LmStudio,
    LlamaCpp,
    Vllm,
    Jan,
}

/// What a look around this computer found.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct LocalModels {
    /// Whether Phoenix may look at all. While it is off no port is touched
    /// and `models` is empty.
    pub find: bool,
    pub models: Vec<LocalModel>,
    /// The policy file keeps them out; the search cannot be turned on.
    pub locked_by_policy: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct LocalModel {
    /// What `StartSession` takes: the server and the model's name.
    pub id: String,
    pub server: LocalServer,
    /// Always on this computer, such as `127.0.0.1:11434`.
    pub address: String,
    /// The server's own name for it, without characters that do not show.
    pub name: String,
    pub size_bytes: Option<u64>,
    /// How many parameters it has, as the server writes it, such as `30.5B`.
    pub parameters: Option<String>,
    /// Such as `Q4_K_M`.
    pub quantization: Option<String>,
    /// Whether the user switched it on; no other model is ever talked to.
    pub enabled: bool,
}

/// What the store keeps of the user's choices about local models. Both are
/// off in a new installation.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct LocalModelSettings {
    pub find: bool,
    /// The ids of the models that are switched on.
    pub enabled: BTreeSet<String>,
}

/// Something about a local model's reply that its text does not tell.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum LocalNotice {
    /// Nothing answers at the server's port, or not a model server.
    ServerUnreachable,
    /// The server runs but does not offer the model any more.
    ModelMissing,
    /// The server refused the request.
    Refused,
    /// The connection ended before the reply did.
    CutShort,
    /// The server sent something that is no part of a reply.
    Unreadable,
    Empty,
    /// The model stopped at the longest reply its server or Phoenix allows.
    LengthLimit,
    /// Even the last message alone does not fit the model.
    ContextFull,
    /// The oldest messages were left out so the rest fits.
    HistoryShortened,
    /// The model asked to use a tool; none was run.
    ToolCallIgnored,
}
