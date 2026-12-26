//! The logins the user keeps for the browser of the agents. Their values go
//! one way only: from the window to the system's credential store.

use crate::mcp::SecretText;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

pub const MOST_LOGINS: usize = 100;
/// In characters.
pub const LONGEST_LOGIN_NAME: usize = 60;

/// What the window asks about the kept logins.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum LoginRequest {
    Look,
    Switch { on: bool },
    Add { login: NewLogin },
    Remove { id: String },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct NewLogin {
    /// What the user calls it. Agents are told it.
    pub name: String,
    /// The site, with its port where it has one of its own.
    pub place: String,
    #[ts(type = "string | null")]
    pub username: Option<SecretText>,
    #[ts(type = "string | null")]
    pub password: Option<SecretText>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum LoginReply {
    Listing { listing: LoginListing },
    Refused { refusal: LoginRefusal },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct LoginListing {
    pub on: bool,
    /// Agents have the browser these are filled in with.
    pub browser_on: bool,
    pub logins: Vec<KeptLogin>,
    /// The newest first.
    pub fills: Vec<PastFill>,
}

/// A login without its values.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct KeptLogin {
    pub id: String,
    pub name: String,
    pub place: String,
    pub has_username: bool,
    pub has_password: bool,
    /// The site is on this computer, where an agent may have written it.
    pub is_local: bool,
}

/// One time an agent wanted a form filled in.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct PastFill {
    #[ts(type = "number")]
    pub at_ms: u64,
    /// Where the page was; empty where that is no place to fill in.
    pub place: String,
    pub outcome: FillOutcome,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum FillOutcome {
    /// After the user's yes.
    Filled,
    /// No login is kept for that place.
    NoLogin,
    /// The form is sent to somewhere else.
    SentElsewhere,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum LoginRefusal {
    /// The vault is off.
    Off,
    BadName,
    /// The place has one of that name.
    SameName,
    /// It is no name of a site.
    BadPlace,
    /// Neither a user name nor a password.
    NoValue,
    /// Too long, or with a character no field takes.
    BadValue,
    TooMany,
    /// The system's credential store did not do it.
    VaultFailed,
}
