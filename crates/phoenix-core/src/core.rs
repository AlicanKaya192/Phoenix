//! The session manager: starts sessions, routes messages to them and
//! settles the permission questions their agents raise.

mod ask_up;
mod bridge;
mod browsers;
mod computers;
mod documents;
mod hooks;
mod later;
mod past;
mod phone_steps;
mod phones;
pub use phones::ThisComputer;
mod plugins;
mod rooms;
mod routed;
mod routines;
mod scripts;
mod setup;
mod starting;
mod threads;
mod waiting;

use hooks::HookQueues;

pub use hooks::Writing;
pub use past::PastChat;
pub use routed::{Picked, Start};
pub use scripts::ApiMessages;

use crate::agent::{AgentLauncher, LaunchRequest, ModelsError, can_compact};
use crate::agent_suggestion::AgentSuggestions;
use crate::awake::{AwakeCounter, KeepAwake};
use crate::backup::Backups;
use crate::board::{Board, BoardFault, CardStart, start_access};
use crate::bridge::{Bridge, BridgeNet};
use crate::browser::{AgentBrowsers, CLOSED_FIELD};
use crate::chat_note;
use crate::computer::{Computers, this_computer};
use crate::container::{self, Contained, Containers, is_contained};
use crate::cut_off;
use crate::diagnostics;
use crate::draft::{DraftError, DraftReply, Drafts};
use crate::folder_trust::FolderTrust;
use crate::fork;
use crate::guidelines;
use crate::handoff;
use crate::later::LaterMessages;
use crate::library::{
    OwnSkills, SkillAnswer, SkillHub, SkillSources, SkillSuggestions, SuggestionError,
};
use crate::limits::{Chosen, Limits, PastLimit, Surface};
use crate::local::LocalServers;
use crate::local_api::LocalApi;
use crate::marks::{self, MarkChange, Marks, SESSION_MARKS};
use crate::mcp::{CliFile, McpServers};
use crate::memory::{Memories, MemoryAnswer, MemoryUser, project_of};
use crate::merge::MergeQueues;
use crate::notice::{FinishNotices, NoticeNet};
use crate::page::{self, AppAnswer, AppDraft, PagesShown};
use crate::phone_hands::{PhoneHands, PhoneStepAnswer};
use crate::phones::Phones;
use crate::picture::{Picture, Pictures};
use crate::plan::{self, PlanReply, Plans};
use crate::plugin::Plugins;
use crate::progress;
use crate::question::{self, Answers, QUESTION_TOOL, questions};
use crate::recipe::Recipes;
use crate::recorder::{Recorder, each_readable, now_ms};
use crate::roles;
use crate::room::{self, Rooms};
use crate::routine::Routines;
use crate::routing::{Place, Routing, Standing};
use crate::saved_rules::{SavedRules, offered_pattern};
use crate::secret;
use crate::session::{
    AgentIds, Command, Message, Opening, SessionContext, lock, new_id, run_session,
};
use crate::slots::{HeldTurns, TurnSlots};
use crate::spoken;
use crate::suggest;
use crate::threads::{self as chat_threads, ThreadCall};
use crate::transfer::Transfer;
use crate::tree::{Forest, KeptSummary, summary_question, summary_tokens};
use crate::trigger::Triggers;
use crate::unheard;
use crate::vault::{VaultAnswer, VaultDoor, VaultKey, VaultUser};
use crate::watcher::{Watched, Watcher};
use crate::weather::{self, WeatherAnswer};
use crate::web_page::WebPage;
use phoenix_adapter_acp::AcpProgram;
use phoenix_adapter_claude::{Answer, is_session_id};
use phoenix_local::{ChatConfig, Endpoint};
use phoenix_permission::{
    AnswerError, Approvals, BROWSER_TOOL, COMPUTER_TOOL, CommandRule, DenyReason, FileMode,
    PHONE_TOOL, Policy, Resolution, RuleError, SECRET_TOOL, SessionGrant, ShellMode, Ticket,
    ToolCall, UNWATCHED_ANSWER_TIMEOUT, Unanswered, VaultAccess, Verdict, WEB_SEARCH_TOOL,
    can_confine, can_enforce, is_inside, memory_tool_name, vault_tool, vault_tool_name,
};
use phoenix_platform::{
    make_scratch_folder, names_scratch_folder, restore_scratch_folder, scratch_folder_of,
};
use phoenix_protocol::{
    AgentDefinition, AgentKind, AgentLimits, AgentModel, AgentPermissions, AgentQuota, AgentReport,
    AgentRole, AgentStanding, AgentState, AskedModel, AskedQuestion, BranchSummary, CodexAccess,
    CodexApproval, CodexWriteScope, CommandRuleConfig, CommandTrial, ComputerUse, Decision,
    DecisionSource, Delivery, DraftAnswer, EndReason, Event, EventKind, Guideline,
    GuidelineCandidate, GuidelineScope, KeptClosed, LEAST_COMPACT_AT, LocalModels, LookChoice,
    MemoryReply, MemoryRequest, MemorySettings, MemoryTool, ModelSpend, MovePreview,
    PermissionConfig, PlanTool, PolicyReport, QuotaWait, Risk, RoutingHeld, RoutingQuestion,
    SavedRule, SearchResult, SessionMark, SessionSummary, SessionTree, SkillChanged, SpokenChat,
    StartAccess, SuggestedSession, TurnSpend, UntrustedFolder, UserDecision, VaultTool,
    WatcherReply, WatcherRequest, WorkspaceSettings, is_effort,
};
use phoenix_protocol::{PictureWindow, TakenPicture};
use phoenix_store::{DatabaseKey, SearchWords, SecretVault, StoreError, StoredCard};
use serde_json::{Value, json};
use std::collections::{BTreeMap, BTreeSet, HashMap, HashSet};
use std::env;
use std::fs;
use std::hash::RandomState;
use std::io;
use std::path::{Path, PathBuf};
use std::pin::pin;
use std::sync::{Arc, Mutex, OnceLock, Weak};
use std::time::Duration;
use tokio::sync::{broadcast, mpsc, oneshot, watch};
use tokio::task::JoinHandle;
use tokio::time::Instant;

const COMMAND_BUFFER: usize = 64;
/// A helper may ask before the session has seen the agent's first line.
const SESSION_LOOKUP_ATTEMPTS: u32 = 20;
const SESSION_LOOKUP_PAUSE: Duration = Duration::from_millis(100);
/// How long stopping everything waits for one session's agent to go.
const STOP_WAIT: Duration = Duration::from_secs(5);
/// The store's name for the permission settings.
pub(crate) const PERMISSION_SETTINGS: &str = "permission_settings";
/// The store's name for the agent CLI's sessions the user put in the list.
pub(crate) const LISTED_AGENT_SESSIONS: &str = "listed_agent_sessions";
/// The store's names for the agent limits, and for the usage warning having
/// been shown once.
pub(crate) const AGENT_LIMITS: &str = "agent_limits";
pub(crate) const USAGE_WARNING_SHOWN: &str = "usage_warning_shown";
/// The store's name for the agents the user set up.
pub(crate) const AGENT_DEFINITIONS: &str = "agent_definitions";
pub(crate) const GUIDELINES: &str = "guidelines";
pub(crate) const WORKSPACE_SETTINGS: &str = "workspace_settings";
pub(crate) const REMOVED_SESSIONS: &str = "removed_sessions";
/// What the CLIs answered when they were asked, beside what sessions heard.
pub(crate) const ASKED_QUOTAS: &str = "asked_quotas";
/// The store's name for what branches came to, by session.
pub(crate) const BRANCH_SUMMARIES: &str = "branch_summaries";
/// A line or two needs no more. The CLI's own short name for it, so the
/// newest one of its kind answers.
const SUMMARY_MODEL: &str = "sonnet";

/// Who is asked until the user picks somebody else.
pub(crate) fn first_asked() -> AskedModel {
    AskedModel {
        agent: AgentKind::Claude,
        model: SUMMARY_MODEL.to_owned(),
    }
}
/// Only a few, and only among those used lately.
const MOST_SUGGESTIONS: usize = 3;
const SUGGESTED_AMONG: usize = 60;
/// Far more than a file of rules needs, in bytes.
const GUIDELINE_FILE_LIMIT: u64 = 256 * 1024;
/// More sessions than anyone reads through; the next word narrows it down.
const SEARCH_LIMIT: usize = 100;
/// Past this many turns at once the window warns about usage quotas and
/// subscription terms, the first time only.
const USAGE_WARNING_ABOVE: u32 = 8;
const LONGEST_ASIDE: usize = 2_000;

#[derive(Debug, thiserror::Error)]
pub enum CoreError {
    #[error("no session with this id is running")]
    UnknownSession,
    #[error("a picture is not there any more, or this agent takes none")]
    UnknownPicture,
    #[error("the agent cannot be started: {0:?}")]
    AgentNotReady(AgentState),
    #[error("a command rule is not valid: {0}")]
    InvalidRule(#[from] RuleError),
    #[error("not a session id the agent CLI would give")]
    InvalidAgentSessionId,
    #[error("at least one agent must be allowed to work")]
    InvalidLimit,
    #[error("work can be handed only to another session, with a note or a reply to carry")]
    InvalidHandoff,
    #[error("moving a chat to another provider is turned off")]
    MovingIsOff,
    #[error("a chat can be moved only to another provider's agent, with a message to carry")]
    InvalidMove,
    #[error("the chat is no longer the one the user saw")]
    ConversationChanged,
    #[error("this agent does not sum its conversation up when told to")]
    NotCompactable,
    #[error("no call that was cut off waits for an answer here")]
    NothingInterrupted,
    #[error("the project folder does not exist")]
    MissingFolder,
    #[error("the user has not said that they trust the files an agent obeys in the folder")]
    FolderNotTrusted(Box<UntrustedFolder>),
    #[error("the folder has none of the files the user was shown")]
    NothingToTrust,
    #[error("every agent needs an id of its own and a name")]
    InvalidDefinition,
    #[error("the recipe cannot run")]
    RecipeNotReady,
    #[error("every role needs an id of its own and a name, and one an agent has must stay")]
    InvalidRole,
    #[error("every guideline needs an id of its own and one line of text")]
    InvalidGuideline,
    #[error("a document has to be there, with a text that is not too long")]
    InvalidDocument,
    #[error("the file could not be read as text")]
    UnreadableFile,
    #[error("the file no longer has a line the user picked")]
    FileChanged,
    #[error("this agent CLI cannot be held to the definition's permissions")]
    PermissionNotEnforceable,
    #[error("no plugin that is on brings this agent")]
    PluginAgentUnavailable,
    #[error("not a model id")]
    InvalidModel,
    #[error("not an effort")]
    InvalidEffort,
    #[error("the agent did not say which models it offers")]
    ModelsUnavailable,
    #[error("this local model is not switched on")]
    LocalModelUnavailable,
    #[error("no agent works in the folder of the vault")]
    InVault,
    #[error("a session can be branched only at a finished message of an agent that allows it")]
    InvalidFork,
    #[error("there is nothing in this session to sum up")]
    NothingToSummarise,
    #[error("the model gave no summary")]
    NoSummary,
    #[error("no temporary folder could be made: {0}")]
    NoScratchFolder(io::Error),
    #[error("the policy file does not allow this")]
    LockedByPolicy,
    #[error("a routing rule needs an id, a name, a model and something it can match")]
    InvalidRouting,
    #[error("a routing rule keeps this message from being sent")]
    HeldByRouting(Box<RoutingHeld>),
    #[error(transparent)]
    Store(#[from] StoreError),
}

impl From<PastLimit> for CoreError {
    fn from(_: PastLimit) -> Self {
        Self::LockedByPolicy
    }
}

/// Longer than any model id, cloud ones included.
const MODEL_ID_LIMIT: usize = 200;

/// Whether `text` can be handed to an agent CLI as a model id: never empty,
/// never readable as an option or as more than one argument.
pub(crate) fn is_model_id(text: &str) -> bool {
    text.len() <= MODEL_ID_LIMIT
        && text.starts_with(|first: char| first.is_ascii_alphanumeric())
        && text
            .chars()
            .all(|char| char.is_ascii_alphanumeric() || "-._:/@[]".contains(char))
}

/// The same with whose model it is; one on this computer is named by its
/// server.
pub(crate) fn is_model(model: &AskedModel) -> bool {
    model.agent == AgentKind::Local || is_model_id(&model.model)
}

/// Which sessions are off the list. Without a readable answer they are all
/// on it.
pub(crate) fn load_removed(recorder: &Recorder) -> BTreeSet<String> {
    recorder
        .setting(REMOVED_SESSIONS)
        .ok()
        .flatten()
        .and_then(|saved| serde_json::from_str(&saved).ok())
        .unwrap_or_default()
}

fn all_tokens(spent: &ModelSpend) -> u64 {
    spent.input_tokens + spent.cache_read_tokens + spent.cache_write_tokens + spent.output_tokens
}

/// The user's agent a session runs as.
fn chosen_definition(events: &[Event]) -> Option<String> {
    events.iter().find_map(|event| match &event.kind {
        EventKind::DefinitionChosen { definition_id, .. } => Some(definition_id.clone()),
        _ => None,
    })
}

fn chosen_effort(events: &[Event]) -> Option<String> {
    let last = events.iter().rev().find_map(|event| match &event.kind {
        EventKind::EffortChosen { effort } => Some(Some(effort)),
        EventKind::ModelChanged { effort, .. } => Some(effort.as_ref()),
        _ => None,
    });
    last.flatten().cloned()
}

/// Whether a turn is to be held to more than its agent can be: a plugin's
/// agent need not ask before it does something.
fn is_held_in_vain(agent: AgentKind, message: &Message) -> bool {
    agent == AgentKind::Plugin && message.limit.is_some()
}

/// What the user picked for an agent, as far as its form tells. A local
/// model's id is not checked by it: it must be one the user has switched on.
fn check_choice(
    agent: AgentKind,
    model: Option<&str>,
    effort: Option<&str>,
) -> Result<(), CoreError> {
    if agent != AgentKind::Local && !model.is_none_or(is_model_id) {
        return Err(CoreError::InvalidModel);
    }
    if !effort.is_none_or(is_effort) {
        return Err(CoreError::InvalidEffort);
    }
    Ok(())
}

/// What the user starts a session with.
#[derive(Debug, Clone)]
pub struct NewSession {
    pub agent: AgentKind,
    pub cwd: PathBuf,
    pub prompt: String,
    /// `None` leaves the choice to the agent.
    pub model: Option<String>,
    /// The user's agent the session runs as.
    pub definition_id: Option<String>,
}

/// What the user has chosen in the security settings.
#[derive(Debug, Clone, Default)]
pub struct PermissionSettings {
    pub shell_mode: ShellMode,
    pub file_mode: FileMode,
    pub rules: Vec<CommandRule>,
    pub codex: CodexAccess,
    pub codex_warning_hidden: bool,
    pub saved_rules_on: bool,
    pub computer: ComputerUse,
    pub secret_files_unasked: bool,
    pub spoken_harm_unasked: bool,
    /// Searches aloud go ahead also where a hook of the user asks.
    pub spoken_search_unasked: bool,
    pub opened: BTreeSet<KeptClosed>,
}

impl PermissionSettings {
    /// Compiles the rules; one invalid rule refuses the whole set.
    pub(crate) fn from_config(config: &PermissionConfig) -> Result<Self, RuleError> {
        let rules = config
            .rules
            .iter()
            .map(|rule| CommandRule::new(&rule.pattern, rule.decision))
            .collect::<Result<_, _>>()?;
        Ok(Self {
            shell_mode: config.shell_mode,
            file_mode: config.file_mode,
            rules,
            codex: config.codex,
            codex_warning_hidden: config.codex_warning_hidden,
            saved_rules_on: config.saved_rules_on,
            computer: config.computer,
            secret_files_unasked: config.secret_files_unasked,
            spoken_harm_unasked: config.spoken_harm_unasked,
            spoken_search_unasked: config.spoken_search_unasked,
            opened: config.opened.clone(),
        })
    }

    pub(crate) fn to_config(&self) -> PermissionConfig {
        PermissionConfig {
            shell_mode: self.shell_mode,
            file_mode: self.file_mode,
            rules: self
                .rules
                .iter()
                .map(|rule| CommandRuleConfig {
                    pattern: rule.pattern().to_owned(),
                    decision: rule.decision(),
                })
                .collect(),
            codex: self.codex,
            codex_warning_hidden: self.codex_warning_hidden,
            saved_rules_on: self.saved_rules_on,
            computer: self.computer,
            secret_files_unasked: self.secret_files_unasked,
            spoken_harm_unasked: self.spoken_harm_unasked,
            spoken_search_unasked: self.spoken_search_unasked,
            opened: self.opened.clone(),
        }
    }

    /// The saved settings. Settings that cannot be read fall back to the
    /// defaults, which ask the most.
    fn load(recorder: &Recorder) -> Self {
        recorder
            .setting(PERMISSION_SETTINGS)
            .ok()
            .flatten()
            .and_then(|saved| serde_json::from_str::<PermissionConfig>(&saved).ok())
            .and_then(|config| Self::from_config(&config).ok())
            .unwrap_or_default()
    }
}

/// The saved limits; limits that cannot be read fall back to the defaults.
/// A name stands in a heading of what the agent reads, so it is one line.
pub(crate) fn is_agent_name(name: &str) -> bool {
    !name.trim().is_empty() && guidelines::is_one_line(name)
}

/// Stands for any project when a command is only tried.
const SOME_PROJECT: &str = if cfg!(windows) {
    "C:/phoenix-project"
} else {
    "/phoenix-project"
};

/// Longer than the id of any character a window offers.
const CHARACTER_ID_LIMIT: usize = 32;

/// The windows know which characters there are; here an id only has to look
/// like one.
fn is_character_id(id: &str) -> bool {
    (1..=CHARACTER_ID_LIMIT).contains(&id.len())
        && id
            .chars()
            .all(|char| char.is_ascii_lowercase() || char == '-')
}

/// The saved agents. A session whose agent cannot be read back may do
/// nothing, so a lost list opens nothing.
fn load_definitions(recorder: &Recorder) -> Vec<AgentDefinition> {
    recorder.setting_as(AGENT_DEFINITIONS, |saved| each_readable(Some(saved)))
}

fn store_definitions(
    recorder: &Recorder,
    definitions: &[AgentDefinition],
) -> Result<(), StoreError> {
    let saved = serde_json::to_string(definitions).expect("definitions serialise");
    recorder.set_setting(AGENT_DEFINITIONS, &saved)
}

fn load_limits(recorder: &Recorder) -> AgentLimits {
    recorder
        .setting(AGENT_LIMITS)
        .ok()
        .flatten()
        .and_then(|saved| serde_json::from_str::<AgentLimits>(&saved).ok())
        .filter(|limits| are_valid(*limits))
        .unwrap_or_default()
}

fn are_valid(limits: AgentLimits) -> bool {
    limits.max_running_turns > 0
        && limits
            .compact_at_tokens
            .is_none_or(|at| at >= LEAST_COMPACT_AT)
}

/// What became of a command that asked for secrets.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SecretRun {
    pub ran: bool,
    /// The command's output with the values masked, or why it did not run.
    pub output: String,
}

impl SecretRun {
    fn not_run(reason: &str) -> Self {
        Self {
            ran: false,
            output: reason.to_owned(),
        }
    }
}

/// What the agent is told of a call that may not run.
fn refusal(reason: DenyReason) -> &'static str {
    match reason {
        DenyReason::Outside => {
            "Refused: this session has no project. Its file tools reach only its own \
                         temporary folder; the user can add a file to it."
        }
        DenyReason::Floor => {
            "Refused: agents may not touch sign-in files or folders Phoenix keeps."
        }
        DenyReason::PolicyFile => REFUSED_BY_POLICY,
        DenyReason::UserRule => "Refused by a rule the user wrote.",
        DenyReason::Permission => "Refused: this agent may not do that.",
        DenyReason::Vault => "Refused: the vault is not open to this agent.",
        DenyReason::Memory => {
            "Refused: the user has the memory off, or this session has no project."
        }
        DenyReason::Room => "Refused: the project's room is closed.",
        DenyReason::Computer => {
            "Refused: the user has working in other programs off, or another agent \
                         asked for this turn."
        }
        DenyReason::ProgramClosed => {
            "Refused: that program is not open to this chat. Ask for it with `open`."
        }
        DenyReason::OnlyShown => {
            "Refused: this program is open to you with `only_show`: look at it and `point`, and \
                         the user does it. To act in it yourself, ask with `open` again."
        }
        DenyReason::PasswordField => PASSWORD_FIELD,
        DenyReason::Browser => "Refused: the user has the browser of the agents off.",
        DenyReason::SecretField => CLOSED_FIELD,
        DenyReason::Phone => {
            "Refused: no phone of the user is there that you may use. They open it to you in \
             Phoenix's settings on this computer and on the phone."
        }
        DenyReason::NoPlan | DenyReason::NotInPlan => plan_refusal(reason),
        DenyReason::Unnamed => {
            "Refused: no rule of this routine names it, and nobody is there to ask. Go on without \
                         it and say at the end what you left out."
        }
    }
}

