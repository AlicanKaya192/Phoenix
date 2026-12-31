//! Branches of a session, sessions without a project and suggested ones, with
//! scripted agents.

use phoenix_core::{
    AgentFork, AgentLauncher, AgentOutput, AgentSession, Answer, BrokerAnswer, Core, CoreError,
    KeepAwake, LaunchRequest, ModelsError, NewSession, PermissionSettings, Recorder, Start,
};
use phoenix_permission::ShellMode;
use phoenix_protocol::{
    AgentDefinition, AgentKind, AgentLimits, AgentModel, AgentPermissions, AgentReport, AgentState,
    CodexAccess, CodexApproval, CodexWriteScope, Decision, DecisionSource, Delivery, Event,
    EventKind, ModelSpend, Starter, SuggestionReason,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenix_testkit::fresh_dir;
use serde_json::{Value, json};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::sync::{broadcast, mpsc};

const STEP_TIMEOUT: Duration = Duration::from_secs(10);

/// What the scripted agents saw.
#[derive(Default)]
struct Stage {
    launches: Mutex<Vec<LaunchRequest>>,
    heard: Mutex<Vec<String>>,
    /// The way to each launched agent, by the session it runs for.
    feeds: Mutex<Vec<(String, mpsc::UnboundedSender<AgentOutput>)>>,
    refuse: Mutex<bool>,
    questions: Mutex<Vec<(AgentKind, String, String)>>,
    answer: Mutex<Option<Answer>>,
}

struct Scripted(Arc<Stage>);

struct ScriptedAgent {
    stage: Arc<Stage>,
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
        if *self.0.refuse.lock().unwrap() {
            return Err(AgentState::LoginRequired);
        }
        let (feed, outputs) = mpsc::unbounded_channel();
        self.0.launches.lock().unwrap().push(request.clone());
        let way = (request.session_id.clone(), feed);
        self.0.feeds.lock().unwrap().push(way);
        Ok(ScriptedAgent {
            stage: Arc::clone(&self.0),
            outputs,
        })
    }

    async fn answer(&self, agent: AgentKind, model: &str, question: &str) -> Option<Answer> {
        let asked = (agent, model.to_owned(), question.to_owned());
        self.0.questions.lock().unwrap().push(asked);
        self.0.answer.lock().unwrap().clone()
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
    core: Arc<Core<Scripted>>,
    stage: Arc<Stage>,
    events: broadcast::Receiver<Event>,
    dir: PathBuf,
    cwd: PathBuf,
}

fn open(dir: &Path, stage: &Arc<Stage>) -> Core<Scripted> {
    let key = DatabaseKey::from_bytes(&[5; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("veri").join("phoenix.db"), &key).expect("store opens");
    Core::new(
        Scripted(Arc::clone(stage)),
        Recorder::new(store),
        NoSleepControl,
    )
    .protecting(vec![dir.join("veri")])
    .making_scratch_folders_in(dir.join("gecici"))
}

fn rig(name: &str) -> Rig {
    let dir = fs::canonicalize(fresh_dir(env!("CARGO_TARGET_TMPDIR"), name)).expect("there");
    // Without the start Windows gives a path that was followed.
    let dir = PathBuf::from(dir.display().to_string().trim_start_matches(r"\\?\"));
    for folder in ["veri", "gecici", "proje"] {
        fs::create_dir(dir.join(folder)).expect("made");
    }
    let stage = Arc::new(Stage::default());
    let core = Arc::new(open(&dir, &stage));
    Rig {
        events: core.subscribe(),
        core,
        stage,
        cwd: dir.join("proje"),
        dir,
    }
}

fn new(agent: AgentKind, cwd: &Path, definition_id: Option<&str>) -> NewSession {
    NewSession {
        agent,
        cwd: cwd.to_owned(),
        prompt: "ilk istek".to_owned(),
        model: None,
        definition_id: definition_id.map(str::to_owned),
    }
}

fn is_finished(kind: &EventKind) -> bool {
    matches!(kind, EventKind::TurnFinished { .. })
}

impl Rig {
    async fn until(&mut self, session: &str, expected: impl Fn(&EventKind) -> bool) {
        let seen = async {
            loop {
                let event = self.events.recv().await.expect("the stream is open");
                if event.session_id == session && expected(&event.kind) {
                    break;
                }
            }
        };
        tokio::time::timeout(STEP_TIMEOUT, seen)
            .await
            .expect("the event arrives in time");
    }

    fn feed(&self, session: &str, kind: EventKind) {
        let feeds = self.stage.feeds.lock().unwrap();
        let (_, feed) = feeds
            .iter()
            .rfind(|(id, _)| id == session)
            .expect("its agent was started");
        feed.send(AgentOutput::Event(kind)).expect("it runs");
    }

    /// The agent of `session` answers and ends its turn.
    async fn turn(&mut self, session: &str, reply: &str) {
        let agent = self.launch_of(session).agent;
        self.feed(
            session,
            EventKind::SessionStarted {
                agent,
                agent_session_id: Some(format!("cli-{session}")),
                model: None,
                cli_version: None,
                cwd: self.launch_of(session).cwd.display().to_string(),
            },
        );
        self.feed(
            session,
            EventKind::AssistantText {
                text: reply.to_owned(),
            },
        );
        if agent == AgentKind::Codex {
            let agent_turn_id = format!("tur-{reply}");
            self.feed(session, EventKind::AgentTurn { agent_turn_id });
        }
        self.feed(
            session,
            EventKind::TurnFinished {
                is_error: false,
                context: None,
            },
        );
        self.until(session, is_finished).await;
    }

    /// A session of `agent` with one finished turn.
    async fn talked(&mut self, agent: AgentKind, definition: Option<&str>) -> String {
        let new = new(agent, &self.cwd, definition);
        let session = self.core.start_session(new).await.expect("starts");
        self.turn(&session, "ilk cevap").await;
        session
    }

    async fn say(&mut self, session: &str, text: &str) {
        self.core
            .send_message(session, text.to_owned(), Delivery::Queue)
            .await
            .expect("the message is taken");
        self.until(
            session,
            |kind| matches!(kind, EventKind::UserMessage { text: said } if said == text),
        )
        .await;
    }

    fn launch_of(&self, session: &str) -> LaunchRequest {
        let launches = self.stage.launches.lock().unwrap();
        let launch = launches.iter().rfind(|start| start.session_id == session);
        launch.expect("its agent was started").clone()
    }

    fn launches(&self) -> usize {
        self.stage.launches.lock().unwrap().len()
    }

    fn last_heard(&self) -> String {
        let heard = self.stage.heard.lock().unwrap();
        heard.last().expect("something was said").clone()
    }

    fn record(&self, session: &str) -> Vec<Event> {
        self.core.events_after(session, 0).expect("readable")
    }

    fn seq_of(&self, session: &str, reply: &str) -> u64 {
        self.record(session)
            .into_iter()
            .find(|event| matches!(&event.kind, EventKind::AssistantText { text } if text == reply))
            .expect("the reply is on record")
            .seq
    }

    fn fork(&self, session: &str, reply: &str) -> String {
        self.core
            .fork_session(session, self.seq_of(session, reply))
            .expect("the session is branched")
    }

    async fn define(&self, id: &str, permissions: AgentPermissions) {
        self.core
            .save_agent_definitions(vec![AgentDefinition {
                runs_on: None,
                effort: None,
                character: None,
                id: id.to_owned(),
                name: "Kısıtlı".to_owned(),
                role: String::new(),
                role_id: None,
                permissions,
            }])
            .await
            .expect("saved");
    }

    /// Asks as the helper of the session's agent would.
    async fn ask(&self, session: &str, tool: &str, input: Value) -> BrokerAnswer {
        let id = format!("cli-{session}");
        let ask = self.core.ask_permission(Some(&id), None, tool, &input);
        tokio::time::timeout(STEP_TIMEOUT, ask)
            .await
            .expect("it is settled without the user")
    }

    /// Whether the call waits for the user; the wait is then given up.
    async fn is_asked(&mut self, session: &str, tool: &'static str, input: Value) -> bool {
        let (core, id) = (Arc::clone(&self.core), format!("cli-{session}"));
        let mut asking =
            tokio::spawn(async move { core.ask_permission(Some(&id), None, tool, &input).await });
        let waits = async {
            loop {
                let event = self.events.recv().await.expect("open");
                // One that was settled at once names nothing to answer.
                if let EventKind::PermissionRequested { fingerprint, .. } = event.kind
                    && event.session_id == session
                    && !fingerprint.is_empty()
                {
                    break;
                }
            }
        };
        let asked = tokio::select! {
            () = waits => true,
            _ = &mut asking => false,
            () = tokio::time::sleep(STEP_TIMEOUT) => false,
        };
        asking.abort();
        asked
    }

    fn was_copied(&self, branch: &str) -> (bool, bool) {
        let record = self.record(branch);
        let planned = record
            .iter()
            .any(|event| matches!(event.kind, EventKind::SessionForked { copied: true, .. }));
        let fell_back = record
            .iter()
            .any(|event| matches!(event.kind, EventKind::ForkCopied));
        (planned, fell_back)
    }
}

// Branches.

#[tokio::test]
async fn turn_in_a_branch_leaves_nothing_in_the_session_it_came_from() {
    let mut rig = rig("fork-untouched");
    let session = rig.talked(AgentKind::Claude, None).await;
    let before = rig.record(&session);

    let branch = rig.fork(&session, "ilk cevap");
    assert_eq!(
        rig.launches(),
        1,
        "nothing starts before a message is written"
    );
    rig.say(&branch, "başka yoldan").await;
    rig.turn(&branch, "dalda cevap").await;

    assert_eq!(rig.record(&session), before);
    let launched = rig.launch_of(&branch);
    assert_eq!(launched.resume, None);
    assert_eq!(
        launched.fork,
        Some(AgentFork {
            agent_session_id: format!("cli-{session}"),
            through_turn: None,
        })
    );
    assert_eq!(rig.last_heard(), "başka yoldan", "the CLI knows the rest");
    assert_eq!(rig.was_copied(&branch), (false, false));

    // The session goes on where its own agent left off.
    rig.core.stop_session(&session).await.expect("it runs");
    rig.until(&session, |kind| {
        matches!(kind, EventKind::SessionEnded { .. })
    })
    .await;
    rig.say(&session, "devam").await;
    let resumed = rig.launch_of(&session);
    assert_eq!(resumed.resume, Some(format!("cli-{session}")));
    assert_eq!(resumed.fork, None);
}

#[tokio::test]
async fn branch_goes_on_in_a_conversation_of_its_own_once_it_has_one() {
    let mut rig = rig("fork-resumed");
    let session = rig.talked(AgentKind::Claude, None).await;
    let branch = rig.fork(&session, "ilk cevap");
    rig.say(&branch, "başka yoldan").await;
    rig.turn(&branch, "dalda cevap").await;
    rig.core.stop_session(&branch).await.expect("it runs");
    rig.until(&branch, |kind| {
        matches!(kind, EventKind::SessionEnded { .. })
    })
    .await;

    rig.say(&branch, "dalda devam").await;

    let launched = rig.launch_of(&branch);
    assert_eq!(launched.resume, Some(format!("cli-{branch}")));
    assert_eq!(launched.fork, None);
}

#[tokio::test]
async fn claude_reads_a_copy_when_branched_in_the_middle_and_codex_branches_its_own() {
    let mut rig = rig("fork-middle");
    for (agent, copied) in [(AgentKind::Claude, true), (AgentKind::Codex, false)] {
        let session = rig.talked(agent, None).await;
        rig.say(&session, "ikinci istek").await;
        rig.turn(&session, "ikinci cevap").await;

        let branch = rig.fork(&session, "ilk cevap");
        rig.say(&branch, "başka yoldan").await;

        assert_eq!(rig.was_copied(&branch), (copied, false), "{agent:?}");
        let (heard, launched) = (rig.last_heard(), rig.launch_of(&branch));
        if copied {
            assert_eq!(launched.fork, None);
            assert!(heard.starts_with("[Phoenix]") && heard.ends_with("\n\nbaşka yoldan"));
            assert!(heard.contains("User:\nilk istek\n\nClaude:\nilk cevap\n"));
            assert!(!heard.contains("ikinci"), "{heard}");
        } else {
            assert_eq!(heard, "başka yoldan");
            let place = launched.fork.expect("the thread is branched");
            assert_eq!(place.through_turn.as_deref(), Some("tur-ilk cevap"));
        }
        // What the user wrote stands in the record, not what went before it.
        assert!(rig.record(&branch).iter().any(
            |event| matches!(&event.kind, EventKind::UserMessage { text } if text == "başka yoldan")
        ));
    }
}

/// The CLI would branch its conversation off the new end, with what was said
/// since.
#[tokio::test]
async fn session_that_went_on_before_the_first_message_is_copied_and_the_record_says_so() {
    let mut rig = rig("fork-went-on");
    let session = rig.talked(AgentKind::Claude, None).await;
    let branch = rig.fork(&session, "ilk cevap");
    rig.say(&session, "bu arada").await;

    rig.say(&branch, "başka yoldan").await;

    assert_eq!(rig.was_copied(&branch), (false, true));
    assert_eq!(rig.launch_of(&branch).fork, None);
    let heard = rig.last_heard();
    assert!(heard.contains("ilk cevap") && !heard.contains("bu arada"));
}

#[tokio::test]
async fn branch_whose_agent_never_answered_starts_again_with_a_copy() {
    let mut rig = rig("fork-retry");
    let session = rig.talked(AgentKind::Claude, None).await;
    let branch = rig.fork(&session, "ilk cevap");
    rig.say(&branch, "ilk deneme").await;
    rig.core.stop_session(&branch).await.expect("it runs");
    rig.until(&branch, |kind| {
        matches!(kind, EventKind::SessionEnded { .. })
    })
    .await;

    rig.say(&branch, "ikinci deneme").await;

    assert_eq!(rig.was_copied(&branch), (false, true));
    let heard = rig.last_heard();
    assert!(heard.contains("ilk cevap") && heard.contains("ilk deneme"));
    assert!(heard.ends_with("ikinci deneme"));
}

#[tokio::test]
async fn interrupted_before_its_agent_answered_the_branch_still_knows_the_past() {
    let mut rig = rig("fork-interrupted");
    let session = rig.talked(AgentKind::Claude, None).await;
    rig.say(&session, "ikinci istek").await;
    rig.turn(&session, "ikinci cevap").await;
    let branch = rig.fork(&session, "ilk cevap");
    rig.say(&branch, "yanlış").await;

    rig.core
        .send_message(&branch, "doğrusu".to_owned(), Delivery::Interrupt)
        .await
        .expect("taken");
    rig.until(
        &branch,
        |kind| matches!(kind, EventKind::UserMessage { text } if text == "doğrusu"),
    )
    .await;

    let heard = rig.last_heard();
    assert!(heard.contains("ilk cevap") && heard.ends_with("doğrusu"));
}

#[tokio::test]
async fn message_of_a_running_turn_the_users_own_or_none_is_no_place_to_branch() {
    let mut rig = rig("fork-refused");
    let session = rig.talked(AgentKind::Claude, None).await;
    rig.say(&session, "ikinci istek").await;
    rig.feed(
        &session,
        EventKind::AssistantText {
            text: "yarım".to_owned(),
        },
    );
    rig.until(&session, |kind| {
        matches!(kind, EventKind::AssistantText { .. })
    })
    .await;
    let users = rig
        .record(&session)
        .iter()
        .find(|event| matches!(event.kind, EventKind::UserMessage { .. }))
        .expect("there")
        .seq;

    for seq in [rig.seq_of(&session, "yarım"), users, 9_999] {
        let refused = rig.core.fork_session(&session, seq);
        assert!(matches!(refused, Err(CoreError::InvalidFork)), "{seq}");
    }
    let unknown = rig.core.fork_session("cli:bir-oturum", 1);
    assert!(matches!(unknown, Err(CoreError::UnknownSession)));
    // An earlier message of the same session is free to branch meanwhile.
    let branch = rig.fork(&session, "ilk cevap");
    rig.say(&branch, "başka").await;
    assert!(!rig.last_heard().contains("yarım"));
    assert_eq!(rig.core.sessions().expect("listed").len(), 2);
}

const NO_SHELL: AgentPermissions = AgentPermissions {
    run_commands: false,
    ..AgentPermissions::ALL
};

/// A branch is no way around what the user closed to the session's agent, nor
/// does a yes "for this session" hold in it.
#[tokio::test]
async fn branch_is_held_to_the_same_limits_and_inherits_no_answer() {
    let mut rig = rig("fork-limits");
    rig.define("kısıtlı", NO_SHELL).await;
    let held = rig.talked(AgentKind::Claude, Some("kısıtlı")).await;
    let branch = rig.fork(&held, "ilk cevap");
    rig.say(&branch, "devam").await;
    rig.turn(&branch, "tamam").await;
    let command = json!({ "command": "pytest" });
    assert!(!rig.ask(&branch, "Bash", command.clone()).await.allow);

    // The definition is gone: its branches may do nothing, not everything.
    rig.core
        .save_agent_definitions(Vec::new())
        .await
        .expect("saved");
    let read = json!({ "file_path": "a.txt" });
    assert!(!rig.ask(&branch, "Read", read).await.allow);

    let free = rig.talked(AgentKind::Claude, None).await;
    let (core, id) = (Arc::clone(&rig.core), format!("cli-{free}"));
    let input = command.clone();
    let asking =
        tokio::spawn(async move { core.ask_permission(Some(&id), None, "Bash", &input).await });
    let (request_id, fingerprint) = loop {
        let event = rig.events.recv().await.expect("open");
        if let EventKind::PermissionRequested {
            request_id,
            fingerprint,
            ..
        } = event.kind
            && !fingerprint.is_empty()
        {
            break (request_id, fingerprint);
        }
    };
    rig.core
        .answer_permission(&request_id, &fingerprint, Decision::AllowForSession)
        .expect("it waits");
    assert!(asking.await.expect("settled").allow);
    assert!(rig.ask(&free, "Bash", command.clone()).await.allow);
    let branch = rig.fork(&free, "ilk cevap");
    rig.say(&branch, "devam").await;
    rig.turn(&branch, "tamam").await;
    assert!(rig.is_asked(&branch, "Bash", command).await);
}

#[tokio::test]
async fn branch_keeps_the_model_and_says_which_message_it_came_from() {
    let mut rig = rig("fork-model");
    let session = rig
        .core
        .start_session(NewSession {
            model: Some("opus".to_owned()),
            ..new(AgentKind::Claude, &rig.cwd, None)
        })
        .await
        .expect("starts");
    rig.turn(&session, "ilk cevap").await;

    let branch = rig.fork(&session, "ilk cevap");
    let listed = |rig: &Rig| {
        let sessions = rig.core.sessions().expect("listed");
        let found = sessions.into_iter().find(|one| one.session_id == branch);
        found.expect("the branch is listed")
    };
    let empty = listed(&rig);
    assert_eq!(empty.title, "ilk istek");
    assert_eq!(empty.agent, Some(AgentKind::Claude));
    assert_eq!(empty.forked_from.as_deref(), Some(session.as_str()));

    rig.say(&branch, "başka yoldan").await;

    assert_eq!(rig.launch_of(&branch).model.as_deref(), Some("opus"));
    assert_eq!(rig.launch_of(&branch).cwd, rig.cwd);
    assert_eq!(listed(&rig).title, "başka yoldan");
    let from = rig.seq_of(&session, "ilk cevap");
    assert!(rig.record(&branch).iter().any(|event| matches!(
        &event.kind,
        EventKind::SessionForked { from_session_id, from_seq, .. }
            if *from_session_id == session && *from_seq == from
    )));
    let models = rig
        .record(&branch)
        .iter()
        .filter(|event| matches!(event.kind, EventKind::ModelChosen { .. }))
        .count();
    assert_eq!(models, 1, "the choice is on record once");
}

#[tokio::test]
async fn branch_works_as_hard_as_the_session_it_came_from() {
    let mut rig = rig("fork-effort");
    let new = NewSession {
        agent: AgentKind::Claude,
        cwd: rig.cwd.clone(),
        prompt: "ilk istek".to_owned(),
        model: Some("opus".to_owned()),
        definition_id: None,
    };
    let start = Start::from(new).with_effort(Some("max".to_owned()));
    let session = rig.core.start_session(start).await.expect("it starts");
    rig.turn(&session, "ilk cevap").await;

    let branch = rig.fork(&session, "ilk cevap");
    rig.say(&branch, "başka yoldan").await;

    assert_eq!(rig.launch_of(&branch).effort.as_deref(), Some("max"));
}

#[tokio::test]
async fn branch_outlives_the_session_it_came_from() {
    let mut rig = rig("fork-removed");
    let session = rig.talked(AgentKind::Claude, None).await;
    let branch = rig.fork(&session, "ilk cevap");
    rig.core.remove_session(&session).await.expect("removed");

    rig.say(&branch, "başka yoldan").await;
    rig.turn(&branch, "dalda cevap").await;

    let tree = rig.core.session_tree(&branch).expect("there is a tree");
    let shown: Vec<_> = tree
        .branches
        .iter()
        .map(|one| {
            (
                one.session_id.as_str(),
                one.depth,
                one.messages,
                one.removed,
            )
        })
        .collect();
    assert_eq!(
        shown,
        [
            (session.as_str(), 0, 2, true),
            (branch.as_str(), 1, 2, false)
        ]
    );
    assert!(tree.branches[1].from_at_ms.is_some());
    assert_eq!(tree.lineage[0].started_by, Starter::User);
    let from_agent = AgentKind::Claude;
    assert_eq!(tree.lineage[1].started_by, Starter::Fork { from_agent });
    assert!(matches!(
        rig.core.session_tree("yok"),
        Err(CoreError::UnknownSession)
    ));
}

#[tokio::test]
async fn branch_waiting_for_a_turn_slot_hears_the_past_with_its_message_not_before() {
    let mut rig = rig("fork-waiting");
    let session = rig.talked(AgentKind::Claude, None).await;
    rig.say(&session, "ikinci istek").await;
    rig.turn(&session, "ikinci cevap").await;
    rig.core
        .save_agent_limits(AgentLimits {
            max_running_turns: 1,
            ..AgentLimits::default()
        })
        .expect("saved");
    rig.say(&session, "uzun iş").await;
    let branch = rig.fork(&session, "ilk cevap");

    rig.core
        .send_message(&branch, "başka yoldan".to_owned(), Delivery::Queue)
        .await
        .expect("taken");
    rig.until(
        &branch,
        |kind| matches!(kind, EventKind::TurnWaiting { text, .. } if text == "başka yoldan"),
    )
    .await;
    assert_eq!(rig.last_heard(), "uzun iş");
    rig.turn(&session, "bitti").await;
    let heard = async {
        while rig.last_heard() == "uzun iş" {
            tokio::time::sleep(Duration::from_millis(5)).await;
        }
    };
    tokio::time::timeout(STEP_TIMEOUT, heard)
        .await
        .expect("the branch starts");

    assert!(rig.last_heard().contains("ilk cevap"));
}

// What a branch came to.

fn summary() -> Answer {
    let spent = |model: &str, input_tokens, output_tokens| ModelSpend {
        model: model.to_owned(),
        input_tokens,
        cache_read_tokens: 0,
        cache_write_tokens: 100,
        output_tokens,
        cost_micro_usd: None,
    };
    Answer {
        text: "İki test eklendi.".to_owned(),
        models: vec![
            spent("claude-haiku", 40, 1),
            spent("claude-sonnet-5-5", 1_200, 59),
        ],
    }
}

#[tokio::test]
async fn summary_is_written_when_asked_for_and_no_session_hears_of_it() {
    let mut rig = rig("summary");
    *rig.stage.answer.lock().unwrap() = Some(summary());
    let session = rig.talked(AgentKind::Claude, None).await;
    let branch = rig.fork(&session, "ilk cevap");
    rig.say(&branch, "başka yoldan").await;
    rig.turn(&branch, "dalda cevap").await;
    let records = (rig.record(&session), rig.record(&branch));
    let (launches, heard) = (rig.launches(), rig.last_heard());

    let before = rig.core.session_tree(&branch).expect("a tree");
    assert_eq!(rig.stage.questions.lock().unwrap().len(), 0);
    assert_eq!(before.branches[0].summary_tokens, None, "it is no branch");
    assert!(
        before.branches[1]
            .summary_tokens
            .is_some_and(|tokens| tokens > 0)
    );
    let written = rig
        .core
        .summarise_branch(&branch, None)
        .await
        .expect("written");

    assert_eq!(written.text, "İki test eklendi.");
    assert_eq!(written.model, "claude-sonnet-5-5");
    assert_eq!(written.tokens, 1_500);
    assert_eq!((rig.record(&session), rig.record(&branch)), records);
    assert_eq!((rig.launches(), rig.last_heard()), (launches, heard));
    let questions = rig.stage.questions.lock().unwrap().clone();
    let [(agent, _, question)] = &questions[..] else {
        panic!("one question: {questions:?}");
    };
    assert_eq!(*agent, AgentKind::Claude);
    assert!(question.contains("dalda cevap") && !question.contains("ilk cevap"));

    // Kept over a restart, and outdated once the branch goes on.
    rig.say(&branch, "bir de şu").await;
    rig.core.stop_all_sessions().await;
    let reopened = open(&rig.dir, &rig.stage);
    let tree = reopened.session_tree(&session).expect("a tree");
    let kept = tree.branches[1].summary.clone().expect("it is kept");
    assert!(kept.outdated);
    assert_eq!(kept.text, written.text);
}

#[tokio::test]
async fn nothing_is_asked_for_a_session_that_is_no_branch_and_a_silent_model_leaves_nothing() {
    let mut rig = rig("summary-none");
    let session = rig.talked(AgentKind::Claude, None).await;
    let branch = rig.fork(&session, "ilk cevap");

    for id in [&session, &branch] {
        let refused = rig.core.summarise_branch(id, None).await;
        assert!(matches!(refused, Err(CoreError::NothingToSummarise)));
    }
    assert!(rig.stage.questions.lock().unwrap().is_empty());

    rig.say(&branch, "başka yoldan").await;
    rig.turn(&branch, "dalda cevap").await;
    let silent = rig.core.summarise_branch(&branch, None).await;
    assert!(matches!(silent, Err(CoreError::NoSummary)));
    let tree = rig.core.session_tree(&branch).expect("a tree");
    assert_eq!(tree.branches[1].summary, None);
}

// Sessions without a project.

impl Rig {
    /// A session without a project that has had a turn, and its folder.
    async fn scratch(&mut self) -> (String, PathBuf) {
        let new = new(AgentKind::Claude, Path::new(""), None);
        let session = self.core.start_scratch_session(new).await.expect("starts");
        self.turn(&session, "ilk cevap").await;
        let folder = self.launch_of(&session).cwd;
        (session, folder)
    }

    fn never_ask(&self) {
        self.core.set_permission_settings(PermissionSettings {
            shell_mode: ShellMode::NeverAsk,
            ..PermissionSettings::default()
        });
    }
}

#[tokio::test]
async fn session_without_a_project_gets_an_empty_folder_no_other_has() {
    let mut rig = rig("scratch-own");
    let shown = rig.core.scratch_folder().expect("made");
    assert_eq!(rig.core.scratch_folder().expect("the same"), shown);

    let (first, folder) = rig.scratch().await;
    let (_, other) = rig.scratch().await;

    assert_eq!(folder, shown);
    assert_ne!(folder, other);
    assert_eq!(folder.parent(), Some(rig.dir.join("gecici").as_path()));
    assert_eq!(fs::read_dir(&folder).expect("there").count(), 0);
    let listed = rig.core.sessions().expect("listed");
    assert!(listed.iter().all(|session| session.scratch));
    rig.core.remove_session(&first).await.expect("removed");
    rig.core.stop_all_sessions().await;
    assert!(folder.is_dir(), "Phoenix removes no folder");
}

#[tokio::test]
async fn folder_waits_for_the_next_attempt_when_the_agent_does_not_start() {
    let rig = rig("scratch-retry");
    let folder = rig.core.scratch_folder().expect("made");
    *rig.stage.refuse.lock().unwrap() = true;
    let new = || new(AgentKind::Claude, Path::new(""), None);

    let refused = rig.core.start_scratch_session(new()).await;

    assert!(matches!(refused, Err(CoreError::AgentNotReady(_))));
    assert_eq!(rig.core.scratch_folder().expect("still there"), folder);
}

#[tokio::test]
async fn file_tools_leave_the_folder_in_no_mode_and_the_record_says_why() {
    let mut rig = rig("scratch-files");
    let (session, folder) = rig.scratch().await;
    rig.never_ask();
    let secret = rig.cwd.join("README.md");
    fs::write(&secret, "gizli").expect("written");

    for (tool, input) in [
        ("Read", json!({ "file_path": secret })),
        ("Write", json!({ "file_path": secret, "content": "x" })),
        ("Read", json!({ "file_path": "../../proje/README.md" })),
        ("Glob", json!({ "pattern": "../../**/*" })),
    ] {
        let answer = rig.ask(&session, tool, input).await;
        assert!(!answer.allow, "{tool}");
        assert!(answer.message.contains("temporary folder"), "{answer:?}");
        let last = rig.record(&session).pop().expect("recorded").kind;
        assert!(matches!(
            last,
            EventKind::PermissionResolved {
                decision: Decision::Deny,
                source: DecisionSource::Folder,
                ..
            }
        ));
    }
    let inside = json!({ "file_path": folder.join("notlar.csv") });
    assert!(rig.ask(&session, "Read", inside.clone()).await.allow);
    assert!(rig.ask(&session, "Write", inside).await.allow);
    assert!(
        rig.is_asked(&session, "Bash", json!({ "command": "ls" }))
            .await
    );
}

/// Continued, branched, handed on or opened by its path: the folder decides.
#[tokio::test]
async fn whoever_comes_to_work_in_the_folder_is_kept_in_it() {
    let mut rig = rig("scratch-inherited");
    let (session, folder) = rig.scratch().await;
    rig.never_ask();
    // An agent that has moved elsewhere says so when its next turn starts.
    rig.feed(
        &session,
        EventKind::SessionStarted {
            agent: AgentKind::Claude,
            agent_session_id: Some(format!("cli-{session}")),
            model: None,
            cli_version: None,
            cwd: rig.cwd.display().to_string(),
        },
    );
    rig.until(&session, |kind| {
        matches!(kind, EventKind::SessionStarted { .. })
    })
    .await;
    let branch = rig.fork(&session, "ilk cevap");
    rig.say(&branch, "dalda").await;
    rig.turn(&branch, "tamam").await;
    let (_, handed) = rig
        .core
        .hand_off_to_new(&session, AgentKind::Claude, "devral".to_owned())
        .await
        .expect("handed on");
    rig.turn(&handed, "tamam").await;
    let by_path = rig
        .core
        .start_session(new(AgentKind::Claude, &folder.join("."), None))
        .await
        .expect("starts");
    rig.turn(&by_path, "tamam").await;
    rig.core.stop_session(&session).await.expect("it runs");
    rig.until(&session, |kind| {
        matches!(kind, EventKind::SessionEnded { .. })
    })
    .await;
    rig.say(&session, "devam").await;
    rig.turn(&session, "tamam").await;

    let outside = json!({ "file_path": rig.cwd.join("a.txt") });
    for id in [&session, &branch, &handed, &by_path] {
        assert_eq!(rig.launch_of(id).cwd, folder);
        assert!(!rig.ask(id, "Read", outside.clone()).await.allow);
    }
}

/// What the user loosened for Codex holds in a project. Here its changes are
/// refused outside the folder only because it asks about each of them.
#[tokio::test]
async fn codex_and_gemini_work_without_a_project_and_change_nothing_outside() {
    let mut rig = rig("scratch-others");
    rig.core.set_permission_settings(PermissionSettings {
        shell_mode: ShellMode::NeverAsk,
        codex: CodexAccess {
            approval: CodexApproval::Never,
            write_scope: CodexWriteScope::Everywhere,
        },
        ..PermissionSettings::default()
    });
    let (claude, folder) = rig.scratch().await;

    for agent in [AgentKind::Codex, AgentKind::Gemini] {
        let alone = new(agent, Path::new(""), None);
        let alone = rig.core.start_scratch_session(alone).await.expect("starts");
        let (_, handed) = rig
            .core
            .hand_off_to_new(&claude, agent, "devral".to_owned())
            .await
            .expect("handed on");
        assert_eq!(rig.launch_of(&handed).cwd, folder);
        for session in [alone, handed] {
            rig.turn(&session, "tamam").await;
            let launch = rig.launch_of(&session);
            if agent == AgentKind::Codex {
                let held = CodexAccess {
                    approval: CodexApproval::EveryAction,
                    write_scope: CodexWriteScope::ProjectFolder,
                };
                assert_eq!(launch.codex, held);
            }
            let write = |path: PathBuf| json!({ "file_path": path, "content": "x" });
            let outside = write(rig.cwd.join("a.txt"));
            assert!(!rig.ask(&session, "Write", outside).await.allow);
            let inside = write(launch.cwd.join("a.txt"));
            assert!(rig.ask(&session, "Write", inside).await.allow);
            let command = json!({ "command": "ls" });
            assert!(rig.is_asked(&session, "Bash", command).await);
        }
    }
}

/// The system empties its temporary folder by itself; the chat stays.
#[tokio::test]
async fn chat_goes_on_after_the_system_removed_its_folder() {
    let mut rig = rig("scratch-gone");
    let (session, folder) = rig.scratch().await;
    rig.core.stop_session(&session).await.expect("it runs");
    rig.until(&session, |kind| {
        matches!(kind, EventKind::SessionEnded { .. })
    })
    .await;
    fs::remove_dir(&folder).expect("it is empty");
    let listed = rig.core.sessions().expect("listed");
    assert!(listed.iter().any(|it| it.session_id == session));

    rig.say(&session, "devam").await;
    rig.turn(&session, "tamam").await;

    assert_eq!(rig.launch_of(&session).cwd, folder);
    assert!(folder.is_dir());
    let outside = json!({ "file_path": rig.cwd.join("a.txt") });
    assert!(!rig.ask(&session, "Read", outside).await.allow);
}

#[tokio::test]
async fn agent_of_a_plugin_is_not_started_where_it_cannot_be_kept() {
    let mut rig = rig("scratch-plugin");
    let alone = new(AgentKind::Plugin, Path::new(""), None);
    let refused = rig.core.start_scratch_session(alone).await;
    assert!(matches!(refused, Err(CoreError::PermissionNotEnforceable)));

    let (session, folder) = rig.scratch().await;
    let by_path = rig
        .core
        .start_session(new(AgentKind::Plugin, &folder, None))
        .await;
    let handed = rig
        .core
        .hand_off_to_new(&session, AgentKind::Plugin, "devral".to_owned())
        .await;

    assert!(matches!(by_path, Err(CoreError::PermissionNotEnforceable)));
    assert!(matches!(handed, Err(CoreError::PermissionNotEnforceable)));
}

#[tokio::test]
async fn no_folder_is_made_where_phoenix_keeps_its_own_files() {
    let rig = rig("scratch-closed");
    let stage = Arc::new(Stage::default());
    let dir = rig.dir.join("ikinci");
    fs::create_dir_all(dir.join("veri")).expect("made");
    let core = open(&dir, &stage).making_scratch_folders_in(dir.join("veri"));

    let refused = core.scratch_folder();

    assert!(matches!(refused, Err(CoreError::NoScratchFolder(_))));
    let made = fs::read_dir(dir.join("veri"))
        .expect("there")
        .filter(|entry| {
            let entry = entry.as_ref().expect("readable");
            entry.path().is_dir()
        });
    assert_eq!(made.count(), 0);
}

// Suggested sessions.

#[tokio::test]
async fn at_most_three_sessions_left_in_the_middle_are_suggested_and_nothing_is_sent() {
    let mut rig = rig("suggested");
    rig.core
        .save_agent_limits(AgentLimits {
            max_running_turns: 10,
            ..AgentLimits::default()
        })
        .expect("saved");
    let finished = rig.talked(AgentKind::Claude, None).await;
    let mut unfinished = Vec::new();
    for _ in 0..5 {
        let session = rig.talked(AgentKind::Claude, None).await;
        rig.say(&session, "yarım kalan").await;
        unfinished.push(session);
    }
    assert_eq!(rig.core.suggested_sessions().expect("read"), [], "all run");
    rig.core.stop_all_sessions().await;
    let newest = unfinished.pop().expect("five");
    rig.core.remove_session(&newest).await.expect("removed");
    let (launches, heard) = (rig.launches(), rig.last_heard());

    let suggested = rig.core.suggested_sessions().expect("read");

    assert_eq!(suggested.len(), 3);
    assert!(
        suggested
            .iter()
            .all(|one| one.reason == SuggestionReason::Unfinished)
    );
    let ids: Vec<&String> = suggested.iter().map(|one| &one.session_id).collect();
    assert!(!ids.contains(&&finished) && !ids.contains(&&newest));
    assert_eq!((rig.launches(), rig.last_heard()), (launches, heard));
    assert!(rig.stage.questions.lock().unwrap().is_empty());
}

#[tokio::test]
async fn session_whose_folder_is_gone_is_not_suggested() {
    let mut rig = rig("suggested-gone");
    rig.cwd = rig.dir.join("silinecek");
    fs::create_dir(&rig.cwd).expect("made");
    let session = rig.talked(AgentKind::Claude, None).await;
    rig.say(&session, "yarım").await;
    rig.core.stop_all_sessions().await;
    assert_eq!(rig.core.suggested_sessions().expect("read").len(), 1);

    fs::remove_dir(&rig.cwd).expect("the empty folder goes");

    assert_eq!(rig.core.suggested_sessions().expect("read"), []);
}
