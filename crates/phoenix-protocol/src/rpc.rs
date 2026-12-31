use crate::api::{LocalApiReply, LocalApiRequest};
use crate::asked::AskedModel;
use crate::audit::SecurityAudit;
use crate::backup::{
    BackupCare, BackupKeyExport, BackupListing, BackupOpening, BackupPlaceProblem,
    BackupRemoteProblem, BackupRestore, BackupSending, BackupWrite,
};
use crate::board::{BoardReply, BoardRequest};
use crate::bridge::{BridgeReply, BridgeRequest};
use crate::browser::{BrowserReply, BrowserRequest};
use crate::container::{ContainerReply, ContainerRequest};
use crate::document::DocumentTool;
use crate::event::{
    AgentKind, AgentState, Decision, Event, EventKind, ModelSpend, MovedMessage, QuotaWindow,
    TurnTiming,
};
use crate::folder_trust::UntrustedFolder;
use crate::later::{LaterReply, LaterRequest};
use crate::library::{LibraryListing, LibraryOpening, LibraryPreview, LibrarySave};
use crate::local::LocalModels;
use crate::login::{LoginReply, LoginRequest};
use crate::look::{DraftAnswer, LookChoice};
use crate::mcp::{McpLaunch, McpReply, McpRequest, SecretText};
use crate::memory::{MemoryReply, MemoryRequest, MemoryTool};
use crate::merge::{MergeReply, MergeRequest};
use crate::notice::{FinishNoticeReply, FinishNoticeRequest};
use crate::past::{ChatSource, ExportProblem, ExportedChatEntry};
use crate::phone::{PhoneReply, PhoneRequest};
use crate::picture::{PictureWindow, TakenPicture};
use crate::plan::PlanTool;
use crate::plugin::{PluginReply, PluginRequest};
use crate::policy::PolicyReport;
use crate::recipe::{RecipeReply, RecipeRequest};
use crate::room::{RoomReply, RoomRequest, RoomTool};
use crate::routine::{RoutineReply, RoutineRequest};
use crate::routing::{RoutingHeld, RoutingInput, RoutingSettings, RoutingTrial};
use crate::settings::{
    AgentDefinition, AgentLimits, AgentRole, AgentStanding, CommandTrial, Guideline,
    GuidelineCandidate, PermissionConfig, SavedRule,
};
use crate::setup::{AgentAdding, AgentChoice, RefusedSkill};
use crate::skill::{SkillChange, SkillChanged, SkillFinds};
use crate::thread::ThreadTool;
use crate::tree::{BranchSummary, SessionTree, SuggestedSession};
use crate::trigger::{TriggerReply, TriggerRequest};
use crate::vault::{
    NoteAnswer, NoteStyle, VaultCarry, VaultFolderRemoval, VaultHit, VaultListing, VaultNote,
    VaultRemoval, VaultSettings, VaultTool, VaultVersion, VaultWay, VaultWrite,
};
use crate::watcher::{WatcherReply, WatcherRequest};
use crate::web_page::{WebPageReply, WebPageRequest};
use crate::workspace::{
    ChangedFile, CheckpointInfo, CheckpointRestore, FileDifference, ProjectChanges,
    WorkspaceSettings, WorktreeInfo, WorktreeRemoval,
};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::BTreeMap;
use ts_rs::TS;

/// A client request; `id` is echoed in the matching response.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct RequestEnvelope {
    pub id: u32,
    #[serde(flatten)]
    pub request: Request,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(tag = "method", content = "params", rename_all = "snake_case")]
