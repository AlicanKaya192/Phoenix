//! The app-server conversation: what to send, and what each line means.
//!
//! One JSON object per line, without a `jsonrpc` field. The client sends
//! `initialize`, then `initialized` and `config/read`, then `thread/start`, or
//! `thread/resume` to carry an earlier conversation on; every user message is
//! a `turn/start` on that thread. The server answers with notifications
//! and, for approvals, with requests of its own that wait for a decision.
//! Message names and fields are those of the recorded `codex-cli` 0.179.0
//! conversations; nothing else is assumed.

use crate::servers::{self, GivenServer, ReportedCall, Servers};
use phoenix_platform::GrowingText;
use phoenix_protocol::{
    AgentKind, ContextUsage, EventKind, ModelSpend, OWN_TOOL_PREFIX, ProgressStep, QuotaWindow,
    StepState, TurnTiming,
};
use serde_json::{Map, Value, json};
use std::collections::HashMap;
use std::path::PathBuf;

/// The tool names Phoenix uses for Codex's items, as Codex names them.
pub const COMMAND_TOOL: &str = "commandExecution";
pub const FILE_CHANGE_TOOL: &str = "fileChange";

const COMMAND_APPROVAL: &str = "item/commandExecution/requestApproval";
const FILE_CHANGE_APPROVAL: &str = "item/fileChange/requestApproval";
/// Codex's own list of what it is doing, whole. No recording holds one: its
/// fields are those of the schema `codex-cli` 0.179.0 writes of itself.
const PLAN_UPDATED: &str = "turn/plan/updated";
/// The next piece of a reply that is being written.
const REPLY_GROWS: &str = "item/agentMessage/delta";
/// The model calls a tool Phoenix gave it, and the item that shows the call.
const TOOL_CALL: &str = "item/tool/call";
const DYNAMIC_TOOL_ITEM: &str = "dynamicToolCall";
/// Messages that carry nothing a client shows.
const QUIET_METHODS: &[&str] = &[
    "account/updated",
    "item/commandExecution/outputDelta",
    "remoteControl/status/changed",
    "serverRequest/resolved",
    "skills/changed",
    "thread/compacted",
    "thread/started",
    "thread/status/changed",
    "turn/diff/updated",
    "turn/started",
];
/// Items that are not tool calls: shown through their own messages or not
/// at all.
const QUIET_ITEMS: &[&str] = &["agentMessage", "reasoning", "userMessage", COMPACTION_ITEM];
const COMPACTION_ITEM: &str = "contextCompaction";
/// Asks which MCP servers the user has; its answer comes before the thread.
const CONFIG_ID: u64 = 0;
const READ_CONFIG: &str = "config/read";
pub(crate) const INITIALIZE_ID: u64 = 1;
const THREAD_ID: u64 = 2;
/// Who decides approvals. Codex may route them to an agent of its own on
/// some accounts unless told that the user decides.
const REVIEWER: &str = "user";
/// The JSON-RPC answer to a request the client does not handle.
const METHOD_NOT_FOUND: i64 = -32601;
const MILLIS_PER_SECOND: u64 = 1000;
/// How the server says that the account may use no more (0.179.0).
const NO_USAGE_LEFT: &str = "usageLimitExceeded";
/// All of a usage window, in percent.
const WHOLE: f64 = 100.0;
const QUOTA_WINDOWS: &[&str] = &["primary", "secondary"];

#[derive(Debug, thiserror::Error)]
pub enum StreamError {
    #[error("the CLI wrote a line that is not JSON: {0}")]
    Malformed(#[from] serde_json::Error),
    /// The CLI asks for a decision in a way this adapter does not know.
    /// Carrying on could let a call run that nobody saw, so it is refused
    /// and the session stops.
    #[error("the CLI sent an approval request this version does not understand: {method}")]
    UnrecognisedApproval { method: String },
    #[error("the CLI refused to start the conversation at {method}: {error}")]
    StartFailed { method: String, error: String },
    /// The CLI let a tool of an MCP server run without asking for it.
    #[error("the CLI ran {tool} without asking")]
    UnaskedCall { tool: String },
}

/// When Codex asks before it acts. Only `Untrusted` asked for every file
/// change and command in the T1 measurement.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum ApprovalPolicy {
    #[default]
    Untrusted,
    OnRequest,
    Never,
}

impl ApprovalPolicy {
    fn wire_name(self) -> &'static str {
        match self {
            Self::Untrusted => "untrusted",
            Self::OnRequest => "on-request",
            Self::Never => "never",
        }
    }
}

