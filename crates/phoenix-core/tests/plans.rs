//! A plan first: what a session's agent may do before the user has approved
//! one, what an approval stands for, and what ends it.

use phoenix_core::{
    AgentApproval, AgentLauncher, AgentOutput, AgentSession, BrokerAnswer, Core, CoreError,
    KeepAwake, LaunchRequest, ModelsError, NewSession, OwnSkills, OwnToolCall, PermissionSettings,
    PlanReply, Recorder, Start, WARN_AT, WHAT_THE_USER_SEES,
};
use phoenix_permission::{AnswerError, CommandRule, RuleDecision, ShellMode};
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, CodexAccess, CodexApproval, CodexWriteScope,
    ComputerUse, Decision, DecisionSource, Delivery, EndReason, Event, EventKind, FileMode,
    PlanLine, PlanMark, PlanTool, SessionChoices, SpokenChat, VaultSettings, VaultTool,
    WorkspaceSettings,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use serde_json::{Value, json};
use std::collections::BTreeSet;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::sync::{broadcast, mpsc, oneshot};
use tokio::task::JoinHandle;

const STEP_TIMEOUT: Duration = Duration::from_secs(10);
const SHELL_MODES: [ShellMode; 3] = [
    ShellMode::AskAlways,
    ShellMode::SkipSafeList,
    ShellMode::NeverAsk,
];

#[derive(Default)]
struct Stage {
    launches: Mutex<Vec<LaunchRequest>>,
    received: Mutex<Vec<String>>,
    feeds: Mutex<Vec<mpsc::UnboundedSender<AgentOutput>>>,
}

struct ScriptedLauncher(Arc<Stage>);

struct ScriptedAgent {
    stage: Arc<Stage>,
    outputs: mpsc::UnboundedReceiver<AgentOutput>,
}

impl AgentLauncher for ScriptedLauncher {
    type Session = ScriptedAgent;

    async fn status(&self) -> Vec<AgentReport> {
        Vec::new()
    }

    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        Err(ModelsError::NoAnswer)
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<ScriptedAgent, AgentState> {
        let (feed, outputs) = mpsc::unbounded_channel();
        self.0.launches.lock().unwrap().push(request.clone());
        self.0.feeds.lock().unwrap().push(feed);
        Ok(ScriptedAgent {
            stage: Arc::clone(&self.0),
            outputs,
        })
    }
}

impl AgentSession for ScriptedAgent {
    async fn send_user_message(&mut self, text: &str) -> Result<(), String> {
        self.stage.received.lock().unwrap().push(text.to_owned());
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
    fn set_active(&self, _active: bool) {}
}

struct Harness {
    core: Arc<Core<ScriptedLauncher>>,
    stage: Arc<Stage>,
    events: broadcast::Receiver<Event>,
    folder: PathBuf,
    project: PathBuf,
}

/// The card of a plan.
struct Card {
    request_id: String,
    fingerprint: String,
    note: Option<String>,
    lines: Vec<PlanLine>,
}

impl Card {
    fn marks(&self) -> Vec<(&str, PlanMark)> {
        self.lines
            .iter()
            .map(|line| (line.text.as_str(), line.mark))
            .collect()
    }
}

fn store_in(folder: &Path) -> Store {
    let key = DatabaseKey::from_bytes(&[4; KEY_LEN]).expect("valid length");
    Store::open(&folder.join("phoenix.db"), &key).expect("store opens")
}

fn harness(name: &str) -> Harness {
    let folder = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("plans-{name}"));
    let project = folder.join("proje");
    std::fs::create_dir(&project).expect("the project is made");
    opened(folder, project)
}

fn opened(folder: PathBuf, project: PathBuf) -> Harness {
    let stage = Arc::new(Stage::default());
    let core = Core::new(
        ScriptedLauncher(Arc::clone(&stage)),
        Recorder::new(store_in(&folder)),
        NoSleepControl,
    )
    .with_skills(Arc::new(OwnSkills::new(
        folder.join("beceriler"),
        folder.join("kaldirilanlar"),
        Some(folder.join("ev")),
    )));
    Harness {
        events: core.subscribe(),
        core: Arc::new(core),
        stage,
        folder,
        project,
    }
}

fn steps(steps: &[(&str, &[&str])]) -> Value {
    let steps: Vec<Value> = steps
        .iter()
        .map(|(text, paths)| json!({ "text": text, "paths": paths }))
        .collect();
    json!({ "steps": steps })
}

impl Harness {
    /// A Phoenix that is closed and opened again.
    async fn reopened(self) -> Self {
        self.core.stop_all_sessions().await;
        let (folder, project) = (self.folder.clone(), self.project.clone());
        drop(self);
        opened(folder, project)
    }

    async fn event(&mut self, session: &str, wanted: impl Fn(&EventKind) -> bool) -> EventKind {
        let found = async {
            loop {
                let event = self.events.recv().await.expect("the stream is open");
                if event.session_id == session && wanted(&event.kind) {
                    return event.kind;
                }
            }
        };
        tokio::time::timeout(STEP_TIMEOUT, found)
            .await
            .expect("the event comes in time")
    }

    /// Starts a session and lets its agent announce itself under its own id.
    async fn session(&mut self, agent: AgentKind) -> String {
        let new = NewSession {
            agent,
            cwd: self.project.clone(),
            prompt: "başla".to_owned(),
            model: None,
            definition_id: None,
        };
        let session = self.core.start_session(new).await.expect("session starts");
        self.announce(&session, agent).await;
        session
    }

    async fn announce(&mut self, session: &str, agent: AgentKind) {
        self.feed(AgentOutput::Event(EventKind::SessionStarted {
            agent,
            agent_session_id: Some(format!("agent-of-{session}")),
            model: None,
            cli_version: None,
            cwd: self.project.display().to_string(),
        }));
        self.event(session, |kind| {
            matches!(kind, EventKind::SessionStarted { .. })
        })
        .await;
    }

    /// Makes the agent launched last report `output`.
    fn feed(&self, output: AgentOutput) {
        let feeds = self.stage.feeds.lock().unwrap();
        let last = feeds.last().expect("an agent was launched");
        last.send(output).expect("the agent is running");
    }

    async fn want_a_plan(&self, session: &str) {
        self.core
            .set_plan_gate(session, true)
            .await
            .expect("the gate is set");
    }

    /// A tool call of the session's agent, asked in the background.
    fn call(&self, session: &str, tool: &str, input: Value) -> JoinHandle<BrokerAnswer> {
        let (core, tool) = (Arc::clone(&self.core), tool.to_owned());
        let agent = format!("agent-of-{session}");
        tokio::spawn(async move { core.ask_permission(Some(&agent), None, &tool, &input).await })
    }

    /// Whether the agent may write the file now, without any card.
    async fn may_write(&self, session: &str, path: &str) -> bool {
        let input = json!({ "file_path": path, "content": "x" });
        let answer = tokio::time::timeout(STEP_TIMEOUT, self.call(session, "Write", input));
        answer
            .await
            .expect("no card is waited on")
            .expect("answered")
            .allow
    }

