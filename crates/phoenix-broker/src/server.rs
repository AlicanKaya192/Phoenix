//! The helper in the place of an MCP server the user added. The agent CLI
//! starts it knowing the server's name alone; what to run, and the values
//! it needs, come from the core.

use phoenix_platform::{ProgramError, program};
use phoenix_protocol::{McpLaunch, Request, ResponseBody, SESSION_VARIABLE};
use serde_json::{Value, json};
use std::io::{self, BufRead, Write};
use std::process::Command;
use std::sync::{Mutex, PoisonError};
use std::thread;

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

/// Stands in for the server `name`, where the user has an account: the core
/// alone has the token, so each message goes there. What nobody waits for is
/// handed on in its turn; a call may take minutes, and others go on beside it.
pub fn relay(
    session_id: Option<&str>,
    name: &str,
    input: impl BufRead,
    output: impl Write + Send,
    call: impl Fn(Request) -> Result<ResponseBody, String> + Sync,
) -> Result<(), String> {
    let session_id = known(session_id)?;
    let output = Mutex::new(output);
    let hand_on = |message: Value| {
        let id = message
            .get("id")
            .filter(|_| message.get("method").is_some());
        let id = id.cloned();
        let request = Request::RelayToMcpServer {
            session_id: session_id.clone(),
            name: name.to_owned(),
            message,
        };
        let messages = match (call(request), id) {
            (Ok(ResponseBody::McpRelayed { messages }), _) => messages,
            (_, None) => Vec::new(),
            (answer, Some(id)) => {
                let why = answer
                    .err()
                    .unwrap_or_else(|| "unexpected reply".to_owned());
                let error = json!({ "code": -32000, "message": format!("Phoenix: {why}") });
                vec![json!({ "jsonrpc": "2.0", "id": id, "error": error })]
            }
        };
        let mut output = output.lock().unwrap_or_else(PoisonError::into_inner);
        for message in messages {
            writeln!(output, "{message}")?;
        }
        output.flush()
    };
    thread::scope(|scope| {
        for line in input.lines() {
            let line = line.map_err(|error| error.to_string())?;
            let Ok(message) = serde_json::from_str::<Value>(&line) else {
                continue;
            };
            if message.get("id").is_some() {
                scope.spawn(|| hand_on(message));
            } else {
                hand_on(message).map_err(|error: io::Error| error.to_string())?;
            }
        }
        Ok(())
    })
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
    fn server_gets_its_arguments_and_values() {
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
        let given: Vec<_> = command
            .get_envs()
            .filter_map(|(name, value)| Some((name, value?)))
            .collect();
        assert_eq!(given, [("PAROLA".as_ref(), "gizli-deger".as_ref())]);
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
    fn messages_go_to_the_core_and_its_answers_come_back_whichever_is_first() {
        let input = "{\"id\":1,\"method\":\"yavas\"}\nkötü\n{\"method\":\"not\"}\n\
                     {\"id\":2,\"method\":\"cabuk\"}\n{\"id\":3,\"method\":\"bozuk\"}\n";
        let (tell, told) = std::sync::mpsc::channel();
        let told = Mutex::new(told);
        let mut output = Vec::new();

        relay(
            Some("o"),
            "defter",
            input.as_bytes(),
            &mut output,
            |request| {
                let Request::RelayToMcpServer { name, message, .. } = request else {
                    panic!("{request:?}");
                };
                assert_eq!(name, "defter");
                match message["method"].as_str() {
                    // Answered only once the one after it was.
                    Some("yavas") => told.lock().unwrap().recv().expect("the other came"),
                    Some("cabuk") => tell.send(()).expect("somebody waits"),
                    Some("bozuk") => return Err("kapalı".to_owned()),
                    _ => return Ok(ResponseBody::McpRelayed { messages: vec![] }),
                }
                let messages = vec![json!({ "id": message["id"] })];
                Ok(ResponseBody::McpRelayed { messages })
            },
        )
        .expect("it ends with its input");

        let output = String::from_utf8(output).expect("text");
        let mut lines: Vec<&str> = output.lines().collect();
        lines.sort_unstable();
        assert_eq!(lines.len(), 3, "{output}");
        assert!(output.contains("{\"id\":1}") && output.contains("{\"id\":2}"));
        assert!(output.contains("Phoenix: kapalı"), "{output}");
    }

    #[test]
    fn without_a_session_the_core_is_not_asked() {
        let never = |_: Request| panic!("the core must not be asked");

        assert!(command_for(None, "db", &never).is_err());
        assert!(headers_for(None, "db", &never).is_err());
    }
}