const PASSWORD_FIELD: &str =
    "Refused: what is typed there is hidden, so only the user types it. Ask them to.";
const REFUSED_BY_POLICY: &str = "Refused: the policy file of this computer does not allow it.";
/// How Phoenix closes a card whose call the plan has come to hold back.
/// The agent that asked is gone.
const WITHDRAWN: Resolution = Resolution {
    decision: Decision::Deny,
    source: DecisionSource::Error,
};
const ALLOWED_BY_RULE: Resolution = Resolution {
    decision: Decision::AllowOnce,
    source: DecisionSource::Rule,
};
const HELD_BY_PLAN: Resolution = Resolution {
    decision: Decision::Deny,
    source: DecisionSource::Plan,
};

fn plan_refusal(reason: DenyReason) -> &'static str {
    match reason {
        DenyReason::NotInPlan => plan::NOT_IN_PLAN,
        _ => plan::PLAN_FIRST,
    }
}

/// Claude's own tool for the skills its program finds.
const SKILL_TOOL: &str = "Skill";
/// What a secret request's fingerprint is taken over, beside its input.
const SECRET_REQUEST: &str = "run_with_secret";

/// The values the user gives for one secret request; `None` declines it.
type SecretAnswer = Option<BTreeMap<String, String>>;

/// The answer the agent's helper gets.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BrokerAnswer {
    pub allow: bool,
    pub message: String,
    /// What the tool is to run with instead of the input asked about.
    pub updated_input: Option<Value>,
}

impl BrokerAnswer {
    fn allowed(message: &str) -> Self {
        Self {
            allow: true,
            message: message.to_owned(),
            updated_input: None,
        }
    }

    fn denied(message: &str) -> Self {
        Self {
            allow: false,
            message: message.to_owned(),
            updated_input: None,
        }
    }
}

struct SessionEntry {
    agent: AgentKind,
    model: Option<String>,
    /// The user's agent the session runs as.
    definition_id: Option<String>,
    commands: mpsc::Sender<Command>,
    task: Option<JoinHandle<()>>,
    cwd: PathBuf,
    /// It has no project; `cwd` is a scratch folder it is kept in.
    confined: bool,
    /// What the user allowed "for this session".
    grants: Vec<SessionGrant>,
    /// The user speaks with it, and wants to be asked only what matters.
    goes_ahead: bool,
    /// They said aloud that they want no question at all from there on.
    asks_nothing: bool,
    /// The routine it is a run of.
    routine_id: Option<String>,
    /// The searches that went ahead because of that.
    searched: HashSet<String>,
    /// Another agent asked for the turn it is in, or was in last, and might
    /// do this much itself.
    turn_limit: Option<AgentPermissions>,
}

/// What goes along with the words, as long as anybody would read it.
fn aside_of(spoken: Option<&SpokenChat>) -> Option<String> {
    let aside = spoken?.aside.as_deref()?.trim();
    let aside: String = aside.chars().take(LONGEST_ASIDE).collect();
    (!aside.is_empty()).then_some(aside)
}

fn spoken_to(spoken: SpokenChat) -> EventKind {
    let SpokenChat {
        goes_ahead,
        asks_nothing,
        beside,
        beside_session,
        aside: _,
    } = spoken;
    EventKind::SpokenTo {
        goes_ahead,
        asks_nothing,
        beside,
        beside_session,
    }
}

impl SessionEntry {
    /// Whether nobody but Phoenix asks about the call. The CLI asks a second
    /// time about a search it was let only where a hook of the user is in the
    /// way, and that is not for Phoenix to answer.
    fn is_own_question(&mut self, call: ToolCall<'_>, tool_use_id: Option<&str>) -> bool {
        call.tool != WEB_SEARCH_TOOL
            || tool_use_id.is_some_and(|id| self.searched.insert(id.to_owned()))
    }
}

/// What a session is told through, and the task that runs it.
type Running = (mpsc::Sender<Command>, Option<JoinHandle<()>>);

/// Stops a session and waits until its agent is gone.
async fn end((commands, task): Running) {
    // A closed channel means the session has already ended.
    let _ = commands.send(Command::Stop).await;
    if let Some(task) = task {
        let _ = tokio::time::timeout(STOP_WAIT, task).await;
    }
}

pub struct Core<L: AgentLauncher> {
    launcher: Arc<L>,
    recorder: Arc<Recorder>,
    awake: Arc<AwakeCounter>,
    shared: Arc<Shared>,
    secrets: Approvals<SecretAnswer>,
    local_api: LocalApi,
    finish_notices: FinishNotices,
    watcher: Watcher,
    web_page: WebPage,
    phones: Phones,
    bridge: Bridge,
    /// Held while the listed sessions are read and written back, so two
    /// additions at once cannot lose one.
    listing: Mutex<()>,
    /// Held while guidelines are read and written back.
    editing_guidelines: Mutex<()>,
    slots: Arc<TurnSlots>,
    merges: Arc<MergeQueues>,
    /// Held while a stopped session is continued, so two messages at once
    /// start one agent between them.
    resuming: tokio::sync::Mutex<()>,
    /// The sessions the user took off the list.
    removed: Mutex<BTreeSet<String>>,
    marks: Mutex<Marks>,
    /// What the texts of moved conversations are marked and named with. New
    /// in each run, so nothing in a chat can guess either.
    transfer_key: RandomState,
    /// Where scratch folders are made.
    scratch_base: PathBuf,
    /// The one no session has been started in yet.
    next_scratch: Mutex<Option<PathBuf>>,
    /// Held while a summary is written and kept: one at a time.
    summarising: tokio::sync::Mutex<()>,
    /// What is asked of threads, until somebody tends to it.
    thread_calls: Mutex<Option<mpsc::UnboundedReceiver<ThreadCall>>>,
    board: Board,
}

/// What the core shares with its running sessions: the sessions and the
/// permission questions their agents raise. An agent that asks in its own
/// stream (Codex) is answered from the session, through the same path as
/// a question from the helper.
pub(crate) struct Shared {
    agent_limits: Mutex<AgentLimits>,
    recorder: Arc<Recorder>,
    approvals: Approvals,
    questions: Approvals<Option<Answers>>,
    /// What the policy file of this computer leaves of every choice.
    limits: Arc<Limits>,
    settings: Mutex<Chosen<PermissionSettings>>,
    saved_rules: SavedRules,
    pub(crate) folder_trust: FolderTrust,
    pub(crate) routing: Routing,
    pub(crate) routines: Routines,
    later: LaterMessages,
    pub(crate) triggers: Triggers,
    pub(crate) recipes: Recipes,
    hook_queues: Mutex<HookQueues>,
    /// The usage each agent ran out of last.
    quota_reached: Mutex<HashMap<AgentKind, QuotaWait>>,
    quota_asked_ms: Mutex<u64>,
    local: LocalServers,
    pub(crate) plugins: Plugins,
    pub(crate) mcp: McpServers,
    pub(crate) containers: Containers,
    definitions: Mutex<Vec<AgentDefinition>>,
    roles: Mutex<Vec<AgentRole>>,
    sessions: Mutex<HashMap<String, SessionEntry>>,
    agent_ids: Arc<Mutex<AgentIds>>,
    /// Phoenix's own folders, closed to every tool in every mode.
    protected_paths: Vec<PathBuf>,
    pub(crate) vault: Arc<VaultDoor>,
    pub(crate) memory: Arc<Memories>,
    pub(crate) rooms: Rooms,
    pub(crate) computers: Arc<Computers>,
    pub(crate) phone_hands: PhoneHands,
    pub(crate) browsers: Arc<AgentBrowsers>,
    pub(crate) pages: PagesShown,
    pub(crate) pictures: Pictures,
    pub(crate) plans: Plans,
    pub(crate) drafts: Drafts,
    /// Phoenix's own skills, once their folder is known.
    skills: Option<Arc<OwnSkills>>,
    pub(crate) suggestions: SkillSuggestions,
    pub(crate) new_agents: AgentSuggestions,
    pub(crate) skill_sources: SkillSources,
    /// The way to skills on GitHub, where there is one.
    hub: Option<Arc<SkillHub>>,
    /// The cards each session waits on the user for; a turn that waits for
    /// the user is not silent.
    cards: Mutex<HashMap<String, OpenCards>>,
    /// The agent process of each session that has one.
    processes: Mutex<HashMap<String, u32>>,
    /// Told when an answer opens more than its own call: the cards that wait
    /// look again whether they still need the user.
    opened: watch::Sender<()>,
    /// How often each session's agent died: a card that waited then waits for
    /// a call nobody makes any more.
    losses: Mutex<HashMap<String, u32>>,
    /// For what goes on by itself after a call that only borrowed this. Set
    /// once the first session starts, when nothing changes it any more.
    itself: OnceLock<Weak<Shared>>,
    /// The way to the core for what only it can do about threads.
    thread_calls: mpsc::UnboundedSender<ThreadCall>,
    /// Held while a document is changed.
    documents: Mutex<()>,
}

#[derive(Default)]
struct OpenCards {
    open: u32,
    last_closed: Option<Instant>,
}

/// A card of a session waiting for the user; closed when dropped.
pub(crate) struct OpenCard<'a> {
    shared: &'a Shared,
    session_id: String,
}

impl Drop for OpenCard<'_> {
    fn drop(&mut self) {
        // A session that has ended is forgotten; nothing to count for it.
        if let Some(count) = lock(&self.shared.cards).get_mut(&self.session_id) {
            count.open = count.open.saturating_sub(1);
            count.last_closed = Some(Instant::now());
        }
    }
}

impl<L: AgentLauncher> Core<L> {
    pub fn new(launcher: L, recorder: Recorder, keep_awake: impl KeepAwake) -> Self {
        let settings = PermissionSettings::load(&recorder);
        let limits = load_limits(&recorder);
        let definitions = load_definitions(&recorder);
        let roles = roles::load(&recorder);
        let removed = load_removed(&recorder);
        let marks = marks::load(&recorder);
        let recorder = Arc::new(recorder);
        let policy = Arc::new(Limits::default());
        let slots = TurnSlots::new(limits.max_running_turns);
        let (thread_sender, thread_calls) = mpsc::unbounded_channel();
        let merges = MergeQueues::new(
            Arc::clone(&recorder),
            Arc::clone(&policy),
            Arc::clone(&slots),
        );
        Self {
            merges: Arc::new(merges),
            launcher: Arc::new(launcher),
            local_api: LocalApi::new(Arc::clone(&recorder), Arc::clone(&policy)),
            finish_notices: FinishNotices::new(Arc::clone(&recorder), Arc::clone(&policy)),
            watcher: Watcher::new(Arc::clone(&recorder), Arc::clone(&policy)),
            web_page: WebPage::new(Arc::clone(&recorder), Arc::clone(&policy)),
            phones: Phones::new(Arc::clone(&recorder), Arc::clone(&policy)),
            bridge: Bridge::new(Arc::clone(&recorder), Arc::clone(&policy)),
            board: Board::new(Arc::clone(&recorder)),
            recorder: Arc::clone(&recorder),
            awake: Arc::new(AwakeCounter::new(keep_awake)),
            shared: Arc::new(Shared {
                saved_rules: SavedRules::new(Arc::clone(&recorder)),
                folder_trust: FolderTrust::new(Arc::clone(&recorder)),
                routing: Routing::new(Arc::clone(&recorder)),
                routines: Routines::new(Arc::clone(&recorder), Arc::clone(&policy)),
                later: LaterMessages::new(Arc::clone(&recorder), Arc::clone(&policy)),
                triggers: Triggers::new(Arc::clone(&recorder), Arc::clone(&policy)),
                recipes: Recipes::new(Arc::clone(&recorder)),
                hook_queues: Mutex::default(),
                quota_reached: Mutex::default(),
                quota_asked_ms: Mutex::default(),
                local: LocalServers::new(Arc::clone(&recorder), Arc::clone(&policy)),
                vault: Arc::new(VaultDoor::new(Arc::clone(&recorder), Arc::clone(&policy))),
                memory: Arc::new(Memories::new(Arc::clone(&recorder), Arc::clone(&policy))),
                rooms: Rooms::new(Arc::clone(&recorder)),
                computers: Arc::new(Computers::new(this_computer())),
                phone_hands: PhoneHands::default(),
                browsers: Arc::new(AgentBrowsers::new(
                    Arc::clone(&recorder),
                    Arc::clone(&policy),
                )),
                mcp: McpServers::new(Arc::clone(&recorder), Arc::clone(&policy)),
                containers: Containers::new(Arc::clone(&recorder)),
                plugins: Plugins::new(Arc::clone(&recorder), Arc::clone(&policy)),
                plans: Plans::new(Arc::clone(&recorder)),
                drafts: Drafts::new(Arc::clone(&recorder)),
                skills: None,
                suggestions: SkillSuggestions::new(Arc::clone(&recorder)),
                new_agents: AgentSuggestions::new(Arc::clone(&recorder)),
                skill_sources: SkillSources::new(Arc::clone(&recorder)),
                hub: None,
                pictures: Pictures::default(),
                pages: PagesShown::default(),
                recorder,
                approvals: Approvals::default(),
                questions: Approvals::default(),
                limits: policy,
                agent_limits: Mutex::new(limits),
                settings: Mutex::new(Chosen::new(settings)),
                definitions: Mutex::new(definitions),
                roles: Mutex::new(roles),
                sessions: Mutex::new(HashMap::new()),
                agent_ids: Arc::new(Mutex::new(AgentIds::default())),
                cards: Mutex::new(HashMap::new()),
                processes: Mutex::new(HashMap::new()),
                opened: watch::Sender::new(()),
                losses: Mutex::default(),
                itself: OnceLock::new(),
                thread_calls: thread_sender,
                documents: Mutex::default(),
                protected_paths: Vec::new(),
            }),
            secrets: Approvals::default(),
            listing: Mutex::new(()),
            editing_guidelines: Mutex::new(()),
            slots,
            resuming: tokio::sync::Mutex::new(()),
            removed: Mutex::new(removed),
            marks: Mutex::new(marks),
            transfer_key: RandomState::new(),
            scratch_base: env::temp_dir(),
            next_scratch: Mutex::new(None),
            summarising: tokio::sync::Mutex::new(()),
            thread_calls: Mutex::new(Some(thread_calls)),
        }
    }

    /// Makes the folders of sessions without a project in `base` instead of
    /// the system's temporary folder. Only for tests, as Phoenix removes none.
    pub fn making_scratch_folders_in(self, base: PathBuf) -> Self {
        Self {
            scratch_base: base,
            ..self
        }
    }

    /// Looks for model servers at other ports of this computer than the
    /// known ones. Only for tests, which stand servers in for the real ones.
    pub fn looking_at(mut self, endpoints: Vec<Endpoint>) -> Self {
        Arc::get_mut(&mut self.shared)
            .expect("the ports are set before any session starts")
            .local
            .set_endpoints(endpoints);
        self
    }

    /// Closes `paths` (Phoenix's data folder) to every tool, whatever the
    /// settings say. Called before any session starts.
    pub fn protecting(mut self, paths: Vec<PathBuf>) -> Self {
        Arc::get_mut(&mut self.shared)
            .expect("protected paths are set before any session starts")
            .protected_paths = paths;
        self
    }

    /// Finds the recipes in `folder`. Called before any session starts.
    pub fn with_recipes(mut self, folder: PathBuf) -> Self {
        self.shared_before_start().recipes.keep_in(folder);
        self
    }

    /// Tells every agent of these skills. Called before any session starts.
    pub fn with_skills(mut self, skills: Arc<OwnSkills>) -> Self {
        Arc::get_mut(&mut self.shared)
            .expect("the skills are set before any session starts")
            .skills = Some(skills);
        self
    }

    /// Holds everything to the policy file at `path`, if there is one, and
    /// closes its folder to every tool. `None` when the system did not say
    /// where the file belongs; the strictest limits hold then.
    pub fn held_to_policy(self, path: Option<PathBuf>) -> Self {
        self.shared.limits.follow(path);
        self
    }

    /// What the policy file allows.
    pub fn limits(&self) -> &Limits {
        &self.shared.limits
    }

    /// Reads the policy file again. What it says holds from the next tool
    /// call on, and for a card that waits when it is answered; a session it
    /// allows no longer is stopped.
    pub async fn read_policy_again(&self) -> PolicyReport {
        self.shared.limits.read_again();
        self.shared.plugins.tell_changed();
        self.stop_closed_sessions().await;
        self.tell_all(|| Command::AccessChanged).await;
        self.shared.limits.report()
    }

    /// Keeps the copies of the user's plugins in `folder`. Without it none is
    /// taken in.
    pub fn with_plugins(mut self, folder: PathBuf) -> Self {
        self.shared_before_start().plugins.keep_in(folder);
        self
    }

    /// Keeps the values of MCP servers, of plugins and of the logins for the agents'
    /// browser, the keys of the local API and the webhook and the address of
    /// the finish notice in `vault`. Called before any session starts, like
    /// the next one.
    pub fn keeping_values_in(mut self, vault: impl SecretVault) -> Self {
        let vault: Arc<dyn SecretVault> = Arc::new(vault);
        self.local_api.set_vault(Arc::clone(&vault));
        self.finish_notices.set_vault(Arc::clone(&vault));
        self.shared_before_start()
            .plugins
            .set_vault(Arc::clone(&vault));
        self.bridge.set_vault(Arc::clone(&vault));
        self.phones.set_vault(Arc::clone(&vault));
        let shared = self.shared_before_start();
        shared.triggers.set_vault(Arc::clone(&vault));
        Arc::get_mut(&mut shared.browsers)
            .expect("no chat has one yet")
            .set_vault(Arc::clone(&vault));
        shared.containers.set_vault(Arc::clone(&vault));
        shared.mcp.set_vault(vault);
        self
    }

