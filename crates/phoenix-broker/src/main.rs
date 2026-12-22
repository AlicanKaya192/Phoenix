//! usage: phoenix-broker hook | mcp | server <name> | headers <name>

use std::process::ExitCode;

fn main() -> ExitCode {
    phoenix_broker::run()
}