#[ts(export)]
pub enum Request {
    Hello {
        protocol_version: u32,
    },
    StartSession {
        cwd: String,
        prompt: String,
        /// Claude when the request names none.
        #[serde(default)]
        agent: AgentKind,
        /// One of the ids `ListModels` gave; the agent's own default when
        /// the request names none.
        #[serde(default)]
        model: Option<String>,
        /// How hard the model works, as its CLI names it: one of the efforts
        /// `ListModels` gave for the model. Not looked at when a rule picks
        /// the model.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        effort: Option<String>,
        /// The user's agent the session runs as; without one nothing but
        /// the permission settings holds it back.
        #[serde(default)]
        definition_id: Option<String>,
        /// Set when the user picked neither the agent nor the model: while
        /// the routing rules are on they pick both, and the two above are
        /// not looked at.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        routing: Option<RoutingInput>,
        #[serde(default, skip_serializing_if = "SessionChoices::is_empty")]
        #[ts(as = "Option<SessionChoices>", optional)]
        choices: SessionChoices,
    },
    /// While the routing rules are on they have a say in every message of a
    /// session whose model the user did not pick.
    SendMessage {
        session_id: String,
        text: String,
        delivery: Delivery,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        routing: Option<RoutingInput>,
        /// The ids `TakePicture` gave.
        #[serde(default, skip_serializing_if = "Vec::is_empty")]
        #[ts(optional, as = "Option<Vec<String>>")]
        pictures: Vec<String>,
        /// The user says it aloud, and may have written in the chat so far.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        spoken: Option<SpokenChat>,
    },
    /// Has the agent hear a message that waits behind its turn now. One that
    /// has gone to it meanwhile stays where it is.
    SendQueuedNow {
        session_id: String,
        message_id: String,
    },
    /// Hides what looks like a secret in words the user is about to quote from
    /// elsewhere, as from their terminal. Nothing is kept of them.
    HideSecrets {
        text: String,
    },
    /// The windows the user can take a picture of now.
    ListPictureWindows,
    /// Takes a picture of one window. It goes nowhere until a message names it.
    TakePicture {
        window: String,
    },
    /// Keeps a picture the window made itself, such as of the previewed page
    /// with what the user drew over it. It too goes nowhere until a message
    /// names it.
    KeepPicture {
        /// What it is of.
        name: String,
        /// A PNG, as base64.
        png: String,
    },
    /// Lets go of a picture that was not sent.
    ForgetPicture {
        id: String,
    },
    AnswerPermission {
        request_id: String,
        fingerprint: String,
        decision: Decision,
    },
    StopSession {
        session_id: String,
    },
    /// Whether what the agent of a chat the user speaks with does from now on
    /// goes ahead without a question, as they said aloud. What may not be
    /// undone is asked all the same.
    AskNothing {
        session_id: String,
        on: bool,
    },
    /// Takes a session off the list and stops its agent. Its record stays; a
    /// new message in it brings it back.
    RemoveSession {
        session_id: String,
    },
    /// Stops a session's agent and deletes what was said and done in it. It
    /// cannot be undone; files the agent made and notes in a vault stay.
    DeleteSession {
        session_id: String,
    },
    /// Keeps what the user wants of a session on the list. What is absent
    /// stays as it is.
    MarkSession {
        session_id: String,
        /// Its name on the list; an empty one gives back its own.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        title: Option<String>,
        /// It stands above all others.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        pinned: Option<bool>,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        unread: Option<bool>,
        /// The user's own group it stands in; an empty one takes it out.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        group: Option<String>,
        /// What stands before its name, as the window names it; an empty one
        /// takes it away.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        symbol: Option<String>,
    },
    /// The user hands one session's work to another; the receiver gets it
    /// when its running turn ends.
    HandOff {
        from_session_id: String,
        to_session_id: String,
        note: String,
    },
    /// The same, to a session of `agent` that starts with this work, in the
    /// sender's folder.
    HandOffToNew {
        from_session_id: String,
        agent: AgentKind,
        note: String,
    },
    /// What would go to `agent`, another provider's, if the session's
    /// conversation moved to it; sends nothing. Refused while the setting is
    /// off.
    PreviewMove {
        session_id: String,
        agent: AgentKind,
    },
    /// Starts a session of `agent` in the same folder with the text the user
    /// saw. Refused while the setting is off, and with
    /// `ConversationChanged` when that text would no longer be the same.
    MoveSession {
        session_id: String,
        agent: AgentKind,
        /// The preview's.
        fingerprint: String,
    },
    /// Makes a branch of the session at one of its agent's messages, which
    /// must belong to a finished turn. Nothing starts and nothing is sent
    /// until a message is written in the branch.
    ForkSession {
        session_id: String,
        /// The message's place in the session's log.
        seq: u64,
    },
    /// The branches around a session, and which session started which.
    GetSessionTree {
        session_id: String,
    },
    /// Has a model write in a line or two what a branch came to; it is given
    /// no tools and leaves no trace in any session.
    SummariseBranch {
        session_id: String,
        /// Whom to ask; without one a model of Claude's that Phoenix picks.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        model: Option<AskedModel>,
    },
    /// The folder the next session without a project will have; it is made
    /// when there is none waiting.
    ScratchFolder,
    /// Starts a session without a project in that folder. Its file tools are
    /// refused everything outside of it.
    StartScratchSession {
        prompt: String,
        #[serde(default)]
        agent: AgentKind,
        #[serde(default)]
        model: Option<String>,
        /// How hard the model works, as its CLI names it: one of the efforts
        /// `ListModels` gave for the model. Not looked at when a rule picks
        /// the model.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        effort: Option<String>,
        #[serde(default)]
        definition_id: Option<String>,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        routing: Option<RoutingInput>,
        #[serde(default, skip_serializing_if = "SessionChoices::is_empty")]
        #[ts(as = "Option<SessionChoices>", optional)]
        choices: SessionChoices,
    },
    /// The few sessions that look left in the middle, by their records alone.
    SuggestSessions,
    /// Sent by the helper the agent CLI starts, never by the window.
    AskPermission {
        /// The agent's own id for the session the tool call belongs to.
        /// The hook knows it; the permission tool only knows the tool call.
        agent_session_id: Option<String>,
        tool_use_id: Option<String>,
        tool: String,
        input: Value,
    },
    /// Sent by the helper: run one command with secret values the user
    /// gives. Never sent by the window.
    RunWithSecret {
        /// Phoenix's session id, as the helper received it at launch.
        session_id: String,
        command: String,
        names: Vec<String>,
    },
    /// Sent by the helper the CLI started for one of the MCP servers this
    /// session was given: what it is to run. Never sent by the window.
    StartMcpServer {
        session_id: String,
        name: String,
    },
    /// Sent by the helper in the place of a server the user has an account
    /// at: one message of the agent's to it.
    RelayToMcpServer {
        session_id: String,
        name: String,
        message: Value,
    },
    /// Sent by the helper: the headers of such a server at an address.
    McpHeaders {
        session_id: String,
        name: String,
    },
    /// Sent by the helper: one call of a tool for the user's vault. Never
    /// sent by the window.
    UseVault {
        /// The key the helper received at launch; it stands for one session,
        /// as a session's id is no secret between agents.
        key: String,
        tool: VaultTool,
        /// The tool's input as the agent gave it.
        input: Value,
    },
    /// Sent by the helper: show the user a small page of the agent's. It
    /// permits nothing and reads nothing. Never sent by the window.
    ShowApp {
        session_id: String,
        title: String,
        html: String,
        /// How tall the frame should be, in pixels.
        #[serde(default)]
        height: Option<u32>,
    },
    /// The user's answer to a secret request; `None` means "do not give".
    AnswerSecret {
        request_id: String,
        fingerprint: String,
        values: Option<BTreeMap<String, String>>,
    },
    /// The user's answer to each of the agent's questions; `None` declines.
    AnswerQuestion {
        request_id: String,
        fingerprint: String,
        answers: Option<BTreeMap<String, String>>,
    },
    /// Sent by the helper: one call of a tool for the project's memory.
    /// Never sent by the window.
    UseMemory {
        /// The key the helper received at launch; it stands for one session.
        key: String,
        tool: MemoryTool,
        /// The tool's input as the agent gave it.
        input: Value,
    },
    /// Sent by the helper: one call of a tool for the project's room. Never
    /// sent by the window.
    UseRoom {
        /// The key the helper received at launch; it stands for one session.
        key: String,
        tool: RoomTool,
        /// The tool's input as the agent gave it.
        input: Value,
    },
    /// Sent by the helper: one call of the tool for other programs' windows.
    /// Never sent by the window.
    UseComputer {
        /// The key the helper received at launch; it stands for one session.
        key: String,
        /// The tool's input as the agent gave it.
        input: Value,
    },
    /// Sent by the helper: one call of the tool for the agents' browser.
    /// Never sent by the window.
    UseBrowser {
        /// The key the helper received at launch; it stands for one session.
        key: String,
        /// The tool's input as the agent gave it.
        input: Value,
    },
    /// Closes every program to the chat that the user opened to it.
    CloseComputer {
        session_id: String,
    },
    /// Sent by the helper: one call of a tool for the agent's plan. Never
    /// sent by the window.
    UsePlan {
        /// The key the helper received at launch; it stands for one session.
        key: String,
        tool: PlanTool,
        /// The tool's input as the agent gave it.
        input: Value,
    },
    /// The user wants a plan first in this session, or no longer. Holds from
    /// the next tool call on, also in a turn that runs.
    SetPlanGate {
        session_id: String,
        on: bool,
    },
    /// The user picks another model, or another effort, for a session that is
    /// there already; its agent stays. Holds from the next turn on.
    ChangeModel {
        session_id: String,
        /// `None` leaves it to the agent, as with `effort`.
        model: Option<String>,
        effort: Option<String>,
    },
    /// The user looks at what fills the session's context. The agent's answer
    /// comes as an event; one that gives none, or does not run, says nothing.
    MeasureContext {
        session_id: String,
    },
    /// Has the agent sum the conversation up now, in a turn of its own behind
    /// what already waits.
    CompactSession {
        session_id: String,
    },
    /// The user's yes or no to the plan they saw.
    AnswerPlan {
        request_id: String,
        fingerprint: String,
        approve: bool,
    },
    /// Sent by the helper: show the user a draft of settings. It changes
    /// nothing. Never sent by the window.
    ProposeSettings {
        /// The key the helper received at launch; it stands for one session.
        key: String,
        /// The tool's input as the agent gave it.
        input: Value,
    },
    /// Sent by the helper: one skill's text, Phoenix's own before the ones of
    /// the agent's program. Never sent by the window.
    UseSkill {
        /// The key the helper received at launch; it stands for one session.
        key: String,
        /// The tool's input as the agent gave it.
        input: Value,
    },
    /// Sent by the helper: one call of a tool for the chat's threads. Never
    /// sent by the window.
    UseThread {
        /// The key the helper received at launch; it stands for one session.
        key: String,
        tool: ThreadTool,
        /// The tool's input as the agent gave it.
        input: Value,
    },
    /// Sent by the helper: one call of a tool for the chat's documents. Never
    /// sent by the window.
    UseDocument {
        /// The key the helper received at launch; it stands for one session.
        key: String,
        tool: DocumentTool,
        /// The tool's input as the agent gave it.
        input: Value,
    },
    /// The user changed a document by hand. `ConversationChanged` when it is
    /// no longer at that version.
    EditDocument {
        session_id: String,
        document_id: String,
        /// The version the user saw.
        version: u32,
        /// The whole new text.
        text: String,
    },
    /// Sent by the helper: the weather, for an agent the user speaks with.
    /// Never sent by the window.
    Weather {
        /// The key the helper received at launch; it stands for one session.
        key: String,
        /// The tool's input as the agent gave it.
        input: Value,
    },
    /// Sent by the helper: a step on the user's phone. Never sent by the
    /// window.
    UsePhone {
        /// The key the helper received at launch; it stands for one session.
        key: String,
        /// The tool's input as the agent gave it.
        input: Value,
    },
    /// The agent makes a skill of what it has done and shows it to the user.
    SuggestSkill {
        /// The key the helper received at launch; it stands for one session.
        key: String,
        /// The tool's input as the agent gave it.
        input: Value,
    },
    /// The user adds the skill they see, or does not want it.
    AnswerSkillSuggestion {
        session_id: String,
        suggestion_id: String,
        fingerprint: String,
        add: bool,
    },
    /// The agent shows the user an agent they could add.
    SuggestAgent {
        /// The key the helper received at launch; it stands for one session.
        key: String,
        /// The tool's input as the agent gave it.
        input: Value,
    },
    /// The user adds the agent they see, or does not want it.
    AnswerAgentSuggestion {
        session_id: String,
        suggestion_id: String,
        fingerprint: String,
        add: bool,
        /// What the user changed on the card; without it all is as suggested.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        choice: Option<AgentChoice>,
    },
    /// The agent wants the user to see the skills at an address on GitHub.
    SuggestSkillsFrom {
        /// The key the helper received at launch; it stands for one session.
        key: String,
        /// The tool's input as the agent gave it.
        input: Value,
    },
    /// The user has Phoenix look at the address they see. What it finds comes
    /// as an event.
    LookAtSkillSource {
        session_id: String,
        suggestion_id: String,
        fingerprint: String,
    },
    /// The user adds the skills they picked there, or none of them.
    AnswerSkillSource {
        session_id: String,
        suggestion_id: String,
        fingerprint: String,
        /// The ids of the picked ones; none closes the card.
        ids: Vec<String>,
    },
    /// What the user does with the draft they see. The answer names the
    /// settings the window is to change; the core keeps none of them.
    AnswerSettingsDraft {
        session_id: String,
        draft_id: String,
        fingerprint: String,
        answer: DraftAnswer,
    },
    /// The user wants the calls that were cut off made again. The agent makes
    /// them itself, and asks as it always does.
    RepeatInterrupted {
        session_id: String,
        /// The `AgentLost` event the user saw them under.
        seq: u64,
    },
    ListSessions,
    /// The sessions with a message that holds every word of `query`.
    SearchSessions {
        query: String,
    },
    ReplayEvents {
        session_id: String,
        after_seq: u64,
    },
    /// Whether each agent CLI is installed, signed in and a supported
    /// version; starts nothing.
    AgentStatus,
    /// The usage quota each agent's CLI last reported.
    AgentQuota,
    /// The same after asking each CLI, which starts no turn. The offset is
    /// that of this computer's clock, in which a CLI may write its times.
    AskAgentQuota {
        utc_offset_mins: i32,
    },
    /// What the agents used in Phoenix's sessions since a moment, and how
    /// often the user was asked.
    SpendingSince {
        from_ms: u64,
    },
    /// What this computer and the running agents use now; `folder` names
    /// the disk to measure.
    ComputerUsage {
        folder: Option<String>,
    },
    /// The models the agent CLI itself offers this account now.
    ListModels {
        agent: AgentKind,
    },
    /// Looks for the model servers known to run on this computer, if the
    /// user let Phoenix look.
    FindLocalModels,
    /// Lets Phoenix look for them, or stops it. Stopping it also ends the
    /// sessions that talk to one.
    SetLocalModelFinding {
        find: bool,
    },
    /// Switches a model that was found on or off; only one that is on can be
    /// talked to.
    SetLocalModelEnabled {
        id: String,
        enabled: bool,
    },
    /// The MCP servers the agents may use.
    Mcp {
        request: McpRequest,
    },
    /// What the agents remember about a project.
    Memory {
        request: MemoryRequest,
    },
    /// The task board of a project.
    Board {
        request: BoardRequest,
    },
    /// The room of a project.
    Room {
        request: RoomRequest,
    },
    /// What agents do by themselves at set times. Only the window may ask.
    Routines {
        request: RoutineRequest,
    },
    /// Messages for a later time. Only the window may ask: no agent sets one.
    LaterMessages {
        request: LaterRequest,
    },
    /// What sets work off beside the clock. Only the window may ask.
    Triggers {
        request: TriggerRequest,
    },
    /// Programs of somebody else's beside Phoenix. Only the window may ask.
    Plugins {
        request: PluginRequest,
    },
    /// The user's own bot in a chat app, and who may write to it. Only the
    /// window may ask.
    Bridge {
        request: BridgeRequest,
    },
    /// The phones the user has paired. Only the window may ask.
    Phones {
        request: PhoneRequest,
    },
    /// Phoenix in a tab of the user's browser. Only the window may ask.
    WebPage {
        request: WebPageRequest,
    },
    /// Work in steps, and one such for many values. Only the window may ask.
    Recipes {
        request: RecipeRequest,
    },
    /// The browser of the agents. Only the window may ask: no agent opens a
    /// site to itself.
    Browser {
        request: BrowserRequest,
    },
    /// The logins kept for that browser. Only the window may ask, and no reply
    /// holds a value of one.
    Logins {
        request: LoginRequest,
    },
    /// The merge queue of a project. Only the window may ask: no agent puts
    /// a branch in it or hears its command.
    Merge {
        request: MergeRequest,
    },
    GetAgentDefinitions,
    /// Replaces the user's agents; refused whole if one is not valid.
    SetAgentDefinitions {
        definitions: Vec<AgentDefinition>,
    },
    /// Replaces the user's roles; refused whole if one is not valid or if
    /// one is left out that an agent still has.
    SetAgentRoles {
        roles: Vec<AgentRole>,
    },
    GetGuidelines,
    /// Replaces the user's guidelines; refused whole if one is not valid.
    SetGuidelines {
        guidelines: Vec<Guideline>,
    },
    /// The lines of a file that could become guidelines; stores nothing.
    ReadGuidelineFile {
        path: String,
    },
    /// Adds the lines the user picked from the file, for one project only.
    /// Refused whole if one is no longer in the file.
    ImportGuidelines {
        path: String,
        project: String,
        texts: Vec<String>,
    },
    /// The text an agent would be given in this folder.
    PreviewInstructions {
        definition_id: Option<String>,
        cwd: String,
    },
    GetPermissionSettings,
    /// Replaces the permission settings; refused whole if a rule is not
    /// valid.
    SetPermissionSettings {
        settings: PermissionConfig,
    },
    /// What the saved settings make of a command; runs nothing.
    TryCommand {
        command: String,
    },
    /// What the policy file limits, as it was last read.
    GetPolicy,
    /// Reads the policy file again; what it says holds from the answer on.
    ReadPolicyAgain,
    GetAgentLimits,
    /// Replaces the limits; refused if a limit is not valid.
    SetAgentLimits {
        limits: AgentLimits,
    },
    /// No new turn starts until `ResumeAll`; running turns go on.
    PauseAll,
    ResumeAll,
    /// The agent CLI's own earlier sessions, read where they are.
    ListAgentHistory,
    ReadAgentHistory {
        agent: AgentKind,
        agent_session_id: String,
    },
    /// Puts sessions of the agent CLI into Phoenix's list. Only their ids are
    /// kept; the sessions stay where the CLI keeps them.
    AddAgentSessions {
        agent: AgentKind,
        agent_session_ids: Vec<String>,
    },
    /// Brings sessions of the agent's own programs into Phoenix as chats that
    /// go on. There they stay as they are.
    TakeOverAgentSessions {
        agent: AgentKind,
        agent_session_ids: Vec<String>,
    },
    /// The chats in the export of a ChatGPT or Claude account the user has
    /// unpacked in `folder`.
    ListChatExport {
        folder: String,
    },
    TakeOverChatExport {
        folder: String,
        ids: Vec<String>,
    },
    /// Takes one of them off Phoenix's list again; the CLI keeps it.
    RemoveAgentSession {
        agent: AgentKind,
        agent_session_id: String,
    },
    GetRouting,
    /// Replaces the rules by which a model is picked; refused whole if one
    /// is not valid.
    SetRouting {
        settings: RoutingSettings,
    },
    /// What the saved rules make of a text; starts and sends nothing.
    TryRouting {
        text: String,
        #[serde(default)]
        plan_first: bool,
    },
    GetWorkspaceSettings,
    SetWorkspaceSettings {
        settings: WorkspaceSettings,
    },
    /// What changed in the repository or worktree around `folder`.
    ProjectChanges {
        folder: String,
    },
    /// The difference of one of those files, by its path below the root.
    FileDifference {
        folder: String,
        path: String,
    },
    /// The worktrees Phoenix opened in the repository around `folder`.
    ListWorktrees {
        folder: String,
    },
    /// Unsaved changes are kept as a checkpoint first; the branch stays.
    RemoveWorktree {
        path: String,
    },
    /// The kept moments of a session's folder, the newest first.
    ListCheckpoints {
        folder: String,
    },
    /// What going back to a checkpoint would do to each file; does nothing.
    PreviewCheckpoint {
        folder: String,
        id: String,
    },
    /// Goes back to a checkpoint, once what is there now is kept as another.
    RestoreCheckpoint {
        folder: String,
        id: String,
    },
    /// The kept answers that have not run out.
    ListSavedRules,
    /// From the next tool call on, also in a session that runs now.
    RemoveSavedRule {
        id: String,
    },
    /// Looks at the security of this installation now; changes nothing and
    /// keeps nothing.
    AuditSecurity,
    /// The text of a file the user may attach to a bug report; it goes
    /// nowhere by itself.
    DiagnosticPackage,
    GetVaultSettings,
    /// Replaces the vault's settings; refused if the folder cannot be one.
    SetVaultSettings {
        settings: VaultSettings,
    },
    /// Every note and folder of the vault now. This and all below are
    /// refused while the vault is off.
    ListVaultNotes,
    ReadVaultNote {
        path: String,
    },
    /// The notes with every word of `query` in their name or text.
    SearchVaultNotes {
        query: String,
    },
    WriteVaultNote {
        path: String,
        text: String,
        /// The version the text was made from; `None` for a new note.
        based_on: Option<String>,
    },
    /// Moves a note to the vault's trash.
    RemoveVaultNote {
        path: String,
        version: String,
    },
    /// Moves every note of a folder to the vault's trash, and takes away the
    /// folders that are empty then.
    RemoveVaultFolder {
        path: String,
    },
    /// What was removed or written over, the newest first.
    ListVaultVersions,
    /// Puts one of them back in its place.
    RestoreVaultVersion {
        id: String,
    },
    /// Deletes these for good; nothing brings them back.
    DeleteVaultVersions {
        ids: Vec<String>,
    },
    /// What [`Request::CarryVault`] would do now. Changes nothing.
    LookOverVaultCarry {
        way: VaultWay,
        folder: String,
    },
    /// Copies the vault into another folder or the other way round. Nothing
    /// is written over, and what is there already is not copied again.
    CarryVault {
        way: VaultWay,
        folder: String,
    },
    /// The folders Obsidian on this computer knows as vaults.
    ListObsidianVaults,
    /// Looks through the folders the agent CLIs read commands and skills
    /// from, now and only now; changes nothing.
    ListLibrary,
    /// This and the two below name a file by the id the last look gave it.
    OpenLibraryFile {
        id: String,
    },
    /// What saving `text` would change; writes nothing.
    PreviewLibraryFile {
        id: String,
        text: String,
        /// The version the text was made from.
        version: String,
    },
    /// Writes the change the user saw, once what was there is kept.
    SaveLibraryFile {
        id: String,
        text: String,
        version: String,
        /// The preview's.
        fingerprint: String,
    },
    /// The door for scripts of this computer: its switch and its keys.
    LocalApi {
        request: LocalApiRequest,
    },
    /// Whether agents run in containers, and where those may go.
    Container {
        request: ContainerRequest,
    },
    /// Which second model looks at the agents' calls, and whether.
    Watcher {
        request: WatcherRequest,
    },
    /// Where a small message goes after each turn, and whether.
    FinishNotice {
        request: FinishNoticeRequest,
    },
    /// Looks for skills in public repositories on GitHub. The words go there,
    /// and nothing else of the user.
    FindSkills {
        query: String,
    },
    /// Adds one of Phoenix's own skills or takes one away.
    ChangeSkills {
        change: SkillChange,
    },
    /// The backups in the folder the user picked.
    ListBackups,
    /// Where backups go from now on; those that are there are not moved.
    SetBackupFolder {
        folder: String,
    },
    /// How much care the next backups are written with.
    SetBackupCare {
        care: BackupCare,
    },
    MakeBackup {
        /// Hides what is shaped like a secret in the backup, now that the
        /// user has seen where it is. The record stays as it is.
        hide_secrets: bool,
    },
    /// What restoring it would change; changes nothing.
    PreviewBackup {
        file: String,
        /// The exported key of the computer that made it, by its path.
        key_file: Option<String>,
    },
    /// Prepares the restore the user saw, once what is there now is backed
    /// up. It takes effect when Phoenix starts again.
    RestoreBackup {
        file: String,
        key_file: Option<String>,
        /// The preview's.
        fingerprint: String,
        hide_secrets: bool,
    },
    /// Writes the key to a new file in `folder`. No answer ever holds it.
    ExportBackupKey {
        folder: String,
    },
    /// Which repository copies of the backups go to, and whether they do.
    SetBackupRemote {
        address: Option<String>,
        on: bool,
    },
    /// Sends one of the listed backups to that repository.
    SendBackup {
        file: String,
    },
    /// Writes every chat on the list as a note of its own, in a new folder
    /// below `folder`.
    ExportChats {
        folder: String,
        /// `folder` in it is the name of the new one.
        style: NoteStyle,
    },
    /// The user trusts the files they were shown in the folder. Refused when
    /// they are no longer what `fingerprint` stands for.
    TrustFolder {
        folder: String,
        fingerprint: String,
    },
    /// Agents that run go on; the next one asks again.
    DistrustFolder {
        folder: String,
    },
    ListTrustedFolders,
}

