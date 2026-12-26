//! The local API: a door for scripts of this computer, beside the one the
//! window uses. It answers questions and tells what happens; nothing can be
//! started, answered or changed through it.
//!
//! It is closed until the user opens it. While it is open it listens on the
//! loopback interface only, on a port that stays the same, so scripts find
//! it. Any program and any web page can reach that port: each request
//! therefore has to name the exact host, come from no page and carry the key
//! for what it asks.

mod answer;
pub(crate) mod head;

pub(crate) use answer::told;
use answer::{Refusal, admit, answer};
use phoenix_core::{AgentLauncher, Core, LocalApiFault, now_ms};
use phoenix_protocol::{
    ApiEvent, ApiKey, Event, LocalApiReply, LocalApiRequest, LocalApiState, SecretText,
};
use phoenix_store::StoreError;
use serde_json::Value;
use std::io;
use std::net::{Ipv4Addr, SocketAddr};
use std::sync::Arc;
use std::time::Duration;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::{Mutex, Notify, broadcast};
use tokio::task::{JoinHandle, JoinSet};
use tokio::time::timeout;

/// Where it may listen, the first free one. No other program is known to
/// use them; the ones between are left for Phoenix's own doors to come.
pub const API_PORTS: &[u16] = &[47800, 47810, 47820, 47830, 47840];
/// So many scripts at once; one more is not let in.
pub(crate) const MOST_CONNECTIONS: usize = 32;
/// A script says what it wants at once, and takes the answer.
pub(crate) const PATIENCE: Duration = Duration::from_secs(5);
/// A line that says nothing, so that both ends notice when the other is gone.
const SIGN_OF_LIFE: Duration = Duration::from_secs(20);

pub(crate) struct ApiDoor<L: AgentLauncher> {
    core: Arc<Core<L>>,
    ports: Vec<u16>,
    open: Mutex<Option<Open>>,
}

struct Open {
    address: SocketAddr,
    serving: JoinHandle<()>,
    /// Tells it to end every connection there is.
    cut: Arc<Notify>,
}

impl<L: AgentLauncher> ApiDoor<L> {
    pub fn new(core: Arc<Core<L>>, ports: Vec<u16>) -> Self {
        Self {
            core,
            ports,
            open: Mutex::default(),
        }
    }

    /// Opens or closes the door, whichever the switch and the policy file
    /// say now.
    pub async fn settle(&self) {
        let mut open = self.open.lock().await;
        if !self.core.local_api().is_on() {
            if let Some(closing) = open.take() {
                closing.serving.abort();
                // The port is free once the task is gone.
                let _ = closing.serving.await;
            }
        } else if open.is_none() {
            *open = self.listen().await;
        }
    }

    async fn listen(&self) -> Option<Open> {
        for port in &self.ports {
            let Ok(listener) = TcpListener::bind((Ipv4Addr::LOCALHOST, *port)).await else {
                continue;
            };
            let Ok(address) = listener.local_addr() else {
                continue;
            };
            let cut = Arc::new(Notify::new());
            let serving = serve(listener, address, Arc::clone(&self.core), Arc::clone(&cut));
            return Some(Open {
                address,
                serving: tokio::spawn(serving),
                cut,
            });
        }
        None
    }

    /// Answers the window.
    pub async fn on_request(&self, request: LocalApiRequest) -> Result<LocalApiReply, StoreError> {
        let api = self.core.local_api();
        let done = match request {
            LocalApiRequest::Look => Ok(()),
            LocalApiRequest::Switch { on } => api.switch(on),
            LocalApiRequest::MakeKey { key } => api.make_key(key),
            LocalApiRequest::RemoveKey { key } => api.remove_key(key),
            LocalApiRequest::CopyKey { key } => {
                return Ok(match api.key(key) {
                    Ok(value) => LocalApiReply::Key { value },
                    Err(refusal) => LocalApiReply::Refused { refusal },
                });
            }
        };
        match done {
            Ok(()) => {}
            Err(LocalApiFault::Refused(refusal)) => {
                return Ok(LocalApiReply::Refused { refusal });
            }
            Err(LocalApiFault::Store(error)) => return Err(error),
        }
        if matches!(
            request,
            LocalApiRequest::MakeKey { .. } | LocalApiRequest::RemoveKey { .. }
        ) {
            // Whoever listens with the key that was there hears no more.
            if let Some(open) = &*self.open.lock().await {
                open.cut.notify_one();
            }
        }
        self.settle().await;
        Ok(LocalApiReply::State {
            state: self.state().await,
        })
    }

    async fn state(&self) -> LocalApiState {
        let open = self.open.lock().await;
        LocalApiState {
            on: self.core.local_api().is_on(),
            address: open.as_ref().map(|open| open.address.to_string()),
            keys: self.core.local_api().keys(),
        }
    }
}

impl<L: AgentLauncher> Drop for ApiDoor<L> {
    fn drop(&mut self) {
        if let Some(open) = self.open.get_mut().take() {
            open.serving.abort();
        }
    }
}

