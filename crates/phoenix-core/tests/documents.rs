//! Documents beside a chat, with scripted agents: who may write over what, and
//! what the agent is told of the user's own changes.

use phoenix_core::{
    AgentLauncher, AgentOutput, AgentSession, Core, CoreError, KeepAwake, LaunchRequest,
    ModelsError, NewSession, OwnToolCall, Recorder,
};
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, Delivery, DocumentAuthor, DocumentChoices,
    Event, EventKind, LONGEST_DOCUMENT,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenix_testkit::fresh_dir;
use serde_json::{Value, json};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::sync::{mpsc, oneshot};

const STEP_TIMEOUT: Duration = Duration::from_secs(10);

/// What the scripted agents were started with and heard, by session.
#[derive(Default)]
struct Stage {
    launches: Mutex<Vec<LaunchRequest>>,
    feeds: Mutex<HashMap<String, mpsc::UnboundedSender<AgentOutput>>>,
    heard: Mutex<HashMap<String, Vec<String>>>,
}

struct Scripted(Arc<Stage>);

struct ScriptedAgent {
    stage: Arc<Stage>,
    session_id: String,
    outputs: mpsc::UnboundedReceiver<AgentOutput>,
}

impl AgentLauncher for Scripted {
    type Session = ScriptedAgent;

    async fn status(&self) -> Vec<AgentReport> {
        Vec::new()
    }

    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        Err(ModelsError::NoAnswer)
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<ScriptedAgent, AgentState> {
        let (feed, outputs) = mpsc::unbounded_channel();
        let session_id = request.session_id.clone();
        self.0.launches.lock().unwrap().push(request.clone());
        let mut feeds = self.0.feeds.lock().unwrap();
        feeds.insert(session_id.clone(), feed);
        Ok(ScriptedAgent {
            stage: Arc::clone(&self.0),
            session_id,
            outputs,
        })
    }
}

impl AgentSession for ScriptedAgent {
    async fn send_user_message(&mut self, text: &str) -> Result<(), String> {
        let mut heard = self.stage.heard.lock().unwrap();
        heard
            .entry(self.session_id.clone())
            .or_default()
            .push(text.to_owned());
        Ok(())
    }

    async fn next_output(&mut self) -> Option<AgentOutput> {
        self.outputs.recv().await
    }

    async fn stop(&mut self) {
        self.outputs.close();
    }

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

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _: bool) {}
}

struct Rig {
    core: Arc<Core<Scripted>>,
    stage: Arc<Stage>,
    project: PathBuf,
}

fn rig(name: &str) -> Rig {
    let dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("belge-{name}"));
    let project = dir.join("proje");
    for folder in ["proje", "veri", "gecici"] {
        fs::create_dir(dir.join(folder)).expect("the folder is made");
    }
    let key = DatabaseKey::from_bytes(&[7; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("veri/phoenix.db"), &key).expect("store opens");
    let stage = Arc::<Stage>::default();
    let core = Core::new(
        Scripted(Arc::clone(&stage)),
        Recorder::new(store),
        NoSleepControl,
    )
    .protecting(vec![dir.join("veri")])
    .making_scratch_folders_in(dir.join("gecici"));
    let core = Arc::new(core);
    Rig {
        core,
        stage,
        project,
    }
}

fn finished(is_error: bool) -> EventKind {
    EventKind::TurnFinished {
        is_error,
        context: None,
    }
}

impl Rig {
    async fn start(&self, agent: AgentKind) -> String {
        let new = NewSession {
            agent,
            cwd: self.project.clone(),
            prompt: "iki dosya yaz".to_owned(),
            model: Some("bir-model".to_owned()),
            definition_id: None,
        };
        let session = self.core.start_session(new).await.expect("it starts");
        self.announce(&session, agent);
        self.heard(&session, 1).await;
        session
    }

    fn announce(&self, session: &str, agent: AgentKind) {
        self.says(
            session,
            EventKind::SessionStarted {
                agent,
                agent_session_id: Some(format!("kendi-{session}")),
                model: Some("bir-model".to_owned()),
                cli_version: None,
                cwd: self.project.display().to_string(),
            },
        );
    }

    fn feed(&self, session: &str, output: AgentOutput) {
        let feed = self.stage.feeds.lock().unwrap().get(session).cloned();
        feed.expect("the agent runs")
            .send(output)
            .expect("the session listens");
    }