    fn use_plan(&self, session: &str, tool: PlanTool, input: Value) -> JoinHandle<PlanReply> {
        let (core, key) = (Arc::clone(&self.core), self.key_of(session));
        tokio::spawn(async move { core.use_plan(&key, tool, &input).await })
    }

    fn key_of(&self, session: &str) -> String {
        let launches = self.stage.launches.lock().unwrap();
        let launch = launches.iter().rev().find(|it| it.session_id == session);
        let key = launch.expect("launched").plan_key.clone();
        key.expect("the agent was given a key")
    }

    /// Proposes a plan and gives its card, with the call that waits for it.
    async fn propose(&mut self, session: &str, plan: Value) -> (Card, JoinHandle<PlanReply>) {
        let waiting = self.use_plan(session, PlanTool::Propose, plan);
        let shown = self
            .event(session, |kind| {
                matches!(kind, EventKind::PlanProposed { .. })
            })
            .await;
        let EventKind::PlanProposed {
            request_id,
            fingerprint,
            note,
            lines,
        } = shown
        else {
            unreachable!("waited for it")
        };
        let card = Card {
            request_id,
            fingerprint,
            note,
            lines,
        };
        (card, waiting)
    }

    fn answer(&self, card: &Card, approve: bool) -> Result<(), AnswerError> {
        self.core
            .answer_plan(&card.request_id, &card.fingerprint, approve)
    }

    async fn approved(&mut self, session: &str, plan: Value) -> Card {
        let (card, waiting) = self.propose(session, plan).await;
        self.answer(&card, true).expect("the card waits");
        let reply = waiting.await.expect("answered");
        assert!(reply.done, "{}", reply.text);
        card
    }

    async fn finish(&self, session: &str, step: u32) -> PlanReply {
        self.use_plan(session, PlanTool::FinishStep, json!({ "step": step }))
            .await
            .expect("answered")
    }

    fn stored(&self, session: &str) -> Vec<EventKind> {
        let events = self.core.events_after(session, 0).expect("readable");
        events.into_iter().map(|event| event.kind).collect()
    }

    /// The tools a card was shown for, and those Phoenix turned down for want
    /// of a plan without one.
    fn asked_and_held(&self, session: &str) -> (Vec<String>, Vec<String>) {
        let (mut asked, mut held) = (Vec::new(), Vec::new());
        let mut last = String::new();
        for kind in self.stored(session) {
            match kind {
                EventKind::PermissionRequested {
                    tool, fingerprint, ..
                } => {
                    if !fingerprint.is_empty() {
                        asked.push(tool.clone());
                    }
                    last = tool;
                }
                EventKind::PermissionResolved {
                    decision: Decision::Deny,
                    source: DecisionSource::Plan,
                    ..
                } => held.push(last.clone()),
                _ => {}
            }
        }
        (asked, held)
    }
}

fn loosest(shell_mode: ShellMode, approval: CodexApproval) -> PermissionSettings {
    let allowed = |pattern| CommandRule::new(pattern, RuleDecision::Allow).expect("valid rule");
    PermissionSettings {
        shell_mode,
        file_mode: FileMode::FreeInProject,
        rules: vec![allowed("cargo *"), allowed("npm *")],
        codex: CodexAccess {
            approval,
            write_scope: CodexWriteScope::Everywhere,
        },
        codex_warning_hidden: true,
        saved_rules_on: true,
        computer: ComputerUse::Off,
        secret_files_unasked: false,
        spoken_harm_unasked: false,
        spoken_search_unasked: false,
        opened: BTreeSet::new(),
    }
}

/// Answers the next card with `decision`, so that it holds for later calls.
async fn grant(harness: &mut Harness, session: &str, tool: &str, input: Value, answer: Decision) {
    let waiting = harness.call(session, tool, input);
    let asked = harness
        .event(session, |kind| {
            matches!(kind, EventKind::PermissionRequested { fingerprint, .. } if !fingerprint.is_empty())
        })
        .await;
    let EventKind::PermissionRequested {
        request_id,
        fingerprint,
        ..
    } = asked
    else {
        unreachable!("waited for it")
    };
    harness
        .core
        .answer_permission(&request_id, &fingerprint, answer)
        .expect("the card waits");
    assert!(waiting.await.expect("answered").allow);
}

#[tokio::test]
async fn claude_changes_nothing_without_an_approved_plan_whatever_was_allowed_before() {
    for shell_mode in SHELL_MODES {
        let mut harness = harness(&format!("tablo-{shell_mode:?}"));
        harness
            .core
            .set_permission_settings(loosest(ShellMode::AskAlways, CodexApproval::EveryAction));
        let session = harness.session(AgentKind::Claude).await;
        // Kept for the project, and for the session.
        let make = json!({ "command": "make kur" });
        grant(
            &mut harness,
            &session,
            "Bash",
            make.clone(),
            Decision::AllowInProject,
        )
        .await;
        let save = json!({ "ad": "x" });
        let granted = Decision::AllowForSession;
        grant(
            &mut harness,
            &session,
            "mcp__disk__kaydet",
            save.clone(),
            granted,
        )
        .await;
        harness
            .core
            .set_permission_settings(loosest(shell_mode, CodexApproval::EveryAction));
        let before = harness.asked_and_held(&session).0.len();
        harness.want_a_plan(&session).await;

        let calls = [
            ("Write", json!({ "file_path": "a.txt", "content": "x" })),
            ("Bash", json!({ "command": "cargo build" })),
            ("Bash", make),
            ("mcp__disk__kaydet", save),
            (
                "mcp__phoenix__vault_write",
                json!({ "path": "a.md", "text": "x" }),
            ),
            (
                "mcp__phoenix__run_with_secret",
                json!({ "command": "npm view" }),
            ),
        ];
        let count = calls.len();
        for (tool, input) in calls {
            let answer = harness.call(&session, tool, input).await.expect("answered");
            assert!(!answer.allow, "{shell_mode:?} {tool}");
            if tool != "mcp__phoenix__vault_write" {
                assert!(
                    answer.message.contains("propose_plan"),
                    "{}",
                    answer.message
                );
            }
        }
        let read = harness.call(&session, "Read", json!({ "file_path": "a.txt" }));
        assert!(read.await.expect("answered").allow);

        let (asked, held) = harness.asked_and_held(&session);
        assert_eq!(asked.len(), before, "no card was opened: {asked:?}");
        assert_eq!(held.len(), count, "{held:?}");
    }
}

/// What Codex's own approval of a call came to.
async fn codex_asks(harness: &Harness, tool: &str, input: Value) -> bool {
    let (tell, told) = oneshot::channel();
    harness.feed(AgentOutput::Approval(AgentApproval::new(
        Some("oge-1".to_owned()),
        tool.to_owned(),
        input,
        move |allow| tell.send(allow).expect("the test waits"),
    )));
    tokio::time::timeout(STEP_TIMEOUT, told)
        .await
        .expect("no card is waited on")
        .expect("answered")
}

