//! The servers in the agent CLIs' own settings files. The files are read
//! when the user asks and never written; they also hold sign-in details, so
//! only the servers are looked at and no error tells what stood there.

use super::toml;
use phoenix_protocol::{
    AgentKind, McpCliFileState, McpEndpoint, McpServerDraft, McpVariable, SecretText,
};
use serde_json::{Map, Value};
use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};

/// The CLI keeps its history in the same file, so it can be large.
const SIZE_LIMIT: u64 = 32 * 1024 * 1024;
/// How both CLIs' users write "take this from the environment". Phoenix
/// passes text on as it is.
const REFERENCE: &str = "${";
/// Settings that change what is started or sent, which Phoenix cannot keep.
const NOT_CARRIED_OVER: &[&str] = &[
    "headersHelper",
    "oauth",
    "cwd",
    "env_vars",
    "bearer_token_env_var",
    "env_http_headers",
];

/// Where one agent CLI keeps its servers.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CliFile {
    pub agent: AgentKind,
    pub path: PathBuf,
}

/// A server as a file has it; `draft` is `None` when Phoenix cannot take
/// it over as it is.
pub(super) struct Found {
    pub name: String,
    pub draft: Option<McpServerDraft>,
}

pub(super) fn read(file: &CliFile) -> (McpCliFileState, Vec<Found>) {
    let text = match text_of(&file.path) {
        Ok(text) => text,
        Err(state) => return (state, Vec::new()),
    };
    let (settings, key) = match file.agent {
        AgentKind::Codex => (toml::read(&text), "mcp_servers"),
        AgentKind::Claude | AgentKind::Gemini | AgentKind::Local | AgentKind::Plugin => {
            (serde_json::from_str(&text).ok(), "mcpServers")
        }
    };
    let servers = match settings {
        Some(Value::Object(mut settings)) => settings.remove(key),
        _ => return (McpCliFileState::Unreadable, Vec::new()),
    };
    match servers {
        None | Some(Value::Null) => (McpCliFileState::Read, Vec::new()),
        Some(Value::Object(servers)) => {
            let found = servers
                .into_iter()
                .map(|(name, entry)| Found {
                    draft: draft(&name, &entry),
                    name,
                })
                .collect();
            (McpCliFileState::Read, found)
        }
        Some(_) => (McpCliFileState::Unreadable, Vec::new()),
    }
}

fn text_of(path: &Path) -> Result<String, McpCliFileState> {
    let file = fs::metadata(path).map_err(|error| match error.kind() {
        ErrorKind::NotFound => McpCliFileState::Missing,
        _ => McpCliFileState::Unreadable,
    })?;
    if !file.is_file() || file.len() > SIZE_LIMIT {
        return Err(McpCliFileState::Unreadable);
    }
    fs::read_to_string(path).map_err(|_| McpCliFileState::Unreadable)
}

fn draft(name: &str, entry: &Value) -> Option<McpServerDraft> {
    let entry = entry.as_object()?;
    if NOT_CARRIED_OVER.iter().any(|key| entry.contains_key(*key)) {
        return None;
    }
    let kind = match entry.get("type") {
        None => None,
        Some(kind) => Some(kind.as_str()?),
    };
    let (endpoint, variables) = match (entry.get("command"), entry.get("url"), kind) {
        (Some(command), None, None | Some("stdio")) => {
            let args = match entry.get("args") {
                None => Vec::new(),
                Some(args) => args.as_array()?.iter().map(plain).collect::<Option<_>>()?,
            };
            let command = plain(command)?;
            (McpEndpoint::Command { command, args }, entry.get("env"))
        }
        (None, Some(url), None | Some("http" | "streamable-http")) => {
            let headers = entry.get("headers").or_else(|| entry.get("http_headers"));
            (McpEndpoint::Address { url: plain(url)? }, headers)
        }
        _ => return None,
    };
    let variables = match variables {
        None => Vec::new(),
        Some(variables) => variables_of(variables.as_object()?)?,
    };
    Some(McpServerDraft {
        name: name.to_owned(),
        endpoint,
        variables,
    })
}

/// Text that means itself.
fn plain(value: &Value) -> Option<String> {
    value
        .as_str()
        .filter(|text| !text.contains(REFERENCE))
        .map(str::to_owned)
}

/// A value that only points at the environment comes without one; the user
/// then gives it.
fn variables_of(entries: &Map<String, Value>) -> Option<Vec<McpVariable>> {
    entries
        .iter()
        .map(|(name, value)| {
            let text = value.as_str()?;
            Some(McpVariable {
                name: name.clone(),
                value: plain(value).map(|_| SecretText(text.to_owned())),
            })
        })
        .collect()
}
