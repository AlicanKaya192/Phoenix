//! The loopback WebSocket server: admits connections through the gate and
//! hands their requests to a service.

use crate::gate::{Gate, Handshake, Role};
use futures_util::{SinkExt, StreamExt};
use phoenix_protocol::{
    BridgeRequest, ErrorCode, Event, FinishNoticeRequest, McpRequest, PluginRequest, Request,
    RequestEnvelope, ResponseBody, RoutineRequest, RpcError, SUB_PROTOCOL, ServerMessage,
};
use std::future::Future;
use std::io;
use std::net::{Ipv4Addr, SocketAddr};
use std::sync::Arc;
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::{broadcast, mpsc};
use tokio::task::JoinHandle;
use tokio_tungstenite::WebSocketStream;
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
    if let Some(role) = admitted {
        talk(socket, role, &service).await;
    }
}

/// Answers what one connection asks, and tells it what happens, until it ends.
pub(crate) async fn talk(
    socket: WebSocketStream<TcpStream>,
    role: Role,
    service: &Arc<impl Service>,
) {
    let (mut outgoing, mut incoming) = socket.split();
    // The window and a tab are told what happens; the helper just asks.
    let mut events = (role != Role::Broker).then(|| service.events());
    let mut lanes = SlowLanes::open(service, role);
    loop {
        let outgoing_message = tokio::select! {
            message = incoming.next() => match message {
                Some(Ok(Message::Text(text))) => match read(&text) {
                    Ok(envelope) => match slow(&envelope.request) {
                        Some(lane) => {
                            lanes.take(lane, envelope);
                            continue;
                        }
                        None => answer(&**service, role, envelope).await,
                    },
                    // Without a readable id the reply cannot be matched; 0 is
                    // never used by clients.
                    Err(refusal) => response(0, Err(refusal)),
                },
                Some(Ok(_)) => continue,
                Some(Err(_)) | None => return,
            },
            Some(answer) = lanes.answers.recv() => answer,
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

/// What takes seconds, by what it waits for. Each has a lane of its own, so
/// that looking at a large repository does not keep the agents' cards waiting.
#[derive(Clone, Copy)]
enum Slow {
    /// Git, the processes and the user's files.
    Files,
    /// Whether the CLIs and the local models are there, and what they offer.
    Agents,
    /// The CLIs' own transcripts, which can be gigabytes.
    Transcripts,
    /// The start of another program or the copy of a whole vault.
    Long,
    /// Somebody else's server on the web.
    Web,
    /// The user, on a page where they sign in: for minutes, or for nothing.
    SignIn,
    /// The whole record, maybe on a slow stick.
    Backups,
}

const LANES: usize = Slow::Backups as usize + 1;

/// `None` for what the core answers at once, and in its turn.
fn slow(request: &Request) -> Option<Slow> {
    match request {
        Request::TrustFolder { .. }
        | Request::ProjectChanges { .. }
        | Request::FileDifference { .. }
        | Request::ListWorktrees { .. }
        | Request::ListCheckpoints { .. }
        | Request::PreviewCheckpoint { .. }
        | Request::ComputerUsage { .. }
        | Request::SearchSessions { .. }
        | Request::Routines {
            request: RoutineRequest::Add { .. } | RoutineRequest::Edit { .. },
        }
        | Request::Plugins {
            request:
                PluginRequest::LookAt { .. }
                | PluginRequest::Install { .. }
                | PluginRequest::SwitchOn { .. },
        }
        | Request::ListLibrary => Some(Slow::Files),
        Request::AgentStatus | Request::ListModels { .. } | Request::FindLocalModels => {
            Some(Slow::Agents)
        }
        Request::ListAgentHistory
        | Request::ReadAgentHistory { .. }
        | Request::TakeOverAgentSessions { .. }
        | Request::ListChatExport { .. }
        | Request::TakeOverChatExport { .. } => Some(Slow::Transcripts),
        Request::Mcp {
            request: McpRequest::AwaitAccount { .. },
        } => Some(Slow::SignIn),
        Request::Mcp {
            request: McpRequest::Connect { .. } | McpRequest::Disconnect { .. },
        }
        | Request::FindSkills { .. }
        | Request::LookAtSkillSource { .. }
        | Request::ChangeSkills { .. } => Some(Slow::Web),
        // Without a skill nothing is fetched: it only closes the card.
        Request::AnswerSkillSource { ids, .. } if !ids.is_empty() => Some(Slow::Web),
        Request::LookOverVaultCarry { .. }
        | Request::CarryVault { .. }
        | Request::SummariseBranch { .. }
        | Request::AskAgentQuota { .. }
        | Request::FinishNotice {
            request: FinishNoticeRequest::Try,
        }
        | Request::Bridge {
            request: BridgeRequest::SaveToken { .. },
        }
        | Request::Mcp {
            request: McpRequest::Try { .. },
        } => Some(Slow::Long),
        Request::ListBackups
        | Request::SetBackupFolder { .. }
        | Request::SetBackupCare { .. }
        | Request::MakeBackup { .. }
        | Request::PreviewBackup { .. }
        | Request::RestoreBackup { .. }
        | Request::ExportBackupKey { .. }
        | Request::SetBackupRemote { .. }
        | Request::SendBackup { .. }
        | Request::ExportChats { .. } => Some(Slow::Backups),
        _ => None,
    }
}

/// Answers a connection's slow requests beside its other ones, so that a
/// decision of the user and the events never stand behind one. Within a
/// lane they keep their order: an older look must not come in last.
struct SlowLanes {
    lanes: [mpsc::UnboundedSender<RequestEnvelope>; LANES],
    answers: mpsc::UnboundedReceiver<ServerMessage>,
    workers: Vec<JoinHandle<()>>,
}

impl SlowLanes {
    fn open(service: &Arc<impl Service>, role: Role) -> Self {
        let (done, answers) = mpsc::unbounded_channel();
        let mut workers = Vec::new();
        let lanes = std::array::from_fn(|_| {
            // Only an admitted connection fills them, and each request is small.
            let (requests, mut waiting) = mpsc::unbounded_channel::<RequestEnvelope>();
            let (service, done) = (Arc::clone(service), done.clone());
            workers.push(tokio::spawn(async move {
                while let Some(envelope) = waiting.recv().await {
                    if done.send(answer(&*service, role, envelope).await).is_err() {
                        return;
                    }
                }
            }));
            requests
        });
        Self {
            lanes,
            answers,
            workers,
        }
    }

    fn take(&self, lane: Slow, envelope: RequestEnvelope) {
        // The worker ends only with the lanes themselves.
        let _ = self.lanes[lane as usize].send(envelope);
    }
}

impl Drop for SlowLanes {
    fn drop(&mut self) {
        for worker in &self.workers {
            worker.abort();
        }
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
        untrusted_folder: None,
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
