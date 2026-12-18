//! Spike S0.3 core: a loopback WebSocket echo server that only accepts the
//! window that started it. Throwaway code; nothing here ships in the product.

use std::io;
use std::net::{TcpListener, TcpStream};
use std::sync::Arc;
use std::thread;
use subtle::ConstantTimeEq;
use tokio_tungstenite::tungstenite::handshake::server::{ErrorResponse, Request, Response};
use tokio_tungstenite::tungstenite::http::{HeaderValue, StatusCode, header};
use tokio_tungstenite::tungstenite::{self, Message};

/// Sub-protocol name the client offers first; the token travels as the second
/// offered value because browsers cannot set other handshake headers.
pub const SUB_PROTOCOL: &str = "phoenix-spike";
const TOKEN_BYTES: usize = 32;

/// What a connection must present to be accepted.
pub struct Expected {
    /// Exact `Host` header, `127.0.0.1:<port>`; any other name is refused so a
    /// rebinding page cannot reach the server through its own host name.
    pub host: String,
    pub token: String,
    pub allowed_origins: Vec<String>,
}

/// Handshake headers relevant to the checks.
#[derive(Default)]
pub struct Handshake<'a> {
    pub host: Option<&'a str>,
    pub origin: Option<&'a str>,
    pub protocols: Option<&'a str>,
}

#[derive(Debug, PartialEq, Eq)]
pub enum Rejection {
    WrongHost,
    ForeignOrigin,
    BadToken,
}

/// Host first, then origin, then token: a caller that fails an earlier check
/// learns nothing about the later ones.
pub fn check_handshake(handshake: &Handshake, expected: &Expected) -> Result<(), Rejection> {
    if handshake.host != Some(expected.host.as_str()) {
        return Err(Rejection::WrongHost);
    }
    let origin_allowed = handshake.origin.is_some_and(|origin| {
        expected
            .allowed_origins
            .iter()
            .any(|allowed| allowed == origin)
    });
    if !origin_allowed {
        return Err(Rejection::ForeignOrigin);
    }
    let offered: Vec<&str> = handshake
        .protocols
        .unwrap_or_default()
        .split(',')
        .map(str::trim)
        .collect();
    match offered.as_slice() {
        [SUB_PROTOCOL, token] if tokens_match(token, &expected.token) => Ok(()),
        _ => Err(Rejection::BadToken),
    }
}

/// Constant-time so response timing does not reveal how much of a guess matched.
fn tokens_match(offered: &str, expected: &str) -> bool {
    offered.as_bytes().ct_eq(expected.as_bytes()).into()
}

/// A fresh random token as lowercase hex.
pub fn new_token() -> io::Result<String> {
    let mut bytes = [0u8; TOKEN_BYTES];
    getrandom::fill(&mut bytes).map_err(io::Error::other)?;
    Ok(bytes.iter().map(|byte| format!("{byte:02x}")).collect())
}

/// Accepts connections forever, one thread per connection.
pub fn serve(listener: TcpListener, expected: Arc<Expected>) -> io::Result<()> {
    for stream in listener.incoming() {
        let (stream, expected) = (stream?, Arc::clone(&expected));
        thread::spawn(move || echo_until_closed(stream, &expected));
    }
    Ok(())
}

/// A failed handshake or a dropped connection only ends this connection.
fn echo_until_closed(stream: TcpStream, expected: &Expected) {
    let callback = |request: &Request, response: Response| authorize(request, response, expected);
    let Ok(mut socket) = tungstenite::accept_hdr(stream, callback) else {
        return;
    };
    while let Ok(message) = socket.read() {
        let sent = match message {
            Message::Text(_) | Message::Binary(_) => socket.send(message),
            _ => Ok(()),
        };
        if sent.is_err() {
            return;
        }
    }
}

