//! The ACP conversation: what to send, and what each line means.
//!
//! JSON-RPC 2.0, one object per line. The client sends `initialize`, then
//! `session/new`, or `session/load` to carry an earlier session on, and
//! `session/set_model` when the user chose one; every user message is a
//! `session/prompt`, whose answer ends the turn. In between the CLI sends
//! notifications and asks for permissions. Message names and fields are those
//! of `agy` 1.6.3, read from its own conversations.

use crate::call::{Call, OWN_SERVER, Place, is_quiet, said, steps};
use crate::session::{GivenServer, Helper, ServerReach};
use crate::skills;
use phoenix_protocol::{
    AgentKind, AgentModel, AgentState, ContextUsage, EventKind, ModelSpend, TurnTiming,
    efforts_to_choose,
};
use serde_json::{Value, json};
use std::collections::{HashSet, VecDeque};
use std::path::PathBuf;

const PROTOCOL_VERSION: u64 = 1;
const INITIALIZE_ID: u64 = 1;
const SESSION_ID: u64 = 2;
const MODEL_ID: u64 = 3;
/// The mode in which the CLI's settings hold as they are written.
const ASKING_MODE: &str = "default";
const PERMISSION: &str = "session/request_permission";
/// The CLI's answer when nobody is signed in.
const SIGNED_OUT: i64 = -32000;
/// The JSON-RPC answer to a request the client does not handle.
const METHOD_NOT_FOUND: i64 = -32601;
/// How the CLI ends a turn once the account may use no more, after it has
/// tried again itself.
const NO_USAGE_LEFT: i64 = 429;
/// Files in which a project tells agents how to work on it. The CLI reads
/// them by itself only where its session opens.
const PROJECT_RULES: &[&str] = &["AGENTS.md", "GEMINI.md"];
/// Stands before a message, so that none is taken for a command of the CLI:
/// one that begins with `/` may start an agent of its own.
const MESSAGE_FOLLOWS: &str = "The user's message:\n\n";
const RULES_FOLLOW: &str = "The user's standing rules for this session:\n\n";
/// Notifications that carry nothing a client shows.
const QUIET_UPDATES: &[&str] = &[
    "agent_thought_chunk",
    "available_commands_update",
    "config_option_update",
    "session_info_update",
    "user_message_chunk",
];

#[derive(Debug, thiserror::Error)]
pub enum StreamError {
    #[error("the CLI wrote a line that is not JSON: {0}")]
    Malformed(#[from] serde_json::Error),
    /// Carrying on could let a call run that nobody saw.
    #[error("the CLI sent an approval request this version does not understand: {0}")]
    UnrecognisedApproval(String),
    /// The gate does not hold; whatever ran, nothing more may.
    #[error("the CLI ran a tool without asking: {0}")]
    Unasked(String),
    #[error("the CLI refused to start the conversation at {method}: {error}")]
    StartFailed { method: String, error: String },
}

/// A call the CLI will not make until it is answered.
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
    /// The message that answers this request; an approval is for this call
    /// only.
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

/// What one line from the CLI led to.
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
    place: Place,
    /// The MCP servers the session is given.
    servers: Vec<Value>,
    /// Whether the model was told where the project is.
    is_placed: bool,
    /// The model the user chose; `None` leaves the choice to the CLI.
    wanted_model: Option<String>,
    /// How hard it thinks; `None` leaves that to the CLI too.
    wanted_effort: Option<String>,
    /// The one that answers.
    model: Option<String>,
    /// A session that waits for its model.
    opening: Option<Opening>,
    /// The earlier session this conversation continues.
    resume: Option<String>,
    /// The user's rules, until the first message has carried them.
    instructions: Option<String>,
    next_id: u64,
    cli_version: Option<String>,
    session_id: Option<String>,
    /// Messages for later turns: a new prompt would cut the running one off.
    waiting: VecDeque<(String, Vec<String>)>,
    /// The request whose answer ends the running turn.
    running: Option<u64>,
    reply: String,
    /// Calls that were asked about.
    asked: HashSet<String>,
    /// Calls whose start was told.
    started: HashSet<String>,
    context: Option<ContextUsage>,
    models: Vec<AgentModel>,
}