#[tokio::test]
async fn codex_is_made_to_ask_for_everything_and_changes_nothing_without_a_plan() {
    for approval in [
        CodexApproval::EveryAction,
        CodexApproval::WhenNeeded,
        CodexApproval::Never,
    ] {
        for shell_mode in SHELL_MODES {
            let mut harness = harness(&format!("codex-{approval:?}-{shell_mode:?}"));
            harness
                .core
                .set_permission_settings(loosest(shell_mode, approval));
            let session = harness.session(AgentKind::Codex).await;
            harness.feed(AgentOutput::Event(EventKind::TurnFinished {
                is_error: false,
                context: None,
            }));
            harness
                .event(&session, |kind| {
                    matches!(kind, EventKind::TurnFinished { .. })
                })
                .await;
            harness.want_a_plan(&session).await;
            harness
                .core
                .send_message(&session, "yaz".to_owned(), Delivery::Queue)
                .await
                .expect("sent");
            harness
                .event(
                    &session,
                    |kind| matches!(kind, EventKind::UserMessage { text } if text == "yaz"),
                )
                .await;

            let asked_for = harness.stage.launches.lock().unwrap().last().unwrap().codex;
            assert_eq!(asked_for.approval, CodexApproval::EveryAction);
            for (tool, input) in [
                ("fileChange", json!({ "changes": [{ "path": "a.txt" }] })),
                ("commandExecution", json!({ "command": "cargo build" })),
            ] {
                assert!(!codex_asks(&harness, tool, input).await, "{tool}");
            }
            let (asked, held) = harness.asked_and_held(&session);
            assert!(asked.is_empty(), "{asked:?}");
            assert_eq!(held, ["fileChange", "commandExecution"]);
        }
    }
}

#[tokio::test]
async fn codex_at_work_with_more_than_a_plan_allows_is_stopped_at_once() {
    let mut harness = harness("codex-durur");
    harness
        .core
        .set_permission_settings(loosest(ShellMode::NeverAsk, CodexApproval::Never));
    let session = harness.session(AgentKind::Codex).await;

    harness.want_a_plan(&session).await;

    harness
        .event(&session, |kind| {
            matches!(
                kind,
                EventKind::SessionEnded {
                    reason: EndReason::Stopped
                }
            )
        })
        .await;
}

#[tokio::test]
async fn codex_proposes_in_its_own_stream_and_hears_the_answer_there() {
    let mut harness = harness("codex-araci");
    let session = harness.session(AgentKind::Codex).await;
    harness.want_a_plan(&session).await;
    let (tell, told) = oneshot::channel();
    harness.feed(AgentOutput::OwnTool(OwnToolCall::new(
        "propose_plan".to_owned(),
        steps(&[("Yaz", &["a.txt"])]),
        move |done, text| tell.send((done, text.to_owned())).expect("the test waits"),
    )));
    let shown = harness
        .event(&session, |kind| {
            matches!(kind, EventKind::PlanProposed { .. })
        })
        .await;
    let EventKind::PlanProposed {
        request_id,
        fingerprint,
        ..
    } = shown
    else {
        unreachable!("waited for it")
    };

    harness
        .core
        .answer_plan(&request_id, &fingerprint, true)
        .expect("the card waits");

    let (done, text) = told.await.expect("answered");
    assert!(done, "{text}");
    let change = json!({ "changes": [{ "path": "a.txt" }] });
    assert!(codex_asks(&harness, "fileChange", change).await);
    let other = json!({ "changes": [{ "path": "b.txt" }] });
    assert!(!codex_asks(&harness, "fileChange", other).await);
}

#[tokio::test]
async fn approval_ends_as_soon_as_the_plan_changes_and_comes_back_with_a_new_yes() {
    let mut harness = harness("degisir");
    let session = harness.session(AgentKind::Claude).await;
    harness.want_a_plan(&session).await;
    let first = steps(&[("Alanları ekle", &["a.txt"]), ("Sına", &["b.txt"])]);
    let card = harness.approved(&session, first).await;
    assert_eq!(
        card.marks(),
        [("Alanları ekle", PlanMark::New), ("Sına", PlanMark::New)]
    );
    assert!(harness.may_write(&session, "a.txt").await);
    assert!(!harness.may_write(&session, "c.txt").await);

    let longer = steps(&[
        ("Alanları ekle", &["a.txt"]),
        ("Göç betiği", &["c.txt"]),
        ("Sına", &["b.txt"]),
    ]);
    let (card, waiting) = harness.propose(&session, longer).await;

    // Before any answer.
    assert!(!harness.may_write(&session, "a.txt").await);
    assert!(!harness.may_write(&session, "c.txt").await);
    harness.answer(&card, true).expect("the card waits");
    assert!(waiting.await.expect("answered").done);
    assert!(harness.may_write(&session, "a.txt").await);
    assert!(harness.may_write(&session, "c.txt").await);
}

#[tokio::test]
async fn finished_step_closes_its_files_and_stays_finished_in_the_next_plan() {
    let mut harness = harness("biten");
    let session = harness.session(AgentKind::Claude).await;
    harness.want_a_plan(&session).await;
    let plan = steps(&[("Bir", &["a.txt"]), ("İki", &["b.txt"]), ("Üç", &["c.txt"])]);
    harness.approved(&session, plan).await;

    assert!(harness.finish(&session, 1).await.done);

    assert!(!harness.may_write(&session, "a.txt").await);
    assert!(harness.may_write(&session, "b.txt").await);
    for wrong in [0, 4] {
        assert!(!harness.finish(&session, wrong).await.done, "{wrong}");
    }

    let mut next = steps(&[
        ("Bir", &["a.txt"]),
        ("Yeni", &["d.txt"]),
        ("Üç", &["c.txt"]),
    ]);
    next["note"] = json!("Eski kayıtlar eksik.");
    let (card, _) = harness.propose(&session, next).await;
    assert_eq!(card.note.as_deref(), Some("Eski kayıtlar eksik."));
    assert_eq!(
        card.marks(),
        [
            ("Bir", PlanMark::Finished),
            ("Yeni", PlanMark::Added),
            ("Üç", PlanMark::Kept),
            ("İki", PlanMark::Removed),
        ]
    );
    // The words of a finished step changed: that is work still to do.
    let reworded = steps(&[("Bir, yeniden", &["a.txt"])]);
    let (card, _) = harness.propose(&session, reworded).await;
    assert_eq!(card.marks()[0], ("Bir, yeniden", PlanMark::Added));
}

#[tokio::test]
async fn answer_counts_once_and_only_for_the_plan_the_user_saw() {
    let mut harness = harness("parmak-izi");
    let session = harness.session(AgentKind::Claude).await;
    harness.want_a_plan(&session).await;
    let (old, first) = harness
        .propose(&session, steps(&[("Bir", &["a.txt"])]))
        .await;
    let (new, second) = harness
        .propose(&session, steps(&[("İki", &["b.txt"])]))
        .await;

    // The earlier card went with its plan.
    assert_eq!(harness.answer(&old, true), Err(AnswerError::NotWaiting));
    assert!(!first.await.expect("answered").done);
    let mixed = harness
        .core
        .answer_plan(&new.request_id, &old.fingerprint, true);
    assert_eq!(mixed, Err(AnswerError::FingerprintMismatch));
    assert!(!harness.may_write(&session, "b.txt").await);
    harness.answer(&new, true).expect("still waiting");
    assert_eq!(harness.answer(&new, true), Err(AnswerError::NotWaiting));
    assert!(second.await.expect("answered").done);
    assert!(harness.may_write(&session, "b.txt").await);
    assert!(!harness.may_write(&session, "a.txt").await);
}

