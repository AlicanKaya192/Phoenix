//! Normalised events and the versioned messages exchanged between the core
//! and its clients.
//!
//! The TypeScript side of these types is generated from this crate by
//! `cargo test`; see `.cargo/config.toml` for the output directory.

mod api;
mod app;
mod asked;
mod audit;
mod backup;
mod board;
mod bridge;
mod browser;
mod computer;
mod container;
mod context;
mod document;
mod effort;
mod event;
mod folder_trust;
mod later;
mod library;
mod local;
mod login;
mod look;
mod mcp;
mod memory;
mod merge;
mod notice;
mod past;
mod phone;
mod phone_use;
mod picture;
mod plan;
mod plugin;
mod policy;
mod progress;
mod recipe;
mod room;
mod routine;
mod routing;
mod rpc;
mod settings;
mod setup;
mod skill;
mod thread;
mod tree;
mod trigger;
mod vault;
mod watcher;
mod weather;
mod web_page;
mod workspace;

pub use api::{
    ApiEvent, ApiEventKind, ApiKey, ApiMessage, ApiSession, ApiSessionState, ApiSpeaker,
    LocalApiRefusal, LocalApiReply, LocalApiRequest, LocalApiState,
};
pub use app::{AppPage, AppPart};
pub use asked::AskedModel;
pub use audit::{AuditCheck, AuditFinding, AuditState, SecurityAudit};
pub use backup::{
    BackupCare, BackupChange, BackupClosed, BackupEntry, BackupKeyExport, BackupListing,
    BackupOpening, BackupPart, BackupPlaceProblem, BackupPreview, BackupProblem, BackupRemote,
    BackupRemoteProblem, BackupRestore, BackupSecret, BackupSecrets, BackupSendProblem,
    BackupSending, BackupSettings, BackupState, BackupWrite,
};
pub use board::{
    BoardCard, BoardLane, BoardRefusal, BoardReply, BoardRequest, CardDraft, CardStartPlan,
    CommandAccess, FileAccess, LONGEST_CARD_DETAILS, LONGEST_CARD_LABEL, LONGEST_CARD_TITLE,
    MOST_CARDS, StartAccess,
};
pub use browser::{
    BROWSER_MINUTES, BrowserAction, BrowserListing, BrowserRefusal, BrowserReply, BrowserRequest,
    BrowserView, LONGEST_WRITTEN, MOST_BROWSERS, MOST_SITES, OpenBrowser, USE_BROWSER_TOOL,
    USUAL_BROWSER_MINUTES, use_browser_description, use_browser_schema,
};
pub use computer::{
    COMPUTER_TOLD, ComputerAction, ComputerButton, ComputerUse, LONGEST_POINTED, LONGEST_TYPED,
    MOST_DRAGGED, USE_COMPUTER_TOOL, use_computer_description, use_computer_schema,
};
pub use container::{
    ContainedAgent, ContainerEngine, ContainerImage, ContainerProblem, ContainerRefusal,
    ContainerReply, ContainerRequest, ContainerSignIn, ContainerState, MOST_CONTAINER_HOSTS,
};
pub use context::{ContextBreakdown, ContextItem, ContextLists, ContextPart, ContextPartKind};
pub use document::{
    DocumentAuthor, DocumentChoices, DocumentTool, LONGEST_CHOICE, LONGEST_DOCUMENT,
    LONGEST_DOCUMENT_TITLE, MOST_CHOICE_COLUMNS, MOST_CHOICES,
};
pub use effort::{efforts_to_choose, is_effort};
pub use event::{
    AgentKind, AgentState, AskedBefore, AskedQuestion, ContextUsage, Decision, DecisionSource,
    EndReason, Event, EventKind, ModelSpend, MovedMessage, QuestionOption, QuotaWindow, Risk,
    Speaker, TurnTiming, WaitReason, read_event_line,
};
pub use folder_trust::UntrustedFolder;
pub use later::{
    LATEST_MESSAGE_MS, LONGEST_LATER_MESSAGE, LaterHeld, LaterMessage, LaterRefusal, LaterReply,
    LaterRequest, MOST_LATER_MESSAGES, QuotaWait,
};
pub use library::{
    LibraryEntry, LibraryFolder, LibraryKind, LibraryListing, LibraryOpening, LibraryPreview,
    LibraryProblem, LibrarySave,
};
pub use local::{LocalModel, LocalModelSettings, LocalModels, LocalNotice, LocalServer};
pub use login::{
    FillOutcome, KeptLogin, LONGEST_LOGIN_NAME, LoginListing, LoginRefusal, LoginReply,
    LoginRequest, MOST_LOGINS, NewLogin, PastFill,
};
pub use look::{
    DraftAnswer, DraftOutcome, DraftRow, LARGEST_TEXT, LockedArea, LookChoice, LookDensity,
    LookFont, LookSetting, LookTheme, MOST_DRAFT_ROWS, PROPOSE_SETTINGS_TOOL, SMALLEST_TEXT,
    TEXT_STEP, TextSize, propose_settings_description, propose_settings_schema,
};
pub use mcp::{
    McpAccount, McpApproval, McpCandidate, McpCandidateState, McpCliFile, McpCliFileState,
    McpEndpoint, McpImportPick, McpLaunch, McpRefusal, McpReply, McpRequest, McpServer,
    McpServerDraft, McpTool, McpTrial, McpTrialMark, McpVariable, McpVariableState, SecretText,
};
pub use memory::{
    LONGEST_MEMORY, MemoryAct, MemoryActor, MemoryEntry, MemoryFinding, MemoryListing,
    MemoryLogEntry, MemoryMessage, MemoryOrigin, MemoryProject, MemoryRefusal, MemoryReply,
    MemoryRequest, MemorySettings, MemorySource, MemoryState, MemoryTool, PastPassage,
};
pub use merge::{
    LONGEST_MERGE_COMMAND, LONGEST_MERGE_LIMIT_MINUTES, MOST_MERGE_BRANCHES, MergeApproval,
    MergeBranch, MergeBranchState, MergeEnd, MergeFinding, MergeOutcome, MergePart, MergeQueue,
    MergeRecord, MergeRefusal, MergeReply, MergeRequest, MergeRun, MergeSetup, MergeTrial,
    MergeTrialKind, MergeTried,
};
pub use notice::{
    FinishNotice, FinishNoticeReply, FinishNoticeRequest, FinishNoticeState, FinishState,
    NoticeOutcome, NoticeRefusal, NoticeSent,
};
pub use past::{ChatSource, ExportProblem, ExportedChatEntry, PastEvent};
pub use picture::{MOST_PICTURES, PictureWindow, SentPicture, TakenPicture};
pub use plan::{
    LONGEST_PLAN_PATH, LONGEST_PLAN_TEXT, MOST_PLAN_PATHS, MOST_PLAN_STEPS, PlanLine, PlanMark,
    PlanTool,
};
pub use plugin::{
    PLUGIN_FILE, PLUGIN_FOLDER, Plugin, PluginAbout, PluginCommand, PluginListener, PluginOffer,
    PluginRefusal, PluginReply, PluginRequest, PluginState,
};
pub use policy::{
    NetworkAccess, PolicyLimits, PolicyProblem, PolicyReport, PolicyState, read_policy,
};
pub use progress::{ProgressStep, StepState};
pub use recipe::{
    Batch, BatchChanges, BatchDraft, BatchState, BatchTask, BatchTaskState, LARGEST_RECIPE,
    LONGEST_RECIPE_VALUE, MOST_BATCH_TASKS, MOST_BATCHES, MOST_RECIPE_DEPTH, MOST_RECIPE_STEPS,
    MOST_RECIPES, Recipe, RecipeListing, RecipeParameter, RecipeProblem, RecipeRefusal,
    RecipeReply, RecipeRequest, RecipeStep, RecipeUse, TRIES_OF_A_TASK, USUAL_RECIPE_DEPTH,
};
pub use room::{
    LONGEST_ROOM_CHAIN, LONGEST_ROOM_CHOICE, LONGEST_ROOM_MESSAGE, LONGEST_ROOM_NOTE,
    LONGEST_ROOM_PATH, LONGEST_ROOM_QUESTION, MOST_ROOM_CHOICES, MOST_ROOM_NOTES, RoomAuthor,
    RoomEvent, RoomFate, RoomMember, RoomMessage, RoomNote, RoomRefusal, RoomReply, RoomRequest,
    RoomSettings, RoomTarget, RoomTool, RoomView, RoomWait, RoomWaitFor,
};
pub use routine::{
    LEAST_MINUTES_BETWEEN_RUNS, LEAST_SPENDING_LIMIT, LONGEST_CRON, LONGEST_ROUTINE_NAME,
    LONGEST_ROUTINE_RULE, LONGEST_ROUTINE_TASK, MINUTES_A_DAY, MOST_MINUTES_BETWEEN_RUNS,
    MOST_ROUTINE_RULES, MOST_ROUTINES, MOST_SPENDING_LIMIT, MissedRun, OutsideHours, Routine,
    RoutineDraft, RoutineListing, RoutineRefusal, RoutineReply, RoutineRequest, RoutineRule,
    RoutineRun, RoutineSchedule, RunOutcome, RunQuestion, Weekday, WhenMissed, WorkingHours,
};
pub use routing::{
    ModelTier, RoutedRule, RoutingAnswer, RoutingConditions, RoutingHeld, RoutingInput,
    RoutingOutcome, RoutingProblem, RoutingQuestion, RoutingRule, RoutingSettings, RoutingStanding,
    RoutingTarget, RoutingTrial,
};
pub use rpc::{
    AgentHistoryEntry, AgentModel, AgentQuota, AgentReport, AgentUse, AmountUsed, ChatExport,
    ComputerUsage, Delivery, ErrorCode, GpuUse, MovePreview, Request, RequestEnvelope,
    ResponseBody, RpcError, SearchResult, ServerMessage, SessionChoices, SessionMark,
    SessionSummary, SnippetPart, SpokenChat, TurnSpend, UserDecision,
};
pub use setup::{
    AgentAdding, AgentChoice, AgentSuggestionOutcome, RefusedSkill, SUGGEST_AGENT_TOOL,
    SUGGEST_SKILLS_FROM_TOOL, SkillSourceFinds, suggest_agent_description, suggest_agent_schema,
    suggest_skills_from_description, suggest_skills_from_schema,
};
pub use skill::{
    FindProblem, FoundSkill, ReadySkill, SUGGEST_SKILL_TOOL, SkillChange, SkillChanged, SkillFinds,
    SkillProblem, SkillSuggestionOutcome, USE_SKILL_TOOL, suggest_skill_description,
    suggest_skill_schema, use_skill_description, use_skill_schema,
};
pub use thread::{
    LONGEST_THREAD_TASK, LONGEST_THREAD_TITLE, MOST_THREADS, ThreadOutcome, ThreadTool,
};
pub use watcher::{WatcherMiss, WatcherRefusal, WatcherReply, WatcherRequest, WatcherState};
pub use weather::{WEATHER_TOOL, weather_description, weather_schema};

