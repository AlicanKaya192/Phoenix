//! The phone against a computer that says only what a test wants, on the
//! loopback interface.

use phoenix_link::{
    Connection, DeviceId, DeviceKey, Doorplate, Invitation, Line, PAIR, Paired, Secret, TALK,
    first_words, read_frame, send_away, write_frame,
};
use phoenix_phone::{CallTrouble, LineState, PairingTrouble, Phone, Told};
use phoenix_protocol::{
    PhoneAnswer, PhoneCall, PhoneDenial, PhoneEnvelope, PhoneMessage, PhoneRights,
};
use std::net::{Ipv4Addr, SocketAddr, SocketAddrV4};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::time::Duration;
use tokio::sync::{mpsc, watch};
use tokio::time::timeout;

const LIMIT: Duration = Duration::from_secs(30);
/// The digits every computer here shows.
const TYPED: &str = "04829137";

/// Pairs whoever asks, and answers `Done` to every call.
#[derive(Clone)]
struct Computer {
    line: Line,
    greeted: Arc<AtomicUsize>,
    /// Every line there is ends when it is told.
    cut: watch::Sender<()>,
    knows: Arc<AtomicBool>,
}

impl Computer {
    async fn new() -> Self {
        let here = SocketAddrV4::new(Ipv4Addr::LOCALHOST, 0);
        let line = Line::listen(DeviceKey::generate(), here).await;
        let computer = Self {
            line: line.expect("a port is free"),
            greeted: Arc::default(),
            cut: watch::Sender::new(()),
            knows: Arc::new(AtomicBool::new(true)),
        };
        tokio::spawn(computer.clone().serve());
        computer
    }

    /// Shows [`TYPED`] to whoever looks for it.
    async fn show_digits(&self) -> (Doorplate, SocketAddrV4) {
        let here = SocketAddrV4::new(Ipv4Addr::LOCALHOST, 0);
        let bound = self.line.bound().expect("it listens");
        let doorplate = Doorplate::hang(here, self.line.id(), move || Some(vec![bound])).await;
        let doorplate = doorplate.expect("a port is free");
        let SocketAddr::V4(door) = doorplate.bound() else {
            panic!("it answers at another place than told");
        };
        (doorplate, door)
    }

    async fn code(&self) -> String {
        Invitation {
            computer: self.line.id(),
            secret: Secret::new().expect("random bytes"),
            addresses: self.line.places().await,
        }
        .to_string()
    }

    async fn serve(self) {
        while let Some(call) = self.line.next_call().await {
            let computer = self.clone();
            tokio::spawn(async move {
                let Some(connection) = call.await else {
                    return;
                };
                if connection.alpn() == PAIR {
                    pair(&connection, &computer.line.id()).await;
                } else if connection.alpn() == TALK {
                    computer.talk(&connection).await;
                }
            });
        }
    }

    async fn talk(&self, connection: &Connection) {
        if !self.knows.load(Ordering::SeqCst) {
            send_away(connection);
            connection.closed().await;
            return;
        }
        let mut cut = self.cut.subscribe();
        cut.mark_unchanged();
        tokio::select! {
            () = self.answer(connection) => {}
            _ = cut.changed() => connection.close(9_u32.into(), b"cut"),
        }
    }

    async fn answer(&self, connection: &Connection) {
        let (mut send, mut receive) = connection.accept_bi().await.expect("it speaks");
        while let Ok(PhoneEnvelope { id, call }) = read_frame(&mut receive, 10_000).await {
            let message = match call {
                PhoneCall::Hello { .. } => {
                    self.greeted.fetch_add(1, Ordering::SeqCst);
                    let answer = PhoneAnswer::Welcome {
                        computer: "Bilgisayar".to_owned(),
                        rights: PhoneRights::default(),
                        addresses: Vec::new(),
                    };
                    PhoneMessage::Answer { id, answer }
                }
                PhoneCall::Stop { .. } => PhoneMessage::Refused {
                    id,
                    why: PhoneDenial::NotAllowed,
                },
                _ => PhoneMessage::Answer {
                    id,
                    answer: PhoneAnswer::Done,
                },
            };
            if write_frame(&mut send, &message).await.is_err() {
                return;
            }
        }
    }
}

async fn pair(connection: &Connection, computer: &DeviceId) {
    let shown = || TYPED.parse().ok();
    let Ok((_, mut send, mut receive)) = first_words(connection, computer, shown).await else {
        connection.closed().await;
        return;
    };
    let verdict: phoenix_link::Verdict = read_frame(&mut receive, 100).await.expect("said");
    let answer = match verdict {
        phoenix_link::Verdict::Same => Paired::Yes {
            computer: "Bilgisayar".to_owned(),
        },
        phoenix_link::Verdict::Different => Paired::No,
    };
    let _ = write_frame(&mut send, &answer).await;
    connection.closed().await;
}

struct Held {
    phone: Arc<Phone>,
    told: mpsc::UnboundedReceiver<Told>,
}

impl Held {
    async fn open(folder: &Path) -> Self {
        Self::open_on(folder, None).await
    }

    /// Opens what is kept as the phone that calls itself `phone` would.
    async fn open_on(folder: &Path, phone: Option<&str>) -> Self {
        let (tell, told) = mpsc::unbounded_channel();
        let phone = Phone::open(folder, phone, move |what| {
            let _ = tell.send(what);
        });
        Self {
            phone: phone.await.expect("it opens"),
            told,
        }
    }

