//! The MCP servers the user gave the CLI. Under every approval policy it
//! calls a tool of theirs unasked when the tool says of itself that it only
//! reads, so each thread is told to ask before every call. A call that ran
//! unasked all the same is found by what the CLI reports of it.

use crate::protocol::text;
use phoenix_protocol::EventKind;
use serde_json::{Map, Value, json};
use std::collections::{BTreeMap, HashMap, HashSet};
use std::path::PathBuf;

/// How the CLI asks for a call; a server asks the user for input this way
/// too.
pub(crate) const QUESTION: &str = "mcpServer/elicitation/request";
/// Tells how the start of a server goes.
pub(crate) const OPENING: &str = "mcpServer/startupStatus/updated";
/// The item that shows a call.
pub(crate) const CALL_ITEM: &str = "mcpToolCall";
/// The name under which the CLI reports its own tools for looking at what
/// the servers offer. It never asks for them, and they change nothing.
const CLI_SERVER: &str = "codex";
const LOOKING_TOOLS: &[&str] = &[
    "list_mcp_resource_templates",
    "list_mcp_resources",
    "read_mcp_resource",
];
/// What the names of Phoenix's own tools begin with, after `mcp__`.
const OWN_NAME: &str = "phoenix";

/// An MCP server Phoenix gives the session, beside those of the CLI's own
/// settings.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GivenServer {
    pub name: String,
    pub reach: ServerReach,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ServerReach {
    /// Phoenix's helper stands in for it and asks the core what to run.
    Helper {
        program: PathBuf,
        arguments: Vec<String>,
        /// How it finds the core and the session it stands for.
        environment: Vec<(String, String)>,
    },
    /// The CLI connects to it itself.
    Address { url: String },
}

#[derive(Debug, Default)]
pub(crate) struct Servers {
    /// Those Phoenix gives the thread.
    given: Vec<GivenServer>,
    /// Their names, once the thread is told of them.
    told: HashSet<String>,
    /// Those among them that did not open, until that is told on.
    failed: Vec<String>,
    /// Those that are told to ask.
    asking: HashSet<String>,
    /// The calls under way, by item.
    calls: HashMap<String, Call>,
}

#[derive(Debug)]
struct Call {
    server: String,
    tool: String,
    arguments: Value,
    asked: bool,
}

impl Call {
    fn is_looking(&self) -> bool {
        self.server == CLI_SERVER && LOOKING_TOOLS.contains(&self.tool.as_str())
    }

    fn name(&self) -> String {
        format!("mcp__{}__{}", self.server, self.tool)
    }
}

/// A call as the user is asked about it.
#[derive(Debug)]
pub(crate) struct AskedCall {
    pub item_id: String,
    pub tool: String,
    pub arguments: Value,
}

/// A call as it begins or ends.
#[derive(Debug)]
pub(crate) struct ReportedCall {
    pub item_id: String,
    pub tool: String,
    /// It runs, or ran, and nobody was asked.
    pub is_unasked: bool,
}

impl Servers {
    pub fn giving(given: Vec<GivenServer>) -> Self {
        Self {
            given,
            ..Self::default()
        }
    }

    /// Takes in the user's settings and gives what a thread is told of the
    /// servers. `None` when the settings cannot be read.
    pub fn read(&mut self, config: &Value) -> Option<Map<String, Value>> {
        let config = config.as_object()?;
        let none = Map::new();
        let named = match config.get("mcp_servers") {
            None | Some(Value::Null) => &none,
            Some(servers) => servers.as_object()?,
        };
        let mut told = Map::new();
        for (name, settings) in named {
            let what = if is_plain(name) {
                self.asking.insert(name.clone());
                asks_always(settings)
            } else {
                json!({ "enabled": false })
            };
            told.insert(name.clone(), what);
        }
        for server in std::mem::take(&mut self.given) {
            // The CLI would mix the two into one server. The user's own
            // stays; it is most likely where the other was copied from.
            let is_taken = named
                .keys()
                .any(|name| name.eq_ignore_ascii_case(&server.name));
            if is_plain(&server.name) && !is_taken {
                told.insert(server.name.clone(), entry(&server.reach));
                self.told.insert(server.name.clone());
                self.asking.insert(server.name);
            }
        }
        Some(told)
    }

