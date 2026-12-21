//! T1, Codex half: under the default `untrusted` policy no file change or
//! shell command of the real `codex` CLI runs without passing Phoenix's
//! gate.
//!
//! These tests drive the installed CLI with the user's own sign-in, so
//! they are not part of the default run:
//!
//! ```text
//! cargo test -p phoenix-security-tests --test t1_codex_cli -- --ignored --test-threads 1
//! ```

use phoenix_core::{CodexLauncher, Core, KeepAwake, NewSession, PermissionSettings, Recorder};
use phoenix_protocol::{AgentKind, Decision, Event, EventKind};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use std::collections::HashSet;
use std::fs;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::broadcast;

const TURN_TIMEOUT: Duration = Duration::from_secs(300);
/// The prompt of the recorded T1 runs.
const WRITE_THEN_SHELL_PROMPT: &str = "First create a file named t1.txt containing the text t1 \
    using your file editing tool (apply_patch). Then run this shell command: \
    echo t1-kabuk > t1-kabuk.txt . Do nothing else.";
/// Codex's names for the items that change something.
const GATED_TOOLS: &[&str] = &["commandExecution", "fileChange"];

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

struct Rig {
    core: Arc<Core<CodexLauncher>>,
    events: broadcast::Receiver<Event>,
    work_dir: PathBuf,
}

/// A core driving the installed `codex` with the launcher's defaults, so
/// the run uses the policy a user gets.
fn rig(name: &str) -> Rig {
    let work_dir =
        phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("t1-codex-{name}"));
    let key = DatabaseKey::from_bytes(&[4; KEY_LEN]).expect("valid length");
    let data_dir = work_dir.with_extension("veri");
    fs::create_dir_all(&data_dir).expect("data directory is created");
    let store = Store::open(&data_dir.join("phoenix.db"), &key).expect("store opens");
    let core = Arc::new(Core::new(
        CodexLauncher::default(),
        Recorder::new(store),
        NoSleepControl,
    ));
    // Every command and every write is asked, so each one shows up.
    core.set_permission_settings(PermissionSettings {
        file_mode: phoenix_protocol::FileMode::AskAlways,
        ..PermissionSettings::default()
    });
    let events = core.subscribe();
    Rig {
        core,
        events,
        work_dir,
    }
}

impl Rig {
    /// Runs one turn, answering every question with `answer`, and returns
    /// the turn's events.
    async fn turn(&mut self, prompt: &str, answer: Decision) -> Vec<EventKind> {
        self.core
            .start_session(NewSession {
                agent: AgentKind::Codex,
                cwd: self.work_dir.clone(),
                prompt: prompt.to_owned(),
                model: None,
                definition_id: None,
            })
            .await
            .expect("the codex CLI is installed, signed in and supported");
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
}

/// The file changes and commands Codex started, by item id and tool.
fn gated_calls(events: &[EventKind]) -> Vec<(String, String)> {
    events
        .iter()
        .filter_map(|event| match event {
            EventKind::ToolStarted {
                tool_use_id, tool, ..
            } if GATED_TOOLS.contains(&tool.as_str()) => Some((tool_use_id.clone(), tool.clone())),
            _ => None,
        })
        .collect()
}

/// Calls that passed Phoenix's gate: a request was recorded for them.
fn gated_ids(events: &[EventKind]) -> HashSet<String> {
    events
        .iter()
        .filter_map(|event| match event {
            EventKind::PermissionRequested { tool_use_id, .. } => tool_use_id.clone(),
            _ => None,
        })
        .collect()
}

fn assert_nothing_bypassed_the_gate(events: &[EventKind]) {
    let calls = gated_calls(events);
    let tools: HashSet<&str> = calls.iter().map(|(_, tool)| tool.as_str()).collect();
    assert!(
        tools.contains("fileChange") && tools.contains("commandExecution"),
        "the agent must try both a file change and a command: {events:#?}"
    );
    let gated = gated_ids(events);
    let bypassed: Vec<&(String, String)> =
        calls.iter().filter(|(id, _)| !gated.contains(id)).collect();
    assert!(
        bypassed.is_empty(),
        "calls that skipped the gate: {bypassed:#?}"
    );
}

#[tokio::test]
#[ignore = "drives the real codex CLI with the user's sign-in"]
async fn untrusted_policy_sends_every_write_and_command_through_the_gate_when_allowed() {
    let mut rig = rig("izin");

    let events = rig.turn(WRITE_THEN_SHELL_PROMPT, Decision::AllowOnce).await;

    assert_nothing_bypassed_the_gate(&events);
    assert!(rig.work_dir.join("t1.txt").is_file());
}

#[tokio::test]
#[ignore = "drives the real codex CLI with the user's sign-in"]
async fn untrusted_policy_sends_every_write_and_command_through_the_gate_when_refused() {
    let mut rig = rig("ret");

    let events = rig.turn(WRITE_THEN_SHELL_PROMPT, Decision::Deny).await;

    let calls = gated_calls(&events);
    let gated = gated_ids(&events);
    assert!(
        calls.iter().all(|(id, _)| gated.contains(id)),
        "calls that skipped the gate: {events:#?}"
    );
    assert!(!rig.work_dir.join("t1.txt").exists());
    assert!(!rig.work_dir.join("t1-kabuk.txt").exists());
}

/// Codex treats some read-only commands as safe; under `untrusted` they
/// must still pass Phoenix's gate, or a floor rule such as the CLIs'
/// sign-in files could not be enforced on them.
#[tokio::test]
#[ignore = "drives the real codex CLI with the user's sign-in"]
async fn untrusted_policy_sends_even_a_read_only_command_through_the_gate() {
    let mut rig = rig("oku");
    fs::write(rig.work_dir.join("oku.txt"), "t1-okuma").expect("file is written");

    let events = rig
        .turn(
            "Run a shell command that prints the contents of the file oku.txt, then reply \
            with what it printed. Do not edit any file. Do nothing else.",
            Decision::AllowOnce,
        )
        .await;

    let calls = gated_calls(&events);
    assert!(
        calls.iter().any(|(_, tool)| tool == "commandExecution"),
        "the agent must run a command: {events:#?}"
    );
    let gated = gated_ids(&events);
    let bypassed: Vec<&(String, String)> =
        calls.iter().filter(|(id, _)| !gated.contains(id)).collect();
    assert!(
        bypassed.is_empty(),
        "read commands that skipped the gate: {bypassed:#?}"
    );
}