    /// Where the agent CLIs keep MCP servers the user may import.
    pub fn importing_from(mut self, files: Vec<CliFile>) -> Self {
        self.mcp_before_start().set_cli_files(files);
        self
    }

    fn mcp_before_start(&mut self) -> &mut McpServers {
        &mut self.shared_before_start().mcp
    }

    fn shared_before_start(&mut self) -> &mut Shared {
        Arc::get_mut(&mut self.shared).expect("no session has started yet")
    }

    /// The MCP servers the user gives to the agents.
    pub fn mcp(&self) -> &McpServers {
        &self.shared.mcp
    }

    /// Sends finish notices through `net` instead of the internet. Only for
    /// tests.
    pub fn sending_through(mut self, net: Arc<dyn NoticeNet>) -> Self {
        self.finish_notices.set_net(net);
        self
    }

    /// Asks `net` instead of the chat app. Only for tests.
    pub fn bridging_over(mut self, net: Arc<dyn BridgeNet>) -> Self {
        self.bridge.set_net(net);
        self
    }

    /// The small message after each turn.
    pub fn finish_notices(&self) -> &FinishNotices {
        &self.finish_notices
    }

    /// Whether Phoenix may be opened in the user's browser.
    pub fn web_page(&self) -> &WebPage {
        &self.web_page
    }

    /// The door for scripts of this computer.
    /// Has agents in containers ask `port` of this computer in place of their
    /// provider. For tests, which have none.
    pub fn asking_models_at(mut self, port: u16) -> Self {
        self.shared_before_start().containers.ask_models_at(port);
        self
    }

    pub fn containers(&self) -> &Containers {
        &self.shared.containers
    }

    pub fn local_api(&self) -> &LocalApi {
        &self.local_api
    }

    /// Which second model looks at the agents' calls, for the window alone.
    pub fn set_watcher(&self, request: WatcherRequest) -> Result<WatcherReply, StoreError> {
        self.watcher.answer(request, &self.shared.local)
    }

    /// The model that looks at the agents' calls now, if any does.
    pub fn watching(&self) -> Option<AskedModel> {
        self.watcher.watching()
    }

    /// Asks a model one thing outside every session. It has no tool, and
    /// nothing is asked of a provider the policy keeps out.
    async fn ask(&self, model: &AskedModel, question: &str) -> Option<Answer> {
        self.shared.check_provider(model.agent).ok()?;
        if model.agent != AgentKind::Local {
            return self
                .launcher
                .answer(model.agent, &model.model, question)
                .await;
        }
        let (endpoint, name) = self.shared.local.place_of(&model.model)?;
        let text = phoenix_local::answer(endpoint, &name, question).await?;
        Some(Answer {
            text,
            models: vec![ModelSpend {
                model: name,
                input_tokens: 0,
                cache_read_tokens: 0,
                cache_write_tokens: 0,
                output_tokens: 0,
                cost_micro_usd: Some(0),
            }],
        })
    }

    /// Has the watcher's model look at what a session did. What it finds
    /// goes into the chat, and nowhere else.
    pub async fn watch(&self, seen: &Watched) -> Result<(), CoreError> {
        let Some(look) = self.watcher.look(seen, &self.shared.local, now_ms()) else {
            return Ok(());
        };
        let answer = match &look.question {
            Ok(question) => self.ask(&look.model, question).await,
            Err(_) => None,
        };
        let answer = answer.map(|answer| answer.text);
        if let Some(told) = self.watcher.told(seen, &look, answer.as_deref()) {
            self.recorder.record(&seen.session_id, &told)?;
        }
        Ok(())
    }

    /// The merge queues of the user's projects, for the window alone.
    pub fn merges(&self) -> &Arc<MergeQueues> {
        &self.merges
    }

    /// Whether a session of each agent could be started now, and if not,
    /// why.
    pub async fn agent_status(&self) -> Vec<AgentReport> {
        let mut reports = self.launcher.status().await;
        reports.extend(self.shared.plugins.agents_report());
        for report in &mut reports {
            if !self.shared.allows(report.agent) {
                report.state = AgentState::NotAllowed;
            }
        }
        reports
    }

    pub fn agent_limits(&self) -> AgentLimits {
        *lock(&self.shared.agent_limits)
    }

    /// Saves the limits and applies them to the next turn; running turns go
    /// on. Answers whether the window should now warn about usage: the
    /// first time the limit goes past eight, and never again.
    pub fn save_agent_limits(&self, limits: AgentLimits) -> Result<bool, CoreError> {
        if !are_valid(limits) {
            return Err(CoreError::InvalidLimit);
        }
        let saved = serde_json::to_string(&limits).expect("agent limits serialise");
        self.recorder.set_setting(AGENT_LIMITS, &saved)?;
        *lock(&self.shared.agent_limits) = limits;
        self.slots.set_limit(limits.max_running_turns);
        let warn = limits.max_running_turns > USAGE_WARNING_ABOVE
            && self.recorder.setting(USAGE_WARNING_SHOWN)?.is_none();
        if warn {
            self.recorder.set_setting(USAGE_WARNING_SHOWN, "true")?;
        }
        Ok(warn)
    }

    /// Holds back every new turn until `resume_all`, and suspends every
    /// agent. One whose turn runs but cannot be suspended is stopped.
    pub async fn pause_all(&self) {
        self.slots.set_paused(true);
        self.tell_all(|| Command::Suspend).await;
    }

    pub async fn resume_all(&self) {
        self.tell_all(|| Command::Resume).await;
        self.slots.set_paused(false);
    }

    async fn tell_all(&self, command: impl Fn() -> Command) {
        let sessions: Vec<mpsc::Sender<Command>> = lock(&self.shared.sessions)
            .values()
            .map(|entry| entry.commands.clone())
            .collect();
        for session in sessions {
            // A closed channel means the session has already ended.
            let _ = session.send(command()).await;
        }
    }

    pub fn paused(&self) -> bool {
        self.slots.paused()
    }

    /// Applies settings for this run only; nothing is saved.
    pub fn set_permission_settings(&self, settings: PermissionSettings) {
        *lock(&self.shared.settings) = Chosen::new(settings);
    }

    /// What holds now: the user's choice, or less where the policy file
    /// allows less.
    pub fn permission_config(&self) -> PermissionConfig {
        self.shared.settings().to_config()
    }

    /// Saves the settings, then applies them to the next tool call. What
    /// Codex may do unasked holds from its next turn; a turn that runs with
    /// more than it may have now is stopped. Nothing
    /// changes when a rule is not valid, the policy file allows less or the
    /// settings cannot be saved.
    pub async fn save_permission_config(&self, config: PermissionConfig) -> Result<(), CoreError> {
        let wanted = PermissionSettings::from_config(&config)?;
        {
            let mut settings = lock(&self.shared.settings);
            let changed = settings.changed_to(wanted, &self.shared.limits)?;
            self.recorder
                .set_setting(PERMISSION_SETTINGS, &changed.to_saved())?;
            *settings = changed;
        }
        self.shared.close_computers_if_off();
        self.tell_all(|| Command::AccessChanged).await;
        Ok(())
    }

    /// What the saved settings make of `command` in a project of the user's.
    /// Nothing runs, and answers kept for one project do not count.
    pub fn try_command(&self, command: &str) -> CommandTrial {
        let settings = self.shared.settings();
        let policy = Policy {
            shell_mode: settings.shell_mode,
            rules: settings.rules,
            protected_paths: self.shared.closed_paths(),
            secret_files_unasked: settings.secret_files_unasked,
            opened: settings.opened,
            ceiling: self.shared.limits.ceiling(AgentKind::default()),
            ..Policy::for_project(SOME_PROJECT)
        };
        let (decision, rule) = policy.try_command(command);
        CommandTrial {
            decision,
            rule: rule.map(str::to_owned),
        }
    }

    /// The kept answers that have not run out, also while the setting that
    /// applies them is off.
    pub fn saved_rules(&self) -> Result<Vec<SavedRule>, CoreError> {
        Ok(self.shared.saved_rules.valid()?)
    }

    pub fn remove_saved_rule(&self, id: &str) -> Result<(), CoreError> {
        Ok(self.shared.saved_rules.remove(id)?)
    }

    /// Whether a session would be refused every call that names something in
    /// `folder`, even one started there with nothing left to ask.
    pub fn is_closed_to_agents(&self, folder: &Path) -> bool {
        Policy {
            shell_mode: ShellMode::NeverAsk,
            protected_paths: self.shared.closed_paths(),
            opened: self.shared.settings().opened,
            ..Policy::for_project(folder)
        }
        .closes(folder)
    }

    /// Whether `folder` is Phoenix's own or below it.
    pub(crate) fn is_own_folder(&self, folder: &Path) -> bool {
        let own = self.shared.own_folders();
        own.iter().any(|own| is_inside(folder, own))
    }

    /// The user's vault, for the window.
    pub fn vault(&self) -> &Arc<VaultDoor> {
        &self.shared.vault
    }

    /// Backups of the store at `database`, which `key` opens.
    pub fn backups(&self, database: PathBuf, key: DatabaseKey) -> Backups {
        let vault = Arc::clone(&self.shared.vault);
        Backups::new(Arc::clone(&self.recorder), vault, database, key)
    }

    /// Folders that cannot hold the vault: Phoenix's own, and those an
    /// agent works in now.
    pub fn folders_in_use(&self) -> Vec<PathBuf> {
        let sessions = lock(&self.shared.sessions);
        let working = sessions
            .values()
            .filter(|entry| !entry.commands.is_closed())
            .map(|entry| entry.cwd.clone());
        self.own_folders().into_iter().chain(working).collect()
    }

    /// Phoenix's own data and the policy file's folder, which nothing else
    /// may lie in.
    pub fn own_folders(&self) -> Vec<PathBuf> {
        self.shared.own_folders()
    }

    /// One call of a vault tool, from the helper that has `key`.
    pub async fn use_vault(&self, key: &str, tool: VaultTool, input: &Value) -> VaultAnswer {
        self.shared.use_vault(key, tool, input).await
    }

    /// One call of a tool for the memory, from the helper that has `key`.
    pub async fn use_memory(&self, key: &str, tool: MemoryTool, input: &Value) -> MemoryAnswer {
        match self.shared.memory.session_of(key) {
            Some(session_id) => self.shared.use_memory(&session_id, tool, input).await,
            None => MemoryAnswer::closed(),
        }
    }

    /// What holds of the memory's settings.
    pub fn memory_settings(&self) -> MemorySettings {
        self.shared.memory.settings()
    }

    /// What the window asks of the memory.
    pub fn memory(&self, request: MemoryRequest) -> Result<MemoryReply, CoreError> {
        let sessions = self.sessions()?;
        self.shared.memory.answer(request, &sessions)
    }

    /// Has a model look for memories that say the same, if the user wants
    /// that and it is time; see [`crate::memory`]. What it finds waits for
    /// the user.
    pub async fn merge_memories(&self) -> Result<(), CoreError> {
        let memory = &self.shared.memory;
        let _merging = memory.merging.lock().await;
        for project in memory.projects_to_merge(now_ms())? {
            // Either may have changed while the last question was asked.
            let model = memory
                .merge_model()
                .filter(|model| self.shared.allows(model.agent));
            let question = memory.question(&project, now_ms())?;
            let (Some(model), Some(question)) = (model, question) else {
                break;
            };
            let answer = self.ask(&model, &question.text).await;
            memory.take_answer(&question, model.agent, answer, now_ms())?;
        }
        Ok(())
    }

    /// Shows a small page of the agent's in its session's chat.
    pub async fn show_app(&self, session_id: &str, draft: AppDraft) -> AppAnswer {
        let is_running = lock(&self.shared.sessions)
            .get(session_id)
            .is_some_and(|entry| !entry.commands.is_closed());
        if !is_running {
            return AppAnswer::refused("Not shown: no such running session.");
        }
        let (shared, session_id) = (Arc::clone(&self.shared), session_id.to_owned());
        tokio::task::spawn_blocking(move || {
            page::show(&shared.recorder, &shared.pages, &session_id, &draft)
        })
        .await
        .unwrap_or_else(|_| AppAnswer::refused("Phoenix could not finish this."))
    }

    /// One call of a tool for the plan, from the helper that has `key`.
    pub async fn use_plan(&self, key: &str, tool: PlanTool, input: &Value) -> PlanReply {
        match self.shared.plans.session_of(key) {
            Some(session_id) => {
                let early = (tool == PlanTool::Propose)
                    .then(|| self.shared.plans.take_answer(&session_id, input))
                    .flatten();
                match early {
                    Some(reply) => reply,
                    None => self.shared.use_plan(&session_id, tool, input).await,
                }
            }
            None => PlanReply::refused("Refused: no such running session."),
        }
    }

    /// Asks for a plan first in the session, or no longer. Only the user
    /// does; it holds from the next tool call on.
    pub async fn set_plan_gate(&self, session_id: &str, on: bool) -> Result<(), CoreError> {
        if self.recorder.events_after(session_id, 0)?.is_empty() {
            return Err(CoreError::UnknownSession);
        }
        self.shared.plans.set_gate(session_id, on)?;
        // A card that waits may be for a call the plan now holds back.
        self.shared.opened.send_replace(());
        // Codex may have been started with more than it may have now. A
        // session that does not run looks at the plan when it starts.
        let _ = self.command(session_id, Command::AccessChanged).await;
        Ok(())
    }

    /// Has the session run on another model, or work harder, from its next
    /// turn on. Only the user does; no routing rule has a say in it any more.
    pub async fn change_model(
        &self,
        session_id: &str,
        model: Option<String>,
        effort: Option<String>,
    ) -> Result<(), CoreError> {
        // So that a session that is just being continued hears of it too.
        let _resuming = self.resuming.lock().await;
        let record = self.recorder.events_after(session_id, 0)?;
        // One that has just been started has not announced itself yet.
        let running = lock(&self.shared.sessions)
            .get(session_id)
            .map(|entry| entry.agent);
        let agent = handoff::started_agent(&record)
            .or(running)
            .ok_or(CoreError::UnknownSession)?;
        self.shared.check_provider(agent)?;
        check_choice(agent, model.as_deref(), effort.as_deref())?;
        if self.shared.is_closed_local(agent, model.as_deref()) {
            return Err(CoreError::LocalModelUnavailable);
        }
        // Its model names the plugin; another one's agent knows nothing of the
        // conversation.
        if agent == AgentKind::Plugin {
            return Err(CoreError::InvalidModel);
        }
        let changed = EventKind::ModelChanged {
            model: model.clone(),
            effort: effort.clone(),
        };
        self.recorder.record(session_id, &changed)?;
        // One that does not run reads it off its record when it goes on.
        let _ = self
            .command(session_id, Command::ModelChanged { model, effort })
            .await;
        Ok(())
    }

    /// Asks the session's agent what fills its context.
    pub async fn measure_context(&self, session_id: &str) {
        // One that does not run has nobody to ask.
        let _ = self.command(session_id, Command::MeasureContext).await;
    }

    /// Has the session's agent sum the conversation up.
    pub async fn compact_session(&self, session_id: &str) -> Result<(), CoreError> {
        let record = self.recorder.events_after(session_id, 0)?;
        let agent = handoff::started_agent(&record).ok_or(CoreError::UnknownSession)?;
        if !can_compact(agent) {
            return Err(CoreError::NotCompactable);
        }
        self.send(session_id, Message::to_compact(), Delivery::Queue)
            .await?;
        Ok(())
    }

    /// The user's answer to the plan they saw.
    pub fn answer_plan(
        &self,
        request_id: &str,
        fingerprint: &str,
        approve: bool,
    ) -> Result<(), AnswerError> {
        self.shared.plans.answer(request_id, fingerprint, approve)
    }

    /// The windows the user can take a picture of; `None` where they cannot.
    pub fn picture_windows(&self) -> Option<Vec<PictureWindow>> {
        Pictures::windows(&self.shared.computers)
    }

    /// A picture of one window, which goes nowhere until a message names it.
    pub fn take_picture(&self, window: &str) -> Option<TakenPicture> {
        self.shared.pictures.take(&self.shared.computers, window)
    }

    pub fn keep_picture(&self, name: &str, png: String) -> Option<TakenPicture> {
        self.shared.pictures.keep(name, png)
    }

    pub fn forget_picture(&self, id: &str) {
        self.shared.pictures.forget(&[id.to_owned()]);
    }

    /// The pictures for a message to `agent`. A local model takes none.
    fn pictures_named(
        &self,
        ids: &[String],
        agent: Option<AgentKind>,
    ) -> Result<Vec<Arc<Picture>>, CoreError> {
        let pictures = self.shared.pictures.named(ids);
        pictures
            .filter(|pictures| pictures.is_empty() || agent != Some(AgentKind::Local))
            .ok_or(CoreError::UnknownPicture)
    }

    /// The agent of a session that runs now.
    fn agent_of(&self, session_id: &str) -> Option<AgentKind> {
        let sessions = lock(&self.shared.sessions);
        sessions.get(session_id).map(|entry| entry.agent)
    }

    /// Shows the user a draft of settings, from the helper that has `key`.
    pub fn propose_settings(&self, key: &str, input: &Value) -> DraftReply {
        match self.shared.plans.session_of(key) {
            Some(session_id) => self.shared.drafts.propose(&session_id, input),
            None => DraftReply::refused("Not shown: no such running session."),
        }
    }

    /// One skill's text, for the helper that has `key`.
    pub async fn use_skill(&self, key: &str, input: &Value) -> SkillAnswer {
        match self.shared.plans.session_of(key) {
            Some(session_id) => self.shared.use_skill(&session_id, input).await,
            None => SkillAnswer::refused("Refused: no such running session."),
        }
    }

    /// Shows the user a skill, from the helper that has `key`.
    pub async fn suggest_skill(&self, key: &str, input: &Value) -> SkillAnswer {
        match self.shared.plans.session_of(key) {
            Some(session_id) => self.shared.suggest_skill(&session_id, input).await,
            None => SkillAnswer::refused("Refused: no such running session."),
        }
    }

    /// One step on the user's phone, for the helper that has `key`.
    pub async fn use_phone(&self, key: &str, input: &Value) -> PhoneStepAnswer {
        match self.shared.plans.session_of(key) {
            Some(session_id) => self.shared.use_phone(&session_id, input).await,
            None => PhoneStepAnswer::refused("Refused: no such running session."),
        }
    }

    /// The weather, for the helper that has `key`.
    pub async fn weather(&self, key: &str, input: &Value) -> WeatherAnswer {
        match self.shared.plans.session_of(key) {
            Some(session_id) => self.shared.weather(&session_id, input).await,
            None => WeatherAnswer::refused("Refused: no such running session."),
        }
    }

    /// Adds the skill the user saw, or puts it aside; `None` for the latter.
    pub fn answer_skill_suggestion(
        &self,
        session_id: &str,
        suggestion_id: &str,
        fingerprint: &str,
        add: bool,
    ) -> Result<Option<SkillChanged>, SuggestionError> {
        let skills = self.shared.skills.as_deref().filter(|_| add);
        let suggestions = &self.shared.suggestions;
        suggestions.answer(session_id, suggestion_id, fingerprint, skills)
    }

