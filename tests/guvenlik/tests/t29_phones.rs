//! T3, T4 and T29: a phone gets in only with the code the window shows, once,
//! soon, and after the user has compared what both screens say. It then reads
//! the chats the user has picked, does more only where the user lets it, and
//! nothing at all once it is removed. What it writes runs nothing without a
//! yes to that very call.
//!
//! The product's core, service and line run here for real, on the loopback
//! interface; only the CLI is a stand-in.

use phoenix_adapter_claude::{BrokerLink, ClaudeCli, ClaudeHistory, ClaudeSession};
use phoenix_broker::{ADDRESS_VARIABLE, TOKEN_VARIABLE};
use phoenix_core::{
    AgentLauncher, ClaudeLauncher, Core, KeepAwake, LaunchRequest, ModelsError, Recorder,
};
use phoenix_link::{
    Connection, DeviceKey, Digits, Found, Invitation, LONGEST_FRAME, Line, Paired, Pairing,
    PairingError, RecvStream, SendStream, TALK, Verdict, begin_pairing, begin_pairing_with_digits,
    door_beside, look_for_computers, read_frame, was_sent_away, write_frame,
};
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, Decision, DecisionSource, EventKind,
    PHONE_PROTOCOL_VERSION, PermissionConfig, PhoneAnswer, PhoneCall, PhoneDenial, PhoneEnvelope,
    PhoneInvitation, PhoneMessage, PhoneRefusal, PhoneReply, PhoneRequest, PhoneRights, PhoneState,
    Request, ResponseBody, SecretText, ShellMode, WorkspaceSettings,
};
use phoenix_store::{DatabaseKey, KEY_LEN, SecretVault, Store, StoreError};
use phoenix_testkit::{fresh_dir, install_fake_claude};
use phoenixd::{CoreService, PhonePlace, Role, Server, Service, Workspace};
use serde_json::json;
use std::collections::HashMap;
use std::fs;
use std::net::{Ipv4Addr, SocketAddrV4};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU16, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::time::{sleep, timeout};

const LIMIT: Duration = Duration::from_secs(60);
/// What the stand-in's command writes when it runs.
const NAME: &str = "Bilgisayar";
const ALL: PhoneRights = PhoneRights {
    writes: true,
    answers: true,
    used: true,
    reads_vault: true,
};

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

#[derive(Default)]
struct Vault(Mutex<HashMap<String, String>>);

impl SecretVault for Vault {
    fn load(&self, name: &str) -> Result<Option<SecretText>, StoreError> {
        Ok(self.0.lock().unwrap().get(name).cloned().map(SecretText))
    }

    fn save(&self, name: &str, value: &SecretText) -> Result<(), StoreError> {
        self.0
            .lock()
            .unwrap()
            .insert(name.to_owned(), value.0.clone());
        Ok(())
    }

    fn remove(&self, name: &str) -> Result<(), StoreError> {
        self.0.lock().unwrap().remove(name);
        Ok(())
    }
}

struct ObedientClaude {
    launcher: ClaudeLauncher,
    cli: ClaudeCli,
}

impl AgentLauncher for ObedientClaude {
    type Session = ClaudeSession;

    async fn status(&self) -> Vec<AgentReport> {
        Vec::new()
    }

    /// As a CLI that hangs.
    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        sleep(LIMIT * 10).await;
        Err(ModelsError::NoAnswer)
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<ClaudeSession, AgentState> {
        ClaudeSession::start(&self.cli, &self.launcher.config_for(request))
            .await
            .map_err(|_| AgentState::CliMissing)
    }
}

/// Ports no other test here takes. They are below those the system gives a
/// phone: Windows lets a computer listen on the port of a phone beside it, and
/// the phone would hear nothing any more.
fn some_ports() -> Vec<u16> {
    static NEXT: AtomicU16 = AtomicU16::new(27805);
    (0..5)
        .map(|_| NEXT.fetch_add(2, Ordering::Relaxed))
        .collect()
}

struct Computer {
    service: Arc<CoreService<ObedientClaude>>,
    project: PathBuf,
}

