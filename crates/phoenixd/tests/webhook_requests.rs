//! The webhook on a real socket: who may start the user's routine, and what
//! a request leaves behind.

use phoenix_adapter_claude::ClaudeHistory;
use phoenix_core::{
    AgentLauncher, AgentOutput, AgentSession, Core, KeepAwake, LaunchRequest, ModelsError,
    Recorder, now_ms, signature,
};
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, OutsideHours, Request, ResponseBody,
    RoutineDraft, RoutineRequest, RoutineSchedule, RunOutcome, SecretText, TriggerListing,
    TriggerRefusal, TriggerReply, TriggerRequest, WhenMissed,
};
use phoenix_store::{DatabaseKey, KEY_LEN, SecretVault, Store, StoreError};
use phoenixd::{CoreService, Role, Service, Workspace};
use std::collections::BTreeMap;
use std::io::{Read, Write};
use std::net::TcpStream;
use std::sync::{Arc, Mutex};
use std::time::Duration;

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

struct NoAgents;

struct NoAgent;

impl AgentSession for NoAgent {
    async fn send_user_message(&mut self, _: &str) -> Result<(), String> {
        Ok(())
    }

    async fn next_output(&mut self) -> Option<AgentOutput> {
        None
    }

    async fn stop(&mut self) {}

    fn process_id(&self) -> Option<u32> {
        None
    }

    fn suspend(&mut self) -> Result<(), String> {
        Ok(())
    }

    fn resume(&mut self) -> Result<(), String> {
        Ok(())
    }

    fn suspension_limit(&self) -> Option<Duration> {
        None
    }
}

impl AgentLauncher for NoAgents {
    type Session = NoAgent;

    async fn status(&self) -> Vec<AgentReport> {
        Vec::new()
    }

    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        Err(ModelsError::NoAnswer)
    }

    async fn launch(&self, _: &LaunchRequest) -> Result<NoAgent, AgentState> {
        Err(AgentState::CliMissing)
    }
}

#[derive(Default)]
struct MemoryVault(Mutex<BTreeMap<String, SecretText>>);

impl SecretVault for MemoryVault {
    fn save(&self, name: &str, value: &SecretText) -> Result<(), StoreError> {
        self.0
            .lock()
            .unwrap()
            .insert(name.to_owned(), value.clone());
        Ok(())
    }

    fn load(&self, name: &str) -> Result<Option<SecretText>, StoreError> {
        Ok(self.0.lock().unwrap().get(name).cloned())
    }

    fn remove(&self, name: &str) -> Result<(), StoreError> {
        self.0.lock().unwrap().remove(name);
        Ok(())
    }
}

struct Bench {
    core: Arc<Core<NoAgents>>,
    service: CoreService<NoAgents>,
}

