//! The core driving a stand-in Codex app server: every approval Codex asks
//! for goes through Phoenix's policy and permission card, and the answer
//! reaches Codex.

use phoenix_core::{CodexLauncher, Core, KeepAwake, NewSession, Recorder};
use phoenix_protocol::{
    AgentKind, CodexAccess, CodexApproval, CodexWriteScope, Decision, DecisionSource, Delivery,
    EndReason, Event, EventKind, FileMode, PermissionConfig, StepState,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenix_testkit::{
    CODEX_CASSETTE_FILE, cassette_path, codex_received, fresh_dir, install_fake_codex,
};
use serde_json::{Value, json};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::broadcast;

const FAKE_CLI: &str = env!("CARGO_BIN_EXE_fake-codex");
const TURN_TIMEOUT: Duration = Duration::from_secs(20);

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

struct Rig {
    core: Arc<Core<CodexLauncher>>,
    events: broadcast::Receiver<Event>,
    work_dir: PathBuf,
}

/// A core whose Codex is the stand-in replaying `cassette`, launched with
/// the default settings.
fn rig(name: &str, cassette: &str) -> Rig {
    let work_dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), name);
    let program = install_fake_codex(
        Path::new(FAKE_CLI),
        &work_dir,
        &cassette_path(cassette),
        None,
    );
    let key = DatabaseKey::from_bytes(&[3; KEY_LEN]).expect("valid length");
    let store = Store::open(&work_dir.join("phoenix.db"), &key).expect("store opens");
    let launcher = CodexLauncher {
        program: Some(program),
        ..CodexLauncher::default()
    };
    let core = Arc::new(Core::new(launcher, Recorder::new(store), NoSleepControl));
    let events = core.subscribe();
    Rig {
        core,
        events,
        work_dir,
    }
}

impl Rig {
    /// Runs one turn, answering every card with `answer`, and returns the
    /// turn's events.
    async fn turn(&mut self, answer: Decision) -> Vec<EventKind> {
        self.core
            .start_session(NewSession {
                agent: AgentKind::Codex,
                cwd: self.work_dir.clone(),
                prompt: "merhaba".to_owned(),
                model: None,
                definition_id: None,
            })
            .await
            .expect("the stand-in is driven");
        let mut seen = Vec::new();
        let finished = async {
            loop {
                let event = self.events.recv().await.expect("event stream is open");
                if let EventKind::PermissionRequested {
                    request_id,
                    fingerprint,
                    ..
                } = &event.kind
                    && !fingerprint.is_empty()
                {
                    self.core
                        .answer_permission(request_id, fingerprint, answer)
                        .expect("the request is waiting");
                }
                let done = matches!(
                    event.kind,
                    EventKind::TurnFinished { .. } | EventKind::SessionEnded { .. }
                );
                seen.push(event.kind);
                if done {
                    break;
                }
            }
        };
        tokio::time::timeout(TURN_TIMEOUT, finished)
            .await
            .expect("the turn ends in time");
        self.core.stop_all_sessions().await;
        seen
    }

    /// The ways a thread was opened, in order: the method and the thread.
    fn threads(&self) -> Vec<(String, Option<String>)> {
        codex_received(&self.work_dir)
            .iter()
            .filter_map(|message| {
                let method = message["method"].as_str()?;
                let thread = message["params"]["threadId"].as_str().map(str::to_owned);
                (method == "thread/start" || method == "thread/resume")
                    .then(|| (method.to_owned(), thread))
            })
            .collect()
    }

    fn decisions(&self) -> Vec<String> {
        codex_received(&self.work_dir)
            .iter()
            .filter_map(|message| message["result"]["decision"].as_str())
            .map(str::to_owned)
            .collect()
    }

    fn thread_start(&self) -> Value {
        codex_received(&self.work_dir)
            .into_iter()
            .find(|message| message["method"] == "thread/start")
            .expect("a thread was started")
    }
}

/// The cards shown, as (tool, tool_use_id), and how each was settled.
fn cards(events: &[EventKind]) -> Vec<(String, Option<String>)> {
    events
        .iter()
        .filter_map(|event| match event {
            EventKind::PermissionRequested {
                tool,
                tool_use_id,
                fingerprint,
                ..
            } if !fingerprint.is_empty() => Some((tool.clone(), tool_use_id.clone())),
            _ => None,
        })
        .collect()
}

fn resolutions(events: &[EventKind]) -> Vec<(Decision, DecisionSource)> {
    events
        .iter()
        .filter_map(|event| match event {
            EventKind::PermissionResolved {
                decision, source, ..
            } => Some((*decision, *source)),
            _ => None,
        })
        .collect()
}