impl Computer {
    async fn new(name: &str) -> Self {
        let dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("t29-{name}"));
        for folder in ["proje", "veri", "cli"] {
            fs::create_dir(dir.join(folder)).expect("the folder is made");
        }
        let cli = install_fake_claude(
            Path::new(env!("CARGO_BIN_EXE_obedient-claude")),
            &dir.join("cli"),
            None,
        );
        let (project, data) = (dir.join("proje"), dir.join("veri"));
        let key = DatabaseKey::from_bytes(&[29; KEY_LEN]).expect("valid length");
        let store = Store::open(&data.join("phoenix.db"), &key).expect("store opens");
        let server = Server::bind(Vec::new()).await.expect("server binds");
        let address = server.local_addr().expect("address").to_string();
        let token = server.gate().broker_token().to_owned();
        let launcher = ClaudeLauncher {
            broker: BrokerLink {
                program: PathBuf::from(env!("CARGO_BIN_EXE_stand-in-broker")),
                environment: vec![
                    (ADDRESS_VARIABLE.to_owned(), address),
                    (TOKEN_VARIABLE.to_owned(), token),
                ],
            },
            model: None,
            load_user_settings: false,
            instructions_folder: data.join("instructions"),
            history: ClaudeHistory::new(data.join("projects")),
            newer: phoenix_adapter_claude::NewerModels::default(),
        };
        let agents = ObedientClaude {
            launcher,
            cli: ClaudeCli::at(cli),
        };
        let core = Core::new(agents, Recorder::new(store), NoSleepControl)
            .keeping_values_in(Vault::default());
        let service = CoreService::new(
            Arc::new(core.protecting(vec![data.clone()])),
            ClaudeHistory::new(data.join("projects")),
            Arc::new(Workspace::new(data.join("checkpoints"))),
        );
        let place = PhonePlace {
            listen: Ipv4Addr::LOCALHOST,
            told: None,
            ports: some_ports(),
        };
        let service = Arc::new(service.with_phones(place, NAME.to_owned()).await);
        tokio::spawn(server.run(Arc::clone(&service)));
        Self { service, project }
    }

    async fn on(name: &str) -> Self {
        let computer = Self::new(name).await;
        assert!(
            computer
                .after(PhoneRequest::Switch { on: true })
                .await
                .listens
        );
        computer
    }

    async fn window(&self, request: Request) -> ResponseBody {
        let answer = self.service.call(Role::Client, request).await;
        answer.expect("the window may")
    }

    async fn ask(&self, request: PhoneRequest) -> PhoneReply {
        match self.window(Request::Phones { request }).await {
            ResponseBody::Phones { reply } => reply,
            other => panic!("expected the phones, got {other:?}"),
        }
    }

    async fn after(&self, request: PhoneRequest) -> PhoneState {
        match self.ask(request).await {
            PhoneReply::State { state } => state,
            other => panic!("expected their state, got {other:?}"),
        }
    }

    async fn invite(&self) -> Invitation {
        match self.after(PhoneRequest::Invite).await.invitation {
            Some(PhoneInvitation::Shown { text, .. }) => text.parse().expect("a code"),
            other => panic!("expected a code, got {other:?}"),
        }
    }

    /// The digits on the screen, and where they are shown.
    async fn digits(&self) -> (Digits, SocketAddrV4) {
        match self.after(PhoneRequest::Invite).await.invitation {
            Some(PhoneInvitation::Shown { digits, text, .. }) => {
                let invitation: Invitation = text.parse().expect("a code");
                let digits = digits.parse().expect("eight digits");
                (digits, invitation.addresses[0])
            }
            other => panic!("expected a code, got {other:?}"),
        }
    }

    /// The code the window shows once a phone has read the invitation.
    async fn shown_code(&self) -> String {
        let shown = async {
            loop {
                let state = self.after(PhoneRequest::Look).await;
                if let Some(PhoneInvitation::Asked { code, .. }) = state.invitation {
                    return code;
                }
                sleep(Duration::from_millis(20)).await;
            }
        };
        timeout(LIMIT, shown).await.expect("a phone asks")
    }

    /// Starts a chat of the window's whose model makes one harmless call.
    async fn chat(&self) -> String {
        self.chat_that("[]").await
    }

    /// Starts a chat of the window's whose model makes the calls of `prompt`.
    async fn chat_that(&self, prompt: &str) -> String {
        let request = json!({
            "method": "start_session",
            "params": { "cwd": self.project, "prompt": prompt }
        });
        let request = serde_json::from_value(request).expect("a request");
        match self.window(request).await {
            ResponseBody::SessionStarted { session_id } => session_id,
            other => panic!("expected a chat, got {other:?}"),
        }
    }

    /// Starts a chat of the window's whose agent asks before it runs a
    /// command, and gives the chat and what its card is known by.
    async fn chat_with_a_card(&self) -> (String, String, String) {
        let mut events = self.service.events();
        let chat = self.chat_that(&runs("echo gizli")).await;
        let waits = async {
            loop {
                let event = events.recv().await.expect("it goes on");
                if let EventKind::PermissionRequested {
                    request_id,
                    fingerprint,
                    ..
                } = event.kind
                    && event.session_id == chat
                    && !fingerprint.is_empty()
                {
                    return (request_id, fingerprint);
                }
            }
        };
        let (request_id, fingerprint) = timeout(LIMIT, waits).await.expect("the agent asks");
        (chat, request_id, fingerprint)
    }

    async fn show(&self, session_id: &str) {
        let show = PhoneRequest::Show {
            session_id: session_id.to_owned(),
            on: true,
        };
        self.after(show).await;
    }
}

