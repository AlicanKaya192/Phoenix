//! The line to the computer, and the calls on it.

use crate::kept::{Computer, Kept};
use phoenix_link::{
    BadInvitation, Connection, DeviceId, Digits, Found, Invitation, LINE_PORTS, LONGEST_FRAME,
    Line, Paired, Pairing, PairingError, TALK, Verdict, begin_pairing, begin_pairing_with_digits,
    door_beside, look_for_computers, read_frame, was_sent_away, write_frame,
};
use phoenix_protocol::{
    PHONE_PROTOCOL_VERSION, PhoneAnswer, PhoneCall, PhoneDenial, PhoneEnvelope, PhoneMessage,
    PhoneStep,
};
use serde::Serialize;
use std::collections::HashMap;
use std::io;
use std::net::SocketAddrV4;
use std::path::Path;
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::Duration;
use thiserror::Error;
use tokio::sync::{Notify, mpsc, oneshot};
use tokio::task::JoinHandle;
use tokio::time::{sleep, timeout};

/// How long after a failure it calls again; the last one is for a computer
/// that is off.
const AGAIN: &[Duration] = &[
    Duration::from_millis(300),
    Duration::from_secs(1),
    Duration::from_secs(3),
    Duration::from_secs(8),
];
/// The computer is looked for in its whole network after so many failures.
const SEARCHES_AFTER: usize = 1;
/// An agent may have to start first.
const ANSWERED_WITHIN: Duration = Duration::from_secs(60);
const MOST_WAITING: usize = 32;
/// A call made while the line is just being opened waits this long for it.
const LINE_WITHIN: Duration = Duration::from_secs(10);

/// What the screen is told as it happens.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Told {
    Line {
        state: LineState,
    },
    Message {
        message: Box<PhoneMessage>,
    },
    /// A step an agent wants done on the phone itself; not for the screen.
    Use {
        id: u32,
        step: PhoneStep,
    },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum LineState {
    NotPaired,
    /// It looks for the computer.
    Calling,
    Connected,
    /// The computer does not know the phone any more.
    SentAway,
    PhoneTooOld,
    ComputerTooOld,
}