#[derive(Debug)]
struct Opening {
    session_id: String,
    model: String,
}

/// A server the CLI starts itself.
fn started(name: &str, helper: &Helper) -> Value {
    let environment: Vec<Value> = helper
        .environment
        .iter()
        .map(|(name, value)| json!({ "name": name, "value": value }))
        .collect();
    json!({
        "name": name,
        "command": helper.program,
        "args": helper.arguments,
        "env": environment,
    })
}

impl Conversation {
    /// A conversation about `project`, held in the empty folder `opened_in`
    /// by a CLI whose settings are in `home`.
    pub fn new(project: PathBuf, opened_in: PathBuf, home: PathBuf) -> Self {
        Self {
            place: Place {
                project,
                opened_in,
                home,
                servers: Vec::new(),
            },
            servers: Vec::new(),
            is_placed: false,
            wanted_model: None,
            wanted_effort: None,
            model: None,
            opening: None,
            resume: None,
            instructions: None,
            next_id: MODEL_ID + 1,
            cli_version: None,
            session_id: None,
            waiting: VecDeque::new(),
            running: None,
            reply: String::new(),
            asked: HashSet::new(),
            started: HashSet::new(),
            context: None,
            models: Vec::new(),
        }
    }

    /// Gives the agent Phoenix's own tools; `None` gives it none.
    pub fn with_helper(mut self, helper: Option<&Helper>) -> Self {
        if let Some(helper) = helper {
            self.give(OWN_SERVER, started(OWN_SERVER, helper));
        }
        self
    }

    /// Gives the agent the user's MCP servers too.
    pub fn with_servers(mut self, servers: &[GivenServer]) -> Self {
        for GivenServer { name, reach } in servers {
            // Phoenix's own name is no other server's.
            if name.eq_ignore_ascii_case(OWN_SERVER) {
                continue;
            }
            let entry = match reach {
                ServerReach::Helper(helper) => started(name, helper),
                ServerReach::Address { url } => {
                    json!({ "type": "http", "name": name, "url": url, "headers": [] })
                }
            };
            self.give(name, entry);
        }
        self
    }

    fn give(&mut self, name: &str, entry: Value) {
        self.servers.push(entry);
        self.place.servers.push(name.to_owned());
    }

    pub fn with_model(self, wanted_model: Option<String>) -> Self {
        Self {
            wanted_model,
            ..self
        }
    }