struct Phone {
    line: Line,
}

impl Phone {
    async fn new() -> Self {
        let line = Line::for_calls(DeviceKey::generate()).await;
        Self {
            line: line.expect("it opens"),
        }
    }

    fn id(&self) -> String {
        self.line.id().to_string()
    }

    async fn begin(&self, invitation: &Invitation) -> Pairing {
        begin_pairing(&self.line, invitation, "Telefon")
            .await
            .expect("the computer answers")
    }

    /// Paired as the user does it.
    /// The user types the digits at the phone.
    async fn type_digits(
        &self,
        digits: &Digits,
        at: SocketAddrV4,
    ) -> Result<Pairing, PairingError> {
        let found = look_for_computers(&[door_beside(at)]).await.expect("asked");
        let Some(Found {
            computer,
            addresses,
        }) = found.first()
        else {
            return Err(PairingError::OtherDigits);
        };
        begin_pairing_with_digits(&self.line, digits, *computer, addresses, "Telefon").await
    }

    async fn paired(computer: &Computer, rights: PhoneRights) -> (Self, Invitation) {
        let phone = Self::new().await;
        let invitation = computer.invite().await;
        let pairing = phone.begin(&invitation).await;
        assert_eq!(computer.shown_code().await, pairing.code);
        computer.after(PhoneRequest::CodesMatch).await;
        let answer = pairing.finish(Verdict::Same).await.expect("answered");
        assert!(matches!(answer, Paired::Yes { computer } if computer == NAME));
        let set = PhoneRequest::SetRights {
            id: phone.id(),
            rights,
        };
        computer.after(set).await;
        (phone, invitation)
    }

    async fn call(&self, invitation: &Invitation) -> Talk {
        let connection = self
            .line
            .call(invitation.computer, &invitation.addresses, TALK)
            .await
            .expect("the computer answers");
        let (send, receive) = connection.open_bi().await.expect("it opens");
        Talk {
            connection,
            send,
            receive,
            asked: 0,
            heard: Vec::new(),
        }
    }

    async fn greeted(&self, invitation: &Invitation) -> Talk {
        let mut talk = self.call(invitation).await;
        let hello = PhoneCall::Hello {
            version: PHONE_PROTOCOL_VERSION,
            name: None,
            hands: Some(true),
        };
        let answer = talk.ask(hello).await.expect("it is welcome");
        assert!(matches!(answer, PhoneAnswer::Welcome { .. }));
        talk
    }
}

struct Talk {
    connection: Connection,
    send: SendStream,
    receive: RecvStream,
    asked: u32,
    heard: Vec<PhoneMessage>,
}

impl Talk {
    async fn read(&mut self) -> Option<PhoneMessage> {
        let message = read_frame(&mut self.receive, LONGEST_FRAME);
        timeout(LIMIT, message).await.expect("in time").ok()
    }

    async fn ask(&mut self, call: PhoneCall) -> Result<PhoneAnswer, PhoneDenial> {
        self.asked += 1;
        let envelope = PhoneEnvelope {
            id: self.asked,
            call,
        };
        write_frame(&mut self.send, &envelope).await.expect("sent");
        loop {
            match self.read().await.expect("it is answered") {
                PhoneMessage::Answer { id, answer } if id == self.asked => return Ok(answer),
                PhoneMessage::Refused { id, why } if id == self.asked => return Err(why),
                other => self.heard.push(other),
            }
        }
    }

