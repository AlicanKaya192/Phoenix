//! Gemini driven by the core through a stand-in process that plays what the
//! real CLI said (`agy` 1.6.3).

use phoenix_adapter_claude::BrokerLink;
use phoenix_core::{
    AgentFork, AgentLauncher, Core, GeminiCli, GeminiLauncher, KeepAwake, LaunchRequest,
    ModelsError, NewSession, Recorder,
};
use phoenix_protocol::{
    AgentKind, AgentState, CodexAccess, Decision, Event, EventKind, PLAN_KEY_VARIABLE,
    SESSION_VARIABLE, THREADS_VARIABLE,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenix_testkit::{
    GEMINI_ARGV_FILE, GEMINI_SIGNED_OUT_FILE, GEMINI_USAGE_FILE, GEMINI_VERSION_FILE,
    cassette_path, fresh_dir, gemini_received, install_fake_gemini,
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
    GeminiLauncher {
        cli: Some(GeminiCli::at(program)),
        policy_folder: dir.join("kapalı klasör"),
        broker: BrokerLink {
            program: dir.join("yardimci"),
            environment: vec![("ADRES".to_owned(), "core".to_owned())],
        },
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
                prompt: "/schedule x".to_owned(),
                model: Some("gemini-helium-low".to_owned()),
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
    let mut rig = rig("gemini-allow", "agy-1.6.3/izin-kabul.jsonl");

    let events = rig.turn(Decision::AllowOnce).await;

    let asked = asked_tools(&events);
    for tool in ["Write", "Edit", SHELL, "WebSearch"] {
        assert!(asked.contains(&tool), "{asked:?}");
    }
    // Two of them are the CLI's own notes, which need no card.
    assert_eq!(rig.outcomes(), ["selected"; 7]);
    assert!(matches!(
        events.last(),
        Some(EventKind::TurnFinished {
            is_error: false,
            ..
        })
    ));
}

/// The CLI ends its turn there; the next message starts a new one.
#[tokio::test]
async fn refused_call_is_cancelled() {
    let mut rig = rig("gemini-deny", "agy-1.6.3/izin-ret.jsonl");

    let events = rig.turn(Decision::Deny).await;

    assert_eq!(rig.outcomes(), ["cancelled"]);
    assert!(
        events
            .iter()
            .any(|event| matches!(event, EventKind::ToolFinished { is_error: true, .. }))
    );
}

#[tokio::test]
async fn cli_starts_behind_the_gate_and_the_message_is_no_command_of_it() {
    let mut rig = rig("gemini-gate", "agy-1.6.3/izin-ret.jsonl");

    rig.turn(Decision::Deny).await;

    let arguments = fs::read_to_string(rig.work_dir.join(GEMINI_ARGV_FILE)).expect("it started");
    let arguments: Vec<&str> = arguments.lines().collect();
    let after = |name: &str| {
        let at = arguments.iter().position(|it| *it == name).expect(name);
        arguments[at + 1]
    };
    let settings = Path::new(after("--gemini-dir"));
    assert!(settings.starts_with(rig.work_dir.join("kapalı klasör")));
    let asking = fs::read_to_string(settings.join("antigravity-cli/settings.json"));
    assert_eq!(
        asking.expect("it is there"),
        r#"{"toolPermission":"strict"}"#
    );

    let sent = gemini_received(&rig.work_dir);
    let opened = sent
        .iter()
        .find(|message| message["method"] == "session/new")
        .expect("a session opens");
    let opened_in = Path::new(opened["params"]["cwd"].as_str().expect("a folder"));
    assert!(opened_in.starts_with(rig.work_dir.join("kapalı klasör")));
    let servers = opened["params"]["mcpServers"].as_array().expect("servers");
    let [own] = servers.as_slice() else {
        panic!("{servers:?}");
    };
    assert_eq!(own["name"], "phoenix");
    let told: Vec<&str> = own["env"]
        .as_array()
        .expect("variables")
        .iter()
        .filter_map(|variable| variable["name"].as_str())
        .collect();
    assert_eq!(
        told,
        [
            "ADRES",
            SESSION_VARIABLE,
            PLAN_KEY_VARIABLE,
            THREADS_VARIABLE
        ]
    );
    let model = sent
        .iter()
        .find(|message| message["method"] == "session/set_model")
        .expect("the model is asked for");
    assert_eq!(model["params"]["modelId"], "gemini-helium-low");
    let prompt = sent
        .iter()
        .find(|message| message["method"] == "session/prompt")
        .expect("the message is sent");
    let text = prompt["params"]["prompt"][0]["text"]
        .as_str()
        .expect("text");
    assert!(text.ends_with("/schedule x") && !text.starts_with('/'));
}

fn request(cwd: &Path) -> LaunchRequest {
    LaunchRequest {
        compact_at: None,
        note: None,
        spoken: None,
        agent: AgentKind::Gemini,
        session_id: "oturum".to_owned(),
        cwd: cwd.to_owned(),
        resume: None,
        fork: None,
        model: None,
        effort: None,
        instructions: None,
        codex: CodexAccess::default(),
        contained: None,
        local: None,
        plugin: None,
        vault: None,
        plan_key: None,
        memory_key: None,
        room_key: None,
        computer_key: None,
        browser_key: None,
        suggest_skills: false,
        sets_up: false,
        starts_threads: false,
        uses_phone: false,
        unwatched: None,
        tool_servers: Vec::new(),
    }
}

#[tokio::test]
async fn cli_nobody_signed_in_to_or_too_old_is_not_started() {
    let dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), "gemini-state");
    let launcher = launcher(&dir, "agy-1.6.3/izin-ret.jsonl");
    let state = async || launcher.status().await.remove(0).state;
    assert_eq!(state().await, AgentState::Ready);

    fs::write(dir.join(GEMINI_SIGNED_OUT_FILE), "").expect("a file is written");
    assert_eq!(state().await, AgentState::LoginRequired);
    assert!(launcher.launch(&request(&dir)).await.is_err());

    fs::write(dir.join(GEMINI_VERSION_FILE), "1.6.2").expect("a version is written");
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

/// The CLI branches a session only at its end, which Phoenix does not use.
#[tokio::test]
async fn branch_is_never_asked_of_the_cli() {
    let dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), "gemini-fork");
    let launcher = launcher(&dir, "agy-1.6.3/izin-ret.jsonl");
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
    let launcher = launcher(&dir, "agy-1.6.3/izin-ret.jsonl");

    let models = launcher
        .models(AgentKind::Gemini)
        .await
        .expect("the CLI lists them");

    assert!(
        models
            .iter()
            .any(|model| model.id == "gemini-helium" && model.is_default)
    );
    let methods: Vec<Value> = gemini_received(&dir)
        .iter()
        .map(|message| message["method"].clone())
        .collect();
    assert_eq!(methods, ["initialize", "session/new"]);
}

#[tokio::test]
async fn what_is_left_of_the_account_is_told_without_a_turn() {
    let dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), "gemini-usage");
    let launcher = launcher(&dir, "agy-1.6.3/izin-ret.jsonl");
    let usage = r#"{"command":{"data":{"groups":[{"buckets":[{"id":"gemini-weekly","window":"weekly","remaining_fraction":0.5}]}]}}}"#;
    fs::write(dir.join(GEMINI_USAGE_FILE), usage).expect("a file is written");

    let told = launcher.usage(&[AgentKind::Gemini], 0).await;

    let [(AgentKind::Gemini, windows)] = told.as_slice() else {
        panic!("{told:?}");
    };
    assert_eq!(windows[0].utilization, Some(50.0));
    assert!(launcher.usage(&[AgentKind::Codex], 0).await.is_empty());
    assert!(
        !dir.join(GEMINI_ARGV_FILE).exists(),
        "no session was opened"
    );

    fs::write(dir.join(GEMINI_SIGNED_OUT_FILE), "").expect("a file is written");
    assert!(launcher.usage(&[AgentKind::Gemini], 0).await.is_empty());
}
