//! One end of the line: a computer that listens, or a phone that calls.

use crate::{DeviceId, DeviceKey};
use iroh::endpoint::{Connection, ConnectionError, presets};
use iroh::{Endpoint, EndpointAddr, RelayMode, TransportAddr};
use std::collections::BTreeSet;
use std::net::{Ipv4Addr, SocketAddr, SocketAddrV4};
use std::time::Duration;
use thiserror::Error;
use tokio::task::JoinSet;
use tokio::time::{Instant, sleep, timeout};

/// Spoken by a phone that has read an invitation.
pub const PAIR: &[u8] = b"phoenix/pair/1";
/// Spoken by a phone that is paired.
pub const TALK: &[u8] = b"phoenix/talk/1";

/// How a line is closed to a phone that is not paired, or not any more.
const UNKNOWN: u32 = 1;
/// The networks of a computer are known this soon after it listens.
const NETWORKS_KNOWN_WITHIN: Duration = Duration::from_secs(3);

/// So few that those without anybody do not hold up the others.
const PLACES_OF_A_LINE: usize = 64;
/// A phone is in one, or in two while it changes.
const MOST_NETWORKS_SEARCHED: usize = 2;

/// A computer in the same network answers well within it.
const ANSWERS_WITHIN: Duration = Duration::from_secs(8);
/// A handshake that takes longer is not a phone's.
const SHAKES_HANDS_WITHIN: Duration = Duration::from_secs(10);

#[derive(Debug, Error)]
pub enum LineError {
    #[error("the line cannot be opened: {0}")]
    NotOpened(String),
    #[error("the computer does not answer: {0}")]
    NoAnswer(String),
}

#[derive(Debug, Clone)]
pub struct Line {
    endpoint: Endpoint,
}

impl Line {
    /// For a computer: listens at `at` and nowhere else.
    pub async fn listen(key: DeviceKey, at: SocketAddrV4) -> Result<Self, LineError> {
        Self::open(key, at, vec![PAIR.to_vec(), TALK.to_vec()]).await
    }

    /// For a phone: takes no calls.
    pub async fn for_calls(key: DeviceKey) -> Result<Self, LineError> {
        let anywhere = SocketAddrV4::new(Ipv4Addr::UNSPECIFIED, 0);
        Self::open(key, anywhere, Vec::new()).await
    }

    async fn open(
        key: DeviceKey,
        at: SocketAddrV4,
        spoken: Vec<Vec<u8>>,
    ) -> Result<Self, LineError> {
        let not_opened = |why: String| LineError::NotOpened(why);
        // `Minimal` asks no server where anybody is.
        let endpoint = Endpoint::builder(presets::Minimal)
            .relay_mode(RelayMode::Disabled)
            .secret_key(key)
            .alpns(spoken)
            .clear_ip_transports()
            .bind_addr(at)
            .map_err(|why| not_opened(why.to_string()))?
            .bind()
            .await
            .map_err(|why| not_opened(why.to_string()))?;
        Ok(Self { endpoint })
    }

    pub fn id(&self) -> DeviceId {
        self.endpoint.id()
    }

    /// Where it listens.
    pub fn bound(&self) -> Option<SocketAddrV4> {
        self.endpoint
            .bound_sockets()
            .into_iter()
            .find_map(|address| match address {
                SocketAddr::V4(address) => Some(address),
                SocketAddr::V6(_) => None,
            })
    }

    /// Where a phone in the same network finds it, the likeliest place first.
    pub async fn places(&self) -> Vec<SocketAddrV4> {
        let since = Instant::now();
        loop {
            let places = self.places_now();
            if !places.is_empty() || since.elapsed() > NETWORKS_KNOWN_WITHIN {
                return places;
            }
            sleep(Duration::from_millis(100)).await;
        }
    }

    fn places_now(&self) -> Vec<SocketAddrV4> {
        let Some(bound) = self.bound() else {
            return Vec::new();
        };
        if !bound.ip().is_unspecified() {
            return vec![bound];
        }
        let told = self.endpoint.addr();
        let mut places: Vec<_> = told
            .ip_addrs()
            .filter_map(|address| match address {
                SocketAddr::V4(address) => Some(SocketAddrV4::new(*address.ip(), bound.port())),
                SocketAddr::V6(_) => None,
            })
            .filter(|place| is_near(*place.ip()))
            .collect();
        places.sort_by_key(|place| (likelihood(*place.ip()), *place));
        places.dedup();
        places
    }

    /// Every address beside this device's own ones, with `port`: where a
    /// computer may be that got another address in the same network.
    pub fn neighbours(&self, port: u16) -> Vec<SocketAddrV4> {
        let told = self.endpoint.addr();
        let own = told.ip_addrs().filter_map(|address| match address {
            SocketAddr::V4(address) if is_near(*address.ip()) => Some(*address.ip()),
            _ => None,
        });
        // Over Wi-Fi and by cable it may be in the same one twice.
        let places: BTreeSet<_> = own
            .take(MOST_NETWORKS_SEARCHED)
            .flat_map(|own| beside(own, port))
            .collect();
        places.into_iter().collect()
    }

