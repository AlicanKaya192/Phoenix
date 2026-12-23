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
use tokio::sync::{broadcast, mpsc};
use tokio::task::JoinHandle;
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
    let mut slow = SlowLane::open(Arc::clone(&service), role);
    let mut backups = SlowLane::open(Arc::clone(&service), role);
    loop {
        let outgoing_message = tokio::select! {
            message = incoming.next() => match message {
                Some(Ok(Message::Text(text))) => match read(&text) {
                    Ok(envelope) if is_slow_look(&envelope.request) => {
                        slow.take(envelope);
                        continue;
                    }
                    Ok(envelope) if is_about_backups(&envelope.request) => {
                        backups.take(envelope);
                        continue;
                    }
                    Ok(envelope) => answer(&*service, role, envelope).await,
                    // Without a readable id the reply cannot be matched; 0 is
                    // never used by clients.
                    Err(refusal) => response(0, Err(refusal)),
                },
                Some(Ok(_)) => continue,
                Some(Err(_)) | None => return,
            },
            Some(answer) = slow.answers.recv() => answer,
            Some(answer) = backups.answers.recv() => answer,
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

/// Requests that only look, at things outside the core: git, the processes,
/// the CLIs and their files. They can take seconds on a large project.
fn is_slow_look(request: &Request) -> bool {
    matches!(
        request,
        Request::ProjectChanges { .. }
            | Request::FileDifference { .. }
            | Request::ListWorktrees { .. }
            | Request::ListCheckpoints { .. }
            | Request::PreviewCheckpoint { .. }
            | Request::ComputerUsage { .. }
            | Request::AgentStatus
            | Request::ListModels { .. }
            | Request::FindLocalModels
            | Request::ListAgentHistory
            | Request::ReadAgentHistory { .. }
            | Request::SearchSessions { .. }
            | Request::ListLibrary
    )
}

/// Requests that read or write a whole record, maybe on a slow stick. They
/// have a lane of their own: a look at the project does not wait for a
/// backup either.
fn is_about_backups(request: &Request) -> bool {
    matches!(
        request,
        Request::ListBackups
            | Request::SetBackupFolder { .. }
            | Request::MakeBackup { .. }
            | Request::PreviewBackup { .. }
            | Request::RestoreBackup { .. }
            | Request::ExportBackupKey { .. }
    )
}

/// Answers a connection's slow looks beside its other requests, so that a
/// decision of the user and the events never stand behind one. Among
/// themselves they keep their order: an older look must not come in last.
struct SlowLane {
    requests: mpsc::UnboundedSender<RequestEnvelope>,
    answers: mpsc::UnboundedReceiver<ServerMessage>,
    worker: JoinHandle<()>,
}

impl SlowLane {
    fn open(service: Arc<impl Service>, role: Role) -> Self {
        // Only an admitted connection fills them, and each request is small.
        let (requests, mut waiting) = mpsc::unbounded_channel::<RequestEnvelope>();
        let (done, answers) = mpsc::unbounded_channel();
        let worker = tokio::spawn(async move {
            while let Some(envelope) = waiting.recv().await {
                if done.send(answer(&*service, role, envelope).await).is_err() {
                    return;
                }
            }
        });
        Self {
            requests,
            answers,
            worker,
        }
    }

    fn take(&self, envelope: RequestEnvelope) {
        // The worker ends only with the lane itself.
        let _ = self.requests.send(envelope);
    }
}

impl Drop for SlowLane {
    fn drop(&mut self) {
        self.worker.abort();
    }
}

fn read(text: &str) -> Result<RequestEnvelope, RpcError> {
    serde_json::from_str(text).map_err(|error| invalid(format!("request is not valid: {error}")))
}

async fn answer(service: &impl Service, role: Role, envelope: RequestEnvelope) -> ServerMessage {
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
