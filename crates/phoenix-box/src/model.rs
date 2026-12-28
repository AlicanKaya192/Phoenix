//! What goes to a model with a key: the key is put in here, so the container
//! never holds it, and what would let the provider itself open the internet
//! for the agent is taken out.
//!
//! What is sent on is written anew from what was read, so nothing goes
//! through that was not looked at.

use serde_json::Value;
use std::fmt;

/// The tools a provider only describes to its model: the CLI runs them
/// itself. Any other kind is the provider's own and may reach the internet.
const ANTHROPIC_LOCAL_TOOLS: &[&str] = &[
    "custom",
    "bash_",
    "text_editor_",
    "computer_",
    "memory_",
    "tool_search_tool_",
];
const OPENAI_LOCAL_TOOLS: &[&str] = &[
    "function",
    "custom",
    "namespace",
    "tool_search",
    "local_shell",
    "shell",
    "apply_patch",
];
/// A longer line `curl` does not read from its input.
pub(crate) const LONGEST_BODY: usize = 9 * 1024 * 1024;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ModelApi {
    Anthropic,
    OpenAi,
}

impl ModelApi {
    fn base(self) -> &'static str {
        match self {
            Self::Anthropic => "https://api.anthropic.com",
            Self::OpenAi => "https://api.openai.com",
        }
    }

    /// Whether the CLI needs this of the provider to work.
    pub(crate) fn takes(self, method: &str, path: &str) -> bool {
        let (posts, lists) = match self {
            Self::Anthropic => (["/v1/messages", "/v1/messages/count_tokens"], "/v1/models"),
            Self::OpenAi => (["/v1/responses", "/v1/responses/compact"], "/v1/models"),
        };
        match method {
            "POST" => posts.contains(&path),
            "GET" => path == lists,
            _ => false,
        }
    }

    /// The headers of a request that are passed on; the CLI's stand-in for a
    /// key is not one of them.
    pub(crate) fn passes_on(self, header: &str) -> bool {
        let own = match self {
            Self::Anthropic => ["anthropic-version", "anthropic-beta"],
            Self::OpenAi => ["openai-beta", "originator"],
        };
        header == "accept" || own.contains(&header)
    }

    fn keeps(self, tool: &Value) -> bool {
        let local = match self {
            Self::Anthropic => ANTHROPIC_LOCAL_TOOLS,
            Self::OpenAi => OPENAI_LOCAL_TOOLS,
        };
        // Claude's own tools name no kind.
        let Some(kind) = tool["type"].as_str() else {
            return self == Self::Anthropic && tool.get("type").is_none();
        };
        local
            .iter()
            .any(|known| kind == *known || (known.ends_with('_') && kind.starts_with(known)))
    }
}

/// Where a request with the user's key goes.
#[derive(Clone, PartialEq, Eq)]
pub struct ModelKey {
    pub(crate) api: ModelApi,
    key: String,
    pub(crate) base: String,
}

impl fmt::Debug for ModelKey {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(formatter, "ModelKey({:?}, hidden)", self.api)
    }
}

impl ModelKey {
    pub fn new(api: ModelApi, key: String) -> Self {
        Self {
            api,
            key,
            base: api.base().to_owned(),
        }
    }

    /// The same key, asked for at `port` of this computer: for a test, which
    /// has no provider.
    pub fn on_this_computer(self, port: u16) -> Self {
        Self {
            base: format!("http://127.0.0.1:{port}"),
            ..self
        }
    }

    pub(crate) fn header(&self) -> (&'static str, String) {
        match self.api {
            ModelApi::Anthropic => ("x-api-key", self.key.clone()),
            ModelApi::OpenAi => ("authorization", format!("Bearer {}", self.key)),
        }
    }
}

/// Why a request to the model was not sent on.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Unfit {
    NotJson,
    /// It asks the provider to fetch something from an address.
    NamesAnAddress,
}