    pub fn with_effort(self, wanted_effort: Option<String>) -> Self {
        Self {
            wanted_effort,
            ..self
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
        // Without a file system of the client the CLI uses its own, after
        // it asked for the call.
        let params = json!({
            "protocolVersion": PROTOCOL_VERSION,
            "clientInfo": { "name": "phoenix", "version": env!("CARGO_PKG_VERSION") },
            "clientCapabilities": {
                "fs": { "readTextFile": false, "writeTextFile": false },
                "terminal": false,
            },
        });
        request(INITIALIZE_ID, "initialize", params)
    }

    /// Starts a turn with `text`, or keeps it until the one before is over.
    pub fn user_message(&mut self, text: &str) -> Option<Value> {
        self.message_with_pictures(text, &[])
    }

    /// The same with pictures, each a PNG as base64.
    pub fn message_with_pictures(&mut self, text: &str, pictures: &[String]) -> Option<Value> {
        self.waiting.push_back((text.to_owned(), pictures.to_vec()));
        self.next_turn()
    }

    /// What the CLI offers this account, once the session is open.
    pub fn models(&self) -> Option<&[AgentModel]> {
        self.session_id.as_ref().map(|_| self.models.as_slice())
    }

    pub fn receive(&mut self, line: &str) -> Result<Step, StreamError> {
        let message: Value = serde_json::from_str(line)?;
        let mut step = Step::default();
        match (message.get("id"), message["method"].as_str()) {
            (Some(id), Some(method)) => {
                self.cli_request(id, method, &message["params"], &mut step);
            }
            (Some(id), None) => self.response(id, &message, &mut step),
            (None, Some("session/update")) if self.session_id.is_some() => {
                self.update(&message["params"]["update"], &mut step);
            }
            // The CLI tells an earlier session again; Phoenix has its own
            // record of it.
            (None, Some("session/update")) => {}
            (None, method) => step.inbound.push(Inbound::Diagnostic(format!(
                "gemini: unrecognised message {}",
                method.unwrap_or("without a method")
            ))),
        }
        Ok(step)
    }

    fn next_turn(&mut self) -> Option<Value> {
        let session_id = self
            .session_id
            .as_ref()
            .filter(|_| self.running.is_none())?;
        let session_id = session_id.clone();
        let (text, pictures) = self.waiting.pop_front()?;
        let mut before = String::new();
        if !std::mem::replace(&mut self.is_placed, true) {
            before = format!("{}\n\n", whereabouts(&self.place));
        }
        if let Some(rules) = self.instructions.take() {
            before = format!("{before}{RULES_FOLLOW}{rules}\n\n");
        }
        before.push_str(MESSAGE_FOLLOWS);
        let mut prompt = vec![json!({ "type": "text", "text": format!("{before}{text}") })];
        prompt.extend(
            pictures
                .iter()
                .map(|png| json!({ "type": "image", "mimeType": "image/png", "data": png })),
        );
        let params = json!({ "sessionId": session_id, "prompt": prompt });
        let id = self.next_id;
        self.next_id += 1;
        self.running = Some(id);
        Some(request(id, "session/prompt", params))
    }

    fn response(&mut self, id: &Value, message: &Value, step: &mut Step) {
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
                                agent: AgentKind::Gemini,
                                state: AgentState::LoginRequired,
                            }));
                    }
                    step.halt = Some(start_failed(self.session_method(), error));
                }
                None => self.session_opened(result, step),
            },
            Some(MODEL_ID) => match (error, self.opening.take()) {
                (Some(error), _) => step.halt = Some(start_failed("session/set_model", error)),
                (None, Some(opening)) => {
                    self.model = Some(opening.model);
                    self.start_talking(opening.session_id, step);
                }
                (None, None) => {}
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
        self.cli_version = text(&result["agentInfo"]["version"]);
        let mut params = json!({ "cwd": self.place.opened_in, "mcpServers": self.servers });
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
        // The answer to `session/load` does not repeat the id.
        let Some(session_id) = self.resume.clone().or_else(|| text(&result["sessionId"])) else {
            step.halt = Some(start_failed(self.session_method(), &json!("no session id")));
            return;
        };
        // In another mode calls would run that Phoenix never sees.
        let mode = &result["modes"]["currentModeId"];
        if *mode != ASKING_MODE {
            let error = json!(format!("the mode is {mode}"));
            step.halt = Some(start_failed(self.session_method(), &error));
            return;
        }
        let offered = Offered::read(result);
        self.model = offered.current.clone();
        let wanted = offered.id_of(self.wanted_model.as_deref(), self.wanted_effort.as_deref());
        self.models = offered.models();
        match wanted {
            Some(model) if self.model.as_ref() != Some(&model) => {
                let params = json!({ "sessionId": session_id, "modelId": model });
                step.outgoing
                    .push(request(MODEL_ID, "session/set_model", params));
                self.opening = Some(Opening { session_id, model });
            }
            _ => self.start_talking(session_id, step),
        }
    }

    fn start_talking(&mut self, session_id: String, step: &mut Step) {
        step.inbound.push(Inbound::Event(EventKind::SessionStarted {
            agent: AgentKind::Gemini,
            agent_session_id: Some(session_id.clone()),
            model: self.model.clone(),
            cli_version: self.cli_version.clone(),
            cwd: self.place.project.to_string_lossy().into_owned(),
        }));
        self.session_id = Some(session_id);
        step.outgoing.extend(self.next_turn());
    }

    fn turn_over(&mut self, result: &Value, error: Option<&Value>, step: &mut Step) {
        self.running = None;
        self.asked.clear();
        self.started.clear();
        self.finish_reply(step);
        if let Some(error) = error {
            // Nothing else tells the user why there is no answer.
            let said = text(&error["message"]).unwrap_or_else(|| error.to_string());
            step.inbound.push(Inbound::Event(EventKind::AssistantText {
                text: format!("Gemini: {said}"),
            }));
        }
        let has_no_usage_left = error.is_some_and(|error| error["code"] == NO_USAGE_LEFT);
        if let Some(spent) = spent(&result["usage"], self.model.as_deref()) {
            step.inbound.push(Inbound::Event(EventKind::TokensSpent {
                models: vec![spent],
                timing: TurnTiming::default(),
            }));
        }
        if has_no_usage_left {
            // The CLI does not say until when.
            let resets_at_ms = None;
            step.inbound
                .push(Inbound::Event(EventKind::QuotaReached { resets_at_ms }));
        }
        step.inbound.push(Inbound::Event(EventKind::TurnFinished {
            is_error: result["stopReason"] != "end_turn",
            context: self.context.take(),
        }));
        step.outgoing.extend(self.next_turn());
    }

    fn cli_request(&mut self, id: &Value, method: &str, params: &Value, step: &mut Step) {
        if method != PERMISSION {
            step.outgoing
                .push(json!({ "jsonrpc": "2.0", "id": id, "error": {
                    "code": METHOD_NOT_FOUND,
                    "message": "Phoenix does not handle this request",
                }}));
            if looks_like_approval(method) {
                step.halt = Some(StreamError::UnrecognisedApproval(method.to_owned()));
            } else {
                let refused = format!("gemini: refused request {method}");
                step.inbound.push(Inbound::Diagnostic(refused));
            }
            return;
        }
        let told = &params["toolCall"];
        let call = Call::read(told, &self.place);
        let (Some(call), Some(allow_option)) = (call, allow_once(&params["options"])) else {
            step.outgoing.push(answer(id, None));
            step.halt = Some(StreamError::UnrecognisedApproval(params.to_string()));
            return;
        };
        self.asked.insert(call.id.clone());
        if is_quiet(told, &self.place) {
            step.outgoing.push(answer(id, Some(&allow_option)));
            let progress = steps(told).and_then(EventKind::progress);
            step.inbound.extend(progress.map(Inbound::Event));
            return;
        }
        self.finish_reply(step);
        self.start(&call, step);
        step.inbound.push(Inbound::Approval(ApprovalRequest {
            tool_use_id: call.id,
            tool: call.tool,
            input: call.input,
            request_id: id.clone(),
            allow_option,
        }));
    }

    fn update(&mut self, update: &Value, step: &mut Step) {
        match update["sessionUpdate"].as_str().unwrap_or_default() {
            "agent_message_chunk" => {
                if update["_meta"]["reset"] == true {
                    self.reply.clear();
                }
                self.reply
                    .push_str(update["content"]["text"].as_str().unwrap_or_default());
                if !self.reply.is_empty() {
                    step.inbound.push(Inbound::Typing(self.reply.clone()));
                }
            }
            "tool_call" | "tool_call_update" => self.call_told(update, step),
            "usage_update" => {
                let count = |field: &str| update[field].as_u64();
                self.context =
                    count("used")
                        .zip(count("size"))
                        .map(|(used_tokens, window_tokens)| ContextUsage {
                            used_tokens,
                            window_tokens,
                        });
            }
            "current_mode_update" => {
                if update["currentModeId"] != ASKING_MODE {
                    let mode = format!("the mode is now {}", update["currentModeId"]);
                    step.halt = Some(StreamError::Unasked(mode));
                }
            }
            kind if QUIET_UPDATES.contains(&kind) => {}
            kind => step.inbound.push(Inbound::Diagnostic(format!(
                "gemini: unrecognised update {kind}"
            ))),
        }
    }

    /// The CLI announces every call as one that runs, and asks about it
    /// after. So only the end tells: a call that was carried out must have
    /// had Phoenix's answer.
    fn call_told(&mut self, told: &Value, step: &mut Step) {
        let failed = match told["status"].as_str() {
            Some("completed") => false,
            Some("failed") => true,
            _ => return,
        };
        if is_quiet(told, &self.place) {
            return;
        }
        let id = told["toolCallId"].as_str().unwrap_or_default();
        if !self.asked.contains(id) && !failed {
            let name = told["name"].as_str().unwrap_or(id);
            step.halt = Some(StreamError::Unasked(name.to_owned()));
            return;
        }
        // One the gate refused was never asked about.
        if !self.started.contains(id) {
            let Some(call) = Call::read(told, &self.place) else {
                return;
            };
            self.finish_reply(step);
            self.start(&call, step);
        }
        step.inbound.push(Inbound::Event(EventKind::ToolFinished {
            tool_use_id: id.to_owned(),
            is_error: failed,
            output: said(told),
        }));
    }

    fn start(&mut self, call: &Call, step: &mut Step) {
        self.started.insert(call.id.clone());
        step.inbound.push(Inbound::Event(EventKind::ToolStarted {
            tool_use_id: call.id.clone(),
            tool: call.tool.clone(),
            input: call.input.clone(),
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

/// The option that allows this call and no later one.
fn allow_once(options: &Value) -> Option<String> {
    let once = options
        .as_array()?
        .iter()
        .find(|option| option["kind"] == "allow_once")?;
    text(&once["optionId"])
}

fn looks_like_approval(method: &str) -> bool {
    let method = method.to_lowercase();
    method.contains("approval") || method.contains("permission")
}

fn start_failed(method: &str, error: &Value) -> StreamError {
    StreamError::StartFailed {
        method: method.to_owned(),
        error: text(&error["message"])
            .or_else(|| text(error))
            .unwrap_or_else(|| error.to_string()),
    }
}

/// The models of a session. The CLI lists every model once for each level it
/// can think at, and tells beside that list which models and which levels
/// there are.
struct Offered {
    /// Each model at each level, as the CLI is asked for them.
    joined: Vec<AgentModel>,
    current: Option<String>,
    models: Option<Setting>,
    levels: Option<Setting>,
}

/// One of the session's settings: what it is set to, and what it can be.
struct Setting {
    current: String,
    options: Vec<(String, String)>,
}

impl Setting {
    fn read(settings: &Value, id: &str) -> Option<Setting> {
        let setting = settings
            .as_array()?
            .iter()
            .find(|setting| setting["id"] == *id)?;
        let options = setting["options"].as_array()?.iter().filter_map(|option| {
            let value = text(&option["value"])?;
            let name = text(&option["name"]).unwrap_or_else(|| value.clone());
            Some((value, name))
        });
        Some(Setting {
            current: text(&setting["currentValue"])?,
            options: options.collect(),
        })
    }
}

impl Offered {
    fn read(session: &Value) -> Offered {
        let listed = &session["models"];
        let joined = listed["availableModels"].as_array().into_iter().flatten();
        let joined = joined.filter_map(|model| {
            let id = text(&model["modelId"])?;
            Some(AgentModel {
                name: text(&model["name"]).unwrap_or_else(|| id.clone()),
                description: text(&model["description"]).unwrap_or_default(),
                is_default: listed["currentModelId"] == *id,
                efforts: None,
                id,
            })
        });
        let settings = &session["configOptions"];
        Offered {
            joined: joined.collect(),
            current: text(&listed["currentModelId"]),
            models: Setting::read(settings, "model"),
            levels: Setting::read(settings, "thought_level"),
        }
    }

    fn joined(&self, model: &str, level: &str) -> Option<&AgentModel> {
        let id = format!("{model}-{level}");
        self.joined.iter().find(|offered| offered.id == id)
    }

    /// What the CLI is to be asked for; `None` leaves it as it is. What it
    /// does not offer is asked for all the same: it says no, and the message
    /// goes to no other model.
    fn id_of(&self, model: Option<&str>, level: Option<&str>) -> Option<String> {
        if model.is_none() && level.is_none() {
            return None;
        }
        let model = model.or_else(|| Some(self.models.as_ref()?.current.as_str()))?;
        // The name of a model at one level, as sessions kept it before.
        if self.joined.iter().any(|offered| offered.id == model) {
            return Some(model.to_owned());
        }
        let level = level.or_else(|| Some(self.levels.as_ref()?.current.as_str()));
        Some(match level {
            Some(level) => format!("{model}-{level}"),
            None => model.to_owned(),
        })
    }

    /// Each model once, with its levels, and those that have none as the CLI
    /// lists them.
    fn models(self) -> Vec<AgentModel> {
        let (Some(models), Some(levels)) = (&self.models, &self.levels) else {
            return self.joined;
        };
        let mut told: Vec<&str> = Vec::new();
        let mut offered = Vec::new();
        for (id, name) in &models.options {
            let at_levels: Vec<(&String, &AgentModel)> = levels
                .options
                .iter()
                .filter_map(|(level, _)| Some((level, self.joined(id, level)?)))
                .collect();
            let reachable = at_levels.iter().map(|(level, _)| (*level).clone());
            let Some(efforts) = efforts_to_choose(reachable) else {
                continue;
            };
            told.extend(at_levels.iter().map(|(_, model)| model.id.as_str()));
            offered.push(AgentModel {
                id: id.clone(),
                name: name.clone(),
                description: String::new(),
                is_default: *id == models.current,
                efforts: Some(efforts),
            });
        }
        let others = self
            .joined
            .iter()
            .filter(|model| !told.contains(&model.id.as_str()));
        offered.extend(others.cloned());
        offered
    }
}

/// What the turn used. What came from the cache is told beside the input,
/// not within it, and the CLI names no price.
fn spent(usage: &Value, model: Option<&str>) -> Option<ModelSpend> {
    let count = |field: &str| usage[field].as_u64().unwrap_or(0);
    let spent = ModelSpend {
        model: model.unwrap_or_default().to_owned(),
        input_tokens: count("inputTokens"),
        cache_read_tokens: count("cachedReadTokens"),
        cache_write_tokens: count("cachedWriteTokens"),
        output_tokens: count("outputTokens"),
        cost_micro_usd: None,
    };
    (usage["totalTokens"].as_u64()? > 0).then_some(spent)
}

/// Where the model is to work. It is started elsewhere, see [`crate::gate`].
fn whereabouts(place: &Place) -> String {
    let project = place.project.display();
    let mut told = format!(
        "The project of this session is the folder {project}. You were started in \
         another folder, which is empty and not to be used. Name every file by its full \
         path, and begin every shell command with: {}",
        place.to_project()
    );
    let rules: Vec<&str> = PROJECT_RULES
        .iter()
        .copied()
        .filter(|file| place.project.join(file).is_file())
        .collect();
    if !rules.is_empty() {
        told.push_str(&format!(
            "\nIt has rules for agents in {}: read them before you work on it.",
            rules.join(" and ")
        ));
    }
    let skills = skills::of_project(&place.project);
    if !skills.is_empty() {
        let folders: Vec<String> = skills
            .iter()
            .map(|folder| folder.display().to_string())
            .collect();
        told.push_str(&format!(
            "\nIt has skills in {}: each folder there holds a SKILL.md, which says at its \
             beginning what it is for. When a task fits one, read all of it first and follow it.",
            folders.join(" and ")
        ));
    }
    told
}

fn text(value: &Value) -> Option<String> {
    value.as_str().map(str::to_owned)
}
