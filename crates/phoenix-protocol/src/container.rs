//! Running an agent in a container: what the window asks about it and is
//! told.

use crate::event::AgentKind;
use crate::mcp::SecretText;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// As many names as a person looks through.
pub const MOST_CONTAINER_HOSTS: usize = 50;

/// How an agent in a container gets to its model.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum ContainerSignIn {
    /// With a key of the user's. It stays outside the container; Phoenix puts
    /// it in each request on its way.
    #[default]
    Key,
    /// The CLI's own sign-in, made by the user in the container. The CLI
    /// keeps it in there, where the agent could read it.
    Own,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "do", rename_all = "snake_case")]
#[ts(export)]
pub enum ContainerRequest {
    Look,
    /// Holds for the sessions that begin from then on.
    Switch {
        on: bool,
    },
    /// Lets the containers out to this name.
    AllowHost {
        host: String,
    },
    ForgetHost {
        host: String,
    },
    ChooseSignIn {
        agent: AgentKind,
        sign_in: ContainerSignIn,
    },
    SaveKey {
        agent: AgentKind,
        #[ts(type = "string")]
        key: SecretText,
    },
    RemoveKey {
        agent: AgentKind,
    },
    /// Has the user's Docker make the agent's image. It is answered at once;
    /// how far it is, is asked for with `Look`.
    Build {
        agent: AgentKind,
    },
    /// Opens a container for the CLI's own sign-in, which the shell then
    /// starts in a terminal.
    SignIn {
        agent: AgentKind,
    },
    /// Takes away the images and what the CLIs kept in them.
    Clear,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum ContainerReply {
    State {
        state: ContainerState,
    },
    /// The container of this name waits for the sign-in.
    SignInReady {
        container: String,
    },
    /// Nothing has changed.
    Refused {
        refusal: ContainerRefusal,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct ContainerState {
    pub on: bool,
    pub engine: ContainerEngine,
    /// The names a container may reach.
    pub hosts: Vec<String>,
    /// The agents that can run in one.
    pub agents: Vec<ContainedAgent>,
}

/// The user's Docker.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum ContainerEngine {
    Missing,
    NotRunning,
    /// It runs containers of Windows, and the agents need one of Linux.
    WindowsContainers,
    Ready,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct ContainedAgent {
    pub agent: AgentKind,
    pub image: ContainerImage,
    pub sign_in: ContainerSignIn,
    pub has_key: bool,
    /// Whether the CLI in the container is signed in; `None` while that
    /// cannot be asked.
    pub signed_in: Option<bool>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "status", rename_all = "snake_case")]
#[ts(export)]
pub enum ContainerImage {
    Missing,
    /// The last line Docker said.
    Building {
        line: String,
    },
    Failed {
        line: String,
    },
    Ready,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum ContainerRefusal {
    /// Not the name of a computer on the internet.
    BadHost,
    TooManyHosts,
    BadKey,
    /// The system's place for keys did not take the key.
    VaultFailed,
    /// This agent cannot run in a container.
    NotThisAgent,
    /// Docker is not there or does not run.
    NoEngine,
    ImageMissing,
    /// The container did not start, or did not go away.
    EngineFailed,
}

/// Why an agent that is to run in a container cannot.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum ContainerProblem {
    NotThisAgent,
    NoEngine,
    ImageMissing,
    /// There is no key, and the CLI in there was not signed in.
    SignInMissing,
    NotStarted,
}
