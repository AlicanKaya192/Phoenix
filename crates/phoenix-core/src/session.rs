//! One session: an agent process, the turn it is working on and the
//! messages waiting behind that turn.

use crate::agent::{
    AgentApproval, AgentFork, AgentLauncher, AgentOutput, AgentSession, COMPACT, LaunchRequest,
    OwnToolCall, Unwatched,
};
use crate::awake::AwakeCounter;
use crate::chat_note;
use crate::container;
use crate::core::Shared;
use crate::cut_off::{self, CutOffCall};
use crate::documents;
use crate::loop_guard::LoopGuard;
use crate::memory::MemoryAnswer;
use crate::picture::Picture;
use crate::plan::PlanReply;
use crate::progress;
use crate::recorder::Recorder;
use crate::routine::record::Spent;
use crate::routing::{Place, Route, Standing};
use crate::slots::{TurnSlot, TurnSlots};
use crate::spoken;
use phoenix_permission::plan_tool;
use phoenix_protocol::{
    AgentKind, AgentPermissions, CodexAccess, ContextBreakdown, Delivery, DocumentTool, EndReason,
    EventKind, MemoryTool, NoteAnswer, PROPOSE_SETTINGS_TOOL, PlanTool, RoomTool, RoutingQuestion,
    RoutingStanding, SUGGEST_AGENT_TOOL, SUGGEST_SKILL_TOOL, SUGGEST_SKILLS_FROM_TOOL, SpokenChat,
    ThreadTool, USE_BROWSER_TOOL, USE_COMPUTER_TOOL, USE_PHONE_TOOL, USE_SKILL_TOOL, WEATHER_TOOL,
    WaitReason,
};
use std::borrow::Cow;
use std::collections::{HashMap, VecDeque};
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::sync::oneshot::error::RecvError;
use tokio::sync::{mpsc, oneshot};
use tokio::time::Instant;

const QUOTA_IS_BACK: &str = "Phoenix: your account had no usage left, and now it has some again. Go \
                             on with the last request from where you stopped, and do not repeat \
                             what is already done.";
const ID_BYTES: usize = 16;
/// Work handed over that the session ended before delivering is recorded
/// as failed, so neither side believes it arrived.
fn record_undelivered_handoffs<L: AgentLauncher>(context: &SessionContext<L>, turn: Turn) {
    let waiting = turn.waiting.into_iter().map(|queued| queued.message);
    let pending = turn.pending.map(|pending| pending.message);
    for handoff_id in pending
        .into_iter()
        .chain(waiting)
        .filter_map(|m| m.handoff_id)
    {
        context.shared.rooms.settle(&handoff_id, false);
        // The session is over; a store that cannot take this has ended it.
        let _ = context.recorder.record(
            &context.session_id,
            &EventKind::HandoffFailed { handoff_id },
        );
    }
}

/// How long a turn may produce nothing before the user is told it may be
/// stuck, while no card waits for them.
const QUIET_AFTER: Duration = Duration::from_secs(300);

/// What goes to the agent: the user's own words, or work another session
/// handed over.
#[derive(Clone)]
pub(crate) struct Message {
    pub text: String,
    pub handoff_id: Option<String>,
    /// What a routing rule picked for it. Never set for work handed over.
    pub route: Option<Box<Route>>,
    /// Nobody wrote it: the agent is asked to go on with a turn that was cut
    /// off, and to make the calls again that were cut off with it.
    pub goes_on: bool,
    /// Nobody wrote it: the agent is asked to go on with what it could not do
    /// while its account had no usage left.
    pub quota_is_back: bool,
    /// The user wants the conversation summed up; no words go to the model.
    pub compacts: bool,
    /// What the agent that wrote it might do itself: its turn may do no more.
    /// `None` for whatever the user sent.
    pub limit: Option<AgentPermissions>,
    /// Goes to the agent before the words, and stands nowhere.
    pub aside: Option<String>,
    /// Who wrote it in a chat app.
    pub by_bridge: Option<Box<BridgeWriter>>,
    /// Taken by the user to go with the words.
    pub pictures: Vec<Arc<Picture>>,
}

/// Somebody the user lets write to their agents from a chat app.
#[derive(Clone)]
pub(crate) struct BridgeWriter {
    pub id: String,
    /// What the user calls them.
    pub name: String,
    pub is_held: bool,
    /// They hold a phone the user has paired; no chat app has a part in it.
    pub by_phone: bool,
}

impl Message {
    pub fn from_user(text: String) -> Self {
        Self {
            text,
            handoff_id: None,
            route: None,
            goes_on: false,
            quota_is_back: false,
            compacts: false,
            limit: None,
            aside: None,
            by_bridge: None,
            pictures: Vec::new(),
        }
    }

    pub fn to_compact() -> Self {
        Self {
            compacts: true,
            ..Self::from_user(COMPACT.to_owned())
        }
    }

    pub fn to_go_on() -> Self {
        Self {
            goes_on: true,
            ..Self::from_user(String::new())
        }
    }

    pub fn with_quota_back() -> Self {
        Self {
            quota_is_back: true,
            ..Self::from_user(QUOTA_IS_BACK.to_owned())
        }
    }
}

/// What a session's agent hears first.
pub(crate) struct Opening {
    pub message: Message,
    /// Goes to the agent before the message and is not the user's: what was
    /// said before a branch, for an agent that does not know it.
    pub preface: Option<String>,
    /// Calls that were cut off when the session last ran, still unsettled.
    pub cut_off: Vec<CutOffCall>,
}

impl From<Message> for Opening {
    fn from(message: Message) -> Self {
        Self {
            message,
            preface: None,
            cut_off: Vec::new(),
        }
    }
}

/// Told `None` once a message is taken, or what the user has to answer first;
/// the message is then not taken.
pub(crate) type Taken = oneshot::Sender<Option<RoutingQuestion>>;

pub(crate) enum Command {
    Send {
        message: Message,
        delivery: Delivery,
        taken: Taken,
    },
    /// The user wants a message heard that waits behind the running turn.
    SendNow {
        message_id: String,
    },
    Stop,
    /// "Pause all": the agent is suspended until `Resume`.
    Suspend,
    Resume,
    /// What the agent may do has changed. One that was started with more
    /// than it may have now is stopped if it is at work.
    AccessChanged,
    /// The user looks at what fills the context.
    MeasureContext,
    /// The user picked another model or effort; it holds from the next turn.
    ModelChanged {
        model: Option<String>,
        effort: Option<String>,
    },
}

/// Which Phoenix session an agent's own session id, or one of its running
/// tool calls, belongs to. The agent's helper only knows these.
#[derive(Default)]
pub(crate) struct AgentIds {
    pub sessions: HashMap<String, String>,
    pub tool_uses: HashMap<String, String>,
}

