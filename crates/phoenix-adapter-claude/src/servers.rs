//! The MCP servers a session is given, in the form `--mcp-config` takes.
//!
//! What stands here ends up on the CLI's command line, where every program
//! of this computer can read it. So neither a secret nor what a server runs
//! is written down: the CLI starts Phoenix's helper, and the helper asks
//! the core.

use crate::session::{BROKER_SERVER, BrokerLink};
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

pub(crate) fn mcp_config(broker: &BrokerLink, servers: &[ToolServer]) -> Value {
    let mut entries: Map<String, Value> = servers
        .iter()
        .map(|server| (server.name.clone(), entry(broker, &server.reach)))
        .collect();
    // Last, so that no other server can take its place.
    entries.insert(
        BROKER_SERVER.to_owned(),
        started_by_helper(broker, &["mcp".to_owned()]),
    );
    json!({ "mcpServers": entries })
}

fn entry(broker: &BrokerLink, reach: &ServerReach) -> Value {
    match reach {
        ServerReach::Helper { arguments } => started_by_helper(broker, arguments),
        ServerReach::Address { url, headers_from } => {
            let mut entry = json!({ "type": "http", "url": url });
            if let Some(arguments) = headers_from {
                entry["headersHelper"] = json!(shell_command(broker, arguments));
            }
            entry
        }
    }
}

fn started_by_helper(broker: &BrokerLink, arguments: &[String]) -> Value {
    json!({ "command": broker.program, "args": arguments })
}

/// A command for the shell the CLI runs its helpers in. The arguments are
/// Phoenix's own words and server names, which hold nothing a shell reads.
pub(crate) fn shell_command(broker: &BrokerLink, arguments: &[String]) -> String {
    format!(
        "\"{}\" {}",
        broker.program.display().to_string().replace('\\', "/"),
        arguments.join(" ")
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    fn broker() -> BrokerLink {
        BrokerLink {
            program: PathBuf::from("C:\\Program Files\\Phoenix\\phoenix-broker.exe"),
            environment: vec![("PHOENIX_BROKER_TOKEN".to_owned(), "belirtec".to_owned())],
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

        let config = mcp_config(&broker(), &servers);

        let program = broker().program;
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
        assert!(!config.to_string().contains("belirtec"));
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

        let config = mcp_config(&broker(), &[impostor]);

        assert_eq!(config["mcpServers"]["phoenix"]["args"], json!(["mcp"]));
    }
}