/// What Codex's own sandbox lets an approved call do.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum Sandbox {
    ReadOnly,
    #[default]
    WorkspaceWrite,
    DangerFullAccess,
}

impl Sandbox {
    fn wire_name(self) -> &'static str {
        match self {
            Self::ReadOnly => "read-only",
            Self::WorkspaceWrite => "workspace-write",
            Self::DangerFullAccess => "danger-full-access",
        }
    }

    /// The name in the server's answers, which differs from the one it is asked with.
    fn answered_name(self) -> &'static str {
        match self {
            Self::ReadOnly => "readOnly",
            Self::WorkspaceWrite => "workspaceWrite",
            Self::DangerFullAccess => "dangerFullAccess",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct ThreadSettings {
    pub approval_policy: ApprovalPolicy,
    pub sandbox: Sandbox,
    /// For a single question: the thread gets none of the tools that can be
    /// switched off, and the CLI keeps no record of it.
    pub only_words: bool,
}

/// The features that bring tools. Measured with `codex-cli` 0.179.0: with
/// them off the model has no way to run a command, read a file or reach the
/// network. It can still propose a change to a file, which is refused.
const TOOL_FEATURES: &[&str] = &[
    "browser_use",
    "browser_use_external",
    "code_mode_host",
    "computer_use",
    "goals",
    "image_generation",
    "in_app_browser",
    "memories",
    "multi_agent",
    "multi_agent_v2",
    "shell_tool",
    "skill_mcp_dependency_install",
    "sleep_tool",
    "tool_suggest",
    "unified_exec",
    "view_image",
    "web_search_cached",
    "web_search_request",
];

/// Where a new thread branches off an earlier one, which stays as it is. No
/// recording holds a `thread/fork`: its fields are those of the schema that
/// `codex-cli` 0.179.0 writes of itself (`app-server generate-json-schema`).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ThreadFork {
    pub thread_id: String,
    /// The last turn that comes along; all of them without one.
    pub last_turn_id: Option<String>,
}

/// A call Codex will not make until it is answered.
#[derive(Debug, Clone, PartialEq)]
pub struct ApprovalRequest {
    /// The item the call belongs to, as in its tool events.
    pub tool_use_id: String,
    pub tool: String,
    /// The same shape as the item's `ToolStarted` input.
    pub input: Value,
    request_id: Value,
    of_server: bool,
}

impl ApprovalRequest {
    /// The message that answers this request.
    pub fn reply(&self, allow: bool) -> Value {
        if self.of_server {
            return if allow {
                json!({ "id": self.request_id, "result": { "action": "accept", "content": {} } })
            } else {
                declined_question(&self.request_id)
            };
        }
        let decision = if allow { "accept" } else { "decline" };
        json!({ "id": self.request_id, "result": { "decision": decision } })
    }
}

/// A tool of Phoenix's own that the model is given beside Codex's; its calls
/// come back in this conversation (`dynamicTools`). No recording holds one:
/// the fields of the tool, its call and its answer are those of the schema
/// that `codex-cli` 0.179.0 writes of itself, and the name of the field on
/// `thread/start`, which that schema leaves out as experimental, is the
/// program's own.
#[derive(Debug, Clone, PartialEq)]
pub struct ClientTool {
    pub name: &'static str,
    pub description: &'static str,
    pub input_schema: Value,
}

/// A call of a [`ClientTool`] that waits for its answer.
#[derive(Debug, Clone, PartialEq)]
pub struct ToolRequest {
    pub tool: &'static str,
    pub input: Value,
    request_id: Value,
}

impl ToolRequest {
    /// The message that answers this call.
    pub fn reply(&self, done: bool, text: &str, picture: Option<&str>) -> Value {
        let mut items = vec![json!({ "type": "inputText", "text": text })];
        items.extend(picture.map(|png| {
            json!({ "type": "inputImage", "imageUrl": format!("data:image/png;base64,{png}") })
        }));
        json!({ "id": self.request_id, "result": { "success": done, "contentItems": items } })
    }
}

#[derive(Debug)]
pub enum Inbound {
    Event(EventKind),
    Approval(ApprovalRequest),
    ToolCall(ToolRequest),
    /// A message this version does not know, for the journal.
    Diagnostic(String),
}

/// What one line from the server led to.
#[derive(Debug, Default)]
pub struct Step {
    pub inbound: Vec<Inbound>,
    /// Messages to send back, in order.
    pub outgoing: Vec<Value>,
    /// Set when the session must stop; sent after `outgoing`.
    pub halt: Option<StreamError>,
}

