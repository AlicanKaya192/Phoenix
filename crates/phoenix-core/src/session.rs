//! One session: an agent process, the turn it is working on and the
//! messages waiting behind that turn.

use crate::agent::{AgentApproval, AgentLauncher, AgentOutput, AgentSession, LaunchRequest};
use crate::awake::AwakeCounter;
use crate::core::Shared;
use crate::loop_guard::LoopGuard;
use crate::recorder::Recorder;
use phoenix_protocol::{AgentKind, Delivery, EndReason, EventKind};
use std::collections::{HashMap, VecDeque};
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use tokio::sync::mpsc;

const ID_BYTES: usize = 16;

pub(crate) enum Command {
    Send { text: String, delivery: Delivery },
    Stop,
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
    pub session_id: String,
    pub cwd: PathBuf,
    pub launcher: Arc<L>,
    pub recorder: Arc<Recorder>,
    pub awake: Arc<AwakeCounter>,
    pub agent_ids: Arc<Mutex<AgentIds>>,
    pub shared: Arc<Shared>,
}

struct Queued {
    message_id: String,
    text: String,
}

#[derive(Default)]
struct Turn {
    running: bool,
    waiting: VecDeque<Queued>,
    loop_guard: LoopGuard,
    agent_session_id: Option<String>,
}

/// Runs the session until it is stopped, the agent exits or its stream can
/// no longer be trusted. Every way out stops the agent and lifts the sleep
/// inhibition this session held.
pub(crate) async fn run_session<L: AgentLauncher>(
    context: SessionContext<L>,
    mut agent: L::Session,
    first_prompt: String,
    mut commands: mpsc::Receiver<Command>,
) {
    let mut turn = Turn::default();
    let reason = match deliver(&context, &mut agent, &mut turn, &first_prompt).await {
        Ok(()) => drive(&context, &mut agent, &mut turn, &mut commands).await,
        Err(reason) => reason,
    };
    agent.stop().await;
    if turn.running {
        context.awake.turn_finished();
    }
    forget_agent_ids(&context);
    // The session is over either way; a store that cannot take this last
    // event has already ended it.
    let _ = context
        .recorder
        .record(&context.session_id, &EventKind::SessionEnded { reason });
}

async fn drive<L: AgentLauncher>(
    context: &SessionContext<L>,
    agent: &mut L::Session,
    turn: &mut Turn,
    commands: &mut mpsc::Receiver<Command>,
) -> EndReason {
    loop {
        let step = tokio::select! {
            command = commands.recv() => match command {
                None | Some(Command::Stop) => Err(EndReason::Stopped),
                Some(Command::Send { text, delivery }) => {
                    accept(context, agent, turn, text, delivery).await
                }
            },
            output = agent.next_output() => match output {
                None => Err(EndReason::AgentExited),
                Some(AgentOutput::Halted(_)) => Err(EndReason::Halted),
                Some(AgentOutput::Diagnostic(_)) => Ok(()),
                Some(AgentOutput::Approval(approval)) => {
                    decide_in_background(context, approval);
                    Ok(())
                }
                Some(AgentOutput::Event(event)) => on_event(context, agent, turn, event).await,
            },
        };
        if let Err(reason) = step {
            return reason;
        }
    }
}

/// A message from the user. While a turn runs it waits its turn unless the
/// user chose to interject or interrupt.
async fn accept<L: AgentLauncher>(
    context: &SessionContext<L>,
    agent: &mut L::Session,
    turn: &mut Turn,
    text: String,
    delivery: Delivery,
) -> Result<(), EndReason> {
    if !turn.running {
        return deliver(context, agent, turn, &text).await;
    }
    match delivery {
        Delivery::Queue => {
            let message_id = new_id();
            record(
                context,
                &EventKind::MessageQueued {
                    message_id: message_id.clone(),
                    text: text.clone(),
                },
            )?;
            turn.waiting.push_back(Queued { message_id, text });
            Ok(())
        }
        Delivery::Interject => deliver(context, agent, turn, &text).await,
        Delivery::Interrupt => {
            agent.stop().await;
            let request = LaunchRequest {
                agent: context.agent,
                session_id: context.session_id.clone(),
                cwd: context.cwd.clone(),
                resume: turn.agent_session_id.clone(),
            };
            *agent = context
                .launcher
                .launch(&request)
                .await
                .map_err(|_| EndReason::AgentExited)?;
            deliver(context, agent, turn, &text).await
        }
    }
}

async fn deliver<L: AgentLauncher>(
    context: &SessionContext<L>,
    agent: &mut L::Session,
    turn: &mut Turn,
    text: &str,
) -> Result<(), EndReason> {
    record(
        context,
        &EventKind::UserMessage {
            text: text.to_owned(),
        },
    )?;
    turn.loop_guard.reset();
    agent
        .send_user_message(text)
        .await
        .map_err(|_| EndReason::AgentExited)?;
    if !turn.running {
        turn.running = true;
        context.awake.turn_started();
    }
    Ok(())
}

async fn on_event<L: AgentLauncher>(
    context: &SessionContext<L>,
    agent: &mut L::Session,
    turn: &mut Turn,
    event: EventKind,
) -> Result<(), EndReason> {
    record(context, &event)?;
    match event {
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
        }
        EventKind::ToolStarted {
            tool_use_id,
            tool,
            input,
        } => {
            lock(&context.agent_ids)
                .tool_uses
                .insert(tool_use_id, context.session_id.clone());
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
        EventKind::TurnFinished { .. } => match turn.waiting.pop_front() {
            Some(next) => {
                record(
                    context,
                    &EventKind::MessageDequeued {
                        message_id: next.message_id,
                    },
                )?;
                deliver(context, agent, turn, &next.text).await?;
            }
            None => {
                turn.running = false;
                context.awake.turn_finished();
            }
        },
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
            .decide(
                &session_id,
                approval.tool_use_id.clone(),
                &approval.tool,
                &approval.input,
            )
            .await;
        approval.answer(answer.allow);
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
