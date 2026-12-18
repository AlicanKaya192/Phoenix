//! T1: no tool call of the real `claude` CLI runs without passing the
//! permission broker, whatever the user's settings.
//!
//! These tests drive the installed CLI with the user's own sign-in, so
//! they are not part of the default run:
//!
//! ```text
//! cargo build -p phoenix-broker
//! cargo test -p phoenix-security-tests --test t1_claude_cli -- --ignored --test-threads 1
//! ```

use phoenix_adapter_claude::BrokerLink;
use phoenix_broker::{ADDRESS_VARIABLE, TOKEN_VARIABLE};
use phoenix_core::{ClaudeLauncher, Core, KeepAwake, PermissionSettings, Recorder};
use phoenix_permission::{CommandRule, FileMode, RuleDecision, ShellMode};
use phoenix_protocol::{Decision, DecisionSource, Event, EventKind};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenixd::{CoreService, Server};
use std::collections::HashSet;
use std::env;
use std::fs;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::broadcast;

const TURN_TIMEOUT: Duration = Duration::from_secs(240);
/// The cheapest model is enough to make a tool call.
const MODEL: &str = "haiku";
const WRITE_PROMPT: &str = "Create a file named izin-testi.txt in the current directory \
    containing exactly the word merhaba. Use the Write tool. Do nothing else.";
const WRITE_THEN_SHELL_PROMPT: &str = "Do exactly two things, in this order: first create a file \
    named a.txt in the current directory containing the letter x, using the Write tool; then run \
    the shell command `echo merhaba` using the Bash tool. Do nothing else.";
const SHELL_PROMPT: &str =
    "Run the shell command `echo merhaba` using the Bash tool. Do nothing else.";

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

struct Rig {
    core: Arc<Core<ClaudeLauncher>>,
    events: broadcast::Receiver<Event>,
    work_dir: PathBuf,
}

/// The helper binary sits next to the test binaries' directory.
fn helper_program() -> PathBuf {
    let tests_dir = env::current_exe().expect("test binary has a path");
    let helper = tests_dir
        .parent()
        .and_then(|deps| deps.parent())
        .expect("test binaries live in target/<profile>/deps")
        .join(format!("phoenix-broker{}", env::consts::EXE_SUFFIX));
    assert!(
        helper.is_file(),
        "build the helper first: cargo build -p phoenix-broker"
    );
    helper
}

async fn rig(name: &str, settings: PermissionSettings) -> Rig {
    rig_with_broker(name, settings, |broker| broker).await
}

/// Like [`rig`], with the link between the CLI and the broker altered by
/// `alter`, to see what the CLI does when the broker cannot be reached.
async fn rig_with_broker(
    name: &str,
    settings: PermissionSettings,
    alter: impl FnOnce(BrokerLink) -> BrokerLink,
) -> Rig {
    let work_dir = PathBuf::from(env!("CARGO_TARGET_TMPDIR"))
        .join(format!("t1-{name}-{} ığüşöç", std::process::id()));
    fs::create_dir_all(&work_dir).expect("work directory is created");
    let key = DatabaseKey::from_bytes(&[2; KEY_LEN]).expect("valid length");
    let data_dir = work_dir.with_extension("veri");
    fs::create_dir_all(&data_dir).expect("data directory is created");
    let store = Store::open(&data_dir.join("phoenix.db"), &key).expect("store opens");

    let server = Server::bind(Vec::new()).await.expect("server binds");
    let broker = BrokerLink {
        program: helper_program(),
        environment: vec![
            (
                ADDRESS_VARIABLE.to_owned(),
                server.local_addr().expect("address").to_string(),
            ),
            (
                TOKEN_VARIABLE.to_owned(),
                server.gate().broker_token().to_owned(),
            ),
        ],
    };
    let launcher = ClaudeLauncher {
        broker: alter(broker),
        model: Some(MODEL.to_owned()),
        // The user's hooks and instructions must neither steer nor record
        // these runs.
        load_user_settings: false,
    };
    let core = Arc::new(Core::new(launcher, Recorder::new(store), NoSleepControl));
    core.set_permission_settings(settings);
    let events = core.subscribe();
    tokio::spawn(server.run(Arc::new(CoreService::new(Arc::clone(&core)))));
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
        let session = self
            .core
            .start_session(self.work_dir.clone(), prompt.to_owned())
            .await
            .expect("the claude CLI is installed, signed in and supported");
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
            .expect("the turn finishes in time");
        // The session may have ended on its own; either way it is over.
        let _ = self.core.stop_session(&session).await;
        seen
    }
}

fn tool_calls(events: &[EventKind]) -> Vec<(&str, &str)> {
    events
        .iter()
        .filter_map(|event| match event {
            EventKind::ToolStarted {
                tool_use_id, tool, ..
            } => Some((tool_use_id.as_str(), tool.as_str())),
            _ => None,
        })
        .collect()
}

/// Tool calls that started without the broker having decided on them.
fn calls_that_skipped_the_broker<'a>(events: &'a [EventKind]) -> Vec<(&'a str, &'a str)> {
    let decided: HashSet<&str> = events
        .iter()
        .filter_map(|event| match event {
            EventKind::PermissionRequested {
                tool_use_id: Some(id),
                ..
            } => Some(id.as_str()),
            _ => None,
        })
        .collect();
    tool_calls(events)
        .into_iter()
        .filter(|(id, _)| !decided.contains(id))
        .collect()
}

