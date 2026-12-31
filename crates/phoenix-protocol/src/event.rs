use crate::app::AppPage;
use crate::asked::AskedModel;
use crate::container::ContainerProblem;
use crate::context::ContextBreakdown;
use crate::document::{DocumentAuthor, DocumentChoices};
use crate::local::LocalNotice;
use crate::look::{DraftOutcome, DraftRow};
use crate::memory::PastPassage;
use crate::past::ChatSource;
use crate::picture::SentPicture;
use crate::plan::PlanLine;
use crate::progress::ProgressStep;
use crate::room::RoomAuthor;
use crate::routing::{RoutedRule, RoutingOutcome, RoutingStanding};
use crate::settings::AgentPermissions;
use crate::setup::{AgentSuggestionOutcome, RefusedSkill, SkillSourceFinds};
use crate::skill::SkillSuggestionOutcome;
use crate::thread::ThreadOutcome;
use crate::vault::NoteAnswer;
use crate::watcher::WatcherMiss;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::BTreeMap;
use ts_rs::TS;

/// One entry of a session's append-only log.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct Event {
    /// Position in the log; assigned by the store when the event is written.
    /// 0 for an event that only passes by.
    pub seq: u64,
    pub session_id: String,
    /// Milliseconds since the Unix epoch.
    pub at_ms: u64,
    #[serde(flatten)]
    pub kind: EventKind,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(tag = "type", rename_all = "snake_case")]
