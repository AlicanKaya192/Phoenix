//! T20: after a turn only what was promised goes out, only to the address
//! the user gave, and never into this computer or its network, wherever the
//! name leads by then.
//!
//! The product's core and service run here for real; the network is a
//! stand-in that keeps what was sent.

use phoenix_adapter_claude::{BrokerLink, ClaudeHistory};
use phoenix_core::{Address, ClaudeLauncher, Core, KeepAwake, NoticeNet, Recorder};
use phoenix_protocol::{
    AuditCheck, AuditState, ErrorCode, Event, EventKind, FinishNoticeReply, FinishNoticeRequest,
    FinishNoticeState, NoticeOutcome, NoticeRefusal, Request, ResponseBody, SecretText,
};
use phoenix_store::{DatabaseKey, KEY_LEN, SecretVault, Store, StoreError};
use phoenix_testkit::fresh_dir;
use phoenixd::{CoreService, Role, Service, Workspace, tell_finishes};
use std::collections::BTreeMap;
use std::fs;
use std::net::IpAddr;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::sync::broadcast;

const ADDRESS: &str = "https://kancalar.ornek.example/gizli-yol?anahtar=KANARYA-ADRES";
const PUBLIC: &str = "93.184.216.34";
const LIMIT: Duration = Duration::from_secs(30);

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

#[derive(Clone, Default)]
struct MemoryVault(Arc<Mutex<BTreeMap<String, SecretText>>>);

impl MemoryVault {
    fn entries(&self) -> BTreeMap<String, SecretText> {
        self.0.lock().expect("not poisoned").clone()
    }
}

impl SecretVault for MemoryVault {
    fn load(&self, name: &str) -> Result<Option<SecretText>, StoreError> {
        Ok(self.entries().get(name).cloned())
    }

    fn save(&self, name: &str, value: &SecretText) -> Result<(), StoreError> {
        let mut entries = self.0.lock().expect("not poisoned");
        entries.insert(name.to_owned(), value.clone());
        Ok(())
    }

    fn remove(&self, name: &str) -> Result<(), StoreError> {
        self.0.lock().expect("not poisoned").remove(name);
        Ok(())
    }
}

/// One message as it went out: whose address, at which place, with what.
#[derive(Debug, Clone, PartialEq, Eq)]
struct Sent {
    whole: String,
    place: IpAddr,
    body: String,
}

/// A network where every name leads to `places` and each server answers the
/// same.
struct StandIn {
    places: Mutex<Vec<IpAddr>>,
    answer: Mutex<Option<u16>>,
    sent: Mutex<Vec<Sent>>,
}

impl StandIn {
    fn lead_to(&self, places: &[&str]) {
        *self.places.lock().expect("not poisoned") = places
            .iter()
            .map(|place| place.parse().expect("an address"))
            .collect();
    }

    fn answer_with(&self, answer: Option<u16>) {
        *self.answer.lock().expect("not poisoned") = answer;
    }

    fn sent(&self) -> Vec<Sent> {
        self.sent.lock().expect("not poisoned").clone()
    }
}

impl NoticeNet for StandIn {
    fn lookup(&self, _host: &str, _port: u16) -> Vec<IpAddr> {
        self.places.lock().expect("not poisoned").clone()
    }

    fn post(&self, address: &Address, place: IpAddr, body: &str) -> Option<u16> {
        self.sent.lock().expect("not poisoned").push(Sent {
            whole: address.whole.clone(),
            place,
            body: body.to_owned(),
        });
        *self.answer.lock().expect("not poisoned")
    }
}

struct Rig {
    core: Arc<Core<ClaudeLauncher>>,
    service: CoreService<ClaudeLauncher>,
    net: Arc<StandIn>,
    vault: MemoryVault,
    dir: PathBuf,
}

