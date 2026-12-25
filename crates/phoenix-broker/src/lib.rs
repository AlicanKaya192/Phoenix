//! The helper the agent CLI starts to ask Phoenix whether a tool call may
//! run. It is started in two ways: as a `PreToolUse` hook, which sees every
//! tool call, and as the MCP server whose tools answer the CLI's own
//! permission prompts and run commands with secrets the user types in.
//!
//! It also stands in for the MCP servers the user added; see [`server`].
//!
//! Whatever goes wrong here must end in a refusal, never in a tool call
//! that runs unasked.

pub mod hook;
pub mod mcp;
mod program;
pub mod server;

pub use program::run;

use phoenix_protocol::{
    Request, RequestEnvelope, ResponseBody, SUB_PROTOCOL, ServerMessage, UNWATCHED_VARIABLE,
};
use serde_json::Value;
use std::env;
use std::net::TcpStream;
use std::time::Duration;
use tokio_tungstenite::tungstenite::client::ClientRequestBuilder;
use tokio_tungstenite::tungstenite::{self, Message};

/// Where the core listens, as `127.0.0.1:<port>`.
pub const ADDRESS_VARIABLE: &str = "PHOENIX_BROKER_ADDRESS";
/// A token that allows asking for a decision and nothing else.
pub const TOKEN_VARIABLE: &str = "PHOENIX_BROKER_TOKEN";
/// Longer than the core's own answer timeout, so the core's refusal
/// arrives before this gives up.
const ANSWER_TIMEOUT: Duration = Duration::from_secs(6 * 60);
/// The same where nobody watches the session.
const UNWATCHED_TIMEOUT: Duration = Duration::from_secs(21 * 60 * 60);
/// The core's answer timeout and its limit on the command's run, with room
/// to spare, for the same reason.
const SECRET_TIMEOUT: Duration = Duration::from_secs(16 * 60);

/// The core's decision on one tool call.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Decision {
    pub allow: bool,
    pub message: String,
    /// What the tool is to run with instead of the input asked about.
    pub updated_input: Option<Value>,
}

/// Asks the core for a decision. Any failure is an error for the caller to
/// turn into a refusal.
pub fn ask_core(request: Request) -> Result<Decision, String> {
    call_core(request).and_then(decision_from)
}

/// The decision in the core's reply.
pub fn decision_from(body: ResponseBody) -> Result<Decision, String> {
    match body {
        ResponseBody::PermissionDecision {
            allow,
            message,
            updated_input,
        } => Ok(Decision {
            allow,
            message,
            updated_input,
        }),
        _ => Err("the core sent an unexpected reply".to_owned()),
    }
}

/// Sends one request to the core and waits for its reply.
pub fn call_core(request: Request) -> Result<ResponseBody, String> {
    let timeout = match request {
        _ if env::var_os(UNWATCHED_VARIABLE).is_some() => UNWATCHED_TIMEOUT,
        Request::RunWithSecret { .. } => SECRET_TIMEOUT,
        _ => ANSWER_TIMEOUT,
    };
    let address =
        env::var(ADDRESS_VARIABLE).map_err(|_| format!("{ADDRESS_VARIABLE} is not set"))?;
    let token = env::var(TOKEN_VARIABLE).map_err(|_| format!("{TOKEN_VARIABLE} is not set"))?;
    let uri = format!("ws://{address}/")
        .parse()
        .map_err(|_| "the core address is not valid")?;
    let handshake = ClientRequestBuilder::new(uri)
        .with_sub_protocol(SUB_PROTOCOL)
        .with_sub_protocol(token);
    let stream =
        TcpStream::connect(&address).map_err(|error| format!("cannot reach the core: {error}"))?;
    stream
        .set_read_timeout(Some(timeout))
        .map_err(|error| error.to_string())?;
    let (mut socket, _) = tungstenite::client(handshake, stream)
        .map_err(|error| format!("the core refused the connection: {error}"))?;

    let envelope = RequestEnvelope { id: 1, request };
    let text = serde_json::to_string(&envelope).map_err(|error| error.to_string())?;
    socket
        .send(Message::text(text))
        .map_err(|error| error.to_string())?;
    loop {
        let reply = socket
            .read()
            .map_err(|error| format!("no answer from the core: {error}"))?;
        let Message::Text(text) = reply else {
            continue;
        };
        return match serde_json::from_str(&text).map_err(|error| error.to_string())? {
            ServerMessage::Response {
                result: Some(body), ..
            } => Ok(body),
            ServerMessage::Response {
                error: Some(error), ..
            } => Err(error.message),
            _ => Err("the core sent an unexpected reply".to_owned()),
        };
    }
}
