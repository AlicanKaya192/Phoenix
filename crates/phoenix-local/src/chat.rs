//! One request to `/v1/chat/completions` and the reply it streams back.

use crate::http::{HttpError, Response, post_json};
use serde_json::{Value, json};
use std::time::Duration;
use tokio::time::timeout;

const CHAT_PATH: &str = "/v1/chat/completions";
const OK: u16 = 200;
/// How long a server may say nothing before its first word: it loads the
/// model and reads all that was said so far.
const BEGINS_WITHIN: Duration = Duration::from_secs(10 * 60);
/// How long it may say nothing once it writes. Slow computers take seconds
/// for a word, not minutes.
const GOES_ON_WITHIN: Duration = Duration::from_secs(2 * 60);
/// One line of a stream holds a few words.
const LINE_LIMIT: usize = 1024 * 1024;
const ERROR_LIMIT: usize = 64 * 1024;
const DATA_FIELD: &str = "data:";
const STREAM_END: &str = "[DONE]";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ChatRole {
    User,
    Assistant,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ChatMessage {
    pub role: ChatRole,
    pub text: String,
}

impl ChatMessage {
    pub fn user(text: impl Into<String>) -> Self {
        Self {
            role: ChatRole::User,
            text: text.into(),
        }
    }

    pub fn assistant(text: impl Into<String>) -> Self {
        Self {
            role: ChatRole::Assistant,
            text: text.into(),
        }
    }
}

/// The newest messages that fit in `budget` bytes together, and whether any
/// were left out. The last one is always there, and a user's comes first.
pub(crate) fn newest(messages: &[ChatMessage], budget: usize) -> (&[ChatMessage], bool) {
    let mut start = messages.len().saturating_sub(1);
    let mut size = messages.last().map_or(0, |message| message.text.len());
    while start > 0 {
        size += messages[start - 1].text.len();
        if size > budget {
            break;
        }
        start -= 1;
    }
    let skipped = messages[start..]
        .iter()
        .take_while(|message| message.role == ChatRole::Assistant)
        .count();
    let start = start + skipped;
    (&messages[start..], start > 0)
}

pub(crate) fn size(messages: &[ChatMessage]) -> usize {
    messages.iter().map(|message| message.text.len()).sum()
}

/// The request's JSON. It names no tool, so a model has none to call.
fn request(model: &str, instructions: Option<&str>, messages: &[ChatMessage]) -> String {
    let system = instructions.map(|text| json!({ "role": "system", "content": text }));
    let mut said: Vec<Value> = system.into_iter().collect();
    // Many models take only turns that alternate; a question whose answer
    // never came is followed by another.
    for turn in messages.chunk_by(|before, after| before.role == after.role) {
        let role = match turn[0].role {
            ChatRole::User => "user",
            ChatRole::Assistant => "assistant",
        };
        let texts: Vec<&str> = turn.iter().map(|message| message.text.as_str()).collect();
        said.push(json!({ "role": role, "content": texts.join("\n\n") }));
    }
    json!({
        "model": model,
        "messages": said,
        "stream": true,
        "stream_options": { "include_usage": true },
    })
    .to_string()
}

/// Tokens as the server counted them.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct Usage {
    pub prompt: u64,
    /// The part of `prompt` that was read before.
    pub cached: u64,
    pub reply: u64,
}

/// One thing the stream said.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum Said {
    Text(String),
    /// The model is at work on something that is no part of its reply.
    Thinking,
    ToolCall,
    /// The reply is complete; the server may still tell its usage.
    Finished {
        length_limit: bool,
    },
    Usage(Usage),
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum ChatError {
    Unreachable,
    /// What was sent is longer than the model takes.
    ContextFull,
    Refused,
    CutShort,
    Unreadable,
}

impl From<HttpError> for ChatError {
    fn from(error: HttpError) -> Self {
        match error {
            HttpError::Unreachable => Self::Unreachable,
            HttpError::Cut => Self::CutShort,
            HttpError::Malformed | HttpError::TooLarge => Self::Unreadable,
        }
    }
}