    async fn hears(&mut self, wanted: impl Fn(&EventKind) -> bool) -> EventKind {
        loop {
            let found = self.heard.iter().position(
                |message| matches!(message, PhoneMessage::Happened { event } if wanted(&event.kind)),
            );
            if let Some(place) = found
                && let PhoneMessage::Happened { event } = self.heard.remove(place)
            {
                return event.kind;
            }
            let message = self.read().await.expect("the line is open");
            self.heard.push(message);
        }
    }

    async fn chats(&mut self) -> Vec<String> {
        match self.ask(PhoneCall::Chats).await {
            Ok(PhoneAnswer::Chats { sessions }) => {
                sessions.into_iter().map(|it| it.session_id).collect()
            }
            other => panic!("expected the chats, got {other:?}"),
        }
    }
}

fn is_card(kind: &EventKind) -> bool {
    matches!(kind, EventKind::PermissionRequested { fingerprint, .. } if !fingerprint.is_empty())
}

/// What makes the stand-in run `command`.
fn runs(command: &str) -> String {
    json!([{ "tool": "Bash", "input": { "command": command } }]).to_string()
}

fn write(session_id: &str, text: String) -> PhoneCall {
    PhoneCall::Write {
        session_id: session_id.to_owned(),
        text,
    }
}

fn delete(session_id: &str) -> PhoneCall {
    PhoneCall::Delete {
        session_id: session_id.to_owned(),
    }
}

#[tokio::test(flavor = "multi_thread")]
async fn new_installation_listens_to_no_phone_and_invites_none() {
    let computer = Computer::new("kapali").await;
    let state = computer.after(PhoneRequest::Look).await;
    assert_eq!(state, PhoneState::default());
    let refused = computer.ask(PhoneRequest::Invite).await;
    let not_open = PhoneRefusal::NotOpen;
    assert_eq!(refused, PhoneReply::Refused { refusal: not_open });
}

#[tokio::test(flavor = "multi_thread")]
async fn second_phone_with_the_same_code_ends_it_for_both() {
    let computer = Computer::on("iki").await;
    let invitation = computer.invite().await;
    let (first, second) = (Phone::new().await, Phone::new().await);
    let of_first = first.begin(&invitation).await;
    computer.shown_code().await;
    let of_second = second.begin(&invitation).await;

    let (one, two) = tokio::join!(
        of_first.finish(Verdict::Same),
        of_second.finish(Verdict::Same)
    );
    assert!(!matches!(one, Ok(Paired::Yes { .. })));
    assert!(!matches!(two, Ok(Paired::Yes { .. })));
    let late = computer.ask(PhoneRequest::CodesMatch).await;
    let nobody = PhoneRefusal::NobodyWaits;
    assert_eq!(late, PhoneReply::Refused { refusal: nobody });
    let state = computer.after(PhoneRequest::Look).await;
    assert!(state.phones.is_empty() && state.invitation.is_none());
}

#[tokio::test(flavor = "multi_thread")]
async fn no_phone_is_paired_against_the_word_of_either_screen_or_with_a_guess() {
    let computer = Computer::on("ayni-degil").await;

    // The user sees another code at the phone.
    let invitation = computer.invite().await;
    let phone = Phone::new().await;
    let pairing = phone.begin(&invitation).await;
    computer.shown_code().await;
    computer.after(PhoneRequest::CodesMatch).await;
    let answer = pairing.finish(Verdict::Different).await;
    assert!(!matches!(answer, Ok(Paired::Yes { .. })));

    // The user takes it back at the window.
    let invitation = computer.invite().await;
    let pairing = phone.begin(&invitation).await;
    computer.shown_code().await;
    computer.after(PhoneRequest::CancelInvitation).await;
    let answer = pairing.finish(Verdict::Same).await;
    assert!(!matches!(answer, Ok(Paired::Yes { .. })));

    // A guess ends nothing for the user's own phone.
    let invitation = computer.invite().await;
    let guess = Invitation {
        secret: phoenix_link::Secret::from_bytes([0; 16]),
        ..invitation.clone()
    };
    let stranger = Phone::new().await;
    let answer = stranger.begin(&guess).await.finish(Verdict::Same).await;
    assert!(!matches!(answer, Ok(Paired::Yes { .. })));
    let state = computer.after(PhoneRequest::Look).await;
    assert!(matches!(
        state.invitation,
        Some(PhoneInvitation::Shown { .. })
    ));
    assert!(state.phones.is_empty());
}

