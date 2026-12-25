//! The accounts the user connected: a server at an address, and the token
//! its service gave for it. The token stays here. An agent's CLI starts the
//! helper in the server's place, the helper hands each message to the core,
//! and the core sends it on with the token; so every agent can use the same
//! account, and none is told how.

use super::net::{Answer, Ask, Body, ask};
use super::sign_in::{Account, NotRenewed, SigningIn, begin};
use super::{Fault, McpServers};
use crate::recorder::now_ms;
use crate::session::lock;
use phoenix_protocol::{McpAccount, McpEndpoint, McpRefusal, McpServer, SecretText};
use phoenix_store::{SecretVault, VALUE_LIMIT};
use serde_json::{Value, json};
use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use tokio::sync::Notify;

/// A letter has four bytes at the most.
const LETTERS_IN_PART: usize = VALUE_LIMIT / 4;
/// A tool may work for minutes; the helper waits a little longer.
const SECONDS_TO_WORK: u32 = 330;
const SECONDS_TO_TAKE_NOTE: u32 = 20;
/// JSON-RPC leaves the numbers from here on to the server.
const NOT_REACHED: i64 = -32000;
const SESSION_HEADER: &str = "mcp-session-id";

#[derive(Default)]
pub(super) struct Accounts {
    /// Who is on a service's page now, by the server's id.
    signing: Mutex<HashMap<String, Waiting>>,
    /// Two that renew one token would each make the other's worthless.
    renewing: tokio::sync::Mutex<()>,
}

struct Waiting {
    signing: Option<SigningIn>,
    given_up: Arc<Notify>,
}

/// What a server wants to hear again from the one it talks to.
#[derive(Debug, Clone, Default)]
pub(super) struct Talk {
    session: Option<String>,
    version: Option<String>,
}

fn part_name(server_id: &str, part: usize) -> String {
    format!("mcp/{server_id}/account/{part}")
}

fn keep(vault: &dyn SecretVault, id: &str, account: &Account) -> Result<(), McpRefusal> {
    let text = json!(account).to_string();
    let letters: Vec<char> = text.chars().collect();
    let mut parts = 0;
    for part in letters.chunks(LETTERS_IN_PART) {
        vault
            .save(&part_name(id, parts), &SecretText(part.iter().collect()))
            .map_err(|_| McpRefusal::VaultFailed)?;
        parts += 1;
    }
    // One before it may have been longer.
    forget_from(vault, id, parts);
    Ok(())
}

fn kept(vault: &dyn SecretVault, id: &str) -> Option<Account> {
    let parts = (0..).map_while(|part| vault.load(&part_name(id, part)).ok().flatten());
    let text: String = parts.map(|part| part.0).collect();
    serde_json::from_str(&text).ok()
}

pub(super) fn forget(vault: &dyn SecretVault, id: &str) {
    forget_from(vault, id, 0);
}

fn forget_from(vault: &dyn SecretVault, id: &str, first: usize) {
    for part in first.. {
        let name = part_name(id, part);
        if !matches!(vault.load(&name), Ok(Some(_))) || vault.remove(&name).is_err() {
            break;
        }
    }
}

impl McpServers {
    /// Where the user signs in; `await_account` waits for them.
    pub(super) async fn connect(&self, id: &str, seen: &str) -> Result<String, Fault> {
        self.check_allowed()?;
        let server = self.as_seen(id, seen)?;
        let McpEndpoint::Address { url } = &server.endpoint else {
            return Err(McpRefusal::SignInNotOffered.into());
        };
        self.give_up(id);
        let signing = begin(url).await?;
        let page = signing.url.clone();
        let waiting = Waiting {
            signing: Some(signing),
            given_up: Arc::default(),
        };
        lock(&self.accounts.signing).insert(id.to_owned(), waiting);
        Ok(page)
    }

