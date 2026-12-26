//! Phoenix in a tab of the user's browser: a door for that page alone,
//! beside the one the window uses.
//!
//! It is closed until the user opens it, and listens on the loopback
//! interface only. Any program and any web page can reach the port: each
//! request therefore has to name the exact host, and whatever does more than
//! read the page's own files has to come from that page. The user lets a tab
//! in with an address that works once and soon; what the tab gets for it is
//! kept by that tab alone. A cookie would also go to every other server of
//! this computer the user visits.

mod files;
pub(crate) mod tab;

use crate::api::head::{self, Head};
use crate::api::{MOST_CONNECTIONS, PATIENCE};
use crate::gate::{Role, new_token, tokens_match};
use crate::server::{Service, talk};
use files::File;
use phoenix_core::{AgentLauncher, Core, now_ms};
use phoenix_protocol::{SUB_PROTOCOL, WebPageRefusal, WebPageReply, WebPageRequest, WebPageState};
use phoenix_store::StoreError;
use serde_json::json;
use std::io;
use std::net::{Ipv4Addr, SocketAddr};
use std::path::PathBuf;
use std::sync::{Arc, Weak};
use std::time::Duration;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::{Mutex, watch};
use tokio::task::{JoinHandle, JoinSet};
use tokio::time::timeout;
use tokio_tungstenite::tungstenite::handshake::server::{
    ErrorResponse, Request as Upgrade, Response,
};
use tokio_tungstenite::tungstenite::http::{HeaderValue, StatusCode, header};

/// Where it may listen, the first free one; beside those of the other doors.
pub const WEB_PAGE_PORTS: &[u16] = &[47804, 47814, 47824, 47834, 47844];
/// Where the page asks for its key, and where it talks with the core.
const ENTER: &str = "/gir";
const TALK: &str = "/konus";
/// Where a tab asks whether its key still holds: a browser does not say why a
/// WebSocket was refused.
const KNOWN: &str = "/tani";
/// An invitation is for the tab that opens now.
const INVITED_FOR_MS: u64 = 60 * 1000;
const LONGEST_CODE: usize = 128;
/// So long the rest of a request's head may take to come.
const LOOK_AGAIN: Duration = Duration::from_millis(5);

/// Who has been let in since Phoenix was opened. Nothing of it is stored.
#[derive(Default)]
struct Guests {
    /// The one invitation that still holds, and until when.
    invited: Option<(String, u64)>,
    keys: Vec<String>,
}

impl Guests {
    /// The key for the one who has `code`. Whatever is offered, the
    /// invitation is used up: nobody may guess twice.
    fn enter(&mut self, code: &str, now_ms: u64) -> Option<String> {
        let (invited, until) = self.invited.take()?;
        if now_ms > until || !tokens_match(code, &invited) {
            return None;
        }
        let key = new_token().ok()?;
        self.keys.push(key.clone());
        Some(key)
    }

    fn knows(&self, key: &str) -> bool {
        // All of them are looked at, however early one fits.
        self.keys
            .iter()
            .fold(false, |found, known| found | tokens_match(key, known))
    }
}

pub(crate) struct WebDoor<L: AgentLauncher> {
    core: Arc<Core<L>>,
    ports: Vec<u16>,
    files: PathBuf,
    guests: Arc<std::sync::Mutex<Guests>>,
    open: Mutex<Option<(SocketAddr, JoinHandle<()>)>>,
    /// Told when every tab there is has to go.
    away: watch::Sender<()>,
}

impl<L: AgentLauncher> WebDoor<L> {
    pub fn new(core: Arc<Core<L>>, ports: Vec<u16>, files: PathBuf) -> Self {
        Self {
            core,
            ports,
            files,
            guests: Arc::default(),
            open: Mutex::default(),
            away: watch::Sender::new(()),
        }
    }

    /// Opens or closes the door, whichever the switch and the policy file
    /// say now.
    pub async fn settle(&self, service: &Weak<impl Service>) {
        let mut open = self.open.lock().await;
        if !self.core.web_page().is_on() {
            self.send_away();
            if let Some((_, serving)) = open.take() {
                serving.abort();
                // The port is free once the task is gone.
                let _ = serving.await;
            }
        } else if open.is_none() {
            *open = self.listen(service).await;
        }
    }

    async fn listen(&self, service: &Weak<impl Service>) -> Option<(SocketAddr, JoinHandle<()>)> {
        for port in &self.ports {
            let Ok(listener) = TcpListener::bind((Ipv4Addr::LOCALHOST, *port)).await else {
                continue;
            };
            let Ok(address) = listener.local_addr() else {
                continue;
            };
            let room = Room {
                host: address.to_string().into(),
                files: self.files.clone().into(),
                guests: Arc::clone(&self.guests),
                away: self.away.subscribe(),
                service: Weak::clone(service),
            };
            return Some((address, tokio::spawn(serve(listener, room))));
        }
        None
    }

    fn send_away(&self) {
        *lock(&self.guests) = Guests::default();
        self.away.send_replace(());
    }