/// What happens to a message sent while a turn is still running.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum Delivery {
    /// Wait for the running turn to finish.
    Queue,
    /// Hand the message to the agent while it works.
    Interject,
    /// Stop the running turn, then send.
    Interrupt,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum ServerMessage {
    /// Exactly one of `result` and `error` is set.
    Response {
        id: u32,
        result: Option<ResponseBody>,
        error: Option<RpcError>,
    },
    Event {
        event: Event,
    },
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(tag = "type", rename_all = "snake_case")]
#[ts(export)]
pub enum ResponseBody {
    Hello {
        protocol_version: u32,
    },
    SessionStarted {
        session_id: String,
    },
    Accepted,
    /// The answer to a message that was not taken because of a routing rule.
    RoutingHeld {
        held: RoutingHeld,
    },
    Routing {
        settings: RoutingSettings,
    },
    RoutingTrial {
        trial: RoutingTrial,
    },
    HandedOff {
        handoff_id: String,
        to_session_id: String,
    },
    MovePreview {
        preview: MovePreview,
    },
    SessionTree {
        tree: SessionTree,
    },
    BranchSummary {
        summary: BranchSummary,
    },
    ScratchFolder {
        path: String,
    },
    Suggestions {
        suggestions: Vec<SuggestedSession>,
    },
    Sessions {
        sessions: Vec<SessionSummary>,
    },
    SearchResults {
        results: Vec<SearchResult>,
        /// The same for the listed sessions of the agent CLI, under the
        /// CLI's own ids; `seq` counts the transcript's events from one.
        in_agent_history: Vec<SearchResult>,
    },
    Events {
        events: Vec<Event>,
    },
    PermissionDecision {
        allow: bool,
        message: String,
        /// What the tool is to run with instead of the input asked about.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        updated_input: Option<Value>,
    },
    /// What became of a command that asked for secrets: whether it ran, and
    /// its output with the values masked.
    SecretCommand {
        ran: bool,
        output: String,
    },
    /// Whether the agent's page is on show, and what the agent hears of it.
    AppAnswer {
        shown: bool,
        text: String,
    },
    /// What a vault tool says to the agent; notes are framed as data.
    VaultAnswer {
        done: bool,
        text: String,
    },
    /// What a tool for the memory says to the agent.
    MemoryAnswer {
        done: bool,
        text: String,
    },
    /// What a tool for the room says to the agent.
    RoomAnswer {
        done: bool,
        text: String,
    },
    /// What the tool for other programs' windows says to the agent.
    ComputerAnswer {
        done: bool,
        text: String,
        /// A PNG in base64.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        picture: Option<String>,
    },
    /// What the tool for the browser says to the agent.
    BrowserAnswer {
        done: bool,
        text: String,
        /// A PNG in base64.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        picture: Option<String>,
    },
    /// What a tool for the plan says to the agent.
    PlanAnswer {
        done: bool,
        text: String,
    },
    /// Whether the agent's draft of settings is on show, and what the agent
    /// hears of it.
    SettingsProposed {
        shown: bool,
        text: String,
    },
    /// `None` where Phoenix cannot take pictures.
    SecretsHidden {
        text: String,
        /// How many there were.
        count: u32,
    },
    PictureWindows {
        windows: Option<Vec<PictureWindow>>,
    },
    /// `None` when the window is gone or cannot be drawn.
    PictureTaken {
        picture: Option<TakenPicture>,
    },
    /// What a tool for threads says to the agent.
    ThreadAnswer {
        done: bool,
        text: String,
    },
    /// What a tool for documents says to the agent.
    DocumentAnswer {
        done: bool,
        text: String,
    },
    /// The weather for the agent, or why it is not known.
    WeatherAnswer {
        done: bool,
        text: String,
    },
    /// The phone's screen after the step, or why it was not done.
    PhoneAnswer {
        done: bool,
        text: String,
    },
    /// A skill's text for the agent, or why it gets none.
    SkillAnswer {
        done: bool,
        text: String,
    },
    /// The settings the window is to change now, for the user's answer to a
    /// draft; none when they dismissed it.
    LookToApply {
        choices: Vec<LookChoice>,
    },
    AgentStatus {
        agents: Vec<AgentReport>,
    },
    AgentQuota {
        quotas: Vec<AgentQuota>,
    },
    ComputerUsage {
        usage: ComputerUsage,
    },
    Spending {
        turns: Vec<TurnSpend>,
        decisions: Vec<UserDecision>,
    },
    Models {
        models: Vec<AgentModel>,
    },
    LocalModels {
        local: LocalModels,
    },
    Mcp {
        reply: McpReply,
    },
    LocalApi {
        reply: LocalApiReply,
    },
    Container {
        reply: ContainerReply,
    },
    FinishNotice {
        reply: FinishNoticeReply,
    },
    Watcher {
        reply: WatcherReply,
    },
    Memory {
        reply: MemoryReply,
    },
    Board {
        reply: BoardReply,
    },
    Room {
        reply: RoomReply,
    },
    Routines {
        reply: RoutineReply,
    },
    LaterMessages {
        reply: LaterReply,
    },
    Triggers {
        reply: TriggerReply,
    },
    Plugins {
        reply: PluginReply,
    },
    Phones {
        reply: PhoneReply,
    },
    WebPage {
        reply: WebPageReply,
    },
    TrustedFolders {
        folders: Vec<String>,
    },
    Bridge {
        reply: BridgeReply,
    },
    Recipes {
        reply: RecipeReply,
    },
    Browser {
        reply: BrowserReply,
    },
    Logins {
        reply: LoginReply,
    },
    Merge {
        reply: MergeReply,
    },
    /// For the helper only.
    McpLaunch {
        launch: McpLaunch,
    },
    /// For the helper only: what the server said to a message.
    McpRelayed {
        messages: Vec<Value>,
    },
    /// For the helper only.
    McpHeaders {
        #[ts(type = "Record<string, string>")]
        headers: BTreeMap<String, SecretText>,
    },
    AgentDefinitions {
        definitions: Vec<AgentDefinition>,
        roles: Vec<AgentRole>,
        /// One for each definition, in their order.
        standings: Vec<AgentStanding>,
    },
    Guidelines {
        guidelines: Vec<Guideline>,
    },
    GuidelineFile {
        candidates: Vec<GuidelineCandidate>,
    },
    Instructions {
        text: String,
    },
    /// What holds now: the user's choice, or less where the policy file
    /// allows less.
    PermissionSettings {
        settings: PermissionConfig,
    },
    CommandTrial {
        trial: CommandTrial,
    },
    Policy {
        policy: PolicyReport,
    },
    AgentLimits {
        limits: AgentLimits,
        /// Whether new turns are held back by `PauseAll`.
        paused: bool,
    },
    AgentLimitsSaved {
        /// Set once, the first time the limit goes past eight: the window
        /// warns about usage quotas and terms then.
        warn_about_usage: bool,
    },
    AgentHistory {
        entries: Vec<AgentHistoryEntry>,
    },
    AgentTranscript {
        events: Vec<EventKind>,
    },
    ChatExport {
        /// The latest first.
        chats: Vec<ExportedChatEntry>,
        /// Set where there are none.
        problem: Option<ExportProblem>,
    },
    ChatsTakenOver {
        /// Of the chats that are in Phoenix now.
        session_ids: Vec<String>,
        /// How many could not be read.
        left_out: u32,
    },
    WorkspaceSettings {
        settings: WorkspaceSettings,
    },
    ProjectChanges {
        /// `None` when the folder is in no repository.
        changes: Option<ProjectChanges>,
    },
    FileDifference {
        /// `None` when the file has not changed any more.
        difference: Option<FileDifference>,
    },
    Worktrees {
        worktrees: Vec<WorktreeInfo>,
    },
    WorktreeRemoval {
        removal: WorktreeRemoval,
    },
    Checkpoints {
        checkpoints: Vec<CheckpointInfo>,
    },
    CheckpointPreview {
        changes: Vec<ChangedFile>,
    },
    CheckpointRestore {
        restore: CheckpointRestore,
    },
    SavedRules {
        rules: Vec<SavedRule>,
    },
    SecurityAudit {
        audit: SecurityAudit,
    },
    DiagnosticPackage {
        text: String,
    },
    VaultSettings {
        settings: VaultSettings,
        /// Where the notes are, or would be once the vault is on.
        folder: String,
    },
    VaultNotes {
        listing: VaultListing,
    },
    VaultNote {
        /// `None` when there is no such note, or it is no text.
        note: Option<VaultNote>,
    },
    VaultHits {
        hits: Vec<VaultHit>,
    },
    VaultWrite {
        write: VaultWrite,
    },
    VaultRemoval {
        removal: VaultRemoval,
    },
    VaultFolderRemoval {
        removal: VaultFolderRemoval,
    },
    VaultVersions {
        versions: Vec<VaultVersion>,
    },
    VaultRestore {
        /// Where the note is now; `None` when there is no such version.
        path: Option<String>,
    },
    VaultCarry {
        carry: VaultCarry,
    },
    ObsidianVaults {
        folders: Vec<String>,
    },
    Library {
        listing: LibraryListing,
    },
    LibraryFile {
        opening: LibraryOpening,
    },
    LibraryPreview {
        preview: LibraryPreview,
    },
    LibrarySave {
        save: LibrarySave,
    },
    SkillsFound {
        finds: SkillFinds,
    },
    SkillsChanged {
        changed: SkillChanged,
    },
    AgentSuggestionAnswered {
        adding: AgentAdding,
    },
    /// Those that could not be added. When none was, the card stays open.
    SkillSourceAnswered {
        refused: Vec<RefusedSkill>,
    },
    Backups {
        listing: BackupListing,
    },
    BackupFolder {
        /// Why the folder was not taken; `None` when it was.
        problem: Option<BackupPlaceProblem>,
    },
    BackupWrite {
        write: BackupWrite,
    },
    BackupPreview {
        opening: BackupOpening,
    },
    BackupRestore {
        restore: BackupRestore,
    },
    BackupKeyExport {
        export: BackupKeyExport,
    },
    BackupRemote {
        /// Why the address was not taken; `None` when it was.
        problem: Option<BackupRemoteProblem>,
    },
    BackupSent {
        sending: BackupSending,
    },
    ChatsExported {
        export: ChatExport,
    },
}