/// Runs until it is aborted, and every connection of it with it.
async fn serve<L: AgentLauncher>(
    listener: TcpListener,
    address: SocketAddr,
    core: Arc<Core<L>>,
    cut: Arc<Notify>,
) {
    let host: Arc<str> = address.to_string().into();
    let mut connections = JoinSet::new();
    loop {
        tokio::select! {
            accepted = listener.accept() => {
                while connections.try_join_next().is_some() {}
                match accepted {
                    Ok((stream, _)) if connections.len() < MOST_CONNECTIONS => {
                        connections.spawn(converse(stream, Arc::clone(&host), Arc::clone(&core)));
                    }
                    Ok(_) => {}
                    // One that failed ends alone; the system may need a
                    // moment before the next.
                    Err(_) => tokio::time::sleep(Duration::from_millis(100)).await,
                }
            }
            () = cut.notified() => connections.abort_all(),
        }
    }
}

/// One question and its answer. A connection that breaks off ends alone.
async fn converse<L: AgentLauncher>(mut stream: TcpStream, host: Arc<str>, core: Arc<Core<L>>) {
    let head = match timeout(PATIENCE, head_of(&mut stream)).await {
        Ok(Ok(head)) => head,
        Ok(Err(_)) | Err(_) => return,
    };
    let admitted = head
        .and_then(|(head, _)| head::read(&head))
        .ok_or(Refusal::BadRequest)
        .and_then(|head| admit(&head, &host, &keys_of(&core)));
    let answered = match admitted {
        Ok(answer::Question::Events) => {
            // From before the first line on, so that nothing is missed.
            let events = core.subscribe();
            let _ = tell(stream, events).await;
            return;
        }
        Ok(question) => tokio::task::spawn_blocking(move || answer(&core, &question))
            .await
            .unwrap_or(Err(Refusal::Internal)),
        Err(refusal) => Err(refusal),
    };
    let (status, body) = match answered {
        Ok(body) => ("200 OK", body),
        Err(refusal) => (refusal.status(), refusal.body()),
    };
    let _ = timeout(PATIENCE, finish(stream, status, &body)).await;
}

/// The keys that open something now. One the credential store does not give
/// back opens nothing.
fn keys_of<L: AgentLauncher>(core: &Core<L>) -> Vec<(ApiKey, SecretText)> {
    let api = core.local_api();
    if !api.is_on() {
        return Vec::new();
    }
    api.keys()
        .into_iter()
        .filter_map(|key| Some((key, api.key(key).ok()?)))
        .collect()
}

/// Everything before the empty line, and what was read after it; `None` when
/// it is too long.
pub(crate) async fn head_of(stream: &mut TcpStream) -> io::Result<Option<(Vec<u8>, Vec<u8>)>> {
    let mut read = Vec::new();
    let mut part = [0; 1024];
    loop {
        let count = stream.read(&mut part).await?;
        if count == 0 {
            return Err(io::ErrorKind::UnexpectedEof.into());
        }
        // The empty line may lie across two parts.
        let from = read.len().saturating_sub(head::END.len() - 1);
        read.extend_from_slice(&part[..count]);
        let end = read[from..]
            .windows(head::END.len())
            .position(|window| window == head::END);
        if let Some(end) = end {
            let rest = read.split_off(from + end + head::END.len());
            read.truncate(from + end);
            return Ok(Some((read, rest)));
        }
        if read.len() > head::LONGEST {
            return Ok(None);
        }
    }
}

/// What every answer says of itself: it is for the one who asked, and no page
/// may have it. That no other site is let in needs no line; that is so while
/// none says otherwise.
const ABOUT: &str = "Cache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\n\
                     Cross-Origin-Resource-Policy: same-origin\r\nConnection: close\r\n";

pub(crate) async fn finish(mut stream: TcpStream, status: &str, body: &Value) -> io::Result<()> {
    let body = body.to_string();
    let head = format!(
        "HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\n{ABOUT}\r\n",
        body.len()
    );
    stream.write_all(head.as_bytes()).await?;
    stream.write_all(body.as_bytes()).await?;
    stream.shutdown().await
}

/// Tells what happens for as long as the other end listens.
async fn tell(mut stream: TcpStream, mut events: broadcast::Receiver<Event>) -> io::Result<()> {
    let (mut incoming, mut outgoing) = stream.split();
    let head = format!("HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\n{ABOUT}\r\n");
    timeout(PATIENCE, outgoing.write_all(head.as_bytes())).await??;
    let mut ignored = [0; 256];
    loop {
        let line = tokio::select! {
            event = events.recv() => match event {
                Ok(event) => match told(&event) {
                    Some(told) => line_of(&told),
                    None => continue,
                },
                // It took too long; it asks again and looks what it missed.
                Err(_) => return Ok(()),
            },
            read = incoming.read(&mut ignored) => match read? {
                0 => return Ok(()),
                _ => continue,
            },
            () = tokio::time::sleep(SIGN_OF_LIFE) => format!(": {}\n\n", now_ms()),
        };
        timeout(PATIENCE, outgoing.write_all(line.as_bytes())).await??;
    }
}

fn line_of(event: &ApiEvent) -> String {
    let data = serde_json::to_string(event).expect("an event of the API serialises");
    format!("data: {data}\n\n")
}
