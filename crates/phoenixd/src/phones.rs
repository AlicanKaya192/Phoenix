//! The door for the user's phones: a line of its own, beside the loopback
//! ones, and closed until the user opens it.
//!
//! Whoever calls proves which device it is before a word is heard. One that
//! is not paired can only ask to be, and only with the secret or the digits
//! of a code the user has just let the window show.

use phoenix_core::{AgentLauncher, Core, PhoneFault, Phones, ThisComputer, now_ms};
use phoenix_link::{
    Connection, DeviceId, DeviceKey, Digits, Doorplate, Hello, Invitation, LINE_PORTS, Line, PAIR,
    Paired, PairingError, RecvStream, Secret, SendStream, TALK, Verdict, comparison_code,
    door_beside, first_words, plain_name, read_frame, send_away, write_frame,
};
use phoenix_protocol::{
    PhoneAnswer, PhoneCall, PhoneDenial, PhoneEnvelope, PhoneInvitation, PhoneMessage,
    PhoneRefusal, PhoneReply, PhoneRequest, PhoneState,
};
use phoenix_store::StoreError;
use std::collections::HashMap;
use std::net::{Ipv4Addr, SocketAddrV4};
use std::sync::{Arc, Mutex as Locked, MutexGuard, PoisonError};
use std::time::Duration;
use tokio::sync::{Mutex, mpsc, oneshot};
use tokio::task::{JoinHandle, JoinSet};
use tokio::time::{sleep, timeout};

const INVITED_FOR_MS: u64 = 5 * 60 * 1000;
/// A person mistypes; whoever goes on is guessing.
const MOST_GUESSES: u8 = 5;
const MOST_CONNECTIONS: usize = 24;
/// A phone writes words, and no pictures yet.
const LONGEST_CALL: usize = 1024 * 1024;
const LONGEST_VERDICT: usize = 64;
/// How many calls of one phone may wait.
const MOST_WAITING: usize = 32;
/// The calls of one phone that wait for an agent's CLI.
const MOST_AT_ONCE: usize = 4;
/// So long a phone may take to hear the last word and go.
const GOES_WITHIN: Duration = Duration::from_secs(5);

/// Where the line is opened. A trial on this computer keeps to the loopback
/// interface, and tells the phone the address its emulator has for that.
#[derive(Debug, Clone)]
pub struct PhonePlace {
    pub listen: Ipv4Addr,
    pub told: Option<Ipv4Addr>,
    pub ports: Vec<u16>,
}

impl Default for PhonePlace {
    fn default() -> Self {
        Self {
            listen: Ipv4Addr::UNSPECIFIED,
            told: None,
            ports: LINE_PORTS.to_vec(),
        }
    }
}

impl PhonePlace {
    /// Where a phone is to look for the line.
    async fn seen_from_a_phone(&self, line: &Line) -> Vec<SocketAddrV4> {
        let mut places = line.places().await;
        if let Some(told) = self.told {
            for place in &mut places {
                place.set_ip(told);
            }
        }
        places
    }

    /// `<listen>` or `<listen>@<told>`.
    pub fn read(text: &str) -> Option<Self> {
        let (listen, told) = match text.split_once('@') {
            Some((listen, told)) => (listen, Some(told.parse().ok()?)),
            None => (text, None),
        };
        Some(Self {
            listen: listen.parse().ok()?,
            told,
            ..Self::default()
        })
    }
}

/// The one invitation that still holds.
struct Invited {
    /// Of the picture, until a phone has proved the digits instead.
    secret: Secret,
    digits: Digits,
    guesses: u8,
    /// Where the line is, as a phone sees it.
    addresses: Vec<SocketAddrV4>,
    /// The code as it is shown.
    text: String,
    qr: Vec<String>,
    until_ms: u64,
    asked: Option<Asked>,
}

/// The phone that has read it.
struct Asked {
    name: String,
    code: String,
    confirmed_there: bool,
    /// Dropped with the invitation, which turns the phone away.
    yes: Option<oneshot::Sender<()>>,
}

#[derive(Default)]
struct Reception {
    invited: Option<Invited>,
    /// How many lines each phone has open.
    present: HashMap<String, usize>,
}

struct Room<L: AgentLauncher> {
    core: Arc<Core<L>>,
    /// What a paired phone calls this computer.
    name: String,
    place: PhonePlace,
    reception: Locked<Reception>,
}

pub(crate) struct PhoneDoor<L: AgentLauncher> {
    room: Arc<Room<L>>,
    open: Mutex<Option<Open>>,
}