#[tokio::test(flavor = "multi_thread")]
async fn typed_digits_pair_one_phone_after_the_users_yes() {
    let computer = Computer::on("rakam").await;
    let (digits, at) = computer.digits().await;
    let phone = Phone::new().await;
    let pairing = phone.type_digits(&digits, at).await.expect("begun");
    assert_eq!(computer.shown_code().await, pairing.code);

    // Whoever has seen the screen, too, comes too late.
    let stranger = Phone::new().await;
    assert!(stranger.type_digits(&digits, at).await.is_err());

    let state = computer.after(PhoneRequest::CodesMatch).await;
    assert!(state.phones.is_empty(), "the phone has not said it yet");
    let answer = pairing.finish(Verdict::Same).await;
    assert!(matches!(answer, Ok(Paired::Yes { .. })));
    let state = computer.after(PhoneRequest::Look).await;
    assert_eq!(state.phones.len(), 1);
    assert_eq!(state.phones[0].id, phone.id());
    assert_eq!(state.phones[0].rights, PhoneRights::default());
}

#[tokio::test(flavor = "multi_thread")]
async fn digits_cannot_be_guessed() {
    let computer = Computer::on("tahmin").await;
    let (digits, at) = computer.digits().await;
    let stranger = Phone::new().await;
    let shown = digits.as_str();
    for guess in 1..=5 {
        // One digit is wrong.
        let last = shown[7..].parse::<u32>().expect("a digit");
        let wrong = format!("{}{}", &shown[..7], (last + guess) % 10);
        let answer = stranger
            .type_digits(&wrong.parse().expect("eight"), at)
            .await;
        assert!(matches!(answer, Err(PairingError::OtherDigits)), "{guess}");
    }
    // Now not even the right ones, and the screen shows them no more.
    assert!(stranger.type_digits(&digits, at).await.is_err());
    let state = computer.after(PhoneRequest::Look).await;
    assert_eq!(state.invitation, None);
    assert!(state.phones.is_empty());
}

#[tokio::test(flavor = "multi_thread")]
async fn phone_that_was_never_paired_or_was_removed_hears_nothing() {
    let computer = Computer::on("kaldirilan").await;
    let (phone, invitation) = Phone::paired(&computer, ALL).await;

    let stranger = Phone::new().await;
    let mut talk = stranger.call(&invitation).await;
    let hello = PhoneEnvelope {
        id: 1,
        call: PhoneCall::Chats,
    };
    let _ = write_frame(&mut talk.send, &hello).await;
    assert!(talk.read().await.is_none());
    assert!(was_sent_away(&talk.connection));

    let mut talk = phone.greeted(&invitation).await;
    let state = computer.after(PhoneRequest::Look).await;
    assert!(state.phones[0].connected);
    let state = computer
        .after(PhoneRequest::Remove { id: phone.id() })
        .await;
    assert!(state.phones.is_empty());
    while talk.read().await.is_some() {}
    let mut again = phone.call(&invitation).await;
    let _ = write_frame(&mut again.send, &hello).await;
    assert!(again.read().await.is_none());
    assert!(was_sent_away(&again.connection));
}

#[tokio::test(flavor = "multi_thread")]
async fn phone_says_what_it_is_called_and_gains_nothing_by_it() {
    let computer = Computer::on("adli").await;
    let (phone, invitation) = Phone::paired(&computer, PhoneRights::default()).await;
    let mut talk = phone.greeted(&invitation).await;
    let hello = PhoneCall::Hello {
        version: PHONE_PROTOCOL_VERSION,
        name: Some("Galaxy\n\u{202e}S24 (SM-S921B)".to_owned()),
        hands: None,
    };
    talk.ask(hello).await.expect("it is welcome");
    let state = computer.after(PhoneRequest::Look).await;
    let [known] = state.phones.as_slice() else {
        panic!("one phone is paired: {:?}", state.phones);
    };
    assert_eq!(known.name, "GalaxyS24 (SM-S921B)", "on one plain line");
    assert_eq!(known.rights, PhoneRights::default());
}