pub(crate) struct SessionContext<L: AgentLauncher> {
    pub agent: AgentKind,
    pub slots: Arc<TurnSlots>,
    pub session_id: String,
    pub cwd: PathBuf,
    /// What the agent was started with; one started again keeps it until a
    /// routing rule picks another model.
    pub standing: Standing,
    /// How hard the user wants the model to work.
    pub effort: Option<String>,
    /// The user's agent the session runs as.
    pub definition_id: Option<String>,
    /// The agent's own session this one continued when it started.
    pub resume: Option<String>,
    /// Where it branched off an earlier one instead.
    pub fork: Option<AgentFork>,
    /// Kept in a scratch folder of its own.
    pub confined: bool,
    /// Its agent runs in a container.
    pub contained: bool,
    /// It does a piece of another chat's work.
    pub is_a_thread: bool,
    /// It is a run of a routine, or was one.
    pub unwatched: Option<Unwatched>,
    /// What the agent was started with.
    pub codex: CodexAccess,
    /// The user's answer to whether it gets a note in the vault.
    pub note: Option<NoteAnswer>,
    pub spoken: Option<SpokenChat>,
    pub compact_at: Option<u32>,
    /// Whether it was given the tools for the project's room.
    pub has_room_tools: bool,
    /// Whether it was given the one for other programs.
    pub has_computer: bool,
    pub has_browser: bool,
    pub launcher: Arc<L>,
    pub recorder: Arc<Recorder>,
    pub awake: Arc<AwakeCounter>,
    pub agent_ids: Arc<Mutex<AgentIds>>,
    pub shared: Arc<Shared>,
}

struct Queued {
    message_id: String,
    message: Message,
}

struct Turn {
    running: bool,
    /// Since the agent of a run was first started here.
    spent: Spent,
    waiting: VecDeque<Queued>,
    loop_guard: LoopGuard,
    agent_session_id: Option<String>,
    /// Whether the agent was handed a message; without one its own session
    /// holds nothing to continue.
    spoken_to: bool,
    /// What was said before the branch, for a session that has no
    /// conversation of its agent's to go on from.
    copied_past: Option<String>,
    /// The same, until the running agent has heard it.
    preface: Option<String>,
    /// What the running agent process was started with.
    codex: CodexAccess,
    compact_at: Option<u32>,
    has_room_tools: bool,
    has_computer: bool,
    has_browser: bool,
    runs: RoutingStanding,
    effort: Option<String>,
    /// What filled the context when the agent last told, with its lists.
    context: Option<ContextBreakdown>,
    /// The user picked another model or effort since the process was started.
    changed_by_user: bool,
    /// The slot the running turn holds; given back when the turn ends.
    slot: Option<TurnSlot>,
    /// A message that waits for a slot before its turn can start.
    pending: Option<PendingTurn>,
    /// When the agent last showed life during the running turn.
    last_activity: Option<Instant>,
    /// Set once the running turn's silence has been reported.
    quiet_reported: bool,
    /// Tools started and not finished, oldest first.
    open_tools: Vec<(String, String)>,
    /// The reply as far as it was shown while it is being written.
    half_said: String,
    /// The agent was started again in this turn already; one that dies once
    /// more would only go on dying.
    was_lost: bool,
    /// The chat stands below the work it was begun beside, if there is any.
    stands_below: bool,
    /// Calls that were cut off and wait for what the user says.
    cut_off: Vec<CutOffCall>,
    /// Since when "pause all" keeps the agent suspended.
    suspended_since: Option<Instant>,
    /// Whoever sent the message the session ended over instead of taking it.
    /// Dropped only with the session: they start it anew then.
    given_back: Option<Taken>,
}

impl Turn {
    fn new(codex: CodexAccess, runs: RoutingStanding, preface: Option<String>) -> Self {
        Self {
            has_room_tools: false,
            has_computer: false,
            has_browser: false,
            running: false,
            spent: Spent::default(),
            waiting: VecDeque::new(),
            loop_guard: LoopGuard::default(),
            agent_session_id: None,
            spoken_to: false,
            stands_below: false,
            copied_past: preface.clone(),
            preface,
            codex,
            compact_at: None,
            runs,
            effort: None,
            context: None,
            changed_by_user: false,
            slot: None,
            pending: None,
            last_activity: None,
            quiet_reported: false,
            open_tools: Vec::new(),
            half_said: String::new(),
            suspended_since: None,
            was_lost: false,
            cut_off: Vec::new(),
            given_back: None,
        }
    }

    fn messages_to_come(&mut self) -> impl Iterator<Item = &mut Message> {
        let pending = self.pending.iter_mut().map(|pending| &mut pending.message);
        pending.chain(self.waiting.iter_mut().map(|queued| &mut queued.message))
    }

    /// What the session will run on once everything that waits has gone out.
    fn runs_at_last(&self, place: Place<'_>) -> RoutingStanding {
        let pending = self.pending.iter().map(|pending| &pending.message);
        let waiting = self.waiting.iter().map(|queued| &queued.message);
        pending
            .chain(waiting)
            .filter_map(|message| message.route.as_ref())
            .fold(self.runs.clone(), |runs, route| {
                let settled = route.settled(place, &runs);
                settled.map_or(runs, |settled| settled.standing)
            })
    }
}

struct PendingTurn {
    message: Message,
    slot: oneshot::Receiver<TurnSlot>,
}

/// What woke the session up.
enum Input {
    Command(Option<Command>),
    Output(Option<AgentOutput>),
    Slot(Result<TurnSlot, RecvError>),
    Quiet,
}

/// Runs the session until it is stopped, the agent exits or its stream can
/// no longer be trusted. Every way out stops the agent and lifts the sleep
/// inhibition this session held.
pub(crate) async fn run_session<L: AgentLauncher>(
    context: SessionContext<L>,
    mut agent: L::Session,
    first: Opening,
    mut commands: mpsc::Receiver<Command>,
) {
    let Opening {
        message,
        preface,
        cut_off,
    } = first;
    let mut turn = Turn {
        cut_off,
        has_room_tools: context.has_room_tools,
        has_computer: context.has_computer,
        has_browser: context.has_browser,
        effort: context.effort.clone(),
        compact_at: context.compact_at,
        ..Turn::new(context.codex, context.standing.runs.clone(), preface)
    };
    note_process(&context, agent.process_id());
    measure(&mut agent).await;
    let reason = match begin_turn(&context, &mut agent, &mut turn, message).await {
        Ok(()) => drive(&context, &mut agent, &mut turn, &mut commands).await,
        Err(reason) => reason,
    };
    let _given_back = turn.given_back.take();
    // Before the process ends: its id may then pass to another one.
    note_process(&context, None);
    // Like the last event below: a store that cannot take it has already
    // ended the session.
    let _ = stop_agent(&context, &mut agent, &mut turn).await;
    if turn.running {
        context.awake.turn_finished();
    }
    forget_agent_ids(&context);
    context.shared.forget_cards(&context.session_id);
    context.shared.mcp.forget_session(&context.session_id);
    context.shared.pages.start_over(&context.session_id);
    context.shared.drafts.start_over(&context.session_id);
    start_suggestions_over(&context);
    context.shared.plans.forget_session(&context.session_id);
    context.shared.memory.forget_session(&context.session_id);
    context.shared.rooms.forget_session(&context.session_id);
    context.shared.close_computer(&context.session_id);
    context.shared.computers.forget_session(&context.session_id);
    context.shared.browsers.forget_session(&context.session_id);
    context
        .shared
        .pass_on_questions_of(&context.session_id, true);
    context.shared.is_gone(&context.session_id);
    let has_begun = turn.agent_session_id.is_some() || context.resume.is_some();
    record_undelivered_handoffs(&context, turn);
    if !has_begun && reason == EndReason::Stopped {
        // Where it was to work and with whom is on record nowhere else, and
        // the user may go on in it.
        let _ = context.recorder.record(
            &context.session_id,
            &EventKind::SessionStarted {
                agent: context.agent,
                agent_session_id: None,
                model: None,
                cli_version: None,
                cwd: context.cwd.display().to_string(),
            },
        );
    }
    // The session is over either way; a store that cannot take this last
    // event has already ended it.
    let _ = context
        .recorder
        .record(&context.session_id, &EventKind::SessionEnded { reason });
    if context.is_a_thread {
        context.shared.thread_turn_over(&context.session_id);
    }
    keep_note(&context).await;
}