#[tokio::test]
async fn plan_of_an_ended_session_cannot_be_approved() {
    let mut harness = harness("kapali-oturum");
    let session = harness.session(AgentKind::Claude).await;
    harness.want_a_plan(&session).await;
    let (card, waiting) = harness
        .propose(&session, steps(&[("Bir", &["a.txt"])]))
        .await;
    let key = harness.key_of(&session);

    harness.core.stop_session(&session).await.expect("stops");
    harness
        .event(&session, |kind| {
            matches!(kind, EventKind::SessionEnded { .. })
        })
        .await;

    assert_eq!(harness.answer(&card, true), Err(AnswerError::NotWaiting));
    assert!(!waiting.await.expect("answered").done);
    let late = steps(&[("Bir", &["a.txt"])]);
    let reply = harness.core.use_plan(&key, PlanTool::Propose, &late).await;
    assert!(!reply.done);
}

#[tokio::test]
async fn no_reaches_the_agent_and_the_gate_stays_shut() {
    let mut harness = harness("red");
    let session = harness.session(AgentKind::Claude).await;
    harness.want_a_plan(&session).await;
    let plan = steps(&[("Bir", &["a.txt"])]);
    let (card, waiting) = harness.propose(&session, plan).await;

    harness.answer(&card, false).expect("the card waits");

    let reply = waiting.await.expect("answered");
    assert!(!reply.done);
    assert!(reply.text.contains("said no"), "{}", reply.text);
    assert!(!harness.may_write(&session, "a.txt").await);
    assert!(!harness.finish(&session, 1).await.done);
}

#[tokio::test(start_paused = true)]
async fn plan_nobody_answers_is_refused_and_the_agent_hears_why() {
    let mut harness = harness("zaman-asimi");
    let session = harness.session(AgentKind::Claude).await;
    harness.want_a_plan(&session).await;
    let plan = steps(&[("Bir", &["a.txt"])]);
    let (card, waiting) = harness.propose(&session, plan).await;

    tokio::time::sleep(phoenix_permission::ANSWER_TIMEOUT).await;

    let reply = waiting.await.expect("answered");
    assert!(!reply.done);
    assert!(reply.text.contains("Nobody answered"), "{}", reply.text);
    assert_eq!(harness.answer(&card, true), Err(AnswerError::NotWaiting));
    assert!(harness.stored(&session).iter().any(|kind| matches!(
        kind,
        EventKind::PlanResolved {
            approved: false,
            source: DecisionSource::Timeout,
            ..
        }
    )));
    assert!(!harness.may_write(&session, "a.txt").await);
}

#[tokio::test]
async fn card_that_waits_when_a_plan_is_wanted_closes_and_its_call_does_not_run() {
    let mut harness = harness("acik-kart");
    let session = harness.session(AgentKind::Claude).await;
    let waiting = harness.call(&session, "Bash", json!({ "command": "make kur" }));
    harness
        .event(&session, |kind| {
            matches!(kind, EventKind::PermissionRequested { .. })
        })
        .await;

    harness.want_a_plan(&session).await;

    let answer = tokio::time::timeout(STEP_TIMEOUT, waiting)
        .await
        .expect("the card closes by itself")
        .expect("answered");
    assert!(!answer.allow);
    assert_eq!(harness.asked_and_held(&session).1, ["Bash"]);
}

/// The runtime has one thread, so the call that waits hears of the yes only
/// after the user has asked for a plan too.
#[tokio::test]
async fn yes_to_a_call_counts_no_more_once_a_plan_is_wanted_before_it_runs() {
    let mut harness = harness("ayni-an");
    let session = harness.session(AgentKind::Claude).await;
    let waiting = harness.call(&session, "Bash", json!({ "command": "make kur" }));
    let asked = harness
        .event(&session, |kind| {
            matches!(kind, EventKind::PermissionRequested { .. })
        })
        .await;
    let EventKind::PermissionRequested {
        request_id,
        fingerprint,
        ..
    } = asked
    else {
        unreachable!("waited for it")
    };

    harness
        .core
        .answer_permission(&request_id, &fingerprint, Decision::AllowOnce)
        .expect("the card waits");
    harness.want_a_plan(&session).await;

    let answer = waiting.await.expect("answered");
    assert!(!answer.allow);
    assert!(
        answer.message.contains("propose_plan"),
        "{}",
        answer.message
    );
    assert_eq!(harness.asked_and_held(&session).1, ["Bash"]);
}

/// A vault every agent may read and write, by its folder.
fn open_vault(harness: &Harness) -> PathBuf {
    let vault = harness.folder.join("vault");
    std::fs::create_dir(&vault).expect("the vault is made");
    let settings = VaultSettings {
        on: true,
        folder: Some(vault.display().to_string()),
        agents_read: true,
        shell_agents_read: true,
        agents_write: true,
        ..VaultSettings::default()
    };
    let door = Arc::clone(harness.core.vault());
    door.save(settings, &harness.core.folders_in_use())
        .expect("the settings are saved");
    vault
}

/// What the agent started last opens the vault with.
fn vault_key(harness: &Harness) -> String {
    let launches = harness.stage.launches.lock().unwrap();
    let launch = launches.last().expect("launched");
    launch
        .vault
        .as_ref()
        .expect("the vault is open")
        .key
        .clone()
}

/// Gemini asks in its own stream, and then the helper brings the call.
#[tokio::test]
async fn note_agreed_to_in_the_agents_stream_is_written_without_a_second_card() {
    let mut harness = harness("not-akis");
    let vault = open_vault(&harness);
    let session = harness.session(AgentKind::Gemini).await;
    let note = json!({ "path": "a.md", "text": "x" });
    let (reply, heard) = oneshot::channel();
    harness.feed(AgentOutput::Approval(AgentApproval::new(
        Some("cagri-1".to_owned()),
        "mcp__phoenix__vault_write".to_owned(),
        note.clone(),
        move |allow| {
            let _ = reply.send(allow);
        },
    )));
    let asked = |kind: &EventKind| matches!(kind, EventKind::PermissionRequested { .. });
    let EventKind::PermissionRequested {
        request_id,
        fingerprint,
        ..
    } = harness.event(&session, asked).await
    else {
        unreachable!("waited for it")
    };
    harness
        .core
        .answer_permission(&request_id, &fingerprint, Decision::AllowOnce)
        .expect("the card waits");
    assert!(heard.await.expect("answered"));

    let key = vault_key(&harness);
    let written = harness.core.use_vault(&key, VaultTool::Write, &note);
    let answer = tokio::time::timeout(Duration::from_secs(5), written)
        .await
        .expect("nobody is asked again");

    assert!(answer.done, "{}", answer.text);
    assert!(vault.join("a.md").exists());
    let stored = harness.stored(&session);
    assert_eq!(stored.iter().filter(|kind| asked(kind)).count(), 1);
}