#[derive(Debug)]
enum Waiting {
    /// With its pictures.
    Message(String, Vec<String>),
    Compact,
}

/// One app-server conversation; keeps what later lines refer back to.
#[derive(Debug)]
pub struct Conversation {
    cwd: PathBuf,
    settings: ThreadSettings,
    model: Option<String>,
    effort: Option<String>,
    compact_at: Option<u32>,
    /// The earlier thread this conversation continues.
    resume: Option<String>,
    /// The earlier thread this conversation branches off.
    fork: Option<ThreadFork>,
    /// The user's rules, beside the server's own instructions.
    instructions: Option<String>,
    /// Given to a new thread; one that is continued keeps those it has.
    tools: Vec<ClientTool>,
    next_id: u64,
    thread_id: Option<String>,
    /// Messages written before the thread existed.
    waiting: Vec<Waiting>,
    /// File changes by item id: their approval request names only the item.
    file_changes: HashMap<String, Value>,
    /// The user's MCP servers and the calls of their tools.
    servers: Servers,
    /// What the thread is told of them.
    servers_told: Map<String, Value>,
    context: Option<ContextUsage>,
    /// The reply being written, by its item.
    writing: Option<(String, GrowingText)>,
    /// The model the thread runs, as the server named it.
    running_model: Option<String>,
    /// What the model calls of the running turn used.
    spent: Option<ModelSpend>,
    /// When what is used up of the account's usage is there again.
    full_until: Option<u64>,
}

impl Conversation {
    pub fn new(cwd: PathBuf, settings: ThreadSettings) -> Self {
        Self {
            cwd,
            settings,
            model: None,
            effort: None,
            compact_at: None,
            resume: None,
            fork: None,
            instructions: None,
            tools: Vec::new(),
            next_id: THREAD_ID + 1,
            thread_id: None,
            waiting: Vec::new(),
            file_changes: HashMap::new(),
            servers: Servers::default(),
            servers_told: Map::new(),
            context: None,
            writing: None,
            running_model: None,
            spent: None,
            full_until: None,
        }
    }

    /// Asks for `model`; `None` leaves the choice to the server.
    pub fn with_model(self, model: Option<String>) -> Self {
        Self { model, ..self }
    }

    /// Has the server sum the thread up at this many tokens.
    pub fn with_compact_at(self, compact_at: Option<u32>) -> Self {
        Self { compact_at, ..self }
    }

    /// How hard the model works; `None` leaves that to the server.
    pub fn with_effort(self, effort: Option<String>) -> Self {
        Self { effort, ..self }
    }

    /// Continues the thread `resume`; `None` starts a new one.
    pub fn with_resume(self, resume: Option<String>) -> Self {
        Self { resume, ..self }
    }

    /// Branches off an earlier thread; `None` leaves it to `resume`.
    pub fn with_fork(self, fork: Option<ThreadFork>) -> Self {
        Self { fork, ..self }
    }

    pub fn with_instructions(self, instructions: Option<String>) -> Self {
        Self {
            instructions,
            ..self
        }
    }

    pub fn with_tools(self, tools: Vec<ClientTool>) -> Self {
        Self { tools, ..self }
    }

    /// Gives the thread MCP servers beside those of the CLI's settings.
    pub fn with_servers(self, servers: Vec<GivenServer>) -> Self {
        Self {
            servers: Servers::giving(servers),
            ..self
        }
    }

    /// The first message; the rest of the start follows its answer.
    pub fn opening(&mut self) -> Vec<Value> {
        let mut initialize = initialize_request();
        if !self.tools.is_empty() {
            // Without it the server refuses a thread with tools of ours.
            initialize["params"]["capabilities"] = json!({ "experimentalApi": true });
        }
        vec![initialize]
    }

    /// Starts a turn with `text`, or keeps it until the thread exists.
    pub fn user_message(&mut self, text: &str) -> Vec<Value> {
        self.message_with_pictures(text, &[])
    }

    /// The same with pictures, each a PNG as base64.
    pub fn message_with_pictures(&mut self, text: &str, pictures: &[String]) -> Vec<Value> {
        match self.thread_id.clone() {
            Some(thread_id) => vec![self.turn_start(&thread_id, text, pictures)],
            None => {
                let message = Waiting::Message(text.to_owned(), pictures.to_vec());
                self.waiting.push(message);
                Vec::new()
            }
        }
    }

