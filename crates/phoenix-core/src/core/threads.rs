//! The threads of the running sessions: who may start one, and how what it
//! came to gets back.

use super::{Core, CoreError, Shared, chosen_definition, chosen_effort};
use crate::agent::{AgentLauncher, LaunchRequest};
use crate::handoff;
use crate::routing::Standing;
use crate::session::{lock, new_id};
use crate::spoken;
use crate::threads::{self, Piece, Report, ThreadAnswer, ThreadCall};
use phoenix_protocol::{
    CodexAccess, Delivery, Event, EventKind, MOST_THREADS, SpokenChat, ThreadOutcome, ThreadTool,
};
use serde_json::Value;
use tokio::sync::oneshot;

const NOT_NOW: &str = "Phoenix cannot start a thread now.";

impl Shared {
    pub(crate) async fn use_thread(
        &self,
        session_id: &str,
        tool: ThreadTool,
        input: &Value,
    ) -> ThreadAnswer {
        match tool {
            ThreadTool::Read => self.read_threads(session_id),
            ThreadTool::Start => self.ask_for_thread(session_id, input).await,
        }
    }

    async fn ask_for_thread(&self, session_id: &str, input: &Value) -> ThreadAnswer {
        // Its thread would be held by more than the routine's rules.
        if self.is_unwatched(session_id) {
            return ThreadAnswer::refused("Refused: a run nobody watches starts no threads.");
        }
        // In a turn an agent of the room gave, the chat may do less than its
        // thread could.
        if self.turn_limit(session_id).is_some() {
            return ThreadAnswer::refused(
                "Refused: another agent gave you this turn, and only the user's own work may be \
                 given to threads.",
            );
        }
        let piece = match Piece::from_input(input) {
            Ok(piece) => piece,
            Err(reason) => return ThreadAnswer::refused(reason),
        };
        let (answer, started) = oneshot::channel();
        let call = ThreadCall::Start {
            session_id: session_id.to_owned(),
            piece,
            answer,
        };
        if self.thread_calls.send(call).is_err() {
            return ThreadAnswer::refused(NOT_NOW);
        }
        started
            .await
            .unwrap_or_else(|_| ThreadAnswer::refused(NOT_NOW))
    }

    fn read_threads(&self, session_id: &str) -> ThreadAnswer {
        let Ok(record) = self.recorder.events_after(session_id, 0) else {
            return ThreadAnswer::refused("Phoenix could not read the threads.");
        };
        let told: Vec<String> = threads::started_in(&record)
            .into_iter()
            .map(|(thread, title)| {
                let record = self.recorder.events_after(thread, 0).unwrap_or_default();
                threads::told(title, &record)
            })
            .collect();
        if told.is_empty() {
            return ThreadAnswer::done("This chat has no threads.");
        }
        ThreadAnswer::done(told.join("\n\n"))
    }

    /// Has the core look whether a thread has something to tell its chat.
    pub(crate) fn thread_turn_over(&self, session_id: &str) {
        // Without the core nobody is left to be told.
        let _ = self.thread_calls.send(ThreadCall::TurnOver {
            session_id: session_id.to_owned(),
        });
    }
}

impl<L: AgentLauncher> Core<L> {
    /// Serves one of the thread tools for the session `key` stands for.
    pub async fn use_thread(&self, key: &str, tool: ThreadTool, input: &Value) -> ThreadAnswer {
        match self.shared.plans.session_of(key) {
            Some(session_id) => self.shared.use_thread(&session_id, tool, input).await,
            None => ThreadAnswer::refused("Refused: no such running session."),
        }
    }

    /// Starts the threads the agents ask for and takes their answers back,
    /// for as long as the core lives. One at a time, so two calls at once
    /// cannot start more than there may be.
    pub async fn tend_threads(&self) {
        let Some(mut calls) = lock(&self.thread_calls).take() else {
            return;
        };
        while let Some(call) = calls.recv().await {
            match call {
                ThreadCall::Start {
                    session_id,
                    piece,
                    answer,
                } => {
                    let started = self.start_thread(&session_id, &piece).await;
                    let _ = answer.send(started.unwrap_or_else(|error| {
                        ThreadAnswer::refused(format!("The thread could not start: {error}"))
                    }));
                }
                ThreadCall::TurnOver { session_id } => {
                    if let Err(error) = self.tell_chat_of(&session_id).await {
                        eprintln!("phoenixd: a thread's answer was not told: {error}");
                    }
                }
            }
        }
    }

