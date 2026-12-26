//! The conversation: what to send, and what each line means.
//!
//! JSON-RPC 2.0, one object per line. The client sends `initialize`, then
//! `session/new`, or `session/load` to carry an earlier session on; every
//! user message is a `session/prompt`, whose answer ends the turn. In between
//! the agent sends notifications and asks for permissions.

use phoenix_protocol::{AgentKind, AgentState, EventKind, ProgressStep, StepState};
use serde_json::{Map, Value, json};
use std::collections::{HashMap, VecDeque};
use std::path::PathBuf;

const PROTOCOL_VERSION: u64 = 1;
const INITIALIZE_ID: u64 = 1;
const SESSION_ID: u64 = 2;
const PERMISSION: &str = "session/request_permission";
/// The agent's answer when its user has not signed in.
const SIGNED_OUT: i64 = -32000;
/// The JSON-RPC answer to a request the client does not handle.
const METHOD_NOT_FOUND: i64 = -32601;
const SHELL_TOOL: &str = if cfg!(windows) { "PowerShell" } else { "Bash" };
const RULES_FOLLOW: &str = "The user's standing rules for this session:\n\n";
const MESSAGE_FOLLOWS: &str = "\n\nThe user's message:\n\n";
/// Said to the agent, so that it can say so to the user.
const PICTURES_LEFT_OUT: &str = "(The user sent pictures with this message. You take none, so \
                                 they were left out.)";
/// Notifications that carry nothing a client shows.
const QUIET_UPDATES: &[&str] = &[
    "agent_thought_chunk",
    "available_commands_update",
    "config_option_update",
    "current_mode_update",
    "session_info_update",
    "usage_update",
    "user_message_chunk",
];

#[derive(Debug, thiserror::Error)]
pub enum StreamError {
    #[error("the agent wrote a line that is not JSON: {0}")]
    Malformed(#[from] serde_json::Error),
    #[error("the agent asked for an approval this version does not understand: {0}")]
    UnrecognisedApproval(String),
    #[error("the agent refused to start the conversation at {method}: {error}")]
    StartFailed { method: String, error: String },
    #[error("the agent cannot go on with an earlier conversation")]
    CannotGoOn,
}

/// A call the agent waits with until it is answered.
#[derive(Debug, Clone, PartialEq)]
pub struct ApprovalRequest {
    /// The call, as in its tool events.
    pub tool_use_id: String,
    pub tool: String,
    /// The same as the call's `ToolStarted` input.
    pub input: Value,
    request_id: Value,
    allow_option: String,
}

impl ApprovalRequest {
    /// The message that answers this request; a yes is for this call only.
    pub fn reply(&self, allow: bool) -> Value {
        answer(&self.request_id, allow.then_some(&self.allow_option))
    }
}

#[derive(Debug)]
pub enum Inbound {
    Event(EventKind),
    /// All of the reply so far.
    Typing(String),
    Approval(ApprovalRequest),
    /// A message this version does not know, for the journal.
    Diagnostic(String),
}

/// What one line from the agent led to.
#[derive(Debug, Default)]
pub struct Step {
    pub inbound: Vec<Inbound>,
    /// Messages to send back, in order.
    pub outgoing: Vec<Value>,
    /// Set when the session must stop; sent after `outgoing`.
    pub halt: Option<StreamError>,
}

/// One conversation; keeps what later lines refer back to.
#[derive(Debug)]
pub struct Conversation {
    /// What the user chose: the plugin that brought the agent.
    model: String,
    project: PathBuf,
    /// The earlier session this conversation continues.
    resume: Option<String>,
    /// The user's rules, until the first message has carried them.
    instructions: Option<String>,
    next_id: u64,
    version: Option<String>,
    takes_pictures: bool,
    session_id: Option<String>,
    /// Messages for later turns.
    waiting: VecDeque<(String, Vec<String>)>,
    /// The request whose answer ends the running turn.
    running: Option<u64>,
    reply: String,
    /// What was told of each call of the turn so far, and whether its start
    /// was passed on.
    calls: HashMap<String, (Map<String, Value>, bool)>,
}

impl Conversation {
    pub fn new(model: String, project: PathBuf) -> Self {
        Self {
            model,
            project,
            resume: None,
            instructions: None,
            next_id: SESSION_ID + 1,
            version: None,
            takes_pictures: false,
            session_id: None,
            waiting: VecDeque::new(),
            running: None,
            reply: String::new(),
            calls: HashMap::new(),
        }
    }