/// The line, and what goes with it.
struct Open {
    line: Line,
    hearing: JoinHandle<()>,
    /// For phones that know only the digits.
    _doorplate: Doorplate,
}

impl<L: AgentLauncher> PhoneDoor<L> {
    pub fn new(core: Arc<Core<L>>, place: PhonePlace, name: String) -> Self {
        let room = Room {
            core,
            name,
            place,
            reception: Locked::default(),
        };
        Self {
            room: Arc::new(room),
            open: Mutex::default(),
        }
    }

    /// Opens or closes the line, whichever the switch and the policy file say
    /// now.
    pub async fn settle(&self) {
        let mut open = self.open.lock().await;
        if !self.room.phones().is_on() {
            self.room.reception().invited = None;
            drop(open);
            self.close().await;
        } else if open.is_none() {
            *open = self.listen().await;
        }
    }

    /// Says goodbye to every phone: they need not wait to find out.
    pub async fn close(&self) {
        if let Some(open) = self.open.lock().await.take() {
            open.hearing.abort();
            open.line.close().await;
        }
    }

    async fn listen(&self) -> Option<Open> {
        let key = self.room.phones().key().ok()?;
        for port in &self.room.place.ports {
            let at = SocketAddrV4::new(self.room.place.listen, *port);
            let Ok(line) = Line::listen(DeviceKey::from_bytes(&key), at).await else {
                continue;
            };
            let room = Arc::clone(&self.room);
            let shown_at = move || room.shown_at();
            let bound = line.bound().unwrap_or(at);
            let door = door_beside(bound);
            let hung = Doorplate::hang(door, line.id(), shown_at).await;
            if let Ok(doorplate) = hung {
                return Some(Open {
                    hearing: tokio::spawn(hear(line.clone(), Arc::clone(&self.room))),
                    line,
                    _doorplate: doorplate,
                });
            }
            line.close().await;
        }
        None
    }

    /// Answers the window.
    pub async fn on_request(&self, request: PhoneRequest) -> Result<PhoneReply, StoreError> {
        match self.act(request).await {
            Ok(()) => {
                self.settle().await;
                Ok(PhoneReply::State {
                    state: self.state().await,
                })
            }
            Err(PhoneFault::Refused(refusal)) => Ok(PhoneReply::Refused { refusal }),
            Err(PhoneFault::Store(error)) => Err(error),
        }
    }

    async fn act(&self, request: PhoneRequest) -> Result<(), PhoneFault> {
        let phones = self.room.phones();
        match request {
            PhoneRequest::Look => Ok(()),
            PhoneRequest::Switch { on } => {
                if on {
                    // Asked for now, where the user can be told that it failed.
                    phones.key()?;
                }
                phones.switch(on)
            }
            PhoneRequest::Invite => self.invite().await,
            PhoneRequest::CancelInvitation => {
                self.room.reception().invited = None;
                Ok(())
            }
            PhoneRequest::CodesMatch => self.room.say_yes().map_err(PhoneFault::from),
            PhoneRequest::SetRights { id, rights } => phones.set_rights(&id, rights),
            PhoneRequest::Remove { id } => phones.remove(&id),
            PhoneRequest::ShowAll { on } => phones.show_all(on),
            PhoneRequest::Show { session_id, on } => phones.show(&session_id, on),
        }
    }

    async fn invite(&self) -> Result<(), PhoneFault> {
        self.settle().await;
        let open = self.open.lock().await;
        let line = &open.as_ref().ok_or(PhoneRefusal::NotOpen)?.line;
        let addresses = self.room.place.seen_from_a_phone(line).await;
        if addresses.is_empty() {
            return Err(PhoneRefusal::NoNetwork.into());
        }
        let secret = Secret::new().map_err(|_| PhoneRefusal::VaultFailed)?;
        let digits = Digits::new().map_err(|_| PhoneRefusal::VaultFailed)?;
        let invitation = Invitation {
            computer: line.id(),
            secret: secret.clone(),
            addresses,
        };
        self.room.reception().invited = Some(Invited {
            secret,
            digits,
            guesses: 0,
            addresses: invitation.addresses.clone(),
            text: invitation.to_string(),
            qr: invitation.picture(),
            until_ms: now_ms() + INVITED_FOR_MS,
            asked: None,
        });
        Ok(())
    }

