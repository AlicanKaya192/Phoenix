//! Folders with files an agent obeys as it starts: nothing is started there
//! before the user trusts them, whichever way a session comes to run.

use phoenix_core::{
    AgentLauncher, AgentOutput, AgentSession, Core, CoreError, KeepAwake, LaunchRequest,
    ModelsError, NewSession, Recorder,
};
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, Delivery, EndReason, EventKind, UntrustedFolder,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenix_testkit::fresh_dir;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::sync::mpsc;

const STEP_TIMEOUT: Duration = Duration::from_secs(10);
const HOOK: &str = ".claude/settings.json";
const SERVERS: &str = ".mcp.json";

/// How often an agent was started, and what the agents heard.
#[derive(Default)]
struct Stage {
    launches: Mutex<usize>,
    heard: Mutex<Vec<String>>,
    /// To the agent that was started last.
    feed: Mutex<Option<mpsc::UnboundedSender<AgentOutput>>>,
}

struct Counting(Arc<Stage>);

struct ScriptedAgent {
    stage: Arc<Stage>,
    outputs: mpsc::UnboundedReceiver<AgentOutput>,
}

impl AgentLauncher for Counting {
    type Session = ScriptedAgent;

    async fn status(&self) -> Vec<AgentReport> {
        Vec::new()
    }

    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        Err(ModelsError::NoAnswer)
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<ScriptedAgent, AgentState> {
        *self.0.launches.lock().unwrap() += 1;
        let (feed, outputs) = mpsc::unbounded_channel();
        let announced = EventKind::SessionStarted {
            agent: request.agent,
            agent_session_id: Some(format!("kendi-{}", request.session_id)),
            model: None,
            cli_version: None,
            cwd: request.cwd.display().to_string(),
        };
        let _ = feed.send(AgentOutput::Event(announced));
        *self.0.feed.lock().unwrap() = Some(feed);
        Ok(ScriptedAgent {
            stage: Arc::clone(&self.0),
            outputs,
        })
    }
}