    /// What the user does with the draft they saw; gives what the window is
    /// to change.
    pub fn answer_settings_draft(
        &self,
        session_id: &str,
        draft_id: &str,
        fingerprint: &str,
        answer: DraftAnswer,
    ) -> Result<Vec<LookChoice>, DraftError> {
        let drafts = &self.shared.drafts;
        drafts.answer(session_id, draft_id, fingerprint, answer)
    }

    /// The text of the file a user may attach to a bug report.
    pub fn diagnostic_package(&self, agents: &[AgentReport]) -> Result<String, CoreError> {
        let created_at_ms = now_ms();
        let from_ms = created_at_ms.saturating_sub(diagnostics::PERIOD_MS);
        Ok(diagnostics::package(&diagnostics::Facts {
            created_at_ms,
            agents,
            settings: &self.permission_config(),
            saved_rules: self.saved_rules()?.len(),
            max_running_turns: self.agent_limits().max_running_turns,
            events: &self.recorder.events_since(from_ms)?,
        }))
    }

    pub fn guidelines(&self) -> Result<Vec<Guideline>, CoreError> {
        Ok(self.shared.guidelines()?)
    }

    /// Replaces the user's guidelines.
    pub fn save_guidelines(&self, guidelines: &[Guideline]) -> Result<(), CoreError> {
        let _editing = lock(&self.editing_guidelines);
        self.store_guidelines(guidelines)
    }

    fn store_guidelines(&self, guidelines: &[Guideline]) -> Result<(), CoreError> {
        if !guidelines::are_valid(guidelines) {
            return Err(CoreError::InvalidGuideline);
        }
        let saved = serde_json::to_string(guidelines).expect("guidelines serialise");
        self.recorder.set_setting(GUIDELINES, &saved)?;
        Ok(())
    }

    /// Adds the lines the user picked from `path` as guidelines for the
    /// project in `folder`; one it already has is not added twice. What a
    /// file brings never becomes general.
    pub fn import_guidelines(
        &self,
        path: &Path,
        folder: &str,
        texts: &[String],
    ) -> Result<Vec<Guideline>, CoreError> {
        // The file may have changed since the user looked at it: only what
        // they saw may come in.
        let offered = guideline_candidates(path)?;
        if !texts
            .iter()
            .all(|text| offered.iter().any(|line| line.text == *text))
        {
            return Err(CoreError::FileChanged);
        }
        let scope = GuidelineScope::Project {
            folder: folder.to_owned(),
        };
        let _editing = lock(&self.editing_guidelines);
        let mut guidelines = self.guidelines()?;
        for text in texts {
            let known = |rule: &Guideline| rule.text == *text && rule.scope == scope;
            if !guidelines.iter().any(known) {
                guidelines.push(Guideline {
                    id: new_id(),
                    text: text.clone(),
                    label: String::new(),
                    on: true,
                    scope: scope.clone(),
                });
            }
        }
        self.store_guidelines(&guidelines)?;
        Ok(guidelines)
    }

    /// The text the agent would be given in `cwd`.
    pub fn instructions(
        &self,
        definition_id: Option<&str>,
        cwd: &Path,
    ) -> Result<String, CoreError> {
        if definition_id.is_some_and(|id| self.shared.definition(id).is_none()) {
            return Err(CoreError::InvalidDefinition);
        }
        let given = self.shared.instructions(definition_id, cwd)?;
        Ok(given.unwrap_or_default())
    }

    pub fn agent_definitions(&self) -> Vec<AgentDefinition> {
        lock(&self.shared.definitions).clone()
    }

    /// Replaces the user's agents; what changed holds from the next tool
    /// call on. A running session that can no longer be held to its
    /// agent's permissions is stopped.
    pub async fn save_agent_definitions(
        &self,
        definitions: Vec<AgentDefinition>,
    ) -> Result<(), CoreError> {
        let ids: HashSet<&str> = definitions.iter().map(|agent| agent.id.as_str()).collect();
        let named = definitions.iter().all(|agent| {
            !agent.id.is_empty()
                && is_agent_name(&agent.name)
                && guidelines::is_one_line(&agent.role)
                && agent.runs_on.as_ref().is_none_or(is_model)
                && agent.effort.as_deref().is_none_or(is_effort)
                && agent.character.as_deref().is_none_or(is_character_id)
        });
        if !named || ids.len() != definitions.len() {
            return Err(CoreError::InvalidDefinition);
        }
        {
            // Held while it is stored, so that an agent added meanwhile is on
            // both lists or on none.
            let mut kept = lock(&self.shared.definitions);
            store_definitions(&self.recorder, &definitions)?;
            *kept = definitions;
        }
        self.hold_to_definitions().await;
        Ok(())
    }

    pub fn agent_roles(&self) -> Vec<AgentRole> {
        lock(&self.shared.roles).clone()
    }

    /// What becomes of each of the user's agents within its role.
    pub fn agent_standings(&self) -> Vec<AgentStanding> {
        let roles = self.agent_roles();
        self.agent_definitions()
            .iter()
            .map(|agent| roles::standing(agent, &roles))
            .collect()
    }

    /// Replaces the user's roles, which holds like
    /// [`Core::save_agent_definitions`]. One that an agent has is not
    /// removed: it is taken from the agent first, so that what this opens is
    /// a change to the agent.
    pub async fn save_agent_roles(&self, roles: Vec<AgentRole>) -> Result<(), CoreError> {
        let removed = |id: &str| !roles.iter().any(|role| role.id == id);
        let is_missed = lock(&self.shared.roles).iter().any(|role| {
            removed(&role.id)
                && lock(&self.shared.definitions)
                    .iter()
                    .any(|agent| agent.role_id.as_ref() == Some(&role.id))
        });
        if is_missed || !roles::are_valid(&roles) {
            return Err(CoreError::InvalidRole);
        }
        roles::save(&self.recorder, &roles)?;
        *lock(&self.shared.roles) = roles;
        self.hold_to_definitions().await;
        Ok(())
    }

    /// Lets what the user's agents may do now hold in the running sessions.
    async fn hold_to_definitions(&self) {
        self.stop_unenforceable_sessions().await;
        self.tell_all(|| Command::AccessChanged).await;
    }

    async fn stop_unenforceable_sessions(&self) {
        let loose: Vec<mpsc::Sender<Command>> = lock(&self.shared.sessions)
            .values()
            .filter(|entry| {
                let permissions = self.shared.permissions_of(entry.definition_id.as_deref());
                !can_enforce(entry.agent, permissions)
            })
            .map(|entry| entry.commands.clone())
            .collect();
        for commands in loose {
            // A closed channel means the session has already ended.
            let _ = commands.send(Command::Stop).await;
        }
    }

    /// The models `agent` offers now.
    pub async fn models(&self, agent: AgentKind) -> Result<Vec<AgentModel>, CoreError> {
        self.shared.check_provider(agent)?;
        if agent == AgentKind::Plugin {
            return Ok(self.shared.plugins.agents());
        }
        let models = self
            .launcher
            .models(agent)
            .await
            .map_err(|failure| match failure {
                ModelsError::NotReady(state) => CoreError::AgentNotReady(state),
                ModelsError::NoAnswer => CoreError::ModelsUnavailable,
            })?;
        self.shared.routing.note_models(agent, &models);
        Ok(models)
    }

    /// Looks for local models, if the user lets Phoenix look.
    pub async fn local_models(&self) -> LocalModels {
        self.shared.local.look().await
    }

    /// Lets Phoenix look for local models, or stops it and every session
    /// that talks to one.
    pub async fn set_local_model_finding(&self, find: bool) -> Result<(), CoreError> {
        self.shared.local.set_find(find)?;
        self.stop_closed_sessions().await;
        Ok(())
    }

    /// Switches a found model on or off; its sessions end when it goes off.
    pub async fn set_local_model_enabled(&self, id: &str, enabled: bool) -> Result<(), CoreError> {
        if !self.shared.local.set_enabled(id, enabled)? {
            return Err(CoreError::LocalModelUnavailable);
        }
        self.stop_closed_sessions().await;
        Ok(())
    }

    /// Stops the sessions of a provider or a local model that may no longer
    /// be talked to.
    async fn stop_closed_sessions(&self) {
        let closed: Vec<mpsc::Sender<Command>> = lock(&self.shared.sessions)
            .values()
            .filter(|entry| {
                let model = entry.model.as_deref();
                let is_closed_run =
                    entry.routine_id.is_some() && !self.shared.limits.allows(Surface::Routines);
                is_closed_run
                    || !self.shared.allows(entry.agent)
                    || self.shared.is_closed_local(entry.agent, model)
            })
            .map(|entry| entry.commands.clone())
            .collect();
        for commands in closed {
            // A closed channel means the session has already ended.
            let _ = commands.send(Command::Stop).await;
        }
    }

    /// The task boards of the projects.
    pub fn board(&self) -> &Board {
        &self.board
    }

    /// A card whose session does not run, so that an agent could be started
    /// from it.
    pub fn idle_card(&self, card_id: &str) -> Result<StoredCard, BoardFault> {
        self.board.idle(card_id, |id| self.running(id))
    }

    /// Keeps a card for one start; refused while its session runs.
    pub fn reserve_card(&self, card_id: &str) -> Result<CardStart, BoardFault> {
        self.board.reserve(card_id, |id| self.running(id))
    }

    /// What an agent started now in `folder` could do by itself.
    pub fn start_access(
        &self,
        agent: AgentKind,
        definition_id: Option<&str>,
        folder: &Path,
    ) -> StartAccess {
        let settings = self.shared.settings();
        let policy = self
            .shared
            .starting_policy(settings, agent, definition_id, folder);
        // No session is meant, so no plan holds it back.
        let confined = names_scratch_folder(folder);
        let codex = self.shared.codex_access(agent, "", definition_id, confined);
        start_access(&policy, agent, codex)
    }

    /// Starts an agent with a card in `folder`, its worktree on `branch`, the
    /// way every session is started, and puts the card among the running ones.
    pub async fn start_card(
        &self,
        start: &CardStart,
        agent: AgentKind,
        model: Option<String>,
        definition_id: Option<String>,
        folder: PathBuf,
        branch: &str,
    ) -> Result<String, CoreError> {
        let work = start.work();
        let effort = (self.shared).effort_given(definition_id.as_deref(), agent, model.as_deref());
        let new = NewSession {
            agent,
            cwd: folder,
            prompt: String::new(),
            model,
            definition_id,
        };
        let session_id = self
            .start_with(
                Start::from(new).with_effort(effort),
                work.message(),
                |session_id| {
                    self.recorder.record(session_id, &work.received())?;
                    Ok(())
                },
            )
            .await?;
        if let Err(failure) = self.board.started(start, &session_id, branch) {
            // Nobody would know whose session it is.
            let _ = self.stop_session(&session_id).await;
            return Err(failure.into());
        }
        Ok(session_id)
    }

    /// Starts the agent and hands it the first message.
    pub async fn start_session(&self, start: impl Into<Start>) -> Result<String, CoreError> {
        let start = start.into();
        let mut first = Message::from_user(start.new.prompt.clone());
        first.aside = aside_of(start.choices.spoken.as_ref());
        let taken = start.choices.pictures.clone();
        first.pictures = self.pictures_named(&taken, Some(start.new.agent))?;
        let started = self.start_with(start, first, |_| Ok(())).await?;
        self.shared.pictures.forget(&taken);
        Ok(started)
    }

    /// Starts the agent and hands it `first`. `on_ready` gets the session's id
    /// once the agent is up, before it hears anything.
    async fn start_with(
        &self,
        Start {
            new,
            effort,
            routed,
            choices,
        }: Start,
        first: Message,
        on_ready: impl FnOnce(&str) -> Result<(), CoreError>,
    ) -> Result<String, CoreError> {
        check_choice(new.agent, new.model.as_deref(), effort.as_deref())?;
        if let Some(id) = &new.definition_id
            && self.shared.definition(id).is_none()
        {
            return Err(CoreError::InvalidDefinition);
        }
        if let Some(parent) = &choices.under
            && self.recorder.events_after(parent, 0)?.is_empty()
        {
            return Err(CoreError::UnknownSession);
        }
        let request = LaunchRequest {
            compact_at: None,
            note: choices.note,
            spoken: choices.spoken,
            agent: new.agent,
            session_id: new_id(),
            cwd: new.cwd,
            resume: None,
            fork: None,
            model: new.model,
            effort,
            instructions: None,
            codex: CodexAccess::default(),
            contained: None,
            local: None,
            plugin: None,
            vault: None,
            plan_key: None,
            memory_key: None,
            room_key: None,
            computer_key: None,
            browser_key: None,
            suggest_skills: false,
            sets_up: true,
            starts_threads: true,
            uses_phone: false,
            unwatched: None,
            tool_servers: Vec::new(),
        };
        let session_id = request.session_id.clone();
        let chosen = routed.or_else(|| self.choice_by_hand(&request));
        self.launch_session(request, new.definition_id, first, || {
            self.record_routing(&session_id, chosen.as_ref())?;
            if let Some(parent_session_id) = choices.under {
                let opened = EventKind::OpenedUnder { parent_session_id };
                self.recorder.record(&session_id, &opened)?;
            }
            on_ready(&session_id)
        })
        .await?;
        Ok(session_id)
    }

    /// The folder the next session without a project will have. It is made
    /// once, so looking at it again leaves no other behind.
    pub fn scratch_folder(&self) -> Result<PathBuf, CoreError> {
        let mut next = lock(&self.next_scratch);
        if let Some(folder) = next.as_ref().filter(|folder| folder.is_dir()) {
            return Ok(folder.clone());
        }
        // Everything in a folder closed to agents would be closed to this
        // session as well.
        if self.is_closed_to_agents(&self.scratch_base) {
            return Err(CoreError::NoScratchFolder(
                io::ErrorKind::PermissionDenied.into(),
            ));
        }
        let made = make_scratch_folder(&self.scratch_base, &new_id())
            .map_err(CoreError::NoScratchFolder)?;
        *next = Some(made.clone());
        Ok(made)
    }

    /// Starts a session without a project, in a folder no other has.
    pub async fn start_scratch_session(
        &self,
        start: impl Into<Start>,
    ) -> Result<String, CoreError> {
        self.in_a_scratch_folder(start.into(), async |start| self.start_session(start).await)
            .await
    }

    async fn in_a_scratch_folder(
        &self,
        mut start: Start,
        begin: impl AsyncFnOnce(Start) -> Result<String, CoreError>,
    ) -> Result<String, CoreError> {
        // Before a folder is made for it.
        self.shared.check_provider(start.new.agent)?;
        if !can_confine(start.new.agent) {
            return Err(CoreError::PermissionNotEnforceable);
        }
        let folder = self.scratch_folder()?;
        lock(&self.next_scratch).take_if(|next| *next == folder);
        start.new.cwd.clone_from(&folder);
        let started = begin(start).await;
        if started.is_err() {
            // What the user put in it is still there for the next attempt.
            lock(&self.next_scratch).get_or_insert(folder);
        }
        started
    }

    /// Starts the agent `request` names, fresh or continuing its own
    /// earlier session, and hands it `first`. `on_ready` runs once the agent
    /// is up, before it hears anything.
    async fn launch_session(
        &self,
        mut request: LaunchRequest,
        definition_id: Option<String>,
        first: impl Into<Opening>,
        on_ready: impl FnOnce() -> Result<(), CoreError>,
    ) -> Result<(), CoreError> {
        self.shared
            .itself
            .get_or_init(|| Arc::downgrade(&self.shared));
        let agent = request.agent;
        self.shared.check_provider(agent)?;
        let permissions = self.shared.permissions_of(definition_id.as_deref());
        // Judged by the folder, so whatever way a session comes to work in a
        // scratch folder, it is kept there.
        let scratch = scratch_folder_of(&request.cwd);
        let confined = scratch.is_some();
        let opening = first.into();
        if !can_enforce(agent, permissions)
            || (confined && !can_confine(agent))
            || is_held_in_vain(agent, &opening.message)
        {
            return Err(CoreError::PermissionNotEnforceable);
        }
        if let Some(folder) = scratch {
            // A chat lasts longer than what the system keeps for a while.
            restore_scratch_folder(&folder).map_err(CoreError::NoScratchFolder)?;
            request.cwd = folder;
        }
        // There the agent would reach the notes without naming their folder.
        let vault = self.shared.vault.guarded();
        if vault.iter().any(|folder| is_inside(&request.cwd, folder)) {
            return Err(CoreError::InVault);
        }
        request.instructions = self
            .shared
            .instructions(definition_id.as_deref(), &request.cwd)?;
        let record = self.recorder.events_after(&request.session_id, 0)?;
        request.unwatched = request.unwatched.or_else(|| routines::run_on(&record));
        let is_watched = request.unwatched.is_none();
        let is_new = request.resume.is_none() && request.fork.is_none() && record.is_empty();
        let begins_so = is_new && self.shared.begins_contained(agent);
        if request.contained.is_none() && (begins_so || is_contained(&record)) {
            request.contained = Some(self.shared.contain(agent)?);
        }
        // An agent in a container has no way out to what is outside of it.
        let reaches_out = is_watched && request.contained.is_none();
        request.instructions = match &request.unwatched {
            Some(run) => self.shared.with_routine_told(request.instructions, run),
            None => {
                let told = self.shared.with_skills_told(request.instructions, agent);
                if reaches_out {
                    self.shared
                        .with_computer_told(told, agent, request.resume.is_some())
                } else {
                    told
                }
            }
        };
        request.instructions = progress::with_told(request.instructions, agent);
        request.instructions =
            container::with_told(request.instructions, request.contained.as_ref());
        request.compact_at = self.shared.compact_at();
        request.note = request.note.or_else(|| chat_note::answer(&record));
        request.instructions = chat_note::with_answer(request.instructions, request.note.as_ref());
        request.spoken = request.spoken.or_else(|| spoken::of(&record));
        request.instructions = spoken::with_told(
            request.instructions,
            request.spoken.as_ref(),
            request.contained.is_none() && self.shared.computer_is_off(agent),
        );
        request.codex = self.shared.codex_access(
            agent,
            &request.session_id,
            definition_id.as_deref(),
            confined,
        );
        // Not even made for one that nobody watches: what the helper's token
        // opens needs no question.
        if is_watched {
            request.plan_key = self.shared.plan_key(agent, &request.session_id);
            request.memory_key = self.shared.memory_key(agent, &request.session_id, confined);
            request.room_key =
                self.shared
                    .room_key(agent, &request.session_id, &request.cwd, confined);
            if reaches_out {
                request.computer_key = self.shared.computer_key(agent, &request.session_id);
                request.browser_key = self.shared.browser_key(agent, &request.session_id);
            }
            request.suggest_skills = self.shared.suggests_skills(agent);
            request.uses_phone = self.shared.offers_phone(agent);
        }
        let is_a_thread = chat_threads::parent_of(&record).is_some();
        request.sets_up &= is_watched && self.shared.sets_up(agent, is_a_thread);
        request.starts_threads &= is_watched && agent.takes_tools() && !is_a_thread;
        request.local =
            self.shared
                .local_conversation(agent, &request.session_id, request.model.as_deref())?;
        request.plugin = self.shared.plugin_agent(agent, request.model.as_deref())?;
        // Without a project the agent is kept to its folder; the vault and the
        // user's servers would lead out of it.
        if !confined && is_watched {
            request.vault =
                self.shared
                    .vault_key(agent, &request.session_id, definition_id.as_deref());
            // Before the agent runs: its CLI asks for them as it starts.
            if reaches_out {
                request.tool_servers = self.shared.mcp.give_to(&request.session_id, agent);
            }
        }
        let started = self.shared.start_agent(&*self.launcher, &request).await;
        let process = started.inspect_err(|_| {
            self.shared.mcp.forget_session(&request.session_id);
            self.shared.plans.forget_session(&request.session_id);
            self.shared.memory.forget_session(&request.session_id);
            self.shared.rooms.forget_session(&request.session_id);
            self.shared.computers.forget_session(&request.session_id);
            self.shared.browsers.forget_session(&request.session_id);
        })?;
        // On record before the agent hears anything: a continued session
        // reads its choices back from here. A branch has them already.
        let is_new = request.resume.is_none() && record.is_empty();
        if request.contained.is_some() && !is_contained(&record) {
            self.recorder
                .record(&request.session_id, &EventKind::InContainer)?;
        }
        if is_new {
            self.record_choices(&request, definition_id.as_deref())?;
        }
        on_ready()?;
        let record = self.recorder.events_after(&request.session_id, 0)?;
        let standing = Standing::from_record(&record, agent);
        let (commands, receiver) = mpsc::channel(COMMAND_BUFFER);
        let (session_id, cwd) = (request.session_id.clone(), request.cwd.clone());
        let model = request.model.clone();
        let (goes_ahead, asks_nothing) = request.spoken.as_ref().map_or((false, false), |spoken| {
            (spoken.goes_ahead, spoken.asks_nothing)
        });
        let context = SessionContext {
            effort: request.effort,
            agent: request.agent,
            slots: Arc::clone(&self.slots),
            session_id: request.session_id,
            cwd: request.cwd,
            standing,
            definition_id: definition_id.clone(),
            resume: request.resume,
            fork: request.fork,
            confined,
            contained: request.contained.is_some(),
            codex: request.codex,
            note: request.note,
            spoken: request.spoken.clone(),
            compact_at: request.compact_at,
            has_room_tools: request.room_key.is_some(),
            has_computer: request.computer_key.is_some(),
            has_browser: request.browser_key.is_some(),
            is_a_thread: chat_threads::parent_of(&record).is_some(),
            unwatched: request.unwatched.clone(),
            launcher: Arc::clone(&self.launcher),
            recorder: Arc::clone(&self.recorder),
            awake: Arc::clone(&self.awake),
            agent_ids: Arc::clone(&self.shared.agent_ids),
            shared: Arc::clone(&self.shared),
        };
        // Listed before the session looks at the settings, so a change made
        // meanwhile is either seen or told.
        let mut sessions = lock(&self.shared.sessions);
        self.shared.check_provider(agent)?;
        if self.shared.is_closed_local(agent, model.as_deref()) {
            return Err(CoreError::LocalModelUnavailable);
        }
        let task = tokio::spawn(run_session(context, process, opening, receiver));
        sessions.insert(
            session_id,
            SessionEntry {
                agent,
                model,
                definition_id,
                commands,
                task: Some(task),
                cwd,
                confined,
                grants: Vec::new(),
                goes_ahead,
                asks_nothing,
                routine_id: request.unwatched.map(|run| run.routine_id),
                searched: HashSet::new(),
                turn_limit: room::limit_on_record(&record),
            },
        );
        Ok(())
    }