/// What the user wants done beside some work is a chat below that one. Said
/// again once the session goes on, it changes nothing.
fn put_below_the_work<L: AgentLauncher>(context: &SessionContext<L>) -> Result<(), EndReason> {
    let spoken = context.spoken.as_ref();
    let Some(at) = spoken.and_then(|spoken| spoken.beside_session.clone()) else {
        return Ok(());
    };
    let opened = EventKind::OpenedUnder {
        parent_session_id: at,
    };
    record(context, &opened)
}

/// The user looks for what was answered in the chat they were in.
fn tell_whom_it_answered_beside<L: AgentLauncher>(
    context: &SessionContext<L>,
) -> Result<(), EndReason> {
    let spoken = context.spoken.as_ref();
    let Some(at) = spoken.and_then(|spoken| spoken.beside_session.as_deref()) else {
        return Ok(());
    };
    let read = |id: &str| context.recorder.events_after(id, 0);
    let known = read(at).is_ok_and(|record| !record.is_empty());
    let answered = read(&context.session_id)
        .ok()
        .and_then(|record| spoken::answered_beside(&record));
    if let Some(answered) = answered.filter(|_| known && at != context.session_id) {
        // Without it the answer still stands where it was given.
        if let Err(failure) = context.recorder.record(at, &answered) {
            eprintln!("phoenixd: an answer was not told to its chat: {failure}");
        }
    }
    Ok(())
}

/// Brings the session's note in the vault up to now. A vault that is away or
/// off holds nothing up; what is missing is written the next time.
async fn keep_note<L: AgentLauncher>(context: &SessionContext<L>) {
    if !matches!(context.note, Some(NoteAnswer::Yes { .. })) {
        return;
    }
    let recorder = Arc::clone(&context.recorder);
    let vault = Arc::clone(&context.shared.vault);
    let session_id = context.session_id.clone();
    let writing =
        tokio::task::spawn_blocking(move || chat_note::keep_up(&recorder, &vault, &session_id));
    if let Ok(Err(failure)) = writing.await {
        eprintln!("phoenixd: a chat's note was not written: {failure}");
    }
}

/// Stops the agent and records what it had said by then.
async fn stop_agent<L: AgentLauncher>(
    context: &SessionContext<L>,
    agent: &mut L::Session,
    turn: &mut Turn,
) -> Result<(), EndReason> {
    agent.stop().await;
    for event in agent.last_words() {
        if matches!(event, EventKind::AssistantText { .. }) {
            turn.half_said.clear();
        }
        record(context, &event)?;
    }
    keep_half_said(context, turn)
}

/// The user read it as it was written; it does not vanish with the agent.
fn keep_half_said<L: AgentLauncher>(
    context: &SessionContext<L>,
    turn: &mut Turn,
) -> Result<(), EndReason> {
    let text = std::mem::take(&mut turn.half_said);
    if text.trim().is_empty() {
        return Ok(());
    }
    record(context, &EventKind::AssistantText { text })
}

fn show_typing<L: AgentLauncher>(context: &SessionContext<L>, turn: &mut Turn, text: String) {
    if spoken::may_be_no_answer(&text) {
        return;
    }
    context.recorder.show_typing(&context.session_id, &text);
    turn.half_said = text;
}

async fn drive<L: AgentLauncher>(
    context: &SessionContext<L>,
    agent: &mut L::Session,
    turn: &mut Turn,
    commands: &mut mpsc::Receiver<Command>,
) -> EndReason {
    loop {
        // The agent's output is read while a turn waits for its slot too: an
        // agent whose stream is not read stops in its tracks.
        let quiet_at = quiet_deadline(context, turn);
        let input = tokio::select! {
            command = commands.recv() => Input::Command(command),
            output = agent.next_output() => Input::Output(output),
            slot = slot_granted(&mut turn.pending) => Input::Slot(slot),
            () = sleep_until(quiet_at) => Input::Quiet,
        };
        if let Input::Output(Some(_)) = input {
            note_activity(turn);
        }
        let step = match input {
            Input::Command(None | Some(Command::Stop)) => Err(EndReason::Stopped),
            Input::Command(Some(Command::Send {
                message,
                delivery,
                taken,
            })) if keeps_from_starting(context, turn, &message, delivery) => {
                turn.given_back = Some(taken);
                Err(EndReason::Stopped)
            }
            Input::Command(Some(Command::Send {
                mut message,
                delivery,
                taken,
            })) => {
                let question = question_first(context, turn, &mut message, delivery);
                let is_held = question.is_some();
                // Whoever sent it may be gone; the message is dealt with alike.
                let _ = taken.send(question);
                if is_held {
                    Ok(())
                } else {
                    accept(context, agent, turn, message, delivery).await
                }
            }
            Input::Command(Some(Command::SendNow { message_id })) => {
                send_now(context, agent, turn, &message_id).await
            }
            Input::Command(Some(Command::Suspend)) => suspend(context, agent, turn),
            Input::Command(Some(Command::Resume)) => resume(context, agent, turn),
            Input::Command(Some(Command::MeasureContext)) => {
                measure(agent).await;
                Ok(())
            }
            Input::Command(Some(Command::ModelChanged { model, effort })) => {
                turn.runs = RoutingStanding {
                    agent: context.agent,
                    model,
                    tier: None,
                };
                turn.effort = effort;
                turn.changed_by_user = true;
                for message in turn.messages_to_come() {
                    message.route = None;
                }
                Ok(())
            }
            Input::Command(Some(Command::AccessChanged)) => {
                let has_too_much = turn.codex.exceeds(codex_access(context));
                if turn.running && has_too_much {
                    Err(EndReason::Stopped)
                } else {
                    Ok(())
                }
            }
            Input::Output(None) => take_up_again(context, agent, turn).await,
            Input::Output(Some(AgentOutput::Halted(_))) => Err(EndReason::Halted),
            Input::Output(Some(AgentOutput::Diagnostic(_))) => Ok(()),
            Input::Output(Some(
                AgentOutput::Typing(text) | AgentOutput::Event(EventKind::AssistantTyping { text }),
            )) => {
                show_typing(context, turn, text);
                Ok(())
            }
            Input::Output(Some(AgentOutput::Approval(approval))) => {
                decide_in_background(context, approval);
                Ok(())
            }
            Input::Output(Some(AgentOutput::OwnTool(call))) => {
                serve_in_background(context, call);
                Ok(())
            }
            Input::Output(Some(AgentOutput::Event(event))) => {
                on_event(context, agent, turn, event).await
            }
            Input::Slot(Ok(slot)) => {
                let waited = turn
                    .pending
                    .take()
                    .expect("a slot comes only for a waiting turn");
                start_turn(context, agent, turn, slot, &waited.message).await
            }
            // The slots live as long as the core; a closed queue means it is gone.
            Input::Slot(Err(_)) => Err(EndReason::Halted),
            Input::Quiet => report_silence(context, turn),
        };
        if let Err(reason) = step {
            return reason;
        }
    }
}

