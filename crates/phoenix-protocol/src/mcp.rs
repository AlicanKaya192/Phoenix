//! The MCP servers the user gives to the agents. A value (an environment
//! variable, a header) only travels towards the core; the window is told
//! whether there is one, never what it is.

use crate::event::AgentKind;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fmt;
use ts_rs::TS;

/// A value nobody may read back: it does not show in debug output.
#[derive(Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(transparent)]
pub struct SecretText(pub String);

impl fmt::Debug for SecretText {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("SecretText(hidden)")
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum McpEndpoint {
    /// A program of this computer, started without a shell; every argument
    /// reaches it as it stands here.
    Command { command: String, args: Vec<String> },
    /// `https://…`, or `http://127.0.0.1…`.
    Address { url: String },
}

/// One variable of a server as the user writes it: an environment variable
/// of a program, or a header of an address.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct McpVariable {
    pub name: String,
    /// `None` keeps the value that is already stored under this name.
    #[ts(type = "string | null")]
    pub value: Option<SecretText>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct McpServerDraft {
    pub name: String,
    pub endpoint: McpEndpoint,
    pub variables: Vec<McpVariable>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct McpVariableState {
    pub name: String,
    pub has_value: bool,
}

/// Whether the user has said yes to what the server runs.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum McpApproval {
    Never,
    /// To something else than what stands there now.
    Changed,
    Approved,
}

/// Whether the user signed in to the server with an account of theirs.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum McpAccount {
    #[default]
    None,
    Connected,
    /// The service lets it in no longer; the user has to sign in again.
    Ended,
}

/// The last time the server was tried as it is now.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct McpTrialMark {
    pub at_ms: u64,
    /// `None` when it did not answer.
    pub tools: Option<u32>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct McpServer {
    pub id: String,
    /// Its tools are called `mcp__<name>__<tool>`.
    pub name: String,
    pub endpoint: McpEndpoint,
    pub variables: Vec<McpVariableState>,
    /// Stands for the endpoint and the names of the variables; the user's
    /// yes must echo it.
    pub fingerprint: String,
    pub approval: McpApproval,
    pub enabled: bool,
    pub last_trial: Option<McpTrialMark>,
    #[serde(default)]
    pub account: McpAccount,
}