/// Gemini's CLI gives up on a tool after three minutes, and never on a
/// question.
#[tokio::test]
async fn plan_asked_about_in_the_agents_stream_is_answered_before_its_call_comes() {
    let mut harness = harness("plan-akis");
    let session = harness.session(AgentKind::Gemini).await;
    harness.want_a_plan(&session).await;
    let plan = json!({ "steps": [{ "text": "Yaz", "paths": ["a.txt"] }] });
    let (reply, mut heard) = oneshot::channel();
    harness.feed(AgentOutput::Approval(AgentApproval::new(
        Some("cagri-1".to_owned()),
        "mcp__phoenix__propose_plan".to_owned(),
        plan.clone(),
        move |allow| {
            let _ = reply.send(allow);
        },
    )));
    let proposed = |kind: &EventKind| matches!(kind, EventKind::PlanProposed { .. });
    let EventKind::PlanProposed {
        request_id,
        fingerprint,
        ..
    } = harness.event(&session, proposed).await
    else {
        unreachable!("waited for it")
    };
    assert!(heard.try_recv().is_err(), "it waits for the user");
    harness
        .core
        .answer_plan(&request_id, &fingerprint, true)
        .expect("the card waits");
    assert!(heard.await.expect("answered"));

    let key = {
        let launches = harness.stage.launches.lock().unwrap();
        let launch = launches.last().expect("launched");
        launch.plan_key.clone().expect("it has the plan's tools")
    };
    let used = harness.core.use_plan(&key, PlanTool::Propose, &plan);
    let answer = tokio::time::timeout(Duration::from_secs(5), used)
        .await
        .expect("nobody is asked again");

    assert!(answer.done, "{}", answer.text);
    let stored = harness.stored(&session);
    assert_eq!(stored.iter().filter(|kind| proposed(kind)).count(), 1);

    // The answer was for one call. The same plan once more is a new question.
    let again = harness.core.use_plan(&key, PlanTool::Propose, &plan);
    let waited = tokio::time::timeout(Duration::from_millis(300), again).await;
    assert!(waited.is_err(), "it waits for the user again");
    let stored = harness.stored(&session);
    assert_eq!(stored.iter().filter(|kind| proposed(kind)).count(), 2);
}

#[tokio::test]
async fn note_the_user_agreed_to_is_not_written_once_a_plan_is_wanted() {
    let mut harness = harness("not");
    let vault = open_vault(&harness);
    let session = harness.session(AgentKind::Claude).await;
    let note = json!({ "path": "a.md", "text": "x" });
    let tool = "mcp__phoenix__vault_write";
    grant(
        &mut harness,
        &session,
        tool,
        note.clone(),
        Decision::AllowOnce,
    )
    .await;
    harness.want_a_plan(&session).await;

    let key = vault_key(&harness);
    let answer = harness.core.use_vault(&key, VaultTool::Write, &note).await;

    assert!(!answer.done);
    assert!(answer.text.contains("propose_plan"), "{}", answer.text);
    assert!(!vault.join("a.md").exists());
}

#[tokio::test]
async fn secret_is_not_even_asked_for_without_a_plan() {
    let mut harness = harness("sir");
    let session = harness.session(AgentKind::Claude).await;
    harness.want_a_plan(&session).await;

    let names = ["ANAHTAR".to_owned()];
    let run = harness
        .core
        .run_with_secret(&session, "npm view", &names)
        .await;

    assert!(!run.ran);
    assert!(run.output.contains("propose_plan"), "{}", run.output);
    let stored = harness.stored(&session);
    let asked = |kind: &EventKind| matches!(kind, EventKind::SecretRequested { .. });
    assert!(!stored.iter().any(asked));
}

#[tokio::test]
async fn turning_the_wish_off_ends_the_approval_and_the_old_rules_hold_again() {
    let mut harness = harness("kapat");
    let session = harness.session(AgentKind::Claude).await;
    assert!(harness.may_write(&session, "a.txt").await);
    let plan = || steps(&[("Bir", &["a.txt"])]);
    let unasked = harness.use_plan(&session, PlanTool::Propose, plan());
    let reply = unasked.await.expect("answered");
    assert!(!reply.done);
    assert!(reply.text.contains("not asked for a plan"));
    harness.want_a_plan(&session).await;
    harness.approved(&session, plan()).await;

    let core = Arc::clone(&harness.core);
    core.set_plan_gate(&session, false).await.expect("set");
    assert!(harness.may_write(&session, "c.txt").await);

    harness.want_a_plan(&session).await;
    assert!(!harness.may_write(&session, "a.txt").await);
    let (card, waiting) = harness.propose(&session, plan()).await;
    core.set_plan_gate(&session, false).await.expect("set");
    assert_eq!(harness.answer(&card, true), Err(AnswerError::NotWaiting));
    let reply = waiting.await.expect("answered");
    assert!(
        reply.text.contains("not asked for a plan"),
        "{}",
        reply.text
    );
    assert!(matches!(
        core.set_plan_gate("yok", true).await,
        Err(CoreError::UnknownSession)
    ));
}

#[tokio::test]
async fn agent_hears_of_the_wish_with_each_message_until_a_plan_is_approved() {
    let mut harness = harness("haber");
    let session = harness.session(AgentKind::Claude).await;
    harness.want_a_plan(&session).await;
    let send = async |harness: &mut Harness, text: &str| {
        let core = Arc::clone(&harness.core);
        core.send_message(&session, text.to_owned(), Delivery::Interject)
            .await
            .expect("sent");
        harness
            .event(
                &session,
                |kind| matches!(kind, EventKind::UserMessage { text: said } if said == text),
            )
            .await;
        tokio::task::yield_now().await;
        let received = harness.stage.received.lock().unwrap();
        received.last().expect("delivered").clone()
    };

    let before = send(&mut harness, "ekle").await;
    assert!(before.contains("propose_plan"), "{before}");
    assert!(before.ends_with("ekle"));
    let plan = steps(&[("Bir", &["a.txt"])]);
    harness.approved(&session, plan).await;
    assert_eq!(send(&mut harness, "sürdür").await, "sürdür");
}