    async fn state(&self) -> PhoneState {
        let listens = self.open.lock().await.is_some();
        let phones = self.room.phones();
        let mut reception = self.room.reception();
        reception.invited.take_if(|it| now_ms() > it.until_ms);
        let invitation = reception
            .invited
            .as_ref()
            .map(|invited| match &invited.asked {
                None => PhoneInvitation::Shown {
                    digits: invited.digits.as_str().to_owned(),
                    text: invited.text.clone(),
                    qr: invited.qr.clone(),
                    until_ms: invited.until_ms,
                },
                Some(asked) => PhoneInvitation::Asked {
                    name: asked.name.clone(),
                    code: asked.code.clone(),
                    until_ms: invited.until_ms,
                    confirmed_there: asked.confirmed_there,
                },
            });
        PhoneState {
            on: phones.is_on(),
            listens,
            shows_all: phones.shows_all(),
            shown: phones.shown(),
            phones: phones.list(|id| reception.present.contains_key(id)),
            invitation,
        }
    }
}

impl<L: AgentLauncher> Drop for PhoneDoor<L> {
    fn drop(&mut self) {
        if let Some(open) = self.open.get_mut().take() {
            open.hearing.abort();
        }
    }
}

/// Why a phone was turned away while it was being paired.
struct TurnedAway;

impl<L: AgentLauncher> Room<L> {
    fn phones(&self) -> &Phones {
        self.core.phones()
    }

    fn reception(&self) -> MutexGuard<'_, Reception> {
        self.reception
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
    }

    /// Where the line is, while a code waits on the screen for a phone.
    fn shown_at(&self) -> Option<Vec<SocketAddrV4>> {
        let reception = self.reception();
        let invited = reception.invited.as_ref();
        invited
            .filter(|it| it.asked.is_none() && now_ms() <= it.until_ms)
            .map(|it| it.addresses.clone())
    }

    /// The digits on the screen, for one guess at them. The invitation ends
    /// with the last.
    fn take_guess(&self) -> Option<Digits> {
        let mut reception = self.reception();
        let invited = reception
            .invited
            .as_mut()
            .filter(|it| it.asked.is_none() && now_ms() <= it.until_ms)?;
        if invited.guesses == MOST_GUESSES {
            reception.invited = None;
            return None;
        }
        invited.guesses += 1;
        Some(invited.digits.clone())
    }

    /// The user has compared the codes.
    fn say_yes(&self) -> Result<(), PhoneRefusal> {
        let mut reception = self.reception();
        let asked = reception
            .invited
            .as_mut()
            .filter(|invited| now_ms() <= invited.until_ms)
            .and_then(|invited| invited.asked.as_mut())
            .ok_or(PhoneRefusal::NobodyWaits)?;
        // Said twice it is the same yes.
        if let Some(yes) = asked.yes.take() {
            yes.send(()).map_err(|()| PhoneRefusal::NobodyWaits)?;
        }
        Ok(())
    }

    /// Takes a phone in that has the secret, or has proved `guessed`, until
    /// the user has compared the codes. A second one with the same secret ends the invitation for both:
    /// one of them is not the user's.
    fn receive(
        &self,
        hello: &Hello,
        guessed: Option<&Digits>,
        code: String,
    ) -> Result<(oneshot::Receiver<()>, Duration), TurnedAway> {
        let mut reception = self.reception();
        let invited = reception
            .invited
            .as_mut()
            .filter(|invited| now_ms() <= invited.until_ms)
            .filter(|invited| {
                if hello.has_proved_digits {
                    guessed == Some(&invited.digits)
                } else {
                    invited.secret.is(&hello.secret)
                }
            })
            .ok_or(TurnedAway)?;
        if invited.asked.is_some() {
            reception.invited = None;
            return Err(TurnedAway);
        }
        let (yes, said) = oneshot::channel();
        invited.secret = hello.secret.clone();
        invited.asked = Some(Asked {
            name: hello.name.clone(),
            code,
            confirmed_there: false,
            yes: Some(yes),
        });
        let left = invited.until_ms.saturating_sub(now_ms());
        Ok((said, Duration::from_millis(left)))
    }

    /// Whether the invitation still stands for the phone with `secret`.
    fn confirm_there(&self, secret: &Secret) {
        let mut reception = self.reception();
        let invited = reception.invited.as_mut();
        if let Some(asked) = invited
            .filter(|invited| invited.secret.is(secret))
            .and_then(|invited| invited.asked.as_mut())
        {
            asked.confirmed_there = true;
        }
    }

    fn end_invitation(&self, secret: &Secret) {
        self.reception()
            .invited
            .take_if(|invited| invited.secret.is(secret));
    }

    fn came(&self, id: &str) {
        *self.reception().present.entry(id.to_owned()).or_default() += 1;
        self.phones().saw(id);
    }

    fn went(&self, id: &str) {
        let mut reception = self.reception();
        if let Some(lines) = reception.present.get_mut(id) {
            *lines -= 1;
            if *lines == 0 {
                reception.present.remove(id);
            }
        }
        drop(reception);
        self.phones().saw(id);
    }
}

