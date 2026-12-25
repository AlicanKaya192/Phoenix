//! Signing in to a server with the user's own account, the way the protocol
//! of these servers has it (OAuth 2.1 with PKCE): the user signs in on the
//! service's own page in their browser, and what comes back is a token.
//! Phoenix never sees the password.
//!
//! What a server says about itself is data: every address in it is checked
//! before it is used, and none of its words reach the user or an agent.

use super::check::is_allowed_address;
use super::net::{Answer, Ask, Body, ask, fields, form};
use crate::computer::base64;
use phoenix_protocol::McpRefusal;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use std::net::Ipv4Addr;
use std::time::Duration;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::time::timeout;

/// Under this name the service lists it for the user.
const CALLED: &str = "Phoenix";
const SECONDS_TO_ANSWER: u32 = 20;
/// How long the user may take on the service's page.
const PATIENCE: Duration = Duration::from_secs(10 * 60);
const SECONDS_TO_CALL: Duration = Duration::from_secs(5);
const LONGEST_CALL: usize = 16 * 1024;
const COMES_BACK_TO: &str = "/callback";
/// The first message to a server; without a token it is turned away, and
/// told where to sign in.
const HELLO: &str = r#"{"jsonrpc":"2.0","id":1,"method":"ping"}"#;
/// Renewed so long before it ends.
const BEFORE_END_MS: u64 = 60_000;

/// What the vault keeps of an account.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub(super) struct Account {
    client: Client,
    token_endpoint: String,
    revocation_endpoint: Option<String>,
    resource: String,
    pub access_token: String,
    refresh_token: Option<String>,
    ends_at_ms: Option<u64>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
struct Client {
    id: String,
    secret: Option<String>,
    /// The secret goes in the body instead of the head.
    in_body: bool,
}

/// Why a token was not renewed.
#[derive(Debug, PartialEq, Eq)]
pub(super) enum NotRenewed {
    /// The service wants the user to sign in again.
    Ended,
    /// It did not answer; it may the next time.
    Unreachable,
}

/// Someone who is on the service's page now.
pub(super) struct SigningIn {
    /// What the user's browser is to open.
    pub url: String,
    listener: TcpListener,
    state: String,
    verifier: String,
    comes_back_to: String,
    client: Client,
    service: Service,
    resource: String,
}

/// Where a service has its users sign in.
#[derive(Debug, Clone, PartialEq, Eq)]
struct Service {
    issuer: String,
    authorization_endpoint: String,
    token_endpoint: String,
    registration_endpoint: Option<String>,
    revocation_endpoint: Option<String>,
    knows_offline: bool,
}

/// Asks the server where to sign in, makes Phoenix known there and begins.
pub(super) async fn begin(server: &str) -> Result<SigningIn, McpRefusal> {
    let first = send(server, Body::Json(HELLO.to_owned())).await?;
    if first.status != 401 {
        return Err(McpRefusal::SignInNotOffered);
    }
    let challenge = first.header("www-authenticate").unwrap_or_default();
    let about = about_server(server, parameter(challenge, "resource_metadata")).await?;
    let service = about_service(server, &about.issuer).await?;
    let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0))
        .await
        .map_err(|_| McpRefusal::SignInUnreachable)?;
    let port = listener
        .local_addr()
        .map_err(|_| McpRefusal::SignInUnreachable)?
        .port();
    let comes_back_to = format!("http://127.0.0.1:{port}{COMES_BACK_TO}");
    let client = make_known(server, &service, &comes_back_to).await?;
    let (state, verifier) = (random(), random());
    let mut asked = vec![
        ("response_type", "code".to_owned()),
        ("client_id", client.id.clone()),
        ("redirect_uri", comes_back_to.clone()),
        ("code_challenge", url_safe(&Sha256::digest(&verifier))),
        ("code_challenge_method", "S256".to_owned()),
        ("state", state.clone()),
        ("resource", about.resource.clone()),
    ];
    let scope = parameter(challenge, "scope").map(str::to_owned);
    if let Some(mut scope) = scope.or(about.scopes) {
        // Without that some give a token that nobody can renew.
        if service.knows_offline && !scope.split(' ').any(|it| it == "offline_access") {
            scope.push_str(" offline_access");
        }
        asked.push(("scope", scope));
    }
    let page = &service.authorization_endpoint;
    let joined = if page.contains('?') { '&' } else { '?' };
    Ok(SigningIn {
        url: format!("{page}{joined}{}", form(&asked)),
        listener,
        state,
        verifier,
        comes_back_to,
        client,
        service,
        resource: about.resource,
    })
}