#[tokio::test]
async fn work_handed_to_a_new_agent_goes_by_the_plan_that_holds_where_it_came_from() {
    let mut harness = harness("devir");
    let main = harness.session(AgentKind::Claude).await;
    harness.want_a_plan(&main).await;
    let plan = steps(&[("Bir", &["a.txt"]), ("İki", &["b.txt"])]);
    harness.approved(&main, plan).await;
    let core = Arc::clone(&harness.core);
    let (_, helper) = core
        .hand_off_to_new(&main, AgentKind::Claude, "sen yap".to_owned())
        .await
        .expect("handed over");
    harness.announce(&helper, AgentKind::Claude).await;

    assert!(harness.may_write(&helper, "a.txt").await);
    assert!(!harness.may_write(&helper, "c.txt").await);
    // Done there is done for both.
    assert!(harness.finish(&helper, 1).await.done);
    assert!(!harness.may_write(&main, "a.txt").await);

    // The main plan changes: nothing holds below either, until the new yes.
    let changed = steps(&[("İki", &["b.txt"]), ("Üç", &["c.txt"])]);
    let (card, waiting) = harness.propose(&main, changed).await;
    assert!(!harness.may_write(&helper, "b.txt").await);
    harness.answer(&card, true).expect("the card waits");
    assert!(waiting.await.expect("answered").done);
    assert!(harness.may_write(&helper, "c.txt").await);

    // A plan of its own takes the other one's place.
    let own = steps(&[("Kendi", &["d.txt"])]);
    let (card, waiting) = harness.propose(&helper, own).await;
    assert!(!harness.may_write(&helper, "c.txt").await);
    harness.answer(&card, true).expect("the card waits");
    assert!(waiting.await.expect("answered").done);
    assert!(harness.may_write(&helper, "d.txt").await);
    assert!(!harness.may_write(&main, "d.txt").await);

    core.set_plan_gate(&main, false).await.expect("set");
    assert!(harness.may_write(&main, "z.txt").await);
    assert!(!harness.may_write(&helper, "z.txt").await);
}

#[tokio::test]
async fn helper_falls_with_the_main_sessions_approval() {
    let mut harness = harness("devir-duser");
    let main = harness.session(AgentKind::Claude).await;
    harness.want_a_plan(&main).await;
    let plan = steps(&[("Bir", &["a.txt"])]);
    harness.approved(&main, plan).await;
    let core = Arc::clone(&harness.core);
    let (_, helper) = core
        .hand_off_to_new(&main, AgentKind::Claude, "sen yap".to_owned())
        .await
        .expect("handed over");
    harness.announce(&helper, AgentKind::Claude).await;
    assert!(harness.may_write(&helper, "a.txt").await);

    core.set_plan_gate(&main, false).await.expect("set");

    assert!(!harness.may_write(&helper, "a.txt").await);
}

#[tokio::test]
async fn branch_and_moved_chat_take_the_wish_along_but_no_approval() {
    let mut harness = harness("catal");
    let main = harness.session(AgentKind::Claude).await;
    harness.want_a_plan(&main).await;
    harness.approved(&main, steps(&[("Bir", &["a.txt"])])).await;
    for kind in [
        EventKind::AssistantText {
            text: "Bitti.".to_owned(),
        },
        EventKind::TurnFinished {
            is_error: false,
            context: None,
        },
    ] {
        harness.feed(AgentOutput::Event(kind));
    }
    harness
        .event(&main, |kind| matches!(kind, EventKind::TurnFinished { .. }))
        .await;
    let core = Arc::clone(&harness.core);
    let record = core.events_after(&main, 0).expect("readable");
    let said = |event: &&Event| matches!(event.kind, EventKind::AssistantText { .. });
    let seq = record.iter().rfind(said).expect("a message").seq;

    let branch = core.fork_session(&main, seq).expect("branched");
    core.send_message(&branch, "başka yol".to_owned(), Delivery::Queue)
        .await
        .expect("starts");
    harness.announce(&branch, AgentKind::Claude).await;
    assert!(!harness.may_write(&branch, "a.txt").await);
    assert!(harness.may_write(&main, "a.txt").await);

    core.save_workspace_settings(WorkspaceSettings {
        moving_chats_on: true,
        ..WorkspaceSettings::default()
    })
    .expect("saved");
    let preview = core
        .preview_move(&main, AgentKind::Codex)
        .expect("can move");
    let moved = core
        .move_session(&main, AgentKind::Codex, &preview.fingerprint)
        .await
        .expect("moved");
    harness.announce(&moved, AgentKind::Codex).await;
    let change = json!({ "changes": [{ "path": "a.txt" }] });
    assert!(!codex_asks(&harness, "fileChange", change).await);
}

#[tokio::test]
async fn approval_comes_back_from_the_record_with_what_was_finished() {
    let mut first = harness("yeniden");
    let session = first.session(AgentKind::Claude).await;
    first.want_a_plan(&session).await;
    let plan = steps(&[("Bir", &["a.txt"]), ("İki", &["b.txt"])]);
    first.approved(&session, plan).await;
    assert!(first.finish(&session, 1).await.done);

    let mut again = first.reopened().await;
    let core = Arc::clone(&again.core);
    core.send_message(&session, "sürdür".to_owned(), Delivery::Queue)
        .await
        .expect("goes on");
    again.announce(&session, AgentKind::Claude).await;

    assert!(again.may_write(&session, "b.txt").await);
    assert!(!again.may_write(&session, "a.txt").await);
    assert!(!again.may_write(&session, "c.txt").await);
}

#[tokio::test]
async fn approval_on_record_for_other_steps_does_not_come_back() {
    let mut first = harness("kurcalanmis");
    let session = first.session(AgentKind::Claude).await;
    first.want_a_plan(&session).await;
    first.core.stop_all_sessions().await;
    let line = |path: &str| PlanLine {
        text: "Bir".to_owned(),
        paths: vec![path.to_owned()],
        mark: PlanMark::New,
    };
    let store = store_in(&first.folder);
    for kind in [
        EventKind::PlanProposed {
            request_id: "p-1".to_owned(),
            fingerprint: "iz".to_owned(),
            note: None,
            lines: vec![line("a.txt")],
        },
        EventKind::PlanResolved {
            request_id: "p-1".to_owned(),
            approved: true,
            source: DecisionSource::Desktop,
            digest: Some(json!([["Bir", ["b.txt"]]]).to_string()),
        },
    ] {
        store.append(&session, 1, &kind).expect("written");
    }
    drop(store);

    let mut again = first.reopened().await;
    let core = Arc::clone(&again.core);
    core.send_message(&session, "sürdür".to_owned(), Delivery::Queue)
        .await
        .expect("goes on");
    again.announce(&session, AgentKind::Claude).await;

    assert!(!again.may_write(&session, "a.txt").await);
    assert!(!again.may_write(&session, "b.txt").await);
}

#[tokio::test]
async fn plan_too_long_or_unclear_is_turned_down_with_the_reason_and_changes_nothing() {
    let mut harness = harness("sinir");
    let session = harness.session(AgentKind::Claude).await;
    harness.want_a_plan(&session).await;
    harness
        .approved(&session, steps(&[("Bir", &["a.txt"])]))
        .await;
    let long = "a".repeat(401);
    let many = vec![json!({ "text": "x" }); 41];
    let paths = vec!["a.txt"; 21];
    let whole = harness.project.display().to_string();
    for (plan, reason) in [
        (json!({}), "list of steps"),
        (json!({ "steps": [] }), "list of steps"),
        (json!({ "steps": many }), "40 steps"),
        (steps(&[(&long, &[])]), "400 characters"),
        (steps(&[("  ", &[])]), "400 characters"),
        (
            json!({ "steps": [{ "text": "x", "paths": paths }] }),
            "20 at most",
        ),
        (
            json!({ "steps": [{ "text": "x", "paths": "a" }] }),
            "20 at most",
        ),
        (steps(&[("x", &[&long])]), "260 characters"),
        (steps(&[("x", &[""])]), "is empty"),
        (steps(&[("x", &["a\u{202e}txt.exe"])]), "cannot be seen"),
        (steps(&[("x", &["./"])]), "whole project"),
        (steps(&[("x", &["alt/../../"])]), "whole project"),
        (steps(&[("x", &[&whole])]), "whole project"),
        (
            steps(&[("ghp_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789", &[])]),
            "secret",
        ),
    ] {
        let reply = harness
            .use_plan(&session, PlanTool::Propose, plan.clone())
            .await
            .expect("answered");
        assert!(!reply.done, "{plan}");
        assert!(reply.text.contains(reason), "{plan}: {}", reply.text);
    }
    // None of them was a plan, so the approved one still holds.
    assert!(harness.may_write(&session, "a.txt").await);
}