/// What one turn used.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct TurnSpend {
    pub session_id: String,
    pub at_ms: u64,
    pub models: Vec<ModelSpend>,
    pub timing: TurnTiming,
}

/// The user answered a card.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct UserDecision {
    pub at_ms: u64,
    pub allowed: bool,
}

/// This computer at one moment. What the system does not tell is absent.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct ComputerUsage {
    /// All processors together, 0 to 100.
    pub cpu_percent: Option<f64>,
    pub cores: Option<u32>,
    pub memory: Option<AmountUsed>,
    pub disk: Option<AmountUsed>,
    pub gpus: Vec<GpuUse>,
    pub agents: Vec<AgentUse>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct AmountUsed {
    pub used_bytes: u64,
    pub total_bytes: u64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct GpuUse {
    pub name: String,
    pub percent: Option<f64>,
}

/// An agent's process with everything it started.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct AgentUse {
    pub session_id: String,
    /// Of all processors together, on the computer's own scale.
    pub cpu_percent: Option<f64>,
    pub memory_bytes: u64,
    pub processes: u32,
    pub running_for_ms: u64,
}

/// What another provider's agent would be sent of a conversation.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct MovePreview {
    /// The message the agent would read, to the letter.
    pub text: String,
    /// Stands for this text; the user's yes must echo it.
    pub fingerprint: String,
    /// The first messages in `text`, for a look at a glance.
    pub opening: Vec<MovedMessage>,
    /// How many messages `text` holds; tool uses are not counted.
    pub messages: u32,
    /// A rough guess: each model counts in its own way.
    pub approx_tokens: u32,
    /// Lines in which a secret is hidden, whether in the record already or
    /// only now.
    pub masked_lines: u32,
    /// Older messages that do not go because of the conversation's length.
    pub left_out: u32,
    /// Messages of which only the beginning goes.
    pub shortened: u32,
}

