//! The product's own helper, built where the security tests can start it.

use std::process::ExitCode;

fn main() -> ExitCode {
    phoenix_broker::run()
}
