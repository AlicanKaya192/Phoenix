//! Turns lines of the CLI's stream-json output into normalised events.

use crate::context;
use crate::steps::Steps;
use crate::writing::Writing;
use phoenix_protocol::{AgentKind, ContextUsage, EventKind, ModelSpend, QuotaWindow, TurnTiming};
use serde_json::Value;

const MILLIS_PER_SECOND: u64 = 1000;
/// How the CLI marks an MCP server that came with `--mcp-config`.
const GIVEN_AT_START: &str = "dynamic";
/// The states in which a server gives the session no tool and will not by
/// itself, as the CLI names them (2.1.332).
const NOT_OPENED: &[&str] = &["failed", "needs-auth"];
const PERCENT: f64 = 100.0;
/// What the CLI says of an account that may use no more (2.1.332).
const REFUSED: &str = "rejected";
const MICROS: f64 = 1_000_000.0;
const FIVE_HOURS_MINS: u64 = 5 * 60;
const SEVEN_DAYS_MINS: u64 = 7 * 24 * 60;

#[derive(Debug, thiserror::Error)]
pub enum StreamError {
    #[error("the CLI wrote a line that is not a JSON object: {0}")]
    Malformed(#[from] serde_json::Error),
    /// The CLI is asking for a decision in a way this adapter does not
    /// know. Carrying on could let a tool run unasked, so the session stops.
    #[error("the CLI sent a permission message this version does not understand: {kind}")]
    UnrecognisedPermissionMessage { kind: String },
}

/// Translates one session's stream; keeps what later lines refer back to.
#[derive(Debug, Default)]
pub struct StreamTranslator {
    model: Option<String>,
    /// The servers last told to be closed; the CLI lists them every turn.
    failed_servers: Vec<String>,
    /// What the CLI counted until the last turn's end.
    model_ms_before: u64,
    steps: Steps,
    writing: Writing,
    /// The CLI last said that the account has no usage left, and until when.
    refused_until: Option<Option<u64>>,
}

impl StreamTranslator {
    pub fn new() -> Self {
        Self::default()
    }

    /// The events one line stands for. Lines that carry nothing a client
    /// shows (hook traces, summaries, token estimates) yield no event.
    pub fn translate(&mut self, line: &str) -> Result<Vec<EventKind>, StreamError> {
        let message: Value = serde_json::from_str(line)?;
        let kind = message["type"].as_str().unwrap_or_default();
        let subtype = message["subtype"].as_str().unwrap_or_default();
        Ok(match (kind, subtype) {
            ("system", "init") => [self.session_started(&message)]
                .into_iter()
                .chain(self.servers_failed(&message["mcp_servers"]))
                .collect(),
            ("assistant" | "user", _) => self.blocks(&message),
            ("stream_event", _) => self.writing.take(&message).into_iter().collect(),
            ("control_response", _) => context::measured(&message).into_iter().collect(),
            ("system", "compact_boundary") => vec![compacted(&message["compact_metadata"])],
            ("rate_limit_event", _) => {
                let info = &message["rate_limit_info"];
                self.refused_until = (info["status"] == REFUSED).then(|| reset_time(info));
                vec![quota_updated(info)]
            }
            ("result", _) => {
                let timing = self.turn_timing(&message);
                tokens_spent(&message, timing)
                    .into_iter()
                    .chain(self.quota_reached(&message))
                    .chain([self.turn_finished(&message)])
                    .collect()
            }
            _ if asks_for_permission(kind, subtype) => {
                return Err(StreamError::UnrecognisedPermissionMessage {
                    kind: format!("{kind}/{subtype}"),
                });
            }
            _ => Vec::new(),
        })
    }

    fn blocks(&mut self, message: &Value) -> Vec<EventKind> {
        // An agent Claude has work for it keeps a list of its own.
        let is_its_own = message["parent_tool_use_id"].is_null();
        content_blocks(message)
            .filter_map(|block| {
                let of_the_list = is_its_own.then(|| self.steps.take(block)).flatten();
                of_the_list.unwrap_or_else(|| assistant_block(block).or_else(|| tool_result(block)))
            })
            .collect()
    }

    fn session_started(&mut self, init: &Value) -> EventKind {
        self.model = text(&init["model"]);
        EventKind::SessionStarted {
            agent: AgentKind::Claude,
            agent_session_id: text(&init["session_id"]),
            model: self.model.clone(),
            cli_version: text(&init["claude_code_version"]),
            cwd: text(&init["cwd"]).unwrap_or_default(),
        }
    }

    /// The servers Phoenix gave the CLI and it could not open; `None` when
    /// there are none, or no others than the last time.
    fn servers_failed(&mut self, listed: &Value) -> Option<EventKind> {
        let failed: Vec<String> = listed
            .as_array()
            .into_iter()
            .flatten()
            .filter(|server| server["source"] == GIVEN_AT_START)
            .filter(|server| {
                server["status"]
                    .as_str()
                    .is_some_and(|status| NOT_OPENED.contains(&status))
            })
            .filter_map(|server| text(&server["name"]))
            .collect();
        if failed == self.failed_servers {
            return None;
        }
        self.failed_servers = failed;
        (!self.failed_servers.is_empty()).then(|| EventKind::McpServersFailed {
            names: self.failed_servers.clone(),
        })
    }