/// Runs until it is aborted, and every connection of it with it.
async fn hear<L: AgentLauncher>(line: Line, room: Arc<Room<L>>) {
    let mut connections = JoinSet::new();
    while let Some(call) = line.next_call().await {
        while connections.try_join_next().is_some() {}
        if connections.len() >= MOST_CONNECTIONS {
            continue;
        }
        let (room, line) = (Arc::clone(&room), line.clone());
        connections.spawn(async move {
            let Some(connection) = call.await else {
                return;
            };
            if connection.alpn() == PAIR {
                pair(&connection, &line.id(), &room).await;
            } else if connection.alpn() == TALK {
                converse(&connection, &line, &room).await;
            }
        });
    }
}

async fn pair<L: AgentLauncher>(connection: &Connection, computer: &DeviceId, room: &Room<L>) {
    let mut guessed = None;
    let heard = first_words(connection, computer, || {
        guessed = room.take_guess();
        guessed.clone()
    });
    let (hello, mut send, receive) = match heard.await {
        Ok(heard) => heard,
        Err(why) => {
            if matches!(why, PairingError::OtherDigits) {
                // It has to hear that before the line is gone.
                let _ = timeout(GOES_WITHIN, connection.closed()).await;
            }
            return;
        }
    };
    let phone = connection.remote_id();
    let code = comparison_code(computer, &phone, &hello.secret);
    let received = room.receive(&hello, guessed.as_ref(), code);
    let agreed = match received {
        Ok((said, left)) => timeout(
            left,
            both_agree(connection, receive, said, || {
                room.confirm_there(&hello.secret);
            }),
        )
        .await
        .unwrap_or(false),
        Err(TurnedAway) => false,
    };
    let is_added = agreed && room.phones().add(&phone.to_string(), &hello.name).is_ok();
    room.end_invitation(&hello.secret);
    let last_word = if is_added {
        Paired::Yes {
            computer: room.name.clone(),
        }
    } else {
        Paired::No
    };
    if write_frame(&mut send, &last_word).await.is_ok() {
        // It hangs up when it has heard that.
        let _ = timeout(GOES_WITHIN, connection.closed()).await;
    }
}

/// Whether the user has said on both screens that the codes are the same.
async fn both_agree(
    connection: &Connection,
    mut receive: RecvStream,
    said_here: oneshot::Receiver<()>,
    on_agreed_there: impl FnOnce(),
) -> bool {
    let there = async {
        let verdict = read_frame::<Verdict>(&mut receive, LONGEST_VERDICT).await;
        let agrees = matches!(verdict, Ok(Verdict::Same));
        if agrees {
            on_agreed_there();
        }
        agrees.then_some(()).ok_or(())
    };
    let here = async { said_here.await.map_err(|_| ()) };
    tokio::select! {
        both = async { tokio::try_join!(there, here) } => both.is_ok(),
        _ = connection.closed() => false,
    }
}

/// Counts a phone as present until it is dropped.
struct Present<'a, L: AgentLauncher> {
    room: &'a Room<L>,
    id: &'a str,
}

impl<'a, L: AgentLauncher> Present<'a, L> {
    fn new(room: &'a Room<L>, id: &'a str) -> Self {
        room.came(id);
        Self { room, id }
    }
}

impl<L: AgentLauncher> Drop for Present<'_, L> {
    fn drop(&mut self) {
        self.room.went(self.id);
    }
}

/// Answers what a paired phone asks, and tells it what happens in the chats
/// it sees, until either end goes.
async fn converse<L: AgentLauncher>(connection: &Connection, line: &Line, room: &Room<L>) {
    let id = connection.remote_id().to_string();
    if room.phones().rights_of(&id).is_none() {
        send_away(connection);
        // The reason has to reach it before the line is gone.
        sleep(GOES_WITHIN).await;
        return;
    }
    let Ok(Ok((send, receive))) = timeout(GOES_WITHIN, connection.accept_bi()).await else {
        return;
    };
    let computer = ThisComputer {
        name: room.name.clone(),
        addresses: room
            .place
            .seen_from_a_phone(line)
            .await
            .iter()
            .map(ToString::to_string)
            .collect(),
    };
    let _present = Present::new(room, &id);
    let (answers, told) = mpsc::channel(MOST_WAITING);
    tokio::select! {
        () = answer_calls(receive, room, &id, &computer, answers) => {}
        () = tell(send, told, room, &id) => {}
        _ = connection.closed() => return,
    }
    if room.phones().rights_of(&id).is_none() {
        send_away(connection);
        sleep(GOES_WITHIN).await;
    }
}