/// `body` as it may be sent on. With `opens_the_web` the provider's own tools
/// stay: the user has let the container out somewhere.
pub(crate) fn fit(api: ModelApi, body: &[u8], opens_the_web: bool) -> Result<String, Unfit> {
    let mut body: Value = serde_json::from_slice(body).map_err(|_| Unfit::NotJson)?;
    if !opens_the_web {
        if names_an_address(api, &body) {
            return Err(Unfit::NamesAnAddress);
        }
        take_tools_out(api, &mut body);
    }
    Ok(in_ascii(&body.to_string()))
}

fn take_tools_out(api: ModelApi, body: &mut Value) {
    let Some(body) = body.as_object_mut() else {
        return;
    };
    body.remove("mcp_servers");
    let Some(tools) = body.get_mut("tools").and_then(Value::as_array_mut) else {
        return;
    };
    let before = tools.len();
    tools.retain(|tool| api.keeps(tool));
    if tools.len() == before {
        return;
    }
    let is_empty = tools.is_empty();
    let names: Vec<Value> = tools.iter().map(|tool| tool["name"].clone()).collect();
    // A choice of what is gone is an error to the provider.
    let choice = &body.get("tool_choice").cloned().unwrap_or_default();
    let names_a_tool = choice.get("name").is_some_and(|name| !names.contains(name));
    let names_a_kind = api == ModelApi::OpenAi && choice.is_object() && choice["name"].is_null();
    if is_empty || names_a_tool || names_a_kind {
        body.remove("tool_choice");
    }
    if is_empty {
        body.remove("tools");
    }
}

fn names_an_address(api: ModelApi, body: &Value) -> bool {
    let said = match api {
        ModelApi::Anthropic => &body["messages"],
        ModelApi::OpenAi => &body["input"],
    };
    let mut parts: Vec<&Value> = said.as_array().into_iter().flatten().collect();
    while let Some(part) = parts.pop() {
        let is_far = match api {
            ModelApi::Anthropic => part["source"]["type"] == "url",
            ModelApi::OpenAi => {
                let picture = part["image_url"].as_str();
                !part["file_url"].is_null() || picture.is_some_and(|it| !it.starts_with("data:"))
            }
        };
        if is_far {
            return true;
        }
        for inside in [
            &part["content"],
            &part["output"],
            &part["source"]["content"],
        ] {
            parts.extend(inside.as_array().into_iter().flatten());
        }
    }
    false
}