    /// Waits until the user has signed in, and switches the server on: they
    /// saw where it leads before they went there.
    pub(super) async fn await_account(
        &self,
        id: &str,
        seen: &str,
        said: &str,
    ) -> Result<(), Fault> {
        let waiting = lock(&self.accounts.signing)
            .get_mut(id)
            .and_then(|waiting| Some((waiting.signing.take()?, Arc::clone(&waiting.given_up))));
        let Some((signing, given_up)) = waiting else {
            return Err(McpRefusal::SignInGivenUp.into());
        };
        let account = tokio::select! {
            account = signing.finish(said, now_ms) => account,
            () = given_up.notified() => Err(McpRefusal::SignInGivenUp),
        };
        self.give_up(id);
        let account = account?;
        self.check_allowed()?;
        self.as_seen(id, seen)?;
        keep(&*self.vault, id, &account)?;
        self.change(
            id,
            |server| {
                server.account = McpAccount::Connected;
                server.enabled = server.variables.iter().all(|it| it.has_value);
            },
            Some(seen),
        )
    }

    pub(super) fn give_up(&self, id: &str) {
        if let Some(waiting) = lock(&self.accounts.signing).remove(id) {
            waiting.given_up.notify_one();
        }
    }

    /// The service is told as well, and the token is gone from here either way.
    pub(super) async fn disconnect(&self, id: &str) -> Result<(), Fault> {
        self.find(id)?;
        let account = kept(&*self.vault, id);
        forget(&*self.vault, id);
        self.change(
            id,
            |server| {
                server.account = McpAccount::None;
                server.enabled = false;
            },
            None,
        )?;
        if let Some(account) = account {
            account.give_back().await;
        }
        Ok(())
    }

    /// Sends one message of an agent's to the server, and gives back what it
    /// has to say. `None`: the session was given no such server.
    pub async fn relay(&self, session_id: &str, name: &str, message: Value) -> Option<Vec<Value>> {
        let server = self.given_server(session_id, name)?;
        let McpEndpoint::Address { url } = &server.endpoint else {
            return None;
        };
        if server.account == McpAccount::None {
            return None;
        }
        let answer = self.sent(session_id, &server, url, &message).await;
        Some(match answer {
            Ok(messages) => messages,
            Err(why) => failed(&message, why).into_iter().collect(),
        })
    }

    async fn sent(
        &self,
        session_id: &str,
        server: &McpServer,
        url: &str,
        message: &Value,
    ) -> Result<Vec<Value>, &'static str> {
        const AGAIN: &str = "The user has to connect this account again, in Phoenix's settings \
                             under MCP servers. Tell them so.";
        let mut headers = Vec::new();
        for name in &server.variables {
            let value = self.vault.load(&super::value_name(&server.id, &name.name));
            let value = value.ok().flatten().ok_or("a header has no value.")?;
            headers.push((name.name.clone(), value));
        }
        self.recorder
            .hide(session_id, headers.iter().map(|(_, value)| value));
        let mut old = None;
        // A token can end sooner than its service said it would.
        for _ in 0..2 {
            let token = self.token(&server.id, old.as_deref()).await;
            let token = token.map_err(|why| match why {
                NotRenewed::Ended => AGAIN,
                NotRenewed::Unreachable => "the service did not answer. Try again later.",
            })?;
            let secret = SecretText(token.clone());
            self.recorder.hide(session_id, [&secret]);
            let talk = self.talk(session_id, &server.name);
            let answer = post(url, &token, &headers, &talk, message)
                .await
                .ok_or("the server did not answer.")?;
            if answer.status == 401 {
                old = Some(token);
                continue;
            }
            return self.understood(session_id, &server.name, message, &answer);
        }
        self.mark_ended(&server.id);
        Err(AGAIN)
    }

    /// A token that is good now; `refused` was not.
    async fn token(&self, id: &str, refused: Option<&str>) -> Result<String, NotRenewed> {
        let _renewing = self.accounts.renewing.lock().await;
        let account = kept(&*self.vault, id).ok_or(NotRenewed::Ended)?;
        let is_good = !account.is_ending(now_ms()) && refused != Some(&account.access_token);
        if is_good {
            return Ok(account.access_token);
        }
        let renewed = account.renewed(now_ms()).await;
        if renewed == Err(NotRenewed::Ended) {
            self.mark_ended(id);
        }
        let account = renewed?;
        // Not kept, it is good at least for now.
        let _ = keep(&*self.vault, id, &account);
        Ok(account.access_token)
    }

    fn mark_ended(&self, id: &str) {
        let _ = self.change(id, |server| server.account = McpAccount::Ended, None);
    }

    fn talk(&self, session_id: &str, name: &str) -> Talk {
        lock(&self.given)
            .get(session_id)
            .and_then(|given| Some(given.get(name)?.talk.clone()))
            .unwrap_or_default()
    }

    /// What the answer says to the agent, and what is to be said again.
    fn understood(
        &self,
        session_id: &str,
        name: &str,
        message: &Value,
        answer: &Answer,
    ) -> Result<Vec<Value>, &'static str> {
        if !(200..300).contains(&answer.status) {
            return Err(match answer.status {
                403 => "this account may not do that.",
                404 => "the server has forgotten this chat. A new one may use it again.",
                429 => "the service wants fewer requests. Try again later.",
                _ => "the server refused the request.",
            });
        }
        let messages = if answer.is_stream() {
            events(&answer.body)
        } else {
            match serde_json::from_str(&answer.body) {
                Ok(Value::Array(messages)) => messages,
                Ok(message) => vec![message],
                Err(_) => Vec::new(),
            }
        };
        if message["method"] == "initialize"
            && let Some(given) = lock(&self.given)
                .get_mut(session_id)
                .and_then(|given| given.get_mut(name))
        {
            let version = messages
                .iter()
                .find_map(|it| it["result"]["protocolVersion"].as_str());
            given.talk = Talk {
                session: answer.header(SESSION_HEADER).map(str::to_owned),
                version: version.filter(|it| is_word(it)).map(str::to_owned),
            };
        }
        if is_asked(message) && !messages.iter().any(|it| is_answer_to(it, message)) {
            return Err("the server's answer was not whole.");
        }
        Ok(messages)
    }
}