#[tokio::test]
async fn codex_command_is_asked_on_a_card_and_the_users_no_reaches_codex() {
    let mut rig = rig("codex-core-ret", "codex-0.179.0/onay-ret.jsonl");

    let events = rig.turn(Decision::Deny).await;

    assert_eq!(
        cards(&events),
        [(
            "commandExecution".to_owned(),
            Some("exec-8b99936f-8657-4777-9820-654f450b9dd7".to_owned())
        )]
    );
    assert_eq!(
        resolutions(&events),
        [(Decision::Deny, DecisionSource::Desktop)]
    );
    assert_eq!(rig.decisions(), ["decline"]);
    assert_eq!(rig.thread_start()["params"]["approvalPolicy"], "untrusted");
}

#[tokio::test]
async fn every_file_change_and_command_is_asked_and_the_users_yes_reaches_codex() {
    let mut rig = rig(
        "codex-core-kabul",
        "codex-0.179.0/t1-untrusted-workspace-write.jsonl",
    );
    // The cassette's file path was recorded on Windows; elsewhere it reads as
    // a path inside the project, which the default mode lets through unasked.
    let mut config = rig.core.permission_config();
    config.file_mode = FileMode::AskAlways;
    rig.core
        .save_permission_config(config)
        .await
        .expect("settings are saved");

    let events = rig.turn(Decision::AllowOnce).await;

    let tools: Vec<String> = cards(&events).into_iter().map(|(tool, _)| tool).collect();
    assert_eq!(tools, ["fileChange", "commandExecution"]);
    assert_eq!(rig.decisions(), ["accept", "accept"]);
    let started: Vec<&str> = events
        .iter()
        .filter_map(|event| match event {
            EventKind::ToolStarted { tool_use_id, .. } => Some(tool_use_id.as_str()),
            _ => None,
        })
        .collect();
    let asked: Vec<Option<String>> = cards(&events).into_iter().map(|(_, id)| id).collect();
    assert_eq!(
        asked,
        started
            .iter()
            .map(|id| Some((*id).to_owned()))
            .collect::<Vec<_>>(),
        "every tool that started was asked about"
    );
}

/// The answers of a turn under `codex`, with every other setting as in a new
/// installation, and what the thread was opened with.
async fn turn_with(name: &str, cassette: &str, codex: CodexAccess) -> (Rig, Vec<EventKind>) {
    let mut rig = rig(name, cassette);
    rig.core
        .save_permission_config(PermissionConfig {
            codex,
            ..PermissionConfig::default()
        })
        .await
        .expect("settings are saved");
    let events = rig.turn(Decision::AllowOnce).await;
    (rig, events)
}

/// T1: under this policy Codex ran both calls without a word to Phoenix.
#[tokio::test]
async fn loosened_codex_runs_calls_that_never_reach_a_card() {
    let codex = CodexAccess {
        approval: CodexApproval::WhenNeeded,
        write_scope: CodexWriteScope::Everywhere,
    };
    let cassette = "codex-0.179.0/t1-on-request-danger-full-access.jsonl";

    let (rig, events) = turn_with("codex-core-gevsek", cassette, codex).await;

    let params = &rig.thread_start()["params"];
    assert_eq!(params["approvalPolicy"], "on-request");
    assert_eq!(params["sandbox"], "danger-full-access");
    assert!(cards(&events).is_empty());
    assert!(
        events
            .iter()
            .any(|event| matches!(event, EventKind::ToolFinished { .. }))
    );
}

/// T1: a file change that is approved is made even in Codex's read-only
/// sandbox, so the refusal has to be Phoenix's.
#[tokio::test]
async fn read_only_codex_is_refused_a_file_change_without_a_card() {
    let codex = CodexAccess {
        write_scope: CodexWriteScope::ReadOnly,
        ..CodexAccess::default()
    };
    let cassette = "codex-0.179.0/t1-untrusted-read-only.jsonl";

    let (rig, events) = turn_with("codex-core-okur", cassette, codex).await;

    assert_eq!(rig.thread_start()["params"]["sandbox"], "read-only");
    assert_eq!(
        resolutions(&events)[0],
        (Decision::Deny, DecisionSource::Rule)
    );
    assert_eq!(rig.decisions()[0], "decline");
}

#[tokio::test]
async fn codex_approval_touching_sign_in_files_is_refused_without_a_card() {
    let mut rig = rig("codex-core-zemin", "sentetik/codex-kimlik-dosyasi.jsonl");

    let events = rig.turn(Decision::AllowOnce).await;

    assert!(cards(&events).is_empty(), "{events:#?}");
    assert_eq!(
        resolutions(&events),
        [(Decision::Deny, DecisionSource::Rule)]
    );
    assert_eq!(rig.decisions(), ["decline"]);
}

#[tokio::test]
async fn codex_plan_is_recorded_each_time_it_changes() {
    let mut rig = rig("codex-core-plan", "sentetik/codex-plan.jsonl");

    let events = rig.turn(Decision::Deny).await;

    let told: Vec<(u32, Vec<StepState>)> = events
        .iter()
        .filter_map(|event| match event {
            EventKind::ProgressUpdated { steps, done, .. } => {
                Some((*done, steps.iter().map(|step| step.state).collect()))
            }
            _ => None,
        })
        .collect();
    assert_eq!(
        told,
        [
            (0, vec![StepState::Running, StepState::Pending]),
            (1, vec![StepState::Done, StepState::Running]),
        ]
    );
}