    async fn start_thread(
        &self,
        session_id: &str,
        piece: &Piece,
    ) -> Result<ThreadAnswer, CoreError> {
        let record = self.recorder.events_after(session_id, 0)?;
        if threads::parent_of(&record).is_some() {
            return Ok(ThreadAnswer::refused(
                "Refused: a thread starts no threads of its own.",
            ));
        }
        if !threads::may_start(&record) {
            return Ok(ThreadAnswer::refused(format!(
                "Refused: {MOST_THREADS} threads were started since the user last wrote, which is \
                 as many as there may be. Do the rest yourself or say what is left."
            )));
        }
        let agent = handoff::started_agent(&record).ok_or(CoreError::UnknownSession)?;
        let thread_session_id = new_id();
        let handoff_id = new_id();
        let request = LaunchRequest {
            compact_at: None,
            note: None,
            // What the user said aloud may be done without asking is the same
            // work here.
            spoken: spoken::of(&record).map(|spoken| SpokenChat {
                goes_ahead: spoken.goes_ahead,
                asks_nothing: spoken.asks_nothing,
                ..SpokenChat::default()
            }),
            agent,
            session_id: thread_session_id.clone(),
            cwd: handoff::folder(&record).ok_or(CoreError::UnknownSession)?,
            resume: None,
            fork: None,
            model: Standing::from_record(&record, agent).runs.model,
            effort: chosen_effort(&record),
            instructions: None,
            codex: CodexAccess::default(),
            // What an agent in a container starts gets no further than it.
            contained: self.shared.contained_like(agent, &record)?,
            local: None,
            plugin: None,
            vault: None,
            plan_key: None,
            memory_key: None,
            room_key: None,
            computer_key: None,
            browser_key: None,
            suggest_skills: false,
            sets_up: false,
            starts_threads: false,
            uses_phone: false,
            unwatched: None,
            tool_servers: Vec::new(),
        };
        let message = piece.message(&handoff_id);
        self.launch_session(request, chosen_definition(&record), message, || {
            self.shared
                .plans
                .pass_on(session_id, &thread_session_id, true)?;
            self.recorder
                .record(&thread_session_id, &piece.begun(session_id, &handoff_id))?;
            let started = EventKind::ThreadStarted {
                thread_session_id: thread_session_id.clone(),
                title: piece.title.clone(),
            };
            self.recorder.record(session_id, &started)?;
            Ok(())
        })
        .await?;
        Ok(ThreadAnswer::done(format!(
            "The thread \"{}\" is at work. Its answer reaches you as a message; do not wait.",
            piece.title
        )))
    }

    /// Hands the answer of a thread to the chat it came from, once.
    async fn tell_chat_of(&self, thread_session_id: &str) -> Result<(), CoreError> {
        let record = self.recorder.events_after(thread_session_id, 0)?;
        let Some(parent) = threads::parent_of(&record) else {
            return Ok(());
        };
        let parent_record = self.recorder.events_after(parent, 0)?;
        // The user has deleted it.
        if parent_record.is_empty() {
            return Ok(());
        }
        let Some(report) = Report::from_record(thread_session_id, &record, &parent_record) else {
            return Ok(());
        };
        self.recorder.record(parent, &report.received())?;
        // What the user stopped, or took off the list, sets nothing going.
        if report.outcome == ThreadOutcome::Stopped || lock(&self.removed).contains(parent) {
            return Ok(());
        }
        let sent = self.send(parent, report.message(), Delivery::Queue).await;
        if sent.is_err() {
            let handoff_id = report.id;
            // The failure is told either way.
            let _ = self
                .recorder
                .record(parent, &EventKind::HandoffFailed { handoff_id });
        }
        sent.map(|_| ())
    }

    /// Whether a session is a thread of another chat.
    pub fn is_thread(&self, session_id: &str) -> bool {
        self.recorder
            .events_after(session_id, 0)
            .is_ok_and(|record| threads::parent_of(&record).is_some())
    }

    /// The threads of a chat, for what is done to the chat to be done to
    /// them.
    pub(super) fn threads_of(&self, record: &[Event]) -> Vec<String> {
        threads::started_in(record)
            .into_iter()
            .map(|(thread, _)| thread.to_owned())
            .collect()
    }
}
