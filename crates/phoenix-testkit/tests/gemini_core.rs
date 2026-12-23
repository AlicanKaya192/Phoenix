//! Gemini driven by the core through a stand-in process that plays what the
//! real CLI said (0.74.1).

use phoenix_core::{
    AgentFork, AgentLauncher, Core, GeminiCli, GeminiLauncher, KeepAwake, LaunchRequest,
    ModelsError, NewSession, Recorder,
};
use phoenix_protocol::{AgentKind, AgentState, CodexAccess, Decision, Event, EventKind};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenix_testkit::{
    GEMINI_ARGV_FILE, GEMINI_VERSION_FILE, cassette_path, fresh_dir, gemini_received,
    install_fake_gemini,
};
use serde_json::Value;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::broadcast;

const FAKE_CLI: &str = env!("CARGO_BIN_EXE_fake-gemini");
const TURN_TIMEOUT: Duration = Duration::from_secs(30);
const SHELL: &str = if cfg!(windows) { "PowerShell" } else { "Bash" };

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

/// A signed-in stand-in in `dir`.
fn launcher(dir: &Path, cassette: &str) -> GeminiLauncher {
    let program = install_fake_gemini(Path::new(FAKE_CLI), dir, &cassette_path(cassette));
    let settings = dir.join("settings.json");
    fs::write(
        &settings,
        r#"{"security":{"auth":{"selectedType":"oauth-personal"}}}"#,
    )
    .expect("settings are written");
    GeminiLauncher {
        cli: Some(GeminiCli::at(program).with_settings(settings)),
        policy_folder: dir.join("kapalı klasör"),
    }
}

struct Rig {
    core: Arc<Core<GeminiLauncher>>,
    events: broadcast::Receiver<Event>,
    work_dir: PathBuf,
}

fn rig(name: &str, cassette: &str) -> Rig {
    let work_dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), name);
    let key = DatabaseKey::from_bytes(&[3; KEY_LEN]).expect("valid length");
    let store = Store::open(&work_dir.join("phoenix.db"), &key).expect("store opens");
    let launcher = launcher(&work_dir, cassette);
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
                agent: AgentKind::Gemini,
                cwd: self.work_dir.clone(),
                prompt: "/extensions install x".to_owned(),
                model: Some("gemini-3.8-flash".to_owned()),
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

    /// What was answered to the calls, in the order the cassette asks.
    fn outcomes(&self) -> Vec<String> {
        gemini_received(&self.work_dir)
            .iter()
            .filter_map(|message| message["result"]["outcome"]["outcome"].as_str())
            .map(str::to_owned)
            .collect()
    }
}

