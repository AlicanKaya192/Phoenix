//! T26, an agent a plugin brings: it is there only while its plugin is on, is
//! given nothing of Phoenix's, runs what it asks about only after a yes, and
//! is never held up as one that can be kept to more.
//!
//! The program is a stand-in; what is between it and the user is the
//! product's own.

use phoenix_adapter_acp::AcpSession;
use phoenix_core::{
    AgentLauncher, Core, CoreError, KeepAwake, LaunchRequest, Launchers, ModelsError, NewSession,
    PermissionSettings, Recorder,
};
use phoenix_permission::ShellMode;
use phoenix_protocol::{
    AgentKind, AgentModel, AgentPermissions, AgentReport, AgentState, Decision, Delivery, Event,
    EventKind, PluginReply, PluginRequest, SecretText,
};
use phoenix_store::{DatabaseKey, KEY_LEN, SecretVault, Store, StoreError};
use phoenixd::tend_plugins;
use serde_json::{Value, json};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::sync::broadcast;

const AGENT: &str = env!("CARGO_BIN_EXE_guvenlik-sahte-ajan");
const LIMIT: Duration = Duration::from_secs(30);
const ID: &str = "ornek-ajan";
const VALUE: &str = "phx-gizli-deger-4711";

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

/// None of the agents Phoenix knows itself is installed.
struct Nobody;

impl AgentLauncher for Nobody {
    type Session = AcpSession;

    async fn status(&self) -> Vec<AgentReport> {
        Vec::new()
    }

    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        Err(ModelsError::NoAnswer)
    }

    async fn launch(&self, _: &LaunchRequest) -> Result<AcpSession, AgentState> {
        Err(AgentState::CliMissing)
    }
}

type Phoenix = Core<Launchers<Nobody, Nobody, Nobody>>;

struct Rig {
    core: Arc<Phoenix>,
    events: broadcast::Receiver<Event>,
    dir: PathBuf,
}

