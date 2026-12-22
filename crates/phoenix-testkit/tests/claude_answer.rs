//! One question to the stand-in CLI outside every session.

use phoenix_adapter_claude::{Answer, AnswerError, ClaudeCli};
use phoenix_protocol::ModelSpend;
use phoenix_testkit::{ANSWER_ARGV_FILE, ANSWER_FILE, fresh_dir, install_fake_claude};
use serde_json::{Value, json};
use std::fs;
use std::path::{Path, PathBuf};

const FAKE_CLI: &str = env!("CARGO_BIN_EXE_fake-claude");

/// A CLI that prints `messages` for whatever it is asked.
fn cli_saying(name: &str, messages: &[Value]) -> (ClaudeCli, PathBuf) {
    let dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), name);
    let program = install_fake_claude(Path::new(FAKE_CLI), &dir, None);
    let lines: String = messages
        .iter()
        .map(|message| format!("{message}\n"))
        .collect();
    fs::write(dir.join(ANSWER_FILE), lines).expect("the answer is written");
    (ClaudeCli::at(program), dir)
}

fn init(tools: Value) -> Value {
    json!({
        "type": "system", "subtype": "init", "session_id": "c-1", "cwd": "C:/x",
        "model": "claude-sonnet-5-5", "tools": tools,
    })
}

fn said(block: Value) -> Value {
    json!({ "type": "assistant", "message": { "content": [block] } })
}

fn result(is_error: bool) -> Value {
    json!({
        "type": "result", "is_error": is_error,
        "model_usage_since_last_result": { "claude-sonnet-5-5": {
            "inputTokens": 1_200, "outputTokens": 90,
            "cacheReadInputTokens": 0, "cacheCreationInputTokens": 310,
        }},
    })
}

fn text() -> Value {
    said(json!({ "type": "text", "text": " İki test eklendi. " }))
}

#[tokio::test]
async fn answer_comes_with_the_model_and_what_it_took() {
    let (cli, _) = cli_saying("answer", &[init(json!([])), text(), result(false)]);

    let answer = cli.answer("sonnet", "Özetle.").await;

    assert_eq!(
        answer,
        Ok(Answer {
            text: "İki test eklendi.".to_owned(),
            models: vec![ModelSpend {
                model: "claude-sonnet-5-5".to_owned(),
                input_tokens: 1_200,
                cache_read_tokens: 0,
                cache_write_tokens: 310,
                output_tokens: 90,
                cost_micro_usd: None,
            }],
        })
    );
}

/// The question may hold anything an agent wrote, so the CLI is left nothing
/// to act with, and nothing of the user's own setup comes in.
#[tokio::test]
async fn cli_is_started_without_tools_servers_or_a_transcript_and_refuses_every_call() {
    let (cli, dir) = cli_saying("answer-argv", &[init(json!([])), text(), result(false)]);

    cli.answer("sonnet", "Özetle.").await.expect("an answer");

    let log = fs::read_to_string(dir.join(ANSWER_ARGV_FILE)).expect("the start is logged");
    let arguments: Vec<String> = serde_json::from_str(log.trim()).expect("one start");
    let after = |flag: &str| {
        let at = arguments.iter().position(|argument| argument == flag);
        arguments[at.unwrap_or_else(|| panic!("{flag} is passed")) + 1].as_str()
    };
    assert_eq!(after("--tools"), "");
    assert_eq!(after("--model"), "sonnet");
    assert_eq!(after("--setting-sources"), "project");
    for flag in ["--strict-mcp-config", "--no-session-persistence"] {
        assert!(arguments.iter().any(|argument| argument == flag), "{flag}");
    }
    let settings: Value = serde_json::from_str(after("--settings")).expect("inline JSON");
    let hook = &settings["hooks"]["PreToolUse"][0];
    assert_eq!(hook["matcher"], "*");
    assert_eq!(hook["hooks"][0]["command"], "exit 2");
    assert_eq!(settings["disableAllHooks"], false);
    assert!(
        !log.contains("Özetle"),
        "the question is not on the command line"
    );
}

#[tokio::test]
async fn answer_of_a_cli_that_has_tools_or_does_not_say_is_not_taken() {
    let tool_use = said(json!({ "type": "tool_use", "id": "t", "name": "Bash", "input": {} }));
    for (name, messages) in [
        (
            "answer-tools",
            vec![init(json!(["Bash"])), text(), result(false)],
        ),
        (
            "answer-silent",
            vec![init(Value::Null), text(), result(false)],
        ),
        ("answer-no-init", vec![text(), result(false)]),
        (
            "answer-call",
            vec![init(json!([])), tool_use, text(), result(false)],
        ),
    ] {
        let (cli, _) = cli_saying(name, &messages);

        assert_eq!(
            cli.answer("sonnet", "Özetle.").await,
            Err(AnswerError::HasTools),
            "{name}"
        );
    }
}

#[tokio::test]
async fn failed_or_empty_turn_is_no_answer() {
    for (name, messages) in [
        ("answer-error", vec![init(json!([])), text(), result(true)]),
        ("answer-empty", vec![init(json!([])), result(false)]),
    ] {
        let (cli, _) = cli_saying(name, &messages);

        assert_eq!(
            cli.answer("sonnet", "Özetle.").await,
            Err(AnswerError::NoAnswer),
            "{name}"
        );
    }
}

#[tokio::test]
async fn cli_that_is_not_there_gives_no_answer() {
    let answer = ClaudeCli::at("yok/claude")
        .answer("sonnet", "Özetle.")
        .await;

    assert_eq!(answer, Err(AnswerError::NotStarted));
}
