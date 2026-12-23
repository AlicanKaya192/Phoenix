//! What the policy file of the computer allows a session at most. Below it
//! the user chooses; no setting, rule or answer goes above it.

use phoenix_protocol::{FileMode, OWN_TOOL_PREFIX, ShellMode};

/// What stands before the name of a tool of any MCP server.
const SERVER_TOOL: &str = "mcp__";
/// What stands before the name of a tool of Phoenix's own server.
pub(crate) const OWN_SERVER: &str = OWN_TOOL_PREFIX;
/// Claude's own tools that reach into the MCP servers it was given.
const SERVER_RESOURCE_TOOLS: &[&str] = &["ListMcpResourcesTool", "ReadMcpResourceTool"];

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Ceiling {
    /// Whether an agent of the session's provider may work at all.
    pub agent_allowed: bool,
    /// What this mode would ask about is asked, whatever else allows it.
    pub shell_mode: ShellMode,
    /// The same for file changes.
    pub file_mode: FileMode,
    /// Whether tools of MCP servers other than Phoenix's own may run.
    pub mcp_servers: bool,
}

impl Default for Ceiling {
    /// Without a policy file nothing is held down.
    fn default() -> Self {
        Self {
            agent_allowed: true,
            shell_mode: ShellMode::NeverAsk,
            file_mode: FileMode::FreeInProject,
            mcp_servers: true,
        }
    }
}

impl Ceiling {
    pub(crate) fn forbids(self, tool: &str) -> bool {
        !self.agent_allowed || (!self.mcp_servers && is_of_another_server(tool))
    }

    pub(crate) fn asks_every_change(self) -> bool {
        self.file_mode == FileMode::AskAlways
    }
}

fn is_of_another_server(tool: &str) -> bool {
    let is_own = tool
        .strip_prefix(OWN_SERVER)
        // A server called `phoenix__x` has tools called `mcp__phoenix__x__y`.
        .is_some_and(|name| !name.contains("__"));
    (tool.starts_with(SERVER_TOOL) && !is_own) || SERVER_RESOURCE_TOOLS.contains(&tool)
}