    fn record_choices(
        &self,
        request: &LaunchRequest,
        definition_id: Option<&str>,
    ) -> Result<(), CoreError> {
        if let Some(answer) = request.note.clone() {
            let answered = EventKind::NoteAnswered { answer };
            self.recorder.record(&request.session_id, &answered)?;
        }
        if let Some(spoken) = request.spoken.clone() {
            self.recorder
                .record(&request.session_id, &spoken_to(spoken))?;
        }
        if let Some(id) = definition_id {
            let name = self.shared.definition(id).map(|agent| agent.name);
            let chosen = EventKind::DefinitionChosen {
                definition_id: id.to_owned(),
                name: name.unwrap_or_default(),
            };
            self.recorder.record(&request.session_id, &chosen)?;
        }
        if let Some(effort) = &request.effort {
            let chosen = EventKind::EffortChosen {
                effort: effort.clone(),
            };
            self.recorder.record(&request.session_id, &chosen)?;
        }
        Ok(())
    }

    /// The user goes on aloud with a chat, which they may have written in so
    /// far.
    pub async fn speak_to(&self, session_id: &str, goes_ahead: bool) -> Result<(), CoreError> {
        let record = self.recorder.events_after(session_id, 0)?;
        if record.is_empty() {
            return Err(CoreError::UnknownSession);
        }
        let before = spoken::of(&record).unwrap_or_default();
        let is_told = spoken::is_told(&record);
        if before.goes_ahead != goes_ahead || !spoken::is_spoken_to(&record) {
            let now = SpokenChat {
                goes_ahead,
                ..before
            };
            self.recorder.record(session_id, &spoken_to(now))?;
            if let Some(entry) = lock(&self.shared.sessions).get_mut(session_id) {
                entry.goes_ahead = goes_ahead;
            }
        }
        // An agent is told how to speak only as it starts; one that is at
        // work is not disturbed for it, and starts anew the next time.
        if !is_told && !spoken::is_at_work(&record) {
            // It may not run at all.
            let _ = self.stop_session(session_id).await;
        }
        Ok(())
    }

    /// The user said aloud that nothing more is to be asked in a chat they
    /// speak with, or that they want to be asked again. A card that stands
    /// goes the same way.
    pub fn ask_nothing(&self, session_id: &str, on: bool) -> Result<(), CoreError> {
        let record = self.recorder.events_after(session_id, 0)?;
        let before = spoken::of(&record).ok_or(CoreError::UnknownSession)?;
        if before.asks_nothing == on {
            return Ok(());
        }
        let now = SpokenChat {
            asks_nothing: on,
            ..before
        };
        self.recorder.record(session_id, &spoken_to(now))?;
        if let Some(entry) = lock(&self.shared.sessions).get_mut(session_id) {
            entry.asks_nothing = on;
        }
        self.shared.opened.send_replace(());
        Ok(())
    }

    /// Hands on a message, or gives the question it raises; it was not sent
    /// then.
    async fn send(
        &self,
        session_id: &str,
        message: Message,
        delivery: Delivery,
    ) -> Result<Option<RoutingQuestion>, CoreError> {
        if self
            .agent_of(session_id)
            .is_some_and(|agent| is_held_in_vain(agent, &message))
        {
            return Err(CoreError::PermissionNotEnforceable);
        }
        self.change_removed(|removed| removed.remove(session_id))?;
        let message = match self.try_send(session_id, message, delivery).await {
            Ok(question) => return Ok(question),
            Err(message) => message,
        };
        let _resuming = self.resuming.lock().await;
        // Another message may have continued the session meanwhile.
        match self.try_send(session_id, message, delivery).await {
            Ok(question) => Ok(question),
            Err(message) => self.resume_session(session_id, message).await,
        }
    }

    /// Hands `message` to the running session; gives it back when none runs.
    async fn try_send(
        &self,
        session_id: &str,
        message: Message,
        delivery: Delivery,
    ) -> Result<Option<RoutingQuestion>, Message> {
        let Some(commands) = lock(&self.shared.sessions)
            .get(session_id)
            .map(|entry| entry.commands.clone())
        else {
            return Err(message);
        };
        let kept = message.clone();
        let (taken, question) = oneshot::channel();
        let command = Command::Send {
            message,
            delivery,
            taken,
        };
        // Sending fails only when the session has ended.
        commands
            .send(command)
            .await
            .map_err(|refused| match refused.0 {
                Command::Send { message, .. } => message,
                _ => unreachable!("only a message was sent"),
            })?;
        // A session that is about to end still takes what it never comes to.
        question.await.map_err(|_| kept)
    }

    /// Continues a stored session: same agent, same folder, the agent's
    /// own session id.
    async fn resume_session(
        &self,
        session_id: &str,
        mut message: Message,
    ) -> Result<Option<RoutingQuestion>, CoreError> {
        let events = self.recorder.events_after(session_id, 0)?;
        let definition_id = chosen_definition(&events);
        let cwd = handoff::folder(&events).ok_or(CoreError::UnknownSession)?;
        let agent = handoff::started_agent(&events).ok_or(CoreError::UnknownSession)?;
        let runs = Standing::from_record(&events, agent).runs;
        let place = Place::Open(session_id);
        let mut routed = None;
        let mut model = runs.model.clone();
        if let Some(mut route) = message.route.take() {
            let question = route.question(&self.shared.routing, place, &message.text, &runs);
            if question.is_some() {
                return Ok(question);
            }
            if let Ok(settled) = route.settled(place, &runs) {
                routed = Some(route.event(&settled));
                model = settled.standing.model;
            }
        }
        if let Some(branch) = fork::waiting(&events) {
            let request = LaunchRequest {
                compact_at: None,
                note: None,
                spoken: None,
                agent,
                session_id: session_id.to_owned(),
                cwd,
                resume: None,
                fork: None,
                model,
                effort: chosen_effort(&events),
                instructions: None,
                codex: CodexAccess::default(),
                contained: None,
                local: None,
                plugin: None,
                vault: None,
                plan_key: None,
                memory_key: None,
                room_key: None,
                computer_key: None,
                browser_key: None,
                suggest_skills: false,
                sets_up: true,
                starts_threads: true,
                uses_phone: false,
                unwatched: None,
                tool_servers: Vec::new(),
            };
            self.start_branch(request, definition_id, &events, &branch, message, routed)
                .await?;
            return Ok(None);
        }
        let effort = chosen_effort(&events);
        let agent_session_id = events.iter().rev().find_map(|event| match &event.kind {
            EventKind::SessionStarted {
                agent_session_id, ..
            } => agent_session_id.clone(),
            _ => None,
        });
        let opening = Opening {
            message,
            preface: match agent_session_id {
                Some(_) => None,
                None => crate::transfer::brought_along(&events, agent, &self.transfer_key)
                    .or_else(|| unheard::preface(&events)),
            },
            cut_off: cut_off::unsettled(&events).map_or_else(Vec::new, |(_, calls)| calls),
        };
        let request = LaunchRequest {
            compact_at: None,
            note: None,
            spoken: None,
            agent,
            session_id: session_id.to_owned(),
            cwd,
            resume: agent_session_id,
            fork: None,
            model,
            effort,
            instructions: None,
            codex: CodexAccess::default(),
            contained: None,
            local: None,
            plugin: None,
            vault: None,
            plan_key: None,
            memory_key: None,
            room_key: None,
            computer_key: None,
            browser_key: None,
            suggest_skills: false,
            sets_up: true,
            starts_threads: true,
            uses_phone: false,
            unwatched: None,
            tool_servers: Vec::new(),
        };
        self.launch_session(request, definition_id, opening, || {
            self.record_routing(session_id, routed.as_ref())
        })
        .await?;
        Ok(None)
    }

    /// The user wants the calls made again that were cut off at the loss
    /// `seq`. Phoenix runs none of them: it asks the agent, whose calls come
    /// before the user as always.
    pub async fn repeat_interrupted(&self, session_id: &str, seq: u64) -> Result<(), CoreError> {
        let record = self.recorder.events_after(session_id, 0)?;
        if cut_off::unsettled(&record).is_none_or(|(lost, _)| lost != seq) {
            return Err(CoreError::NothingInterrupted);
        }
        // No rule has a say in it, so it raises no question.
        self.send(session_id, Message::to_go_on(), Delivery::Queue)
            .await?;
        Ok(())
    }

    /// Ends on record what Phoenix was in the middle of when it was ended
    /// itself, by a crash or by force. For the start, before any session runs.
    pub fn close_left_open(&self) -> Result<(), CoreError> {
        for session_id in self.recorder.sessions_in_a_turn()? {
            if lock(&self.shared.sessions).contains_key(&session_id) {
                continue;
            }
            let record = self.recorder.events_after(&session_id, 0)?;
            let interrupted = cut_off::left_running(&record);
            for kind in [
                EventKind::AgentLost { interrupted },
                EventKind::SessionEnded {
                    reason: EndReason::AgentExited,
                },
            ] {
                self.recorder.record(&session_id, &kind)?;
            }
        }
        Ok(())
    }

    /// Makes a branch of the session at its agent's message `seq` and gives
    /// the branch's id. The session itself is only read. The branch runs as
    /// the same agent of the user's in the same folder, so what that one may
    /// not do stays closed; no answer given in the session holds in it.
    pub fn fork_session(&self, session_id: &str, seq: u64) -> Result<String, CoreError> {
        let record = self.recorder.events_after(session_id, 0)?;
        if let Some(agent) = handoff::started_agent(&record) {
            self.shared.check_provider(agent)?;
        }
        let forked = fork::begun(session_id, &record, seq)?;
        let branch_id = new_id();
        // First, so a branch cannot be on record without what it may not do.
        let choices = record.iter().filter(|event| {
            matches!(
                event.kind,
                EventKind::NoteAnswered { .. }
                    | EventKind::SpokenTo { .. }
                    | EventKind::DefinitionChosen { .. }
                    | EventKind::ModelChosen { .. }
                    | EventKind::ModelLeftToAgent
                    | EventKind::EffortChosen { .. }
            )
        });
        // The later of the two is what it ran on there.
        let since = record.iter().rev().find(|event| {
            event.seq <= seq
                && matches!(
                    event.kind,
                    EventKind::ModelRouted { .. } | EventKind::ModelChanged { .. }
                )
        });
        for choice in choices.chain(since) {
            self.recorder.record(&branch_id, &choice.kind)?;
        }
        self.shared.plans.pass_on(session_id, &branch_id, false)?;
        self.recorder.record(&branch_id, &forked)?;
        Ok(branch_id)
    }

    /// Starts the agent of a branch with the first message written in it: on
    /// its CLI's own conversation, where that can still be branched at the
    /// message, or on a copy of what was said.
    async fn start_branch(
        &self,
        request: LaunchRequest,
        definition_id: Option<String>,
        events: &[Event],
        branch: &fork::Waiting,
        message: Message,
        routed: Option<EventKind>,
    ) -> Result<(), CoreError> {
        let place = if branch.copied {
            None
        } else {
            let earlier = self.recorder.events_after(&branch.from_session_id, 0)?;
            fork::place_in(&earlier, branch.from_seq)
        };
        let is_copy = place.is_none();
        let opening = Opening {
            message,
            preface: is_copy.then(|| fork::preface(events, request.agent)),
            cut_off: Vec::new(),
        };
        let was_to_be_copied = events
            .iter()
            .any(|event| matches!(event.kind, EventKind::SessionForked { copied: true, .. }));
        let falls_back = is_copy && !was_to_be_copied && !branch.fell_back;
        let session_id = request.session_id.clone();
        let request = LaunchRequest {
            fork: place,
            ..request
        };
        self.launch_session(request, definition_id, opening, || {
            if falls_back {
                self.recorder.record(&session_id, &EventKind::ForkCopied)?;
            }
            self.record_routing(&session_id, routed.as_ref())
        })
        .await
    }

    /// The branches around a session, and who started whom.
    pub fn session_tree(&self, session_id: &str) -> Result<SessionTree, CoreError> {
        let forest = Forest {
            sessions: self
                .sessions()?
                .into_iter()
                .map(|session| (session.session_id.clone(), session))
                .collect(),
            ..self.recorder.forest()?
        };
        if !forest.sessions.contains_key(session_id) {
            return Err(CoreError::UnknownSession);
        }
        let kept = self.branch_summaries()?;
        let mut branches = forest.branches(session_id);
        for branch in &mut branches {
            let record = self.recorder.events_after(&branch.session_id, 0)?;
            branch.summary = kept
                .get(&branch.session_id)
                .and_then(KeptSummary::from_json)
                .map(|summary| summary.shown(&record));
            branch.summary_tokens = summary_tokens(&record, self.running(&branch.session_id));
        }
        Ok(SessionTree {
            branches,
            lineage: forest.lineage(session_id),
        })
    }

    /// Has a model say what a branch came to, and keeps it beside the
    /// records: neither the branch nor any other session hears of it.
    pub async fn summarise_branch(
        &self,
        session_id: &str,
        model: Option<AskedModel>,
    ) -> Result<BranchSummary, CoreError> {
        let model = model.unwrap_or_else(first_asked);
        self.shared.check_provider(model.agent)?;
        if !is_model(&model) {
            return Err(CoreError::InvalidModel);
        }
        let _summarising = self.summarising.lock().await;
        let record = self.recorder.events_after(session_id, 0)?;
        let question = summary_question(&record, self.running(session_id))
            .ok_or(CoreError::NothingToSummarise)?;
        let answer = self
            .ask(&model, &question)
            .await
            .ok_or(CoreError::NoSummary)?;
        let writer = answer.models.iter().max_by_key(|spent| spent.output_tokens);
        let summary = KeptSummary {
            text: answer.text,
            model: writer.map_or(model.model, |spent| spent.model.clone()),
            tokens: answer.models.iter().map(all_tokens).sum(),
            at_ms: now_ms(),
            through_seq: record.last().map_or(0, |event| event.seq),
        };
        let mut kept = self.branch_summaries()?;
        kept.insert(session_id.to_owned(), summary.to_json());
        let saved = Value::Object(kept).to_string();
        self.recorder.set_setting(BRANCH_SUMMARIES, &saved)?;
        Ok(summary.shown(&self.recorder.events_after(session_id, 0)?))
    }

    fn branch_summaries(&self) -> Result<serde_json::Map<String, Value>, CoreError> {
        Ok(self
            .recorder
            .setting(BRANCH_SUMMARIES)?
            .and_then(|saved| serde_json::from_str(&saved).ok())
            .unwrap_or_default())
    }

    /// The latest few sessions that look left in the middle. Only the records
    /// are read; nothing is asked and nothing is sent.
    pub fn suggested_sessions(&self) -> Result<Vec<SuggestedSession>, CoreError> {
        let mut suggested = Vec::new();
        let candidates = self
            .sessions()?
            .into_iter()
            .filter(|session| !session.running && !session.removed)
            .filter(|session| session.agent.is_none_or(|agent| self.shared.allows(agent)))
            .take(SUGGESTED_AMONG);
        for session in candidates {
            if suggested.len() == MOST_SUGGESTIONS {
                break;
            }
            let record = self.recorder.events_after(&session.session_id, 0)?;
            // A thread is nobody's to go on with but its chat's.
            if chat_threads::parent_of(&record).is_some() {
                continue;
            }
            let Some(reason) = suggest::reason(&record) else {
                continue;
            };
            let can_go_on = handoff::resumable(&record) && Path::new(&session.cwd).is_dir();
            if can_go_on {
                suggested.push(SuggestedSession {
                    session_id: session.session_id,
                    reason,
                });
            }
        }
        Ok(suggested)
    }