pub(crate) struct ReplyStream {
    response: Response,
    /// The start of a line whose end has not arrived.
    pending: Vec<u8>,
    ready: std::vec::IntoIter<Said>,
    /// The model wrote something, for the user or for itself.
    has_begun: bool,
    finished: bool,
}

/// Asks for a reply; answered once the server starts sending it, which may
/// take minutes while it loads the model.
pub(crate) async fn ask(
    port: u16,
    model: &str,
    instructions: Option<&str>,
    messages: &[ChatMessage],
) -> Result<ReplyStream, ChatError> {
    let body = request(model, instructions, messages);
    let response = timeout(BEGINS_WITHIN, post_json(port, CHAT_PATH, &body))
        .await
        .map_err(|_| ChatError::CutShort)??;
    if response.status != OK {
        let told = response.whole(ERROR_LIMIT).await.unwrap_or_default();
        return Err(refusal(&String::from_utf8_lossy(&told)));
    }
    Ok(ReplyStream {
        response,
        pending: Vec::new(),
        ready: Vec::new().into_iter(),
        has_begun: false,
        finished: false,
    })
}

impl ReplyStream {
    /// The next thing said; `None` once the reply has ended as it should.
    pub async fn next(&mut self) -> Result<Option<Said>, ChatError> {
        loop {
            if let Some(said) = self.ready.next() {
                self.has_begun |= matches!(said, Said::Text(_) | Said::Thinking);
                self.finished |= matches!(said, Said::Finished { .. });
                return Ok(Some(said));
            }
            let line = match self.line().await {
                Ok(Some(line)) => line,
                Ok(None) if self.finished => return Ok(None),
                Ok(None) => return Err(ChatError::CutShort),
                // The reply was already whole; only its last words were lost.
                Err(ChatError::CutShort) if self.finished => return Ok(None),
                Err(error) => return Err(error),
            };
            // Whatever is no data is a comment or a field no server uses here.
            let Some(data) = line.strip_prefix(DATA_FIELD).map(str::trim) else {
                continue;
            };
            if data == STREAM_END {
                return Ok(None);
            }
            self.ready = read_event(data)?.into_iter();
        }
    }

    /// The next line without its end; `None` when the body has ended.
    async fn line(&mut self) -> Result<Option<String>, ChatError> {
        loop {
            if let Some(end) = self.pending.iter().position(|byte| *byte == b'\n') {
                let line: Vec<u8> = self.pending.drain(..=end).collect();
                let line = String::from_utf8(line).map_err(|_| ChatError::Unreadable)?;
                return Ok(Some(line.trim_end().to_owned()));
            }
            if self.pending.len() > LINE_LIMIT {
                return Err(ChatError::Unreadable);
            }
            let silence = if self.has_begun {
                GOES_ON_WITHIN
            } else {
                BEGINS_WITHIN
            };
            let piece = timeout(silence, self.response.piece()).await;
            match piece.map_err(|_| ChatError::CutShort)?? {
                Some(piece) => self.pending.extend(piece),
                None => return Ok(None),
            }
        }
    }
}

fn read_event(data: &str) -> Result<Vec<Said>, ChatError> {
    let event: Value = serde_json::from_str(data).map_err(|_| ChatError::Unreadable)?;
    if !event["error"].is_null() {
        return Err(refusal(&event["error"].to_string()));
    }
    let mut said = Vec::new();
    // Only one reply is asked for.
    let choice = &event["choices"][0];
    let delta = &choice["delta"];
    if let Some(text) = words(&delta["content"]) {
        said.push(Said::Text(text.to_owned()));
    }
    let thinks = ["reasoning_content", "reasoning"]
        .iter()
        .any(|field| words(&delta[*field]).is_some());
    if thinks {
        said.push(Said::Thinking);
    }
    let calls_tool = delta["tool_calls"]
        .as_array()
        .is_some_and(|calls| !calls.is_empty())
        || delta["function_call"].is_object();
    let reason = choice["finish_reason"].as_str();
    if calls_tool || matches!(reason, Some("tool_calls" | "function_call")) {
        said.push(Said::ToolCall);
    }
    if let Some(reason) = reason {
        said.push(Said::Finished {
            length_limit: reason == "length",
        });
    }
    said.extend(usage(&event["usage"]).map(Said::Usage));
    Ok(said)
}

