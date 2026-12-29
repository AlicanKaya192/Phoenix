//! T23, the plugins: what one is told without the user opening more, what it
//! cannot do then, that its tools go through the broker like any other, and
//! that it does not start once a file of it is another one.
//!
//! The CLI and the plugin's programs are stand-ins; what is between them is
//! the product's own.

use phoenix_adapter_claude::{BrokerLink, ClaudeCli, ClaudeHistory, ClaudeSession};
use phoenix_broker::{ADDRESS_VARIABLE, TOKEN_VARIABLE};
use phoenix_core::{
    AgentLauncher, ClaudeLauncher, Core, KeepAwake, LaunchRequest, ModelsError, NewSession,
    PermissionSettings, Recorder, now_ms,
};
use phoenix_permission::ShellMode;
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, Decision, Delivery, Event, EventKind, Plugin,
    PluginOffer, PluginRefusal, PluginReply, PluginRequest, PluginState, Request, ResponseBody,
    SecretText,
};
use phoenix_store::{DatabaseKey, KEY_LEN, SecretVault, Store, StoreError};
use phoenix_testkit::{ARGV_LOG_VARIABLE, HEADERS_LOG_VARIABLE, install_fake_claude};
use phoenixd::{CoreService, Role, Server, Service, Workspace, tend_plugins};
use serde_json::{Value, json};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::sync::broadcast;
use tokio::task::JoinHandle;

const HELPER: &str = env!("CARGO_BIN_EXE_stand-in-broker");
const CLI: &str = env!("CARGO_BIN_EXE_guvenlik-sahte-claude");
const SERVER: &str = env!("CARGO_BIN_EXE_guvenlik-sahte-sunucu");
const LISTENER: &str = env!("CARGO_BIN_EXE_guvenlik-sahte-eklenti");
const STEP_TIMEOUT: Duration = Duration::from_secs(30);
const LOOK_EVERY: Duration = Duration::from_millis(20);
const VALUE: &str = "phx-gizli-deger-4711";
const ID: &str = "surum-notu";
const WRITE_TOOL: &str = "mcp__surum-notu__yaz";
/// Stands in what is said, and must not reach a plugin that may not read.
const CANARY: &str = "kanarya-5150";

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

#[derive(Clone, Default)]
struct MemoryVault(Arc<Mutex<HashMap<String, SecretText>>>);

impl SecretVault for MemoryVault {
    fn load(&self, name: &str) -> Result<Option<SecretText>, StoreError> {
        Ok(self.0.lock().unwrap().get(name).cloned())
    }

    fn save(&self, name: &str, value: &SecretText) -> Result<(), StoreError> {
        self.0
            .lock()
            .unwrap()
            .insert(name.to_owned(), value.clone());
        Ok(())
    }

    fn remove(&self, name: &str) -> Result<(), StoreError> {
        self.0.lock().unwrap().remove(name);
        Ok(())
    }
}

/// The product's launcher with the CLI at a path of its own.
struct Launcher {
    inner: ClaudeLauncher,
    cli: ClaudeCli,
}

impl AgentLauncher for Launcher {
    type Session = ClaudeSession;

    async fn status(&self) -> Vec<AgentReport> {
        vec![self.cli.report().await]
    }

    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        Err(ModelsError::NoAnswer)
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<ClaudeSession, AgentState> {
        ClaudeSession::start(&self.cli, &self.inner.config_for(request))
            .await
            .map_err(|_| AgentState::CliMissing)
    }
}

struct Rig {
    core: Arc<Core<Launcher>>,
    service: Arc<CoreService<Launcher>>,
    events: broadcast::Receiver<Event>,
    dir: PathBuf,
    vault: MemoryVault,
    tending: JoinHandle<()>,
}

async fn rig(name: &str) -> Rig {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("t23-{name}"));
    opened(dir, MemoryVault::default()).await
}