    /// Has the server sum the thread up, which is a turn of its own.
    pub fn compact(&mut self) -> Vec<Value> {
        match self.thread_id.clone() {
            Some(thread_id) => vec![self.compact_start(&thread_id)],
            None => {
                self.waiting.push(Waiting::Compact);
                Vec::new()
            }
        }
    }

    pub fn receive(&mut self, line: &str) -> Result<Step, StreamError> {
        let message: Value = serde_json::from_str(line)?;
        let mut step = Step::default();
        match (message.get("id"), message["method"].as_str()) {
            (Some(id), Some(method)) => self.server_request(id, method, &message, &mut step),
            (Some(id), None) => self.response(id, &message, &mut step),
            (None, Some(method)) => self.notification(method, &message["params"], &mut step),
            (None, None) => step.inbound.push(Inbound::Diagnostic(
                "codex: a message without a method".into(),
            )),
        }
        Ok(step)
    }

    fn turn_start(&mut self, thread_id: &str, text: &str, pictures: &[String]) -> Value {
        let id = self.next_id;
        self.next_id += 1;
        let mut input = vec![json!({ "type": "text", "text": text })];
        input.extend(
            pictures.iter().map(
                |png| json!({ "type": "image", "url": format!("data:image/png;base64,{png}") }),
            ),
        );
        let mut params = json!({ "threadId": thread_id, "input": input });
        if let Some(effort) = &self.effort {
            // It holds for the turns after this one too, but a thread that is
            // continued elsewhere meanwhile may have been told otherwise.
            params["effort"] = json!(effort);
        }
        request(id, "turn/start", params)
    }

    fn compact_start(&mut self, thread_id: &str) -> Value {
        let id = self.next_id;
        self.next_id += 1;
        request(id, "thread/compact/start", json!({ "threadId": thread_id }))
    }

    fn response(&mut self, id: &Value, message: &Value, step: &mut Step) {
        let failure = message.get("error").map(Value::to_string);
        match (id.as_u64(), failure) {
            (Some(INITIALIZE_ID), Some(error)) => {
                step.halt = Some(start_failed("initialize", error))
            }
            (Some(INITIALIZE_ID), None) => {
                step.outgoing.push(initialized());
                let asked = json!({ "cwd": self.cwd, "includeLayers": false });
                step.outgoing.push(request(CONFIG_ID, READ_CONFIG, asked));
            }
            (Some(CONFIG_ID), Some(error)) => step.halt = Some(start_failed(READ_CONFIG, error)),
            // Without it a tool could run that nobody was asked for.
            (Some(CONFIG_ID), None) => match self.servers.read(&message["result"]["config"]) {
                Some(told) => {
                    self.servers_told = told;
                    step.outgoing.push(self.thread_request());
                }
                None => {
                    let error = "the settings of the MCP servers are not understood";
                    step.halt = Some(start_failed(READ_CONFIG, error.to_owned()));
                }
            },
            // The tools are an experimental part of the protocol; a server
            // that takes no thread with them may take one without.
            (Some(THREAD_ID), Some(error)) if self.gives_tools() => {
                self.tools.clear();
                step.inbound.push(Inbound::Diagnostic(format!(
                    "codex: no thread with Phoenix's tools: {error}"
                )));
                step.outgoing.push(self.thread_request());
            }
            (Some(THREAD_ID), Some(error)) => {
                step.halt = Some(start_failed(self.thread_method(), error));
            }
            (Some(THREAD_ID), None) => self.thread_started(&message["result"], step),
            // A turn that could not start never completes; end it here.
            (_, Some(error)) => {
                step.inbound.push(Inbound::Diagnostic(format!(
                    "codex: request {id} failed: {error}"
                )));
                step.inbound.push(Inbound::Event(EventKind::TurnFinished {
                    is_error: true,
                    context: None,
                }));
            }
            (_, None) => {}
        }
    }

