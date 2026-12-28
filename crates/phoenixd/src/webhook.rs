//! The webhook: a door for a program of this computer to start the one
//! routine the user has picked, beside the one the window uses.
//!
//! It is closed until the user opens it, and listens on the loopback
//! interface only. Any program and any web page can reach the port: a
//! request therefore has to name the exact host, come from no page and be
//! signed with the user's key, for now and for once. What it carries goes to
//! the routine's agent as data; nothing of it is ever run.

use crate::api::head::{self, Head};
use crate::api::{MOST_CONNECTIONS, PATIENCE, finish, head_of};
use crate::service::{CoreService, core_error};
use phoenix_core::{
    AgentLauncher, BadSignature, Core, NotSetOff, Signed, TriggerFault, now_ms, opened_on_github,
};
use phoenix_protocol::{
    GitHubProblem, ResponseBody, RpcError, TriggerListing, TriggerRefusal, TriggerReply,
    TriggerRequest,
};
use serde_json::{Value, json};
use std::net::{Ipv4Addr, SocketAddr};
use std::sync::Arc;
use std::time::Duration;
use tokio::io::AsyncReadExt;
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::Mutex;
use tokio::task::{JoinHandle, JoinSet};
use tokio::time::timeout;

/// Where it may listen, the first free one; beside those of the local API.
pub const WEBHOOK_PORTS: &[u16] = &[47802, 47812, 47822, 47832, 47842];
const PATH: &str = "/rutin";
/// What a request may bring for the agent, in bytes.
const LARGEST_BODY: usize = 64 * 1024;

pub(crate) struct WebhookDoor<L: AgentLauncher> {
    core: Arc<Core<L>>,
    ports: Vec<u16>,
    open: Mutex<Option<(SocketAddr, JoinHandle<()>)>>,
}

impl<L: AgentLauncher> WebhookDoor<L> {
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
        if !self.core.triggers().is_webhook_on() {
            if let Some((_, serving)) = open.take() {
                serving.abort();
                // The port is free once the task is gone.
                let _ = serving.await;
            }
        } else if open.is_none() {
            *open = self.listen().await;
        }
    }

    async fn listen(&self) -> Option<(SocketAddr, JoinHandle<()>)> {
        for port in &self.ports {
            let Ok(listener) = TcpListener::bind((Ipv4Addr::LOCALHOST, *port)).await else {
                continue;
            };
            let Ok(address) = listener.local_addr() else {
                continue;
            };
            let serving = tokio::spawn(serve(listener, address, Arc::clone(&self.core)));
            return Some((address, serving));
        }
        None
    }

    async fn listing(&self) -> TriggerListing {
        let mut listing = self.core.triggers().listing();
        let open = self.open.lock().await;
        listing.webhook.address = open.as_ref().map(|(address, _)| format!("{address}{PATH}"));
        listing
    }
}

impl<L: AgentLauncher> Drop for WebhookDoor<L> {
    fn drop(&mut self) {
        if let Some((_, serving)) = self.open.get_mut().take() {
            serving.abort();
        }
    }
}

/// Runs until it is aborted, and every connection of it with it.
async fn serve<L: AgentLauncher>(listener: TcpListener, address: SocketAddr, core: Arc<Core<L>>) {
    let host: Arc<str> = address.to_string().into();
    let mut connections = JoinSet::new();
    loop {
        let accepted = listener.accept().await;
        while connections.try_join_next().is_some() {}
        match accepted {
            Ok((stream, _)) if connections.len() < MOST_CONNECTIONS => {
                connections.spawn(converse(stream, Arc::clone(&host), Arc::clone(&core)));
            }
            Ok(_) => {}
            // One that failed ends alone; the system may need a moment
            // before the next.
            Err(_) => tokio::time::sleep(Duration::from_millis(100)).await,
        }
    }
}

/// Why no run was started.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Refusal {
    BadRequest,
    /// A page, or a name that was made to point at this computer.
    Foreign,
    NotFound,
    OnlyPost,
    TooLarge,
    Unsigned,
    Stale,
    Repeated,
    NotOn,
    StillRunning,
    OutsideHours,
    SpendingUnknown,
    LockedByPolicy,
    Internal,
}

