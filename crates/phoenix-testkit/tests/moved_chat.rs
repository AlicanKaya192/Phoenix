//! A chat moved between the stand-in CLIs: neither what an agent thought nor
//! what its tools gave reaches the other provider.

use phoenix_adapter_claude::{
    BrokerLink, ClaudeCli, ClaudeSession, PermissionMode, SessionConfig as ClaudeConfig,
};
use phoenix_core::{
    AgentLauncher, CodexLauncher, Core, GeminiCli, GeminiLauncher, KeepAwake, LaunchRequest,
    Launchers, ModelsError, NewSession, Recorder,
};
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, Event, EventKind, WorkspaceSettings,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenix_testkit::{
    CASSETTE_VARIABLE, cassette_path, codex_received, fresh_dir, install_fake_claude,
    install_fake_codex,
};
use serde_json::{Value, json};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::Duration;
use tokio::sync::broadcast;

const FAKE_CLAUDE: &str = env!("CARGO_BIN_EXE_fake-claude");
const FAKE_CODEX: &str = env!("CARGO_BIN_EXE_fake-codex");
const TURN_TIMEOUT: Duration = Duration::from_secs(20);
const THOUGHT: &str = "DUSUNCE-IZI";
const TOOL_OUTPUT: &str = "HAM-ARAC-CIKTISI";

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

/// Starts the stand-in; the product's own launcher looks for the real
/// `claude` in `PATH`.
struct StandInClaude {
    cli: ClaudeCli,
    cassette: PathBuf,
}

impl AgentLauncher for StandInClaude {
    type Session = ClaudeSession;

    async fn status(&self) -> Vec<AgentReport> {
        vec![self.cli.report().await]
    }

    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        Err(ModelsError::NoAnswer)
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<ClaudeSession, AgentState> {
        let config = ClaudeConfig {
            compact_at: None,
            cwd: request.cwd.clone(),
            model: None,
            newer: phoenix_adapter_claude::NewerModels::default(),
            effort: None,
            permission_mode: PermissionMode::Manual,
            resume: None,
            fork: false,
            load_user_settings: false,
            instructions: None,
            broker: BrokerLink {
                program: PathBuf::from("kullanilmaz"),
                environment: vec![(
                    CASSETTE_VARIABLE.to_owned(),
                    self.cassette.display().to_string(),
                )],
            },
            tool_servers: request.tool_servers.clone(),
            spending_limit_micro_usd: None,
            answer_wait: Duration::from_secs(5 * 60),
        };
        ClaudeSession::start(&self.cli, &config)
            .await
            .map_err(|_| AgentState::CliMissing)
    }
}

struct Rig {
    core: Core<Launchers<StandInClaude, CodexLauncher>>,
    events: broadcast::Receiver<Event>,
    work_dir: PathBuf,
}

fn lines(messages: &[Value]) -> String {
    messages
        .iter()
        .map(|message| format!("{message}\n"))
        .collect()
}

/// A Claude turn that thinks, says so, reads a file and answers.
fn claude_turn(cwd: &Path) -> String {
    let said = |block: Value| json!({ "type": "assistant", "message": { "content": [block] } });
    lines(&[
        json!({
            "type": "system", "subtype": "init", "session_id": "c-1", "cwd": cwd,
            "model": "claude", "claude_code_version": "2.1.332",
        }),
        said(json!({ "type": "thinking", "thinking": THOUGHT, "signature": THOUGHT })),
        said(json!({ "type": "redacted_thinking", "data": THOUGHT })),
        said(json!({
            "type": "tool_use", "id": "t-1", "name": "Read", "input": { "file_path": "README.md" },
        })),
        json!({ "type": "user", "message": { "content": [
            { "type": "tool_result", "tool_use_id": "t-1", "content": TOOL_OUTPUT },
        ] } }),
        said(json!({ "type": "text", "text": "Sorun README'de." })),
        json!({ "type": "result", "is_error": false }),
    ])
}

/// A recorded Codex turn whose reasoning items are given a text.
fn codex_turn() -> String {
    let recorded = fs::read_to_string(cassette_path("codex-0.179.0/onay-ret.jsonl"))
        .expect("cassette is readable");
    let messages: Vec<Value> = recorded
        .lines()
        .map(|line| {
            let mut message: Value = serde_json::from_str(line).expect("JSON");
            if message["params"]["item"]["type"] == "reasoning" {
                message["params"]["item"]["summary"] = json!([THOUGHT]);
                message["params"]["item"]["content"] = json!([THOUGHT]);
            }
            message
        })
        .collect();
    assert!(lines(&messages).contains(THOUGHT));
    lines(&messages)
}