    fn thread_method(&self) -> &'static str {
        match (&self.fork, &self.resume) {
            (Some(_), _) => "thread/fork",
            (None, Some(_)) => "thread/resume",
            (None, None) => "thread/start",
        }
    }

    fn thread_request(&self) -> Value {
        request(THREAD_ID, self.thread_method(), self.thread_params())
    }

    /// Whether the thread is asked for with tools of Phoenix's own: only a
    /// new one can be given any.
    fn gives_tools(&self) -> bool {
        !self.tools.is_empty() && self.fork.is_none() && self.resume.is_none()
    }

    /// The user's settings of today, for an earlier thread too.
    fn thread_params(&self) -> Value {
        let mut params = json!({
            "cwd": self.cwd,
            "approvalPolicy": self.settings.approval_policy.wire_name(),
            "approvalsReviewer": REVIEWER,
            "sandbox": self.settings.sandbox.wire_name(),
            // Both bring MCP servers that the user's settings do not name.
            "config": { "features": { "apps": false, "plugins": false } },
        });
        if self.settings.only_words {
            for feature in TOOL_FEATURES {
                params["config"]["features"][feature] = json!(false);
            }
            params["config"]["web_search"] = json!("disabled");
            params["ephemeral"] = json!(true);
        }
        if !self.servers_told.is_empty() {
            params["config"]["mcp_servers"] = json!(self.servers_told);
        }
        if let Some(model) = &self.model {
            params["model"] = json!(model);
        }
        if let Some(instructions) = &self.instructions {
            params["developerInstructions"] = json!(instructions);
        }
        if let Some(tokens) = self.compact_at {
            params["config"]["model_auto_compact_token_limit"] = json!(tokens);
        }
        if self.gives_tools() {
            let tools = self.tools.iter().map(|tool| {
                json!({
                    "type": "function",
                    "name": tool.name,
                    "description": tool.description,
                    "inputSchema": tool.input_schema,
                })
            });
            params["dynamicTools"] = tools.collect();
        }
        let forked = self.fork.as_ref().map(|fork| &fork.thread_id);
        if let Some(thread_id) = forked.or(self.resume.as_ref()) {
            params["threadId"] = json!(thread_id);
            // Phoenix has its own record of what was said.
            params["excludeTurns"] = json!(true);
        }
        if let Some(turn_id) = self
            .fork
            .as_ref()
            .and_then(|fork| fork.last_turn_id.as_ref())
        {
            params["lastTurnId"] = json!(turn_id);
        }
        params
    }

    fn thread_started(&mut self, result: &Value, step: &mut Step) {
        let thread = &result["thread"];
        let Some(thread_id) = text(&thread["id"]) else {
            step.halt = Some(start_failed(self.thread_method(), "no thread id".into()));
            return;
        };
        // The answer says what holds, whatever was asked for. Under another
        // policy or reviewer calls would run that Phoenix never sees.
        let policy = self.settings.approval_policy.wire_name();
        if result["approvalPolicy"] != policy || result["approvalsReviewer"] != REVIEWER {
            let error = format!(
                "approvals follow {} and go to {}",
                result["approvalPolicy"], result["approvalsReviewer"]
            );
            step.halt = Some(start_failed(self.thread_method(), error));
            return;
        }
        let sandbox = &result["sandbox"]["type"];
        if *sandbox != self.settings.sandbox.answered_name() {
            let error = format!("the sandbox is {sandbox}");
            step.halt = Some(start_failed(self.thread_method(), error));
            return;
        }
        self.running_model = text(&result["model"]);
        step.inbound.push(Inbound::Event(EventKind::SessionStarted {
            agent: AgentKind::Codex,
            agent_session_id: Some(thread_id.clone()),
            model: self.running_model.clone(),
            cli_version: text(&thread["cliVersion"]),
            cwd: text(&thread["cwd"]).unwrap_or_default(),
        }));
        let failed = self.servers.newly_failed();
        step.inbound.extend(failed.map(Inbound::Event));
        self.thread_id = Some(thread_id.clone());
        for message in std::mem::take(&mut self.waiting) {
            let turn = match message {
                Waiting::Message(text, pictures) => self.turn_start(&thread_id, &text, &pictures),
                Waiting::Compact => self.compact_start(&thread_id),
            };
            step.outgoing.push(turn);
        }
    }

    fn server_request(&mut self, id: &Value, method: &str, message: &Value, step: &mut Step) {
        let params = &message["params"];
        if method == TOOL_CALL
            && let Some(tool) = self.own_tool(params)
        {
            step.inbound.push(Inbound::ToolCall(ToolRequest {
                tool,
                input: params["arguments"].clone(),
                request_id: id.clone(),
            }));
            return;
        }
        if method == servers::QUESTION {
            step.inbound.push(match self.servers.asked(params) {
                Some(call) => Inbound::Approval(ApprovalRequest {
                    tool_use_id: call.item_id,
                    tool: call.tool,
                    input: call.arguments,
                    request_id: id.clone(),
                    of_server: true,
                }),
                None => {
                    step.outgoing.push(declined_question(id));
                    Inbound::Diagnostic(format!("codex: declined request {method}"))
                }
            });
            return;
        }
        let approval = match method {
            COMMAND_APPROVAL => command_approval(params),
            FILE_CHANGE_APPROVAL => self.file_change_approval(params),
            _ if looks_like_approval(method) => None,
            // Not an approval: refuse it so the server does not wait.
            _ => {
                step.outgoing.push(not_handled(id));
                step.inbound.push(Inbound::Diagnostic(format!(
                    "codex: refused request {method}"
                )));
                return;
            }
        };
        match approval {
            Some((tool_use_id, tool, input)) => {
                step.inbound.push(Inbound::Approval(ApprovalRequest {
                    tool_use_id,
                    tool: tool.to_owned(),
                    input,
                    request_id: id.clone(),
                    of_server: false,
                }))
            }
            None => {
                step.outgoing.push(refusal(id, method));
                step.halt = Some(StreamError::UnrecognisedApproval {
                    method: method.to_owned(),
                });
            }
        }
    }

    /// Phoenix's tool a call or its item names.
    fn own_tool(&self, call: &Value) -> Option<&'static str> {
        let named = call["tool"]
            .as_str()
            .filter(|_| call["namespace"].is_null());
        self.tools
            .iter()
            .map(|tool| tool.name)
            .find(|name| named == Some(name))
    }

    /// The file change the request names, as announced when its item
    /// started. A request for an item never announced, or one that would
    /// also widen the sandbox (`grantRoot`), is not passed on.
    fn file_change_approval(&self, params: &Value) -> Option<(String, &'static str, Value)> {
        if !params["grantRoot"].is_null() {
            return None;
        }
        let item_id = text(&params["itemId"])?;
        let changes = self.file_changes.get(&item_id)?.clone();
        Some((item_id, FILE_CHANGE_TOOL, json!({ "changes": changes })))
    }

    fn notification(&mut self, method: &str, params: &Value, step: &mut Step) {
        let event = match method {
            "item/started" => self.item_started(&params["item"], step),
            "item/completed" => self.item_completed(&params["item"], step),
            "thread/tokenUsage/updated" => {
                self.context = context_usage(&params["tokenUsage"]);
                self.add_spent(&params["tokenUsage"]["last"]);
                None
            }
            "account/rateLimits/updated" => {
                self.full_until = full_until(&params["rateLimits"]);
                Some(quota_updated(&params["rateLimits"]))
            }
            PLAN_UPDATED | REPLY_GROWS
                if params["threadId"].as_str() != self.thread_id.as_deref() =>
            {
                None
            }
            REPLY_GROWS => self.reply_grows(params),
            PLAN_UPDATED => match plan_steps(&params["plan"]) {
                Some(steps) => EventKind::progress(steps),
                None => {
                    step.inbound.push(Inbound::Diagnostic(format!(
                        "codex: a plan in {method} was not understood"
                    )));
                    None
                }
            },
            "turn/completed" => {
                let turn = text(&params["turn"]["id"])
                    .map(|agent_turn_id| EventKind::AgentTurn { agent_turn_id });
                step.inbound.extend(turn.map(Inbound::Event));
                let spent = self.spent.take().map(|spent| EventKind::TokensSpent {
                    models: vec![spent],
                    // The server tells only how long the whole turn took, with its tools.
                    timing: TurnTiming::default(),
                });
                step.inbound.extend(spent.map(Inbound::Event));
                if params["turn"]["error"]["codexErrorInfo"] == NO_USAGE_LEFT {
                    step.inbound.push(Inbound::Event(EventKind::QuotaReached {
                        resets_at_ms: self.full_until,
                    }));
                }
                Some(EventKind::TurnFinished {
                    is_error: params["turn"]["status"] != "completed",
                    context: self.context.take(),
                })
            }
            servers::OPENING => {
                self.servers.opening(params);
                // The session's own start is told first.
                self.thread_id
                    .is_some()
                    .then(|| self.servers.newly_failed())
                    .flatten()
            }
            _ if QUIET_METHODS.contains(&method) => None,
            _ => {
                step.inbound.push(Inbound::Diagnostic(format!(
                    "codex: unrecognised message {method}"
                )));
                None
            }
        };
        step.inbound.extend(event.map(Inbound::Event));
    }

    fn reply_grows(&mut self, params: &Value) -> Option<EventKind> {
        let item_id = params["itemId"].as_str()?;
        if self.writing.as_ref().is_none_or(|(id, _)| id != item_id) {
            self.writing = Some((item_id.to_owned(), GrowingText::default()));
        }
        let (_, reply) = self.writing.as_mut()?;
        let text = reply.add(params["delta"].as_str()?)?.to_owned();
        Some(EventKind::AssistantTyping { text })
    }

    /// Adds one model call. The thread's own total also counts what was used
    /// before it was continued. The server names no price.
    fn add_spent(&mut self, call: &Value) {
        let count = |field: &str| call[field].as_u64().unwrap_or(0);
        let cached = count("cachedInputTokens");
        let model = || self.running_model.clone().unwrap_or_default();
        let spent = self.spent.get_or_insert_with(|| ModelSpend {
            model: model(),
            input_tokens: 0,
            cache_read_tokens: 0,
            cache_write_tokens: 0,
            output_tokens: 0,
            cost_micro_usd: None,
        });
        // The server counts the cached tokens as input too.
        spent.input_tokens += count("inputTokens").saturating_sub(cached);
        spent.cache_read_tokens += cached;
        spent.cache_write_tokens += count("cacheWriteInputTokens");
        spent.output_tokens += count("outputTokens");
    }

    fn item_started(&mut self, item: &Value, step: &mut Step) -> Option<EventKind> {
        let kind = item["type"].as_str().unwrap_or_default();
        let tool_use_id = text(&item["id"])?;
        let (tool, input) = match kind {
            "commandExecution" => (COMMAND_TOOL, command_input(item)),
            "fileChange" => {
                self.file_changes
                    .insert(tool_use_id.clone(), item["changes"].clone());
                (FILE_CHANGE_TOOL, json!({ "changes": item["changes"] }))
            }
            DYNAMIC_TOOL_ITEM => {
                let tool = self.own_tool(item)?;
                return Some(EventKind::ToolStarted {
                    tool_use_id,
                    tool: format!("{OWN_TOOL_PREFIX}{tool}"),
                    input: item["arguments"].clone(),
                });
            }
            servers::CALL_ITEM => {
                let call = self.servers.started(item)?;
                stop_if_unasked(&call, step);
                return Some(EventKind::ToolStarted {
                    tool_use_id: call.item_id,
                    tool: call.tool,
                    input: item["arguments"].clone(),
                });
            }
            _ => {
                note_unknown_item(kind, step);
                return None;
            }
        };
        Some(EventKind::ToolStarted {
            tool_use_id,
            tool: tool.to_owned(),
            input,
        })
    }

    fn item_completed(&mut self, item: &Value, step: &mut Step) -> Option<EventKind> {
        let kind = item["type"].as_str().unwrap_or_default();
        match kind {
            "agentMessage" => text(&item["text"])
                .filter(|said| !said.is_empty())
                .map(|said| EventKind::AssistantText { text: said }),
            "commandExecution" | "fileChange" => {
                let tool_use_id = text(&item["id"])?;
                self.file_changes.remove(&tool_use_id);
                Some(EventKind::ToolFinished {
                    tool_use_id,
                    is_error: item["status"] != "completed",
                    output: text(&item["aggregatedOutput"]).unwrap_or_default(),
                })
            }
            DYNAMIC_TOOL_ITEM => {
                self.own_tool(item)?;
                Some(EventKind::ToolFinished {
                    tool_use_id: text(&item["id"])?,
                    is_error: item["success"] != true,
                    output: text(&item["contentItems"][0]["text"]).unwrap_or_default(),
                })
            }
            servers::CALL_ITEM => {
                let call = self.servers.ended(item)?;
                stop_if_unasked(&call, step);
                Some(EventKind::ToolFinished {
                    tool_use_id: call.item_id,
                    is_error: item["status"] != "completed",
                    output: servers::output(item),
                })
            }
            COMPACTION_ITEM => Some(EventKind::ContextCompacted {
                before_tokens: None,
                after_tokens: None,
            }),
            _ => {
                note_unknown_item(kind, step);
                None
            }
        }
    }
}