/// A call that passed without a card is on record with no fingerprint.
fn asked_tools(events: &[EventKind]) -> Vec<&str> {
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
async fn calls_of_gemini_get_the_cards_of_any_other_agent() {
    let mut rig = rig("gemini-allow", "gemini-0.74.1/izin-kabul.jsonl");

    let events = rig.turn(Decision::AllowOnce).await;

    let asked = asked_tools(&events);
    for tool in [SHELL, "WebFetch", "WebSearch"] {
        assert!(asked.contains(&tool), "{asked:?}");
    }
    // The searches stay in the project, which the user lets agents read.
    assert!(!asked.contains(&"Grep"), "{asked:?}");
    assert_eq!(rig.outcomes(), ["selected"; 9]);
    assert!(matches!(
        events.last(),
        Some(EventKind::TurnFinished {
            is_error: false,
            ..
        })
    ));
}

#[tokio::test]
async fn refused_call_is_cancelled_and_the_turn_goes_on() {
    let mut rig = rig("gemini-deny", "gemini-0.74.1/izin-ret.jsonl");

    let events = rig.turn(Decision::Deny).await;

    // In the cassette's order: the command, the page and the web search.
    assert_eq!(rig.outcomes()[6..], ["cancelled"; 3]);
    let asked = asked_tools(&events).len();
    let cancelled = rig
        .outcomes()
        .iter()
        .filter(|outcome| *outcome == "cancelled")
        .count();
    assert_eq!(cancelled, asked);
}

#[tokio::test]
async fn cli_starts_behind_the_gate_and_the_message_is_no_command_of_it() {
    let mut rig = rig("gemini-gate", "gemini-0.74.1/izin-ret.jsonl");

    rig.turn(Decision::Deny).await;

    let arguments = fs::read_to_string(rig.work_dir.join(GEMINI_ARGV_FILE)).expect("it started");
    let arguments: Vec<&str> = arguments.lines().collect();
    let after = |name: &str| {
        let at = arguments.iter().position(|it| *it == name).expect(name);
        arguments[at + 1]
    };
    let policy = fs::read_to_string(after("--admin-policy")).expect("the policy is there");
    assert!(policy.contains("toolName = \"*\"\ndecision = \"ask_user\""));
    assert!(Path::new(after("--admin-policy")).starts_with(rig.work_dir.join("kapalı klasör")));
    assert_eq!(after("--approval-mode"), "default");
    assert_eq!(after("--extensions"), "none");
    assert_eq!(after("--model"), "gemini-3.8-flash");

    let sent = gemini_received(&rig.work_dir);
    let prompt = sent
        .iter()
        .find(|message| message["method"] == "session/prompt")
        .expect("the message is sent");
    let text = prompt["params"]["prompt"][0]["text"]
        .as_str()
        .expect("text");
    assert!(text.ends_with("/extensions install x") && !text.starts_with('/'));
}

fn request(cwd: &Path) -> LaunchRequest {
    LaunchRequest {
        agent: AgentKind::Gemini,
        session_id: "oturum".to_owned(),
        cwd: cwd.to_owned(),
        resume: None,
        fork: None,
        model: None,
        instructions: None,
        codex: CodexAccess::default(),
        local: None,
        vault: None,
        tool_servers: Vec::new(),
    }
}

#[tokio::test]
async fn cli_nobody_signed_in_to_or_too_old_is_not_started() {
    let dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), "gemini-state");
    let launcher = launcher(&dir, "gemini-0.74.1/izin-ret.jsonl");
    let state = async || launcher.status().await.remove(0).state;
    assert_eq!(state().await, AgentState::Ready);

    fs::write(dir.join("settings.json"), "{}").expect("settings are written");
    assert_eq!(state().await, AgentState::LoginRequired);
    assert!(launcher.launch(&request(&dir)).await.is_err());

    fs::write(dir.join(GEMINI_VERSION_FILE), "0.73.9").expect("a version is written");
    assert!(matches!(
        state().await,
        AgentState::VersionUnsupported { .. }
    ));
    assert_eq!(
        launcher.models(AgentKind::Gemini).await,
        Err(ModelsError::NotReady(state().await))
    );
    assert!(!dir.join(GEMINI_ARGV_FILE).exists(), "nothing was started");
}

/// The CLI cannot branch, and would answer in the session itself.
#[tokio::test]
async fn branch_is_never_asked_of_the_cli() {
    let dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), "gemini-fork");
    let launcher = launcher(&dir, "gemini-0.74.1/izin-ret.jsonl");
    let forked = LaunchRequest {
        fork: Some(AgentFork {
            agent_session_id: "asil".to_owned(),
            through_turn: None,
        }),
        ..request(&dir)
    };

    assert!(launcher.launch(&forked).await.is_err());
    assert!(!dir.join(GEMINI_ARGV_FILE).exists());
}

#[tokio::test]
async fn models_are_listed_without_a_message() {
    let dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), "gemini-models");
    let launcher = launcher(&dir, "gemini-0.74.1/izin-ret.jsonl");

    let models = launcher
        .models(AgentKind::Gemini)
        .await
        .expect("the CLI lists them");

    assert!(
        models
            .iter()
            .any(|model| model.id == "auto" && model.is_default)
    );
    let methods: Vec<Value> = gemini_received(&dir)
        .iter()
        .map(|message| message["method"].clone())
        .collect();
    assert_eq!(methods, ["initialize", "session/new"]);
}