pub use settings::{
    AgentDefinition, AgentLimits, AgentPermissions, AgentRole, AgentStanding, CodexAccess,
    CodexApproval, CodexWriteScope, CommandRuleConfig, CommandTrial, FileMode, Guideline,
    GuidelineCandidate, GuidelineScope, KeptClosed, LEAST_COMPACT_AT, PermissionConfig,
    RuleDecision, SavedRule, ShellMode,
};

pub use tree::{
    Branch, BranchSummary, LineageEntry, SessionTree, Starter, SuggestedSession, SuggestionReason,
};

pub use trigger::{
    GitHubEvent, GitHubProblem, GitHubWatch, HOOK_FILE, Hook, HookDraft, HookEvent, HookOutcome,
    HookRun, LONGEST_HOOK_COMMAND, LONGEST_STANDING_ORDER, MOST_GITHUB_WATCHES, MOST_HOOKS,
    MOST_STANDING_HOURS, MOST_STANDING_ORDERS, StandingOrder, TriggerListing, TriggerRefusal,
    TriggerReply, TriggerRequest, USUAL_STANDING_HOURS, WebhookState,
};
pub use vault::{
    NoteAnswer, NoteStyle, VaultAuthor, VaultCarry, VaultFolderRemoval, VaultHit, VaultLink,
    VaultListing, VaultNote, VaultNoteEntry, VaultRemoval, VaultSettings, VaultSkipped,
    VaultStructure, VaultTool, VaultVersion, VaultVersionReason, VaultWay, VaultWrite,
};

