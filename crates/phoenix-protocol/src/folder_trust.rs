//! What an agent reads in a folder as it starts, before Phoenix is asked
//! about anything it does.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// A folder no agent is started in until the user trusts the files found.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct UntrustedFolder {
    pub folder: String,
    /// By their paths from the folder; one above it begins with `../`.
    pub files: Vec<String>,
    /// Stands for these files as they are; the user's yes must echo it.
    pub fingerprint: String,
}