/// Whether an agent's CLI has to start before it is answered. Nothing else a
/// phone asks for has to wait behind it, and none of these has to come before
/// another.
fn takes_long(call: &PhoneCall) -> bool {
    matches!(
        call,
        PhoneCall::Models { .. }
            | PhoneCall::AskQuotas { .. }
            | PhoneCall::Begin { .. }
            | PhoneCall::Move { .. }
            | PhoneCall::VaultNotes
    )
}

fn answered(id: u32, outcome: Result<PhoneAnswer, PhoneDenial>) -> PhoneMessage {
    match outcome {
        Ok(answer) => PhoneMessage::Answer { id, answer },
        Err(why) => PhoneMessage::Refused { id, why },
    }
}

/// One after another: a message must not overtake the one before it.
async fn answer_calls<L: AgentLauncher>(
    mut receive: RecvStream,
    room: &Room<L>,
    id: &str,
    computer: &ThisComputer,
    answers: mpsc::Sender<PhoneMessage>,
) {
    let mut has_greeted = false;
    // They end with the line.
    let mut long_ones = JoinSet::new();
    while let Ok(PhoneEnvelope { id: number, call }) = read_frame(&mut receive, LONGEST_CALL).await
    {
        if has_greeted && takes_long(&call) {
            if long_ones.len() >= MOST_AT_ONCE {
                long_ones.join_next().await;
            }
            let (core, id) = (Arc::clone(&room.core), id.to_owned());
            let (computer, answers) = (computer.clone(), answers.clone());
            long_ones.spawn(async move {
                let outcome = core.answer_phone(&id, &computer, call).await;
                // The phone may be gone.
                let _ = answers.send(answered(number, outcome)).await;
            });
            continue;
        }
        let greets = matches!(call, PhoneCall::Hello { .. });
        let told = match &call {
            PhoneCall::Hello { name, hands, .. } => Some((name.as_deref().map(plain_name), *hands)),
            _ => None,
        };
        let outcome = if has_greeted || greets {
            room.core.answer_phone(id, computer, call).await
        } else {
            Err(PhoneDenial::NotAllowed)
        };
        let is_welcome = matches!(outcome, Ok(PhoneAnswer::Welcome { .. }));
        has_greeted |= is_welcome;
        if let Some((name, hands)) = told.filter(|told| is_welcome && *told != (None, None)) {
            // What is not kept is told again with the next call.
            let _ = room.phones().introduce(id, name.as_deref(), hands);
        }
        if answers.send(answered(number, outcome)).await.is_err() {
            return;
        }
    }
}

async fn tell<L: AgentLauncher>(
    mut send: SendStream,
    mut answers: mpsc::Receiver<PhoneMessage>,
    room: &Room<L>,
    id: &str,
) {
    let mut events = room.core.subscribe();
    let mut changes = room.phones().changes();
    changes.mark_unchanged();
    let is_open = |room: &Room<L>| room.phones().rights_of(id).is_some_and(|it| it.used);
    let mut steps = room.core.phone_hands().attach(id, is_open(room));
    loop {
        let message = tokio::select! {
            answer = answers.recv() => match answer {
                Some(answer) => answer,
                None => return,
            },
            event = events.recv() => match event {
                Ok(event) if room.core.is_for_phones(&event) => PhoneMessage::Happened { event },
                Ok(_) => continue,
                // It fell too far behind; it calls again, and asks for what it
                // has missed.
                Err(_) => return,
            },
            changed = changes.changed() => match (changed, room.phones().rights_of(id)) {
                (Ok(()), Some(rights)) => {
                    room.core.phone_hands().set_open(id, rights.used);
                    PhoneMessage::Changed { rights }
                }
                _ => return,
            },
            // The other end is kept for as long as nobody else attaches.
            Some((id, step)) = steps.recv() => PhoneMessage::Use { id, step },
        };
        if write_frame(&mut send, &message).await.is_err() {
            return;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn place_of_a_trial_is_read() {
        let place = PhonePlace::read("127.0.0.1@10.0.2.2").expect("it is one");
        assert_eq!(place.listen, Ipv4Addr::LOCALHOST);
        assert_eq!(place.told, Some(Ipv4Addr::new(10, 0, 2, 2)));
        assert_eq!(PhonePlace::read("127.0.0.1").and_then(|it| it.told), None);
        assert!(PhonePlace::read("ev").is_none());
    }
}