    /// Continues the session `resume`; `None` starts a new one.
    pub fn with_resume(self, resume: Option<String>) -> Self {
        Self { resume, ..self }
    }

    pub fn with_instructions(self, instructions: Option<String>) -> Self {
        Self {
            instructions,
            ..self
        }
    }

    /// The first message; the rest of the start follows its answer.
    pub fn opening(&self) -> Value {
        let params = json!({
            "protocolVersion": PROTOCOL_VERSION,
            "clientInfo": { "name": "phoenix", "version": env!("CARGO_PKG_VERSION") },
            // Phoenix reads, writes and runs nothing in the agent's place.
            "clientCapabilities": {
                "fs": { "readTextFile": false, "writeTextFile": false },
                "terminal": false,
            },
        });
        request(INITIALIZE_ID, "initialize", params)
    }

    /// Starts a turn, or keeps it until the one before is over. Each picture
    /// is a PNG as base64.
    pub fn message(&mut self, text: &str, pictures: &[String]) -> Option<Value> {
        self.waiting.push_back((text.to_owned(), pictures.to_vec()));
        self.next_turn()
    }

    pub fn receive(&mut self, line: &str) -> Result<Step, StreamError> {
        let message: Value = serde_json::from_str(line)?;
        let mut step = Step::default();
        match (message.get("id"), message["method"].as_str()) {
            (Some(id), Some(method)) => {
                self.asked(id, method, &message["params"], &mut step);
            }
            (Some(id), None) => self.answered(id, &message, &mut step),
            (None, Some("session/update")) if self.session_id.is_some() => {
                self.update(&message["params"]["update"], &mut step);
            }
            // An earlier session is told again; Phoenix has its own record.
            (None, Some("session/update")) => {}
            (None, method) => step.inbound.push(Inbound::Diagnostic(format!(
                "plugin agent: unrecognised message {}",
                method.unwrap_or("without a method")
            ))),
        }
        Ok(step)
    }

    fn next_turn(&mut self) -> Option<Value> {
        let session_id = self.session_id.clone().filter(|_| self.running.is_none())?;
        let (text, pictures) = self.waiting.pop_front()?;
        let text = match self.instructions.take() {
            Some(rules) => format!("{RULES_FOLLOW}{rules}{MESSAGE_FOLLOWS}{text}"),
            None => text,
        };
        let mut prompt = vec![json!({ "type": "text", "text": text })];
        if self.takes_pictures {
            prompt.extend(
                pictures
                    .iter()
                    .map(|png| json!({ "type": "image", "mimeType": "image/png", "data": png })),
            );
        } else if !pictures.is_empty() {
            prompt.push(json!({ "type": "text", "text": PICTURES_LEFT_OUT }));
        }
        let id = self.next_id;
        self.next_id += 1;
        self.running = Some(id);
        let params = json!({ "sessionId": session_id, "prompt": prompt });
        Some(request(id, "session/prompt", params))
    }

    fn answered(&mut self, id: &Value, message: &Value, step: &mut Step) {
        let (result, error) = (&message["result"], message.get("error"));
        match id.as_u64() {
            Some(INITIALIZE_ID) => match error {
                Some(error) => step.halt = Some(start_failed("initialize", error)),
                None => self.greeted(result, step),
            },
            Some(SESSION_ID) => match error {
                Some(error) => {
                    if error["code"] == SIGNED_OUT {
                        step.inbound
                            .push(Inbound::Event(EventKind::AgentStateChanged {
                                agent: AgentKind::Plugin,
                                state: AgentState::LoginRequired,
                            }));
                    }
                    step.halt = Some(start_failed(self.session_method(), error));
                }
                None => self.session_opened(result, step),
            },
            Some(id) if self.running == Some(id) => self.turn_over(result, error, step),
            _ => {}
        }
    }