    async fn becomes(&mut self, wanted: LineState) {
        let heard = async {
            while let Some(told) = self.told.recv().await {
                if told == (Told::Line { state: wanted }) {
                    return;
                }
            }
        };
        let in_time = timeout(LIMIT, heard).await;
        assert!(in_time.is_ok(), "it never became {wanted:?}");
    }

    async fn paired(folder: &Path, computer: &Computer) -> Self {
        let mut held = Self::open(folder).await;
        let code = computer.code().await;
        let shown = held.phone.begin_pairing(&code, "Telefon").await;
        assert_eq!(shown.expect("it is begun").len(), 6);
        assert!(held.phone.finish_pairing(true).await.expect("answered"));
        held.becomes(LineState::Connected).await;
        held
    }
}

fn folder(name: &str) -> PathBuf {
    phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), name)
}

#[tokio::test(flavor = "multi_thread")]
async fn line_comes_back_by_itself_each_of_ten_times_it_breaks() {
    let computer = Computer::new().await;
    let mut held = Held::paired(&folder("telefon-on-kez"), &computer).await;
    for _ in 0..10 {
        computer.cut.send_replace(());
        held.becomes(LineState::Calling).await;
        held.becomes(LineState::Connected).await;
        assert_eq!(
            held.phone.call(PhoneCall::Chats).await,
            Ok(PhoneAnswer::Done)
        );
    }
    assert_eq!(computer.greeted.load(Ordering::SeqCst), 11);
}

#[tokio::test(flavor = "multi_thread")]
async fn paired_phone_finds_its_computer_when_the_app_is_opened_again() {
    let computer = Computer::new().await;
    let folder = folder("telefon-yeniden");
    drop(Held::paired(&folder, &computer).await);
    let mut held = Held::open(&folder).await;
    held.becomes(LineState::Connected).await;
    assert_eq!(held.phone.computer().as_deref(), Some("Bilgisayar"));

    held.phone.forget().expect("it is forgotten");
    held.becomes(LineState::NotPaired).await;
    drop(held);
    let held = Held::open(&folder).await;
    assert_eq!(held.phone.state(), LineState::NotPaired);
}

#[tokio::test(flavor = "multi_thread")]
async fn phone_put_back_from_a_backup_finds_its_computer_and_another_phone_has_to_pair() {
    let computer = Computer::new().await;
    let folder = folder("telefon-yedekten");
    drop(Held::paired(&folder, &computer).await);
    let mut held = Held::open_on(&folder, Some("this phone")).await;
    held.becomes(LineState::Connected).await;
    drop(held);

    let held = Held::open_on(&folder, Some("another phone")).await;
    assert_eq!(held.phone.computer(), None);
    assert_eq!(held.phone.state(), LineState::NotPaired);
}

#[tokio::test(flavor = "multi_thread")]
async fn answer_goes_to_the_one_who_asked() {
    let computer = Computer::new().await;
    let held = Held::paired(&folder("telefon-cevap"), &computer).await;
    let stop = PhoneCall::Stop {
        session_id: "s".to_owned(),
    };
    let (chats, stopped) = tokio::join!(held.phone.call(PhoneCall::Chats), held.phone.call(stop));
    assert_eq!(chats, Ok(PhoneAnswer::Done));
    assert_eq!(stopped, Err(CallTrouble::Refused(PhoneDenial::NotAllowed)));
}

#[tokio::test(flavor = "multi_thread")]
async fn phone_that_was_removed_stops_calling_until_it_is_woken() {
    let computer = Computer::new().await;
    let mut held = Held::paired(&folder("telefon-kaldirildi"), &computer).await;
    computer.knows.store(false, Ordering::SeqCst);
    computer.cut.send_replace(());
    held.becomes(LineState::SentAway).await;
    computer.knows.store(true, Ordering::SeqCst);
    held.phone.wake().await;
    held.becomes(LineState::Connected).await;
}

#[tokio::test(flavor = "multi_thread")]
async fn phone_is_not_paired_after_a_no_or_with_what_is_no_code() {
    let computer = Computer::new().await;
    let held = Held::open(&folder("telefon-hayir")).await;
    let code = computer.code().await;
    held.phone.begin_pairing(&code, "a").await.expect("begun");
    assert!(!held.phone.finish_pairing(false).await.expect("answered"));
    assert_eq!(held.phone.computer(), None);
    assert!(held.phone.finish_pairing(true).await.is_err());
    assert!(held.phone.begin_pairing("https://a", "a").await.is_err());
}

#[tokio::test(flavor = "multi_thread")]
async fn typed_digits_find_the_computer_and_wrong_ones_are_told() {
    let computer = Computer::new().await;
    let (_doorplate, place) = computer.show_digits().await;
    let mut held = Held::open(&folder("telefon-rakam")).await;
    let phone = Arc::clone(&held.phone);
    let type_at = async |text: &str, place| {
        let digits = text.parse().expect("eight digits");
        phone.begin_with_digits(&digits, &[place], "a").await
    };

    let wrong = type_at("11111111", place).await;
    assert!(matches!(wrong, Err(PairingTrouble::OtherDigits)));
    let nobody = SocketAddrV4::new(Ipv4Addr::LOCALHOST, 9);
    let lost = type_at(TYPED, nobody).await;
    assert!(matches!(lost, Err(PairingTrouble::NoAnswer)));

    let shown = type_at(TYPED, place).await;
    assert_eq!(shown.expect("begun").len(), 6);
    assert!(held.phone.finish_pairing(true).await.expect("answered"));
    held.becomes(LineState::Connected).await;
}
