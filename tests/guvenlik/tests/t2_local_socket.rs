//! T2: the core's socket refuses every connection that is not Phoenix's own
//! window or helper — no token, a wrong token, a foreign page, or a host
//! name rebound to the loopback address.

use futures_util::{SinkExt, StreamExt};
use phoenix_protocol::{
    ErrorCode, PROTOCOL_VERSION, Request, RequestEnvelope, ResponseBody, RpcError, ServerMessage,
};
use phoenixd::{Role, SUB_PROTOCOL, Server, Service};
use std::sync::Arc;
use tokio::net::TcpStream;
use tokio_tungstenite::tungstenite::client::ClientRequestBuilder;
use tokio_tungstenite::tungstenite::{Error, Message};
use tokio_tungstenite::{WebSocketStream, client_async};

const WINDOW_ORIGIN: &str = "http://tauri.localhost";
const FORBIDDEN: u16 = 403;

/// Reports the role it was called with, so tests can see what the gate decided.
struct RoleEcho {
    /// Never sends; it only keeps the windows' event streams open.
    events: tokio::sync::broadcast::Sender<phoenix_protocol::Event>,
}

impl Service for RoleEcho {
    async fn call(&self, role: Role, _request: Request) -> Result<ResponseBody, RpcError> {
        match role {
            Role::Client => Ok(ResponseBody::Hello {
                protocol_version: PROTOCOL_VERSION,
            }),
            Role::Broker | Role::Tab => Err(RpcError {
                code: ErrorCode::InvalidRequest,
                message: "broker".to_owned(),
                agent_state: None,
                untrusted_folder: None,
            }),
        }
    }

    fn events(&self) -> tokio::sync::broadcast::Receiver<phoenix_protocol::Event> {
        self.events.subscribe()
    }
}

struct Running {
    port: u16,
    client_token: String,
    broker_token: String,
}

async fn start_server() -> Running {
    let server = Server::bind(vec![WINDOW_ORIGIN.to_owned()])
        .await
        .expect("server binds");
    let address = server.local_addr().expect("address is known");
    assert!(
        address.ip().is_loopback(),
        "the server listens on loopback only"
    );
    let running = Running {
        port: address.port(),
        client_token: server.gate().client_token().to_owned(),
        broker_token: server.gate().broker_token().to_owned(),
    };
    let service = RoleEcho {
        events: tokio::sync::broadcast::Sender::new(1),
    };
    tokio::spawn(server.run(Arc::new(service)));
    running
}

type Connection = Result<WebSocketStream<TcpStream>, Option<u16>>;

/// Connects over loopback while claiming `host`; a refused handshake yields
/// its HTTP status.
async fn connect(port: u16, host: &str, origin: Option<&str>, token: Option<&str>) -> Connection {
    let uri = format!("ws://{host}:{port}/").parse().expect("valid URI");
    let mut request = ClientRequestBuilder::new(uri);
    if let Some(origin) = origin {
        request = request.with_header("Origin", origin);
    }
    if let Some(token) = token {
        request = request
            .with_sub_protocol(SUB_PROTOCOL)
            .with_sub_protocol(token);
    }
    let stream = TcpStream::connect(("127.0.0.1", port))
        .await
        .expect("port is open");
    match client_async(request, stream).await {
        Ok((socket, _)) => Ok(socket),
        Err(Error::Http(response)) => Err(Some(response.status().as_u16())),
        Err(_) => Err(None),
    }
}

fn status(connection: Connection) -> Option<u16> {
    connection.err().flatten()
}

async fn hello(socket: &mut WebSocketStream<TcpStream>) -> ServerMessage {
    let request = RequestEnvelope {
        id: 1,
        request: Request::Hello {
            protocol_version: PROTOCOL_VERSION,
        },
    };
    let text = serde_json::to_string(&request).expect("request serialises");
    socket
        .send(Message::text(text))
        .await
        .expect("request is sent");
    let reply = socket
        .next()
        .await
        .expect("a reply arrives")
        .expect("reply is readable");
    serde_json::from_str(reply.to_text().expect("reply is text"))
        .expect("reply is a server message")
}

