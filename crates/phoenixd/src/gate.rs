//! Who may open a connection to the core.
//!
//! The server listens on the loopback interface only, but any local program
//! and any web page in a browser can reach a loopback port. Each connection
//! therefore has to name the exact host, carry one of two tokens, and — if
//! it comes from a page — come from Phoenix's own page.

use phoenix_protocol::SUB_PROTOCOL;
use std::io;
use subtle::ConstantTimeEq;

const TOKEN_BYTES: usize = 32;

/// What a connection is allowed to do.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Role {
    /// The desktop window: full access.
    Client,
    /// The helper the agent CLI starts. It may ask for a permission decision,
    /// for a secret and for what its session was given, and nothing else:
    /// the agent's own tools can read its token.
    Broker,
    /// A tab of the user's browser: it reads chats and writes in them, and
    /// does more only where the user says so. It comes by a door of its own.
    Tab,
}

#[derive(Debug, PartialEq, Eq)]
pub enum Rejection {
    WrongHost,
    BadToken,
    WrongOrigin,
}

/// The handshake headers the gate looks at.
#[derive(Debug, Default, Clone, Copy)]
pub struct Handshake<'a> {
    pub host: Option<&'a str>,
    pub origin: Option<&'a str>,
    pub protocols: Option<&'a str>,
}

pub struct Gate {
    /// Exactly `127.0.0.1:<port>`. Any other name is refused, so a page that
    /// rebinds its own host name to the loopback address gets nowhere.
    host: String,
    client_token: String,
    broker_token: String,
    /// Origins of Phoenix's own window.
    client_origins: Vec<String>,
}

impl Gate {
    pub fn new(port: u16, client_origins: Vec<String>) -> io::Result<Self> {
        Ok(Self {
            host: format!("127.0.0.1:{port}"),
            client_token: new_token()?,
            broker_token: new_token()?,
            client_origins,
        })
    }

    pub fn client_token(&self) -> &str {
        &self.client_token
    }

    pub fn broker_token(&self) -> &str {
        &self.broker_token
    }

    /// Host first, then token, then origin. The window must come from one of
    /// its own origins; the helper is not a page and must send no origin at
    /// all, so a page that learned the helper's token still cannot use it.
    pub fn admit(&self, handshake: &Handshake) -> Result<Role, Rejection> {
        if handshake.host != Some(self.host.as_str()) {
            return Err(Rejection::WrongHost);
        }
        let role = self.role_of(handshake.protocols.unwrap_or_default())?;
        let origin_fits = match (role, handshake.origin) {
            (Role::Client, Some(origin)) => self.client_origins.iter().any(|own| own == origin),
            (Role::Broker, None) => true,
            (Role::Client, None) | (Role::Broker, Some(_)) | (Role::Tab, _) => false,
        };
        if origin_fits {
            Ok(role)
        } else {
            Err(Rejection::WrongOrigin)
        }
    }

    fn role_of(&self, offered_protocols: &str) -> Result<Role, Rejection> {
        let offered: Vec<&str> = offered_protocols.split(',').map(str::trim).collect();
        let [SUB_PROTOCOL, token] = offered.as_slice() else {
            return Err(Rejection::BadToken);
        };
        // Both comparisons always run, so timing does not tell the roles apart.
        let is_client = tokens_match(token, &self.client_token);
        let is_broker = tokens_match(token, &self.broker_token);
        match (is_client, is_broker) {
            (true, _) => Ok(Role::Client),
            (false, true) => Ok(Role::Broker),
            (false, false) => Err(Rejection::BadToken),
        }
    }
}

/// Constant-time, so response timing does not reveal how much of a guess matched.
pub(crate) fn tokens_match(offered: &str, expected: &str) -> bool {
    offered.as_bytes().ct_eq(expected.as_bytes()).into()
}