impl SigningIn {
    /// Waits for the user to come back and takes the token. `said` stands on
    /// the page the browser then shows.
    pub async fn finish(self, said: &str, now_ms: impl Fn() -> u64) -> Result<Account, McpRefusal> {
        let code = timeout(PATIENCE, self.code(said))
            .await
            .map_err(|_| McpRefusal::SignInTimedOut)??;
        let asked = vec![
            ("grant_type", "authorization_code".to_owned()),
            ("code", code),
            ("redirect_uri", self.comes_back_to),
            ("code_verifier", self.verifier),
            ("resource", self.resource.clone()),
        ];
        let answer = as_client(&self.client, &self.service.token_endpoint, asked)
            .await
            .ok_or(McpRefusal::SignInUnreachable)?;
        let mut account = Account {
            client: self.client,
            token_endpoint: self.service.token_endpoint,
            revocation_endpoint: self.service.revocation_endpoint,
            resource: self.resource,
            access_token: String::new(),
            refresh_token: None,
            ends_at_ms: None,
        };
        account
            .take(&answer, now_ms())
            .then_some(account)
            .ok_or(McpRefusal::SignInRefused)
    }

    /// Any page and any program here can call that port: only who knows the
    /// state comes from the page the user signed in on.
    async fn code(&self, said: &str) -> Result<String, McpRefusal> {
        loop {
            let Ok((stream, _)) = self.listener.accept().await else {
                return Err(McpRefusal::SignInUnreachable);
            };
            let come = timeout(SECONDS_TO_CALL, hear(stream, &self.state, said)).await;
            let Ok(Some(fields)) = come else {
                continue;
            };
            let field = |name: &str| {
                let mut named = fields.iter().filter(|(field, _)| field == name);
                named.next().map(|(_, value)| value.clone())
            };
            let is_from_there = field("iss").is_none_or(|issuer| issuer == self.service.issuer);
            return match field("code") {
                Some(code) if is_from_there => Ok(code),
                _ => Err(McpRefusal::SignInRefused),
            };
        }
    }
}

/// Answers one call; its fields if it is the one that is waited for.
async fn hear(mut stream: TcpStream, state: &str, said: &str) -> Option<Vec<(String, String)>> {
    let mut heard = Vec::new();
    let mut piece = [0; 2048];
    while !heard.windows(4).any(|end| end == b"\r\n\r\n") {
        let read = stream.read(&mut piece).await.ok()?;
        heard.extend_from_slice(&piece[..read]);
        if read == 0 || heard.len() > LONGEST_CALL {
            return None;
        }
    }
    let heard = String::from_utf8_lossy(&heard);
    let query = heard
        .strip_prefix("GET ")
        .and_then(|rest| rest.split(' ').next())
        .and_then(|path| path.strip_prefix(COMES_BACK_TO)?.strip_prefix('?'));
    let fields = query.map(fields).filter(|fields| {
        fields
            .iter()
            .any(|(name, value)| name == "state" && value == state)
    });
    let (status, page) = if fields.is_some() {
        ("200 OK", page(said))
    } else {
        ("404 Not Found", String::new())
    };
    let answer = format!(
        "HTTP/1.1 {status}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\n\
         Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'\r\n\
         Referrer-Policy: no-referrer\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n{page}",
        page.len()
    );
    // Whether or not the browser still wants to know.
    let _ = stream.write_all(answer.as_bytes()).await;
    let _ = stream.shutdown().await;
    fields
}