    fn says(&self, session: &str, kind: EventKind) {
        self.feed(session, AgentOutput::Event(kind));
    }

    async fn call(&self, session: &str, tool: &str, input: Value) -> (bool, String) {
        let (reply, answer) = oneshot::channel();
        let call = OwnToolCall::new(tool.to_owned(), input, move |done, text| {
            let _ = reply.send((done, text.to_owned()));
        });
        self.feed(session, AgentOutput::OwnTool(call));
        tokio::time::timeout(STEP_TIMEOUT, answer)
            .await
            .expect("it comes back")
            .expect("it is answered")
    }

    fn versions(&self, session: &str) -> Vec<Version> {
        let events: Vec<Event> = self.core.events_after(session, 0).expect("it is read");
        let versions = events.into_iter().filter_map(|event| match event.kind {
            EventKind::DocumentWritten {
                document_id,
                version,
                title,
                text,
                choices,
                by,
            } => Some(Version {
                id: document_id,
                number: version,
                title,
                text,
                choices,
                by,
            }),
            _ => None,
        });
        versions.collect()
    }

    /// The agent writes a document, and its id is given.
    async fn written(&self, session: &str, text: &str) -> String {
        let input = json!({ "title": "Oyun tasarımı", "text": text });
        let (done, said) = self.call(session, "write_document", input).await;
        assert!(done, "{said}");
        let id = self.versions(session).pop().expect("it is on record").id;
        assert!(said.contains(&id) && said.contains("version 1"), "{said}");
        id
    }

    async fn heard(&self, session: &str, count: usize) -> Vec<String> {
        let heard = || {
            let heard = self.stage.heard.lock().unwrap();
            heard.get(session).cloned().unwrap_or_default()
        };
        let waiting = async {
            while heard().len() < count {
                tokio::time::sleep(Duration::from_millis(5)).await;
            }
        };
        tokio::time::timeout(STEP_TIMEOUT, waiting)
            .await
            .unwrap_or_else(|_| panic!("{count} messages do not come"));
        heard()
    }

    async fn say(&self, session: &str, text: &str, count: usize) -> String {
        self.says(session, finished(false));
        self.core
            .send_message(session, text.to_owned(), Delivery::Queue)
            .await
            .expect("it is sent");
        self.heard(session, count).await.pop().expect("it arrived")
    }
}

struct Version {
    id: String,
    number: u32,
    title: String,
    text: String,
    choices: Vec<DocumentChoices>,
    by: DocumentAuthor,
}

#[tokio::test]
async fn agent_shows_a_document_and_changes_it_whole() {
    let rig = rig("yazar");
    let chat = rig.start(AgentKind::Codex).await;
    let id = rig.written(&chat, "# Aletler").await;

    let choices = json!([{ "column": "Öncelik", "options": ["İlk", "Sonraki"] }]);
    let change = json!({
        "document": id, "title": "Oyun  tasarımı\n2", "text": "# Aletler\n\nMasa", "choices": choices,
    });
    assert!(rig.call(&chat, "write_document", change).await.0);
    // Without choices of its own a version keeps those it had.
    let change = json!({ "document": id, "version": 2, "title": "Son", "text": "Masa" });
    assert!(rig.call(&chat, "write_document", change).await.0);

    let versions = rig.versions(&chat);
    let numbers: Vec<u32> = versions.iter().map(|it| it.number).collect();
    assert_eq!(numbers, [1, 2, 3]);
    assert!(
        versions
            .iter()
            .all(|it| it.id == id && it.by == DocumentAuthor::Agent)
    );
    assert_eq!(versions[1].title, "Oyun tasarımı 2");
    assert_eq!(versions[2].text, "Masa");
    assert_eq!(versions[2].choices, versions[1].choices);
    assert_eq!(versions[2].choices[0].options, ["İlk", "Sonraki"]);
}