/// What became of the chats that were to be written out.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "outcome", rename_all = "snake_case")]
#[ts(export)]
pub enum ChatExport {
    Written {
        /// The new folder, by its whole path.
        folder: String,
        chats: u32,
    },
    /// Nothing was written: no chat has anything in it.
    NothingSaid,
    Refused {
        problem: BackupPlaceProblem,
    },
}

/// The newest message of one session that matched a search.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct SearchResult {
    pub session_id: String,
    /// The message's event, so the window can go to it.
    pub seq: u64,
    pub at_ms: u64,
    pub snippet: Vec<SnippetPart>,
}

/// A piece of a message; `hit` where a searched word stands.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct SnippetPart {
    pub text: String,
    pub hit: bool,
}

/// A model as the agent CLI describes it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct AgentModel {
    /// What `StartSession` takes.
    pub id: String,
    pub name: String,
    pub description: String,
    /// The model the agent uses when none is chosen.
    pub is_default: bool,
    /// How hard it can be told to work, from the least on, in its CLI's own
    /// words; `None` when there is nothing to choose between.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub efforts: Option<Vec<String>>,
}

/// Whether one agent CLI could be started now, and which version is
/// installed.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct AgentReport {
    pub agent: AgentKind,
    pub state: AgentState,
    /// The version the CLI reported; `None` when it is missing or gave no
    /// version.
    pub version: Option<String>,
    /// Whether the user pays for what it uses, as with a key, instead of
    /// having a membership; `None` when the CLI does not say.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub pays_by_use: Option<bool>,
}