/// The agent's process is gone. In the middle of a turn it is started again
/// where it left off, once; between turns the next message does that. A call
/// that was running then waits for the user, for nobody knows how far it got.
async fn take_up_again<L: AgentLauncher>(
    context: &SessionContext<L>,
    agent: &mut L::Session,
    turn: &mut Turn,
) -> Result<(), EndReason> {
    if !turn.running {
        return Err(EndReason::AgentExited);
    }
    keep_half_said(context, turn)?;
    let interrupted = turn.open_tools.iter().map(|(id, _)| id.clone()).collect();
    record(context, &EventKind::AgentLost { interrupted })?;
    context.shared.withdraw_cards(&context.session_id);
    end_turn(context, turn);
    turn.suspended_since = None;
    let knows_the_conversation = turn.agent_session_id.is_some() || context.resume.is_some();
    let restarted = if turn.was_lost || !knows_the_conversation {
        Err(EndReason::AgentExited)
    } else {
        restart(context, agent, turn).await
    };
    if let Err(reason) = restarted {
        record(context, &EventKind::AgentNotReconnected)?;
        return Err(reason);
    }
    turn.was_lost = true;
    let events = context
        .recorder
        .events_after(&context.session_id, 0)
        .map_err(|_| EndReason::Halted)?;
    record(
        context,
        &EventKind::AgentReconnected {
            recorded: events.len() as u64,
        },
    )?;
    match cut_off::unsettled(&events) {
        Some((_, calls)) => {
            turn.cut_off = calls;
            Ok(())
        }
        None => begin_turn(context, agent, turn, Message::to_go_on()).await,
    }
}

/// When the running turn's silence is due to be reported: the quiet time
/// after the agent's last sign of life or the user's last answer. Never,
/// when no turn runs or its silence was already reported.
fn quiet_deadline<L: AgentLauncher>(context: &SessionContext<L>, turn: &Turn) -> Option<Instant> {
    if !turn.running || turn.quiet_reported {
        return None;
    }
    let (_, last_card_closed) = context.shared.cards_of(&context.session_id);
    let since = turn
        .last_activity
        .into_iter()
        .chain(last_card_closed)
        .max()?;
    Some(since + QUIET_AFTER)
}

async fn sleep_until(deadline: Option<Instant>) {
    match deadline {
        Some(deadline) => tokio::time::sleep_until(deadline).await,
        None => std::future::pending().await,
    }
}

fn note_activity(turn: &mut Turn) {
    turn.last_activity = Some(Instant::now());
    turn.quiet_reported = false;
}

/// Tells the user the turn may be stuck, unless it waits for them or every
/// agent is paused; then the count starts again. Phoenix restarts nothing.
fn report_silence<L: AgentLauncher>(
    context: &SessionContext<L>,
    turn: &mut Turn,
) -> Result<(), EndReason> {
    // The deadline was set before the wait; a card answered meanwhile
    // moves it on.
    if quiet_deadline(context, turn).is_some_and(|due| Instant::now() < due) {
        return Ok(());
    }
    let (card_open, _) = context.shared.cards_of(&context.session_id);
    if card_open || context.slots.paused() {
        note_activity(turn);
        return Ok(());
    }
    turn.quiet_reported = true;
    record(
        context,
        &EventKind::AgentQuiet {
            quiet_secs: QUIET_AFTER.as_secs(),
            open_tool: turn.open_tools.last().map(|(_, tool)| tool.clone()),
        },
    )
}

/// Suspends the agent and what it started; an idle one may have left a
/// server or a build running. An agent that cannot be suspended in the
/// middle of a turn ends the session.
fn suspend<L: AgentLauncher>(
    context: &SessionContext<L>,
    agent: &mut L::Session,
    turn: &mut Turn,
) -> Result<(), EndReason> {
    if turn.suspended_since.is_some() {
        return Ok(());
    }
    if agent.suspend().is_err() {
        return if turn.running {
            Err(EndReason::NotSuspended)
        } else {
            Ok(())
        };
    }
    turn.suspended_since = Some(Instant::now());
    record(context, &EventKind::AgentSuspended)
}

fn resume<L: AgentLauncher>(
    context: &SessionContext<L>,
    agent: &mut L::Session,
    turn: &mut Turn,
) -> Result<(), EndReason> {
    let Some(since) = turn.suspended_since else {
        return Ok(());
    };
    let (card_open, _) = context.shared.cards_of(&context.session_id);
    let in_a_call = card_open || !turn.open_tools.is_empty();
    let too_long = agent
        .suspension_limit()
        .is_some_and(|limit| since.elapsed() >= limit);
    if in_a_call && too_long {
        // Ended as it is: let go on, it might make the call unasked.
        return Err(EndReason::SuspendedTooLong);
    }
    // An agent left suspended can do nothing more; stop it rather than
    // keep a session that never moves.
    agent.resume().map_err(|_| EndReason::NotSuspended)?;
    turn.suspended_since = None;
    note_activity(turn);
    record(context, &EventKind::AgentResumed)
}

/// The slot for the waiting turn, once it is handed out; never, when no
/// turn waits.
async fn slot_granted(pending: &mut Option<PendingTurn>) -> Result<TurnSlot, RecvError> {
    match pending {
        Some(waiting) => (&mut waiting.slot).await,
        None => std::future::pending().await,
    }
}

/// Starts a turn with `text` if a slot is free; otherwise the message waits
/// for one, and says why.
async fn begin_turn<L: AgentLauncher>(
    context: &SessionContext<L>,
    agent: &mut L::Session,
    turn: &mut Turn,
    message: Message,
) -> Result<(), EndReason> {
    if let Some(slot) = context.slots.try_take(&context.cwd) {
        return start_turn(context, agent, turn, slot, &message).await;
    }
    let reason = if context.slots.paused() {
        WaitReason::Paused
    } else {
        WaitReason::Capacity
    };
    record(
        context,
        &EventKind::TurnWaiting {
            text: message.text.clone(),
            reason,
            handoff_id: message.handoff_id.clone(),
        },
    )?;
    turn.pending = Some(PendingTurn {
        message,
        slot: context.slots.wait(&context.cwd),
    });
    Ok(())
}

async fn start_turn<L: AgentLauncher>(
    context: &SessionContext<L>,
    agent: &mut L::Session,
    turn: &mut Turn,
    slot: TurnSlot,
    message: &Message,
) -> Result<(), EndReason> {
    turn.slot = Some(slot);
    deliver_as_new_turn(context, agent, turn, message).await
}