pub(crate) fn new_token() -> io::Result<String> {
    let mut bytes = [0u8; TOKEN_BYTES];
    getrandom::fill(&mut bytes).map_err(io::Error::other)?;
    Ok(bytes.iter().map(|byte| format!("{byte:02x}")).collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    const WINDOW_ORIGIN: &str = "http://tauri.localhost";

    fn gate() -> Gate {
        Gate::new(4000, vec![WINDOW_ORIGIN.to_owned()]).expect("tokens are generated")
    }

    fn offer(token: &str) -> String {
        format!("{SUB_PROTOCOL}, {token}")
    }

    #[test]
    fn window_with_its_token_and_origin_is_admitted_as_client() {
        let gate = gate();
        let protocols = offer(gate.client_token());
        let handshake = Handshake {
            host: Some("127.0.0.1:4000"),
            origin: Some(WINDOW_ORIGIN),
            protocols: Some(&protocols),
        };
        assert_eq!(gate.admit(&handshake), Ok(Role::Client));
    }

    #[test]
    fn helper_with_its_token_and_no_origin_is_admitted_as_broker() {
        let gate = gate();
        let protocols = offer(gate.broker_token());
        let handshake = Handshake {
            host: Some("127.0.0.1:4000"),
            origin: None,
            protocols: Some(&protocols),
        };
        assert_eq!(gate.admit(&handshake), Ok(Role::Broker));
    }

    #[test]
    fn other_host_names_and_ports_are_refused_even_with_a_valid_token() {
        let gate = gate();
        let protocols = offer(gate.client_token());
        for host in [
            Some("localhost:4000"),
            Some("evil.example:4000"),
            Some("127.0.0.1:4001"),
            None,
        ] {
            let handshake = Handshake {
                host,
                origin: Some(WINDOW_ORIGIN),
                protocols: Some(&protocols),
            };
            assert_eq!(
                gate.admit(&handshake),
                Err(Rejection::WrongHost),
                "{host:?}"
            );
        }
    }

    #[test]
    fn missing_wrong_or_misplaced_token_is_refused() {
        let gate = gate();
        let token = gate.client_token();
        let cases = [
            None,
            Some(SUB_PROTOCOL.to_owned()),
            Some(offer(&token.replace(|c: char| c.is_ascii_hexdigit(), "0"))),
            Some(token.to_owned()),
            Some(format!("{}, extra", offer(token))),
            Some(offer("")),
        ];
        for protocols in cases {
            let handshake = Handshake {
                host: Some("127.0.0.1:4000"),
                origin: Some(WINDOW_ORIGIN),
                protocols: protocols.as_deref(),
            };
            assert_eq!(
                gate.admit(&handshake),
                Err(Rejection::BadToken),
                "{protocols:?}"
            );
        }
    }

    #[test]
    fn client_token_from_a_foreign_or_missing_origin_is_refused() {
        let gate = gate();
        let protocols = offer(gate.client_token());
        for origin in [
            Some("https://evil.example"),
            Some("http://tauri.localhost.evil.example"),
            None,
        ] {
            let handshake = Handshake {
                host: Some("127.0.0.1:4000"),
                origin,
                protocols: Some(&protocols),
            };
            assert_eq!(
                gate.admit(&handshake),
                Err(Rejection::WrongOrigin),
                "{origin:?}"
            );
        }
    }

    #[test]
    fn broker_token_presented_by_a_page_is_refused() {
        let gate = gate();
        let protocols = offer(gate.broker_token());
        for origin in [WINDOW_ORIGIN, "https://evil.example"] {
            let handshake = Handshake {
                host: Some("127.0.0.1:4000"),
                origin: Some(origin),
                protocols: Some(&protocols),
            };
            assert_eq!(
                gate.admit(&handshake),
                Err(Rejection::WrongOrigin),
                "{origin}"
            );
        }
    }

    #[test]
    fn tokens_are_distinct_random_hex() {
        let gate = gate();
        assert_eq!(gate.client_token().len(), TOKEN_BYTES * 2);
        assert!(gate.client_token().chars().all(|c| c.is_ascii_hexdigit()));
        assert_ne!(gate.client_token(), gate.broker_token());
    }
}