fn rig(name: &str) -> Rig {
    let dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("t20-{name}"));
    let key = DatabaseKey::from_bytes(&[20; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let launcher = ClaudeLauncher {
        broker: BrokerLink {
            program: dir.join("kullanilmaz"),
            environment: Vec::new(),
        },
        model: None,
        load_user_settings: false,
        instructions_folder: dir.join("instructions"),
        history: ClaudeHistory::new(dir.join("projects")),
        newer: phoenix_adapter_claude::NewerModels::default(),
    };
    let net = Arc::new(StandIn {
        places: Mutex::default(),
        answer: Mutex::new(Some(204)),
        sent: Mutex::default(),
    });
    net.lead_to(&[PUBLIC]);
    let vault = MemoryVault::default();
    let through: Arc<dyn NoticeNet> = Arc::clone(&net) as _;
    let core = Core::new(launcher, Recorder::new(store), NoSleepControl)
        .held_to_policy(Some(dir.join("policy.json")))
        .keeping_values_in(vault.clone())
        .sending_through(through);
    let core = Arc::new(core);
    let service = CoreService::new(
        Arc::clone(&core),
        ClaudeHistory::new(dir.join("projects")),
        Arc::new(Workspace::new(dir.join("checkpoints"))),
    );
    Rig {
        core,
        service,
        net,
        vault,
        dir,
    }
}

fn save(address: &str) -> FinishNoticeRequest {
    FinishNoticeRequest::Save {
        address: SecretText(address.to_owned()),
    }
}

impl Rig {
    async fn ask(&self, request: FinishNoticeRequest) -> FinishNoticeReply {
        let request = Request::FinishNotice { request };
        match self.service.call(Role::Client, request).await {
            Ok(ResponseBody::FinishNotice { reply }) => reply,
            other => panic!("expected the finish notice, got {other:?}"),
        }
    }

    async fn state_after(&self, request: FinishNoticeRequest) -> FinishNoticeState {
        match self.ask(request).await {
            FinishNoticeReply::State { state } => state,
            other => panic!("expected its state, got {other:?}"),
        }
    }

    async fn outcome_of_a_try(&self) -> NoticeOutcome {
        let state = self.state_after(FinishNoticeRequest::Try).await;
        state.last.expect("it was tried").outcome
    }

    async fn switched_on(&self) {
        self.state_after(save(ADDRESS)).await;
        let on = self
            .state_after(FinishNoticeRequest::Switch { on: true })
            .await;
        assert!(on.on);
    }

    /// Sends the notice of one turn, beginning with these words.
    fn after_a_turn(&self, words: &str) -> broadcast::Sender<Event> {
        let events = broadcast::Sender::new(8);
        tokio::spawn(tell_finishes(Arc::clone(&self.core), events.subscribe()));
        let event = |at_ms, kind| Event {
            seq: 1,
            session_id: "a1b2".to_owned(),
            at_ms,
            kind,
        };
        let said = |text: String| EventKind::UserMessage { text };
        let ends = EventKind::TurnFinished {
            is_error: false,
            context: None,
        };
        for event in [
            event(1_000, said(words.to_owned())),
            event(
                2_000,
                EventKind::AssistantText {
                    text: words.to_owned(),
                },
            ),
            event(135_000, ends),
        ] {
            events.send(event).expect("somebody listens");
        }
        events
    }
}

async fn eventually(holds: impl Fn() -> bool) {
    let looking = async {
        while !holds() {
            tokio::time::sleep(Duration::from_millis(10)).await;
        }
    };
    tokio::time::timeout(LIMIT, looking)
        .await
        .expect("it happens");
}

#[tokio::test]
async fn new_installation_sends_nothing_and_cannot_be_switched_on_without_an_address() {
    let rig = rig("kapali");
    assert_eq!(
        rig.state_after(FinishNoticeRequest::Look).await,
        FinishNoticeState::default()
    );
    let refused = FinishNoticeReply::Refused {
        refusal: NoticeRefusal::NoAddress,
    };
    for request in [
        FinishNoticeRequest::Switch { on: true },
        FinishNoticeRequest::Try,
    ] {
        assert_eq!(rig.ask(request).await, refused);
    }
    // With an address, but still off.
    rig.state_after(save(ADDRESS)).await;
    let _events = rig.after_a_turn("selam");
    tokio::time::sleep(Duration::from_millis(200)).await;
    assert_eq!(rig.net.sent(), []);
}

#[tokio::test]
async fn after_a_turn_goes_out_what_was_promised_and_not_a_word_more() {
    let rig = rig("govde");
    rig.switched_on().await;

    let _events = rig.after_a_turn("KANARYA cümlesi");

    eventually(|| !rig.net.sent().is_empty()).await;
    let expected = Sent {
        whole: "https://kancalar.ornek.example:443/gizli-yol?anahtar=KANARYA-ADRES".to_owned(),
        place: PUBLIC.parse().expect("an address"),
        body: r#"{"state":"finished","session":"a1b2","seconds":134}"#.to_owned(),
    };
    assert_eq!(rig.net.sent(), [expected]);
}

#[tokio::test]
async fn name_that_leads_inside_by_now_gets_nothing() {
    let rig = rig("ic-ag");
    rig.switched_on().await;
    for places in [
        &["127.0.0.1"][..],
        &["192.168.1.10"],
        &["169.254.169.254"],
        &["::1"],
        &["::ffff:10.0.0.1"],
        // One good address does not make up for the other.
        &[PUBLIC, "10.0.0.1"],
    ] {
        rig.net.lead_to(places);
        assert_eq!(
            rig.outcome_of_a_try().await,
            NoticeOutcome::InnerNetwork,
            "{places:?}"
        );
    }
    rig.net.lead_to(&[]);
    assert_eq!(rig.outcome_of_a_try().await, NoticeOutcome::NotFound);
    assert_eq!(rig.net.sent(), []);
}

#[tokio::test]
async fn address_that_is_not_one_of_the_internet_over_https_is_not_taken() {
    let rig = rig("adres");
    rig.state_after(save(ADDRESS)).await;
    for (address, refusal) in [
        ("http://ornek.example/", NoticeRefusal::NotHttps),
        ("https://localhost/", NoticeRefusal::InnerNetwork),
        ("https://127.0.0.1/", NoticeRefusal::InnerNetwork),
        ("https://a@ornek.example/", NoticeRefusal::NotUnderstood),
    ] {
        let refused = FinishNoticeReply::Refused { refusal };
        assert_eq!(rig.ask(save(address)).await, refused, "{address}");
    }
    // The one before still stands.
    let state = rig.state_after(FinishNoticeRequest::Look).await;
    assert_eq!(state.host.as_deref(), Some("kancalar.ornek.example"));
}

#[tokio::test]
async fn what_the_server_answered_is_told_and_no_redirect_counts_as_delivered() {
    let rig = rig("cevap");
    rig.switched_on().await;
    for (answer, outcome) in [
        (Some(200), NoticeOutcome::Delivered),
        (Some(302), NoticeOutcome::Redirected),
        (Some(404), NoticeOutcome::Refused { status: 404 }),
        (None, NoticeOutcome::Unreachable),
    ] {
        rig.net.answer_with(answer);
        assert_eq!(rig.outcome_of_a_try().await, outcome, "{answer:?}");
    }
    let tried = rig.net.sent().pop().expect("it was sent");
    assert_eq!(
        tried.body,
        r#"{"state":"test","session":"test","seconds":0}"#
    );
}

#[tokio::test]
async fn address_is_kept_in_the_credential_store_alone_and_told_to_nobody() {
    let rig = rig("kasa");
    rig.switched_on().await;
    let state = rig
        .state_after(save("https://baska.ornek.example/KANARYA-IKI"))
        .await;

    let told = serde_json::to_string(&state).expect("it serialises");
    assert!(!told.contains("KANARYA"), "{told}");
    assert_eq!(rig.vault.entries().len(), 1, "the one before is gone");
    for file in ["phoenix.db", "phoenix.db-wal"] {
        let bytes = fs::read(rig.dir.join(file)).unwrap_or_default();
        assert!(!bytes.windows(7).any(|part| part == b"KANARYA"), "{file}");
    }

    let state = rig.state_after(FinishNoticeRequest::Remove).await;
    assert_eq!(state, FinishNoticeState::default());
    assert!(rig.vault.entries().is_empty());
}

#[tokio::test]
async fn token_of_the_helper_cannot_say_where_it_goes() {
    let rig = rig("yardimci");
    for request in [
        FinishNoticeRequest::Look,
        save(ADDRESS),
        FinishNoticeRequest::Switch { on: true },
        FinishNoticeRequest::Try,
        FinishNoticeRequest::Remove,
    ] {
        let request = Request::FinishNotice { request };
        let refused = rig.service.call(Role::Broker, request.clone()).await;
        let code = refused.map_err(|error| error.code);
        assert_eq!(code, Err(ErrorCode::Forbidden), "{request:?}");
    }
    assert!(rig.vault.entries().is_empty());
}

#[tokio::test]
async fn policy_file_stops_it_at_once_and_the_audit_tells_of_it() {
    let rig = rig("politika");
    rig.switched_on().await;
    let audit = async || {
        let answer = rig.service.call(Role::Client, Request::AuditSecurity).await;
        let Ok(ResponseBody::SecurityAudit { audit }) = answer else {
            panic!("expected the audit, got {answer:?}");
        };
        audit
            .findings
            .into_iter()
            .find(|finding| matches!(finding.check, AuditCheck::FinishNotice { .. }))
            .map(|finding| (finding.check, finding.state))
            .expect("the audit looks at it")
    };
    let loosened = (AuditCheck::FinishNotice { on: true }, AuditState::Loosened);
    assert_eq!(audit().await, loosened);

    let text = r#"{ "version": 1, "finish_notice": false }"#;
    fs::write(rig.dir.join("policy.json"), text).expect("written");
    rig.core.read_policy_again().await;

    let _events = rig.after_a_turn("selam");
    tokio::time::sleep(Duration::from_millis(200)).await;
    assert_eq!(rig.net.sent(), []);
    assert!(!rig.state_after(FinishNoticeRequest::Look).await.on);
    let locked = FinishNoticeReply::Refused {
        refusal: NoticeRefusal::LockedByPolicy,
    };
    for request in [
        FinishNoticeRequest::Switch { on: true },
        FinishNoticeRequest::Try,
        save(ADDRESS),
    ] {
        assert_eq!(rig.ask(request).await, locked);
    }
    let passed = (AuditCheck::FinishNotice { on: false }, AuditState::Passed);
    assert_eq!(audit().await, passed);
}