#[tokio::test(flavor = "multi_thread")]
async fn new_phone_sees_the_picked_chats_and_only_reads() {
    let computer = Computer::on("okuyan").await;
    let (hidden, picked) = (computer.chat().await, computer.chat().await);
    let (phone, invitation) = Phone::paired(&computer, PhoneRights::default()).await;
    let mut talk = phone.greeted(&invitation).await;
    assert!(talk.chats().await.is_empty(), "none is picked yet");

    computer.show(&picked).await;
    assert_eq!(talk.chats().await, std::slice::from_ref(&picked));
    let record = |session_id: &str| PhoneCall::Record {
        session_id: session_id.to_owned(),
        after_seq: 0,
    };
    assert!(matches!(
        talk.ask(record(&picked)).await,
        Ok(PhoneAnswer::Record { events }) if !events.is_empty()
    ));
    let unseen = talk.ask(record(&hidden)).await;
    assert_eq!(unseen, Err(PhoneDenial::NoSuchChat));

    let stop = PhoneCall::Stop {
        session_id: picked.clone(),
    };
    let begin = PhoneCall::Begin {
        agent: AgentKind::Claude,
        text: "[]".to_owned(),
        beside: Some(picked.clone()),
        model: None,
    };
    let answer = PhoneCall::AnswerPermission {
        session_id: picked.clone(),
        request_id: "a".to_owned(),
        fingerprint: "b".to_owned(),
        allow: true,
    };
    let change = PhoneCall::ChangeModel {
        session_id: picked.clone(),
        model: None,
        effort: None,
    };
    let agent = AgentKind::Codex;
    let look = PhoneCall::PreviewMove {
        session_id: picked.clone(),
        agent,
    };
    let refused = [
        write(&picked, "[]".to_owned()),
        stop,
        begin,
        answer,
        delete(&picked),
        change,
        look,
        PhoneCall::Models { agent },
        PhoneCall::VaultNotes,
        PhoneCall::VaultNote {
            path: "a.md".to_owned(),
        },
    ];
    for call in refused {
        assert_eq!(talk.ask(call).await, Err(PhoneDenial::NotAllowed));
    }
}

#[tokio::test(flavor = "multi_thread")]
async fn what_a_phone_writes_runs_nothing_without_a_yes_to_each_command() {
    let computer = Computer::on("siki").await;
    // The window's own messages would run without a question.
    let settings = PermissionConfig {
        shell_mode: ShellMode::NeverAsk,
        ..PermissionConfig::default()
    };
    computer
        .window(Request::SetPermissionSettings { settings })
        .await;
    let chat = computer.chat().await;
    computer.show(&chat).await;
    let (phone, invitation) = Phone::paired(&computer, ALL).await;
    let mut talk = phone.greeted(&invitation).await;

    for number in 0..20 {
        let is_allowed = number == 19;
        let message = write(&chat, runs(&format!("echo komut-{number}")));
        assert_eq!(talk.ask(message).await, Ok(PhoneAnswer::Done));
        let EventKind::PermissionRequested {
            request_id,
            fingerprint,
            ..
        } = talk.hears(is_card).await
        else {
            unreachable!("it is a card");
        };
        let answer = PhoneCall::AnswerPermission {
            session_id: chat.clone(),
            request_id: request_id.clone(),
            fingerprint,
            allow: is_allowed,
        };
        assert_eq!(talk.ask(answer.clone()).await, Ok(PhoneAnswer::Done));
        let decided = talk
            .hears(|kind| matches!(kind, EventKind::PermissionResolved { request_id: id, .. } if *id == request_id))
            .await;
        let expected = if is_allowed {
            Decision::AllowOnce
        } else {
            Decision::Deny
        };
        assert!(matches!(
            decided,
            EventKind::PermissionResolved { decision, source: DecisionSource::Phone, .. }
                if decision == expected
        ));
        talk.hears(|kind| matches!(kind, EventKind::TurnFinished { .. }))
            .await;
        assert_eq!(talk.ask(answer).await, Err(PhoneDenial::NotWaiting));
    }
}

#[tokio::test(flavor = "multi_thread")]
async fn chat_begun_at_a_phone_is_seen_there_and_told_apart() {
    let computer = Computer::on("baslatan").await;
    let chat = computer.chat().await;
    computer.show(&chat).await;
    let (phone, invitation) = Phone::paired(&computer, ALL).await;
    let mut talk = phone.greeted(&invitation).await;
    let begin = PhoneCall::Begin {
        agent: AgentKind::Claude,
        text: "[]".to_owned(),
        beside: Some(chat.clone()),
        model: None,
    };
    let Ok(PhoneAnswer::Begun { session_id }) = talk.ask(begin).await else {
        panic!("it begins");
    };
    assert!(talk.chats().await.contains(&session_id));
    let marks = on_the_computer(&computer).await;
    assert!(marks.contains(&(session_id, true)) && marks.contains(&(chat, false)));
    let written = talk
        .hears(|kind| matches!(kind, EventKind::WrittenByBridge { .. }))
        .await;
    assert!(matches!(
        written,
        EventKind::WrittenByBridge { is_held: true, by_phone: true, name, .. } if name == "Telefon"
    ));
}