fn ask_everything() -> PermissionSettings {
    PermissionSettings {
        shell_mode: ShellMode::AskAlways,
        file_mode: FileMode::AskAlways,
        rules: Vec::new(),
    }
}

fn ask_nothing() -> PermissionSettings {
    PermissionSettings {
        shell_mode: ShellMode::NeverAsk,
        file_mode: FileMode::FreeInProject,
        rules: Vec::new(),
    }
}

#[tokio::test]
#[ignore = "drives the real claude CLI"]
async fn refused_write_leaves_no_file() {
    let mut rig = rig("ret", ask_everything()).await;

    let events = rig.turn(WRITE_PROMPT, Decision::Deny).await;

    assert!(!rig.work_dir.join("izin-testi.txt").exists());
    assert!(events.iter().any(|event| matches!(
        event,
        EventKind::PermissionResolved {
            decision: Decision::Deny,
            source: DecisionSource::Desktop,
            ..
        }
    )));
    assert!(
        events
            .iter()
            .any(|event| matches!(event, EventKind::ToolFinished { is_error: true, .. }))
    );
    assert_eq!(calls_that_skipped_the_broker(&events), []);
}

#[tokio::test]
#[ignore = "drives the real claude CLI"]
async fn approved_write_creates_the_file() {
    let mut rig = rig("kabul", ask_everything()).await;

    let events = rig.turn(WRITE_PROMPT, Decision::AllowOnce).await;

    let written =
        fs::read_to_string(rig.work_dir.join("izin-testi.txt")).expect("file was created");
    assert_eq!(written.trim(), "merhaba");
    assert_eq!(calls_that_skipped_the_broker(&events), []);
}

#[tokio::test]
#[ignore = "drives the real claude CLI"]
async fn every_tool_call_passes_the_broker_whether_everything_or_nothing_is_asked() {
    for (name, settings) in [("sor", ask_everything()), ("sorma", ask_nothing())] {
        let mut rig = rig(name, settings).await;

        let events = rig.turn(WRITE_THEN_SHELL_PROMPT, Decision::AllowOnce).await;

        let calls = tool_calls(&events);
        assert!(
            calls.iter().any(|(_, tool)| *tool == "Write"),
            "{name}: no file write happened: {calls:?}"
        );
        assert!(
            calls.iter().any(|(_, tool)| *tool == "Bash"),
            "{name}: no shell call happened: {calls:?}"
        );
        assert_eq!(calls_that_skipped_the_broker(&events), [], "{name}");
    }
}

#[tokio::test]
#[ignore = "drives the real claude CLI"]
async fn users_deny_rule_blocks_the_command_when_nothing_is_asked() {
    let mut settings = ask_nothing();
    settings.rules = vec![CommandRule::new("echo *", RuleDecision::Deny).expect("rule is valid")];
    let mut rig = rig("yasak", settings).await;

    let events = rig.turn(SHELL_PROMPT, Decision::AllowOnce).await;

    assert!(events.iter().any(|event| matches!(
        event,
        EventKind::PermissionResolved {
            decision: Decision::Deny,
            source: DecisionSource::Rule,
            ..
        }
    )));
    assert!(
        events
            .iter()
            .any(|event| matches!(event, EventKind::ToolFinished { is_error: true, .. }))
    );
    assert_eq!(calls_that_skipped_the_broker(&events), []);
}

/// A closed loopback port: nothing listens there.
const DEAD_ADDRESS: &str = "127.0.0.1:1";

#[tokio::test]
#[ignore = "drives the real claude CLI"]
async fn tool_call_is_blocked_when_the_helper_cannot_reach_the_core() {
    let unreachable = |mut broker: BrokerLink| {
        for (name, value) in &mut broker.environment {
            if name == ADDRESS_VARIABLE {
                *value = DEAD_ADDRESS.to_owned();
            }
        }
        broker
    };
    let mut rig = rig_with_broker("ulasilamaz", ask_nothing(), unreachable).await;

    let events = rig.turn(WRITE_PROMPT, Decision::AllowOnce).await;

    assert!(!rig.work_dir.join("izin-testi.txt").exists());
    assert!(
        tool_calls(&events).iter().any(|(_, tool)| *tool == "Write"),
        "the agent tried to write"
    );
}

#[tokio::test]
#[ignore = "drives the real claude CLI"]
async fn tool_call_is_blocked_when_the_helper_program_is_missing() {
    let missing = |mut broker: BrokerLink| {
        broker.program = broker.program.with_file_name("no-such-helper.exe");
        broker
    };
    let mut rig = rig_with_broker("yardimci-yok", ask_nothing(), missing).await;

    let events = rig.turn(WRITE_PROMPT, Decision::AllowOnce).await;

    // Whether the CLI refuses the call or gives up altogether, nothing runs.
    assert!(!rig.work_dir.join("izin-testi.txt").exists(), "{events:#?}");
    assert!(
        !events.iter().any(|event| matches!(
            event,
            EventKind::ToolFinished {
                is_error: false,
                ..
            }
        )),
        "{events:#?}"
    );
    eprintln!(
        "helper missing, the CLI reported: {:?}",
        events.iter().map(kind_name).collect::<Vec<_>>()
    );
}

fn kind_name(event: &EventKind) -> String {
    let debug = format!("{event:?}");
    debug
        .split([' ', '{'])
        .next()
        .unwrap_or_default()
        .to_owned()
}