pub(crate) fn initialize_request() -> Value {
    let client = json!({
        "name": "phoenix",
        "title": "Phoenix",
        "version": env!("CARGO_PKG_VERSION"),
    });
    request(INITIALIZE_ID, "initialize", json!({ "clientInfo": client }))
}

/// Tells the server that its answer to `initialize` was read.
pub(crate) fn initialized() -> Value {
    json!({ "method": "initialized" })
}

pub(crate) fn request(id: u64, method: &str, params: Value) -> Value {
    json!({ "id": id, "method": method, "params": params })
}

fn start_failed(method: &str, error: String) -> StreamError {
    StreamError::StartFailed {
        method: method.to_owned(),
        error,
    }
}

fn command_input(source: &Value) -> Value {
    json!({ "command": source["command"], "cwd": source["cwd"] })
}

/// The command the request names; without one there is nothing to show. One
/// that would also be given more than the sandbox lets it is not passed on.
fn command_approval(params: &Value) -> Option<(String, &'static str, Value)> {
    if !params["additionalPermissions"].is_null() {
        return None;
    }
    let item_id = text(&params["itemId"])?;
    params["command"].as_str()?;
    Some((item_id, COMMAND_TOOL, command_input(params)))
}

fn looks_like_approval(method: &str) -> bool {
    let method = method.to_lowercase();
    method.contains("approval") || method.contains("permission")
}