/// The chats on the window's list, with whether each was begun at a phone.
async fn on_the_computer(computer: &Computer) -> Vec<(String, bool)> {
    match computer.window(Request::ListSessions).await {
        ResponseBody::Sessions { sessions } => sessions
            .into_iter()
            .map(|it| (it.session_id, it.by_phone))
            .collect(),
        other => panic!("expected the chats, got {other:?}"),
    }
}

#[tokio::test(flavor = "multi_thread")]
async fn chat_deleted_at_a_phone_is_gone_from_the_computer_and_no_other_is() {
    let computer = Computer::on("silen").await;
    let (hidden, picked) = (computer.chat().await, computer.chat().await);
    computer.show(&picked).await;
    let (phone, invitation) = Phone::paired(&computer, ALL).await;
    let mut talk = phone.greeted(&invitation).await;
    let mut events = computer.service.events();

    let unseen = talk.ask(delete(&hidden)).await;
    assert_eq!(unseen, Err(PhoneDenial::NoSuchChat));
    assert_eq!(talk.ask(delete(&picked)).await, Ok(PhoneAnswer::Done));

    assert!(talk.chats().await.is_empty());
    assert_eq!(on_the_computer(&computer).await, [(hidden, false)]);
    let told = async {
        loop {
            let event = events.recv().await.expect("it goes on");
            if event.kind == EventKind::SessionDeleted {
                return event.session_id;
            }
        }
    };
    let told = timeout(LIMIT, told).await.expect("the window is told");
    assert_eq!(told, picked);
}

#[tokio::test(flavor = "multi_thread")]
async fn chat_is_named_and_pinned_at_a_phone_that_may_write_and_sees_it() {
    let computer = Computer::on("isaret").await;
    let (seen, hidden) = (computer.chat().await, computer.chat().await);
    computer.show(&seen).await;
    let mark = |session_id: &str| PhoneCall::Mark {
        session_id: session_id.to_owned(),
        title: Some("Yeni ad".to_owned()),
        pinned: Some(true),
    };
    let reads = PhoneRights::default();
    let (reader, invitation) = Phone::paired(&computer, reads).await;
    let mut talk = reader.greeted(&invitation).await;
    assert_eq!(talk.ask(mark(&seen)).await, Err(PhoneDenial::NotAllowed));

    let (writer, invitation) = Phone::paired(&computer, ALL).await;
    let mut talk = writer.greeted(&invitation).await;
    assert_eq!(talk.ask(mark(&hidden)).await, Err(PhoneDenial::NoSuchChat));
    assert_eq!(talk.ask(mark(&seen)).await, Ok(PhoneAnswer::Done));
    talk.hears(|kind| matches!(kind, EventKind::SessionMarked))
        .await;
    let ResponseBody::Sessions { sessions } = computer.window(Request::ListSessions).await else {
        panic!("expected the chats");
    };
    let marked: Vec<_> = sessions
        .iter()
        .filter(|it| it.pinned && it.title == "Yeni ad")
        .map(|it| it.session_id.as_str())
        .collect();
    assert_eq!(marked, [seen.as_str()]);
}