impl Bench {
    /// With one routine, which is on, picked for the webhook.
    async fn new(name: &str) -> Self {
        let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("kapi-{name}"));
        let key = DatabaseKey::from_bytes(&[3; KEY_LEN]).expect("valid length");
        let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
        let core = Core::new(NoAgents, Recorder::new(store), NoSleepControl)
            .keeping_values_in(MemoryVault::default());
        let core = Arc::new(core);
        let history = ClaudeHistory::new(dir.join("history"));
        let workspace = Arc::new(Workspace::new(dir.join("worktrees")));
        let service = CoreService::new(Arc::clone(&core), history, workspace)
            .with_webhook(&[0])
            .await;
        let bench = Self { core, service };
        let routines = bench.core.routines();
        routines
            .add(RoutineDraft {
                name: "Gece testleri".to_owned(),
                project: dir.display().to_string(),
                agent: AgentKind::Claude,
                model: None,
                definition_id: None,
                task: "Testleri çalıştır.".to_owned(),
                recipe: None,
                schedule: RoutineSchedule::Every { minutes: 360 },
                hours: None,
                outside_hours: OutsideHours::Skip,
                when_missed: WhenMissed::Skip,
                rules: Vec::new(),
                refuses_unnamed: false,
                beyond_rules: false,
                in_project: false,
                spending_limit_micro_usd: Some(1_000_000),
            })
            .expect("it is kept");
        let id = bench.routine();
        routines.switch(&id, true).expect("it is on");
        bench
            .asks(TriggerRequest::PickRoutine { routine_id: id })
            .await;
        bench
    }

    fn routine(&self) -> String {
        self.core.routines().listing().routines[0].id.clone()
    }

    async fn reply(&self, request: TriggerRequest) -> TriggerReply {
        let request = Request::Triggers { request };
        match self.service.call(Role::Client, request).await {
            Ok(ResponseBody::Triggers { reply }) => reply,
            other => panic!("{other:?}"),
        }
    }

    async fn asks(&self, request: TriggerRequest) -> TriggerListing {
        match self.reply(request).await {
            TriggerReply::Listing { listing } => listing,
            other => panic!("{other:?}"),
        }
    }

    async fn opened(&self) -> Door {
        let listing = self.asks(TriggerRequest::SwitchWebhook { on: true }).await;
        let address = listing.webhook.address.expect("it listens");
        let address = address.strip_suffix("/rutin").expect("its path").to_owned();
        // A request holds only from the first whole second after the start.
        tokio::time::sleep(Duration::from_millis(1_100)).await;
        Door {
            address,
            key: self.core.triggers().key().expect("there is a key"),
        }
    }

    fn runs(&self) -> usize {
        self.core.routines().listing().runs.len()
    }
}

struct Door {
    address: String,
    key: SecretText,
}

impl Door {
    fn signed(&self, time: u64, nonce: &str, body: &str) -> String {
        let time = time.to_string();
        let signature = signature(&self.key, &time, nonce, body.as_bytes());
        format!(
            "X-Phoenix-Time: {time}\r\nX-Phoenix-Nonce: {nonce}\r\n\
             X-Phoenix-Signature: {signature}\r\n"
        )
    }

    fn send(&self, first: &str, headers: &str, body: &str) -> String {
        let host = &self.address;
        let length = body.len();
        self.send_raw(&format!(
            "{first} HTTP/1.1\r\nHost: {host}\r\n{headers}Content-Length: {length}\r\n\r\n{body}"
        ))
    }

    fn send_raw(&self, request: &str) -> String {
        let mut stream = TcpStream::connect(&self.address).expect("it listens");
        stream
            .set_read_timeout(Some(Duration::from_secs(20)))
            .expect("a limit");
        stream.write_all(request.as_bytes()).expect("sent");
        let mut answer = String::new();
        let _ = stream.read_to_string(&mut answer);
        answer
    }

    fn post(&self, nonce: &str, body: &str) -> String {
        self.send("POST /rutin", &self.signed(now(), nonce, body), body)
    }
}

fn now() -> u64 {
    now_ms() / 1_000
}

fn says(answer: &str, status: &str, word: &str) {
    assert!(
        answer.starts_with(&format!("HTTP/1.1 {status}")) && answer.contains(word),
        "{answer}"
    );
}

#[tokio::test(flavor = "multi_thread")]
async fn signed_request_starts_the_routine_once() {
    let bench = Bench::new("bir").await;
    let door = bench.opened().await;

    says(
        &door.post("nonce-of-the-first-1", "derleme bitti"),
        "202",
        "\"run\"",
    );

    assert_eq!(bench.runs(), 1);
    let start = bench.core.routines().due().expect("read").remove(0);
    assert_eq!(start.data.as_deref(), Some("derleme bitti"));
    let run = &bench.core.routines().listing().runs[0];
    assert_eq!(run.outcome, RunOutcome::Running);
    says(
        &door.post("nonce-of-the-first-1", "derleme bitti"),
        "401",
        "repeated",
    );
    says(
        &door.post("nonce-of-the-second", ""),
        "409",
        "still_running",
    );
    assert_eq!(bench.runs(), 1);
}