    /// Takes in how the start of a server went. What the user set up in the
    /// CLI itself is the CLI's to tell.
    pub fn opening(&mut self, params: &Value) {
        if params["status"] == "failed"
            && let Some(name) = text(&params["name"]).filter(|name| self.told.contains(name))
            && !self.failed.contains(&name)
        {
            self.failed.push(name);
        }
    }

    /// The servers of Phoenix that did not open since this was last asked.
    pub fn newly_failed(&mut self) -> Option<EventKind> {
        let names = std::mem::take(&mut self.failed);
        for name in &names {
            self.told.remove(name);
        }
        (!names.is_empty()).then_some(EventKind::McpServersFailed { names })
    }

    pub fn started(&mut self, item: &Value) -> Option<ReportedCall> {
        let item_id = text(&item["id"])?;
        let call = Call {
            server: text(&item["server"])?,
            tool: text(&item["tool"])?,
            arguments: arguments(&item["arguments"]),
            asked: false,
        };
        let reported = ReportedCall {
            item_id: item_id.clone(),
            tool: call.name(),
            is_unasked: !self.asking.contains(&call.server) && !call.is_looking(),
        };
        self.calls.insert(item_id, call);
        Some(reported)
    }

    /// The call under way the question is about; `None` when it is about
    /// none, or about one that was asked for already.
    pub fn asked(&mut self, params: &Value) -> Option<AskedCall> {
        let about = &params["_meta"];
        if about["codex_approval_kind"] != "mcp_tool_call" {
            return None;
        }
        let wanted = arguments(&about["tool_params"]);
        let (item_id, call) = self.calls.iter_mut().find(|(_, call)| {
            !call.asked
                && params["serverName"] == call.server.as_str()
                && about["tool_name"] == call.tool.as_str()
                && call.arguments == wanted
        })?;
        call.asked = true;
        Some(AskedCall {
            item_id: item_id.clone(),
            tool: call.name(),
            arguments: wanted,
        })
    }

    pub fn ended(&mut self, item: &Value) -> Option<ReportedCall> {
        let item_id = text(&item["id"])?;
        let call = self.calls.remove(&item_id)?;
        Some(ReportedCall {
            tool: call.name(),
            is_unasked: item["status"] == "completed" && !call.asked && !call.is_looking(),
            item_id,
        })
    }
}

/// What the tools of the server said in the call.
pub(crate) fn output(item: &Value) -> String {
    let said: Vec<&str> = item["result"]["content"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|part| part["text"].as_str())
        .collect();
    if said.is_empty() {
        return text(&item["error"]["message"]).unwrap_or_default();
    }
    said.join("\n")
}

/// The server as the CLI's settings write it. This goes to the CLI over its
/// input, not on its command line.
fn entry(reach: &ServerReach) -> Value {
    let mut entry = match reach {
        ServerReach::Helper {
            program,
            arguments,
            environment,
        } => json!({
            "command": program,
            "args": arguments,
            "env": environment.iter().cloned().collect::<BTreeMap<_, _>>(),
        }),
        ServerReach::Address { url } => json!({ "url": url }),
    };
    entry["default_tools_approval_mode"] = json!("prompt");
    entry
}

/// The CLI lets a single tool be let through beside what holds for the rest.
fn asks_always(settings: &Value) -> Value {
    let mut told = json!({ "default_tools_approval_mode": "prompt" });
    if let Some(tools) = settings["tools"]
        .as_object()
        .filter(|tools| !tools.is_empty())
    {
        told["tools"] = tools
            .keys()
            .map(|tool| (tool.clone(), json!({ "approval_mode": "prompt" })))
            .collect::<Map<_, _>>()
            .into();
    }
    told
}

/// Whether the tools of a server with this name can be told from those of
/// Phoenix, of the CLI and of every other server.
fn is_plain(name: &str) -> bool {
    let is_word = !name.is_empty()
        && name
            .chars()
            .all(|char| char.is_ascii_alphanumeric() || matches!(char, '-' | '_'));
    let lowered = name.to_ascii_lowercase();
    is_word
        && !name.starts_with('_')
        && !name.ends_with('_')
        && !name.contains("__")
        && !lowered.starts_with(OWN_NAME)
        && lowered != CLI_SERVER
}

/// A call without arguments is told in more than one way.
fn arguments(told: &Value) -> Value {
    if told.is_null() {
        json!({})
    } else {
        told.clone()
    }
}