fn page(said: &str) -> String {
    let said = said.replace('&', "&amp;").replace('<', "&lt;");
    format!(
        "<!doctype html><meta charset=\"utf-8\"><title>{CALLED}</title><body style=\"margin:0;\
         min-height:100vh;display:grid;place-items:center;background:#111113;color:#ececee;\
         font:16px/1.5 system-ui\"><p>{said}</p>"
    )
}

impl Account {
    /// Takes the token in the answer; `false` if there is none.
    fn take(&mut self, answer: &Answer, now_ms: u64) -> bool {
        #[derive(Deserialize)]
        struct Token {
            access_token: String,
            token_type: String,
            refresh_token: Option<String>,
            expires_in: Option<u64>,
        }
        let token = serde_json::from_str::<Token>(&answer.body)
            .ok()
            .filter(|token| answer.status == 200 && is_plain(&token.access_token))
            .filter(|token| token.token_type.eq_ignore_ascii_case("bearer"));
        let Some(token) = token else {
            return false;
        };
        self.access_token = token.access_token;
        // Who names no new one leaves the old one good.
        self.refresh_token = token.refresh_token.or(self.refresh_token.take());
        self.ends_at_ms = token
            .expires_in
            .map(|seconds| now_ms.saturating_add(seconds.saturating_mul(1000)));
        true
    }

    pub fn is_ending(&self, now_ms: u64) -> bool {
        self.ends_at_ms
            .is_some_and(|end| end <= now_ms.saturating_add(BEFORE_END_MS))
    }

    /// The same account with a token that is good for longer.
    pub async fn renewed(&self, now_ms: u64) -> Result<Self, NotRenewed> {
        let refresh = self.refresh_token.clone().ok_or(NotRenewed::Ended)?;
        let asked = vec![
            ("grant_type", "refresh_token".to_owned()),
            ("refresh_token", refresh),
            ("resource", self.resource.clone()),
        ];
        let answer = as_client(&self.client, &self.token_endpoint, asked)
            .await
            .filter(|answer| answer.status < 500 && answer.status != 429)
            .ok_or(NotRenewed::Unreachable)?;
        let mut account = self.clone();
        if account.take(&answer, now_ms) {
            Ok(account)
        } else {
            Err(NotRenewed::Ended)
        }
    }

    /// Tells the service that nobody uses it any more, if it wants to know.
    pub async fn give_back(self) {
        if let Some(endpoint) = &self.revocation_endpoint {
            let token = self.refresh_token.unwrap_or(self.access_token);
            as_client(&self.client, endpoint, vec![("token", token)]).await;
        }
    }
}

/// What the server says of who lets people in.
struct AboutServer {
    resource: String,
    issuer: String,
    scopes: Option<String>,
}