#[tokio::test]
async fn what_cannot_be_seen_in_a_step_is_written_out_on_its_card() {
    let mut harness = harness("gorunmez");
    let session = harness.session(AgentKind::Claude).await;
    harness.want_a_plan(&session).await;

    let plan = steps(&[("Sil\u{202e}me\n\tyok", &["a.txt"])]);
    let (card, _) = harness.propose(&session, plan).await;

    assert_eq!(card.lines[0].text, "Sil<U+202E>me yok");
}

#[tokio::test]
async fn one_agents_key_does_not_speak_for_another() {
    let mut harness = harness("anahtar");
    let one = harness.session(AgentKind::Claude).await;
    let other = harness.session(AgentKind::Claude).await;
    harness.want_a_plan(&one).await;
    harness.want_a_plan(&other).await;

    let plan = steps(&[("Bir", &["a.txt"])]);
    let (_, _waiting) = harness.propose(&one, plan.clone()).await;

    let proposed = |kind: &EventKind| matches!(kind, EventKind::PlanProposed { .. });
    assert!(harness.stored(&one).iter().any(proposed));
    assert!(!harness.stored(&other).iter().any(proposed));
    // Its session's id is no key.
    let reply = harness
        .core
        .use_plan(&other, PlanTool::Propose, &plan)
        .await;
    assert!(!reply.done);
    assert!(!harness.stored(&other).iter().any(proposed));
}

#[tokio::test]
async fn same_plan_again_and_again_is_noticed_like_any_other_call() {
    let mut harness = harness("dongu");
    let session = harness.session(AgentKind::Codex).await;

    for nth in 0..WARN_AT {
        harness.feed(AgentOutput::Event(EventKind::ToolStarted {
            tool_use_id: format!("cagri-{nth}"),
            tool: "mcp__phoenix__propose_plan".to_owned(),
            input: steps(&[("Bir", &["a.txt"])]),
        }));
    }

    harness
        .event(
            &session,
            |kind| matches!(kind, EventKind::RepeatedToolCall { count, .. } if *count == WARN_AT),
        )
        .await;
}

fn larger_text() -> Value {
    json!({ "settings": [{ "setting": "text_size", "value": "110" }] })
}

/// It changes nothing, so neither the plan nor the user holds it up.
#[tokio::test]
async fn draft_of_settings_is_shown_while_a_plan_is_wanted_and_waits_for_nobody() {
    let mut harness = harness("ayar-taslagi");
    let session = harness.session(AgentKind::Codex).await;
    harness.want_a_plan(&session).await;
    let (reply, heard) = oneshot::channel();

    harness.feed(AgentOutput::OwnTool(OwnToolCall::new(
        "propose_settings".to_owned(),
        larger_text(),
        move |done, text| {
            let _ = reply.send((done, text.to_owned()));
        },
    )));

    let (done, text) = tokio::time::timeout(STEP_TIMEOUT, heard)
        .await
        .expect("nobody is waited for")
        .expect("answered");
    assert!(done && text.contains("Nothing has changed"), "{text}");
    let drafted = |kind: &EventKind| matches!(kind, EventKind::SettingsDrafted { .. });
    assert!(harness.stored(&session).iter().any(drafted));

    let session = harness.session(AgentKind::Claude).await;
    harness.want_a_plan(&session).await;
    let tool = "mcp__phoenix__propose_settings";
    let asked = harness.call(&session, tool, larger_text());
    let answer = tokio::time::timeout(STEP_TIMEOUT, asked).await;
    assert!(answer.expect("no card").expect("answered").allow);
}

#[tokio::test]
async fn drafts_of_settings_are_counted_by_turn_and_end_with_the_session() {
    let mut harness = harness("ayar-taslagi-tur");
    let session = harness.session(AgentKind::Claude).await;
    let key = harness.key_of(&session);
    let shown = |harness: &Harness| harness.core.propose_settings(&key, &larger_text()).shown;
    while shown(&harness) {}
    harness.feed(AgentOutput::Event(EventKind::TurnFinished {
        is_error: false,
        context: None,
    }));
    let finished = |kind: &EventKind| matches!(kind, EventKind::TurnFinished { .. });
    harness.event(&session, finished).await;
    assert!(
        !shown(&harness),
        "the turn that showed too many is the last"
    );

    harness
        .core
        .send_message(&session, "daha büyük".to_owned(), Delivery::Queue)
        .await
        .expect("sent");
    let sent = |kind: &EventKind| matches!(kind, EventKind::UserMessage { .. });
    harness.event(&session, sent).await;
    tokio::time::timeout(STEP_TIMEOUT, async {
        while !shown(&harness) {
            tokio::task::yield_now().await;
        }
    })
    .await
    .expect("a new turn starts over");

    harness.core.stop_all_sessions().await;
    assert!(!shown(&harness));
}

// The skills, which the helper asks for with the same key.

impl Harness {
    /// A skill of this name whose text is `text`, below the test's folder.
    fn put_skill(&self, below: &str, name: &str, text: &str) {
        let folder = self.folder.join(below).join(name);
        std::fs::create_dir_all(&folder).expect("the folder is made");
        let text = format!("---\nname: {name}\ndescription: {name} için\n---\n{text}\n");
        std::fs::write(folder.join("SKILL.md"), text).expect("written");
    }

    async fn skill(&self, session: &str, input: Value) -> (bool, String) {
        let answer = self.core.use_skill(&self.key_of(session), &input).await;
        (answer.done, answer.text)
    }

    /// What the agent launched last was told when it started.
    fn told(&self) -> String {
        let launches = self.stage.launches.lock().unwrap();
        let last = launches.last().expect("launched");
        last.instructions.clone().unwrap_or_default()
    }
}

#[tokio::test]
async fn every_agent_is_told_of_phoenixs_skills_and_only_of_those() {
    let mut harness = harness("beceri-duyuru");
    harness.session(AgentKind::Claude).await;
    assert_eq!(harness.told(), WHAT_THE_USER_SEES, "there is none yet");
    harness.put_skill("beceriler", "ozet", "Bizden.");
    harness.put_skill("ev/.claude/skills", "kendinin", "Programdan.");

    for agent in [AgentKind::Claude, AgentKind::Codex, AgentKind::Gemini] {
        harness.session(agent).await;
        let told = harness.told();
        assert!(told.contains("- ozet: ozet için"), "{agent:?}: {told}");
        assert!(told.contains("use_skill"), "{agent:?}: {told}");
        assert!(!told.contains("kendinin"), "{agent:?}: {told}");
    }
}