/// What an agent's CLI last said about its account's usage. The account is
/// shared by every session, so the newest report of any session counts.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct AgentQuota {
    pub agent: AgentKind,
    pub windows: Vec<QuotaWindow>,
    /// When the CLI said it.
    pub at_ms: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct SessionSummary {
    pub session_id: String,
    pub title: String,
    pub cwd: String,
    /// The agent the session runs; `None` until the agent has announced
    /// itself.
    pub agent: Option<AgentKind>,
    pub started_at_ms: u64,
    pub last_event_at_ms: u64,
    /// Whether Phoenix runs the session now, its agent working or idle.
    pub running: bool,
    /// The user took it off the list; the search still finds it.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    #[ts(optional, as = "Option<bool>")]
    pub removed: bool,
    /// The user wants it above all others.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    #[ts(optional, as = "Option<bool>")]
    pub pinned: bool,
    /// The user wants to come back to it.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    #[ts(optional, as = "Option<bool>")]
    pub unread: bool,
    /// The user's own group it stands in.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub group: Option<String>,
    /// What the user has stand before its name.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub symbol: Option<String>,
    /// The session it is a branch of.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub forked_from: Option<String>,
    /// It has no project, only a folder of its own it cannot leave.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    #[ts(optional, as = "Option<bool>")]
    pub scratch: bool,
    /// The session the user opened it below.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub under: Option<String>,
    /// The session whose work it answers beside. As long as it answered
    /// nothing it has no `under`, and is no chat to the user.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub beside_session: Option<String>,
    /// The chat whose work it does a piece of. It stands in that chat and
    /// nowhere else.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub thread_of: Option<String>,
    /// The routine it is a run of. It stands in that one's history.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub routine: Option<String>,
    /// The user began it with their voice.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    #[ts(optional, as = "Option<bool>")]
    pub spoken: bool,
    /// The user began it at their phone.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    #[ts(optional, as = "Option<bool>")]
    pub by_phone: bool,
    /// The program it was held in before the user brought it along.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub brought_from: Option<ChatSource>,
}

