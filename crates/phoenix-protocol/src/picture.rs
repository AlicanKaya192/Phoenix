//! A picture of one window, taken by the user to go with a message.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// How many go with one message.
pub const MOST_PICTURES: usize = 4;

/// A window that can be pictured now.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct PictureWindow {
    /// Stands for the window while it is open.
    pub id: String,
    /// The program's name, such as notepad.
    pub program: String,
    pub title: String,
}

/// A picture the user has not sent yet; only the window sees it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct TakenPicture {
    /// Names it when the message is sent.
    pub id: String,
    pub program: String,
    pub title: String,
    pub width: u32,
    pub height: u32,
    /// A PNG, as base64.
    pub png: String,
}

/// What the record keeps of a picture that went to an agent: not the picture,
/// and not the title, which may tell what was in the window.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct SentPicture {
    pub program: String,
    pub width: u32,
    pub height: u32,
}