/// What the window asks about the servers.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum McpRequest {
    List,
    /// Adds a server, switched off, or changes the one `id` names.
    Save {
        id: Option<String>,
        draft: McpServerDraft,
    },
    /// Forgets the server and its values.
    Remove {
        id: String,
    },
    /// `fingerprint` is of what the user saw and said yes to.
    SwitchOn {
        id: String,
        fingerprint: String,
    },
    SwitchOff {
        id: String,
    },
    /// Starts the server this once, reads its list of tools and stops it.
    Try {
        id: String,
        fingerprint: String,
    },
    /// Asks the server at an address where the user signs in to it.
    Connect {
        id: String,
        fingerprint: String,
    },
    /// Waits for the user on that page, and switches the server on. `said`
    /// is what the page tells them that they come back to.
    AwaitAccount {
        id: String,
        fingerprint: String,
        said: String,
    },
    /// Nobody waits for them any more.
    GiveUpAccount {
        id: String,
    },
    /// Gives the account back and forgets it.
    Disconnect {
        id: String,
    },
    /// Reads the agent CLIs' own settings files. Nothing else does.
    ReadCliFiles,
    /// Adds servers the user picked among those; they come switched off.
    Import {
        picks: Vec<McpImportPick>,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum McpReply {
    Servers {
        servers: Vec<McpServer>,
    },
    Tried {
        trial: McpTrial,
    },
    CliFiles {
        files: Vec<McpCliFile>,
    },
    /// The page the user's browser is to open.
    SignIn {
        url: String,
    },
    /// Nothing was changed or started.
    Refused {
        refusal: McpRefusal,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "reason", rename_all = "snake_case")]
#[ts(export)]
pub enum McpRefusal {
    /// The server is no longer in the list.
    Unknown,
    NameInvalid,
    /// Phoenix's own servers begin with this.
    NameReserved,
    NameTaken,
    CommandMissing,
    /// A program is a bare name found in `PATH` or a whole path; a path
    /// below the project would let the project choose what runs.
    CommandNotAbsolute,
    /// It holds a line break or a character that does not show.
    TextInvalid,
    /// A secret stands in the command or address, where it could be read.
    SecretInText,
    AddressNotAllowed,
    VariableInvalid {
        name: String,
    },
    VariableRepeated {
        name: String,
    },
    ValueInvalid {
        name: String,
    },
    ValueMissing {
        name: String,
    },
    /// What the user saw is no longer what stands there.
    NotWhatWasSeen,
    /// The system's credential store did not take or give the values.
    VaultFailed,
    /// The policy file allows no MCP server to run.
    LockedByPolicy,
    /// The server asks nobody who they are.
    SignInNotOffered,
    /// Its service lets in only programs that were made known to it by hand.
    SignInNeedsRegistration,
    /// The server or its service did not answer.
    SignInUnreachable,
    /// What the server says of its service does not fit together, and could
    /// lead the token elsewhere.
    SignInNotSafe,
    /// The user said no there, or the service did.
    SignInRefused,
    SignInTimedOut,
    SignInGivenUp,
}

/// What came of trying a server.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum McpTrial {
    Answered {
        tools: Vec<McpTool>,
        /// Whether the server has more than these.
        more: bool,
    },
    ProgramNotFound,
    /// Windows runs `.cmd` and `.bat` files through its shell, and this
    /// argument could mean something else there.
    ArgumentNotSafe {
        argument: String,
    },
    NotStarted,
    /// It ended before it had answered.
    Ended {
        code: Option<i32>,
    },
    TimedOut,
    TooMuchOutput,
    /// What it wrote is no answer of an MCP server.
    NotUnderstood,
    /// Phoenix only tries programs.
    AddressNotTried,
}

/// What a server says about one of its tools, without characters that do
/// not show and cut to a readable length. It is data, never an instruction.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct McpTool {
    pub name: String,
    pub description: String,
}

/// One settings file of an agent CLI and the servers in it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct McpCliFile {
    pub agent: AgentKind,
    pub path: String,
    pub state: McpCliFileState,
    pub servers: Vec<McpCandidate>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum McpCliFileState {
    Read,
    Missing,
    /// Too large, not text or not in the form the CLI writes.
    Unreadable,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct McpCandidate {
    pub name: String,
    /// `None` when the entry cannot be read.
    pub endpoint: Option<McpEndpoint>,
    /// The names only.
    pub variables: Vec<String>,
    /// Stands for what the user sees here; the pick must echo it.
    pub fingerprint: String,
    pub state: McpCandidateState,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum McpCandidateState {
    Offered,
    /// A server of this name is in the list.
    AlreadyAdded,
    /// The entry uses something Phoenix does not read, such as `${NAME}`.
    NotUnderstood,
    Refused {
        refusal: McpRefusal,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct McpImportPick {
    pub agent: AgentKind,
    pub name: String,
    pub fingerprint: String,
}

/// What the helper is to start for the agent CLI. Goes to the helper only.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct McpLaunch {
    pub command: String,
    pub args: Vec<String>,
    #[ts(type = "Record<string, string>")]
    pub environment: BTreeMap<String, SecretText>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn debug_output_does_not_show_a_value() {
        let draft = McpServerDraft {
            name: "db".to_owned(),
            endpoint: McpEndpoint::Command {
                command: "db".to_owned(),
                args: Vec::new(),
            },
            variables: vec![McpVariable {
                name: "PAROLA".to_owned(),
                value: Some(SecretText("gizli-deger".to_owned())),
            }],
        };

        let shown = format!("{draft:?}");

        assert!(shown.contains("PAROLA"));
        assert!(!shown.contains("gizli-deger"), "{shown}");
    }
}