fn words(value: &Value) -> Option<&str> {
    value.as_str().filter(|text| !text.is_empty())
}

/// `None` unless the server told both numbers; nothing is estimated.
fn usage(value: &Value) -> Option<Usage> {
    let prompt = value["prompt_tokens"].as_u64()?;
    let cached = value["prompt_tokens_details"]["cached_tokens"]
        .as_u64()
        .unwrap_or(0);
    Some(Usage {
        prompt,
        cached: cached.min(prompt),
        reply: value["completion_tokens"].as_u64()?,
    })
}

/// Servers word it each in their own way, but all of them name the context
/// when a conversation is too long for the model.
fn refusal(told: &str) -> ChatError {
    let told = told.to_lowercase();
    let too_long = ["length", "size", "window", "exceed"]
        .iter()
        .any(|word| told.contains(word));
    if told.contains("context") && too_long {
        ChatError::ContextFull
    } else {
        ChatError::Refused
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_testkit::{
        ModelServer, Step, reply, stream_event, stream_finish, stream_head, stream_text, whole,
    };

    async fn said_by(steps: Vec<Step>) -> (Vec<Said>, Option<ChatError>) {
        let server = ModelServer::answering(move |_| steps.clone());
        let mut said = Vec::new();
        let mut stream = match ask(server.port, "m", None, &[ChatMessage::user("selam")]).await {
            Ok(stream) => stream,
            Err(error) => return (said, Some(error)),
        };
        loop {
            match stream.next().await {
                Ok(Some(next)) => said.push(next),
                Ok(None) => return (said, None),
                Err(error) => return (said, Some(error)),
            }
        }
    }

    fn text(text: &str) -> Said {
        Said::Text(text.to_owned())
    }

    const STOP: Said = Said::Finished {
        length_limit: false,
    };

    #[tokio::test]
    async fn reply_arrives_piece_by_piece() {
        let (said, error) = said_by(reply(&["Mer", "haba"])).await;
        assert_eq!(said, [text("Mer"), text("haba"), STOP]);
        assert_eq!(error, None);
    }

    #[tokio::test]
    async fn line_cut_on_the_way_is_put_together() {
        let line = "data: {\"choices\":[{\"delta\":{\"content\":\"ığ\"}}]}\r\n";
        let server_says: Vec<Step> = [
            "HTTP/1.1 200 OK\r\n\r\n",
            ": açıklama\n\nevent: x\n",
            &line[..20],
            &line[20..],
            "\r\ndata:[DONE]\n",
        ]
        .iter()
        .map(|piece| Step::Send((*piece).to_owned()))
        .collect();

        assert_eq!(said_by(server_says).await, (vec![text("ığ")], None));
    }

    #[tokio::test]
    async fn connection_that_ends_in_the_middle_is_no_whole_reply() {
        let cut = vec![stream_head(), stream_text("Mer")];
        let closed = vec![
            stream_head(),
            stream_text("Mer"),
            Step::Send("0\r\n\r\n".to_owned()),
        ];
        for steps in [cut, closed] {
            let (said, error) = said_by(steps).await;
            assert_eq!(said, [text("Mer")]);
            assert_eq!(error, Some(ChatError::CutShort));
        }
    }

    #[tokio::test]
    async fn reply_that_was_finished_needs_no_last_line() {
        let steps = vec![stream_head(), stream_text("Tamam"), stream_finish("stop")];
        assert_eq!(said_by(steps).await, (vec![text("Tamam"), STOP], None));
    }

    #[tokio::test]
    async fn broken_event_ends_the_reply() {
        for broken in ["{\"choices\":[", "merhaba"] {
            let steps = vec![stream_head(), stream_text("Mer"), stream_event(broken)];
            let (said, error) = said_by(steps).await;
            assert_eq!(said, [text("Mer")]);
            assert_eq!(error, Some(ChatError::Unreadable), "{broken}");
        }
    }

    #[tokio::test]
    async fn line_without_an_end_is_given_up() {
        let steps = vec![
            Step::Send("HTTP/1.1 200 OK\r\n\r\ndata: ".to_owned()),
            Step::Send("a".repeat(LINE_LIMIT + 1)),
            Step::Hold,
        ];
        assert_eq!(said_by(steps).await.1, Some(ChatError::Unreadable));
    }

    #[tokio::test]
    async fn too_long_a_conversation_is_told_apart_from_other_refusals() {
        for told in [
            "This model's maximum context length is 4096 tokens.",
            "the request exceeds the available context size",
            "The number of tokens to keep is greater than the context window",
        ] {
            let body = json!({ "error": { "message": told } }).to_string();
            let refused = said_by(whole("400 Bad Request", &body)).await;
            assert_eq!(refused.1, Some(ChatError::ContextFull), "{told}");
            let steps = vec![stream_head(), stream_event(&body)];
            assert_eq!(said_by(steps).await.1, Some(ChatError::ContextFull));
        }
        let other = said_by(whole("404 Not Found", r#"{"error":"model not found"}"#)).await;
        assert_eq!(other.1, Some(ChatError::Refused));
    }

    #[test]
    fn tool_call_length_limit_thinking_and_usage_are_read() {
        let read = |event: Value| read_event(&event.to_string()).expect("an event");
        let choice = |delta: Value, reason: Value| json!({ "choices": [{ "delta": delta, "finish_reason": reason }] });

        let call = json!({ "tool_calls": [{ "function": { "name": "sil" } }] });
        assert_eq!(read(choice(call, Value::Null)), [Said::ToolCall]);
        assert_eq!(
            read(choice(json!({}), json!("length"))),
            [Said::Finished { length_limit: true }]
        );
        assert_eq!(
            read(choice(
                json!({ "reasoning_content": "hmm", "content": "" }),
                Value::Null
            )),
            [Said::Thinking]
        );
        let told = json!({ "choices": [], "usage": {
            "prompt_tokens": 10, "completion_tokens": 4,
            "prompt_tokens_details": { "cached_tokens": 6 },
        } });
        assert_eq!(
            read(told),
            [Said::Usage(Usage {
                prompt: 10,
                cached: 6,
                reply: 4
            })]
        );
        assert_eq!(read(json!({ "usage": { "prompt_tokens": 10 } })), []);
    }

    #[test]
    fn request_names_no_tool_and_its_turns_alternate() {
        let messages = [
            ChatMessage::user("bir"),
            ChatMessage::user("iki"),
            ChatMessage::assistant("üç"),
        ];

        let sent: Value =
            serde_json::from_str(&request("m", Some("kısa yaz"), &messages)).expect("JSON");

        assert_eq!(
            sent,
            json!({
                "model": "m",
                "stream": true,
                "stream_options": { "include_usage": true },
                "messages": [
                    { "role": "system", "content": "kısa yaz" },
                    { "role": "user", "content": "bir\n\niki" },
                    { "role": "assistant", "content": "üç" },
                ],
            })
        );
    }

    #[test]
    fn oldest_messages_go_first_and_the_last_always_stays() {
        let messages = [
            ChatMessage::user("aaaa"),
            ChatMessage::assistant("bbbb"),
            ChatMessage::user("cccc"),
        ];

        assert_eq!(newest(&messages, 12), (&messages[..], false));
        // The reply alone would come first, so it goes with its question.
        assert_eq!(newest(&messages, 11), (&messages[2..], true));
        assert_eq!(newest(&messages, 1), (&messages[2..], true));
    }
}