    fn greeted(&mut self, result: &Value, step: &mut Step) {
        if result["protocolVersion"] != PROTOCOL_VERSION {
            let spoken = format!("it speaks version {}", result["protocolVersion"]);
            step.halt = Some(start_failed("initialize", &json!(spoken)));
            return;
        }
        let abilities = &result["agentCapabilities"];
        if self.resume.is_some() && abilities["loadSession"] != true {
            step.halt = Some(StreamError::CannotGoOn);
            return;
        }
        self.takes_pictures = abilities["promptCapabilities"]["image"] == true;
        self.version = text(&result["agentInfo"]["version"]);
        let mut params = json!({ "cwd": self.project, "mcpServers": [] });
        if let Some(resume) = &self.resume {
            params["sessionId"] = json!(resume);
        }
        step.outgoing
            .push(request(SESSION_ID, self.session_method(), params));
    }

    fn session_method(&self) -> &'static str {
        if self.resume.is_some() {
            "session/load"
        } else {
            "session/new"
        }
    }

    fn session_opened(&mut self, result: &Value, step: &mut Step) {
        // The answer to `session/load` need not repeat the id.
        let Some(session_id) = self.resume.clone().or_else(|| text(&result["sessionId"])) else {
            step.halt = Some(start_failed(self.session_method(), &json!("no session id")));
            return;
        };
        step.inbound.push(Inbound::Event(EventKind::SessionStarted {
            agent: AgentKind::Plugin,
            agent_session_id: Some(session_id.clone()),
            model: Some(self.model.clone()),
            cli_version: self.version.clone(),
            cwd: self.project.to_string_lossy().into_owned(),
        }));
        self.session_id = Some(session_id);
        step.outgoing.extend(self.next_turn());
    }

    fn turn_over(&mut self, result: &Value, error: Option<&Value>, step: &mut Step) {
        self.running = None;
        self.calls.clear();
        self.finish_reply(step);
        if let Some(error) = error {
            // Nothing else tells the user why there is no answer.
            let said = text(&error["message"]).unwrap_or_else(|| error.to_string());
            step.inbound
                .push(Inbound::Event(EventKind::AssistantText { text: said }));
        }
        step.inbound.push(Inbound::Event(EventKind::TurnFinished {
            is_error: result["stopReason"] != "end_turn",
            context: None,
        }));
        step.outgoing.extend(self.next_turn());
    }

    fn asked(&mut self, id: &Value, method: &str, params: &Value, step: &mut Step) {
        if method != PERMISSION {
            step.outgoing
                .push(json!({ "jsonrpc": "2.0", "id": id, "error": {
                    "code": METHOD_NOT_FOUND,
                    "message": "Phoenix does not handle this request",
                }}));
            let refused = format!("plugin agent: refused request {method}");
            step.inbound.push(Inbound::Diagnostic(refused));
            return;
        }
        let call = self.merged(&params["toolCall"]);
        let (Some((tool_use_id, tool, input)), Some(allow_option)) =
            (call, allow_once(&params["options"]))
        else {
            step.outgoing.push(answer(id, None));
            step.halt = Some(StreamError::UnrecognisedApproval(params.to_string()));
            return;
        };
        self.start(&tool_use_id, &tool, &input, step);
        step.inbound.push(Inbound::Approval(ApprovalRequest {
            tool_use_id,
            tool,
            input,
            request_id: id.clone(),
            allow_option,
        }));
    }

    fn update(&mut self, update: &Value, step: &mut Step) {
        match update["sessionUpdate"].as_str().unwrap_or_default() {
            "agent_message_chunk" => {
                self.reply
                    .push_str(update["content"]["text"].as_str().unwrap_or_default());
                if !self.reply.is_empty() {
                    step.inbound.push(Inbound::Typing(self.reply.clone()));
                }
            }
            "tool_call" | "tool_call_update" => self.call_told(update, step),
            "plan" => {
                let progress = steps(update).and_then(EventKind::progress);
                step.inbound.extend(progress.map(Inbound::Event));
            }
            kind if QUIET_UPDATES.contains(&kind) => {}
            kind => step.inbound.push(Inbound::Diagnostic(format!(
                "plugin agent: unrecognised update {kind}"
            ))),
        }
    }

    fn call_told(&mut self, told: &Value, step: &mut Step) {
        let Some((id, tool, input)) = self.merged(told) else {
            return;
        };
        let is_error = match told["status"].as_str() {
            Some("completed") => false,
            Some("failed") => true,
            // Its arguments may still be on their way.
            Some("in_progress") => return self.start(&id, &tool, &input, step),
            _ => return,
        };
        self.start(&id, &tool, &input, step);
        let output = self.calls.remove(&id).map(|(call, _)| said(&call));
        step.inbound.push(Inbound::Event(EventKind::ToolFinished {
            tool_use_id: id,
            is_error,
            output: output.unwrap_or_default(),
        }));
    }