/// What the user has to answer before the message may be taken. Words put into
/// a running turn go to the model that works on it, so no rule has a say.
fn question_first<L: AgentLauncher>(
    context: &SessionContext<L>,
    turn: &Turn,
    message: &mut Message,
    delivery: Delivery,
) -> Option<RoutingQuestion> {
    let joins_a_turn = delivery == Delivery::Interject && turn.running && turn.pending.is_none();
    if joins_a_turn {
        message.route = None;
    }
    let place = Place::Open(&context.session_id);
    // An interruption goes ahead of what waits.
    let interrupts = delivery == Delivery::Interrupt && turn.running && turn.pending.is_none();
    let runs = if interrupts {
        turn.runs.clone()
    } else {
        turn.runs_at_last(place)
    };
    let route = message.route.as_mut()?;
    route.question(&context.shared.routing, place, &message.text, &runs)
}

/// What a rule makes of `message`, if one has a say in it.
fn settled_route<L: AgentLauncher>(
    context: &SessionContext<L>,
    turn: &Turn,
    message: &Message,
) -> Option<(EventKind, RoutingStanding)> {
    let route = message
        .route
        .as_ref()
        .filter(|_| context.shared.routing.is_on())?;
    let settled = route.settled(Place::Open(&context.session_id), &turn.runs);
    let settled = settled.ok()?;
    Some((route.event(&settled), settled.standing))
}

/// Settles which model the turn of `message` runs on: whether that is another
/// one than now, and what to put on record. A yes that is missing by now, as
/// when the rules were changed while the message waited, moves nothing up.
fn take_route<L: AgentLauncher>(
    context: &SessionContext<L>,
    turn: &mut Turn,
    message: &Message,
) -> (bool, Option<EventKind>) {
    let Some((event, standing)) = settled_route(context, turn, message) else {
        return (false, None);
    };
    let is_another = standing.model != turn.runs.model;
    turn.runs = standing;
    (is_another, Some(event))
}

/// Hands over the message that opens a turn; an agent started with other
/// access, other tools or another model than it has now is started again
/// first.
async fn deliver_as_new_turn<L: AgentLauncher>(
    context: &SessionContext<L>,
    agent: &mut L::Session,
    turn: &mut Turn,
    message: &Message,
) -> Result<(), EndReason> {
    // One that only goes on is still the turn the agent was lost in.
    turn.was_lost &= message.goes_on;
    context.shared.hold_turn(&context.session_id, message);
    let (is_another_model, routed) = take_route(context, turn, message);
    if is_another_model || is_outdated(context, turn) {
        restart(context, agent, turn).await?;
    }
    if let Some(routed) = routed {
        record(context, &routed)?;
    }
    deliver(context, agent, turn, message).await
}

/// Whether the agent was started with other access, other tools or another
/// model of the user's choice than it has now.
fn is_outdated<L: AgentLauncher>(context: &SessionContext<L>, turn: &Turn) -> bool {
    let is_watched = context.unwatched.is_none();
    let reaches_out = is_watched && !context.contained;
    let has_room_tools = is_watched
        && context
            .shared
            .has_room_tools(context.agent, &context.cwd, context.confined);
    turn.changed_by_user
        || turn.compact_at != context.shared.compact_at()
        || turn.codex != codex_access(context)
        || turn.has_room_tools != has_room_tools
        || (reaches_out && (context.shared).computer_changed(context.agent, turn.has_computer))
        || (reaches_out && (context.shared).browser_changed(context.agent, turn.has_browser))
}

/// Whether `message` needs the agent started again in a folder the user does
/// not trust as it is now. Taken all the same, it would be lost with the
/// session; so whoever sent it asks the user first.
fn keeps_from_starting<L: AgentLauncher>(
    context: &SessionContext<L>,
    turn: &Turn,
    message: &Message,
    delivery: Delivery,
) -> bool {
    let starts_anew = if turn.pending.is_some() {
        false
    } else if turn.running {
        delivery == Delivery::Interrupt
    } else {
        is_outdated(context, turn)
            || settled_route(context, turn, message)
                .is_some_and(|(_, standing)| standing.model != turn.runs.model)
    };
    starts_anew
        && context
            .shared
            .folder_trust
            .missing_for(&context.cwd)
            .is_some()
}

/// Ends the session of a provider the policy file has shut out since the
/// agent was started.
fn check_provider<L: AgentLauncher>(context: &SessionContext<L>) -> Result<(), EndReason> {
    if context.shared.allows(context.agent) {
        Ok(())
    } else {
        Err(EndReason::Stopped)
    }
}

fn codex_access<L: AgentLauncher>(context: &SessionContext<L>) -> CodexAccess {
    context.shared.codex_access(
        context.agent,
        &context.session_id,
        context.definition_id.as_deref(),
        context.confined,
    )
}

/// Keeps which process the session's agent is, for whoever measures it.
fn note_process<L: AgentLauncher>(context: &SessionContext<L>, process: Option<u32>) {
    context.shared.set_process(&context.session_id, process);
}