async fn post(
    url: &str,
    token: &str,
    given: &[(String, SecretText)],
    talk: &Talk,
    message: &Value,
) -> Option<Answer> {
    let mut headers = vec![
        ("Accept", "application/json, text/event-stream".to_owned()),
        ("Authorization", format!("Bearer {token}")),
    ];
    headers.extend(talk.session.clone().map(|it| ("Mcp-Session-Id", it)));
    headers.extend(talk.version.clone().map(|it| ("MCP-Protocol-Version", it)));
    let given = given
        .iter()
        .map(|(name, value)| (name.as_str(), value.0.clone()));
    headers.extend(given.filter(|(name, _)| !name.eq_ignore_ascii_case("authorization")));
    let is_asked = is_asked(message);
    ask(
        Ask {
            url,
            headers,
            body: Some(Body::Json(message.to_string())),
            seconds: if is_asked {
                SECONDS_TO_WORK
            } else {
                SECONDS_TO_TAKE_NOTE
            },
        },
        // A server may leave the stream open after that.
        |line| {
            let data = line.strip_prefix("data:").map(serde_json::from_str);
            matches!(data, Some(Ok(told)) if is_answer_to(&told, message))
        },
    )
    .await
}

/// Whether somebody waits for an answer to it.
fn is_asked(message: &Value) -> bool {
    message.get("id").is_some_and(|id| !id.is_null()) && message.get("method").is_some()
}

fn is_answer_to(told: &Value, message: &Value) -> bool {
    told.get("method").is_none() && told.get("id").is_some_and(|id| *id == message["id"])
}

/// The messages in a stream of events.
fn events(stream: &str) -> Vec<Value> {
    let mut messages = Vec::new();
    let mut data = String::new();
    for line in stream.lines().chain([""]) {
        if line.is_empty() {
            messages.extend(serde_json::from_str::<Value>(&data));
            data.clear();
        } else if let Some(more) = line.strip_prefix("data:") {
            data.push_str(more.strip_prefix(' ').unwrap_or(more));
            data.push('\n');
        }
    }
    messages
}

/// Nobody hears of what is only told.
fn failed(message: &Value, why: &str) -> Option<Value> {
    is_asked(message).then(|| {
        let text = format!("Phoenix: {why}");
        json!({
            "jsonrpc": "2.0",
            "id": message["id"],
            "error": { "code": NOT_REACHED, "message": text },
        })
    })
}

/// It goes into a header as it stands.
fn is_word(text: &str) -> bool {
    !text.is_empty() && text.bytes().all(|byte| byte.is_ascii_graphic())
}
