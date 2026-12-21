//! The core driving a stand-in Codex app server: every approval Codex asks
//! for goes through Phoenix's policy and permission card, and the answer
//! reaches Codex.

use phoenix_core::{CodexLauncher, Core, KeepAwake, NewSession, Recorder};
use phoenix_protocol::{
    AgentKind, Decision, DecisionSource, EndReason, Event, EventKind, FileMode,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenix_testkit::{cassette_path, codex_received, fresh_dir, install_fake_codex};
use serde_json::Value;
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