/// Stops the agent and starts it again where it left off, under the
/// settings that hold now.
async fn restart<L: AgentLauncher>(
    context: &SessionContext<L>,
    agent: &mut L::Session,
    turn: &mut Turn,
) -> Result<(), EndReason> {
    note_process(context, None);
    stop_agent(context, agent, turn).await?;
    check_provider(context)?;
    let instructions = context
        .shared
        .instructions(context.definition_id.as_deref(), &context.cwd)
        .map_err(|_| EndReason::Halted)?;
    let instructions = match &context.unwatched {
        Some(run) => context.shared.with_routine_told(instructions, run),
        None => context.shared.with_skills_told(instructions, context.agent),
    };
    let instructions = progress::with_told(instructions, context.agent);
    let is_watched = context.unwatched.is_none();
    let contained = if context.contained {
        let contained = context.shared.containers.contain(context.agent);
        Some(contained.map_err(|_| EndReason::AgentExited)?)
    } else {
        None
    };
    let instructions = container::with_told(instructions, contained.as_ref());
    // It has no way out to them, and they would lead it out.
    let reaches_out = is_watched && !context.contained;
    let instructions = chat_note::with_answer(instructions, context.note.as_ref());
    let is_computer_off = !context.contained && context.shared.computer_is_off(context.agent);
    let instructions = spoken::with_told(instructions, context.spoken.as_ref(), is_computer_off);
    // A model that was switched off meanwhile is not talked to again.
    let local = context
        .shared
        .local_conversation(
            context.agent,
            &context.session_id,
            turn.runs.model.as_deref(),
        )
        .map_err(|_| EndReason::Stopped)?;
    let plugin = context
        .shared
        .plugin_agent(context.agent, turn.runs.model.as_deref())
        .map_err(|_| EndReason::Stopped)?;
    let own_session = turn.agent_session_id.clone().filter(|_| turn.spoken_to);
    let resume = own_session.or_else(|| context.resume.clone());
    let starts_over = resume.is_none();
    let instructions = if reaches_out {
        (context.shared).with_computer_told(instructions, context.agent, !starts_over)
    } else {
        instructions
    };
    // Not even made for one that nobody watches.
    let only_watched = |key: &dyn Fn() -> Option<String>| is_watched.then(key).flatten();
    let request = LaunchRequest {
        compact_at: context.shared.compact_at(),
        note: context.note.clone(),
        spoken: context.spoken.clone(),
        agent: context.agent,
        session_id: context.session_id.clone(),
        cwd: context.cwd.clone(),
        resume,
        fork: context.fork.clone().filter(|_| starts_over),
        model: turn.runs.model.clone(),
        effort: turn.effort.clone(),
        instructions,
        codex: codex_access(context),
        contained,
        local,
        plugin,
        vault: if context.confined || !is_watched {
            None
        } else {
            context.shared.vault_key(
                context.agent,
                &context.session_id,
                context.definition_id.as_deref(),
            )
        },
        plan_key: only_watched(&|| {
            let shared = &context.shared;
            shared.plan_key(context.agent, &context.session_id)
        }),
        memory_key: only_watched(&|| {
            let shared = &context.shared;
            shared.memory_key(context.agent, &context.session_id, context.confined)
        }),
        room_key: only_watched(&|| {
            context.shared.room_key(
                context.agent,
                &context.session_id,
                &context.cwd,
                context.confined,
            )
        }),
        computer_key: only_watched(&|| {
            let shared = &context.shared;
            (!context.contained)
                .then(|| shared.computer_key(context.agent, &context.session_id))
                .flatten()
        }),
        browser_key: only_watched(&|| {
            let shared = &context.shared;
            (!context.contained)
                .then(|| shared.browser_key(context.agent, &context.session_id))
                .flatten()
        }),
        suggest_skills: is_watched && context.shared.suggests_skills(context.agent),
        sets_up: is_watched && context.shared.sets_up(context.agent, context.is_a_thread),
        starts_threads: is_watched && context.agent.takes_tools() && !context.is_a_thread,
        uses_phone: is_watched && !context.contained && context.shared.offers_phone(context.agent),
        unwatched: context.unwatched.clone().map(|run| Unwatched {
            spending_left_micro_usd: run
                .spending_left_micro_usd
                .map(|left| turn.spent.left_of(left)),
            ..run
        }),
        tool_servers: if context.confined || !reaches_out {
            Vec::new()
        } else {
            context
                .shared
                .mcp
                .give_to(&context.session_id, context.agent)
        },
    };
    let started = context.shared.start_agent(&*context.launcher, &request);
    *agent = started.await.map_err(|_| EndReason::AgentExited)?;
    note_process(context, agent.process_id());
    context
        .shared
        .note_model(&context.session_id, request.model);
    measure(agent).await;
    turn.changed_by_user = false;
    turn.codex = request.codex;
    turn.compact_at = request.compact_at;
    turn.has_room_tools = request.room_key.is_some();
    turn.has_computer = request.computer_key.is_some();
    turn.has_browser = request.browser_key.is_some();
    turn.open_tools.clear();
    if starts_over {
        turn.preface.clone_from(&turn.copied_past);
    }
    Ok(())
}

/// Gives the slot back; the session is idle until its next message.
fn end_turn<L: AgentLauncher>(context: &SessionContext<L>, turn: &mut Turn) {
    turn.slot = None;
    turn.open_tools.clear();
    if turn.running {
        turn.running = false;
        context.awake.turn_finished();
    }
}

fn queue_message<L: AgentLauncher>(
    context: &SessionContext<L>,
    turn: &mut Turn,
    message: Message,
) -> Result<(), EndReason> {
    let message_id = new_id();
    record(
        context,
        &EventKind::MessageQueued {
            message_id: message_id.clone(),
            text: message.text.clone(),
            handoff_id: message.handoff_id.clone(),
        },
    )?;
    turn.waiting.push_back(Queued {
        message_id,
        message,
    });
    Ok(())
}

/// A message from the user. While a turn runs it waits its turn unless the
/// user chose to interject or interrupt.
async fn accept<L: AgentLauncher>(
    context: &SessionContext<L>,
    agent: &mut L::Session,
    turn: &mut Turn,
    message: Message,
    delivery: Delivery,
) -> Result<(), EndReason> {
    // The user has said otherwise meanwhile, or is about to.
    if message.goes_on && (turn.cut_off.is_empty() || turn.pending.is_some()) {
        return Ok(());
    }
    // A turn waiting for its slot has not reached the agent, so there is
    // nothing yet to interject into or interrupt.
    if turn.pending.is_some() {
        return queue_message(context, turn, message);
    }
    if !turn.running {
        return begin_turn(context, agent, turn, message).await;
    }
    match delivery {
        Delivery::Queue => queue_message(context, turn, message),
        Delivery::Interject => deliver(context, agent, turn, &message).await,
        Delivery::Interrupt => {
            context.shared.hold_turn(&context.session_id, &message);
            let (_, routed) = take_route(context, turn, &message);
            // Whoever asked is gone; an answer would reach nobody.
            context.shared.withdraw_cards(&context.session_id);
            restart(context, agent, turn).await?;
            if let Some(routed) = routed {
                record(context, &routed)?;
            }
            deliver(context, agent, turn, &message).await
        }
    }
}

/// Takes a message out of the queue and has the agent hear it. Nothing happens
/// to one that is no longer there, nor while the turn before it has yet to
/// reach the agent.
async fn send_now<L: AgentLauncher>(
    context: &SessionContext<L>,
    agent: &mut L::Session,
    turn: &mut Turn,
    message_id: &str,
) -> Result<(), EndReason> {
    if !turn.running || turn.pending.is_some() {
        return Ok(());
    }
    let place = turn
        .waiting
        .iter()
        // Summing the conversation up is a turn of its own.
        .position(|queued| queued.message_id == message_id && !queued.message.compacts);
    let Some(Queued {
        message_id,
        mut message,
    }) = place.and_then(|place| turn.waiting.remove(place))
    else {
        return Ok(());
    };
    record(context, &EventKind::MessageDequeued { message_id })?;
    // With a card open it waits for the answer, and hears nothing before.
    let (waits_on_a_card, _) = context.shared.cards_of(&context.session_id);
    let delivery = if hears_while_it_works(context.agent) && !waits_on_a_card {
        // They go to the model that works on the turn.
        message.route = None;
        Delivery::Interject
    } else {
        Delivery::Interrupt
    };
    accept(context, agent, turn, message, delivery).await
}

/// Whether words handed to the agent in the middle of a turn reach it there.
/// The others keep them until the turn is over.
fn hears_while_it_works(agent: AgentKind) -> bool {
    match agent {
        AgentKind::Claude | AgentKind::Codex => true,
        AgentKind::Gemini | AgentKind::Local | AgentKind::Plugin => false,
    }
}