pub use bridge::{
    BridgeInvitation, BridgePerson, BridgeRefusal, BridgeReply, BridgeRequest, BridgeState,
    BridgeTrouble, LONGEST_BRIDGE_NAME, MOST_BRIDGE_PEOPLE,
};
pub use phone::{
    MOST_PHONES, OLDEST_PHONE_PROTOCOL_VERSION, PHONE_PROTOCOL_VERSION, PairedPhone, PhoneAnswer,
    PhoneCall, PhoneDenial, PhoneEnvelope, PhoneInvitation, PhoneMessage, PhoneNote, PhoneRefusal,
    PhoneReply, PhoneRequest, PhoneRights, PhoneState,
};
pub use phone_use::{
    LONGEST_PHONE_TEXT, PHONE_USE_SINCE, PhoneScreen, PhoneStep, PhoneStepOutcome,
    PhoneStepRefusal, PhoneThing, USE_PHONE_TOOL, use_phone_description, use_phone_schema,
};
pub use web_page::{WebPageRefusal, WebPageReply, WebPageRequest, WebPageState};
pub use workspace::{
    ChangeKind, ChangedFile, CheckpointInfo, CheckpointReason, CheckpointRestore, DiffHunk,
    DiffLine, DiffLineKind, FileDifference, ProjectChanges, WorkspaceSettings, WorktreeInfo,
    WorktreeRemoval,
};

