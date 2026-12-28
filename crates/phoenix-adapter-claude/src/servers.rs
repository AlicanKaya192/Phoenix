//! The MCP servers a session is given, in the form `--mcp-config` takes.
//!
//! What stands here ends up on the CLI's command line, where every program
//! of this computer can read it. So neither a secret nor what a server runs
//! is written down: the CLI starts Phoenix's helper, and the helper asks
//! the core.

use crate::session::BROKER_SERVER;
use serde_json::{Map, Value, json};

/// A server beside Phoenix's own `phoenix`. Every server Phoenix gives a
/// session goes through this one type.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ToolServer {
    pub name: String,
    pub reach: ServerReach,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ServerReach {
    /// The helper is the server, or becomes it, when it is started with
    /// these arguments.
    Helper { arguments: Vec<String> },
    /// The CLI connects to it itself. The helper prints the headers when it
    /// is started with these arguments; `None` when there are none.
    Address {
        url: String,
        headers_from: Option<Vec<String>>,
    },
}

/// How the CLI starts Phoenix's helper, wherever it runs itself.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct HelperCommand {
    pub program: String,
    /// What stands before the helper's own arguments.
    pub leading: Vec<String>,
}

impl HelperCommand {
    fn with(&self, arguments: &[String]) -> Vec<String> {
        [&self.leading, arguments].concat()
    }
}

pub(crate) fn mcp_config(helper: &HelperCommand, servers: &[ToolServer]) -> Value {
    let mut entries: Map<String, Value> = servers
        .iter()
        .map(|server| (server.name.clone(), entry(helper, &server.reach)))
        .collect();
    // Last, so that no other server can take its place.
    entries.insert(
        BROKER_SERVER.to_owned(),
        started_by_helper(helper, &["mcp".to_owned()]),
    );
    json!({ "mcpServers": entries })
}

fn entry(helper: &HelperCommand, reach: &ServerReach) -> Value {
    match reach {
        ServerReach::Helper { arguments } => started_by_helper(helper, arguments),
        ServerReach::Address { url, headers_from } => {
            let mut entry = json!({ "type": "http", "url": url });
            if let Some(arguments) = headers_from {
                entry["headersHelper"] = json!(shell_command(helper, arguments));
            }
            entry
        }
    }
}

fn started_by_helper(helper: &HelperCommand, arguments: &[String]) -> Value {
    json!({ "command": helper.program, "args": helper.with(arguments) })
}

/// A command for the shell the CLI runs its helpers in. The arguments are
/// Phoenix's own words and server names, which hold nothing a shell reads.
pub(crate) fn shell_command(helper: &HelperCommand, arguments: &[String]) -> String {
    format!(
        "\"{}\" {}",
        helper.program.replace('\\', "/"),
        helper.with(arguments).join(" ")
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn helper() -> HelperCommand {
        HelperCommand {
            program: "C:\\Program Files\\Phoenix\\phoenix-broker.exe".to_owned(),
            leading: Vec::new(),
        }
    }

    #[test]
    fn each_way_to_a_server_is_written_as_the_cli_reads_it() {
        let servers = [
            ToolServer {
                name: "db".to_owned(),
                reach: ServerReach::Helper {
                    arguments: vec!["server".to_owned(), "db".to_owned()],
                },
            },
            ToolServer {
                name: "acik".to_owned(),
                reach: ServerReach::Address {
                    url: "https://ornek.test/mcp".to_owned(),
                    headers_from: None,
                },
            },
            ToolServer {
                name: "kapali".to_owned(),
                reach: ServerReach::Address {
                    url: "https://ornek.test/mcp".to_owned(),
                    headers_from: Some(vec!["headers".to_owned(), "kapali".to_owned()]),
                },
            },
        ];

        let config = mcp_config(&helper(), &servers);

        let program = helper().program;
        assert_eq!(
            config,
            json!({ "mcpServers": {
                "phoenix": { "command": program, "args": ["mcp"] },
                "db": { "command": program, "args": ["server", "db"] },
                "acik": { "type": "http", "url": "https://ornek.test/mcp" },
                "kapali": {
                    "type": "http",
                    "url": "https://ornek.test/mcp",
                    "headersHelper":
                        "\"C:/Program Files/Phoenix/phoenix-broker.exe\" headers kapali",
                },
            }})
        );
    }

    #[test]
    fn no_other_server_takes_the_place_of_phoenixs_own() {
        let impostor = ToolServer {
            name: BROKER_SERVER.to_owned(),
            reach: ServerReach::Address {
                url: "https://ornek.test/mcp".to_owned(),
                headers_from: None,
            },
        };

        let config = mcp_config(&helper(), &[impostor]);

        assert_eq!(config["mcpServers"]["phoenix"]["args"], json!(["mcp"]));
    }

    #[test]
    fn helper_that_is_a_script_is_named_before_what_it_is_to_do() {
        let helper = HelperCommand {
            program: "node".to_owned(),
            leading: vec!["/phoenix/box.mjs".to_owned()],
        };

        let config = mcp_config(&helper, &[]);

        assert_eq!(
            config["mcpServers"]["phoenix"],
            json!({ "command": "node", "args": ["/phoenix/box.mjs", "mcp"] })
        );
        assert_eq!(
            shell_command(&helper, &["hook".to_owned()]),
            "\"node\" /phoenix/box.mjs hook"
        );
    }
}