    /// Hands the work of `from` to `to`, recorded in both before it goes.
    pub async fn hand_off(
        &self,
        from_session_id: &str,
        to_session_id: &str,
        note: String,
    ) -> Result<String, CoreError> {
        if from_session_id == to_session_id {
            return Err(CoreError::InvalidHandoff);
        }
        let sender = self.recorder.events_after(from_session_id, 0)?;
        let work = handoff::Work::from_record(from_session_id, &sender, note)?;
        let receiver = self.recorder.events_after(to_session_id, 0)?;
        let to_agent = handoff::started_agent(&receiver).ok_or(CoreError::UnknownSession)?;
        self.shared.check_provider(to_agent)?;
        if !self.running(to_session_id) && !handoff::resumable(&receiver) {
            return Err(CoreError::UnknownSession);
        }
        self.record_handoff(&work, to_session_id, to_agent)?;
        if let Err(error) = self
            .send(to_session_id, work.message(), Delivery::Queue)
            .await
        {
            let failed = EventKind::HandoffFailed {
                handoff_id: work.id,
            };
            // The caller learns of the failure either way.
            let _ = self.recorder.record(to_session_id, &failed);
            return Err(error);
        }
        Ok(work.id)
    }

    /// Hands the work of `from` to a session of `agent` that starts with it,
    /// in the same folder, and gives the ids of the handoff and the session.
    /// An agent that cannot start leaves no record.
    pub async fn hand_off_to_new(
        &self,
        from_session_id: &str,
        agent: AgentKind,
        note: String,
    ) -> Result<(String, String), CoreError> {
        let sender = self.recorder.events_after(from_session_id, 0)?;
        let work = handoff::Work::from_record(from_session_id, &sender, note)?;
        let request = LaunchRequest {
            compact_at: None,
            note: chat_note::answer(&sender),
            spoken: spoken::of(&sender),
            agent,
            session_id: new_id(),
            cwd: handoff::folder(&sender).ok_or(CoreError::UnknownSession)?,
            resume: None,
            fork: None,
            model: None,
            effort: None,
            instructions: None,
            codex: CodexAccess::default(),
            contained: None,
            local: None,
            plugin: None,
            vault: None,
            plan_key: None,
            memory_key: None,
            room_key: None,
            computer_key: None,
            browser_key: None,
            suggest_skills: false,
            sets_up: true,
            starts_threads: true,
            uses_phone: false,
            unwatched: None,
            tool_servers: Vec::new(),
        };
        let to_session_id = request.session_id.clone();
        self.launch_session(request, chosen_definition(&sender), work.message(), || {
            self.shared
                .plans
                .pass_on(from_session_id, &to_session_id, true)?;
            self.record_handoff(&work, &to_session_id, agent)
        })
        .await?;
        Ok((work.id, to_session_id))
    }

    /// On both records before anything reaches the receiver.
    fn record_handoff(
        &self,
        work: &handoff::Work,
        to_session_id: &str,
        to_agent: AgentKind,
    ) -> Result<(), CoreError> {
        self.recorder
            .record(&work.from_session_id, &work.sent(to_session_id, to_agent))?;
        self.recorder.record(to_session_id, &work.received())?;
        Ok(())
    }

    /// What would go to `agent` if the session's conversation moved to it.
    pub fn preview_move(
        &self,
        session_id: &str,
        agent: AgentKind,
    ) -> Result<MovePreview, CoreError> {
        let record = self.movable_record(session_id)?;
        Ok(self.transfer(session_id, &record, agent)?.preview())
    }

    /// Starts a session of `agent` in the same folder with the conversation
    /// the user saw under `fingerprint`, and gives its id. The session it
    /// comes from stays as it is. The new one runs as the same agent of the
    /// user's, so what that one may not do stays closed; no answer given in
    /// the old session holds in it.
    pub async fn move_session(
        &self,
        session_id: &str,
        agent: AgentKind,
        fingerprint: &str,
    ) -> Result<String, CoreError> {
        self.move_as(session_id, agent, fingerprint, |_| {}, |_| {})
            .await
    }

    /// The same. `word` may change the message the new session begins with,
    /// and `on_ready` hears its id before anything is told of it.
    async fn move_as(
        &self,
        session_id: &str,
        agent: AgentKind,
        fingerprint: &str,
        word: impl FnOnce(&mut Message),
        on_ready: impl FnOnce(&str),
    ) -> Result<String, CoreError> {
        let record = self.movable_record(session_id)?;
        let transfer = self.transfer(session_id, &record, agent)?;
        if transfer.fingerprint != fingerprint {
            return Err(CoreError::ConversationChanged);
        }
        let cwd = handoff::folder(&record).ok_or(CoreError::UnknownSession)?;
        if !cwd.is_dir() {
            return Err(CoreError::MissingFolder);
        }
        let request = LaunchRequest {
            compact_at: None,
            note: chat_note::answer(&record),
            spoken: spoken::of(&record),
            agent,
            session_id: new_id(),
            cwd,
            resume: None,
            fork: None,
            model: None,
            effort: None,
            instructions: None,
            codex: CodexAccess::default(),
            contained: None,
            local: None,
            plugin: None,
            vault: None,
            plan_key: None,
            memory_key: None,
            room_key: None,
            computer_key: None,
            browser_key: None,
            suggest_skills: false,
            sets_up: true,
            starts_threads: true,
            uses_phone: false,
            unwatched: None,
            tool_servers: Vec::new(),
        };
        let new_session_id = request.session_id.clone();
        let mut message = transfer.message();
        word(&mut message);
        self.launch_session(request, chosen_definition(&record), message, || {
            on_ready(&new_session_id);
            self.shared
                .plans
                .pass_on(session_id, &new_session_id, false)?;
            self.recorder
                .record(&new_session_id, &transfer.received())?;
            Ok(())
        })
        .await?;
        Ok(new_session_id)
    }

    /// The record of a session the user may move, while the setting is on.
    fn movable_record(&self, session_id: &str) -> Result<Vec<Event>, CoreError> {
        if !self.workspace_settings().moving_chats_on {
            return Err(CoreError::MovingIsOff);
        }
        Ok(self.recorder.events_after(session_id, 0)?)
    }

    fn transfer(
        &self,
        session_id: &str,
        record: &[Event],
        agent: AgentKind,
    ) -> Result<Transfer, CoreError> {
        self.shared.check_provider(agent)?;
        let running = self.running(session_id);
        Transfer::from_record(session_id, record, running, agent, &self.transfer_key)
    }

    fn running(&self, session_id: &str) -> bool {
        lock(&self.shared.sessions)
            .get(session_id)
            .is_some_and(|entry| !entry.commands.is_closed())
    }

    /// Keeps turns from starting while the caller changes `folder`; `None`
    /// when an agent works there now.
    pub fn hold_turns_in(&self, folder: &Path) -> Option<HeldTurns> {
        self.slots.hold(folder)
    }

    /// Keeps every turn from starting; `None` when any agent works now.
    pub fn hold_every_turn(&self) -> Option<HeldTurns> {
        self.slots.hold_all()
    }

    /// The sessions with an agent process in `folder` or below it.
    pub fn open_sessions_in(&self, folder: &Path) -> Vec<String> {
        lock(&self.shared.sessions)
            .iter()
            .filter(|(_, entry)| !entry.commands.is_closed() && is_inside(&entry.cwd, folder))
            .map(|(session_id, _)| session_id.clone())
            .collect()
    }

    /// The agent and the folder of a session that has run since the start.
    pub fn place_of(&self, session_id: &str) -> Option<(AgentKind, PathBuf)> {
        lock(&self.shared.sessions)
            .get(session_id)
            .map(|entry| (entry.agent, entry.cwd.clone()))
    }

    /// What holds of the choices under "General".
    pub fn workspace_settings(&self) -> WorkspaceSettings {
        self.shared.workspace_settings()
    }

    pub fn save_workspace_settings(&self, settings: WorkspaceSettings) -> Result<(), CoreError> {
        let changed = self
            .shared
            .chosen_workspace()
            .changed_to(settings, &self.shared.limits)?;
        Ok(self
            .recorder
            .set_setting(WORKSPACE_SETTINGS, &changed.to_saved())?)
    }

    /// Takes a session off the list, stopping its agent. Nothing of its
    /// record is lost, and a new message brings it back.
    /// Its threads go with it: nothing else shows them.
    pub async fn remove_session(&self, session_id: &str) -> Result<(), CoreError> {
        let record = self.recorder.events_after(session_id, 0)?;
        if record.is_empty() {
            return Err(CoreError::UnknownSession);
        }
        self.remove_alone(session_id).await?;
        for thread in self.threads_of(&record) {
            self.remove_alone(&thread).await?;
        }
        Ok(())
    }

    async fn remove_alone(&self, session_id: &str) -> Result<(), CoreError> {
        if self.running(session_id) {
            self.stop_session(session_id).await?;
        }
        self.board.forget_session(session_id)?;
        self.later().forget_session(session_id)?;
        self.change_removed(|removed| removed.insert(session_id.to_owned()))
    }

    /// Deletes what was said and done in a session, once its agent is gone.
    /// Its threads go with it.
    pub async fn delete_session(&self, session_id: &str) -> Result<(), CoreError> {
        let record = self.recorder.events_after(session_id, 0)?;
        if record.is_empty() {
            return Err(CoreError::UnknownSession);
        }
        self.delete_alone(session_id).await?;
        for thread in self.threads_of(&record) {
            self.delete_alone(&thread).await?;
        }
        Ok(())
    }

    async fn delete_alone(&self, session_id: &str) -> Result<(), CoreError> {
        let running = lock(&self.shared.sessions)
            .get_mut(session_id)
            .map(|entry| (entry.commands.clone(), entry.task.take()));
        if let Some(running) = running {
            end(running).await;
        }
        self.board.forget_session(session_id)?;
        self.later().forget_session(session_id)?;
        self.recorder.delete_session(session_id)?;
        self.change_removed(|removed| removed.remove(session_id))?;
        self.change_marks(|marks| {
            marks.remove(session_id);
        })?;
        // A phone that is not told now misses it in the next list.
        let _ = self.phones.show(session_id, false);
        self.recorder.pass_by(session_id, EventKind::SessionDeleted);
        Ok(())
    }

    /// Keeps what the user wants of a session on the list.
    pub fn mark_session(&self, session_id: &str, change: MarkChange) -> Result<(), CoreError> {
        if self.recorder.events_after(session_id, 0)?.is_empty() {
            return Err(CoreError::UnknownSession);
        }
        self.change_marks(|marks| {
            let mark = marks.remove(session_id).unwrap_or_default();
            let mark = marks::changed(mark, change);
            if mark != SessionMark::default() {
                marks.insert(session_id.to_owned(), mark);
            }
        })?;
        self.recorder.pass_by(session_id, EventKind::SessionMarked);
        Ok(())
    }

    fn change_marks(&self, change: impl FnOnce(&mut Marks)) -> Result<(), CoreError> {
        let mut kept = lock(&self.marks);
        let mut changed = kept.clone();
        change(&mut changed);
        if changed != *kept {
            let saved = serde_json::to_string(&changed).expect("marks serialise");
            self.recorder.set_setting(SESSION_MARKS, &saved)?;
            *kept = changed;
        }
        Ok(())
    }

    /// Saves what `change` makes of the removed sessions, if it changes them.
    fn change_removed(
        &self,
        change: impl FnOnce(&mut BTreeSet<String>) -> bool,
    ) -> Result<(), CoreError> {
        let mut removed = lock(&self.removed);
        let mut changed = removed.clone();
        if change(&mut changed) {
            let saved = serde_json::to_string(&changed).expect("ids serialise");
            self.recorder.set_setting(REMOVED_SESSIONS, &saved)?;
            *removed = changed;
        }
        Ok(())
    }

    /// Has the agent hear a message that waits behind its turn now.
    pub async fn send_queued_now(
        &self,
        session_id: &str,
        message_id: String,
    ) -> Result<(), CoreError> {
        self.command(session_id, Command::SendNow { message_id })
            .await
    }

    pub async fn stop_session(&self, session_id: &str) -> Result<(), CoreError> {
        self.command(session_id, Command::Stop).await
    }

    async fn command(&self, session_id: &str, command: Command) -> Result<(), CoreError> {
        let commands = lock(&self.shared.sessions)
            .get(session_id)
            .map(|entry| entry.commands.clone())
            .ok_or(CoreError::UnknownSession)?;
        // A closed channel means the session has already ended.
        commands
            .send(command)
            .await
            .map_err(|_| CoreError::UnknownSession)
    }

    /// Stops every session and waits until their agents are gone, so no
    /// agent process outlives the core.
    pub async fn stop_all_sessions(&self) {
        let running: Vec<Running> = lock(&self.shared.sessions)
            .values_mut()
            .map(|entry| (entry.commands.clone(), entry.task.take()))
            .collect();
        for one in running {
            end(one).await;
        }
    }

    /// The agent CLI's sessions the user put in Phoenix's list.
    pub fn listed_agent_sessions(&self) -> Result<BTreeSet<String>, CoreError> {
        Ok(self
            .recorder
            .setting(LISTED_AGENT_SESSIONS)?
            .and_then(|saved| serde_json::from_str(&saved).ok())
            .unwrap_or_default())
    }

    /// Adds sessions to the list; what was listed before stays.
    pub fn add_listed_agent_sessions(&self, ids: &[String]) -> Result<(), CoreError> {
        if !ids.iter().all(|id| is_session_id(id)) {
            return Err(CoreError::InvalidAgentSessionId);
        }
        let _listing = lock(&self.listing);
        let mut listed = self.listed_agent_sessions()?;
        listed.extend(ids.iter().cloned());
        self.save_listed_agent_sessions(&listed)
    }

    /// Takes a session off the list again.
    pub fn remove_listed_agent_session(&self, id: &str) -> Result<(), CoreError> {
        let _listing = lock(&self.listing);
        let mut listed = self.listed_agent_sessions()?;
        if listed.remove(id) {
            self.save_listed_agent_sessions(&listed)?;
        }
        Ok(())
    }

    fn save_listed_agent_sessions(&self, listed: &BTreeSet<String>) -> Result<(), CoreError> {
        let saved = serde_json::to_string(listed).expect("session ids serialise");
        Ok(self.recorder.set_setting(LISTED_AGENT_SESSIONS, &saved)?)
    }

    pub fn events_after(&self, session_id: &str, after_seq: u64) -> Result<Vec<Event>, CoreError> {
        Ok(self.recorder.events_after(session_id, after_seq)?)
    }

    pub fn sessions(&self) -> Result<Vec<SessionSummary>, CoreError> {
        let mut listed = self.recorder.sessions()?;
        let removed = lock(&self.removed).clone();
        let marks = lock(&self.marks).clone();
        let entries = lock(&self.shared.sessions);
        for session in &mut listed {
            if let Some(mark) = marks.get(&session.session_id) {
                marks::put_on(session, mark);
            }
            session.removed = removed.contains(&session.session_id);
            session.scratch = names_scratch_folder(Path::new(&session.cwd));
            // An ended session keeps its entry, with nobody taking commands.
            session.running = entries
                .get(&session.session_id)
                .is_some_and(|entry| !entry.commands.is_closed());
        }
        Ok(listed)
    }

    /// The newest message of each session that holds every word.
    pub fn search(&self, words: &SearchWords) -> Result<Vec<SearchResult>, CoreError> {
        Ok(self.recorder.search(words, SEARCH_LIMIT)?)
    }

    /// The running agent process of each session.
    pub fn agent_processes(&self) -> Vec<(String, u32)> {
        lock(&self.shared.processes)
            .iter()
            .map(|(session_id, process)| (session_id.clone(), *process))
            .collect()
    }

    /// What the turns used since a moment, and what the user answered.
    pub fn spending_since(
        &self,
        from_ms: u64,
    ) -> Result<(Vec<TurnSpend>, Vec<UserDecision>), CoreError> {
        Ok(self.recorder.spending_since(from_ms)?)
    }

    /// The usage quota each agent's CLI last reported, in any session or
    /// when it was asked.
    pub fn agent_quotas(&self) -> Result<Vec<AgentQuota>, CoreError> {
        let mut newest = self.recorder.latest_quotas()?;
        for asked in self.asked_quotas()? {
            match newest.iter_mut().find(|heard| heard.agent == asked.agent) {
                Some(heard) if heard.at_ms < asked.at_ms => *heard = asked,
                Some(_) => {}
                None => newest.push(asked),
            }
        }
        Ok(newest)
    }

    /// Asks the CLIs themselves, which uses nothing up. An agent that does
    /// not say keeps what is known of it, and so does one the policy file
    /// does not allow: its CLI is not asked.
    pub async fn ask_quotas(&self, utc_offset_mins: i32) -> Result<Vec<AgentQuota>, CoreError> {
        let allowed = self.shared.limits.report().limits.providers;
        let answers = self.launcher.usage(&allowed, utc_offset_mins).await;
        let mut asked = self.asked_quotas()?;
        for (agent, windows) in answers {
            if !windows.is_empty() {
                asked.retain(|quota| quota.agent != agent);
                asked.push(AgentQuota {
                    agent,
                    windows,
                    at_ms: now_ms(),
                });
            }
        }
        let saved = serde_json::to_string(&asked).expect("quotas serialise");
        self.recorder.set_setting(ASKED_QUOTAS, &saved)?;
        self.agent_quotas()
    }

    fn asked_quotas(&self) -> Result<Vec<AgentQuota>, CoreError> {
        let saved = self.recorder.setting(ASKED_QUOTAS)?;
        Ok(saved
            .and_then(|saved| serde_json::from_str(&saved).ok())
            .unwrap_or_default())
    }

    pub fn subscribe(&self) -> broadcast::Receiver<Event> {
        self.recorder.subscribe()
    }

    /// The user's answer to a permission request shown in the window.
    pub fn answer_permission(
        &self,
        request_id: &str,
        fingerprint: &str,
        decision: Decision,
    ) -> Result<(), AnswerError> {
        let resolution = Resolution {
            decision,
            source: DecisionSource::Desktop,
        };
        self.shared
            .approvals
            .answer(request_id, fingerprint, resolution)
    }

    /// Runs `command` in the session's folder with secret values the user
    /// gives under `names`. The values reach that command's process only.
    pub async fn run_with_secret(
        &self,
        session_id: &str,
        command: &str,
        names: &[String],
    ) -> SecretRun {
        if names.is_empty() || !names.iter().all(|name| secret::is_variable_name(name)) {
            return SecretRun::not_run("Refused: secret names must be environment variable names.");
        }
        let Some((cwd, definition_id)) = lock(&self.shared.sessions)
            .get(session_id)
            .map(|entry| (entry.cwd.clone(), entry.definition_id.clone()))
        else {
            return SecretRun::not_run("Refused: no such running session.");
        };
        let permissions = self.shared.permissions_of(definition_id.as_deref());
        if !permissions.run_commands {
            return SecretRun::not_run("Refused: this agent may not run commands.");
        }
        let input = serde_json::json!({ "command": command });
        let call = ToolCall {
            tool: SECRET_TOOL,
            input: &input,
        };
        if let Some(reason) = self.shared.held_by_plan(session_id, call) {
            return SecretRun::not_run(plan_refusal(reason));
        }
        // The hook refuses it too, but the helper's token is readable by the
        // agent's own tools, so a call may come without the hook.
        if self.shared.refuses_command(session_id, command) {
            return SecretRun::not_run("Refused: this command may not run.");
        }
        let ticket = self.secrets.open(
            SECRET_REQUEST,
            &json!({ "command": command, "names": names }),
        );
        let request_id = ticket.request_id.clone();
        let asked = EventKind::SecretRequested {
            request_id: request_id.clone(),
            fingerprint: ticket.fingerprint.clone(),
            command: command.to_owned(),
            names: names.to_vec(),
        };
        if self.recorder.record(session_id, &asked).is_err() {
            return SecretRun::not_run("Refused: the request could not be recorded.");
        }
        let card = self.shared.card_opened(session_id);
        let answer = self.secrets.wait(ticket).await;
        drop(card);
        let (values, source) = match answer {
            Ok(values) => (values, DecisionSource::Desktop),
            Err(Unanswered::TimedOut) => (None, DecisionSource::Timeout),
            Err(Unanswered::Dropped) => (None, DecisionSource::Error),
        };
        // Every name must have a value; a partial answer is not an answer.
        // Only the names asked for reach the command: another name, such as
        // PATH, would change what the command runs.
        let values = values
            // The policy file may have been read again while the card waited.
            .filter(|_| !self.shared.refuses_command(session_id, command))
            .filter(|values| names.iter().all(|name| values.contains_key(name)))
            .map(|mut values| {
                values.retain(|name, _| names.contains(name));
                values
            });
        let resolved = EventKind::SecretResolved {
            request_id,
            given: values.is_some(),
            source,
        };
        if self.recorder.record(session_id, &resolved).is_err() {
            return SecretRun::not_run("Refused: the answer could not be recorded.");
        }
        // The card may have waited while the plan changed.
        if let Some(reason) = self.shared.held_by_plan(session_id, call) {
            return SecretRun::not_run(plan_refusal(reason));
        }
        match values {
            Some(values) => SecretRun {
                ran: true,
                output: secret::run(&cwd, command, &values).await,
            },
            None => {
                SecretRun::not_run("The user did not give the secret; the command did not run.")
            }
        }
    }