    /// The next one who proved who they are; `None` once the line is closed.
    pub async fn next_call(&self) -> Option<impl Future<Output = Option<Connection>> + use<>> {
        let incoming = self.endpoint.accept().await?;
        // Shaken hands with beside the next call, not before it.
        Some(async move { timeout(SHAKES_HANDS_WITHIN, incoming).await.ok()?.ok() })
    }

    /// Calls `computer` where it was seen. Whoever else is there now cannot
    /// answer for it.
    pub async fn call(
        &self,
        computer: DeviceId,
        addresses: &[SocketAddrV4],
        about: &[u8],
    ) -> Result<Connection, LineError> {
        let places = addresses
            .iter()
            .map(|address| TransportAddr::Ip(SocketAddr::V4(*address)));
        let whom = EndpointAddr::from_parts(computer, places);
        timeout(ANSWERS_WITHIN, self.endpoint.connect(whom, about))
            .await
            .map_err(|_| LineError::NoAnswer("it took too long".to_owned()))?
            .map_err(|why| LineError::NoAnswer(why.to_string()))
    }

    /// Looks for `computer` at every address beside this device's own ones.
    /// The line it is found on is not this one: where nobody is, the system
    /// holds back for seconds what was sent there, and with it all else of the
    /// same line. So a few places at a time are called on lines of their own,
    /// and this one goes on calling where the computer was.
    pub async fn search(
        &self,
        computer: DeviceId,
        port: u16,
        about: &'static [u8],
    ) -> Option<(Self, Connection)> {
        let mut calling = JoinSet::new();
        for places in self.neighbours(port).chunks(PLACES_OF_A_LINE) {
            let (key, places) = (self.endpoint.secret_key().clone(), places.to_vec());
            calling.spawn(async move {
                let line = Self::for_calls(key).await.ok()?;
                let connection = line.call(computer, &places, about).await.ok()?;
                Some((line, connection))
            });
        }
        while let Some(called) = calling.join_next().await {
            if let Ok(Some(found)) = called {
                return Some(found);
            }
        }
        None
    }

    /// Tells it that the phone is in another network, or awake again.
    pub async fn network_changed(&self) {
        self.endpoint.network_change().await;
    }

    /// Says goodbye to everybody on the line.
    pub async fn close(&self) {
        self.endpoint.close().await;
    }
}

/// Closes the line to somebody who is not paired.
pub fn send_away(connection: &Connection) {
    connection.close(UNKNOWN.into(), b"not paired");
}

/// Whether the computer has closed the line because it does not know the
/// phone, or not any more.
pub fn was_sent_away(connection: &Connection) -> bool {
    matches!(
        connection.close_reason(),
        Some(ConnectionError::ApplicationClosed(closed)) if closed.error_code == UNKNOWN.into()
    )
}

/// The addresses a home's router hands out beside `own`.
fn beside(own: Ipv4Addr, port: u16) -> impl Iterator<Item = SocketAddrV4> {
    let [first, second, third, fourth] = own.octets();
    (1..=254)
        .filter(move |last| *last != fourth)
        .map(move |last| SocketAddrV4::new(Ipv4Addr::new(first, second, third, last), port))
}

/// An address of a home or an office, or of a private network over the
/// internet that hands out the shared range.
fn is_near(address: Ipv4Addr) -> bool {
    let [first, second, ..] = address.octets();
    address.is_private() || (first == 100 && (64..128).contains(&second))
}

/// Homes mostly use the first range; programs that run other systems inside
/// this one, the last.
fn likelihood(address: Ipv4Addr) -> u8 {
    match address.octets()[0] {
        192 => 0,
        10 => 1,
        100 => 2,
        _ => 3,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn neighbours_are_all_others_of_the_same_home() {
        let found: Vec<_> = beside(Ipv4Addr::new(192, 168, 1, 20), 5).collect();
        assert_eq!(found.len(), 253);
        assert!(found.contains(&"192.168.1.2:5".parse().unwrap()));
        assert!(!found.contains(&"192.168.1.20:5".parse().unwrap()));
    }

    #[test]
    fn only_addresses_of_private_networks_are_told_to_a_phone() {
        for (address, near) in [
            ("192.168.1.4", true),
            ("10.0.0.2", true),
            ("172.20.0.1", true),
            ("100.100.1.1", true),
            ("100.1.1.1", false),
            ("8.8.8.8", false),
            ("169.254.1.1", false),
            ("127.0.0.1", false),
        ] {
            assert_eq!(is_near(address.parse().unwrap()), near, "{address}");
        }
    }
}