fn rig(name: &str) -> Rig {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("t26-{name}"));
    let key = DatabaseKey::from_bytes(&[3; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let launchers = Launchers {
        claude: Nobody,
        codex: Nobody,
        gemini: Nobody,
    };
    let core = Core::new(launchers, Recorder::new(store), NoSleepControl)
        .with_plugins(dir.join("eklentiler"))
        .keeping_values_in(MemoryVault::default());
    let core = Arc::new(core);
    tokio::spawn(tend_plugins(Arc::clone(&core), core.subscribe()));
    fs::create_dir_all(dir.join("proje")).expect("made");
    Rig {
        events: core.subscribe(),
        core,
        dir,
    }
}

impl Rig {
    fn ask(&self, request: PluginRequest) -> PluginReply {
        let reply = self.core.answer_about_plugins(request);
        reply.expect("the store works")
    }

    fn log(&self) -> PathBuf {
        self.dir.join("ajan.jsonl")
    }

    fn logged(&self) -> Vec<Value> {
        let text = fs::read_to_string(self.log()).unwrap_or_default();
        let lines = text.lines().map(serde_json::from_str);
        lines.collect::<Result<_, _>>().expect("whole lines")
    }

    /// Takes the plugin in and switches it on.
    async fn install(&self, abilities: &[&str]) {
        let source = self.dir.join("kaynak");
        fs::create_dir_all(&source).expect("made");
        let program = format!("ajan{}", std::env::consts::EXE_SUFFIX);
        fs::copy(AGENT, source.join(&program)).expect("copied");
        let mut args = vec![self.log().display().to_string()];
        args.extend(abilities.iter().map(|it| (*it).to_owned()));
        let manifest = json!({
            "schema": 1,
            "id": ID,
            "name": "Örnek ajan",
            "version": "0.1.0",
            "agent": { "command": program, "args": args },
            "secrets": ["PAROLA"],
        });
        fs::write(source.join("phoenix-eklenti.json"), manifest.to_string()).expect("written");
        let folder = source.display().to_string();
        let look = PluginRequest::LookAt {
            folder: folder.clone(),
        };
        let PluginReply::Offer { offer } = self.ask(look) else {
            panic!("it is a plugin");
        };
        assert!(offer.about.agent.is_some(), "the user sees what it brings");
        let fingerprint = offer.fingerprint;
        self.ask(PluginRequest::Install {
            folder,
            fingerprint: fingerprint.clone(),
        });
        self.ask(PluginRequest::SetValue {
            id: ID.to_owned(),
            name: "PAROLA".to_owned(),
            value: SecretText(VALUE.to_owned()),
        });
        assert!(self.offered().await.is_empty(), "it comes switched off");
        self.ask(PluginRequest::SwitchOn {
            id: ID.to_owned(),
            fingerprint,
            may_read: false,
            may_write: false,
        });
    }

    async fn offered(&self) -> Vec<String> {
        let models = self.core.models(AgentKind::Plugin).await;
        let models = models.expect("Phoenix has the list itself");
        models.into_iter().map(|model| model.id).collect()
    }

    fn start(&self, prompt: &str) -> NewSession {
        NewSession {
            agent: AgentKind::Plugin,
            cwd: self.dir.join("proje"),
            prompt: prompt.to_owned(),
            model: Some(ID.to_owned()),
            definition_id: None,
        }
    }

    async fn next(&mut self, wanted: impl Fn(&EventKind) -> bool) -> Event {
        let looking = async {
            loop {
                let event = self.events.recv().await.expect("Phoenix is open");
                if wanted(&event.kind) {
                    return event;
                }
            }
        };
        let found = tokio::time::timeout(LIMIT, looking).await;
        found.expect("it comes in time")
    }

    async fn says(&mut self) -> String {
        let said = self
            .next(|kind| matches!(kind, EventKind::AssistantText { .. }))
            .await;
        match said.kind {
            EventKind::AssistantText { text } => text,
            _ => unreachable!("only words are looked for"),
        }
    }
}

fn is_finished(kind: &EventKind) -> bool {
    matches!(kind, EventKind::TurnFinished { .. })
}

#[tokio::test]
async fn agent_works_in_the_project_and_is_given_nothing_of_phoenix() {
    let mut rig = rig("verilen");
    rig.install(&[]).await;
    assert_eq!(rig.offered().await, [ID]);

    let started = rig.core.start_session(rig.start("merhaba")).await;
    started.expect("it starts");
    assert_eq!(rig.says().await, "merhaba");

    let log = rig.logged();
    let folder = PathBuf::from(log[0]["started"].as_str().expect("a folder"));
    let canonical = |path: PathBuf| path.canonicalize().expect("it is there");
    assert_eq!(canonical(folder), canonical(rig.dir.join("proje")));
    assert_eq!(log[0]["value"], VALUE);
    assert_eq!(log[0]["phoenix_variables"], json!([]));
    let opened = log.iter().find(|it| it["told"]["method"] == "session/new");
    let servers = &opened.expect("a session")["told"]["params"]["mcpServers"];
    assert_eq!(*servers, json!([]), "no tool it could call unasked");
    rig.core.stop_all_sessions().await;
}

#[tokio::test]
async fn command_it_asks_about_waits_for_the_user() {
    let mut rig = rig("sorar");
    rig.install(&[]).await;
    let session = rig.core.start_session(rig.start("asks rm a.txt")).await;
    let session = session.expect("it starts");

    let card = rig
        .next(|kind| matches!(kind, EventKind::PermissionRequested { fingerprint, .. } if !fingerprint.is_empty()))
        .await;
    let EventKind::PermissionRequested {
        request_id,
        fingerprint,
        input,
        ..
    } = card.kind
    else {
        unreachable!("only a card is looked for");
    };
    assert_eq!(input["command"], "rm a.txt");
    let decide = |decision| {
        rig.core
            .answer_permission(&request_id, &fingerprint, decision)
    };
    decide(Decision::Deny).expect("it waits");
    assert_eq!(rig.says().await, "refused");
    rig.next(is_finished).await;

    // What the user allows always is allowed here too, once it asks.
    rig.core.set_permission_settings(PermissionSettings {
        shell_mode: ShellMode::NeverAsk,
        ..PermissionSettings::default()
    });
    let again = "asks git status".to_owned();
    let sent = rig
        .core
        .send_message(&session, again, Delivery::Queue)
        .await;
    sent.expect("it is taken");
    assert_eq!(rig.says().await, "allowed");
    rig.core.stop_all_sessions().await;
}

#[tokio::test]
async fn what_it_does_unasked_is_shown_and_it_is_not_run_where_that_must_not_be() {
    let mut rig = rig("sormaz");
    rig.install(&[]).await;
    let started = rig.core.start_session(rig.start("runs git push")).await;
    started.expect("it starts");
    let shown = rig
        .next(|kind| matches!(kind, EventKind::ToolStarted { .. }))
        .await;
    let EventKind::ToolStarted { input, .. } = shown.kind else {
        unreachable!("only a tool is looked for");
    };
    assert_eq!(input["command"], "git push");
    rig.core.stop_all_sessions().await;

    // A chat without a project is kept in its folder, which it cannot be.
    let refused = rig.core.start_scratch_session(rig.start("merhaba")).await;
    assert!(matches!(refused, Err(CoreError::PermissionNotEnforceable)));
    let few = AgentPermissions {
        run_commands: false,
        ..AgentPermissions::ALL
    };
    assert!(!phoenix_permission::can_enforce(AgentKind::Plugin, few));
}

#[tokio::test]
async fn it_goes_with_its_plugin() {
    let mut rig = rig("kapanir");
    rig.install(&["goes-on"]).await;
    let session = rig.core.start_session(rig.start("merhaba")).await;
    let session = session.expect("it starts");
    rig.next(is_finished).await;

    let other = Some("baska-ajan".to_owned());
    let refused = rig.core.change_model(&session, other, None).await;
    assert!(matches!(refused, Err(CoreError::InvalidModel)));

    rig.ask(PluginRequest::SwitchOff { id: ID.to_owned() });

    let ended = rig
        .next(|kind| matches!(kind, EventKind::SessionEnded { .. }))
        .await;
    assert_eq!(ended.session_id, session);
    assert!(rig.offered().await.is_empty());
    assert_eq!(rig.core.agent_status().await, []);
    let send = async |text: &str| {
        let words = text.to_owned();
        rig.core
            .send_message(&session, words, Delivery::Queue)
            .await
    };
    let refused = send("orada mısın").await;
    assert!(matches!(refused, Err(CoreError::PluginAgentUnavailable)));

    let fingerprint = rig.core.plugins().list().remove(0).fingerprint;
    rig.ask(PluginRequest::SwitchOn {
        id: ID.to_owned(),
        fingerprint,
        may_read: false,
        may_write: false,
    });
    send("yine").await.expect("the chat goes on");
    assert_eq!(rig.says().await, "yine");
    let log = rig.logged();
    assert!(log.iter().any(|it| it["told"]["method"] == "session/load"));
    rig.core.stop_all_sessions().await;
}