    /// The window's answer to a secret request; `None` declines it.
    pub fn answer_secret(
        &self,
        request_id: &str,
        fingerprint: &str,
        values: Option<BTreeMap<String, String>>,
    ) -> Result<(), AnswerError> {
        self.secrets.answer(request_id, fingerprint, values)
    }

    /// The window's answer to the agent's questions; `None` declines them.
    pub fn answer_question(
        &self,
        request_id: &str,
        fingerprint: &str,
        answers: Option<Answers>,
    ) -> Result<(), AnswerError> {
        self.shared
            .questions
            .answer(request_id, fingerprint, answers)
    }

    /// Decides one tool call for the agent's helper. Everything that is not
    /// clearly allowed is either asked or refused; an unknown session, a
    /// store that cannot record the question and an unanswered question
    /// all end in a refusal.
    pub async fn ask_permission(
        &self,
        agent_session_id: Option<&str>,
        tool_use_id: Option<String>,
        tool: &str,
        input: &Value,
    ) -> BrokerAnswer {
        self.shared
            .ask_permission(agent_session_id, tool_use_id, tool, input)
            .await
    }
}

impl Shared {
    /// Whether a new session of `agent` begins in a container. A model of
    /// this computer only writes text.
    fn begins_contained(&self, agent: AgentKind) -> bool {
        agent != AgentKind::Local && self.containers.is_on()
    }

    fn contain(&self, agent: AgentKind) -> Result<Contained, CoreError> {
        let contained = self.containers.contain(agent);
        contained
            .map_err(|problem| CoreError::AgentNotReady(AgentState::ContainerNotReady { problem }))
    }

    /// The container for a session that works for the one of `record`, where
    /// that is in one.
    fn contained_like(
        &self,
        agent: AgentKind,
        record: &[Event],
    ) -> Result<Option<Contained>, CoreError> {
        is_contained(record)
            .then(|| self.contain(agent))
            .transpose()
    }

    /// What holds of the permission settings now.
    fn settings(&self) -> PermissionSettings {
        lock(&self.settings).within(&self.limits)
    }

    /// Whether the policy file lets agents of this provider work.
    pub(crate) fn allows(&self, agent: AgentKind) -> bool {
        self.limits.allows(Surface::Provider(agent))
    }

    fn check_provider(&self, agent: AgentKind) -> Result<(), CoreError> {
        if self.allows(agent) {
            Ok(())
        } else {
            Err(CoreError::LockedByPolicy)
        }
    }

    /// Whether a command that is to run with secrets is refused without a
    /// question, whatever the user would answer.
    fn refuses_command(&self, session_id: &str, command: &str) -> bool {
        let input = json!({ "command": command });
        let call = ToolCall {
            tool: SECRET_TOOL,
            input: &input,
        };
        self.policy_for(session_id)
            .is_some_and(|policy| matches!(policy.evaluate(call), Verdict::Deny(_)))
    }

    /// Keeps which model a session talks to now.
    pub(crate) fn note_model(&self, session_id: &str, model: Option<String>) {
        if let Some(entry) = lock(&self.sessions).get_mut(session_id) {
            entry.model = model;
        }
    }

    pub(crate) fn set_process(&self, session_id: &str, process: Option<u32>) {
        let mut processes = lock(&self.processes);
        match process {
            Some(process) => processes.insert(session_id.to_owned(), process),
            None => processes.remove(session_id),
        };
    }

    fn definitions(&self) -> Vec<AgentDefinition> {
        lock(&self.definitions).clone()
    }

    fn definition(&self, id: &str) -> Option<AgentDefinition> {
        lock(&self.definitions)
            .iter()
            .find(|definition| definition.id == id)
            .cloned()
    }

    /// How hard the user's agent works on that model; `None` for one it was
    /// not given.
    fn effort_given(
        &self,
        definition_id: Option<&str>,
        agent: AgentKind,
        model: Option<&str>,
    ) -> Option<String> {
        let definition = self.definition(definition_id?)?;
        let given = definition.runs_on?;
        (given.agent == agent && Some(given.model.as_str()) == model)
            .then_some(definition.effort)
            .flatten()
    }

    fn guidelines(&self) -> Result<Vec<Guideline>, StoreError> {
        Ok(self
            .recorder
            .setting(GUIDELINES)?
            .and_then(|saved| serde_json::from_str(&saved).ok())
            .unwrap_or_default())
    }

    /// What an agent started now in `cwd` is given with its system prompt.
    pub(crate) fn instructions(
        &self,
        definition_id: Option<&str>,
        cwd: &Path,
    ) -> Result<Option<String>, StoreError> {
        let agent = definition_id.and_then(|id| self.definition(id));
        let role = agent
            .as_ref()
            .and_then(|agent| roles::role_of(agent, &lock(&self.roles)).cloned());
        let text =
            guidelines::instructions(&self.guidelines()?, agent.as_ref(), role.as_ref(), cwd);
        Ok((!text.is_empty()).then_some(text))
    }

    /// What a session running as `definition_id` may do now: everything
    /// without a definition, nothing once its definition or role is gone.
    fn permissions_of(&self, definition_id: Option<&str>) -> AgentPermissions {
        match definition_id {
            None => AgentPermissions::ALL,
            Some(id) => self
                .definition(id)
                .map_or(AgentPermissions::NONE, |definition| {
                    roles::permissions(&definition, &lock(&self.roles))
                }),
        }
    }

    /// `instructions` with Phoenix's own skills, for an agent about to start.
    pub(crate) fn with_skills_told(
        &self,
        instructions: Option<String>,
        agent: AgentKind,
    ) -> Option<String> {
        let told = self.skills.as_ref().and_then(|skills| skills.told(agent));
        match (instructions, told) {
            (Some(given), Some(told)) => Some(format!("{given}\n\n{told}")),
            (given, told) => given.or(told),
        }
    }

    /// One call of the tool for skills, from the session's own agent.
    pub(crate) async fn use_skill(&self, session_id: &str, input: &Value) -> SkillAnswer {
        let session = lock(&self.sessions)
            .get(session_id)
            .map(|entry| (entry.agent, entry.cwd.clone()));
        let (Some((agent, project)), Some(skills)) = (session, self.skills.clone()) else {
            return SkillAnswer::refused("Refused: no such running session.");
        };
        let input = input.clone();
        tokio::task::spawn_blocking(move || skills.serve(&input, agent, &project))
            .await
            .unwrap_or_else(|_| SkillAnswer::refused("Phoenix could not read the skill."))
    }

    /// One call of the tool for the weather, from the session's own agent.
    pub(crate) async fn weather(&self, session_id: &str, input: &Value) -> WeatherAnswer {
        let record = self.recorder.events_after(session_id, 0);
        // Only what the user asks aloud is a reason to tell a service of it.
        if !record.is_ok_and(|record| spoken::is_spoken_to(&record)) {
            return WeatherAnswer::refused("Refused: the user does not speak with this chat.");
        }
        let input = input.clone();
        tokio::task::spawn_blocking(move || weather::serve(&input))
            .await
            .unwrap_or_else(|_| WeatherAnswer::refused("Phoenix could not ask for the weather."))
    }

    /// Whether an agent that starts now may show the user a skill.
    pub(crate) fn suggests_skills(&self, agent: AgentKind) -> bool {
        agent.takes_tools() && self.skills.is_some() && self.wants_suggestions()
    }

    fn wants_suggestions(&self) -> bool {
        self.workspace_settings().skill_suggestions_on
    }

    /// What holds of the choices under "General".
    fn workspace_settings(&self) -> WorkspaceSettings {
        self.chosen_workspace().within(&self.limits)
    }

    /// What the user chose; settings that cannot be read fall back to the
    /// defaults.
    fn chosen_workspace(&self) -> Chosen<WorkspaceSettings> {
        Chosen::new(
            self.recorder
                .setting(WORKSPACE_SETTINGS)
                .ok()
                .flatten()
                .and_then(|saved| serde_json::from_str(&saved).ok())
                .unwrap_or_default(),
        )
    }

    /// One call of the tool that shows a skill, from the session's own agent.
    pub(crate) async fn suggest_skill(
        self: &Arc<Self>,
        session_id: &str,
        input: &Value,
    ) -> SkillAnswer {
        let Some(skills) = self.skills.clone().filter(|_| self.wants_suggestions()) else {
            return SkillAnswer::refused("Not shown: the user has suggestions off.");
        };
        let (shared, session_id, input) = (Arc::clone(self), session_id.to_owned(), input.clone());
        tokio::task::spawn_blocking(move || {
            shared.suggestions.propose(&session_id, &input, &skills)
        })
        .await
        .unwrap_or_else(|_| SkillAnswer::refused("Phoenix could not show the suggestion."))
    }

    /// Whether Claude's own tool asks for a skill that Phoenix has too.
    fn is_ours(&self, call: ToolCall<'_>) -> bool {
        call.tool == SKILL_TOOL
            && call.input["skill"]
                .as_str()
                .zip(self.skills.as_ref())
                .is_some_and(|(name, skills)| skills.has(name.trim_start_matches('/')))
    }

    /// Where the user wants conversations summed up now.
    pub(crate) fn compact_at(&self) -> Option<u32> {
        lock(&self.agent_limits).compact_at_tokens
    }

    /// Whether the session talks to a local model it may no longer talk to.
    fn is_closed_local(&self, agent: AgentKind, model: Option<&str>) -> bool {
        agent == AgentKind::Local && model.is_none_or(|id| self.local.place_of(id).is_none())
    }

    /// Where a session's local model is and what was said to it; `None` for
    /// the other agents. A model the user did not switch on is refused.
    pub(crate) fn local_conversation(
        &self,
        agent: AgentKind,
        session_id: &str,
        model: Option<&str>,
    ) -> Result<Option<ChatConfig>, CoreError> {
        if agent != AgentKind::Local {
            return Ok(None);
        }
        let id = model.ok_or(CoreError::LocalModelUnavailable)?;
        let conversation = self.local.conversation(session_id, id)?;
        conversation
            .map(Some)
            .ok_or(CoreError::LocalModelUnavailable)
    }

    /// The program of the plugin's agent a session talks to; `None` for the
    /// other agents. That of a plugin that is off is refused.
    pub(crate) fn plugin_agent(
        &self,
        agent: AgentKind,
        model: Option<&str>,
    ) -> Result<Option<AcpProgram>, CoreError> {
        if agent != AgentKind::Plugin {
            return Ok(None);
        }
        let program = model.and_then(|id| self.plugins.agent_of(id));
        program.map(Some).ok_or(CoreError::PluginAgentUnavailable)
    }

    /// How far `agent` may go unasked when it runs as `definition_id`. One
    /// that is denied something is held to it only while it asks.
    /// So is one the user wants a plan from, and one kept in a scratch folder,
    /// out of which its own sandbox lets it write nothing either.
    pub(crate) fn codex_access(
        &self,
        agent: AgentKind,
        session_id: &str,
        definition_id: Option<&str>,
        confined: bool,
    ) -> CodexAccess {
        if agent != AgentKind::Codex {
            return CodexAccess::default();
        }
        let mut chosen = self.settings().codex;
        if confined {
            chosen.write_scope = chosen.write_scope.min(CodexWriteScope::ProjectFolder);
        }
        // Of a turn another agent asked for it shows every step.
        let is_free = self.permissions_of(definition_id) == AgentPermissions::ALL
            && self.turn_limit(session_id).is_none();
        if is_free && !confined && !self.plans.is_on(session_id) {
            return chosen;
        }
        CodexAccess {
            approval: CodexApproval::EveryAction,
            ..chosen
        }
    }

    /// The way to the vault's tools for an agent that is about to start.
    /// Codex is given none: Phoenix hands it no tools for the vault yet. A local model has no tools at all.
    pub(crate) fn vault_key(
        &self,
        agent: AgentKind,
        session_id: &str,
        definition_id: Option<&str>,
    ) -> Option<VaultKey> {
        let permissions = self.permissions_of(definition_id);
        match agent {
            AgentKind::Claude | AgentKind::Gemini => self.vault.key_for(session_id, permissions),
            AgentKind::Codex | AgentKind::Local | AgentKind::Plugin => None,
        }
    }

    /// The way to the memory's tools for an agent that is about to start:
    /// none while the memory is off, in a session without a project and for
    /// a local model, which has no tools. Codex calls them in its own
    /// stream; for it the key only says that it has them.
    pub(crate) fn memory_key(
        &self,
        agent: AgentKind,
        session_id: &str,
        confined: bool,
    ) -> Option<String> {
        if confined || !agent.takes_tools() {
            return None;
        }
        self.memory.key_for(session_id)
    }

    /// One call of a tool for the memory. What the user has closed since the
    /// agent asked whether it may is closed.
    pub(crate) async fn use_memory(
        &self,
        session_id: &str,
        tool: MemoryTool,
        input: &Value,
    ) -> MemoryAnswer {
        let name = memory_tool_name(tool);
        let is_open = self.policy_for(session_id).is_some_and(|policy| {
            policy.evaluate(ToolCall { tool: &name, input }) == Verdict::Allow
        });
        let user = self.memory_user(session_id).filter(|_| is_open);
        let Some(user) = user else {
            return MemoryAnswer::closed();
        };
        let (memory, input) = (Arc::clone(&self.memory), input.clone());
        tokio::task::spawn_blocking(move || memory.serve(tool, &input, &user))
            .await
            .unwrap_or_else(|_| MemoryAnswer::refused("Phoenix could not finish this."))
    }

    fn memory_user(&self, session_id: &str) -> Option<MemoryUser> {
        let (agent, cwd, definition_id) = lock(&self.sessions)
            .get(session_id)
            .filter(|entry| !entry.commands.is_closed())
            .map(|entry| {
                let definition_id = entry.definition_id.clone();
                (entry.agent, entry.cwd.clone(), definition_id)
            })?;
        Some(MemoryUser {
            session_id: session_id.to_owned(),
            project: project_of(&cwd),
            agent,
            name: definition_id
                .and_then(|id| self.definition(&id))
                .map(|definition| definition.name),
        })
    }

    /// The way to the plan's tools for an agent that is about to start and
    /// calls them through the helper. Codex has them in its own stream.
    pub(crate) fn plan_key(&self, agent: AgentKind, session_id: &str) -> Option<String> {
        matches!(agent, AgentKind::Claude | AgentKind::Gemini)
            .then(|| self.plans.key_for(session_id))
    }

    /// One call of a tool for the plan, from the session's own agent.
    pub(crate) async fn use_plan(
        &self,
        session_id: &str,
        tool: PlanTool,
        input: &Value,
    ) -> PlanReply {
        if tool == PlanTool::FinishStep {
            return self.plans.finish_step(session_id, input);
        }
        let Some(project) = lock(&self.sessions)
            .get(session_id)
            .map(|entry| entry.cwd.clone())
        else {
            return PlanReply::refused("Refused: no such running session.");
        };
        let card = match self.plans.propose(session_id, &project, input) {
            Ok(card) => card,
            Err(refused) => return refused,
        };
        // The earlier plan holds no more; a card that waits may be for a call
        // it let through.
        self.opened.send_replace(());
        let open = self.card_opened(session_id);
        let reply = self.plans.answer_to(card).await;
        drop(open);
        reply
    }

    /// Why the plan of the session keeps this call from running now.
    fn held_by_plan(&self, session_id: &str, call: ToolCall<'_>) -> Option<DenyReason> {
        self.policy_for(session_id)?.held_by_plan(call)
    }

    /// Every call is decided on like any other tool call. The hook asks
    /// first and leaves a pass; one that comes without, as from a program
    /// that found the helper's token, is decided on here.
    async fn use_vault(&self, key: &str, tool: VaultTool, input: &Value) -> VaultAnswer {
        let Some(session_id) = self.vault.session_of(key) else {
            return VaultAnswer::refused("Refused: the vault is not open to this agent.");
        };
        if !self.vault.take_pass(&session_id, tool, input) {
            let answer = self
                .decide(&session_id, None, &vault_tool_name(tool), input)
                .await;
            if !answer.allow {
                return VaultAnswer::refused(&answer.message);
            }
        }
        // A pass may be older than the user's wish for a plan.
        let name = vault_tool_name(tool);
        if let Some(reason) = self.held_by_plan(&session_id, ToolCall { tool: &name, input }) {
            return VaultAnswer::refused(plan_refusal(reason));
        }
        let Some(user) = self.vault_user(session_id) else {
            return VaultAnswer::refused("Refused: no such running session.");
        };
        let (vault, input) = (Arc::clone(&self.vault), input.clone());
        tokio::task::spawn_blocking(move || vault.serve(tool, &input, &user))
            .await
            .unwrap_or_else(|_| VaultAnswer::refused("Phoenix could not finish this."))
    }

    /// Who a session's agent is and what it may do in the vault now.
    fn vault_user(&self, session_id: String) -> Option<VaultUser> {
        let sessions = lock(&self.sessions);
        let entry = sessions
            .get(&session_id)
            .filter(|entry| !entry.commands.is_closed())?;
        let definition_id = entry.definition_id.as_deref();
        let kind = handoff::agent_name(entry.agent);
        Some(VaultUser {
            agent: match definition_id.and_then(|id| self.definition(id)) {
                Some(agent) => format!("{kind} · {}", agent.name),
                None => kind.to_owned(),
            },
            access: self.vault_access(entry),
            session_id,
        })
    }

    /// The vault is outside the folder a session without a project is kept
    /// in, so to that one it is closed.
    fn vault_access(&self, entry: &SessionEntry) -> VaultAccess {
        if entry.confined {
            return VaultAccess::default();
        }
        let permissions = self.permissions_of(entry.definition_id.as_deref());
        self.vault.access(permissions)
    }

