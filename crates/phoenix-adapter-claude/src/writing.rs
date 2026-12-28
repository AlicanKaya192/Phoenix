//! What the model is writing right now, from the pieces the CLI passes on
//! (`--include-partial-messages`, 2.1.332).

use phoenix_platform::GrowingText;
use phoenix_protocol::EventKind;
use serde_json::Value;

/// The reply being written; `None` between two, and while the model thinks or
/// calls a tool. The whole of it follows as a message of its own.
#[derive(Debug, Default)]
pub(crate) struct Writing(Option<GrowingText>);

impl Writing {
    /// Takes one piece in; `Some` when there is more to show.
    pub(crate) fn take(&mut self, message: &Value) -> Option<EventKind> {
        // What an agent Claude has work for it writes is not Claude's word.
        if !message["parent_tool_use_id"].is_null() {
            return None;
        }
        let event = &message["event"];
        match event["type"].as_str()? {
            "content_block_start" => {
                let is_reply = event["content_block"]["type"] == "text";
                self.0 = is_reply.then(GrowingText::default);
                None
            }
            "content_block_delta" => {
                let text = self.0.as_mut()?.add(event["delta"]["text"].as_str()?)?;
                Some(EventKind::AssistantTyping {
                    text: text.to_owned(),
                })
            }
            "content_block_stop" | "message_start" => {
                self.0 = None;
                None
            }
            _ => None,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn piece(delta: Value) -> Value {
        json!({ "type": "stream_event", "parent_tool_use_id": null,
            "event": { "type": "content_block_delta", "index": 0, "delta": delta } })
    }

    fn start(block: Value) -> Value {
        json!({ "type": "stream_event", "parent_tool_use_id": null,
            "event": { "type": "content_block_start", "index": 0, "content_block": block } })
    }

    fn text(text: &str) -> Value {
        piece(json!({ "type": "text_delta", "text": text }))
    }

    fn typing(text: &str) -> Option<EventKind> {
        Some(EventKind::AssistantTyping {
            text: text.to_owned(),
        })
    }

    #[test]
    fn reply_is_shown_whole_as_it_grows_and_the_next_one_begins_anew() {
        let mut writing = Writing::default();
        assert_eq!(
            writing.take(&start(json!({ "type": "text", "text": "" }))),
            None
        );
        assert_eq!(writing.take(&text("Mer")), typing("Mer"));
        assert_eq!(writing.take(&text("haba")), typing("Merhaba"));

        writing.take(&json!({ "event": { "type": "content_block_stop", "index": 0 } }));
        assert_eq!(writing.take(&text("kimsesiz")), None);
        writing.take(&start(json!({ "type": "text", "text": "" })));
        assert_eq!(writing.take(&text("Yeni")), typing("Yeni"));
    }

    #[test]
    fn thought_and_the_words_of_an_agent_of_its_own_are_not_shown() {
        let mut writing = Writing::default();
        writing.take(&start(json!({ "type": "thinking", "thinking": "" })));
        let thought = piece(json!({ "type": "thinking_delta", "thinking": "hmm" }));
        assert_eq!(writing.take(&thought), None);

        writing.take(&start(json!({ "type": "text", "text": "" })));
        let mut of_another = text("iç söz");
        of_another["parent_tool_use_id"] = json!("toolu_1");
        assert_eq!(writing.take(&of_another), None);
        assert_eq!(writing.take(&text("söz")), typing("söz"));
    }

    #[test]
    fn call_that_is_written_is_not_shown() {
        let mut writing = Writing::default();
        writing.take(&start(
            json!({ "type": "tool_use", "id": "t1", "name": "Write", "input": {} }),
        ));
        let input = json!({ "type": "input_json_delta", "partial_json": "{\"file" });
        assert_eq!(writing.take(&piece(input)), None);
    }
}
