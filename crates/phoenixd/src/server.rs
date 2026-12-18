//! The loopback WebSocket server: admits connections through the gate and
//! hands their requests to a service.

use crate::gate::{Gate, Handshake, Role};
use futures_util::{SinkExt, StreamExt};
use phoenix_protocol::{
    ErrorCode, Event, Request, RequestEnvelope, ResponseBody, RpcError, SUB_PROTOCOL, ServerMessage,
};
use std::future::Future;
use std::io;
use std::net::{Ipv4Addr, SocketAddr};
use std::sync::Arc;
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::broadcast;
use tokio_tungstenite::tungstenite::Message;
use tokio_tungstenite::tungstenite::handshake::server::{
    ErrorResponse, Request as Upgrade, Response,
};
use tokio_tungstenite::tungstenite::http::{HeaderValue, StatusCode, header};

/// Answers the requests of admitted connections.
pub trait Service: Send + Sync + 'static {
    fn call(
        &self,
        role: Role,
        request: Request,
    ) -> impl Future<Output = Result<ResponseBody, RpcError>> + Send;

    /// Events as they are recorded; forwarded to every window connection.
    fn events(&self) -> broadcast::Receiver<Event>;
}

pub struct Server {
    listener: TcpListener,
    gate: Arc<Gate>,
}

impl Server {
    /// Binds a free port on the loopback interface; no other interface is
    /// ever listened on.
    pub async fn bind(client_origins: Vec<String>) -> io::Result<Self> {
        let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await?;
        let gate = Gate::new(listener.local_addr()?.port(), client_origins)?;
        Ok(Self {
            listener,
            gate: Arc::new(gate),
        })
    }

    pub fn local_addr(&self) -> io::Result<SocketAddr> {
        self.listener.local_addr()
    }

    pub fn gate(&self) -> &Gate {
        &self.gate
    }

    /// Accepts connections until the listener fails.
    pub async fn run(self, service: Arc<impl Service>) -> io::Result<()> {
        loop {
            let (stream, _) = self.listener.accept().await?;
            tokio::spawn(serve_connection(
                stream,
                Arc::clone(&self.gate),
                Arc::clone(&service),
            ));
        }
    }
}

/// A refused handshake or a dropped connection ends only this connection.
async fn serve_connection(stream: TcpStream, gate: Arc<Gate>, service: Arc<impl Service>) {
    let mut admitted = None;
    let admit = |upgrade: &Upgrade, response: Response| {
        let role = authorize(upgrade, &gate)?;
        admitted = Some(role);
        Ok(accept_sub_protocol(response))
    };
    let Ok(socket) = tokio_tungstenite::accept_hdr_async(stream, admit).await else {
        return;
    };
    let Some(role) = admitted else {
        return;
    };
    let (mut outgoing, mut incoming) = socket.split();
    // Only the window is told what happens; the helper just asks.
    let mut events = (role == Role::Client).then(|| service.events());
    loop {
        let outgoing_message = tokio::select! {
            message = incoming.next() => match message {
                Some(Ok(Message::Text(text))) => answer(&*service, role, &text).await,
                Some(Ok(_)) => continue,
                Some(Err(_)) | None => return,
            },
            event = next_event(&mut events) => match event {
                Ok(event) => ServerMessage::Event { event },
                // The window fell too far behind; it reconnects and replays
                // from the last sequence number it saw.
                Err(_) => return,
            },
        };
        let Ok(encoded) = serde_json::to_string(&outgoing_message) else {
            return;
        };
        if outgoing.send(Message::text(encoded)).await.is_err() {
            return;
        }
    }
}

async fn next_event(
    events: &mut Option<broadcast::Receiver<Event>>,
) -> Result<Event, broadcast::error::RecvError> {
    match events {
        Some(events) => events.recv().await,
        None => std::future::pending().await,
    }
}

async fn answer(service: &impl Service, role: Role, text: &str) -> ServerMessage {
    let envelope: RequestEnvelope = match serde_json::from_str(text) {
        Ok(envelope) => envelope,
        Err(error) => {
            // Without a readable id the reply cannot be matched; 0 is never
            // used by clients.
            return response(0, Err(invalid(format!("request is not valid: {error}"))));
        }
    };
    response(envelope.id, service.call(role, envelope.request).await)
}

fn response(id: u32, outcome: Result<ResponseBody, RpcError>) -> ServerMessage {
    let (result, error) = match outcome {
        Ok(body) => (Some(body), None),
        Err(error) => (None, Some(error)),
    };
    ServerMessage::Response { id, result, error }
}

fn invalid(message: String) -> RpcError {
    RpcError {
        code: ErrorCode::InvalidRequest,
        message,
        agent_state: None,
    }
}

/// Every refusal looks the same from outside: 403 and no reason.
fn authorize(upgrade: &Upgrade, gate: &Gate) -> Result<Role, ErrorResponse> {
    let text = |name| {
        upgrade
            .headers()
            .get(name)
            .and_then(|value: &HeaderValue| value.to_str().ok())
    };
    let handshake = Handshake {
        host: text(header::HOST),
        origin: text(header::ORIGIN),
        protocols: text(header::SEC_WEBSOCKET_PROTOCOL),
    };
    gate.admit(&handshake).map_err(|_| {
        let mut refusal = ErrorResponse::new(None);
        *refusal.status_mut() = StatusCode::FORBIDDEN;
        refusal
    })
}

fn accept_sub_protocol(mut response: Response) -> Response {
    response.headers_mut().insert(
        header::SEC_WEBSOCKET_PROTOCOL,
        HeaderValue::from_static(SUB_PROTOCOL),
    );
    response
}