#[ts(export)]
pub enum EventKind {
    SessionStarted {
        agent: AgentKind,
        /// The agent's own id for the session; needed to resume it later.
        agent_session_id: Option<String>,
        model: Option<String>,
        cli_version: Option<String>,
        cwd: String,
    },
    /// The user had this chat in another program; what follows was said there.
    ChatTakenOver {
        source: ChatSource,
        /// The id it had there.
        chat_id: String,
        /// The name it had there; may be empty.
        title: String,
    },
    /// The user was asked, before the session started, whether it gets a note
    /// in the vault.
    NoteAnswered {
        answer: NoteAnswer,
    },
    /// What was said up to here is in the note at `path` of the vault in
    /// `folder`.
    NoteSaved {
        folder: String,
        path: String,
    },
    /// The user opened the session below another one in the list. It hears
    /// nothing of what was said there.
    OpenedUnder {
        parent_session_id: String,
    },
    /// The session's agent runs in a container, for as long as the session
    /// is continued.
    InContainer,
    /// The session is a run of one of the user's routines. Nobody watches it,
    /// so only the routine's own rules let anything through, for as long as
    /// the session is continued.
    RunByRoutine {
        routine_id: String,
        run_id: String,
        name: String,
        /// What the run may cost, in millionths of a dollar; `null` where
        /// nothing holds it.
        spending_limit_micro_usd: Option<u64>,
    },
    /// The words that come next on record were written from a chat app.
    WrittenByBridge {
        writer_id: String,
        /// What the user calls them.
        name: String,
        /// Whether the turn they begin does nothing on a yes given for longer
        /// than one call.
        is_held: bool,
        /// It came from a phone the user has paired, and through no chat app.
        #[serde(default, skip_serializing_if = "std::ops::Not::not")]
        #[ts(as = "Option<bool>", optional)]
        by_phone: bool,
    },
    /// The user speaks to the session, and may hear its answers read aloud.
    SpokenTo {
        #[serde(default)]
        goes_ahead: bool,
        /// The user said that they want no question from there on.
        #[serde(default, skip_serializing_if = "std::ops::Not::not")]
        #[ts(as = "Option<bool>", optional)]
        asks_nothing: bool,
        /// What another chat was at when this one began beside it.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        beside: Option<String>,
        /// That chat. This one stands below it once it answers something.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        beside_session: Option<String>,
    },
    /// While the session was at work the user asked something that has
    /// nothing to do with it, and another agent answered.
    AnsweredBeside {
        question: String,
        text: String,
    },
    /// The user chose the model when starting the session; a continued
    /// session keeps it.
    ModelChosen {
        model: String,
    },
    /// How hard the user wants the model to work, in the CLI's own word; it
    /// holds for as long as the session is continued.
    EffortChosen {
        effort: String,
    },
    /// The user picked the agent and left the model to it; no routing rule
    /// picks another in this session.
    ModelLeftToAgent,
    /// The user picked something else for a session that is there already. It
    /// takes the place of what was picked before and holds from the next turn
    /// on; what is absent is left to the agent.
    ModelChanged {
        model: Option<String>,
        effort: Option<String>,
    },
    /// The user has another agent go on with the chat. It starts with the next
    /// message and is given what was said until then; which model it is comes
    /// right after, as a `ModelChanged`.
    AgentChanged {
        agent: AgentKind,
    },
    /// The routing rules had a say in the message that follows, and this is
    /// what the session runs on from here.
    ModelRouted {
        /// `None` when no rule matched and the last row of the list held.
        rule: Option<RoutedRule>,
        outcome: RoutingOutcome,
        standing: RoutingStanding,
    },
    /// The session runs as this agent of the user's; its permissions hold
    /// for as long as the session is continued.
    DefinitionChosen {
        definition_id: String,
        name: String,
    },
    UserMessage {
        text: String,
    },
    /// These went to the agent with the message before.
    PicturesSent {
        pictures: Vec<SentPicture>,
    },
    /// The message waits for a turn to start: every turn slot is taken, or
    /// the user paused all agents. It becomes a `UserMessage` once it reaches
    /// the agent; a session that ends first never delivered it.
    TurnWaiting {
        text: String,
        reason: WaitReason,
        /// Set when the text is work another session handed over, framed for
        /// the agent; its `HandoffReceived` holds what a person reads.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        handoff_id: Option<String>,
    },
    /// A message written while a turn was running; it waits for the turn
    /// to finish.
    MessageQueued {
        message_id: String,
        text: String,
        /// Set when the text is work another session handed over, framed for
        /// the agent; its `HandoffReceived` holds what a person reads.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        handoff_id: Option<String>,
    },
    /// A waiting message left the queue: it is being sent or was withdrawn.
    MessageDequeued {
        message_id: String,
    },
    AssistantText {
        text: String,
    },
    /// The user has deleted the chat, at another window or at their phone. It
    /// is in no record: there is none any more.
    SessionDeleted,
    /// The user has given the chat another name or place in the list, at a
    /// window or at their phone. It only passes by, as the one above.
    SessionMarked,
    /// All of a reply that is still being written. It only passes by: it is
    /// never stored, its `seq` is 0, and the `AssistantText` that follows
    /// takes its place.
    AssistantTyping {
        text: String,
    },
    LocalReplyNotice {
        notice: LocalNotice,
    },
    /// MCP servers Phoenix gave the agent that its CLI reports as not opened;
    /// the session goes on without them.
    McpServersFailed {
        names: Vec<String>,
    },
    ToolStarted {
        tool_use_id: String,
        tool: String,
        input: Value,
    },
    ToolFinished {
        tool_use_id: String,
        is_error: bool,
        output: String,
    },
    /// The agent's own list of what it is doing, whole. It takes the place of
    /// the one the same turn had before.
    ProgressUpdated {
        /// The first of them; a very long list is cut.
        steps: Vec<ProgressStep>,
        /// How many of the whole list are done, and how many it has.
        done: u32,
        total: u32,
    },
    /// A small page the agent shows. One with the same title takes the place
    /// of the one the same turn had before.
    AppShown {
        title: String,
        page: AppPage,
        /// How tall its frame is, in pixels.
        height: u32,
        /// It held an address outside the page, which was taken out.
        link_removed: bool,
    },
    PermissionRequested {
        request_id: String,
        /// Echoed in the answer, so an answer can only settle the request
        /// it was shown for.
        fingerprint: String,
        tool_use_id: Option<String>,
        tool: String,
        input: Value,
        risk: Risk,
        /// What "yes, and don't ask again in this session" would cover: a
        /// program, a command, a folder or a tool. Absent when such a call
        /// is asked every time.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        session_scope: Option<String>,
        /// What "yes, and don't ask in this project for 24 hours" would
        /// cover. Absent when that cannot be answered.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        project_scope: Option<String>,
    },
    PermissionResolved {
        request_id: String,
        decision: Decision,
        source: DecisionSource,
    },
    /// The agent asked for secret values to run one command. The values
    /// themselves never appear in any event.
    SecretRequested {
        request_id: String,
        fingerprint: String,
        /// The command that would receive the values, as the agent wrote it.
        command: String,
        /// Environment variable names the values are given under.
        names: Vec<String>,
    },
    SecretResolved {
        request_id: String,
        given: bool,
        source: DecisionSource,
    },
    /// The agent asks the user something with choices to pick from.
    QuestionAsked {
        request_id: String,
        fingerprint: String,
        /// The tool call the questions came in.
        tool_use_id: Option<String>,
        questions: Vec<AskedQuestion>,
        /// Whom the agent had asked before, when it was stuck in a project's
        /// room; the answer comes to it as a message then.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        escalated: Option<Vec<AskedBefore>>,
    },
    QuestionAnswered {
        request_id: String,
        /// The answer to each question, by its text; absent when the user
        /// gave none.
        answers: Option<BTreeMap<String, String>>,
        source: DecisionSource,
    },
    /// The user wants a plan first in this session, or no longer. Turning it
    /// off takes any approval away.
    PlanGateChanged {
        on: bool,
        /// The session whose work this one was started with: while its agent
        /// shows no plan of its own, it works by the one approved there.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        follows: Option<String>,
    },
    /// The agent shows a plan and waits. From here on nothing approved before
    /// holds.
    PlanProposed {
        request_id: String,
        fingerprint: String,
        /// Why the plan changed, as the agent put it.
        note: Option<String>,
        lines: Vec<PlanLine>,
    },
    PlanResolved {
        request_id: String,
        approved: bool,
        source: DecisionSource,
        /// The steps the user said yes to, written out: an approval is only
        /// ever brought back for these.
        digest: Option<String>,
    },
    /// The agent said that a step of an approved plan is done; counted from
    /// one, without the lines that were removed.
    PlanStepFinished {
        request_id: String,
        step: u32,
    },
    /// The agent proposed something to remember about the project, and it
    /// waits for the user. The event names it only: what it says is kept in
    /// one place, where it can be deleted.
    MemoryProposed {
        memory_id: String,
    },
    /// The agent looked for words in the project's other sessions and was
    /// given this. Nobody there was asked, and nothing there has changed.
    PastSessionsRead {
        query: String,
        passages: Vec<PastPassage>,
    },
    /// The agent drafts changes to the window's look; nothing has changed.
    /// The draft takes the place of the session's earlier one if that is
    /// still open.
    SettingsDrafted {
        draft_id: String,
        /// Echoed in the answer, so only what was shown can be saved.
        fingerprint: String,
        rows: Vec<DraftRow>,
    },
    SettingsDraftSettled {
        draft_id: String,
        outcome: DraftOutcome,
    },
    /// The agent made a skill of what it has done and shows it. Nothing is
    /// kept, and no agent is told of it.
    SkillSuggested {
        suggestion_id: String,
        /// Echoed in the answer, so only what was shown can be added.
        fingerprint: String,
        name: String,
        /// When to use it.
        description: String,
        text: String,
    },
    SkillSuggestionSettled {
        suggestion_id: String,
        outcome: SkillSuggestionOutcome,
    },
    /// The agent shows an agent the user could add to theirs. Nothing is
    /// kept, and it can be started by nobody.
    AgentSuggested {
        suggestion_id: String,
        /// Echoed in the answer, so only what was shown can be added.
        fingerprint: String,
        name: String,
        role: String,
        /// What it would be allowed; the user can change it on the card.
        #[serde(default = "AgentPermissions::of_a_new_agent")]
        permissions: AgentPermissions,
        /// The model it would run on, if one was named.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        runs_on: Option<AskedModel>,
        /// How hard that model would work.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(optional)]
        effort: Option<String>,
    },
    AgentSuggestionSettled {
        suggestion_id: String,
        outcome: AgentSuggestionOutcome,
    },
    /// The agent wants the user to see the skills at an address on GitHub.
    SkillSourceSuggested {
        suggestion_id: String,
        /// Echoed when the user has Phoenix look, so it goes nowhere else.
        fingerprint: String,
        address: String,
        /// The user did not write the address here: Phoenix goes there only
        /// once they say so.
        asks_first: bool,
    },
    /// Phoenix has looked at the address; a later look takes the place of an
    /// earlier one.
    SkillSourceRead {
        suggestion_id: String,
        /// Echoed in the answer, so only what was shown can be added.
        fingerprint: String,
        finds: SkillSourceFinds,
    },
    /// The user has added these skills, or none.
    SkillSourceSettled {
        suggestion_id: String,
        added: Vec<String>,
        /// Those they picked too, which could not be added.
        refused: Vec<RefusedSkill>,
    },
    QuotaUpdated {
        windows: Vec<QuotaWindow>,
    },
    /// The turn now ending failed because the account has no usage left;
    /// comes just before its end. Only what the CLI itself said counts.
    QuotaReached {
        /// `None` when the CLI did not say.
        resets_at_ms: Option<u64>,
    },
    /// What the turn now ending used, by model; comes just before its end.
    TokensSpent {
        models: Vec<ModelSpend>,
        /// Not in the events of earlier versions.
        #[serde(default)]
        timing: TurnTiming,
    },
    /// What fills the agent's context now; Phoenix asks for it before the first
    /// turn, after each one and when the user looks.
    ContextMeasured {
        context: ContextBreakdown,
    },
    /// The agent has summed the conversation up and goes on with that.
    ContextCompacted {
        /// `None` when the agent does not say.
        before_tokens: Option<u64>,
        after_tokens: Option<u64>,
    },
    TurnFinished {
        is_error: bool,
        /// Absent when the agent did not report token usage.
        context: Option<ContextUsage>,
    },
    AgentStateChanged {
        agent: AgentKind,
        state: AgentState,
    },
    /// The watcher's model finds that the user should look at something. No
    /// agent is told, and nothing was stopped.
    WatcherWarned {
        model: AskedModel,
        /// One line of the model's own words.
        text: String,
        /// The call it is about, when the model named one.
        tool_use_id: Option<String>,
    },
    /// Nobody looked at the calls of this session although the watcher is
    /// on. Said once until somebody looks again.
    WatcherMissed {
        reason: WatcherMiss,
    },
    /// The agent called the same tool with the same input again and again.
    RepeatedToolCall {
        tool: String,
        count: u32,
        /// Set once the repetition is long enough to ask the user to stop.
        stop_suggested: bool,
    },
    /// The agent's turn has produced nothing for a while, though no card
    /// waits for the user. Phoenix only says so; it restarts nothing.
    AgentQuiet {
        quiet_secs: u64,
        /// The tool the agent was running when it went quiet, if any.
        open_tool: Option<String>,
    },
    /// The agent's process ended in the middle of a turn without being told
    /// to. Nothing runs the calls it was at once more by itself.
    AgentLost {
        /// The tool calls that had begun and not ended.
        interrupted: Vec<String>,
    },
    /// The agent runs again and knows its conversation.
    AgentReconnected {
        /// How many events of the session are on record.
        recorded: u64,
    },
    /// The agent could not be started again where it left off; the session
    /// ends.
    AgentNotReconnected,
    /// What the user wants done about the calls that were cut off: made
    /// again, or left alone.
    InterruptedSettled {
        again: bool,
    },
    /// Phoenix asked the agent to go on with the turn that was cut off.
    TurnContinued,
    /// "Pause all" suspended the agent and everything it started.
    AgentSuspended,
    AgentResumed,
    /// The user handed this session's work to another session. Written by
    /// the core before anything reaches the receiver.
    HandoffSent {
        handoff_id: String,
        to_session_id: String,
        to_agent: AgentKind,
    },
    /// Work handed over from another session. The sender is what the core
    /// recorded for that session, never what any text claims.
    HandoffReceived {
        handoff_id: String,
        from_session_id: String,
        from_agent: AgentKind,
        /// What the user wrote with the handoff.
        note: String,
        /// The sender's last reply, carried to the receiver as data.
        shared: Option<String>,
    },
    /// The session starts with a conversation the user moved to it from
    /// another provider's agent. The session it comes from says nothing of it.
    ConversationReceived {
        handoff_id: String,
        from_session_id: String,
        from_agent: AgentKind,
        /// What the conversation started with.
        title: String,
        /// What went to the agent, secrets already hidden.
        messages: Vec<MovedMessage>,
        /// Older messages that stayed behind because of their length.
        left_out: u32,
    },
    /// The session was started from a card of the task board. What the agent
    /// gets is this card, framed as data.
    CardReceived {
        handoff_id: String,
        card_id: String,
        title: String,
        details: String,
    },
    /// Someone wrote to this session's agent in the project's room. Of an
    /// agent's words it gets a turn that may do no more than `limit`.
    RoomReceived {
        handoff_id: String,
        from: RoomAuthor,
        text: String,
        /// What the writer itself might do when it wrote; `None` for the
        /// user, who holds back nothing.
        limit: Option<AgentPermissions>,
    },
    /// This session does one piece of another chat's work.
    ThreadOf {
        handoff_id: String,
        parent_session_id: String,
        title: String,
        /// The piece, as that chat's agent wrote it.
        task: String,
    },
    /// This chat's agent gave a piece of its work to a thread.
    ThreadStarted {
        thread_session_id: String,
        title: String,
    },
    /// A thread of this chat is through with its piece.
    ThreadAnswered {
        handoff_id: String,
        thread_session_id: String,
        title: String,
        outcome: ThreadOutcome,
        /// What it said last; empty when it said nothing.
        text: String,
    },
    /// A document beside the chat as it is from now on: the agent wrote it, or
    /// the user changed it by hand.
    DocumentWritten {
        document_id: String,
        /// Counted from 1.
        version: u32,
        title: String,
        /// Markdown.
        text: String,
        #[serde(default)]
        choices: Vec<DocumentChoices>,
        by: DocumentAuthor,
    },
    /// The programs whose windows are open to the chat from now on, by name.
    ComputerApps {
        apps: Vec<String>,
        /// Whether the one key that closes them all works meanwhile; another
        /// program may hold it.
        #[serde(default)]
        stop_key: bool,
        /// Those of them it may only look at and point in.
        #[serde(default, skip_serializing_if = "Vec::is_empty")]
        #[ts(optional, as = "Option<Vec<String>>")]
        only_shown: Vec<String>,
    },
    /// The agent shows the user something on the screen, in pixels of all of
    /// it; without a size it is one place. It only passes by, as
    /// `AssistantTyping` does.
    ComputerPointed {
        left: i32,
        top: i32,
        width: u32,
        height: u32,
        text: String,
    },
    /// The session is a branch the user made of an earlier one, which says
    /// nothing of it. Its agent starts with the first message written here.
    SessionForked {
        from_session_id: String,
        /// The message it branched off at, by its place in that session's
        /// log, and when that was written.
        from_seq: u64,
        from_at_ms: u64,
        agent: AgentKind,
        cwd: String,
        /// What the earlier session started with.
        title: String,
        /// What was said there up to that message, secrets already hidden.
        messages: Vec<MovedMessage>,
        /// Older messages left out because of their length.
        left_out: u32,
        /// The agent's CLI cannot branch its own conversation at that
        /// message; the agent is given `messages` as data instead.
        copied: bool,
    },
    /// The agent's own conversation had moved on by the time the branch
    /// started, so its agent was given the copy after all.
    ForkCopied,
    /// What the agent calls the turn now ending; comes just before its end.
    /// A branch can start there later.
    AgentTurn {
        agent_turn_id: String,
    },
    /// The handed-over work reached the receiving agent.
    HandoffDelivered {
        handoff_id: String,
    },
    /// The handed-over work never reached the receiving agent.
    HandoffFailed {
        handoff_id: String,
    },
    SessionEnded {
        reason: EndReason,
    },
    /// An event type added by a newer protocol version. Never written; a
    /// reader meets it only when the peer is ahead.
    #[serde(other)]
    #[ts(skip)]
    Unknown,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum AgentKind {
    /// Started when a request names no agent.
    #[default]
    Claude,
    Codex,
    Gemini,
    /// A model on this computer. It only writes text; it has no tools.
    Local,
    /// An agent a plugin brought; the model names the plugin. What it asks
    /// about is up to its program.
    Plugin,
}

impl AgentKind {
    /// Whether it is given Phoenix's own tools and those of the user's
    /// servers. A plugin's agent could call them without asking.
    pub fn takes_tools(self) -> bool {
        !matches!(self, Self::Local | Self::Plugin)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum Risk {
    Normal,
    Destructive,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum Decision {
    AllowOnce,
    AllowForSession,
    Deny,
    /// Yes, and not asked again in this project for 24 hours.
    AllowInProject,
}

/// One part of a conversation moved to another agent.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct MovedMessage {
    pub from: Speaker,
    pub text: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum Speaker {
    User,
    Agent {
        agent: AgentKind,
    },
    /// Which tools the agent used on what, one a line; not what they gave.
    Tools {
        agent: AgentKind,
    },
}

/// Why a message waits before its turn starts.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum WaitReason {
    /// As many turns run as the user allows at once.
    Capacity,
    /// The user paused all agents.
    Paused,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum EndReason {
    /// The user stopped the session.
    Stopped,
    /// The agent process ended on its own.
    AgentExited,
    /// The agent's stream could no longer be trusted.
    Halted,
    /// "Pause all" could not suspend the agent, so it was stopped instead.
    NotSuspended,
    /// Suspended in the middle of a call for so long that the agent might no
    /// longer wait for Phoenix's answer; it was not let go on.
    SuspendedTooLong,
    /// The run of a routine had cost what it may, or the agent did not say
    /// what it did.
    SpendingLimit,
}

/// Who or what settled a permission request.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum DecisionSource {
    Desktop,
    /// The user, at a phone they have paired.
    Phone,
    Rule,
    Timeout,
    Error,
    /// The call leads out of the folder a session without a project is kept
    /// in.
    Folder,
    /// The user wants a plan first, and none that covers the call is
    /// approved.
    Plan,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct QuotaWindow {
    pub name: String,
    /// Share of the window already used, in percent; `None` when the CLI
    /// did not say. It is not zero then, but unknown.
    pub utilization: Option<f64>,
    pub resets_at_ms: Option<u64>,
    /// How long the window is, such as 300 for five hours.
    #[serde(default)]
    pub duration_mins: Option<u64>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct AskedQuestion {
    pub question: String,
    /// A word or two that names it.
    pub header: String,
    pub options: Vec<QuestionOption>,
    /// Whether more than one option may be picked.
    pub multi_select: bool,
}

/// Another agent that was asked and left the question to the user.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct AskedBefore {
    /// As the room calls it.
    pub name: String,
    pub agent: AgentKind,
    pub at_ms: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct QuestionOption {
    pub label: String,
    pub description: String,
}

/// The tokens one model took and gave in a turn.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct ModelSpend {
    pub model: String,
    /// Read for the first time; what came from the cache is apart.
    pub input_tokens: u64,
    pub cache_read_tokens: u64,
    pub cache_write_tokens: u64,
    pub output_tokens: u64,
    /// Millionths of a dollar at the price list the CLI itself knows; absent
    /// when the CLI names no price.
    pub cost_micro_usd: Option<u64>,
}

/// How long a turn's model took. What the agent did not tell is absent; it is
/// never worked out from something else.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct TurnTiming {
    /// Until the first token of the answer.
    pub first_token_ms: Option<u64>,
    /// All the calls to the model, without the tools between them.
    pub model_ms: Option<u64>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct ContextUsage {
    pub used_tokens: u64,
    pub window_tokens: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "status", rename_all = "snake_case")]
#[ts(export)]
pub enum AgentState {
    Ready,
    CliMissing,
    LoginRequired,
    VersionUnsupported {
        installed: String,
        minimum: String,
    },
    VersionUntested {
        installed: String,
        newest_known: String,
    },
    /// The policy file does not allow this provider.
    NotAllowed,
    /// The agent is to run in a container and cannot.
    ContainerNotReady {
        problem: ContainerProblem,
    },
}

/// Reads one line of an event stream.
///
/// Returns `None` for an event type this version does not know, so a reader
/// can skip it and carry on with the next line.
pub fn read_event_line(line: &str) -> Result<Option<Event>, serde_json::Error> {
    let event: Event = serde_json::from_str(line)?;
    Ok((event.kind != EventKind::Unknown).then_some(event))
}