    /// Answers the window.
    pub async fn on_request(
        &self,
        request: WebPageRequest,
        service: &Weak<impl Service>,
    ) -> Result<WebPageReply, StoreError> {
        let page = self.core.web_page();
        let refused = |refusal| Ok(WebPageReply::Refused { refusal });
        match request {
            WebPageRequest::Look => {}
            WebPageRequest::Switch { on } => {
                if on && !page.is_allowed() {
                    return refused(WebPageRefusal::LockedByPolicy);
                }
                if on && files::read(&self.files, "/").is_none() {
                    return refused(WebPageRefusal::NoFiles);
                }
                page.switch(on)?;
            }
            WebPageRequest::LetDecide { on } => page.let_decide(on)?,
            WebPageRequest::SendAway => self.send_away(),
            WebPageRequest::Invite => {
                self.settle(service).await;
                let open = self.open.lock().await;
                let (Some((address, _)), Ok(code)) = (&*open, new_token()) else {
                    return refused(WebPageRefusal::NotOpen);
                };
                // What stands after `#` is not sent to any server.
                let url = format!("http://{address}/#{code}");
                lock(&self.guests).invited = Some((code, now_ms() + INVITED_FOR_MS));
                return Ok(WebPageReply::Invitation { url });
            }
        }
        self.settle(service).await;
        Ok(WebPageReply::State {
            state: self.state().await,
        })
    }

    async fn state(&self) -> WebPageState {
        let page = self.core.web_page();
        let open = self.open.lock().await;
        WebPageState {
            on: page.is_on(),
            decides: page.decides(),
            address: open
                .as_ref()
                .map(|(address, _)| format!("http://{address}")),
            tabs: u32::try_from(lock(&self.guests).keys.len()).unwrap_or(u32::MAX),
        }
    }
}

impl<L: AgentLauncher> Drop for WebDoor<L> {
    fn drop(&mut self) {
        if let Some((_, serving)) = self.open.get_mut().take() {
            serving.abort();
        }
    }
}

fn lock<T>(mutex: &std::sync::Mutex<T>) -> std::sync::MutexGuard<'_, T> {
    mutex
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner)
}

/// What each connection needs.
struct Room<S> {
    host: Arc<str>,
    files: Arc<std::path::Path>,
    guests: Arc<std::sync::Mutex<Guests>>,
    away: watch::Receiver<()>,
    service: Weak<S>,
}

impl<S> Clone for Room<S> {
    fn clone(&self) -> Self {
        Self {
            host: Arc::clone(&self.host),
            files: Arc::clone(&self.files),
            guests: Arc::clone(&self.guests),
            away: self.away.clone(),
            service: Weak::clone(&self.service),
        }
    }
}

impl<S> Room<S> {
    fn origin(&self) -> String {
        format!("http://{}", self.host)
    }
}

/// Runs until it is aborted, and every connection of it with it.
async fn serve(listener: TcpListener, room: Room<impl Service>) {
    let mut connections = JoinSet::new();
    loop {
        let accepted = listener.accept().await;
        while connections.try_join_next().is_some() {}
        match accepted {
            Ok((stream, _)) if connections.len() < MOST_CONNECTIONS => {
                connections.spawn(converse(stream, room.clone()));
            }
            Ok(_) => {}
            // One that failed ends alone; the system may need a moment
            // before the next.
            Err(_) => tokio::time::sleep(Duration::from_millis(100)).await,
        }
    }
}

async fn converse(mut stream: TcpStream, room: Room<impl Service>) {
    let Ok(Ok(Some((head, length)))) = timeout(PATIENCE, look_ahead(&stream)).await else {
        return;
    };
    if head.upgrades {
        if head.path == TALK {
            talk_with(stream, room).await;
        }
        return;
    }
    let answer = async {
        // It has been looked at, and is taken now.
        stream.read_exact(&mut vec![0; length]).await?;
        let answer = answer(&head, &room, &mut stream).await?;
        stream.write_all(&answer).await?;
        stream.shutdown().await
    };
    let _ = timeout(PATIENCE, answer).await;
}

/// The head of the request and how long it is, left where it is: the
/// handshake of a WebSocket reads it itself.
async fn look_ahead(stream: &TcpStream) -> io::Result<Option<(Head, usize)>> {
    let mut seen = vec![0; head::LONGEST];
    let mut before = 0;
    loop {
        let count = stream.peek(&mut seen).await?;
        if count == 0 {
            return Err(io::ErrorKind::UnexpectedEof.into());
        }
        let end = seen[..count]
            .windows(head::END.len())
            .position(|window| window == head::END);
        if let Some(end) = end {
            return Ok(head::read_of_a_page(&seen[..end]).map(|head| (head, end + head::END.len())));
        }
        if count == seen.len() {
            return Ok(None);
        }
        // It gives the same again until more has come.
        if count == before {
            tokio::time::sleep(LOOK_AGAIN).await;
        }
        before = count;
    }
}