#[tokio::test(flavor = "multi_thread")]
async fn request_that_is_not_the_key_holders_starts_nothing() {
    let bench = Bench::new("red").await;
    let door = bench.opened().await;
    let post = "POST /rutin";
    let good = |nonce: &str| door.signed(now(), nonce, "veri");

    says(&door.send(post, "", "veri"), "401", "unsigned");
    let of_another = good("nonce-of-another-body");
    says(&door.send(post, &of_another, "başka"), "401", "unsigned");
    let old = door.signed(now() - 301, "nonce-of-another-day", "veri");
    says(&door.send(post, &old, "veri"), "401", "stale");
    for line in [
        "Origin: https://evil.example",
        "Referer: http://127.0.0.1/",
        "Sec-Fetch-Site: cross-site",
    ] {
        let headers = format!("{}{line}\r\n", good("nonce-of-a-web-page"));
        says(&door.send(post, &headers, "veri"), "403", "forbidden");
    }
    let signed = good("nonce-of-another-host");
    let rebound = format!(
        "POST /rutin HTTP/1.1\r\nHost: evil.example\r\n{signed}Content-Length: 4\r\n\r\nveri"
    );
    says(&door.send_raw(&rebound), "403", "forbidden");
    let signed = good("nonce-of-another-path");
    says(&door.send("POST /", &signed, "veri"), "404", "not_found");
    says(
        &door.send("GET /rutin", &signed, "veri"),
        "405",
        "only_post",
    );
    let large = "a".repeat(64 * 1024 + 1);
    says(&door.send(post, &signed, &large), "413", "too_large");
    let host = &door.address;
    let more = format!(
        "POST /rutin HTTP/1.1\r\nHost: {host}\r\n{signed}Content-Length: 4\r\n\r\nveri fazlası"
    );
    says(&door.send_raw(&more), "400", "bad_request");
    let binary = door.signed(now(), "nonce-of-no-text-at-all", "a\u{1b}[2J");
    says(
        &door.send(post, &binary, "a\u{1b}[2J"),
        "400",
        "bad_request",
    );

    assert_eq!(bench.runs(), 0);
    says(
        &door.post("nonce-of-the-good-one", "veri"),
        "202",
        "\"run\"",
    );
}

#[tokio::test(flavor = "multi_thread")]
async fn door_is_closed_until_the_user_opens_it_and_after_they_close_it() {
    let bench = Bench::new("kapali").await;
    assert_eq!(bench.asks(TriggerRequest::Look).await.webhook.address, None);
    let door = bench.opened().await;
    let old_key = door.post("nonce-of-the-old-key", "");
    says(&old_key, "202", "\"run\"");

    bench.asks(TriggerRequest::MakeKey).await;
    says(&door.post("nonce-of-the-old-key-2", ""), "401", "unsigned");

    // Its routine is gone, so there is nothing to start.
    let id = bench.routine();
    let request = RoutineRequest::Remove { id };
    let removed = Request::Routines { request };
    let removed = bench.service.call(Role::Client, removed).await;
    removed.expect("it is removed");
    let listing = bench.asks(TriggerRequest::Look).await;
    assert!(!listing.webhook.on && listing.webhook.address.is_none());
    assert!(TcpStream::connect(&door.address).is_err());
    let refused = bench
        .reply(TriggerRequest::SwitchWebhook { on: true })
        .await;
    assert_eq!(
        refused,
        TriggerReply::Refused {
            refusal: TriggerRefusal::NoRoutine
        }
    );
}

#[tokio::test(flavor = "multi_thread")]
async fn no_agent_can_ask_for_any_of_it() {
    let bench = Bench::new("rol").await;
    let request = TriggerRequest::CopyKey;
    let asked = Request::Triggers { request };

    assert!(bench.service.call(Role::Broker, asked).await.is_err());
}