    /// The call with everything that was told of it so far: a later message
    /// names only what has changed.
    fn merged(&mut self, told: &Value) -> Option<(String, String, Value)> {
        let id = text(&told["toolCallId"])?;
        let (call, _) = self.calls.entry(id.clone()).or_default();
        for (name, value) in told.as_object()? {
            if !value.is_null() {
                call.insert(name.clone(), value.clone());
            }
        }
        let (tool, input) = known(call);
        Some((id, tool, input))
    }

    fn start(&mut self, id: &str, tool: &str, input: &Value, step: &mut Step) {
        let is_told = self.calls.get_mut(id).map(|(_, is_told)| is_told);
        if is_told.is_none_or(|is_told| std::mem::replace(is_told, true)) {
            return;
        }
        self.finish_reply(step);
        step.inbound.push(Inbound::Event(EventKind::ToolStarted {
            tool_use_id: id.to_owned(),
            tool: tool.to_owned(),
            input: input.clone(),
        }));
    }

    fn finish_reply(&mut self, step: &mut Step) {
        let text = std::mem::take(&mut self.reply);
        if !text.trim().is_empty() {
            step.inbound
                .push(Inbound::Event(EventKind::AssistantText { text }));
        }
    }
}

/// The call in the names Phoenix's policy knows, where it can be read for
/// certain: a command, or changes to files with their old and new text. Any
/// other keeps the agent's word for it, which the policy asks about.
fn known(call: &Map<String, Value>) -> (String, Value) {
    let title = call.get("title").and_then(Value::as_str);
    let kind = call.get("kind").and_then(Value::as_str).unwrap_or("other");
    let arguments = call.get("rawInput").unwrap_or(&Value::Null);
    if kind == "execute"
        && let Some(command) = arguments["command"].as_str()
    {
        let input = json!({ "command": command, "description": title.unwrap_or_default() });
        return (SHELL_TOOL.to_owned(), input);
    }
    if let Some(input) = change(call) {
        return input;
    }
    let mut input = json!({ "title": title });
    if !arguments.is_null() {
        input["input"] = arguments.clone();
    }
    (format!("plugin:{kind}"), input)
}

/// A call that changes one file and nothing else.
fn change(call: &Map<String, Value>) -> Option<(String, Value)> {
    let parts = call.get("content")?.as_array()?;
    let [part] = &parts[..] else {
        return None;
    };
    if part["type"] != "diff" {
        return None;
    }
    let (path, new) = (part["path"].as_str()?, part["newText"].as_str()?);
    Some(match part["oldText"].as_str() {
        Some(old) => (
            "Edit".to_owned(),
            json!({ "file_path": path, "old_string": old, "new_string": new }),
        ),
        None => (
            "Write".to_owned(),
            json!({ "file_path": path, "content": new }),
        ),
    })
}

/// The agent's own list of what it is doing, whole.
fn steps(update: &Value) -> Option<Vec<ProgressStep>> {
    let entries = update["entries"].as_array()?;
    let step = |entry: &Value| {
        Some(ProgressStep {
            text: entry["content"].as_str()?.to_owned(),
            state: match entry["status"].as_str()? {
                "pending" => StepState::Pending,
                "in_progress" => StepState::Running,
                "completed" => StepState::Done,
                _ => return None,
            },
        })
    };
    entries.iter().map(step).collect()
}

/// What the tool said in words.
fn said(call: &Map<String, Value>) -> String {
    let parts = call.get("content").and_then(Value::as_array);
    let texts: Vec<&str> = parts
        .into_iter()
        .flatten()
        .filter_map(|part| part["content"]["text"].as_str())
        .collect();
    texts.join("\n")
}

/// The option that says yes to this one call. An agent that offers none can
/// only be told no.
fn allow_once(options: &Value) -> Option<String> {
    let options = options.as_array()?;
    let once = options.iter().find(|it| it["kind"] == "allow_once")?;
    text(&once["optionId"])
}

fn request(id: u64, method: &str, params: Value) -> Value {
    json!({ "jsonrpc": "2.0", "id": id, "method": method, "params": params })
}