async fn answer<S>(head: &Head, room: &Room<S>, stream: &mut TcpStream) -> io::Result<Vec<u8>> {
    if head.host.as_deref() != Some(&*room.host) {
        return Ok(plain("403 Forbidden", &room.host));
    }
    match (head.method.as_str(), head.path.as_str()) {
        ("GET", path) => {
            let found = files::read(&room.files, path);
            Ok(found.map_or_else(
                || plain("404 Not Found", &room.host),
                |file| whole("200 OK", &file, &room.host),
            ))
        }
        ("POST", path @ (ENTER | KNOWN)) => {
            let is_own = head.origin.as_deref() == Some(&room.origin());
            let length = head.length.unwrap_or_default();
            if !is_own || length > LONGEST_CODE {
                return Ok(plain("403 Forbidden", &room.host));
            }
            let mut code = vec![0; length];
            stream.read_exact(&mut code).await?;
            let code = String::from_utf8_lossy(&code);
            if path == KNOWN {
                let status = if lock(&room.guests).knows(&code) {
                    "200 OK"
                } else {
                    "403 Forbidden"
                };
                return Ok(plain(status, &room.host));
            }
            let key = lock(&room.guests).enter(&code, now_ms());
            Ok(key.map_or_else(
                || plain("403 Forbidden", &room.host),
                |key| {
                    let file = File {
                        kind: "application/json",
                        bytes: json!({ "key": key }).to_string().into_bytes(),
                    };
                    whole("200 OK", &file, &room.host)
                },
            ))
        }
        _ => Ok(plain("405 Method Not Allowed", &room.host)),
    }
}

fn plain(status: &str, host: &str) -> Vec<u8> {
    let file = File {
        kind: "text/plain; charset=utf-8",
        bytes: status.as_bytes().to_vec(),
    };
    whole(status, &file, host)
}

/// The page runs only what came with it, talks only with this door, and
/// stands in no other page.
fn whole(status: &str, file: &File, host: &str) -> Vec<u8> {
    let head = format!(
        "HTTP/1.1 {status}\r\nContent-Type: {}\r\nContent-Length: {}\r\n\
         Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; \
         img-src 'self' blob: data:; font-src 'self'; connect-src 'self' ws://{host}; \
         base-uri 'none'; form-action 'none'; frame-ancestors 'none'\r\n\
         X-Frame-Options: DENY\r\nX-Content-Type-Options: nosniff\r\n\
         Referrer-Policy: no-referrer\r\nCross-Origin-Resource-Policy: same-origin\r\n\
         Cross-Origin-Opener-Policy: same-origin\r\nCache-Control: no-store\r\n\
         Connection: close\r\n\r\n",
        file.kind,
        file.bytes.len(),
    );
    [head.as_bytes(), &file.bytes].concat()
}

async fn talk_with(stream: TcpStream, room: Room<impl Service>) {
    let Some(service) = room.service.upgrade() else {
        return;
    };
    let origin = room.origin();
    let guests = Arc::clone(&room.guests);
    let host = Arc::clone(&room.host);
    let admit = |upgrade: &Upgrade, mut response: Response| {
        if !is_guest(upgrade, &host, &origin, &guests) {
            // Every refusal looks the same from outside.
            let mut refusal = ErrorResponse::new(None);
            *refusal.status_mut() = StatusCode::FORBIDDEN;
            return Err(refusal);
        }
        response.headers_mut().insert(
            header::SEC_WEBSOCKET_PROTOCOL,
            HeaderValue::from_static(SUB_PROTOCOL),
        );
        Ok(response)
    };
    // Before it is let in, so that being sent away right then is not missed.
    let mut away = room.away.clone();
    away.mark_unchanged();
    let Ok(Ok(socket)) =
        timeout(PATIENCE, tokio_tungstenite::accept_hdr_async(stream, admit)).await
    else {
        return;
    };
    tokio::select! {
        () = talk(socket, Role::Tab, &service) => {}
        _ = away.changed() => {}
    }
}

fn is_guest(
    upgrade: &Upgrade,
    host: &str,
    origin: &str,
    guests: &std::sync::Mutex<Guests>,
) -> bool {
    let text = |name| {
        upgrade
            .headers()
            .get(name)
            .and_then(|value: &HeaderValue| value.to_str().ok())
    };
    let offered: Vec<&str> = text(header::SEC_WEBSOCKET_PROTOCOL)
        .unwrap_or_default()
        .split(',')
        .map(str::trim)
        .collect();
    let [SUB_PROTOCOL, key] = offered.as_slice() else {
        return false;
    };
    text(header::HOST) == Some(host)
        && text(header::ORIGIN) == Some(origin)
        && lock(guests).knows(key)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn invitation_opens_one_tab_once_and_soon() {
        let invited = |code: &str| Guests {
            invited: Some((code.to_owned(), 1000)),
            keys: Vec::new(),
        };

        let mut guests = invited("kod");
        let key = guests.enter("kod", 1000).expect("it holds");
        assert!(guests.knows(&key) && !guests.knows("kod"));
        assert_eq!(guests.enter("kod", 1000), None, "it was used");

        assert_eq!(invited("kod").enter("kod", 1001), None, "it is over");

        let mut guests = invited("kod");
        assert_eq!(guests.enter("tahmin", 0), None);
        assert_eq!(guests.enter("kod", 0), None, "nobody guesses twice");
    }
}
