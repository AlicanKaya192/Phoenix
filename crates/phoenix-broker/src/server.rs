//! The helper in the place of an MCP server the user added. The agent CLI
//! starts it knowing the server's name alone; what to run, and the values
//! it needs, come from the core.

use crate::{ADDRESS_VARIABLE, TOKEN_VARIABLE};
use phoenix_platform::{ProgramError, program};
use phoenix_protocol::{McpLaunch, Request, ResponseBody, SESSION_VARIABLE};
use serde_json::json;
use std::process::Command;

/// How the helper finds the core. A server is somebody else's program and
/// has nothing to ask there.
const PHOENIX_VARIABLES: &[&str] = &[ADDRESS_VARIABLE, TOKEN_VARIABLE, SESSION_VARIABLE];

type Call<'a> = &'a dyn Fn(Request) -> Result<ResponseBody, String>;

/// The server `name` of the session, ready to be started.
pub fn command_for(session_id: Option<&str>, name: &str, call: Call) -> Result<Command, String> {
    let request = Request::StartMcpServer {
        session_id: known(session_id)?,
        name: name.to_owned(),
    };
    match call(request)? {
        ResponseBody::McpLaunch { launch } => prepared(&launch),
        _ => Err("the core sent an unexpected reply".to_owned()),
    }
}

/// The headers of the server `name`, as the JSON the CLI reads.
pub fn headers_for(session_id: Option<&str>, name: &str, call: Call) -> Result<String, String> {
    let request = Request::McpHeaders {
        session_id: known(session_id)?,
        name: name.to_owned(),
    };
    match call(request)? {
        ResponseBody::McpHeaders { headers } => Ok(json!(headers).to_string()),
        _ => Err("the core sent an unexpected reply".to_owned()),
    }
}

fn known(session_id: Option<&str>) -> Result<String, String> {
    session_id
        .map(str::to_owned)
        .ok_or_else(|| format!("{SESSION_VARIABLE} is not set"))
}

/// The messages name no argument and no value: the CLI may log them.
fn prepared(launch: &McpLaunch) -> Result<Command, String> {
    let mut command = program(&launch.command, &launch.args).map_err(|error| match error {
        ProgramError::NotAbsolute | ProgramError::NotFound => "the program was not found",
        ProgramError::ArgumentNotSafe(_) => "an argument cannot be passed to a script safely",
    })?;
    for name in PHOENIX_VARIABLES {
        command.env_remove(name);
    }
    command.envs(
        launch
            .environment
            .iter()
            .map(|(name, value)| (name, &value.0)),
    );
    Ok(command)
}

/// Becomes the server: it reads and writes what the CLI gave the helper.
#[cfg(unix)]
pub fn become_server(mut command: Command) -> Result<u8, String> {
    use std::os::unix::process::CommandExt;
    let error = command.exec();
    Err(format!("the server could not be started: {error}"))
}

/// Runs the server with what the CLI gave the helper and gives its exit
/// code; the helper only waits.
#[cfg(not(unix))]
pub fn become_server(mut command: Command) -> Result<u8, String> {
    const UNKNOWN_FAILURE: u8 = 1;
    let status = command
        .status()
        .map_err(|error| format!("the server could not be started: {error}"))?;
    if status.success() {
        return Ok(0);
    }
    Ok(status
        .code()
        .and_then(|code| u8::try_from(code).ok())
        .filter(|code| *code != 0)
        .unwrap_or(UNKNOWN_FAILURE))
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_protocol::SecretText;
    use std::collections::BTreeMap;

    /// A program every system has under a whole path: the test itself.
    fn this_program() -> String {
        let program = std::env::current_exe().expect("the test has a path");
        program.to_string_lossy().into_owned()
    }

    fn launch(command: String) -> ResponseBody {
        ResponseBody::McpLaunch {
            launch: McpLaunch {
                command,
                args: vec!["a b".to_owned(), "${HOME}".to_owned()],
                environment: BTreeMap::from([(
                    "PAROLA".to_owned(),
                    SecretText("gizli-deger".to_owned()),
                )]),
            },
        }
    }

    #[test]
    fn server_gets_its_arguments_and_values_but_no_way_to_the_core() {
        let command = command_for(Some("oturum-1"), "db", &|request| {
            assert_eq!(
                request,
                Request::StartMcpServer {
                    session_id: "oturum-1".to_owned(),
                    name: "db".to_owned(),
                }
            );
            Ok(launch(this_program()))
        })
        .expect("the server can be started");

        let arguments: Vec<_> = command.get_args().collect();
        assert_eq!(arguments, ["a b", "${HOME}"]);
        let environment: BTreeMap<_, _> = command
            .get_envs()
            .map(|(name, value)| (name.to_owned(), value.map(ToOwned::to_owned)))
            .collect();
        assert_eq!(environment.len(), PHOENIX_VARIABLES.len() + 1);
        assert_eq!(
            environment["PAROLA".as_ref() as &std::ffi::OsStr],
            Some("gizli-deger".into())
        );
        for name in PHOENIX_VARIABLES {
            assert_eq!(environment[name.as_ref() as &std::ffi::OsStr], None);
        }
    }

    #[test]
    fn failure_names_neither_the_arguments_nor_a_value() {
        let error = command_for(Some("oturum-1"), "db", &|_| {
            Ok(launch("phoenix-boyle-bir-program-yok".to_owned()))
        })
        .expect_err("there is no such program");

        assert_eq!(error, "the program was not found");
    }

    #[test]
    fn headers_are_printed_as_the_cli_reads_them() {
        let printed = headers_for(Some("oturum-1"), "uzak", &|_| {
            Ok(ResponseBody::McpHeaders {
                headers: BTreeMap::from([(
                    "Authorization".to_owned(),
                    SecretText("Bearer x\"y".to_owned()),
                )]),
            })
        });

        assert_eq!(printed.as_deref(), Ok(r#"{"Authorization":"Bearer x\"y"}"#));
    }

    #[test]
    fn without_a_session_the_core_is_not_asked() {
        let never = |_: Request| panic!("the core must not be asked");

        assert!(command_for(None, "db", &never).is_err());
        assert!(headers_for(None, "db", &never).is_err());
    }
}