impl AgentSession for ScriptedAgent {
    async fn send_user_message(&mut self, text: &str) -> Result<(), String> {
        self.stage.heard.lock().unwrap().push(text.to_owned());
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
    core: Arc<Core<Counting>>,
    stage: Arc<Stage>,
    project: PathBuf,
}

fn rig(name: &str) -> Rig {
    let dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("guven-{name}"));
    let project = dir.join("proje");
    fs::create_dir_all(project.join(".git")).expect("the folder is made");
    let key = DatabaseKey::from_bytes(&[7; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let stage = Arc::<Stage>::default();
    let core = Core::new(
        Counting(Arc::clone(&stage)),
        Recorder::new(store),
        NoSleepControl,
    );
    Rig {
        core: Arc::new(core),
        stage,
        project,
    }
}

fn plant(folder: &Path, file: &str, text: &str) {
    let path = folder.join(file);
    fs::create_dir_all(path.parent().expect("in a folder")).expect("made");
    fs::write(path, text).expect("written");
}

/// What the user is asked, where nothing else went wrong.
fn asked<T: std::fmt::Debug>(outcome: Result<T, CoreError>) -> UntrustedFolder {
    match outcome {
        Err(CoreError::FolderNotTrusted(folder)) => *folder,
        other => panic!("expected the question, got {other:?}"),
    }
}

async fn until(what: &str, holds: impl Fn() -> bool) {
    let waiting = async {
        while !holds() {
            tokio::time::sleep(Duration::from_millis(5)).await;
        }
    };
    let came = tokio::time::timeout(STEP_TIMEOUT, waiting).await;
    assert!(came.is_ok(), "{what} does not come");
}

impl Rig {
    async fn begin(&self) -> Result<String, CoreError> {
        let new = NewSession {
            agent: AgentKind::Claude,
            cwd: self.project.clone(),
            prompt: "başla".to_owned(),
            model: None,
            definition_id: None,
        };
        self.core.start_session(new).await
    }

    /// A chat whose agent is done with its first turn.
    async fn chat(&self) -> String {
        let session = self.begin().await.expect("it starts");
        self.finish_turn(&session, 1).await;
        session
    }

    async fn finish_turn(&self, session: &str, turns: usize) {
        until("the message", || self.heard().len() >= turns).await;
        let feed = self.stage.feed.lock().unwrap().clone().expect("it runs");
        for kind in [
            EventKind::AssistantText {
                text: "bitti".to_owned(),
            },
            EventKind::TurnFinished {
                is_error: false,
                context: None,
            },
        ] {
            feed.send(AgentOutput::Event(kind)).expect("it is heard");
        }
        let finished = |kind: &EventKind| matches!(kind, EventKind::TurnFinished { .. });
        until("the end of the turn", || {
            self.count(session, finished) >= turns
        })
        .await;
    }

    fn count(&self, session: &str, wanted: impl Fn(&EventKind) -> bool) -> usize {
        let events = self.core.events_after(session, 0).expect("it is read");
        events.iter().filter(|event| wanted(&event.kind)).count()
    }

    async fn say(&self, session: &str, text: &str) -> Result<(), CoreError> {
        self.core
            .send_message(session, text.to_owned(), Delivery::Queue)
            .await
            .map(drop)
    }

    fn trust(&self, asked: &UntrustedFolder) {
        self.core
            .folder_trust()
            .trust(Path::new(&asked.folder), &asked.fingerprint)
            .expect("it is what the user saw");
    }

    fn launches(&self) -> usize {
        *self.stage.launches.lock().unwrap()
    }

    fn heard(&self) -> Vec<String> {
        self.stage.heard.lock().unwrap().clone()
    }
}

#[tokio::test]
async fn new_chat_starts_no_agent_until_the_folder_is_trusted() {
    let rig = rig("yeni");
    plant(&rig.project, HOOK, "{}");
    plant(&rig.project, SERVERS, "{}");

    let asked = asked(rig.begin().await);
    assert_eq!(asked.files, [HOOK, SERVERS]);
    assert_eq!(rig.launches(), 0);
    assert!(rig.core.sessions().expect("they are read").is_empty());

    rig.trust(&asked);
    rig.begin().await.expect("it starts");
    assert_eq!(rig.launches(), 1);
}

#[tokio::test]
async fn stopped_chat_goes_on_only_once_the_folder_is_trusted() {
    let rig = rig("surdurme");
    let session = rig.chat().await;
    rig.core.stop_session(&session).await.expect("it stops");
    plant(&rig.project, HOOK, "{}");

    let asked = asked(rig.say(&session, "devam").await);
    assert_eq!((rig.launches(), rig.heard().len()), (1, 1));

    rig.trust(&asked);
    rig.say(&session, "devam").await.expect("it goes on");
    until("the message", || rig.heard().len() == 2).await;
    assert_eq!(rig.launches(), 2);
}

#[tokio::test]
async fn work_handed_to_another_agent_waits_for_the_trust_too() {
    let rig = rig("devir");
    let session = rig.chat().await;
    plant(&rig.project, SERVERS, "{}");

    let to = |note: &str| {
        rig.core
            .hand_off_to_new(&session, AgentKind::Codex, note.to_owned())
    };
    let asked = asked(to("devral").await);
    assert_eq!(rig.launches(), 1);
    rig.trust(&asked);
    to("devral").await.expect("it starts");
    assert_eq!(rig.launches(), 2);
}

#[tokio::test]
async fn branch_starts_no_agent_until_the_folder_is_trusted() {
    let rig = rig("dal");
    let session = rig.chat().await;
    let events = rig.core.events_after(&session, 0).expect("it is read");
    let answer = events
        .iter()
        .find(|event| matches!(event.kind, EventKind::AssistantText { .. }))
        .expect("it answered");
    let branch = rig.core.fork_session(&session, answer.seq).expect("made");
    plant(&rig.project, HOOK, "{}");

    let asked = asked(rig.say(&branch, "başka yoldan").await);
    assert_eq!(rig.launches(), 1);
    rig.trust(&asked);
    rig.say(&branch, "başka yoldan").await.expect("it starts");
    assert_eq!(rig.launches(), 2);
}

#[tokio::test]
async fn agent_that_runs_already_goes_on_beside_a_new_file() {
    let rig = rig("calisan");
    let session = rig.chat().await;
    plant(&rig.project, HOOK, "{}");
    rig.say(&session, "devam").await.expect("it runs already");
    until("the message", || rig.heard().len() == 2).await;
    assert_eq!(rig.launches(), 1);
}

#[tokio::test]
async fn message_that_needs_the_agent_started_anew_is_given_back_and_asked_about() {
    let rig = rig("yeniden");
    let session = rig.chat().await;
    plant(&rig.project, HOOK, "{}");
    let model = Some("baska-model".to_owned());
    let changed = rig.core.change_model(&session, model, None).await;
    changed.expect("it is changed");

    let asked = asked(rig.say(&session, "devam").await);
    assert_eq!((rig.launches(), rig.heard().len()), (1, 1));
    rig.trust(&asked);
    rig.say(&session, "devam").await.expect("it goes on");
    until("the message", || rig.heard().len() == 2).await;
    assert_eq!(rig.launches(), 2);
}

#[tokio::test]
async fn agent_lost_in_its_turn_is_not_started_again_beside_a_new_file() {
    let rig = rig("kopan");
    let session = rig.begin().await.expect("it starts");
    until("the message", || rig.heard().len() == 1).await;
    let announced = |kind: &EventKind| matches!(kind, EventKind::SessionStarted { .. });
    until("the agent", || rig.count(&session, announced) == 1).await;
    plant(&rig.project, HOOK, "{}");
    rig.stage.feed.lock().unwrap().take();

    let ended = |kind: &EventKind| {
        matches!(
            kind,
            EventKind::SessionEnded {
                reason: EndReason::AgentExited
            }
        )
    };
    until("the end", || rig.count(&session, ended) == 1).await;
    assert_eq!(rig.launches(), 1);
}

#[tokio::test]
async fn trust_taken_back_or_a_file_changed_is_asked_about_at_the_next_start() {
    let rig = rig("yine");
    plant(&rig.project, HOOK, "{}");
    let first = asked(rig.begin().await);
    rig.trust(&first);
    rig.begin().await.expect("it starts");

    plant(&rig.project, HOOK, "{ }");
    let second = asked(rig.begin().await);
    assert_ne!(first.fingerprint, second.fingerprint);
    rig.trust(&second);
    rig.begin().await.expect("it starts");

    let trust = rig.core.folder_trust();
    trust.distrust(&second.folder).expect("it is kept");
    asked(rig.begin().await);
    assert_eq!(rig.launches(), 2);
}
