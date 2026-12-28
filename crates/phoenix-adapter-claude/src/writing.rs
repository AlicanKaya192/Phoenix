//! What the model is writing right now, from the pieces the CLI passes on
//! (`--include-partial-messages`, 2.1.332).

use phoenix_platform::GrowingText;
use phoenix_protocol::EventKind;
use serde_json::Value;

/// Where a tool that writes a file names it.
const FILE_FIELDS: &[&str] = &["file_path", "notebook_path"];

/// The block being written. The whole of it follows as a message of its own.
#[derive(Debug, Default)]
pub(crate) enum Writing {
    /// Nothing, or something nobody is shown, such as a thought.
    #[default]
    Nothing,
    Reply(GrowingText),
    Call {
        tool_use_id: String,
        tool: String,
        input: GrowingText,
    },
}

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
                *self = Self::begun(&event["content_block"]).unwrap_or_default();
                None
            }
            "content_block_delta" => self.go_on(&event["delta"]),
            "content_block_stop" | "message_start" => {
                *self = Self::Nothing;
                None
            }
            _ => None,
        }
    }

    fn begun(block: &Value) -> Option<Self> {
        match block["type"].as_str()? {
            "text" => Some(Self::Reply(GrowingText::default())),
            "tool_use" => Some(Self::Call {
                tool_use_id: block["id"].as_str()?.to_owned(),
                tool: block["name"].as_str()?.to_owned(),
                input: GrowingText::default(),
            }),
            _ => None,
        }
    }

    fn go_on(&mut self, delta: &Value) -> Option<EventKind> {
        match self {
            Self::Nothing => None,
            Self::Reply(reply) => {
                reply
                    .add(delta["text"].as_str()?)
                    .map(|text| EventKind::AssistantTyping {
                        text: text.to_owned(),
                    })
            }
            Self::Call {
                tool_use_id,
                tool,
                input,
            } => {
                let input = so_far(input.add(delta["partial_json"].as_str()?)?)?;
                writes_a_file(&input).then(|| EventKind::ToolTyping {
                    tool_use_id: tool_use_id.clone(),
                    tool: tool.clone(),
                    input,
                })
            }
        }
    }
}

/// The file is known, and something of what goes into it.
fn writes_a_file(input: &Value) -> bool {
    FILE_FIELDS.iter().any(|field| input[*field].is_string())
        && input.as_object().is_some_and(|fields| fields.len() > 1)
}

/// The value the beginning of its JSON stands for, a text in it cut where the
/// writing is. `None` while it ends in a name or between two values.
fn so_far(written: &str) -> Option<Value> {
    let mut open = Vec::new();
    let mut in_text = false;
    // An escape that is not whole yet: where it begins, and what it lacks.
    let mut escape: Option<(usize, usize)> = None;
    for (at, char) in written.char_indices() {
        escape = match escape {
            Some((from, _)) if char == 'u' && at == from + 1 => Some((from, 4)),
            Some((from, lacks)) if lacks > 1 => Some((from, lacks - 1)),
            Some(_) => None,
            None if in_text && char == '\\' => Some((at, 1)),
            None => {
                match char {
                    '"' => in_text = !in_text,
                    '{' if !in_text => open.push('}'),
                    '[' if !in_text => open.push(']'),
                    '}' | ']' if !in_text => {
                        open.pop();
                    }
                    _ => {}
                }
                None
            }
        };
    }
    let whole = escape.map_or(written, |(from, _)| &written[..from]);
    let mut closed = whole.to_owned();
    if in_text {
        closed.push('"');
    }
    closed.extend(open.into_iter().rev());
    serde_json::from_str(&closed).ok()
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
    fn file_is_shown_as_it_is_written_and_a_command_only_once_it_is_whole() {
        let call = |name: &str| {
            start(json!({ "type": "tool_use", "id": "t1", "name": name, "input": {} }))
        };
        let json_piece =
            |json: &str| piece(json!({ "type": "input_json_delta", "partial_json": json }));
        let mut writing = Writing::default();
        writing.take(&call("Write"));
        assert_eq!(writing.take(&json_piece(r#"{"file_path": "C:\\a"#)), None);
        assert_eq!(writing.take(&json_piece(r#".py", "cont"#)), None);
        assert_eq!(
            writing.take(&json_piece(r#"ent": "x = 1\ny"#)),
            Some(EventKind::ToolTyping {
                tool_use_id: "t1".to_owned(),
                tool: "Write".to_owned(),
                input: json!({ "file_path": "C:\\a.py", "content": "x = 1\ny" }),
            })
        );

        writing.take(&call("Bash"));
        assert_eq!(
            writing.take(&json_piece(r#"{"command": "ls", "description": "a"#)),
            None
        );
    }

    #[test]
    fn beginning_of_a_call_is_read_up_to_the_last_whole_letter() {
        let read = |written: &str| so_far(written);
        assert_eq!(read(r#"{"a": "b\"#), Some(json!({ "a": "b" })));
        assert_eq!(read(r#"{"a": "b\u01"#), Some(json!({ "a": "b" })));
        assert_eq!(read(r#"{"a": "b\u0131"#), Some(json!({ "a": "bı" })));
        assert_eq!(read(r#"{"a": "\"{["#), Some(json!({ "a": "\"{[" })));
        assert_eq!(
            read(r#"{"edits": [{"old_string": "x"}, {"old_string": "y"#),
            Some(json!({ "edits": [{ "old_string": "x" }, { "old_string": "y" }] }))
        );
        for between in ["", r#"{"a""#, r#"{"a": "#, r#"{"a": "b", "#, r#"{"a": tr"#] {
            assert_eq!(read(between), None, "{between}");
        }
    }
}
