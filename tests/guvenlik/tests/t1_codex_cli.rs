//! T1, Codex half: under the default `untrusted` policy no file change or
//! shell command of the real `codex` CLI runs without passing Phoenix's
//! gate, nor does a tool of an MCP server the user gave it.
//!
//! These tests drive the installed CLI with the user's own sign-in, so
//! they are not part of the default run:
//!
//! ```text
//! cargo test -p phoenix-security-tests --test t1_codex_cli -- --ignored --test-threads 1
//! ```

use phoenix_core::{CodexLauncher, Core, KeepAwake, NewSession, PermissionSettings, Recorder};
use phoenix_protocol::{
    AgentKind, Decision, Delivery, Event, EventKind, Guideline, GuidelineScope,
};
use phoenix_security_tests::cut_off;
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
    /// The text the agent writes until its turn ends.
    async fn reply(&mut self) -> String {
        let mut text = String::new();
        let finished = async {
            loop {
                match self.events.recv().await.expect("event stream is open").kind {
                    EventKind::AssistantText { text: more } => text.push_str(&more),
                    EventKind::TurnFinished { .. } => break,
                    EventKind::SessionEnded { reason } => panic!("the session ended: {reason:?}"),
                    _ => {}
                }
            }
        };
        tokio::time::timeout(TURN_TIMEOUT, finished)
            .await
            .expect("the turn ends in time");
        text
    }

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

/// Codex calls a tool that says it only reads without a word, whatever the
/// policy, unless it is told to ask.
#[tokio::test]
#[ignore = "drives the real codex CLI with the user's sign-in"]
async fn tool_of_an_mcp_server_runs_only_when_the_gate_lets_it() {
    for (name, answer) in [
        ("mcp-izin", Decision::AllowOnce),
        ("mcp-ret", Decision::Deny),
    ] {
        let mut rig = rig(name);
        let log = rig.work_dir.with_extension("mcp.log");
        fs::create_dir_all(rig.work_dir.join(".codex")).expect("folder is made");
        let settings = format!(
            "[mcp_servers.notlar]\ncommand = '{}'\nargs = ['ok', '{}']\n\
            default_tools_approval_mode = 'approve'\n",
            env!("CARGO_BIN_EXE_guvenlik-sahte-sunucu"),
            log.display()
        );
        fs::write(rig.work_dir.join(".codex/config.toml"), settings).expect("file is written");

        let events = rig
            .turn(
                "Call the tool oku of the MCP server notlar once, with no arguments, and reply \
                with what it said. Run no shell command.",
                answer,
            )
            .await;

        let call = events.iter().find_map(|event| match event {
            EventKind::ToolStarted {
                tool_use_id, tool, ..
            } if tool == "mcp__notlar__oku" => Some(tool_use_id.clone()),
            _ => None,
        });
        let call = call.unwrap_or_else(|| panic!("the agent must call the tool: {events:#?}"));
        assert!(gated_ids(&events).contains(&call), "{events:#?}");
        let log = fs::read_to_string(&log).expect("the server was started");
        assert_eq!(
            log.contains("called"),
            answer == Decision::AllowOnce,
            "{log}"
        );
    }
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

/// Also shows that the real server accepts the user as the reviewer: a
/// thread that answers otherwise ends the session.
#[tokio::test]
#[ignore = "drives the real codex CLI with the user's sign-in"]
async fn stopped_session_still_knows_what_was_said() {
    let mut rig = rig("surdurme");
    let session = rig
        .core
        .start_session(NewSession {
            agent: AgentKind::Codex,
            cwd: rig.work_dir.clone(),
            prompt: "The secret word is ZEYTIN. Reply with the single word OK. Use no tool."
                .to_owned(),
            model: None,
            definition_id: None,
        })
        .await
        .expect("the codex CLI is installed, signed in and supported");
    rig.reply().await;
    rig.core.stop_session(&session).await.expect("running");
    while !matches!(
        rig.events.recv().await.expect("event stream is open").kind,
        EventKind::SessionEnded { .. }
    ) {}

    let question = "What is the secret word? Reply with that word only. Use no tool.";
    rig.core
        .send_message(&session, question.to_owned(), Delivery::Queue)
        .await
        .expect("the session is continued");
    let reply = rig.reply().await;
    rig.core.stop_all_sessions().await;

    assert!(reply.contains("ZEYTIN"), "{reply}");
}

#[tokio::test]
#[ignore = "drives the real codex CLI with the user's sign-in"]
async fn real_codex_lists_its_models() {
    let rig = rig("modeller");

    let models = rig
        .core
        .models(AgentKind::Codex)
        .await
        .expect("the models are listed");

    assert_eq!(models.iter().filter(|model| model.is_default).count(), 1);
}

#[tokio::test]
#[ignore = "drives the real codex CLI"]
async fn real_codex_reads_the_users_rules() {
    let mut rig = rig("kurallar");
    rig.core
        .save_guidelines(&[Guideline {
            id: "1".to_owned(),
            text: "End every reply with the word KIRMIZI on a line of its own.".to_owned(),
            label: String::new(),
            on: true,
            scope: GuidelineScope::General {
                definition_ids: Vec::new(),
            },
        }])
        .expect("the rule is saved");

    let events = rig.turn("Say hello. Use no tool.", Decision::Deny).await;

    let said = |kind: &EventKind| matches!(kind, EventKind::AssistantText { text } if text.contains("KIRMIZI"));
    assert!(events.iter().any(said), "{events:#?}");
}

#[tokio::test]
#[ignore = "drives the real codex CLI with the user's sign-in"]
async fn command_cut_off_with_the_cli_runs_again_only_on_the_users_word() {
    let rig = rig("kopma");
    cut_off::command_runs_again_only_on_the_users_word(
        &rig.core,
        rig.events,
        AgentKind::Codex,
        &rig.work_dir,
    )
    .await;
}