/// Bumped whenever a message changes in a way an older peer cannot read.
pub const PROTOCOL_VERSION: u32 = 2;

/// The WebSocket sub-protocol every peer offers first. The peer's token
/// travels as the second offered value, because browsers cannot set any
/// other handshake header.
pub const SUB_PROTOCOL: &str = "phoenix.v1";

/// What stands before the name of every tool of Phoenix's own, whichever
/// agent calls it.
pub const OWN_TOOL_PREFIX: &str = "mcp__phoenix__";

/// Set in the agent CLI's environment to the Phoenix session it runs for,
/// so the helper it starts can say whose request it carries.
pub const SESSION_VARIABLE: &str = "PHOENIX_SESSION_ID";

/// Set to the session's key to the vault's tools, only while the user lets
/// this agent read the vault.
pub const VAULT_KEY_VARIABLE: &str = "PHOENIX_VAULT_KEY";
/// Set beside it when the agent may also write.
pub const VAULT_WRITE_VARIABLE: &str = "PHOENIX_VAULT_WRITE";

/// Set to the session's key to the plan's tools and to the one that drafts
/// settings. It opens nothing; it keeps one session's agent from speaking for
/// another.
pub const PLAN_KEY_VARIABLE: &str = "PHOENIX_PLAN_KEY";

/// Set to the session's key to the memory's tools, only while the user has
/// the memory on and the session has a project.
pub const MEMORY_KEY_VARIABLE: &str = "PHOENIX_MEMORY_KEY";

/// Set to the session's key to the tools of its project's room, only while
/// the user has the room open.
pub const ROOM_KEY_VARIABLE: &str = "PHOENIX_ROOM_KEY";

/// Set to the session's key to the tool for other programs' windows, only
/// while the user has it on.
pub const COMPUTER_KEY_VARIABLE: &str = "PHOENIX_COMPUTER_KEY";

/// Set to the session's key to the tool for its browser, only while the user
/// has it on.
pub const BROWSER_KEY_VARIABLE: &str = "PHOENIX_BROWSER_KEY";

/// Set while the user speaks with the session.
pub const SPOKEN_VARIABLE: &str = "PHOENIX_SPOKEN";
/// Set while the agent may start threads.
pub const THREADS_VARIABLE: &str = "PHOENIX_THREADS";
/// Set while a phone of the user's is there for the agent to work on.
pub const PHONE_VARIABLE: &str = "PHOENIX_PHONE";

/// Set where the agent runs in a container: a command with the user's secrets
/// would run outside of it.
pub const CONTAINED_VARIABLE: &str = "PHOENIX_CONTAINED";

/// Set while nobody watches the session: an answer may take hours.
pub const UNWATCHED_VARIABLE: &str = "PHOENIX_UNWATCHED";

/// Set while the user wants to be shown skills their agents suggest.
pub const SUGGEST_SKILLS_VARIABLE: &str = "PHOENIX_SUGGEST_SKILLS";

/// Set where the agent may also show agents and the skills of an address.
pub const SETUP_VARIABLE: &str = "PHOENIX_SETUP";