/// What the store keeps of the user's wishes for a session on the list.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
pub struct SessionMark {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub title: Option<String>,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub pinned: bool,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub unread: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub group: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub symbol: Option<String>,
}

/// What the user said of a new session beside its agent and its model.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(default)]
#[ts(export)]
pub struct SessionChoices {
    /// Absent when nobody asked.
    #[serde(skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub note: Option<NoteAnswer>,
    /// The session it is opened below.
    #[serde(skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub under: Option<String>,
    /// The ids `TakePicture` gave, for the first message.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    #[ts(optional, as = "Option<Vec<String>>")]
    pub pictures: Vec<String>,
    /// The user speaks to it, and may hear its answers read aloud.
    #[serde(skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub spoken: Option<SpokenChat>,
}

/// How the user wants a chat to be that they speak with.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct SpokenChat {
    /// What stays on the computer and can be made good again is done without
    /// asking.
    pub goes_ahead: bool,
    /// The user said that they want no question from there on.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    #[ts(as = "Option<bool>", optional)]
    pub asks_nothing: bool,
    /// What the user asked another chat for that is still at it. This one
    /// answers what has nothing to do with that.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub beside: Option<String>,
    /// That chat: what is answered here is told there too, and this one
    /// stands below it.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub beside_session: Option<String>,
    /// What Phoenix itself did for the user just before, and what else the
    /// agent is to know with these words. The user does not see it.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub aside: Option<String>,
}