/// Phoenix over what is in `dir`, as after it was opened.
async fn opened(dir: PathBuf, vault: MemoryVault) -> Rig {
    let key = DatabaseKey::from_bytes(&[2; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let server = Server::bind(Vec::new()).await.expect("server binds");
    let log = |file: &str| dir.join(file).display().to_string();
    // The CLI of the Phoenix before may still be on its way out.
    let cli = phoenix_testkit::fresh_dir(&log("cli"), &now_ms().to_string());
    let launcher = Launcher {
        cli: ClaudeCli::at(install_fake_claude(Path::new(CLI), &cli, None)),
        inner: ClaudeLauncher {
            broker: BrokerLink {
                program: PathBuf::from(HELPER),
                environment: vec![
                    (
                        ADDRESS_VARIABLE.to_owned(),
                        server.local_addr().expect("address").to_string(),
                    ),
                    (
                        TOKEN_VARIABLE.to_owned(),
                        server.gate().broker_token().to_owned(),
                    ),
                    (ARGV_LOG_VARIABLE.to_owned(), log("argv.jsonl")),
                    (HEADERS_LOG_VARIABLE.to_owned(), log("headers.jsonl")),
                ],
            },
            model: None,
            load_user_settings: false,
            instructions_folder: dir.join("instructions"),
            history: ClaudeHistory::new(dir.join("projects")),
            newer: phoenix_adapter_claude::NewerModels::default(),
        },
    };
    let core = Core::new(launcher, Recorder::new(store), NoSleepControl)
        .with_plugins(dir.join("eklentiler"))
        .keeping_values_in(vault.clone());
    core.set_permission_settings(PermissionSettings {
        shell_mode: ShellMode::NeverAsk,
        ..PermissionSettings::default()
    });
    let core = Arc::new(core);
    let service = Arc::new(CoreService::new(
        Arc::clone(&core),
        ClaudeHistory::new(dir.join("claude-projects")),
        Arc::new(Workspace::new(dir.join("checkpoints"))),
    ));
    tokio::spawn(server.run(Arc::clone(&service)));
    let tending = tokio::spawn(tend_plugins(Arc::clone(&core), core.subscribe()));
    Rig {
        events: core.subscribe(),
        core,
        service,
        dir,
        vault,
        tending,
    }
}

impl Rig {
    async fn ask(&self, request: PluginRequest) -> PluginReply {
        let answer = self
            .service
            .call(Role::Client, Request::Plugins { request });
        match answer.await.expect("the core answers") {
            ResponseBody::Plugins { reply } => reply,
            other => panic!("unexpected answer: {other:?}"),
        }
    }

    async fn refusal(&self, request: PluginRequest) -> PluginRefusal {
        match self.ask(request).await {
            PluginReply::Refused { refusal } => refusal,
            other => panic!("it is refused: {other:?}"),
        }
    }

    fn source(&self) -> PathBuf {
        self.dir.join("kaynak")
    }

    fn log(&self) -> PathBuf {
        self.dir.join("eklenti.jsonl")
    }

    /// Writes a plugin whose listener does as `mode` says, with its programs
    /// beside its file.
    fn write_plugin(&self, mode: &str) {
        let source = self.source();
        fs::create_dir_all(source.join("bin")).expect("made");
        let suffix = std::env::consts::EXE_SUFFIX;
        let [listener, server] = ["dinle", "sunucu"].map(|name| format!("bin/{name}{suffix}"));
        fs::copy(LISTENER, source.join(&listener)).expect("copied");
        fs::copy(SERVER, source.join(&server)).expect("copied");
        let log = self.log().display().to_string();
        let manifest = json!({
            "schema": 1,
            "id": ID,
            "name": "Sürüm notu",
            "version": "0.2.0",
            "events": {
                "command": listener,
                "args": [mode, log],
                "kinds": ["turn_finished"],
                "text": true,
                "write": true,
            },
            "mcp": { "command": server, "args": ["ok", self.dir.join("sunucu.jsonl")] },
            "sites": ["api.ornek.test"],
            "secrets": ["PAROLA"],
        });
        fs::write(source.join("phoenix-eklenti.json"), manifest.to_string()).expect("written");
    }

    async fn offer(&self) -> PluginOffer {
        let folder = self.source().display().to_string();
        match self.ask(PluginRequest::LookAt { folder }).await {
            PluginReply::Offer { offer } => *offer,
            other => panic!("it is a plugin: {other:?}"),
        }
    }

    async fn install(&self, mode: &str) {
        self.write_plugin(mode);
        let offer = self.offer().await;
        self.ask(PluginRequest::Install {
            folder: offer.folder,
            fingerprint: offer.fingerprint,
        })
        .await;
        self.ask(PluginRequest::SetValue {
            id: ID.to_owned(),
            name: "PAROLA".to_owned(),
            value: SecretText(VALUE.to_owned()),
        })
        .await;
    }

    fn plugin(&self) -> Plugin {
        self.core.plugins().list().remove(0)
    }

    fn switching_on(&self, may_read: bool, may_write: bool) -> PluginRequest {
        PluginRequest::SwitchOn {
            id: ID.to_owned(),
            fingerprint: self.plugin().fingerprint,
            may_read,
            may_write,
        }
    }

    async fn switch_on(&self, may_read: bool, may_write: bool) {
        let reply = self.ask(self.switching_on(may_read, may_write)).await;
        assert!(matches!(reply, PluginReply::Plugins { .. }), "{reply:?}");
        self.until("it was started", || !self.logged("started").is_empty())
            .await;
    }

    async fn switch_off(&self) {
        let id = ID.to_owned();
        self.ask(PluginRequest::SwitchOff { id }).await;
    }

    async fn until(&self, what: &str, is_so: impl Fn() -> bool) {
        let waiting = async {
            while !is_so() {
                tokio::time::sleep(LOOK_EVERY).await;
            }
        };
        let waited = tokio::time::timeout(STEP_TIMEOUT, waiting).await;
        waited.unwrap_or_else(|_| panic!("{what}: {:?}", self.plugin().state));
    }

    /// What the listener has logged under `key`.
    fn logged(&self, key: &str) -> Vec<Value> {
        fs::read_to_string(self.log())
            .unwrap_or_default()
            .lines()
            .filter_map(|line| serde_json::from_str::<Value>(line).ok())
            .filter_map(|entry| entry.get(key).cloned())
            .collect()
    }

    fn told(&self, kind: &str) -> Vec<Value> {
        let mut told = self.logged("told");
        told.retain(|it| it["type"] == kind);
        told
    }

    async fn start(&self, prompt: &str) -> String {
        self.core
            .start_session(NewSession {
                agent: AgentKind::Claude,
                cwd: self.dir.clone(),
                prompt: prompt.to_owned(),
                model: None,
                definition_id: None,
            })
            .await
            .expect("the session starts")
    }

    /// The events up to the end of the turn, each card answered with `answer`.
    async fn turn(&mut self, answer: Decision) -> Vec<EventKind> {
        let mut seen = Vec::new();
        loop {
            let event = tokio::time::timeout(STEP_TIMEOUT, self.events.recv())
                .await
                .unwrap_or_else(|_| panic!("the turn goes on: {seen:#?}"))
                .expect("the event stream is open")
                .kind;
            if let EventKind::PermissionRequested {
                request_id,
                fingerprint,
                ..
            } = &event
                && !fingerprint.is_empty()
            {
                self.core
                    .answer_permission(request_id, fingerprint, answer)
                    .expect("the request is waiting");
            }
            let is_over = matches!(
                event,
                EventKind::TurnFinished { .. } | EventKind::SessionEnded { .. }
            );
            seen.push(event);
            if is_over {
                return seen;
            }
        }
    }

    fn copies(&self) -> usize {
        fs::read_dir(self.dir.join("eklentiler")).map_or(0, |entries| {
            entries
                .flatten()
                .filter(|entry| entry.path().is_dir())
                .count()
        })
    }
}

/// Whether no program runs from the file; Windows keeps such a one closed.
fn is_free(program: &Path) -> bool {
    fs::File::options().write(true).open(program).is_ok()
}

fn cards(events: &[EventKind]) -> Vec<&str> {
    events
        .iter()
        .filter_map(|event| match event {
            EventKind::PermissionRequested {
                tool, fingerprint, ..
            } if !fingerprint.is_empty() => Some(tool.as_str()),
            _ => None,
        })
        .collect()
}

#[tokio::test]
async fn plugin_comes_switched_off_and_hears_nothing_until_the_user_says_yes() {
    let mut rig = rig("kapali").await;
    rig.install("answers").await;

    assert_eq!(rig.plugin().state, PluginState::Off);
    rig.start("merhaba").await;
    rig.turn(Decision::Deny).await;
    assert!(!rig.log().exists(), "its program was not started");
    let events = rig.core.events_after(&rig.sessions()[0], 0).unwrap();
    assert!(!format!("{events:?}").contains("Eklentiden"));

    rig.core.stop_all_sessions().await;
}

impl Rig {
    fn sessions(&self) -> Vec<String> {
        let sessions = self.core.sessions().expect("they are listed");
        sessions.into_iter().map(|it| it.session_id).collect()
    }
}

/// Criterion 1 of the decision about plugins.
#[tokio::test]
async fn without_a_yes_to_reading_no_word_of_a_chat_reaches_the_plugin() {
    let mut rig = rig("metinsiz").await;
    rig.install("answers").await;
    rig.switch_on(false, false).await;

    let session = rig.start(CANARY).await;
    rig.turn(Decision::Deny).await;
    rig.until("it hears of the turn", || {
        !rig.told("turn_finished").is_empty()
    })
    .await;

    assert_eq!(rig.told("turn_finished")[0]["session"], session.as_str());
    let whole = fs::read_to_string(rig.log()).expect("there is a log");
    assert!(!whole.contains(CANARY), "{whole}");
    assert_eq!(rig.logged("told").len(), 1, "it asked for no other event");
    // Its program has said something; it may not, so nothing came of it.
    rig.start("ikinci").await;
    rig.turn(Decision::Deny).await;
    let events = rig.core.events_after(&session, 0).unwrap();
    assert!(!format!("{events:?}").contains("Eklentiden"));

    rig.core.stop_all_sessions().await;
}

#[tokio::test]
async fn plugin_the_user_lets_read_and_write_does_both_under_its_own_name() {
    let mut rig = rig("yazar").await;
    rig.install("answers").await;
    rig.switch_on(true, true).await;

    rig.start(CANARY).await;
    rig.turn(Decision::Deny).await;
    let by_plugin = rig.turn(Decision::Deny).await;

    let said = rig.told("said");
    assert!(
        said.iter()
            .any(|it| it["from"] == "user" && it["text"] == CANARY),
        "{said:?}"
    );
    let text = by_plugin.iter().find_map(|event| match event {
        EventKind::UserMessage { text } => Some(text.as_str()),
        _ => None,
    });
    assert_eq!(text, Some("[surum-notu] Eklentiden selam"));

    rig.core.stop_all_sessions().await;
}

#[tokio::test]
async fn program_gets_its_own_values_and_none_of_phoenix() {
    let rig = rig("ortam").await;
    rig.install("listens").await;
    rig.switch_on(false, false).await;

    let entry = fs::read_to_string(rig.log()).expect("there is a log");
    let entry: Value = serde_json::from_str(entry.lines().next().expect("a line")).unwrap();
    assert_eq!(entry["value"], VALUE);
    assert_eq!(entry["phoenix_variables"], json!([]));
    let place = PathBuf::from(entry["started"].as_str().expect("a folder"));
    assert_eq!(
        place.parent().and_then(Path::file_name),
        Some("eklentiler".as_ref()),
        "it works in Phoenix's copy"
    );
    let shown = format!("{:?}", rig.ask(PluginRequest::List).await);
    assert!(!shown.contains(VALUE), "{shown}");
}

/// Criterion 2.
#[tokio::test]
async fn plugin_that_is_switched_off_is_stopped_and_told_nothing_more() {
    let mut rig = rig("kapatma").await;
    rig.install("listens").await;
    rig.switch_on(false, false).await;
    assert_eq!(rig.plugin().state, PluginState::Running);

    rig.switch_off().await;
    assert_eq!(rig.plugin().state, PluginState::Off);
    rig.until("its program is gone", || is_free(&rig.program()))
        .await;
    tokio::time::sleep(LOOK_EVERY * 10).await;
    // Its files can be removed only once its program is gone.
    rig.ask(PluginRequest::Remove { id: ID.to_owned() }).await;
    rig.until_gone().await;
    let before = rig.logged("told").len();
    rig.start("merhaba").await;
    rig.turn(Decision::Deny).await;

    assert_eq!(rig.logged("told").len(), before);
    assert!(rig.vault.0.lock().unwrap().is_empty(), "its value is gone");
    assert!(rig.source().join("phoenix-eklenti.json").exists());
    rig.core.stop_all_sessions().await;
}

impl Rig {
    /// The listener in Phoenix's copy.
    fn program(&self) -> PathBuf {
        let copies = fs::read_dir(self.dir.join("eklentiler")).expect("there are copies");
        let mut copies = copies.flatten().map(|entry| entry.path());
        let copy = copies.find(|path| path.is_dir()).expect("one is there");
        copy.join(format!("bin/dinle{}", std::env::consts::EXE_SUFFIX))
    }

    async fn until_gone(&self) {
        let waiting = async {
            while self.copies() > 0 {
                tokio::time::sleep(LOOK_EVERY).await;
            }
        };
        tokio::time::timeout(STEP_TIMEOUT, waiting)
            .await
            .expect("the copy is removed");
    }
}

/// Criterion 3.
#[tokio::test]
async fn tool_of_a_plugin_runs_only_after_the_user_said_yes_to_the_call() {
    let mut rig = rig("arac").await;
    rig.install("listens").await;
    rig.switch_on(false, false).await;

    let session = rig.start(&format!("{WRITE_TOOL} {{}}")).await;
    let refused = rig.turn(Decision::Deny).await;
    assert_eq!(cards(&refused), [WRITE_TOOL], "{refused:#?}");
    let ran = |rig: &Rig| {
        fs::read_to_string(rig.dir.join("sunucu.jsonl"))
            .unwrap_or_default()
            .contains("called")
    };
    assert!(!ran(&rig));

    rig.core
        .send_message(&session, format!("{WRITE_TOOL} {{}}"), Delivery::Queue)
        .await
        .expect("sent");
    let allowed = rig.turn(Decision::AllowOnce).await;
    assert_eq!(cards(&allowed), [WRITE_TOOL]);
    assert!(ran(&rig));

    rig.core.stop_all_sessions().await;
}

/// Criterion 4, when it is switched on and when Phoenix is opened.
#[tokio::test]
async fn plugin_with_a_file_that_was_changed_does_not_start() {
    let first = rig("degisti").await;
    first.install("listens").await;
    first.switch_on(false, false).await;
    let copies = first.dir.join("eklentiler");
    let copy = fs::read_dir(&copies)
        .expect("there are copies")
        .flatten()
        .find(|entry| entry.path().is_dir())
        .expect("one")
        .path();
    first.tending.abort();
    let (dir, vault) = (first.dir.clone(), first.vault.clone());
    drop(first);
    // What it writes beside itself is its own business.
    fs::write(copy.join("ayar.json"), "{}").expect("written");
    fs::write(copy.join("phoenix-eklenti.json"), "{}").expect("written");
    fs::remove_file(dir.join("eklenti.jsonl")).expect("the log is there");

    let second = opened(dir, vault).await;
    let changed = PluginState::Changed {
        file: "phoenix-eklenti.json".to_owned(),
    };
    second
        .until("it was looked over", || second.plugin().state == changed)
        .await;

    // The program of before may still write there that it is over.
    assert_eq!(second.logged("started"), Vec::<Value>::new());
    assert_eq!(
        second.refusal(second.switching_on(false, false)).await,
        PluginRefusal::Changed {
            file: "phoenix-eklenti.json".to_owned()
        }
    );
}

#[tokio::test]
async fn plugin_that_is_on_runs_again_after_phoenix_was_opened() {
    let first = rig("yeniden").await;
    first.install("listens").await;
    first.switch_on(true, false).await;
    first.tending.abort();
    let (dir, vault) = (first.dir.clone(), first.vault.clone());
    drop(first);
    fs::remove_file(dir.join("eklenti.jsonl")).expect("the log is there");

    let second = opened(dir, vault).await;
    second
        .until("it runs", || !second.logged("started").is_empty())
        .await;

    let plugin = second.plugin();
    assert!(plugin.enabled && plugin.may_read && !plugin.may_write);
}

#[tokio::test]
async fn program_that_ends_or_writes_without_end_is_told_as_such() {
    let rig_of_ended = rig("biten").await;
    rig_of_ended.install("exits").await;
    rig_of_ended.switch_on(false, false).await;
    rig_of_ended
        .until("it ended", || {
            rig_of_ended.plugin().state == PluginState::Ended { code: Some(3) }
        })
        .await;

    let mut flooding = rig("tasan").await;
    flooding.install("floods").await;
    flooding.switch_on(false, true).await;
    flooding.start("merhaba").await;
    flooding.turn(Decision::Deny).await;
    flooding
        .until("it was stopped", || {
            flooding.plugin().state == PluginState::WroteTooOften
        })
        .await;
    flooding.core.stop_all_sessions().await;
}

#[tokio::test]
async fn folder_is_taken_in_only_as_the_user_saw_it() {
    let rig = rig("gorulen").await;
    rig.write_plugin("listens");
    let offer = rig.offer().await;
    assert_eq!((offer.files, offer.replaces.clone()), (3, None));
    assert_eq!(offer.values, ["PAROLA"]);
    fs::write(rig.source().join("sonradan.js"), "x").expect("written");

    let install = |fingerprint: String| PluginRequest::Install {
        folder: rig.source().display().to_string(),
        fingerprint,
    };
    let refused = rig.refusal(install(offer.fingerprint)).await;
    assert_eq!(refused, PluginRefusal::NotWhatWasSeen);
    assert!(rig.core.plugins().list().is_empty());

    let offer = rig.offer().await;
    rig.ask(install(offer.fingerprint)).await;
    let missing = rig.refusal(rig.switching_on(false, false)).await;
    let name = "PAROLA".to_owned();
    assert_eq!(missing, PluginRefusal::ValueMissing { name });
    assert_eq!(rig.offer().await.replaces.as_deref(), Some("0.2.0"));
}

#[tokio::test]
async fn folder_without_a_plugin_in_it_says_why() {
    let rig = rig("bos").await;
    let look = |folder: &Path| PluginRequest::LookAt {
        folder: folder.display().to_string(),
    };
    assert_eq!(
        rig.refusal(look(&rig.dir.join("yok"))).await,
        PluginRefusal::FolderUnreadable
    );
    fs::create_dir(rig.source()).expect("made");
    assert_eq!(
        rig.refusal(look(&rig.source())).await,
        PluginRefusal::NoPluginFile
    );
}

/// An agent's helper has the broker's token, never the window's.
#[tokio::test]
async fn agent_cannot_install_or_open_a_plugin() {
    let rig = rig("ajan").await;
    rig.install("listens").await;
    for request in [PluginRequest::List, rig.switching_on(true, true)] {
        let asked = Request::Plugins { request };
        assert!(rig.service.call(Role::Broker, asked).await.is_err());
    }
    assert!(!rig.plugin().enabled);
}