    /// `duration_api_ms` counts on through the session, so the turn's own is
    /// what it grew by. A share longer than the turn is not the turn's: it
    /// holds what an earlier process counted, or calls made side by side.
    fn turn_timing(&mut self, result: &Value) -> TurnTiming {
        let model_ms = result["duration_api_ms"].as_u64().and_then(|counted| {
            let own = counted.checked_sub(self.model_ms_before);
            self.model_ms_before = counted;
            let turn_ms = result["duration_ms"].as_u64()?;
            own.filter(|own| (1..=turn_ms).contains(own))
        });
        TurnTiming {
            first_token_ms: result["ttft_ms"].as_u64().filter(|ms| *ms > 0),
            model_ms,
        }
    }

    /// A refusal alone is not enough: the account may pay for more, and the
    /// turn goes on then.
    fn quota_reached(&mut self, result: &Value) -> Option<EventKind> {
        let resets_at_ms = self.refused_until.filter(|_| is_error(result))?;
        Some(EventKind::QuotaReached { resets_at_ms })
    }

    fn turn_finished(&self, result: &Value) -> EventKind {
        EventKind::TurnFinished {
            is_error: is_error(result),
            context: self.context_usage(result),
        }
    }

    /// Tokens the last model call had in its context, against the model's
    /// window. Absent when the CLI did not report either number.
    fn context_usage(&self, result: &Value) -> Option<ContextUsage> {
        let last_call = result["usage"]["iterations"].as_array()?.last()?;
        let used_tokens = [
            "input_tokens",
            "cache_read_input_tokens",
            "cache_creation_input_tokens",
        ]
        .iter()
        .map(|field| last_call[*field].as_u64())
        .sum::<Option<u64>>()?;
        let model = self.model.as_deref()?;
        let window_tokens = result["modelUsage"][model]["contextWindow"].as_u64()?;
        Some(ContextUsage {
            used_tokens,
            window_tokens,
        })
    }
}

/// The turn's own share; `modelUsage` counts the whole session again and
/// again. Absent when the CLI does not tell them apart.
fn tokens_spent(result: &Value, timing: TurnTiming) -> Option<EventKind> {
    let models: Vec<ModelSpend> = result["model_usage_since_last_result"]
        .as_object()?
        .iter()
        .map(|(model, usage)| {
            let count = |field: &str| usage[field].as_u64().unwrap_or(0);
            ModelSpend {
                model: model.clone(),
                input_tokens: count("inputTokens"),
                cache_read_tokens: count("cacheReadInputTokens"),
                cache_write_tokens: count("cacheCreationInputTokens"),
                output_tokens: count("outputTokens"),
                cost_micro_usd: usage["costUSD"]
                    .as_f64()
                    .filter(|cost| *cost >= 0.0)
                    .map(|cost| (cost * MICROS).round() as u64),
            }
        })
        .collect();
    (!models.is_empty()).then_some(EventKind::TokensSpent { models, timing })
}

pub(crate) fn content_blocks(message: &Value) -> impl Iterator<Item = &Value> {
    message["message"]["content"]
        .as_array()
        .into_iter()
        .flatten()
}

pub(crate) fn assistant_block(block: &Value) -> Option<EventKind> {
    match block["type"].as_str()? {
        "text" => Some(EventKind::AssistantText {
            text: text(&block["text"])?,
        }),
        "tool_use" => Some(EventKind::ToolStarted {
            tool_use_id: text(&block["id"])?,
            tool: text(&block["name"])?,
            input: block["input"].clone(),
        }),
        _ => None,
    }
}

pub(crate) fn tool_result(block: &Value) -> Option<EventKind> {
    if block["type"] != "tool_result" {
        return None;
    }
    Some(EventKind::ToolFinished {
        tool_use_id: text(&block["tool_use_id"])?,
        is_error: block["is_error"].as_bool().unwrap_or(false),
        output: result_text(&block["content"]),
    })
}

/// A tool result is either plain text or a list of blocks; only the text
/// blocks are kept.
pub(crate) fn result_text(content: &Value) -> String {
    match content {
        Value::String(plain) => plain.clone(),
        Value::Array(blocks) => blocks
            .iter()
            .filter_map(|block| block["text"].as_str())
            .collect::<Vec<_>>()
            .join("\n"),
        _ => String::new(),
    }
}

fn quota_updated(info: &Value) -> EventKind {
    let windows = info["unifiedWindows"]
        .as_object()
        .into_iter()
        .flatten()
        .map(|(name, window)| QuotaWindow {
            name: name.clone(),
            // The CLI reports a share of 1.
            utilization: window["utilization"].as_f64().map(|share| share * PERCENT),
            resets_at_ms: reset_time(window),
            duration_mins: window_length(name),
        })
        .collect();
    EventKind::QuotaUpdated { windows }
}

/// The CLI tells it in seconds, and 0 when it does not know.
fn reset_time(told: &Value) -> Option<u64> {
    let seconds = told["resetsAt"].as_u64().filter(|seconds| *seconds > 0)?;
    Some(seconds * MILLIS_PER_SECOND)
}

fn is_error(result: &Value) -> bool {
    result["is_error"].as_bool().unwrap_or(true)
}

/// The CLI tells a window's length only by its name.
fn window_length(name: &str) -> Option<u64> {
    match name {
        "five_hour" => Some(FIVE_HOURS_MINS),
        "seven_day" => Some(SEVEN_DAYS_MINS),
        _ => None,
    }
}

fn compacted(told: &Value) -> EventKind {
    EventKind::ContextCompacted {
        before_tokens: told["pre_tokens"].as_u64(),
        after_tokens: told["post_tokens"].as_u64(),
    }
}

fn asks_for_permission(kind: &str, subtype: &str) -> bool {
    kind == "control_request"
        || [kind, subtype]
            .iter()
            .any(|name| name.contains("permission"))
}

fn text(value: &Value) -> Option<String> {
    value.as_str().map(str::to_owned)
}