fn answer(id: &Value, chosen: Option<&String>) -> Value {
    let outcome = match chosen {
        Some(option) => json!({ "outcome": "selected", "optionId": option }),
        None => json!({ "outcome": "cancelled" }),
    };
    json!({ "jsonrpc": "2.0", "id": id, "result": { "outcome": outcome } })
}

fn start_failed(method: &str, error: &Value) -> StreamError {
    let error = text(&error["message"]).unwrap_or_else(|| error.to_string());
    StreamError::StartFailed {
        method: method.to_owned(),
        error,
    }
}

fn text(value: &Value) -> Option<String> {
    value
        .as_str()
        .filter(|text| !text.trim().is_empty())
        .map(str::to_owned)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn receive(conversation: &mut Conversation, message: Value) -> Step {
        conversation
            .receive(&message.to_string())
            .expect("it is JSON")
    }

    fn greeting(abilities: Value) -> Value {
        json!({ "id": 1, "result": { "protocolVersion": 1, "agentCapabilities": abilities } })
    }

    fn opened() -> Conversation {
        let mut conversation = Conversation::new("ornek".to_owned(), PathBuf::from("/is"));
        let step = receive(&mut conversation, greeting(json!({})));
        assert_eq!(step.outgoing[0]["method"], "session/new");
        assert_eq!(step.outgoing[0]["params"]["mcpServers"], json!([]));
        let step = receive(
            &mut conversation,
            json!({ "id": 2, "result": { "sessionId": "a-1" } }),
        );
        let Inbound::Event(EventKind::SessionStarted { agent, model, .. }) = &step.inbound[0]
        else {
            panic!("the session has begun: {step:?}");
        };
        assert_eq!(
            (*agent, model.as_deref()),
            (AgentKind::Plugin, Some("ornek"))
        );
        conversation
    }

    fn update(conversation: &mut Conversation, update: Value) -> Vec<EventKind> {
        let step = receive(
            conversation,
            json!({ "method": "session/update", "params": { "update": update } }),
        );
        assert!(step.halt.is_none(), "{step:?}");
        let event = |inbound| match inbound {
            Inbound::Event(event) => Some(event),
            _ => None,
        };
        step.inbound.into_iter().filter_map(event).collect()
    }

    fn ask(conversation: &mut Conversation, call: Value) -> Step {
        let options = json!([
            { "optionId": "hep", "kind": "allow_always" },
            { "optionId": "bir", "kind": "allow_once" },
        ]);
        receive(
            conversation,
            json!({ "id": 40, "method": PERMISSION, "params": { "toolCall": call, "options": options } }),
        )
    }

    fn approval(step: Step) -> ApprovalRequest {
        let found = step.inbound.into_iter().find_map(|inbound| match inbound {
            Inbound::Approval(request) => Some(request),
            _ => None,
        });
        found.expect("it is asked about")
    }

    #[test]
    fn messages_wait_for_their_turn_and_the_first_carries_the_rules() {
        let mut conversation = opened().with_instructions(Some("kısa yaz".to_owned()));
        let first = conversation
            .message("bir", &["PNG".to_owned()])
            .expect("it goes out");
        let prompt = first["params"]["prompt"].as_array().expect("parts");
        assert_eq!(prompt[1]["text"], PICTURES_LEFT_OUT);
        let text = prompt[0]["text"].as_str().expect("words");
        assert!(text.contains("kısa yaz") && text.ends_with("bir"), "{text}");
        assert_eq!(conversation.message("/iki", &[]), None);

        update(
            &mut conversation,
            json!({ "sessionUpdate": "agent_message_chunk", "content": { "text": "tamam" } }),
        );
        let step = receive(
            &mut conversation,
            json!({ "id": first["id"], "result": { "stopReason": "end_turn" } }),
        );
        let [
            Inbound::Event(EventKind::AssistantText { text }),
            Inbound::Event(EventKind::TurnFinished {
                is_error: false, ..
            }),
        ] = &step.inbound[..]
        else {
            panic!("the reply and the end: {step:?}");
        };
        assert_eq!(text, "tamam");
        assert_eq!(step.outgoing[0]["params"]["prompt"][0]["text"], "/iki");
    }

    #[test]
    fn command_is_asked_about_as_it_runs_and_a_yes_is_for_once() {
        let mut conversation = opened();
        update(
            &mut conversation,
            json!({ "sessionUpdate": "tool_call", "toolCallId": "c", "status": "pending",
                "title": "Siler", "kind": "execute", "rawInput": { "command": "rm a" } }),
        );
        let request = approval(ask(&mut conversation, json!({ "toolCallId": "c" })));

        assert_eq!(request.tool, SHELL_TOOL);
        assert_eq!(request.input["command"], "rm a");
        let yes = &request.reply(true)["result"]["outcome"];
        assert_eq!(*yes, json!({ "outcome": "selected", "optionId": "bir" }));
        let no = &request.reply(false)["result"]["outcome"];
        assert_eq!(*no, json!({ "outcome": "cancelled" }));
    }

    #[test]
    fn what_cannot_be_read_for_certain_keeps_a_name_no_rule_knows() {
        for call in [
            json!({ "toolCallId": "c", "kind": "execute", "title": "x", "rawInput": { "argv": ["rm"] } }),
            json!({ "toolCallId": "c", "kind": "read", "title": "a.txt" }),
            json!({ "toolCallId": "c", "kind": "edit", "title": "x", "content": [
                { "type": "diff", "path": "a", "newText": "1" },
                { "type": "diff", "path": "b", "newText": "2" } ] }),
        ] {
            let request = approval(ask(&mut opened(), call));
            assert!(request.tool.starts_with("plugin:"), "{request:?}");
        }
        let one = json!({ "toolCallId": "c", "kind": "edit", "content": [
            { "type": "diff", "path": "a", "oldText": "1", "newText": "2" } ] });
        let request = approval(ask(&mut opened(), one));
        assert_eq!(request.tool, "Edit");
        assert_eq!(request.input["old_string"], "1");
    }

    #[test]
    fn approval_that_offers_no_single_yes_ends_the_session() {
        let mut conversation = opened();
        let step = receive(
            &mut conversation,
            json!({ "id": 40, "method": PERMISSION, "params": { "toolCall": { "toolCallId": "c" },
                "options": [{ "optionId": "hep", "kind": "allow_always" }] } }),
        );
        assert!(matches!(
            step.halt,
            Some(StreamError::UnrecognisedApproval(_))
        ));
        assert_eq!(
            step.outgoing[0]["result"]["outcome"]["outcome"],
            "cancelled"
        );
    }

    #[test]
    fn call_that_ran_unasked_is_shown_with_what_it_said() {
        let mut conversation = opened();
        let begun = update(
            &mut conversation,
            json!({ "sessionUpdate": "tool_call", "toolCallId": "c", "status": "in_progress",
                "title": "a.txt", "kind": "read" }),
        );
        assert!(matches!(&begun[..], [EventKind::ToolStarted { .. }]));
        let ended = update(
            &mut conversation,
            json!({ "sessionUpdate": "tool_call_update", "toolCallId": "c", "status": "completed",
                "content": [{ "type": "content", "content": { "type": "text", "text": "içi" } }] }),
        );
        let [EventKind::ToolFinished { output, .. }] = &ended[..] else {
            panic!("only its end is told: {ended:?}");
        };
        assert_eq!(output, "içi");
    }

    #[test]
    fn earlier_chat_goes_on_only_with_an_agent_that_can() {
        let earlier = || {
            Conversation::new("ornek".to_owned(), PathBuf::from("/is"))
                .with_resume(Some("a-1".to_owned()))
        };
        let step = receive(&mut earlier(), greeting(json!({})));
        assert!(matches!(step.halt, Some(StreamError::CannotGoOn)));
        let step = receive(&mut earlier(), greeting(json!({ "loadSession": true })));
        assert_eq!(step.outgoing[0]["method"], "session/load");
        assert_eq!(step.outgoing[0]["params"]["sessionId"], "a-1");
    }

    #[test]
    fn nothing_is_read_written_or_run_in_the_agents_place() {
        let mut conversation = opened();
        for method in ["fs/read_text_file", "fs/write_text_file", "terminal/create"] {
            let step = receive(
                &mut conversation,
                json!({ "id": 9, "method": method, "params": {} }),
            );
            assert_eq!(step.outgoing[0]["error"]["code"], METHOD_NOT_FOUND);
            assert!(step.halt.is_none());
        }
    }
}