#[tokio::test(flavor = "multi_thread")]
async fn chat_goes_to_another_provider_from_a_phone_only_where_the_computer_allows_it() {
    let computer = Computer::on("tasiyan").await;
    let chat = computer.chat().await;
    computer.show(&chat).await;
    let (phone, invitation) = Phone::paired(&computer, ALL).await;
    let mut talk = phone.greeted(&invitation).await;
    let agent = AgentKind::Codex;
    let look = PhoneCall::PreviewMove {
        session_id: chat.clone(),
        agent,
    };
    assert_eq!(
        talk.ask(look.clone()).await,
        Err(PhoneDenial::MovingIsOff),
        "it is off in a new installation"
    );

    let settings = WorkspaceSettings {
        moving_chats_on: true,
        ..WorkspaceSettings::default()
    };
    computer
        .window(Request::SetWorkspaceSettings { settings })
        .await;
    let Ok(PhoneAnswer::MovePreview { preview }) = talk.ask(look).await else {
        panic!("what would go is shown");
    };
    let go = |fingerprint: &str| PhoneCall::Move {
        session_id: chat.clone(),
        agent,
        fingerprint: fingerprint.to_owned(),
    };
    let unseen = talk.ask(go("another text's")).await;
    assert_eq!(unseen, Err(PhoneDenial::ChatChanged));
    let Ok(PhoneAnswer::Begun { session_id }) = talk.ask(go(&preview.fingerprint)).await else {
        panic!("it goes on with the other agent");
    };
    let chats = talk.chats().await;
    assert!(chats.contains(&session_id) && chats.contains(&chat));
    // It counts as the phone's words, and so nothing the user has allowed for
    // good holds in it.
    talk.hears(|kind| matches!(kind, EventKind::WrittenByBridge { by_phone: true, .. }))
        .await;
}

#[tokio::test(flavor = "multi_thread")]
async fn phone_is_answered_while_an_agent_does_not_tell_its_models() {
    let computer = Computer::on("bekleten").await;
    let chat = computer.chat().await;
    computer.show(&chat).await;
    let (phone, invitation) = Phone::paired(&computer, ALL).await;
    let mut talk = phone.greeted(&invitation).await;
    let hanging = PhoneEnvelope {
        id: 1_000,
        call: PhoneCall::Models {
            agent: AgentKind::Codex,
        },
    };
    write_frame(&mut talk.send, &hanging).await.expect("sent");
    assert_eq!(talk.ask(delete(&chat)).await, Ok(PhoneAnswer::Done));
}

#[tokio::test(flavor = "multi_thread")]
async fn card_of_a_chat_the_phone_does_not_see_is_not_answered_from_it() {
    let computer = Computer::on("gizli-kart").await;
    let picked = computer.chat().await;
    computer.show(&picked).await;
    let (hidden, request_id, fingerprint) = computer.chat_with_a_card().await;
    let (phone, invitation) = Phone::paired(&computer, ALL).await;
    let mut talk = phone.greeted(&invitation).await;

    // Whoever has learned what the card is called gets no further with it.
    let answer = |session_id: &str, allow| PhoneCall::AnswerPermission {
        session_id: session_id.to_owned(),
        request_id: request_id.clone(),
        fingerprint: fingerprint.clone(),
        allow,
    };
    let there = talk.ask(answer(&hidden, true)).await;
    assert_eq!(there, Err(PhoneDenial::NoSuchChat));
    let under_another = talk.ask(answer(&picked, true)).await;
    assert_eq!(under_another, Err(PhoneDenial::NotWaiting));
    let stop = PhoneCall::Stop {
        session_id: hidden.clone(),
    };
    assert_eq!(talk.ask(stop).await, Err(PhoneDenial::NoSuchChat));

    // The card still waits for the user: shown the chat, the phone says no.
    computer.show(&hidden).await;
    let refused = talk.ask(answer(&hidden, false)).await;
    assert_eq!(refused, Ok(PhoneAnswer::Done));
}

#[tokio::test(flavor = "multi_thread")]
async fn phone_that_does_not_greet_or_sends_too_much_is_not_heard() {
    let computer = Computer::on("selamsiz").await;
    let chat = computer.chat().await;
    computer.show(&chat).await;
    let (phone, invitation) = Phone::paired(&computer, ALL).await;

    let mut unannounced = phone.call(&invitation).await;
    let asked = unannounced.ask(PhoneCall::Chats).await;
    assert_eq!(asked, Err(PhoneDenial::NotAllowed));
    let written = unannounced.ask(write(&chat, runs("echo selamsiz"))).await;
    assert_eq!(written, Err(PhoneDenial::NotAllowed));

    // More than a phone ever writes ends that line, and no other.
    let mut talk = phone.greeted(&invitation).await;
    let flood = PhoneEnvelope {
        id: 99,
        call: write(&chat, "x".repeat(2 * 1024 * 1024)),
    };
    let _ = write_frame(&mut talk.send, &flood).await;
    while talk.read().await.is_some() {}
    let mut again = phone.greeted(&invitation).await;
    assert_eq!(again.chats().await, std::slice::from_ref(&chat));
}