#[tokio::test]
async fn skill_comes_from_phoenix_first_and_then_from_the_agents_own_program() {
    let mut harness = harness("beceri-sira");
    let own = [
        (AgentKind::Claude, "ev/.claude/skills"),
        (AgentKind::Gemini, "ev/.gemini/config/skills"),
    ];
    for (agent, folder) in own {
        let name = format!("{agent:?}").to_lowercase();
        harness.put_skill(folder, "ozet", "Programdan.");
        harness.put_skill(folder, &name, "Yalnız programda.");
    }
    harness.put_skill("proje/.agents/skills", "projenin", "Projeden.");
    let (claude, gemini) = (
        harness.session(AgentKind::Claude).await,
        harness.session(AgentKind::Gemini).await,
    );
    let ozet = || json!({ "name": "ozet" });

    let (done, text) = harness.skill(&claude, ozet()).await;
    assert!(done && text.contains("Programdan."), "{text}");
    harness.put_skill("beceriler", "ozet", "Bizden.");
    for session in [&claude, &gemini] {
        let (done, text) = harness.skill(session, ozet()).await;
        assert!(done && text.contains("Bizden."), "{text}");
        assert!(!text.contains("Programdan."), "{text}");
    }

    // Each program's own are for its agent alone.
    let asked = |name: &str| json!({ "name": name });
    assert!(harness.skill(&claude, asked("claude")).await.0);
    assert!(harness.skill(&gemini, asked("gemini")).await.0);
    assert!(!harness.skill(&claude, asked("gemini")).await.0);
    assert!(harness.skill(&gemini, asked("projenin")).await.0);
    assert!(!harness.skill(&claude, asked("projenin")).await.0);
    assert!(!harness.core.use_skill("yanlis", &ozet()).await.done);
}

#[tokio::test]
async fn claudes_own_skill_gives_way_to_phoenixs_of_the_same_name() {
    let mut harness = harness("beceri-oncelik");
    harness.put_skill("beceriler", "ozet", "Bizden.");
    let session = harness.session(AgentKind::Claude).await;

    let asked = harness.call(&session, "Skill", json!({ "skill": "ozet" }));
    let answer = tokio::time::timeout(STEP_TIMEOUT, asked)
        .await
        .expect("no card")
        .expect("answered");
    assert!(!answer.allow);
    assert!(answer.message.contains("use_skill"), "{}", answer.message);
    let refused = |kind: &EventKind| {
        matches!(
            kind,
            EventKind::PermissionResolved {
                decision: Decision::Deny,
                source: DecisionSource::Rule,
                ..
            }
        )
    };
    assert!(harness.stored(&session).iter().any(refused));

    // Another one goes its usual way: to a card or through, never away.
    let other = harness.call(&session, "Skill", json!({ "skill": "baska" }));
    match tokio::time::timeout(Duration::from_millis(300), other).await {
        Ok(answer) => assert!(answer.expect("answered").allow),
        Err(_) => harness
            .stored(&session)
            .iter()
            .any(|kind| matches!(kind, EventKind::PermissionRequested { input, .. } if input["skill"] == "baska"))
            .then_some(())
            .expect("a card waits"),
    }

    let tool = "mcp__phoenix__use_skill";
    let asked = harness.call(&session, tool, json!({ "name": "ozet" }));
    let answer = tokio::time::timeout(STEP_TIMEOUT, asked).await;
    assert!(answer.expect("no card").expect("answered").allow);
}

#[tokio::test]
async fn weather_is_told_only_to_an_agent_the_user_speaks_with() {
    let mut harness = harness("hava");
    let place = json!({ "place": "Muş" });
    let written = harness.session(AgentKind::Claude).await;
    let key = harness.key_of(&written);
    let refused = harness.core.weather(&key, &place).await;
    assert!(!refused.done);
    assert!(refused.text.contains("does not speak"), "{}", refused.text);
    assert!(!harness.core.weather("yanlis", &place).await.done);

    let new = NewSession {
        agent: AgentKind::Claude,
        cwd: harness.project.clone(),
        prompt: "hava nasıl".to_owned(),
        model: None,
        definition_id: None,
    };
    let choices = SessionChoices {
        spoken: Some(SpokenChat::default()),
        ..SessionChoices::default()
    };
    let start = Start::from(new).with_choices(choices);
    let spoken = harness.core.start_session(start).await.expect("starts");
    // Without a place nobody outside is asked, and it is told what is missing.
    let key = harness.key_of(&spoken);
    let answer = harness.core.weather(&key, &json!({})).await;
    assert!(answer.text.contains("`place`"), "{}", answer.text);
}

#[tokio::test]
async fn a_skill_gives_its_other_files_and_nothing_beside_its_folder() {
    let mut harness = harness("beceri-dosya");
    harness.put_skill("beceriler", "ozet", "Bizden.");
    let folder = harness.folder.join("beceriler/ozet");
    std::fs::create_dir(folder.join("references")).expect("made");
    std::fs::write(folder.join("references/bicim.md"), "Kısa yaz.").expect("written");
    std::fs::write(folder.join(".env"), "ANAHTAR=1").expect("written");
    std::fs::write(harness.folder.join("beceriler/disarida.md"), "gizli").expect("written");
    let session = harness.session(AgentKind::Codex).await;
    let file = |file: &str| json!({ "name": "Ozet", "file": file });
    let (reply, heard) = oneshot::channel();
    harness.feed(AgentOutput::OwnTool(OwnToolCall::new(
        "use_skill".to_owned(),
        json!({ "name": "ozet" }),
        move |done, text| {
            let _ = reply.send((done, text.to_owned()));
        },
    )));
    let (done, text) = tokio::time::timeout(STEP_TIMEOUT, heard)
        .await
        .expect("nobody is waited for")
        .expect("answered");
    assert!(done && text.contains("references/bicim.md"), "{text}");
    assert!(!text.contains(".env"), "{text}");

    let session_of_claude = harness.session(AgentKind::Claude).await;
    assert_ne!(session, session_of_claude);
    let (done, text) = harness
        .skill(&session_of_claude, file("references/bicim.md"))
        .await;
    assert!(done && text.contains("Kısa yaz."), "{text}");
    let outside = harness.folder.join("beceriler/disarida.md");
    for path in [
        "../disarida.md",
        "references/../../disarida.md",
        "..\\disarida.md",
        "SKILL.md:gizli",
        ".env",
        "references",
        "",
        outside.to_str().expect("a path"),
    ] {
        let (done, text) = harness.skill(&session_of_claude, file(path)).await;
        assert!(!done, "{path}: {text}");
    }
    for name in ["../ozet", "", ".", "beceriler/ozet"] {
        let input = json!({ "name": name });
        assert!(!harness.skill(&session_of_claude, input).await.0, "{name}");
    }
}