/// A known approval is declined; an unknown one gets an error, since the
/// shape of its answer is not known.
fn refusal(id: &Value, method: &str) -> Value {
    if [COMMAND_APPROVAL, FILE_CHANGE_APPROVAL].contains(&method) {
        json!({ "id": id, "result": { "decision": "decline" } })
    } else {
        not_handled(id)
    }
}

/// Nothing is kept of the answer: the next call is asked for again.
fn declined_question(id: &Value) -> Value {
    json!({ "id": id, "result": { "action": "decline" } })
}

fn stop_if_unasked(call: &ReportedCall, step: &mut Step) {
    if call.is_unasked {
        step.halt = Some(StreamError::UnaskedCall {
            tool: call.tool.clone(),
        });
    }
}

fn not_handled(id: &Value) -> Value {
    json!({ "id": id, "error": {
        "code": METHOD_NOT_FOUND,
        "message": "Phoenix does not handle this request",
    }})
}

fn note_unknown_item(kind: &str, step: &mut Step) {
    if !QUIET_ITEMS.contains(&kind) {
        step.inbound.push(Inbound::Diagnostic(format!(
            "codex: unrecognised item {kind}"
        )));
    }
}

/// `None` when any part of the plan is not as the schema says.
fn plan_steps(plan: &Value) -> Option<Vec<ProgressStep>> {
    plan.as_array()?
        .iter()
        .map(|step| {
            let state = match step["status"].as_str()? {
                "pending" => StepState::Pending,
                "inProgress" => StepState::Running,
                "completed" => StepState::Done,
                _ => return None,
            };
            Some(ProgressStep {
                text: text(&step["step"])?,
                state,
            })
        })
        .collect()
}