impl SessionChoices {
    pub fn is_empty(&self) -> bool {
        *self == Self::default()
    }
}

/// A session one of the agent's own programs keeps in its folder. Phoenix
/// shows it read-only until the user takes it over.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct AgentHistoryEntry {
    pub agent: AgentKind,
    pub agent_session_id: String,
    pub title: String,
    pub cwd: String,
    pub last_active_ms: u64,
    /// Whether the user added it to Phoenix's session list.
    pub in_list: bool,
    /// Whether it goes on in Phoenix already, or was begun there.
    #[serde(default)]
    pub taken_over: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct RpcError {
    pub code: ErrorCode,
    pub message: String,
    /// Why the agent cannot be started, with `ErrorCode::AgentNotReady`.
    pub agent_state: Option<AgentState>,
    /// What the user has to trust first, with `ErrorCode::FolderNotTrusted`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub untrusted_folder: Option<Box<UntrustedFolder>>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum ErrorCode {
    UnsupportedProtocol,
    InvalidRequest,
    UnknownSession,
    UnknownPermissionRequest,
    /// The connection's role does not allow this request.
    Forbidden,
    AgentNotReady,
    /// The folder has files an agent obeys as it starts, and the user has not
    /// said that they trust them; nothing was started.
    FolderNotTrusted,
    /// The CLI would run some calls Phoenix never sees, so what the
    /// definition closes could not be kept closed; nothing was started.
    PermissionNotEnforceable,
    /// The conversation is no longer the one the user saw in the preview.
    ConversationChanged,
    /// The local model is not switched on, or Phoenix may not look for any.
    LocalModelUnavailable,
    /// No plugin that is on brings this agent.
    PluginAgentUnavailable,
    /// The user has not turned the vault on.
    VaultOff,
    /// The vault's folder is gone or cannot be read or written.
    VaultUnavailable,
    /// The policy file does not allow it; nothing was changed or started.
    LockedByPolicy,
    Internal,
}