impl Refusal {
    fn status(self) -> &'static str {
        match self {
            Self::BadRequest => "400 Bad Request",
            Self::Unsigned | Self::Stale | Self::Repeated => "401 Unauthorized",
            Self::Foreign | Self::LockedByPolicy => "403 Forbidden",
            Self::NotFound => "404 Not Found",
            Self::OnlyPost => "405 Method Not Allowed",
            Self::NotOn | Self::StillRunning | Self::OutsideHours | Self::SpendingUnknown => {
                "409 Conflict"
            }
            Self::TooLarge => "413 Content Too Large",
            Self::Internal => "500 Internal Server Error",
        }
    }

    fn body(self) -> Value {
        let error = match self {
            Self::BadRequest => "bad_request",
            Self::Foreign => "forbidden",
            Self::NotFound => "not_found",
            Self::OnlyPost => "only_post",
            Self::TooLarge => "too_large",
            Self::Unsigned => "unsigned",
            Self::Stale => "stale",
            Self::Repeated => "repeated",
            Self::NotOn => "routine_not_on",
            Self::StillRunning => "still_running",
            Self::OutsideHours => "outside_hours",
            Self::SpendingUnknown => "spending_unknown",
            Self::LockedByPolicy => "locked_by_policy",
            Self::Internal => "internal",
        };
        json!({ "error": error })
    }
}

impl From<BadSignature> for Refusal {
    fn from(why: BadSignature) -> Self {
        match why {
            BadSignature::Unsigned => Self::Unsigned,
            BadSignature::Stale => Self::Stale,
            BadSignature::Repeated => Self::Repeated,
        }
    }
}

impl From<NotSetOff> for Refusal {
    fn from(why: NotSetOff) -> Self {
        match why {
            NotSetOff::NotOn => Self::NotOn,
            NotSetOff::StillRunning => Self::StillRunning,
            NotSetOff::OutsideHours => Self::OutsideHours,
            NotSetOff::SpendingUnknown => Self::SpendingUnknown,
            NotSetOff::LockedByPolicy => Self::LockedByPolicy,
            NotSetOff::Store(_) => Self::Internal,
        }
    }
}

/// One request and its answer. A connection that breaks off ends alone.
async fn converse<L: AgentLauncher>(mut stream: TcpStream, host: Arc<str>, core: Arc<Core<L>>) {
    let Ok(Ok(read)) = timeout(PATIENCE, head_of(&mut stream)).await else {
        return;
    };
    let asked = read
        .and_then(|(bytes, rest)| Some((head::read_with_body(&bytes)?, rest)))
        .ok_or(Refusal::BadRequest)
        .and_then(|(head, rest)| Ok((length_of(&head, &host)?, head, rest)));
    let answered = match asked {
        Err(refusal) => Err(refusal),
        Ok((length, head, rest)) => {
            let Ok(body) = timeout(PATIENCE, body_of(&mut stream, rest, length)).await else {
                return;
            };
            match body {
                None => Err(Refusal::BadRequest),
                Some(body) => tokio::task::spawn_blocking(move || start(&core, &head, &body))
                    .await
                    .unwrap_or(Err(Refusal::Internal)),
            }
        }
    };
    let (status, body) = match answered {
        Ok(run) => ("202 Accepted", json!({ "run": run })),
        Err(refusal) => (refusal.status(), refusal.body()),
    };
    let _ = timeout(PATIENCE, finish(stream, status, &body)).await;
}

/// How much is to be read after the head; nothing of one that is not for
/// this door.
fn length_of(head: &Head, host: &str) -> Result<usize, Refusal> {
    if head.host.as_deref() != Some(host) || head.from_a_page {
        return Err(Refusal::Foreign);
    }
    if head.path != PATH || head.query.is_some() {
        return Err(Refusal::NotFound);
    }
    if head.method != "POST" {
        return Err(Refusal::OnlyPost);
    }
    if head.time.is_none() || head.nonce.is_none() || head.signature.is_none() {
        return Err(Refusal::Unsigned);
    }
    let length = head.length.unwrap_or(0);
    if length > LARGEST_BODY {
        return Err(Refusal::TooLarge);
    }
    Ok(length)
}

/// Exactly as much as was announced; `None` for less or more.
async fn body_of(stream: &mut TcpStream, mut body: Vec<u8>, length: usize) -> Option<Vec<u8>> {
    let read = body.len();
    if read > length {
        return None;
    }
    body.resize(length, 0);
    stream.read_exact(&mut body[read..]).await.ok()?;
    Some(body)
}

