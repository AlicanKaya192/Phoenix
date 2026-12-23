//! One question to a model outside every session: no tools, no transcript.

use crate::cli::ClaudeCli;
use crate::translate::StreamTranslator;
use phoenix_platform::ProcessGroup;
use phoenix_protocol::{EventKind, ModelSpend};
use serde_json::{Value, json};
use std::process::Stdio;
use std::time::Duration;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::{Child, Command};
use tokio::time::timeout;

const ANSWER_TIMEOUT: Duration = Duration::from_secs(180);
/// The CLI blocks a call on this exit code.
const REFUSE_EVERY_CALL: &str = "exit 2";

/// What the model wrote, and what it took.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Answer {
    pub text: String,
    pub models: Vec<ModelSpend>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, thiserror::Error)]
pub enum AnswerError {
    #[error("the claude CLI could not be started")]
    NotStarted,
    /// It says it has tools, or used one, although it was given none.
    #[error("the claude CLI did not leave its tools out")]
    HasTools,
    #[error("the claude CLI gave no answer")]
    NoAnswer,
}

impl ClaudeCli {
    /// Asks `model` one thing. The CLI is told to load no tool, no MCP server
    /// and none of the user's settings, and to keep no transcript. Were it to
    /// call a tool all the same, the hook would refuse the call, and what it
    /// says it has is looked at before its answer is taken.
    pub async fn answer(&self, model: &str, question: &str) -> Result<Answer, AnswerError> {
        let mut child = self
            .toolless(model)
            .spawn()
            .map_err(|_| AnswerError::NotStarted)?;
        let group = child
            .id()
            .and_then(|pid| ProcessGroup::let_go(pid).ok())
            .flatten();

        let answered = timeout(ANSWER_TIMEOUT, ask(&mut child, question)).await;

        if let Some(group) = group {
            // Failure here means the processes are already gone.
            let _ = group.terminate();
        }
        let _ = child.kill().await;
        answered.unwrap_or(Err(AnswerError::NoAnswer))
    }

    fn toolless(&self, model: &str) -> Command {
        let settings = json!({
            "disableAllHooks": false,
            "hooks": { "PreToolUse": [{
                "matcher": "*",
                "hooks": [{ "type": "command", "command": REFUSE_EVERY_CALL }]
            }]},
        });
        let mut command = Command::new(self.program());
        command
            .args(["-p", "--verbose"])
            .args(["--input-format", "stream-json"])
            .args(["--output-format", "stream-json"])
            .args(["--model", model])
            .args(["--tools", ""])
            .arg("--strict-mcp-config")
            .arg("--no-session-persistence")
            .args(["--permission-mode", "manual"])
            .args(["--setting-sources", "project"])
            .args(["--settings", &settings.to_string()])
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .kill_on_drop(true);
        // As when it is asked for its models: nobody who could not replace
        // the CLI itself can put project settings in the folder it is in.
        if let Some(folder) = self.program().parent() {
            command.current_dir(folder);
        }
        ProcessGroup::hold_back(command.as_std_mut());
        command
    }
}

async fn ask(child: &mut Child, question: &str) -> Result<Answer, AnswerError> {
    let gone = |_| AnswerError::NoAnswer;
    let message = json!({ "type": "user", "message": { "role": "user", "content": question } });
    let mut stdin = child.stdin.take().ok_or(AnswerError::NotStarted)?;
    stdin
        .write_all(format!("{message}\n").as_bytes())
        .await
        .map_err(gone)?;
    let stdout = child.stdout.take().ok_or(AnswerError::NotStarted)?;
    let mut lines = BufReader::new(stdout).lines();
    let mut translator = StreamTranslator::new();
    let mut told_its_tools = false;
    let mut said = Vec::new();
    let mut models = Vec::new();
    while let Some(line) = lines.next_line().await.map_err(gone)? {
        let Ok(message) = serde_json::from_str::<Value>(&line) else {
            continue;
        };
        if message["type"] == "system" && message["subtype"] == "init" {
            told_its_tools = message["tools"].as_array().is_some_and(Vec::is_empty);
            if !told_its_tools {
                return Err(AnswerError::HasTools);
            }
        }
        for event in translator
            .translate(&line)
            .map_err(|_| AnswerError::NoAnswer)?
        {
            match event {
                EventKind::AssistantText { text } => said.push(text),
                EventKind::ToolStarted { .. } => return Err(AnswerError::HasTools),
                EventKind::TokensSpent { models: spent, .. } => models = spent,
                EventKind::TurnFinished { is_error, .. } => {
                    let text = said.join("\n\n").trim().to_owned();
                    return if is_error || text.is_empty() {
                        Err(AnswerError::NoAnswer)
                    } else if told_its_tools {
                        Ok(Answer { text, models })
                    } else {
                        Err(AnswerError::HasTools)
                    };
                }
                _ => {}
            }
        }
    }
    Err(AnswerError::NoAnswer)
}