async fn deliver<L: AgentLauncher>(
    context: &SessionContext<L>,
    agent: &mut L::Session,
    turn: &mut Turn,
    message: &Message,
) -> Result<(), EndReason> {
    check_provider(context)?;
    let cut_off = std::mem::take(&mut turn.cut_off);
    if !cut_off.is_empty() {
        let again = message.goes_on;
        record(context, &EventKind::InterruptedSettled { again })?;
    }
    // Told with the words, and so asked for before they are on record.
    let edited = edited_documents(context);
    let delivered = match &message.handoff_id {
        _ if message.goes_on || message.quota_is_back => EventKind::TurnContinued,
        Some(handoff_id) => EventKind::HandoffDelivered {
            handoff_id: handoff_id.clone(),
        },
        None => EventKind::UserMessage {
            text: message.text.clone(),
        },
    };
    if let Some(writer) = message.by_bridge.as_deref() {
        let written = EventKind::WrittenByBridge {
            writer_id: writer.id.clone(),
            name: writer.name.clone(),
            is_held: writer.is_held,
            by_phone: writer.by_phone,
        };
        record(context, &written)?;
    }
    record(context, &delivered)?;
    if !message.pictures.is_empty() {
        let pictures = message.pictures.iter().map(|it| it.sent.clone()).collect();
        record(context, &EventKind::PicturesSent { pictures })?;
    }
    if let Some(handoff_id) = &message.handoff_id {
        context.shared.rooms.settle(handoff_id, true);
    }
    turn.loop_guard.reset();
    let mut text = Cow::Borrowed(message.text.as_str());
    if message.goes_on {
        text = Cow::Owned(cut_off::notice(&cut_off, true));
    } else if !cut_off.is_empty() {
        text = Cow::Owned(format!("{}\n\n{text}", cut_off::notice(&cut_off, false)));
    }
    if message.compacts {
        // What would go along with words waits for the next ones.
        turn.cut_off = cut_off;
        agent.compact().await.map_err(|_| EndReason::AgentExited)?;
        started(context, turn);
        return Ok(());
    }
    // A local model has no tools, so there is nothing to hold back.
    if context.agent != AgentKind::Local
        && let Some(notice) = context.shared.plans.notice(&context.session_id)
    {
        text = Cow::Owned(format!("{notice}\n\n{text}"));
    }
    if turn.has_room_tools
        && let Some(notice) = context
            .shared
            .room_notice(&context.session_id, &context.cwd)
    {
        text = Cow::Owned(format!("{notice}\n\n{text}"));
    }
    if !context.shared.is_unwatched(&context.session_id)
        && let Some(notice) = context.shared.triggers.notice(&context.cwd)
    {
        text = Cow::Owned(format!("{notice}\n\n{text}"));
    }
    if let Some(edited) = edited {
        text = Cow::Owned(format!("{edited}\n\n{text}"));
    }
    if let Some(aside) = &message.aside {
        text = Cow::Owned(format!("[Phoenix] {aside}\n\n{text}"));
    }
    if let Some(preface) = turn.preface.take() {
        text = Cow::Owned(format!("{preface}\n\n{text}"));
    }
    let pictures: Vec<String> = message.pictures.iter().map(|it| it.png.clone()).collect();
    agent
        .send_with_pictures(&text, &pictures)
        .await
        .map_err(|_| EndReason::AgentExited)?;
    turn.spoken_to = true;
    started(context, turn);
    Ok(())
}

/// What the agent has to know of documents the user changed. A local model
/// has none.
fn edited_documents<L: AgentLauncher>(context: &SessionContext<L>) -> Option<String> {
    if context.agent == AgentKind::Local {
        return None;
    }
    let record = context.recorder.events_after(&context.session_id, 0).ok()?;
    documents::notice(&record)
}

/// Lets the agent suggest again what it may suggest only so often in a turn.
fn start_suggestions_over<L: AgentLauncher>(context: &SessionContext<L>) {
    let session_id = &context.session_id;
    context.shared.suggestions.start_over(session_id);
    context.shared.new_agents.start_over(session_id);
    context.shared.skill_sources.start_over(session_id);
}

fn started<L: AgentLauncher>(context: &SessionContext<L>, turn: &mut Turn) {
    if !turn.running {
        turn.running = true;
        context.shared.pages.start_over(&context.session_id);
        context.shared.drafts.start_over(&context.session_id);
        start_suggestions_over(context);
        context.awake.turn_started();
    }
    note_activity(turn);
}

/// Asks the agent what fills its context. One that cannot be written to has
/// ended, which its output tells.
async fn measure(agent: &mut impl AgentSession) {
    let _ = agent.measure_context().await;
}

/// What the agent told, without the lists it told before; `None` when nothing
/// is new.
fn news(turn: &mut Turn, told: ContextBreakdown) -> Option<ContextBreakdown> {
    if turn.context.as_ref() == Some(&told) {
        return None;
    }
    let same_lists = turn
        .context
        .as_ref()
        .is_some_and(|last| last.lists == told.lists);
    let lists = told.lists.clone().filter(|_| !same_lists);
    turn.context = Some(told.clone());
    Some(ContextBreakdown { lists, ..told })
}

/// Stops the run of a routine that has spent what it may, or whose agent does
/// not say what it spends. A turn that ends well with that is just over.
fn hold_to_the_limit<L: AgentLauncher>(
    context: &SessionContext<L>,
    turn: &mut Turn,
    event: &EventKind,
) -> Result<(), EndReason> {
    let run = context.unwatched.as_ref();
    let Some(limit) = run.and_then(|run| run.spending_left_micro_usd) else {
        return Ok(());
    };
    let is_the_count = matches!(event, EventKind::TokensSpent { .. });
    let ends_well = matches!(
        event,
        EventKind::TurnFinished {
            is_error: false,
            ..
        }
    );
    turn.spent.add(event);
    if turn.spent.is_up(limit) && !is_the_count && !ends_well {
        return Err(EndReason::SpendingLimit);
    }
    Ok(())
}

async fn on_event<L: AgentLauncher>(
    context: &SessionContext<L>,
    agent: &mut L::Session,
    turn: &mut Turn,
    event: EventKind,
) -> Result<(), EndReason> {
    let event = match event {
        EventKind::ContextMeasured { context } => match news(turn, context) {
            Some(context) => EventKind::ContextMeasured { context },
            None => return Ok(()),
        },
        event => event,
    };
    let event = progress::tidied(event, |text| {
        context.recorder.masked(&context.session_id, text)
    });
    if !turn.stands_below && spoken::is_its_own(&event) {
        turn.stands_below = true;
        put_below_the_work(context)?;
    }
    record(context, &event)?;
    context.shared.note_quota(context.agent, &event);
    hold_to_the_limit(context, turn, &event)?;
    if matches!(event, EventKind::TurnFinished { .. }) {
        tell_whom_it_answered_beside(context)?;
        keep_note(context).await;
    }
    match event {
        EventKind::AssistantText { .. } => turn.half_said.clear(),
        EventKind::SessionStarted {
            agent_session_id: Some(agent_session_id),
            ..
        } => {
            lock(&context.agent_ids)
                .sessions
                .insert(agent_session_id.clone(), context.session_id.clone());
            turn.agent_session_id = Some(agent_session_id);
        }
        EventKind::ToolFinished { tool_use_id, .. } => {
            lock(&context.agent_ids).tool_uses.remove(&tool_use_id);
            turn.open_tools.retain(|(id, _)| *id != tool_use_id);
        }
        EventKind::ToolStarted {
            tool_use_id,
            tool,
            input,
        } => {
            lock(&context.agent_ids)
                .tool_uses
                .insert(tool_use_id.clone(), context.session_id.clone());
            turn.open_tools.push((tool_use_id, tool.clone()));
            if let Some(repetition) = turn.loop_guard.observe(&tool, &input) {
                record(
                    context,
                    &EventKind::RepeatedToolCall {
                        tool,
                        count: repetition.count,
                        stop_suggested: repetition.stop_suggested,
                    },
                )?;
            }
        }
        // A turn that already ended, or never reached the agent, has no turn
        // to end: a stray end must not start the queued messages twice.
        EventKind::TurnFinished { .. } if !turn.running || turn.pending.is_some() => {}
        EventKind::TurnFinished { .. } => {
            measure(agent).await;
            context
                .shared
                .pass_on_questions_of(&context.session_id, false);
            context
                .shared
                .turn_ended(&context.session_id, !turn.waiting.is_empty());
            if context.is_a_thread {
                context.shared.thread_turn_over(&context.session_id);
            }
            match turn.waiting.pop_front() {
                Some(next) => {
                    record(
                        context,
                        &EventKind::MessageDequeued {
                            message_id: next.message_id,
                        },
                    )?;
                    // With nobody waiting the next message keeps the slot; else
                    // it queues behind the others, so no session holds a slot
                    // for good.
                    if context.slots.has_waiters()
                        || context.slots.paused()
                        || context.slots.over_limit()
                    {
                        end_turn(context, turn);
                        begin_turn(context, agent, turn, next.message).await?;
                    } else {
                        deliver_as_new_turn(context, agent, turn, &next.message).await?;
                    }
                }
                None => end_turn(context, turn),
            }
        }
        _ => {}
    }
    Ok(())
}