fn authorize(
    request: &Request,
    mut response: Response,
    expected: &Expected,
) -> Result<Response, ErrorResponse> {
    let text = |name| {
        request
            .headers()
            .get(name)
            .and_then(|value: &HeaderValue| value.to_str().ok())
    };
    let handshake = Handshake {
        host: text(header::HOST),
        origin: text(header::ORIGIN),
        protocols: text(header::SEC_WEBSOCKET_PROTOCOL),
    };
    match check_handshake(&handshake, expected) {
        Ok(()) => {
            response.headers_mut().insert(
                header::SEC_WEBSOCKET_PROTOCOL,
                HeaderValue::from_static(SUB_PROTOCOL),
            );
            Ok(response)
        }
        Err(rejection) => {
            let mut refusal = ErrorResponse::new(Some(format!("{rejection:?}")));
            *refusal.status_mut() = StatusCode::FORBIDDEN;
            Err(refusal)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio_tungstenite::tungstenite::client::ClientRequestBuilder;
    use tokio_tungstenite::tungstenite::{Error, HandshakeError};

    const ORIGIN: &str = "http://tauri.localhost";
    const TOKEN: &str = "0123456789abcdef";

    fn expected(port: u16) -> Expected {
        Expected {
            host: format!("127.0.0.1:{port}"),
            token: TOKEN.to_owned(),
            allowed_origins: vec![ORIGIN.to_owned()],
        }
    }

    fn valid() -> Handshake<'static> {
        Handshake {
            host: Some("127.0.0.1:4000"),
            origin: Some(ORIGIN),
            protocols: Some("phoenix-spike, 0123456789abcdef"),
        }
    }

    #[test]
    fn accepts_matching_host_origin_and_token() {
        assert_eq!(check_handshake(&valid(), &expected(4000)), Ok(()));
    }

    #[test]
    fn rejects_other_host_names_and_ports() {
        for host in [
            Some("localhost:4000"),
            Some("evil.example:4000"),
            Some("127.0.0.1:4001"),
            None,
        ] {
            let handshake = Handshake { host, ..valid() };
            assert_eq!(
                check_handshake(&handshake, &expected(4000)),
                Err(Rejection::WrongHost)
            );
        }
    }

    #[test]
    fn rejects_foreign_or_missing_origin() {
        for origin in [
            Some("https://evil.example"),
            Some("http://tauri.localhost.evil.example"),
            None,
        ] {
            let handshake = Handshake { origin, ..valid() };
            assert_eq!(
                check_handshake(&handshake, &expected(4000)),
                Err(Rejection::ForeignOrigin)
            );
        }
    }

    #[test]
    fn rejects_missing_wrong_or_misplaced_token() {
        let cases = [
            None,
            Some("phoenix-spike"),
            Some("phoenix-spike, 0123456789abcdeX"),
            Some("0123456789abcdef"),
            Some("phoenix-spike, 0123456789abcdef, extra"),
        ];
        for protocols in cases {
            let handshake = Handshake {
                protocols,
                ..valid()
            };
            assert_eq!(
                check_handshake(&handshake, &expected(4000)),
                Err(Rejection::BadToken)
            );
        }
    }

    #[test]
    fn tokens_are_random_hex_of_fixed_length() {
        let (first, second) = (new_token().unwrap(), new_token().unwrap());
        assert_eq!(first.len(), TOKEN_BYTES * 2);
        assert!(first.chars().all(|character| character.is_ascii_hexdigit()));
        assert_ne!(first, second);
    }

    fn start_server() -> u16 {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        thread::spawn(move || serve(listener, Arc::new(expected(port))));
        port
    }

    type Connection = Result<tungstenite::WebSocket<TcpStream>, Option<u16>>;

    /// Connects over loopback; a refused handshake yields its HTTP status.
    fn connect(port: u16, host: &str, origin: Option<&str>, token: Option<&str>) -> Connection {
        let mut request =
            ClientRequestBuilder::new(format!("ws://{host}:{port}/").parse().unwrap());
        if let Some(origin) = origin {
            request = request.with_header("Origin", origin);
        }
        if let Some(token) = token {
            request = request
                .with_sub_protocol(SUB_PROTOCOL)
                .with_sub_protocol(token);
        }
        let stream = TcpStream::connect(("127.0.0.1", port)).unwrap();
        match tungstenite::client(request, stream) {
            Ok((socket, _)) => Ok(socket),
            Err(HandshakeError::Failure(Error::Http(response))) => {
                Err(Some(response.status().as_u16()))
            }
            Err(_) => Err(None),
        }
    }

    #[test]
    fn authorized_client_gets_its_message_echoed() {
        let port = start_server();
        let mut socket = connect(port, "127.0.0.1", Some(ORIGIN), Some(TOKEN)).expect("accepted");
        socket.send(Message::text("merhaba ığüşöç")).unwrap();
        assert_eq!(socket.read().unwrap(), Message::text("merhaba ığüşöç"));
    }

    #[test]
    fn server_refuses_missing_token_foreign_origin_and_wrong_host() {
        let port = start_server();
        let forbidden = Some(403);
        assert_eq!(
            connect(port, "127.0.0.1", Some(ORIGIN), None).err(),
            Some(forbidden)
        );
        assert_eq!(
            connect(port, "127.0.0.1", Some(ORIGIN), Some("wrong")).err(),
            Some(forbidden)
        );
        assert_eq!(
            connect(port, "127.0.0.1", Some("https://evil.example"), Some(TOKEN)).err(),
            Some(forbidden)
        );
        assert_eq!(
            connect(port, "localhost", Some(ORIGIN), Some(TOKEN)).err(),
            Some(forbidden)
        );
        assert_eq!(
            connect(port, "evil.example", Some(ORIGIN), Some(TOKEN)).err(),
            Some(forbidden)
        );
    }
}