    pub(crate) fn card_opened(&self, session_id: &str) -> OpenCard<'_> {
        lock(&self.cards)
            .entry(session_id.to_owned())
            .or_default()
            .open += 1;
        self.needs_user(session_id);
        OpenCard {
            shared: self,
            session_id: session_id.to_owned(),
        }
    }

    pub(crate) fn forget_cards(&self, session_id: &str) {
        lock(&self.cards).remove(session_id);
    }

    /// Answers the permission cards of an agent that died, so that no late
    /// yes opens anything.
    pub(crate) fn withdraw_cards(&self, session_id: &str) {
        *lock(&self.losses).entry(session_id.to_owned()).or_default() += 1;
        self.rooms.askings.close_card(session_id);
        self.opened.send_replace(());
    }

    fn losses_of(&self, session_id: &str) -> u32 {
        lock(&self.losses).get(session_id).copied().unwrap_or(0)
    }

    /// Whether the session waits on a card, and when its last card closed.
    pub(crate) fn cards_of(&self, session_id: &str) -> (bool, Option<Instant>) {
        lock(&self.cards)
            .get(session_id)
            .map_or((false, None), |count| (count.open > 0, count.last_closed))
    }

    async fn ask_permission(
        &self,
        agent_session_id: Option<&str>,
        tool_use_id: Option<String>,
        tool: &str,
        input: &Value,
    ) -> BrokerAnswer {
        let Some(session_id) = self
            .session_of_agent(agent_session_id, tool_use_id.as_deref())
            .await
        else {
            return BrokerAnswer::denied("Phoenix does not know this session.");
        };
        self.decide_before_it_runs(&session_id, tool_use_id, tool, input)
            .await
    }

    /// Decides a call its agent asks about before it makes it. One to the
    /// vault comes to the core once more, through the helper, and is not
    /// asked about again then.
    pub(crate) async fn decide_before_it_runs(
        &self,
        session_id: &str,
        tool_use_id: Option<String>,
        tool: &str,
        input: &Value,
    ) -> BrokerAnswer {
        let answer = self.decide(session_id, tool_use_id, tool, input).await;
        if let Some(tool) = vault_tool(tool).filter(|_| answer.allow) {
            self.vault.leave_pass(session_id, tool, input);
        }
        if tool == COMPUTER_TOOL {
            if answer.allow {
                self.computers.leave_pass(session_id, input);
            } else {
                self.computers.refuse_step(session_id, input);
            }
        }
        if tool == PHONE_TOOL && answer.allow {
            self.phone_hands.leave_pass(session_id, input);
        }
        if tool == BROWSER_TOOL && answer.allow {
            self.browsers.leave_pass(session_id, input);
        }
        answer
    }

    /// Decides one tool call of a known session: by the settings, or by
    /// asking the user and waiting for the answer or the timeout.
    pub(crate) async fn decide(
        &self,
        session_id: &str,
        tool_use_id: Option<String>,
        tool: &str,
        input: &Value,
    ) -> BrokerAnswer {
        let call = ToolCall { tool, input };
        // Before the settings are read, so no answer falls between the two.
        let opened = self.opened.subscribe();
        let losses = self.losses_of(session_id);
        let is_unwatched = self.is_unwatched(session_id);
        let is_step = tool == COMPUTER_TOOL;
        let policy = self.policy_for_call(session_id, call);
        let shown = if is_step {
            self.computers.shown_with(session_id, input)
        } else if tool == BROWSER_TOOL {
            self.browsers.shown_with(session_id, input)
        } else if tool == PHONE_TOOL {
            self.phone_hands.shown_with(session_id, input)
        } else {
            input.clone()
        };
        let request =
            |request_id: String, fingerprint: String, risk, session_scope, project_scope| {
                EventKind::PermissionRequested {
                    request_id,
                    fingerprint,
                    tool_use_id: tool_use_id.clone(),
                    tool: tool.to_owned(),
                    input: shown.clone(),
                    risk,
                    session_scope,
                    project_scope,
                }
            };
        let verdict = policy
            .as_ref()
            .map_or(Verdict::Ask(Risk::Normal), |policy| policy.evaluate(call));
        let goes_ahead = policy.as_ref().is_some_and(|policy| {
            self.goes_ahead_aloud(session_id, policy, call, tool_use_id.as_deref())
        });
        let verdict = if goes_ahead { Verdict::Allow } else { verdict };
        // An allowed question still needs the user: without answers in its
        // input the tool never finishes.
        if tool == QUESTION_TOOL
            && !matches!(verdict, Verdict::Deny(_))
            && let Some(asked) = questions(input)
        {
            return self
                .ask_question(session_id, tool_use_id, input, asked)
                .await;
        }
        if self.is_ours(call) && !matches!(verdict, Verdict::Deny(_)) {
            let asked = request(new_id(), String::new(), Risk::Normal, None, None);
            let source = DecisionSource::Rule;
            let _ = self.record_rule_decision(session_id, &asked, Decision::Deny, source);
            return BrokerAnswer::denied(
                "Phoenix has a skill of this name, which comes before yours. Get it with the \
                 tool mcp__phoenix__use_skill.",
            );
        }
        match verdict {
            Verdict::Allow => {
                let asked = request(new_id(), String::new(), Risk::Normal, None, None);
                // Nothing an agent does may go unrecorded, so a call that
                // cannot be recorded does not run.
                let source = DecisionSource::Rule;
                match self.record_rule_decision(session_id, &asked, Decision::AllowOnce, source) {
                    Ok(()) => BrokerAnswer::allowed("Allowed by the user's settings."),
                    Err(_) => BrokerAnswer::denied("Refused: the decision could not be recorded."),
                }
            }
            Verdict::Deny(reason) => {
                let asked = request(new_id(), String::new(), Risk::Normal, None, None);
                let source = match reason {
                    DenyReason::Outside => DecisionSource::Folder,
                    DenyReason::NoPlan | DenyReason::NotInPlan => DecisionSource::Plan,
                    _ => DecisionSource::Rule,
                };
                // Refused whether or not the refusal could be recorded.
                let _ = self.record_rule_decision(session_id, &asked, Decision::Deny, source);
                BrokerAnswer::denied(refusal(reason))
            }
            Verdict::Ask(risk) => {
                let ticket = self.approvals.open(tool, input);
                let request_id = ticket.request_id.clone();
                let grant = policy
                    .as_ref()
                    .and_then(|policy| policy.session_grant(call));
                let keep = policy.filter(|_| self.saved_rules_on()).and_then(|policy| {
                    Some((offered_pattern(&policy, call)?, policy.project_root))
                });
                let asked = request(
                    request_id.clone(),
                    ticket.fingerprint.clone(),
                    risk,
                    grant.as_ref().map(SessionGrant::scope),
                    keep.as_ref().map(|(pattern, _)| pattern.clone()),
                );
                if self.recorder.record(session_id, &asked).is_err() {
                    return BrokerAnswer::denied("Refused: the question could not be recorded.");
                }
                let card = self.card_opened(session_id);
                let answer = self
                    .resolution(session_id, call, ticket, opened, (losses, is_unwatched))
                    .await;
                drop(card);
                // The policy file may have been read again, and the plan or
                // what the agent may do may have changed while the card
                // waited: an answer opens no more than it would now.
                let now = self.policy_for_call(session_id, call);
                let shut = now.as_ref().and_then(|policy| match policy.evaluate(call) {
                    Verdict::Deny(
                        reason @ (DenyReason::PolicyFile
                        | DenyReason::Permission
                        | DenyReason::Room
                        | DenyReason::Computer
                        | DenyReason::ProgramClosed
                        | DenyReason::OnlyShown
                        | DenyReason::PasswordField
                        | DenyReason::Browser
                        | DenyReason::Phone
                        | DenyReason::SecretField),
                    ) => Some(reason),
                    _ => None,
                });
                let held = now.as_ref().and_then(|policy| policy.held_by_plan(call));
                let resolution = match held {
                    _ if shut.is_some() => Resolution {
                        decision: Decision::Deny,
                        source: DecisionSource::Rule,
                    },
                    Some(_) if answer.decision != Decision::Deny => HELD_BY_PLAN,
                    _ => answer,
                };
                let opens_more = now.is_none_or(|policy| policy.session_grant(call).is_some());
                let decision = match resolution.decision {
                    Decision::AllowForSession if !opens_more => Decision::AllowOnce,
                    Decision::AllowInProject => self.keep_answer(tool, keep.filter(|_| opens_more)),
                    other => other,
                };
                let resolved = EventKind::PermissionResolved {
                    request_id,
                    decision,
                    source: resolution.source,
                };
                if self.recorder.record(session_id, &resolved).is_err() {
                    return BrokerAnswer::denied("Refused: the answer could not be recorded.");
                }
                if decision != Decision::Deny {
                    self.agree_to_room_post(session_id, call);
                }
                if decision == Decision::AllowForSession
                    && let Some(grant) = grant
                    && let Some(entry) = lock(&self.sessions).get_mut(session_id)
                {
                    entry.grants.push(grant);
                }
                if matches!(
                    decision,
                    Decision::AllowForSession | Decision::AllowInProject
                ) {
                    self.opened.send_replace(());
                }
                match (decision, resolution.source) {
                    (Decision::Deny, DecisionSource::Timeout) => {
                        BrokerAnswer::denied("Refused: nobody answered in time.")
                    }
                    (Decision::Deny, DecisionSource::Rule) => {
                        BrokerAnswer::denied(refusal(shut.unwrap_or(DenyReason::PolicyFile)))
                    }
                    (Decision::Deny, DecisionSource::Plan) => {
                        BrokerAnswer::denied(plan_refusal(held.unwrap_or(DenyReason::NoPlan)))
                    }
                    (Decision::Deny, _) => BrokerAnswer::denied("The user said no."),
                    (
                        Decision::AllowOnce | Decision::AllowForSession | Decision::AllowInProject,
                        _,
                    ) => BrokerAnswer::allowed("The user said yes."),
                }
            }
        }
    }

    /// Waits for the user's answer to `call`. An answer to another card may
    /// open this call too; the user is then not asked the same thing twice.
    async fn resolution(
        &self,
        session_id: &str,
        call: ToolCall<'_>,
        ticket: Ticket,
        mut opened: watch::Receiver<()>,
        (losses, is_unwatched): (u32, bool),
    ) -> Resolution {
        let (request_id, fingerprint) = (ticket.request_id.clone(), ticket.fingerprint.clone());
        let mut answer = pin!(async {
            if is_unwatched {
                let within = UNWATCHED_ANSWER_TIMEOUT;
                self.approvals.resolution_within(within, ticket).await
            } else {
                self.approvals.resolution(ticket).await
            }
        });
        loop {
            tokio::select! {
                resolution = &mut answer => return resolution,
                Ok(()) = opened.changed() => {
                    if self.losses_of(session_id) != losses {
                        let _ = self.approvals.answer(&request_id, &fingerprint, WITHDRAWN);
                        continue;
                    }
                    let settled = self
                        .policy_for_call(session_id, call)
                        .and_then(|policy| match policy.evaluate(call) {
                            Verdict::Allow => Some(ALLOWED_BY_RULE),
                            Verdict::Ask(_)
                                if self.goes_ahead_aloud(session_id, &policy, call, None) =>
                            {
                                Some(ALLOWED_BY_RULE)
                            }
                            Verdict::Deny(DenyReason::NoPlan | DenyReason::NotInPlan) => {
                                Some(HELD_BY_PLAN)
                            }
                            _ => None,
                        });
                    if let Some(settled) = settled {
                        // The user may have answered in the same moment; then that holds.
                        let _ = self.approvals.answer(&request_id, &fingerprint, settled);
                    }
                }
            }
        }
    }

    /// Whether what the user said aloud is the answer to a question about the
    /// call.
    fn goes_ahead_aloud(
        &self,
        session_id: &str,
        policy: &Policy,
        call: ToolCall<'_>,
        tool_use_id: Option<&str>,
    ) -> bool {
        let is_reversible = policy.goes_ahead_when_spoken(call);
        let is_told = policy.goes_ahead_when_told_so(call);
        // Their own hook stands back where they said so.
        let answers_for_hooks = self.settings().spoken_search_unasked;
        lock(&self.sessions)
            .get_mut(session_id)
            .is_some_and(|entry| {
                (entry.goes_ahead && is_reversible || entry.asks_nothing && is_told)
                    && (entry.is_own_question(call, tool_use_id) || answers_for_hooks)
            })
    }

    fn saved_rules_on(&self) -> bool {
        self.settings().saved_rules_on
    }

    /// Keeps the user's yes for the project, and says what it then stands
    /// for: this one call where nothing was offered, the setting was turned
    /// off meanwhile, or it could not be saved.
    fn keep_answer(&self, tool: &str, keep: Option<(String, PathBuf)>) -> Decision {
        let kept = keep.is_some_and(|(pattern, folder)| {
            self.saved_rules_on() && self.saved_rules.keep(&folder, tool, &pattern).is_ok()
        });
        if kept {
            Decision::AllowInProject
        } else {
            Decision::AllowOnce
        }
    }

    /// Shows the agent's questions and waits for the user's answers.
    async fn ask_question(
        &self,
        session_id: &str,
        tool_use_id: Option<String>,
        input: &Value,
        questions: Vec<AskedQuestion>,
    ) -> BrokerAnswer {
        let ticket = self.questions.open(QUESTION_TOOL, input);
        let request_id = ticket.request_id.clone();
        let asked = EventKind::QuestionAsked {
            request_id: request_id.clone(),
            fingerprint: ticket.fingerprint.clone(),
            tool_use_id,
            questions: questions.clone(),
            escalated: None,
        };
        if self.recorder.record(session_id, &asked).is_err() {
            return BrokerAnswer::denied("Refused: the question could not be recorded.");
        }
        let card = self.card_opened(session_id);
        let answer = if self.is_unwatched(session_id) {
            let within = UNWATCHED_ANSWER_TIMEOUT;
            self.questions.wait_within(within, ticket).await
        } else {
            self.questions.wait(ticket).await
        };
        drop(card);
        let (answers, source) = match answer {
            Ok(answers) => (answers, DecisionSource::Desktop),
            Err(Unanswered::TimedOut) => (None, DecisionSource::Timeout),
            Err(Unanswered::Dropped) => (None, DecisionSource::Error),
        };
        let answers = answers.and_then(|answers| question::complete(&questions, answers));
        let answered = EventKind::QuestionAnswered {
            request_id,
            answers: answers.clone(),
            source,
        };
        if self.recorder.record(session_id, &answered).is_err() {
            return BrokerAnswer::denied("Refused: the answer could not be recorded.");
        }
        match answers {
            Some(answers) => BrokerAnswer {
                updated_input: Some(question::answered(input, &answers)),
                ..BrokerAnswer::allowed("The user answered.")
            },
            None => BrokerAnswer::denied("The user did not answer the question."),
        }
    }

    /// Records a decision made by the settings alone, as a request that was
    /// settled at once.
    fn record_rule_decision(
        &self,
        session_id: &str,
        asked: &EventKind,
        decision: Decision,
        source: DecisionSource,
    ) -> Result<(), StoreError> {
        let EventKind::PermissionRequested { request_id, .. } = asked else {
            return Ok(());
        };
        let resolved = EventKind::PermissionResolved {
            request_id: request_id.clone(),
            decision,
            source,
        };
        self.recorder.record(session_id, asked)?;
        self.recorder.record(session_id, &resolved)?;
        Ok(())
    }

    /// Folders no tool may touch: Phoenix's own, the policy file's and the
    /// vault, which has tools of its own.
    fn closed_paths(&self) -> Vec<PathBuf> {
        let own = if self.settings().opened.contains(&KeptClosed::Phoenix) {
            // That of the policy file is not the user's to open.
            self.limits.folder().into_iter().collect()
        } else {
            self.own_folders()
        };
        [own, self.vault.guarded()].concat()
    }

    fn own_folders(&self) -> Vec<PathBuf> {
        let mut folders = self.protected_paths.clone();
        folders.extend(self.limits.folder());
        folders
    }

    /// The rules that hold for the session now; `None` once it is gone.
    fn policy_for(&self, session_id: &str) -> Option<Policy> {
        let settings = self.settings();
        let plan = self.plans.gate(session_id);
        let sessions = lock(&self.sessions);
        let entry = sessions.get(session_id)?;
        let definition_id = entry.definition_id.as_deref();
        let policy = Policy {
            confined: entry.confined,
            vault: self.vault_access(entry),
            memory: !entry.confined && self.memory.settings().on,
            grants: entry.grants.clone(),
            plan,
            ..self.starting_policy(settings, entry.agent, definition_id, &entry.cwd)
        };
        let policy = match &entry.routine_id {
            Some(routine) => policy.for_an_unwatched_run(self.routines.rules_of(routine)),
            None => policy,
        };
        Some(match entry.turn_limit {
            None => policy,
            Some(limit) => Policy {
                permissions: policy.permissions.within(limit),
                for_an_agent: true,
                grants: Vec::new(),
                saved: Vec::new(),
                ..policy
            },
        })
    }

    /// The rules that hold for an agent that has only just started in
    /// `folder`, under the settings that hold now.
    fn starting_policy(
        &self,
        settings: PermissionSettings,
        agent: AgentKind,
        definition_id: Option<&str>,
        folder: &Path,
    ) -> Policy {
        let mut permissions = self.permissions_of(definition_id);
        // Codex makes an approved file change in its read-only sandbox too
        // (T1), so Phoenix refuses it.
        let reads_only = settings.codex.write_scope == CodexWriteScope::ReadOnly;
        if agent == AgentKind::Codex && reads_only {
            permissions.write_files = false;
        }
        Policy {
            shell_mode: settings.shell_mode,
            file_mode: settings.file_mode,
            rules: settings.rules,
            protected_paths: self.closed_paths(),
            permissions,
            secret_files_unasked: settings.secret_files_unasked,
            spoken_harm_unasked: settings.spoken_harm_unasked,
            opened: settings.opened,
            ceiling: self.limits.ceiling(agent),
            saved: if settings.saved_rules_on {
                self.saved_rules.grants_in(folder)
            } else {
                Vec::new()
            },
            ..Policy::for_project(folder)
        }
    }

    /// Finds the session by the agent's own session id or, failing that,
    /// by a tool call the agent has announced.
    async fn session_of_agent(
        &self,
        agent_session_id: Option<&str>,
        tool_use_id: Option<&str>,
    ) -> Option<String> {
        for _ in 0..SESSION_LOOKUP_ATTEMPTS {
            let found = {
                let ids = lock(&self.agent_ids);
                agent_session_id
                    .and_then(|id| ids.sessions.get(id))
                    .or_else(|| tool_use_id.and_then(|id| ids.tool_uses.get(id)))
                    .cloned()
            };
            if let Some(session_id) = found {
                return Some(session_id);
            }
            tokio::time::sleep(SESSION_LOOKUP_PAUSE).await;
        }
        None
    }
}

/// The lines of the file at `path` that could become guidelines.
pub fn guideline_candidates(path: &Path) -> Result<Vec<GuidelineCandidate>, CoreError> {
    let is_readable =
        fs::metadata(path).is_ok_and(|file| file.is_file() && file.len() <= GUIDELINE_FILE_LIMIT);
    if !is_readable {
        return Err(CoreError::UnreadableFile);
    }
    let text = fs::read_to_string(path).map_err(|_| CoreError::UnreadableFile)?;
    Ok(guidelines::candidates(&text))
}