async fn about_server(server: &str, told: Option<&str>) -> Result<AboutServer, McpRefusal> {
    let (origin, path) = parted(server);
    let path = path.trim_end_matches('/');
    let well_known = format!("{origin}/.well-known/oauth-protected-resource");
    let mut places = vec![format!("{well_known}{path}"), well_known];
    if let Some(told) = told {
        places = vec![told.to_owned()];
    }
    let Some(about) = first_of(server, &places).await? else {
        // Servers of the time before that are their own service.
        return Ok(AboutServer {
            resource: server.to_owned(),
            issuer: origin.to_owned(),
            scopes: None,
        });
    };
    // Else one server could have a token made for another.
    let resource = text(&about, "resource").filter(|resource| covers(resource, server));
    let issuer = about["authorization_servers"][0].as_str();
    let (Some(resource), Some(issuer)) = (resource, issuer) else {
        return Err(McpRefusal::SignInNotSafe);
    };
    let scopes: Vec<&str> = about["scopes_supported"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(Value::as_str)
        .collect();
    Ok(AboutServer {
        resource,
        issuer: issuer.to_owned(),
        scopes: (!scopes.is_empty()).then(|| scopes.join(" ")),
    })
}

async fn about_service(server: &str, issuer: &str) -> Result<Service, McpRefusal> {
    let (origin, path) = parted(issuer);
    let path = path.trim_end_matches('/');
    let mut places = vec![
        format!("{origin}/.well-known/oauth-authorization-server{path}"),
        format!("{origin}/.well-known/openid-configuration{path}"),
    ];
    if !path.is_empty() {
        places.push(format!("{origin}{path}/.well-known/openid-configuration"));
    }
    let about = first_of(server, &places)
        .await?
        .ok_or(McpRefusal::SignInNotOffered)?;
    let has = |field: &str, wanted: &str| {
        let known = about[field].as_array().into_iter().flatten();
        known.filter_map(Value::as_str).any(|it| it == wanted)
    };
    let same = |known: &str| known.trim_end_matches('/') == issuer.trim_end_matches('/');
    let stated = text(&about, "issuer").filter(|known| same(known));
    let (Some(stated), Some(authorization_endpoint), Some(token_endpoint)) = (
        stated,
        text(&about, "authorization_endpoint"),
        text(&about, "token_endpoint"),
    ) else {
        return Err(McpRefusal::SignInNotSafe);
    };
    let service = Service {
        issuer: stated,
        authorization_endpoint,
        token_endpoint,
        registration_endpoint: text(&about, "registration_endpoint"),
        revocation_endpoint: text(&about, "revocation_endpoint"),
        knows_offline: has("scopes_supported", "offline_access"),
    };
    let endpoints = [
        Some(&service.authorization_endpoint),
        Some(&service.token_endpoint),
        service.registration_endpoint.as_ref(),
        service.revocation_endpoint.as_ref(),
    ];
    let are_safe = endpoints
        .into_iter()
        .flatten()
        .all(|endpoint| may_be_asked(server, endpoint));
    // Without it whoever sees the code could use it.
    if are_safe && has("code_challenge_methods_supported", "S256") {
        Ok(service)
    } else {
        Err(McpRefusal::SignInNotSafe)
    }
}

async fn make_known(
    server: &str,
    service: &Service,
    comes_back_to: &str,
) -> Result<Client, McpRefusal> {
    let Some(endpoint) = &service.registration_endpoint else {
        return Err(McpRefusal::SignInNeedsRegistration);
    };
    debug_assert!(may_be_asked(server, endpoint));
    let about = json!({
        "client_name": CALLED,
        "redirect_uris": [comes_back_to],
        "grant_types": ["authorization_code", "refresh_token"],
        "response_types": ["code"],
        "token_endpoint_auth_method": "none",
    });
    let answer = send(endpoint, Body::Json(about.to_string())).await?;
    let known: Value = serde_json::from_str(&answer.body).unwrap_or_default();
    match text(&known, "client_id") {
        Some(id) if matches!(answer.status, 200 | 201) => Ok(Client {
            id,
            secret: text(&known, "client_secret"),
            in_body: known["token_endpoint_auth_method"] == "client_secret_post",
        }),
        _ => Err(McpRefusal::SignInNeedsRegistration),
    }
}

/// The first of the places that has something to say; no answer at all from
/// any is an error.
async fn first_of(server: &str, places: &[String]) -> Result<Option<Value>, McpRefusal> {
    for place in places {
        if !may_be_asked(server, place) {
            return Err(McpRefusal::SignInNotSafe);
        }
        let answer = ask(
            Ask {
                url: place,
                headers: vec![("Accept", "application/json".to_owned())],
                body: None,
                seconds: SECONDS_TO_ANSWER,
            },
            |_| false,
        )
        .await
        .ok_or(McpRefusal::SignInUnreachable)?;
        let about = serde_json::from_str(&answer.body).ok();
        if let Some(about @ Value::Object(_)) = about.filter(|_| answer.status == 200) {
            return Ok(Some(about));
        }
    }
    Ok(None)
}

async fn send(url: &str, body: Body) -> Result<Answer, McpRefusal> {
    let accepted = "application/json, text/event-stream".to_owned();
    ask(
        Ask {
            url,
            headers: vec![("Accept", accepted)],
            body: Some(body),
            seconds: SECONDS_TO_ANSWER,
        },
        |_| true,
    )
    .await
    .ok_or(McpRefusal::SignInUnreachable)
}

/// Sends the fields as the program the service knows.
async fn as_client(
    client: &Client,
    endpoint: &str,
    mut fields: Vec<(&'static str, String)>,
) -> Option<Answer> {
    let mut headers = vec![("Accept", "application/json".to_owned())];
    match &client.secret {
        Some(secret) if !client.in_body => {
            let pair = [("", client.id.clone()), ("", secret.clone())];
            let [id, secret] = pair.map(|field| form(&[field])[1..].to_owned());
            let pair = base64(format!("{id}:{secret}").as_bytes());
            headers.push(("Authorization", format!("Basic {pair}")));
        }
        secret => {
            fields.push(("client_id", client.id.clone()));
            fields.extend(secret.clone().map(|secret| ("client_secret", secret)));
        }
    }
    ask(
        Ask {
            url: endpoint,
            headers,
            body: Some(Body::Form(fields)),
            seconds: SECONDS_TO_ANSWER,
        },
        |_| false,
    )
    .await
}

/// A server elsewhere sends nobody to a program of this computer.
fn may_be_asked(server: &str, url: &str) -> bool {
    is_allowed_address(url) && (url.starts_with("https://") || server.starts_with("http://"))
}

/// Whether a token for `resource` is one for the server: it is the same place,
/// or one the server lies below.
fn covers(resource: &str, server: &str) -> bool {
    let (origin, path) = parted(resource);
    let (server_origin, server_path) = parted(server);
    let path = path.trim_end_matches('/');
    origin.eq_ignore_ascii_case(server_origin)
        && server_path
            .strip_prefix(path)
            .is_some_and(|rest| rest.is_empty() || rest.starts_with(['/', '?']))
}

/// `https://host` and the path after it.
fn parted(url: &str) -> (&str, &str) {
    let host = url.find("://").map_or(0, |at| at + 3);
    let path = url[host..]
        .find(['/', '?', '#'])
        .map_or(url.len(), |at| host + at);
    url.split_at(path)
}

/// `name="value"` or `name=value` of a challenge.
fn parameter<'a>(challenge: &'a str, name: &str) -> Option<&'a str> {
    let mut rest = challenge;
    loop {
        let at = rest.find(name)?;
        let begins = rest[..at].ends_with([' ', ',']);
        rest = &rest[at + name.len()..];
        if let Some(value) = rest.strip_prefix('=').filter(|_| begins) {
            return match value.strip_prefix('"') {
                Some(quoted) => quoted.split('"').next(),
                None => value.split([',', ' ']).next(),
            };
        }
    }
}

fn text(about: &Value, field: &str) -> Option<String> {
    about[field]
        .as_str()
        .filter(|text| !text.is_empty())
        .map(str::to_owned)
}

/// It goes into a header as it stands.
fn is_plain(token: &str) -> bool {
    !token.is_empty() && token.bytes().all(|byte| byte.is_ascii_graphic())
}

fn random() -> String {
    let mut bytes = [0; 32];
    getrandom::fill(&mut bytes).expect("the system gives random numbers");
    url_safe(&bytes)
}

fn url_safe(bytes: &[u8]) -> String {
    base64(bytes)
        .trim_end_matches('=')
        .replace('+', "-")
        .replace('/', "_")
}