#[tokio::test]
async fn unrecognised_codex_approval_halts_the_session_unasked() {
    let mut rig = rig(
        "codex-core-taninmayan",
        "sentetik/codex-taninmayan-onay.jsonl",
    );

    let events = rig.turn(Decision::AllowOnce).await;

    assert!(matches!(
        events.last(),
        Some(EventKind::SessionEnded {
            reason: EndReason::Halted
        })
    ));
    assert!(
        !events.iter().any(|event| matches!(
            event,
            EventKind::PermissionRequested { .. } | EventKind::AssistantText { .. }
        )),
        "{events:#?}"
    );
    assert!(!rig.decisions().contains(&"accept".to_owned()));
}

/// The cassette is written after the schema of the app server, not recorded.
#[tokio::test]
async fn codex_shows_a_plan_first_and_then_writes_only_what_it_names() {
    let mut rig = rig("codex-core-plan-gate", "sentetik/codex-plan-kapisi.jsonl");
    let session = rig
        .core
        .start_session(NewSession {
            agent: AgentKind::Codex,
            cwd: rig.work_dir.clone(),
            prompt: "merhaba".to_owned(),
            model: None,
            definition_id: None,
        })
        .await
        .expect("the stand-in is driven");
    let mut seen = Vec::new();
    let core = Arc::clone(&rig.core);
    let two_turns = async {
        let mut turns = 0;
        while turns < 2 {
            let kind = rig.events.recv().await.expect("the stream is open").kind;
            match &kind {
                EventKind::TurnFinished { .. } => {
                    turns += 1;
                    if turns == 1 {
                        core.set_plan_gate(&session, true).await.expect("set");
                        core.send_message(&session, "yaz".to_owned(), Delivery::Queue)
                            .await
                            .expect("sent");
                    }
                }
                EventKind::PlanProposed {
                    request_id,
                    fingerprint,
                    ..
                } => core
                    .answer_plan(request_id, fingerprint, true)
                    .expect("the card waits"),
                _ => {}
            }
            seen.push(kind);
        }
    };
    tokio::time::timeout(TURN_TIMEOUT, two_turns)
        .await
        .expect("both turns end in time");
    rig.core.stop_all_sessions().await;

    assert!(cards(&seen).is_empty());
    assert_eq!(rig.decisions(), ["decline", "accept", "decline"]);
    let received = codex_received(&rig.work_dir);
    let told = received
        .iter()
        .find(|message| message["id"] == 5)
        .expect("the call was answered");
    assert_eq!(told["result"]["success"], true);
    let given = &rig.thread_start()["params"]["dynamicTools"];
    assert_eq!(given[0]["name"], "propose_plan");
    assert_eq!(given[1]["name"], "finish_plan_step");
    let heard = received
        .iter()
        .rfind(|message| message["method"] == "turn/start")
        .expect("a second turn");
    let text = heard["params"]["input"][0]["text"].as_str().expect("text");
    assert!(text.contains("wants a plan first") && text.ends_with("yaz"));
}

#[tokio::test]
async fn message_to_a_stopped_codex_session_continues_its_thread() {
    let mut rig = rig("codex-resume", "codex-0.179.0/onay-ret.jsonl");
    // Recorded in a folder this machine does not have.
    let recorded = fs::read_to_string(cassette_path("codex-0.179.0/onay-ret.jsonl"))
        .expect("cassette is readable");
    let moved: Vec<String> = recorded
        .lines()
        .map(|line| {
            let mut message: Value = serde_json::from_str(line).expect("JSON");
            if message["id"] == 2 {
                message["result"]["thread"]["cwd"] = json!(rig.work_dir);
            }
            message.to_string()
        })
        .collect();
    let cassette = rig.work_dir.join("kaset.jsonl");
    fs::write(&cassette, moved.join("\n")).expect("cassette is written");
    fs::write(
        rig.work_dir.join(CODEX_CASSETTE_FILE),
        cassette.display().to_string(),
    )
    .expect("cassette is chosen");
    let seen = rig.turn(Decision::Deny).await;
    let thread = seen
        .iter()
        .find_map(|event| match event {
            EventKind::SessionStarted {
                agent_session_id, ..
            } => agent_session_id.clone(),
            _ => None,
        })
        .expect("the thread is known");
    let session = rig.core.sessions().expect("listed")[0].session_id.clone();

    rig.core
        .send_message(&session, "devam".to_owned(), Delivery::Queue)
        .await
        .expect("the session is continued");
    let continued = async {
        while rig.threads().len() < 2 {
            tokio::time::sleep(Duration::from_millis(20)).await;
        }
    };
    tokio::time::timeout(TURN_TIMEOUT, continued)
        .await
        .expect("a thread is opened again");
    rig.core.stop_all_sessions().await;

    assert_eq!(
        rig.threads(),
        [
            ("thread/start".to_owned(), None),
            ("thread/resume".to_owned(), Some(thread)),
        ]
    );
}