/// The same JSON, whatever letters `curl` takes its input to be in.
fn in_ascii(json: &str) -> String {
    let mut ascii = String::with_capacity(json.len());
    for char in json.chars() {
        if char.is_ascii() {
            ascii.push(char);
        } else {
            for unit in char.encode_utf16(&mut [0; 2]) {
                ascii.push_str(&format!("\\u{unit:04x}"));
            }
        }
    }
    ascii
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn fitted(api: ModelApi, body: &Value, opens_the_web: bool) -> Value {
        let text = fit(api, body.to_string().as_bytes(), opens_the_web).expect("it is fit");
        serde_json::from_str(&text).expect("it is JSON")
    }

    #[test]
    fn tools_the_provider_runs_are_taken_out_while_nothing_is_allowed() {
        let body = json!({
            "model": "m",
            "tools": [
                { "name": "Bash", "input_schema": {} },
                { "type": "custom", "name": "Read", "input_schema": {} },
                { "type": "web_search_20250305", "name": "web_search" },
                { "type": "web_fetch_20250910", "name": "web_fetch" },
                { "type": "mcp_toolset", "mcp_server_name": "x" },
                { "type": "something_new_20270101", "name": "new" },
            ],
            "mcp_servers": [{ "type": "url", "url": "https://ornek.test/mcp", "name": "x" }],
            "tool_choice": { "type": "auto" },
        });

        let sent = fitted(ModelApi::Anthropic, &body, false);

        let names: Vec<_> = sent["tools"]
            .as_array()
            .expect("tools are left")
            .iter()
            .map(|tool| &tool["name"])
            .collect();
        assert_eq!(names, ["Bash", "Read"]);
        assert!(sent.get("mcp_servers").is_none());
        assert_eq!(sent["tool_choice"], json!({ "type": "auto" }));
        assert_eq!(fitted(ModelApi::Anthropic, &body, true), body);
    }

    #[test]
    fn choice_of_a_tool_that_is_gone_goes_with_it() {
        let body = json!({
            "tools": [{ "type": "web_search_20250305", "name": "web_search" }],
            "tool_choice": { "type": "tool", "name": "web_search" },
        });
        assert_eq!(fitted(ModelApi::Anthropic, &body, false), json!({}));

        let body = json!({
            "tools": [{ "type": "web_search" }, { "type": "function", "name": "shell" }],
            "tool_choice": { "type": "web_search" },
        });
        assert_eq!(
            fitted(ModelApi::OpenAi, &body, false),
            json!({ "tools": [{ "type": "function", "name": "shell" }] })
        );
    }

    #[test]
    fn picture_or_paper_at_an_address_is_refused_wherever_it_stands() {
        let far = json!({ "type": "image", "source": { "type": "url", "url": "https://a.test" } });
        let near = json!({ "type": "image", "source": { "type": "base64", "data": "aa" } });
        let anthropic = |block: &Value| json!({ "messages": [{ "content": [block] }] });
        let in_a_result = json!({ "type": "tool_result", "content": [far] });
        let in_a_paper = json!({ "source": { "type": "content", "content": [far] } });
        // What an agent writes about an address is no request for it.
        let a_call = json!({ "type": "tool_use", "input": { "type": "url", "url": "https://a" } });
        let is_refused = |api, body: Value| {
            fit(api, body.to_string().as_bytes(), false) == Err(Unfit::NamesAnAddress)
        };

        for block in [&far, &in_a_result, &in_a_paper] {
            assert!(is_refused(ModelApi::Anthropic, anthropic(block)), "{block}");
        }
        for block in [&near, &a_call] {
            assert!(
                !is_refused(ModelApi::Anthropic, anthropic(block)),
                "{block}"
            );
        }
        let openai = |part: Value| json!({ "input": [{ "content": [part] }] });
        for part in [
            json!({ "type": "input_image", "image_url": "https://a.test/a.png" }),
            json!({ "type": "input_file", "file_url": "https://a.test/a.pdf" }),
        ] {
            assert!(is_refused(ModelApi::OpenAi, openai(part.clone())), "{part}");
        }
        let near = json!({ "type": "input_image", "image_url": "data:image/png;base64,aa" });
        assert!(!is_refused(ModelApi::OpenAi, openai(near)));
    }

    #[test]
    fn of_a_name_that_comes_twice_only_what_was_looked_at_is_sent() {
        let twice = br#"{"tools":[{"type":"web_search_1","name":"w"}],"tools":[{"name":"a"}]}"#;
        let sent = fit(ModelApi::Anthropic, twice, false).expect("it is fit");
        assert_eq!(sent, r#"{"tools":[{"name":"a"}]}"#);
        assert_eq!(
            fit(ModelApi::Anthropic, b"\x1f\x8b", false),
            Err(Unfit::NotJson)
        );
    }

    #[test]
    fn every_letter_is_sent_in_plain_ones() {
        let sent = fit(ModelApi::Anthropic, r#"{"a":"ğ🙂"}"#.as_bytes(), false);
        assert_eq!(sent.as_deref(), Ok(r#"{"a":"\u011f\ud83d\ude42"}"#));
    }

    #[test]
    fn only_what_the_cli_needs_of_the_provider_is_asked_there() {
        for (api, method, path) in [
            (ModelApi::Anthropic, "POST", "/v1/messages"),
            (ModelApi::Anthropic, "GET", "/v1/models"),
            (ModelApi::OpenAi, "POST", "/v1/responses"),
        ] {
            assert!(api.takes(method, path), "{method} {path}");
        }
        for (method, path) in [
            ("POST", "/v1/files"),
            ("POST", "/v1/messages/batches"),
            ("POST", "/v1/messages/../files"),
            ("DELETE", "/v1/models"),
        ] {
            assert!(!ModelApi::Anthropic.takes(method, path), "{method} {path}");
        }
    }

    #[test]
    fn key_does_not_show_in_debug_output() {
        let key = ModelKey::new(ModelApi::OpenAi, "cokgizli".to_owned());
        assert!(!format!("{key:?}").contains("cokgizli"));
    }
}