/// Tokens in the context after the last model call, against the model's
/// window. Absent when either number is missing.
fn context_usage(usage: &Value) -> Option<ContextUsage> {
    Some(ContextUsage {
        used_tokens: usage["last"]["totalTokens"].as_u64()?,
        window_tokens: usage["modelContextWindow"].as_u64()?,
    })
}

/// A time or a length; zero means the CLI has none to tell.
fn positive(value: &Value) -> Option<u64> {
    value.as_u64().filter(|number| *number > 0)
}

/// The account's usage windows. Nothing else from the message is kept.
fn quota_updated(limits: &Value) -> EventKind {
    EventKind::QuotaUpdated {
        windows: quota_windows(limits),
    }
}

/// When every window that is used up has usage again; `None` when none is, or
/// one does not say.
fn full_until(limits: &Value) -> Option<u64> {
    let windows = quota_windows(limits);
    let full = windows
        .iter()
        .filter(|window| window.utilization.is_some_and(|used| used >= WHOLE));
    let resets: Option<Vec<u64>> = full.map(|window| window.resets_at_ms).collect();
    resets?.into_iter().max()
}

pub(crate) fn quota_windows(limits: &Value) -> Vec<QuotaWindow> {
    QUOTA_WINDOWS
        .iter()
        .filter(|name| limits[**name].is_object())
        .map(|name| {
            let window = &limits[*name];
            QuotaWindow {
                name: (*name).to_owned(),
                utilization: window["usedPercent"].as_f64(),
                resets_at_ms: positive(&window["resetsAt"])
                    .map(|seconds| seconds * MILLIS_PER_SECOND),
                duration_mins: positive(&window["windowDurationMins"]),
            }
        })
        .collect()
}

pub(crate) fn text(value: &Value) -> Option<String> {
    value.as_str().map(str::to_owned)
}
