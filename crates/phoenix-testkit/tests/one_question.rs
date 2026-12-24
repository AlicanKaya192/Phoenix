//! One question to the stand-ins of Codex and Gemini outside every session:
//! no tool for the model, and no answer from one that uses a tool.

use phoenix_adapter_claude::BrokerLink;
use phoenix_core::{AgentLauncher, Answer, CodexLauncher, GeminiCli, GeminiLauncher};
use phoenix_protocol::AgentKind;
use phoenix_testkit::{
    cassette_path, codex_received, fresh_dir, gemini_received, install_fake_codex,
    install_fake_gemini,
};
use serde_json::{Value, json};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::Duration;

const FAKE_CODEX: &str = env!("CARGO_BIN_EXE_fake-codex");
const FAKE_GEMINI: &str = env!("CARGO_BIN_EXE_fake-gemini");
const CODEX: &str = "codex-0.179.0/onay-ret.jsonl";
const GEMINI: &str = "agy-1.6.3/izin-ret.jsonl";
/// Refused because of the tool, not because nothing came for long.
const LIMIT: Duration = Duration::from_secs(20);
/// What stands in every line about a tool, for either CLI.
const OF_TOOLS: &[&str] = &[
    "commandExecution",
    "serverRequest/resolved",
    "\"tool_call",
    "session/request_permission",
];

fn folder(name: &str) -> PathBuf {
    fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("soru-{name}"))
}

/// The recorded turn as it would have been without its tool call, with
/// `before_the_end` said just before its last line.
fn without_tools(dir: &Path, cassette: &str, before_the_end: Option<Value>) -> PathBuf {
    let recorded = fs::read_to_string(cassette_path(cassette)).expect("the cassette is there");
    let mut lines: Vec<String> = recorded
        .lines()
        .filter(|line| !OF_TOOLS.iter().any(|part| line.contains(part)))
        .map(str::to_owned)
        .collect();
    let end = lines.len() - 1;
    lines.splice(end..end, before_the_end.map(|line| line.to_string()));
    let path = dir.join("kaset.jsonl");
    fs::write(&path, lines.join("\n")).expect("the cassette is written");
    path
}

async fn codex(dir: &Path, cassette: &Path) -> Option<Answer> {
    let launcher = CodexLauncher {
        program: Some(install_fake_codex(
            Path::new(FAKE_CODEX),
            dir,
            cassette,
            None,
        )),
        ..CodexLauncher::default()
    };
    launcher
        .answer(AgentKind::Codex, "gpt-6", "Ne gördün?")
        .await
}

async fn gemini(dir: &Path, cassette: &Path) -> Option<Answer> {
    let program = install_fake_gemini(Path::new(FAKE_GEMINI), dir, cassette);
    let launcher = GeminiLauncher {
        cli: Some(GeminiCli::at(program)),
        policy_folder: dir.join("kapalı klasör"),
        broker: BrokerLink {
            program: dir.join("yardimci"),
            environment: Vec::new(),
        },
    };
    // Not the one the recorded session began with.
    let model = "gemini-helium-low";
    launcher
        .answer(AgentKind::Gemini, model, "Ne gördün?")
        .await
}

#[tokio::test]
async fn codex_answers_in_a_thread_without_tools_that_leaves_nothing_behind() {
    let dir = folder("codex");
    let cassette = without_tools(&dir, CODEX, None);

    let answer = codex(&dir, &cassette).await.expect("an answer");

    assert!(answer.text.starts_with("The command was blocked"));
    let received = codex_received(&dir);
    let start = received
        .iter()
        .find(|message| message["method"] == "thread/start")
        .expect("a thread was asked for");
    let params = &start["params"];
    assert_eq!(params["model"], "gpt-6");
    assert_eq!(params["ephemeral"], true);
    assert_eq!(params["sandbox"], "read-only");
    assert_eq!(params["approvalPolicy"], "untrusted");
    assert_eq!(params["config"]["web_search"], "disabled");
    for feature in [
        "shell_tool",
        "unified_exec",
        "view_image",
        "multi_agent",
        "apps",
    ] {
        assert_eq!(params["config"]["features"][feature], false, "{feature}");
    }
}

#[tokio::test]
async fn codex_that_wants_to_run_something_gives_no_answer_and_runs_nothing() {
    let dir = folder("codex-arac");

    let cassette = cassette_path(CODEX);
    let asking = codex(&dir, &cassette);
    let answer = tokio::time::timeout(LIMIT, asking).await;

    assert_eq!(answer, Ok(None));
    let received = codex_received(&dir);
    assert!(received.iter().any(|sent| sent["method"] == "turn/start"));
    let allowed = received
        .iter()
        .any(|message| message["result"]["decision"] == "accept");
    assert!(!allowed);
}

#[tokio::test]
async fn gemini_answers_without_a_tool() {
    let dir = folder("gemini");
    let said = json!({
        "jsonrpc": "2.0", "method": "session/update",
        "params": { "sessionId": "oturum-1", "update": {
            "sessionUpdate": "agent_message_chunk", "messageId": "step-2",
            "content": { "type": "text", "text": "Bir şey yok." },
        }},
    });
    let cassette = without_tools(&dir, GEMINI, Some(said));

    let answer = gemini(&dir, &cassette).await.expect("an answer");

    assert_eq!(answer.text, "Bir şey yok.");
}

#[tokio::test]
async fn gemini_that_wants_to_read_something_gives_no_answer_and_reads_nothing() {
    let dir = folder("gemini-arac");

    let cassette = cassette_path(GEMINI);
    let asking = gemini(&dir, &cassette);
    let answer = tokio::time::timeout(LIMIT, asking).await;

    assert_eq!(answer, Ok(None));
    let received = gemini_received(&dir);
    assert!(
        received
            .iter()
            .any(|sent| sent["method"] == "session/prompt")
    );
    let allowed = received.iter().any(|message| {
        message["result"]["outcome"]["optionId"]
            .to_string()
            .contains("allow")
    });
    assert!(!allowed);
}

#[tokio::test]
async fn launcher_asks_no_other_agent() {
    let dir = folder("baska");
    let launcher = CodexLauncher {
        program: Some(dir.join("yok")),
        ..CodexLauncher::default()
    };
    assert_eq!(launcher.answer(AgentKind::Gemini, "x", "?").await, None);
    assert_eq!(launcher.answer(AgentKind::Codex, "x", "?").await, None);
}