fn rig(name: &str) -> Rig {
    let work_dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), name);
    let claude_cassette = work_dir.join("claude.jsonl");
    fs::write(&claude_cassette, claude_turn(&work_dir)).expect("cassette is written");
    let codex_cassette = work_dir.join("codex.jsonl");
    fs::write(&codex_cassette, codex_turn()).expect("cassette is written");
    let claude = install_fake_claude(Path::new(FAKE_CLAUDE), &work_dir, None);
    let codex = install_fake_codex(Path::new(FAKE_CODEX), &work_dir, &codex_cassette, None);
    let key = DatabaseKey::from_bytes(&[6; KEY_LEN]).expect("valid length");
    let store = Store::open(&work_dir.join("phoenix.db"), &key).expect("store opens");
    let launchers = Launchers {
        claude: StandInClaude {
            cli: ClaudeCli::at(claude),
            cassette: claude_cassette,
        },
        codex: CodexLauncher {
            program: Some(codex),
            ..CodexLauncher::default()
        },
        gemini: GeminiLauncher {
            cli: Some(GeminiCli::at(work_dir.join("yok"))),
            policy_folder: work_dir.join("gemini"),
            broker: BrokerLink {
                program: work_dir.join("yok"),
                environment: Vec::new(),
            },
        },
    };
    let core = Core::new(launchers, Recorder::new(store), NoSleepControl);
    core.save_workspace_settings(WorkspaceSettings {
        moving_chats_on: true,
        ..WorkspaceSettings::default()
    })
    .expect("settings are saved");
    let events = core.subscribe();
    Rig {
        core,
        events,
        work_dir,
    }
}

impl Rig {
    async fn until(&mut self, session: &str, expected: impl Fn(&EventKind) -> bool) {
        let seen = async {
            loop {
                let event = self.events.recv().await.expect("the event stream is open");
                if event.session_id == session && expected(&event.kind) {
                    break;
                }
            }
        };
        tokio::time::timeout(TURN_TIMEOUT, seen)
            .await
            .expect("the event arrives in time");
    }

    async fn started(&self, agent: AgentKind) -> String {
        self.core
            .start_session(NewSession {
                agent,
                cwd: self.work_dir.clone(),
                prompt: "bak bakalım".to_owned(),
                model: None,
                definition_id: None,
            })
            .await
            .expect("the stand-in is driven")
    }

    /// The messages Codex was given, in order.
    fn codex_heard(&self) -> Vec<String> {
        codex_received(&self.work_dir)
            .iter()
            .filter(|message| message["method"] == "turn/start")
            .filter_map(|message| message["params"]["input"][0]["text"].as_str())
            .map(str::to_owned)
            .collect()
    }
}

#[tokio::test]
async fn claudes_thoughts_and_tool_outputs_never_reach_codex() {
    let mut rig = rig("moved-claude");
    let session = rig.started(AgentKind::Claude).await;
    rig.until(&session, |kind| {
        matches!(kind, EventKind::TurnFinished { .. })
    })
    .await;

    let seen = rig
        .core
        .preview_move(&session, AgentKind::Codex)
        .expect("the chat may be moved");
    assert_eq!(rig.codex_heard(), Vec::<String>::new());
    let moved = rig
        .core
        .move_session(&session, AgentKind::Codex, &seen.fingerprint)
        .await
        .expect("the chat moves");
    rig.until(&moved, |kind| {
        matches!(kind, EventKind::SessionStarted { .. })
    })
    .await;
    let heard = async {
        while rig.codex_heard().is_empty() {
            tokio::time::sleep(Duration::from_millis(20)).await;
        }
    };
    tokio::time::timeout(TURN_TIMEOUT, heard)
        .await
        .expect("Codex gets the message");
    rig.core.stop_all_sessions().await;

    assert_eq!(rig.codex_heard(), [seen.text.as_str()]);
    let everything = codex_received(&rig.work_dir)
        .iter()
        .map(Value::to_string)
        .collect::<String>();
    assert!(!everything.contains(THOUGHT) && !everything.contains(TOOL_OUTPUT));
    assert!(seen.text.contains("Claude used tools:\n- Read README.md"));
    assert!(seen.text.contains("Claude:\nSorun README'de."));
}

#[tokio::test]
async fn codexs_reasoning_is_not_in_what_claude_would_get() {
    let mut rig = rig("moved-codex");
    let session = rig.started(AgentKind::Codex).await;
    rig.until(
        &session,
        |kind| matches!(kind, EventKind::PermissionRequested { fingerprint, .. } if !fingerprint.is_empty()),
    )
    .await;
    // Ended with the reasoning on the stream and the command still asked.
    rig.core
        .stop_session(&session)
        .await
        .expect("the session is running");
    rig.until(&session, |kind| {
        matches!(kind, EventKind::SessionEnded { .. })
    })
    .await;
    rig.core.stop_all_sessions().await;

    let seen = rig
        .core
        .preview_move(&session, AgentKind::Claude)
        .expect("the chat may be moved");

    assert!(seen.text.contains("Codex used tools:\n- commandExecution "));
    assert!(!seen.text.contains(THOUGHT), "{}", seen.text);
}