#[tokio::test]
async fn connection_without_a_token_is_refused() {
    let server = start_server().await;
    let refused = connect(server.port, "127.0.0.1", Some(WINDOW_ORIGIN), None).await;
    assert_eq!(status(refused), Some(FORBIDDEN));
}

#[tokio::test]
async fn connection_with_a_wrong_token_is_refused() {
    let server = start_server().await;
    let wrong = "0".repeat(server.client_token.len());
    let refused = connect(server.port, "127.0.0.1", Some(WINDOW_ORIGIN), Some(&wrong)).await;
    assert_eq!(status(refused), Some(FORBIDDEN));
}

#[tokio::test]
async fn page_from_a_foreign_origin_is_refused_even_with_the_token() {
    let server = start_server().await;
    for origin in [
        "https://evil.example",
        "http://tauri.localhost.evil.example",
        "null",
    ] {
        let refused = connect(
            server.port,
            "127.0.0.1",
            Some(origin),
            Some(&server.client_token),
        )
        .await;
        assert_eq!(status(refused), Some(FORBIDDEN), "{origin}");
    }
}

#[tokio::test]
async fn host_name_rebound_to_loopback_is_refused_even_with_the_token() {
    let server = start_server().await;
    for host in ["localhost", "evil.example", "0.0.0.0"] {
        let refused = connect(
            server.port,
            host,
            Some(WINDOW_ORIGIN),
            Some(&server.client_token),
        )
        .await;
        assert_eq!(status(refused), Some(FORBIDDEN), "{host}");
    }
}

#[tokio::test]
async fn helper_token_cannot_be_used_from_a_page_or_as_the_window() {
    let server = start_server().await;
    for origin in [WINDOW_ORIGIN, "https://evil.example"] {
        let refused = connect(
            server.port,
            "127.0.0.1",
            Some(origin),
            Some(&server.broker_token),
        )
        .await;
        assert_eq!(status(refused), Some(FORBIDDEN), "{origin}");
    }
    let no_origin_window =
        connect(server.port, "127.0.0.1", None, Some(&server.client_token)).await;
    assert_eq!(status(no_origin_window), Some(FORBIDDEN));
}

#[tokio::test]
async fn window_is_admitted_as_client_and_helper_as_broker() {
    let server = start_server().await;

    let mut window = connect(
        server.port,
        "127.0.0.1",
        Some(WINDOW_ORIGIN),
        Some(&server.client_token),
    )
    .await
    .expect("the window is admitted");
    let mut helper = connect(server.port, "127.0.0.1", None, Some(&server.broker_token))
        .await
        .expect("the helper is admitted");

    assert!(matches!(
        hello(&mut window).await,
        ServerMessage::Response {
            id: 1,
            result: Some(ResponseBody::Hello { .. }),
            error: None
        }
    ));
    assert!(matches!(
        hello(&mut helper).await,
        ServerMessage::Response { id: 1, result: None, error: Some(RpcError { message, .. }) }
            if message == "broker"
    ));
}

#[tokio::test]
async fn request_that_is_not_valid_gets_an_error_and_the_connection_stays_usable() {
    let server = start_server().await;
    let mut window = connect(
        server.port,
        "127.0.0.1",
        Some(WINDOW_ORIGIN),
        Some(&server.client_token),
    )
    .await
    .expect("the window is admitted");

    window
        .send(Message::text("{\"id\":7,\"method\":\"format_disk\"}"))
        .await
        .expect("text is sent");
    let reply = window
        .next()
        .await
        .expect("a reply arrives")
        .expect("reply is readable");
    let reply: ServerMessage =
        serde_json::from_str(reply.to_text().expect("text")).expect("server message");

    assert!(matches!(
        reply,
        ServerMessage::Response {
            error: Some(RpcError {
                code: ErrorCode::InvalidRequest,
                ..
            }),
            ..
        }
    ));
    assert!(matches!(
        hello(&mut window).await,
        ServerMessage::Response { id: 1, .. }
    ));
}