#[tokio::test]
async fn agent_never_writes_over_what_the_user_changed_unseen() {
    let rig = rig("ustune");
    let chat = rig.start(AgentKind::Codex).await;
    let id = rig.written(&chat, "Öncelik: İlk").await;
    rig.core
        .edit_document(&chat, &id, 1, "Öncelik: Sonraki".to_owned())
        .expect("it is kept");
    assert_eq!(rig.versions(&chat)[1].by, DocumentAuthor::User);

    let blind = json!({ "document": id, "title": "T", "text": "Öncelik: İlk, Masa" });
    let mut old = blind.clone();
    old["version"] = json!(1);
    for stale in [blind.clone(), old] {
        let (done, said) = rig.call(&chat, "write_document", stale).await;
        assert!(!done && said.contains("Öncelik: Sonraki"), "{said}");
    }
    assert_eq!(rig.versions(&chat).len(), 2);

    let mut seen = blind;
    seen["version"] = json!(2);
    assert!(rig.call(&chat, "write_document", seen).await.0);
    assert_eq!(rig.versions(&chat).len(), 3);
}

#[tokio::test]
async fn user_changes_only_the_version_they_saw() {
    let rig = rig("kullanici");
    let chat = rig.start(AgentKind::Codex).await;
    let id = rig.written(&chat, "bir").await;
    let edit =
        |id: &str, version, text: &str| rig.core.edit_document(&chat, id, version, text.to_owned());

    assert!(matches!(
        edit("yok", 1, "iki"),
        Err(CoreError::InvalidDocument)
    ));
    assert!(matches!(edit(&id, 1, " "), Err(CoreError::InvalidDocument)));
    let long = "a".repeat(LONGEST_DOCUMENT + 1);
    assert!(matches!(
        edit(&id, 1, &long),
        Err(CoreError::InvalidDocument)
    ));
    edit(&id, 1, "bir").expect("nothing changes");
    assert_eq!(rig.versions(&chat).len(), 1);

    edit(&id, 1, "iki").expect("it is kept");
    assert!(matches!(
        edit(&id, 1, "üç"),
        Err(CoreError::ConversationChanged)
    ));
    assert_eq!(rig.versions(&chat).len(), 2);
}

#[tokio::test]
async fn agent_is_told_once_of_what_the_user_changed() {
    let rig = rig("haber");
    let chat = rig.start(AgentKind::Codex).await;
    let id = rig.written(&chat, "bir").await;
    assert_eq!(rig.say(&chat, "nasıl?", 2).await, "nasıl?");

    rig.core
        .edit_document(&chat, &id, 1, "iki".to_owned())
        .expect("it is kept");
    let told = rig.say(&chat, "devam et", 3).await;
    assert!(told.contains(&id) && told.contains("version 2"), "{told}");
    assert!(told.ends_with("devam et"), "{told}");
    assert_eq!(rig.say(&chat, "bitti mi", 4).await, "bitti mi");

    let (_, read) = rig
        .call(&chat, "read_document", json!({ "document": id }))
        .await;
    assert!(read.ends_with("iki"), "{read}");
    let (_, listed) = rig.call(&chat, "read_document", json!({})).await;
    assert!(
        listed.contains(&id) && listed.contains("Oyun tasarımı"),
        "{listed}"
    );
}

#[tokio::test]
async fn what_does_not_fit_is_refused() {
    let rig = rig("sigmaz");
    let chat = rig.start(AgentKind::Codex).await;
    let column = |options: Value| json!([{ "column": "Öncelik", "options": options }]);
    let refused = [
        json!({ "title": "T" }),
        json!({ "title": " ", "text": "a" }),
        json!({ "title": "a".repeat(81), "text": "a" }),
        json!({ "title": "T", "text": "a".repeat(LONGEST_DOCUMENT + 1) }),
        json!({ "title": "T", "text": "a", "document": "yok" }),
        json!({ "title": "T", "text": "a", "choices": "İlk" }),
        json!({ "title": "T", "text": "a", "choices": column(json!(["İlk"])) }),
        json!({ "title": "T", "text": "a", "choices": column(json!(["İlk", "İlk"])) }),
        json!({ "title": "T", "text": "a", "choices": column(json!(["İlk", "a".repeat(41)])) }),
    ];
    for input in refused {
        let (done, said) = rig.call(&chat, "write_document", input).await;
        assert!(!done && said.starts_with("Refused"), "{said}");
    }
    assert!(rig.versions(&chat).is_empty());
    let (done, said) = rig.call(&chat, "read_document", json!({})).await;
    assert!(done && said.contains("no documents"), "{said}");
}