/// Settles an approval the agent asked for in its own stream, through the
/// same path as a question from the helper. The session keeps running
/// meanwhile, so the user can still stop it while the question waits.
fn decide_in_background<L: AgentLauncher>(context: &SessionContext<L>, approval: AgentApproval) {
    let shared = Arc::clone(&context.shared);
    let session_id = context.session_id.clone();
    tokio::spawn(async move {
        let answer = shared
            .decide_before_it_runs(
                &session_id,
                approval.tool_use_id.clone(),
                &approval.tool,
                &approval.input,
            )
            .await;
        // An agent waits for this answer as long as it takes, but for a tool
        // only minutes. So the user says yes or no to the plan now, and the
        // call finds the answer when it comes.
        if answer.allow && plan_tool(&approval.tool) == Some(PlanTool::Propose) {
            let reply = shared
                .use_plan(&session_id, PlanTool::Propose, &approval.input)
                .await;
            shared
                .plans
                .leave_answer(&session_id, &approval.input, reply);
        }
        approval.answer(answer.allow);
    });
}

/// Does what the agent asks of one of Phoenix's own tools in its stream. A
/// plan waits for the user, so the session keeps running meanwhile.
fn serve_in_background<L: AgentLauncher>(context: &SessionContext<L>, call: OwnToolCall) {
    let shared = Arc::clone(&context.shared);
    let session_id = context.session_id.clone();
    let memory_tool = MemoryTool::ALL
        .into_iter()
        .find(|tool| tool.name() == call.tool);
    let room_tool = RoomTool::ALL
        .into_iter()
        .find(|tool| tool.name() == call.tool);
    let document_tool = DocumentTool::ALL
        .into_iter()
        .find(|tool| tool.name() == call.tool);
    let thread_tool = ThreadTool::ALL
        .into_iter()
        .find(|tool| tool.name() == call.tool);
    tokio::spawn(async move {
        if let Some(tool) = document_tool {
            let answer = shared.use_document(&session_id, tool, &call.input);
            return call.answer(answer.done, &answer.text);
        }
        if let Some(tool) = thread_tool {
            let answer = shared.use_thread(&session_id, tool, &call.input).await;
            return call.answer(answer.done, &answer.text);
        }
        if call.tool == USE_COMPUTER_TOOL {
            let answer = shared.use_computer(&session_id, &call.input).await;
            let picture = answer.picture.as_deref();
            return call.answer_with_picture(answer.done, &answer.text, picture);
        }
        if call.tool == USE_BROWSER_TOOL {
            let answer = shared.use_browser(&session_id, &call.input).await;
            let picture = answer.picture.as_deref();
            return call.answer_with_picture(answer.done, &answer.text, picture);
        }
        if call.tool == USE_PHONE_TOOL {
            let answer = shared.use_phone(&session_id, &call.input).await;
            return call.answer(answer.done, &answer.text);
        }
        if let Some(tool) = room_tool {
            let answer = shared.use_room(&session_id, tool, &call.input).await;
            return call.answer(answer.done, &answer.text);
        }
        if let Some(tool) = memory_tool {
            let MemoryAnswer { done, text } =
                shared.use_memory(&session_id, tool, &call.input).await;
            call.answer(done, &text);
            return;
        }
        if call.tool == PROPOSE_SETTINGS_TOOL {
            let reply = shared.drafts.propose(&session_id, &call.input);
            return call.answer(reply.shown, &reply.text);
        }
        if call.tool == SUGGEST_SKILL_TOOL {
            let answer = shared.suggest_skill(&session_id, &call.input).await;
            return call.answer(answer.done, &answer.text);
        }
        if call.tool == SUGGEST_AGENT_TOOL {
            let answer = shared.suggest_agent(&session_id, &call.input).await;
            return call.answer(answer.done, &answer.text);
        }
        if call.tool == SUGGEST_SKILLS_FROM_TOOL {
            let answer = shared.suggest_skills_from(&session_id, &call.input).await;
            return call.answer(answer.done, &answer.text);
        }
        if call.tool == WEATHER_TOOL {
            let answer = shared.weather(&session_id, &call.input).await;
            return call.answer(answer.done, &answer.text);
        }
        if call.tool == USE_SKILL_TOOL {
            let answer = shared.use_skill(&session_id, &call.input).await;
            return call.answer(answer.done, &answer.text);
        }
        let named = PlanTool::ALL
            .into_iter()
            .find(|tool| tool.name() == call.tool);
        let reply = match named {
            Some(tool) => shared.use_plan(&session_id, tool, &call.input).await,
            None => PlanReply::refused("Phoenix has no such tool."),
        };
        call.answer(reply.done, &reply.text);
    });
}

/// An event that cannot be stored ends the session: nothing an agent does
/// may go unrecorded.
fn record<L: AgentLauncher>(
    context: &SessionContext<L>,
    kind: &EventKind,
) -> Result<(), EndReason> {
    context
        .recorder
        .record(&context.session_id, kind)
        .map(|_| ())
        .map_err(|_| EndReason::Halted)
}

fn forget_agent_ids<L: AgentLauncher>(context: &SessionContext<L>) {
    let mut ids = lock(&context.agent_ids);
    ids.sessions
        .retain(|_, session_id| *session_id != context.session_id);
    ids.tool_uses
        .retain(|_, session_id| *session_id != context.session_id);
}

pub(crate) fn new_id() -> String {
    let mut bytes = [0u8; ID_BYTES];
    getrandom::fill(&mut bytes).expect("the operating system provides random bytes");
    bytes.iter().map(|byte| format!("{byte:02x}")).collect()
}

pub(crate) fn lock<T>(mutex: &Mutex<T>) -> std::sync::MutexGuard<'_, T> {
    mutex
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}