fn start<L: AgentLauncher>(core: &Core<L>, head: &Head, body: &[u8]) -> Result<String, Refusal> {
    let triggers = core.triggers();
    let word = |word: &Option<String>| word.clone().unwrap_or_default();
    let (time, nonce, signature) = (word(&head.time), word(&head.nonce), word(&head.signature));
    triggers.check_signature(Signed {
        time: &time,
        nonce: &nonce,
        signature: &signature,
        body,
    })?;
    let data = std::str::from_utf8(body).map_err(|_| Refusal::BadRequest)?;
    let is_text = |char: char| !char.is_control() || matches!(char, '\n' | '\r' | '\t');
    if !data.chars().all(is_text) {
        return Err(Refusal::BadRequest);
    }
    let routine = triggers.routine_to_start().ok_or(Refusal::NotOn)?;
    Ok(core.routines().set_off(&routine, data.trim().to_owned())?)
}

/// How often GitHub is asked. Without `gh` it answers some sixty times an
/// hour, for all of the user's repositories together.
const LOOK_EVERY: Duration = Duration::from_secs(5 * 60);

/// Looks at the repositories the user wants to be told of and starts the
/// routines for what was opened there, for as long as the core lives.
pub async fn tend_github<L: AgentLauncher>(core: Arc<Core<L>>) {
    loop {
        for repository in core.triggers().repositories_to_look_at() {
            let name = repository.clone();
            let opened = tokio::task::spawn_blocking(move || opened_on_github(&name)).await;
            let opened = opened.unwrap_or(Err(GitHubProblem::NoAnswer));
            let start = |routine: &str, data: String| core.routines().set_off(routine, data);
            let kept = core
                .triggers()
                .saw_on_github(&repository, &opened, now_ms(), start);
            if let Err(failure) = kept {
                eprintln!("phoenixd: what is on GitHub was not kept: {failure}");
            }
        }
        // Whoever changes it wants it looked at now.
        let _ = timeout(LOOK_EVERY, core.triggers().github_changed()).await;
    }
}

impl<L: AgentLauncher> CoreService<L> {
    fn has_routine(&self, id: &str) -> bool {
        let listing = self.core.routines().listing();
        listing.routines.iter().any(|routine| routine.id == id)
    }

    pub(crate) async fn on_triggers(
        &self,
        request: TriggerRequest,
    ) -> Result<ResponseBody, RpcError> {
        let Some(door) = self.webhook() else {
            return Err(crate::service::forbidden());
        };
        let triggers = self.core.triggers();
        let done = match request {
            TriggerRequest::Look => Ok(()),
            TriggerRequest::SwitchWebhook { on } => triggers.switch_webhook(on),
            TriggerRequest::PickRoutine { routine_id } => {
                if self.has_routine(&routine_id) {
                    triggers.pick_routine(&routine_id)
                } else {
                    Err(TriggerRefusal::NoRoutine.into())
                }
            }
            TriggerRequest::MakeKey => triggers.make_key(),
            TriggerRequest::CopyKey => {
                let reply = match triggers.key() {
                    Ok(value) => TriggerReply::Key { value },
                    Err(refusal) => TriggerReply::Refused { refusal },
                };
                return Ok(ResponseBody::Triggers { reply });
            }
            TriggerRequest::SwitchGithub { on } => triggers.switch_github(on),
            TriggerRequest::AddGithub {
                routine_id,
                event,
                repository,
            } => {
                if self.has_routine(&routine_id) {
                    triggers.add_github(&routine_id, event, &repository)
                } else {
                    Err(TriggerRefusal::NoRoutine.into())
                }
            }
            TriggerRequest::RemoveGithub { id } => triggers.remove_github(&id),
            TriggerRequest::SwitchHooks { on } => triggers.switch_hooks(on),
            TriggerRequest::AddHook { draft } => triggers.add_hook(draft),
            TriggerRequest::EditHook { id, draft } => triggers.edit_hook(&id, draft),
            TriggerRequest::ApproveHook { id, fingerprint } => {
                triggers.approve_hook(&id, &fingerprint)
            }
            TriggerRequest::RemoveHook { id } => triggers.remove_hook(&id),
            TriggerRequest::SwitchStanding { on } => triggers.switch_standing(on),
            TriggerRequest::SetStandingHours { hours } => triggers.set_standing_hours(hours),
            TriggerRequest::AddStanding { text, folder } => triggers.add_standing(&text, &folder),
            TriggerRequest::CancelStanding { id } => triggers.cancel_standing(&id),
        };
        let reply = match done {
            Ok(()) => {
                door.settle().await;
                TriggerReply::Listing {
                    listing: door.listing().await,
                }
            }
            Err(TriggerFault::Refused(refusal)) => TriggerReply::Refused { refusal },
            Err(TriggerFault::Store(failure)) => return Err(core_error(failure.into())),
        };
        Ok(ResponseBody::Triggers { reply })
    }
}