#[derive(Debug, Error)]
pub enum PairingTrouble {
    #[error(transparent)]
    Code(#[from] BadInvitation),
    #[error("the computer shows other digits")]
    OtherDigits,
    #[error("the computer does not answer")]
    NoAnswer,
    #[error("nothing is being paired")]
    NotBegun,
    #[error("the computer is not kept: {0}")]
    NotKept(#[from] io::Error),
}

impl From<PairingError> for PairingTrouble {
    fn from(why: PairingError) -> Self {
        match why {
            PairingError::OtherDigits => Self::OtherDigits,
            PairingError::Line(_) | PairingError::Frame(_) => Self::NoAnswer,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Error)]
pub enum CallTrouble {
    #[error("there is no line to the computer")]
    NoLine,
    #[error("the computer refused")]
    Refused(PhoneDenial),
}

type Waiting = HashMap<u32, oneshot::Sender<Result<PhoneAnswer, PhoneDenial>>>;

struct Asked {
    call: PhoneCall,
    answer: oneshot::Sender<Result<PhoneAnswer, PhoneDenial>>,
}

/// A pairing, and the computer it is with.
struct Begun {
    computer: DeviceId,
    addresses: Vec<SocketAddrV4>,
    pairing: Pairing,
}

pub struct Phone {
    line: Line,
    kept: Mutex<Kept>,
    pairing: Mutex<Option<Begun>>,
    /// Takes calls while there is a line.
    calls: Mutex<Option<mpsc::Sender<Asked>>>,
    state: Mutex<LineState>,
    opened: Notify,
    wake: Notify,
    tell: Box<dyn Fn(Told) + Send + Sync>,
    keeping: Mutex<Option<JoinHandle<()>>>,
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

impl Phone {
    /// Opens what `phone` kept in `folder` and calls the computer if there is
    /// one.
    pub async fn open(
        folder: &Path,
        phone: Option<&str>,
        tell: impl Fn(Told) + Send + Sync + 'static,
    ) -> io::Result<Arc<Self>> {
        let kept = Kept::open(folder, phone)?;
        let line = Line::for_calls(kept.key())
            .await
            .map_err(io::Error::other)?;
        let phone = Arc::new(Self {
            line,
            kept: Mutex::new(kept),
            pairing: Mutex::default(),
            calls: Mutex::default(),
            state: Mutex::new(LineState::NotPaired),
            opened: Notify::new(),
            wake: Notify::new(),
            tell: Box::new(tell),
            keeping: Mutex::default(),
        });
        phone.keep_line();
        Ok(phone)
    }

    pub fn state(&self) -> LineState {
        *lock(&self.state)
    }

    /// What the paired computer calls itself.
    pub fn computer(&self) -> Option<String> {
        lock(&self.kept).computer().map(|it| it.name.clone())
    }

    /// Asks the computer whose code was read, or whose digits were typed, to
    /// pair, and gives the code the user has to compare.
    pub async fn begin_pairing(&self, code: &str, name: &str) -> Result<String, PairingTrouble> {
        if let Ok(digits) = code.parse() {
            let places = LINE_PORTS
                .iter()
                .flat_map(|port| self.line.neighbours(*port));
            let doors: Vec<_> = places.map(door_beside).collect();
            return self.begin_with_digits(&digits, &doors, name).await;
        }
        let invitation: Invitation = code.parse()?;
        let pairing = begin_pairing(&self.line, &invitation, name).await?;
        Ok(self.begun(Begun {
            computer: invitation.computer,
            addresses: invitation.addresses,
            pairing,
        }))
    }

    /// Asks at `doors` for the computer that shows `digits`.
    pub async fn begin_with_digits(
        &self,
        digits: &Digits,
        doors: &[SocketAddrV4],
        name: &str,
    ) -> Result<String, PairingTrouble> {
        let found = look_for_computers(doors).await.unwrap_or_default();
        let mut trouble = PairingTrouble::NoAnswer;
        for Found {
            computer,
            addresses,
        } in found
        {
            match begin_pairing_with_digits(&self.line, digits, computer, &addresses, name).await {
                Ok(pairing) => {
                    return Ok(self.begun(Begun {
                        computer,
                        addresses,
                        pairing,
                    }));
                }
                Err(PairingError::OtherDigits) => trouble = PairingTrouble::OtherDigits,
                Err(PairingError::Line(_) | PairingError::Frame(_)) => {}
            }
        }
        Err(trouble)
    }

    fn begun(&self, begun: Begun) -> String {
        let shown = begun.pairing.code.clone();
        *lock(&self.pairing) = Some(begun);
        shown
    }

    /// Tells the computer whether the codes were the same, and waits until the
    /// user has said so there. `false` if it came to nothing.
    pub async fn finish_pairing(
        self: &Arc<Self>,
        are_the_same: bool,
    ) -> Result<bool, PairingTrouble> {
        let begun = lock(&self.pairing).take();
        let begun = begun.ok_or(PairingTrouble::NotBegun)?;
        let verdict = if are_the_same {
            Verdict::Same
        } else {
            Verdict::Different
        };
        let Paired::Yes { computer: name } = begun.pairing.finish(verdict).await? else {
            return Ok(false);
        };
        lock(&self.kept).set_computer(Some(Computer {
            id: begun.computer,
            name,
            addresses: begun.addresses,
        }))?;
        self.keep_line();
        Ok(true)
    }

    /// Forgets the computer; the user takes the phone off its list there.
    pub fn forget(self: &Arc<Self>) -> io::Result<()> {
        lock(&self.kept).set_computer(None)?;
        self.keep_line();
        Ok(())
    }

    /// The app is seen again, or the phone is in another network.
    pub async fn wake(&self) {
        self.line.network_changed().await;
        self.wake.notify_one();
    }

    pub async fn call(&self, call: PhoneCall) -> Result<PhoneAnswer, CallTrouble> {
        let calls = timeout(LINE_WITHIN, self.open_line())
            .await
            .map_err(|_| CallTrouble::NoLine)?;
        let (answer, answered) = oneshot::channel();
        calls
            .send(Asked { call, answer })
            .await
            .map_err(|_| CallTrouble::NoLine)?;
        timeout(ANSWERED_WITHIN, answered)
            .await
            .map_err(|_| CallTrouble::NoLine)?
            // The line broke; whether the computer has heard it is not known.
            .map_err(|_| CallTrouble::NoLine)?
            .map_err(CallTrouble::Refused)
    }

    async fn open_line(&self) -> mpsc::Sender<Asked> {
        loop {
            let opened = self.opened.notified();
            if let Some(calls) = lock(&self.calls).clone() {
                return calls;
            }
            opened.await;
        }
    }

    fn become_(&self, state: LineState) {
        let before = std::mem::replace(&mut *lock(&self.state), state);
        if before != state {
            (self.tell)(Told::Line { state });
        }
    }

    /// Ends the line there is, and keeps one to the computer of now.
    fn keep_line(self: &Arc<Self>) {
        let mut keeping = lock(&self.keeping);
        if let Some(earlier) = keeping.take() {
            earlier.abort();
        }
        *lock(&self.calls) = None;
        if lock(&self.kept).computer().is_none() {
            self.become_(LineState::NotPaired);
            return;
        }
        self.become_(LineState::Calling);
        // It must not keep the phone alive that owns it.
        let phone = Arc::downgrade(self);
        *keeping = Some(tokio::spawn(async move {
            let mut failures = 0;
            while let Some(phone) = phone.upgrade() {
                // It tells where it is each time.
                let computer = lock(&phone.kept).computer().cloned();
                let Some(computer) = computer else {
                    return;
                };
                let ended = phone.talk_with(&computer, failures >= SEARCHES_AFTER).await;
                *lock(&phone.calls) = None;
                match ended {
                    Ended::Refused(state) => {
                        phone.become_(state);
                        // Only the user can change that, here or there.
                        phone.wake.notified().await;
                        failures = 0;
                    }
                    Ended::Broken => {
                        phone.become_(LineState::Calling);
                        failures = 0;
                    }
                    Ended::NoAnswer => failures += 1,
                }
                let pause = AGAIN[failures.min(AGAIN.len() - 1)];
                tokio::select! {
                    () = sleep(pause) => {}
                    () = phone.wake.notified() => failures = 0,
                }
            }
        }));
    }

    /// `searches` beside the places it was seen in, too: the router may have
    /// given it another address.
    async fn talk_with(&self, computer: &Computer, searches: bool) -> Ended {
        let calling = self.line.call(computer.id, &computer.addresses, TALK);
        let searching = async {
            let known = computer.addresses.first().filter(|_| searches)?;
            self.line.search(computer.id, known.port(), TALK).await
        };
        // The line it was found on lives as long as the talk does.
        let (_found_on, connection) = tokio::select! {
            Ok(connection) = calling => (None, connection),
            Some((line, connection)) = searching => (Some(line), connection),
            else => return Ended::NoAnswer,
        };
        let ended = self.talk_on(&connection).await;
        if was_sent_away(&connection) {
            return Ended::Refused(LineState::SentAway);
        }
        connection.close(0_u32.into(), b"over");
        ended
    }

    /// Keeps where the computer says it is now.
    fn note_places(&self, answer: &PhoneAnswer) {
        let PhoneAnswer::Welcome {
            computer: name,
            addresses,
            ..
        } = answer
        else {
            return;
        };
        let addresses: Vec<_> = addresses.iter().filter_map(|it| it.parse().ok()).collect();
        let mut kept = lock(&self.kept);
        let Some(before) = kept.computer().cloned() else {
            return;
        };
        let now = Computer {
            name: name.clone(),
            addresses: if addresses.is_empty() {
                before.addresses.clone()
            } else {
                addresses
            },
            ..before.clone()
        };
        if now != before {
            // The old ones still serve for as long as they are right.
            let _ = kept.set_computer(Some(now));
        }
    }

    async fn talk_on(&self, connection: &Connection) -> Ended {
        let Ok((mut send, mut receive)) = connection.open_bi().await else {
            return Ended::Broken;
        };
        let (calls, mut asked) = mpsc::channel::<Asked>(MOST_WAITING);
        let waiting = Mutex::new(Waiting::new());
        let hello = PhoneEnvelope {
            id: 0,
            call: PhoneCall::Hello {
                version: PHONE_PROTOCOL_VERSION,
                name: None,
                hands: None,
            },
        };
        if write_frame(&mut send, &hello).await.is_err() {
            return Ended::Broken;
        }
        let hearing = async {
            while let Ok(message) = read_frame(&mut receive, LONGEST_FRAME).await {
                match message {
                    PhoneMessage::Answer { id: 0, answer } => {
                        *lock(&self.calls) = Some(calls.clone());
                        self.become_(LineState::Connected);
                        self.opened.notify_waiters();
                        self.note_places(&answer);
                        let message = PhoneMessage::Answer { id: 0, answer };
                        (self.tell)(Told::Message {
                            message: Box::new(message),
                        });
                    }
                    PhoneMessage::Refused { id: 0, why } => {
                        return Ended::Refused(match why {
                            PhoneDenial::PhoneTooOld => LineState::PhoneTooOld,
                            PhoneDenial::ComputerTooOld => LineState::ComputerTooOld,
                            _ => LineState::SentAway,
                        });
                    }
                    PhoneMessage::Answer { id, answer } => settle(&waiting, id, Ok(answer)),
                    PhoneMessage::Refused { id, why } => settle(&waiting, id, Err(why)),
                    PhoneMessage::Use { id, step } => (self.tell)(Told::Use { id, step }),
                    message => (self.tell)(Told::Message {
                        message: Box::new(message),
                    }),
                }
            }
            Ended::Broken
        };
        let asking = async {
            let mut id = 0;
            while let Some(Asked { call, answer }) = asked.recv().await {
                id += 1;
                lock(&waiting).insert(id, answer);
                let envelope = PhoneEnvelope { id, call };
                if write_frame(&mut send, &envelope).await.is_err() {
                    break;
                }
            }
            Ended::Broken
        };
        tokio::select! {
            ended = hearing => ended,
            ended = asking => ended,
            _ = connection.closed() => Ended::Broken,
        }
    }
}

impl Drop for Phone {
    fn drop(&mut self) {
        if let Some(keeping) = lock(&self.keeping).take() {
            keeping.abort();
        }
    }
}

fn settle(waiting: &Mutex<Waiting>, id: u32, outcome: Result<PhoneAnswer, PhoneDenial>) {
    if let Some(answer) = lock(waiting).remove(&id) {
        // Whoever asked may have given up.
        let _ = answer.send(outcome);
    }
}

/// How a call to the computer came to its end.
enum Ended {
    NoAnswer,
    Broken,
    Refused(LineState),
}
