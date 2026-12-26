//! Plugins: programs of somebody else's that the user takes in from a folder
//! of this computer. Each runs by itself beside Phoenix. It hears that
//! something happened, or gives the agents tools; what was said, and writing
//! into a chat, are for the user to open.

use crate::api::ApiEventKind;
use crate::mcp::{McpVariableState, SecretText};
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// The file in a plugin's folder that says what it is.
pub const PLUGIN_FILE: &str = "phoenix-eklenti.json";
/// Stands in a plugin's command for the folder Phoenix keeps it in.
pub const PLUGIN_FOLDER: &str = "{folder}";

/// A program and what it is told, as the plugin's file has them.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct PluginCommand {
    /// A file of the plugin's folder, or a name found in `PATH`.
    pub command: String,
    #[serde(default)]
    pub args: Vec<String>,
}

/// The program that hears what happens, a line of JSON at a time.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct PluginListener {
    pub run: PluginCommand,
    pub kinds: Vec<ApiEventKind>,
    /// It would like to read what is said, too.
    pub reads: bool,
    /// It would like to write into chats.
    pub writes: bool,
}

/// What a plugin says of itself and asks for.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct PluginAbout {
    /// Its tools are called `mcp__<id>__<tool>`.
    pub id: String,
    pub name: String,
    pub version: String,
    pub publisher: String,
    pub description: String,
    pub listener: Option<PluginListener>,
    /// The MCP server that gives the agents its tools.
    pub tools: Option<PluginCommand>,
    /// An agent of its own, which speaks the Agent Client Protocol.
    #[serde(default)]
    pub agent: Option<PluginCommand>,
    /// Where it says it goes on the internet. Nothing holds it to that.
    pub sites: Vec<String>,
}

/// A plugin in a folder, before it is taken in.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct PluginOffer {
    pub about: PluginAbout,
    pub folder: String,
    /// The names of the values it needs, such as a key.
    pub values: Vec<String>,
    pub files: u32,
    /// Stands for its file and every byte of the folder; the user's yes must
    /// echo it.
    pub fingerprint: String,
    /// The version that is there already and would go.
    pub replaces: Option<String>,
}

/// How a plugin stands.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum PluginState {
    Off,
    /// It has nothing that runs by itself; chats started from now on have its
    /// tools.
    Ready,
    Running,
    /// Its listener ended by itself.
    Ended {
        code: Option<i32>,
    },
    NotStarted,
    /// It wrote into chats more often than a program should, and was stopped.
    WroteTooOften,
    /// This file of it is not the one that was taken in.
    Changed {
        file: String,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct Plugin {
    pub about: PluginAbout,
    /// Where it was taken in from.
    pub folder: String,
    pub values: Vec<McpVariableState>,
    pub fingerprint: String,
    pub enabled: bool,
    pub may_read: bool,
    pub may_write: bool,
    pub state: PluginState,
}

/// What the window asks about the plugins. No agent's token takes these.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum PluginRequest {
    List,
    /// Reads the folder and starts nothing.
    LookAt {
        folder: String,
    },
    /// Takes a copy of the folder in, switched off.
    Install {
        folder: String,
        fingerprint: String,
    },
    SetValue {
        id: String,
        name: String,
        #[ts(type = "string")]
        value: SecretText,
    },
    /// Also starts one again, and changes what it may.
    SwitchOn {
        id: String,
        fingerprint: String,
        may_read: bool,
        may_write: bool,
    },
    SwitchOff {
        id: String,
    },
    /// Forgets it with its values and removes Phoenix's copy. The folder it
    /// came from stays.
    Remove {
        id: String,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum PluginReply {
    Plugins { plugins: Vec<Plugin> },
    Offer { offer: Box<PluginOffer> },
    Refused { refusal: PluginRefusal },
}

/// Why nothing was changed.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "reason", rename_all = "snake_case")]
#[ts(export)]
pub enum PluginRefusal {
    /// It is no longer in the list.
    Unknown,
    FolderUnreadable,
    /// The folder has no [`PLUGIN_FILE`].
    NoPluginFile,
    /// `why` is what the reader of the file says, in English.
    FileNotUnderstood {
        why: String,
    },
    /// It is written for a Phoenix that is newer than this one.
    MadeForNewer,
    IdInvalid,
    /// An MCP server of the user's has this name.
    NameTaken,
    /// It neither listens nor has tools.
    AsksNothing,
    /// The command is no file of the folder and no bare name.
    CommandInvalid {
        command: String,
    },
    ValueNameInvalid {
        name: String,
    },
    TooLarge,
    /// A link could lead out of the folder.
    LinkInside {
        file: String,
    },
    /// A secret stands in its file, where it could be read.
    SecretInText,
    /// What the user saw is no longer what stands there.
    NotWhatWasSeen,
    Changed {
        file: String,
    },
    ValueMissing {
        name: String,
    },
    VaultFailed,
    /// The files could not be copied or removed.
    CopyFailed,
    LockedByPolicy,
}
