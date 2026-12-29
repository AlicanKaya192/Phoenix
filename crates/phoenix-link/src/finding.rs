//! How a phone that knows only the digits finds the computer that shows them:
//! it asks every address of its own network, and a computer that shows a code
//! right now says who it is. What it says is a hint and proves nothing.

use crate::DeviceId;
use crate::invitation::{read_addresses, write_addresses};
use std::io;
use std::net::{Ipv4Addr, SocketAddr, SocketAddrV4};
use std::time::Duration;
use tokio::net::UdpSocket;
use tokio::sync::mpsc;
use tokio::task::{JoinHandle, JoinSet};
use tokio::time::{Instant, timeout_at};

/// Where a computer listens for its phones, the first free one: a phone looks
/// for it where it was the last time. The others are for a second Phoenix, of
/// another user of the computer.
pub const LINE_PORTS: &[u16] = &[47805, 47815, 47825];

const QUESTION: &[u8] = b"PHOENIX1?";
const ANSWER: &[u8] = b"PHOENIX1!";
/// Longer than an answer, so nobody can use a computer to send more to
/// another than they send themselves.
const QUESTION_BYTES: usize = 96;
const ID_BYTES: usize = 32;
/// A computer answers this far above the port of its line.
const BESIDE_LINE: u16 = 1;
const ROUNDS: usize = 3;
/// A question may be lost on the way; it is asked again.
const ROUND: Duration = Duration::from_millis(700);
/// While a phone looks for the device at an address, the system holds what was
/// sent there against the socket; one alone would soon have to wait.
const DOORS_OF_A_SOCKET: usize = 64;
/// More than one computer may show a code; the others answer as fast.
const OTHERS_WITHIN: Duration = Duration::from_millis(300);
const MOST_FOUND: usize = 4;

/// Who answered, and where it says its line is: one that is in the network by
/// cable and over Wi-Fi may be reached at only one of the two.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Found {
    pub computer: DeviceId,
    pub addresses: Vec<SocketAddrV4>,
}

/// Answers phones that look for this computer, until it is dropped.
pub struct Doorplate {
    bound: SocketAddr,
    answering: JoinHandle<()>,
}

impl Doorplate {
    /// Answers at `door` for the line of `computer`. `shown_at` gives where
    /// that is, while a code is to be seen.
    pub async fn hang(
        door: SocketAddrV4,
        computer: DeviceId,
        shown_at: impl Fn() -> Option<Vec<SocketAddrV4>> + Send + 'static,
    ) -> io::Result<Self> {
        let socket = UdpSocket::bind(door).await?;
        let bound = socket.local_addr()?;
        let answering = tokio::spawn(async move {
            let mut heard = [0; QUESTION_BYTES];
            loop {
                // Windows reports here that somebody it has answered is gone.
                let Ok((length, from)) = socket.recv_from(&mut heard).await else {
                    continue;
                };
                if length != QUESTION_BYTES || !heard.starts_with(QUESTION) {
                    continue;
                }
                if let Some(addresses) = shown_at() {
                    let mut answer = ANSWER.to_vec();
                    answer.extend(computer.as_bytes());
                    answer.extend(write_addresses(&addresses));
                    let _ = socket.send_to(&answer, from).await;
                }
            }
        });
        Ok(Self { bound, answering })
    }

    /// Where it answers.
    pub fn bound(&self) -> SocketAddr {
        self.bound
    }
}

impl Drop for Doorplate {
    fn drop(&mut self) {
        self.answering.abort();
    }
}

/// Asks at each of `doors` and gives who shows a code there. Ends early once
/// somebody has answered.
pub async fn look_for_computers(doors: &[SocketAddrV4]) -> io::Result<Vec<Found>> {
    let (answers, mut heard) = mpsc::channel(MOST_FOUND);
    let mut asking = JoinSet::new();
    for doors in doors.chunks(DOORS_OF_A_SOCKET) {
        let socket = UdpSocket::bind((Ipv4Addr::UNSPECIFIED, 0)).await?;
        asking.spawn(ask(socket, doors.to_vec(), answers.clone()));
    }
    drop(answers);
    let mut found: Vec<Found> = Vec::new();
    let mut end = None;
    loop {
        let next = match end {
            None => heard.recv().await,
            Some(end) => timeout_at(end, heard.recv()).await.ok().flatten(),
        };
        let Some(who) = next else {
            return Ok(found);
        };
        if found.len() < MOST_FOUND && found.iter().all(|it| it.computer != who.computer) {
            found.push(who);
        }
        end.get_or_insert(Instant::now() + OTHERS_WITHIN);
    }
}

async fn ask(socket: UdpSocket, doors: Vec<SocketAddrV4>, answers: mpsc::Sender<Found>) {
    let mut question = QUESTION.to_vec();
    question.resize(QUESTION_BYTES, 0);
    let mut heard = [0; QUESTION_BYTES];
    for _ in 0..ROUNDS {
        for door in &doors {
            // The system may tell here that nobody was at an earlier one, and
            // has sent nothing then.
            if socket.send_to(&question, *door).await.is_err() {
                let _ = socket.send_to(&question, *door).await;
            }
        }
        let end = Instant::now() + ROUND;
        while let Ok(answer) = timeout_at(end, socket.recv_from(&mut heard)).await {
            let Ok((length, _)) = answer else {
                continue;
            };
            if let Some(who) = read(&heard[..length])
                && answers.send(who).await.is_err()
            {
                return;
            }
        }
    }
}

/// Where a computer whose line listens at `line` answers.
pub fn door_beside(line: SocketAddrV4) -> SocketAddrV4 {
    SocketAddrV4::new(*line.ip(), line.port().saturating_add(BESIDE_LINE))
}

fn read(answer: &[u8]) -> Option<Found> {
    let (id, addresses) = answer
        .strip_prefix(ANSWER)?
        .split_first_chunk::<ID_BYTES>()?;
    Some(Found {
        computer: DeviceId::from_bytes(id).ok()?,
        addresses: read_addresses(addresses)?,
    })
}
