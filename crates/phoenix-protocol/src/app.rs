//! A small page an agent shows in the chat. It travels in parts and not as
//! markup, so that masking a secret can never eat a tag that follows it.

use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use ts_rs::TS;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct AppPage {
    /// The rules of its style sheet; only properties and values Phoenix knows.
    pub style: String,
    /// In order. Every element that opens closes again, but for those that
    /// hold nothing, such as `br`.
    pub parts: Vec<AppPart>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum AppPart {
    /// Plain text; nothing in it is markup.
    Text {
        text: String,
    },
    Open {
        tag: String,
        attributes: BTreeMap<String, String>,
    },
    Close {
        tag: String,
    },
}
