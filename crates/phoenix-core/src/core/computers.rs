//! How an agent's call of the tool for other programs comes to be done.

use super::{Core, Shared};
use crate::agent::AgentLauncher;
use crate::computer::{ComputerAnswer, Computers, Desktop, OpenPrograms, Pointed};
use crate::session::{Command, lock};
use phoenix_permission::{COMPUTER_TOOL, Policy, ToolCall};
use phoenix_protocol::{AgentKind, COMPUTER_TOLD, ComputerUse, EventKind};
use phoenix_store::mask_secrets;
use serde_json::Value;
use std::sync::{Arc, Weak};

const TURNED_OFF: &str = "Refused: the user has working in other programs off.";

impl Shared {
    /// Whether an agent that starts now is given the tool. One without a
    /// project is as well: its folder holds its file tools, and here the user
    /// says yes to each program.
    fn has_computer(&self, agent: AgentKind) -> bool {
        self.computers.is_offered()
            && self.computer_use() != ComputerUse::Off
            && agent != AgentKind::Local
    }

    /// Whether only the user's setting keeps the tool from an agent.
    pub(crate) fn computer_is_off(&self, agent: AgentKind) -> bool {
        self.computers.is_offered()
            && self.computer_use() == ComputerUse::Off
            && agent != AgentKind::Local
    }

    /// The way to the tool for an agent that is about to start.
    pub(crate) fn computer_key(&self, agent: AgentKind, session_id: &str) -> Option<String> {
        self.has_computer(agent)
            .then(|| self.computers.new_key(session_id))
    }

    /// The instructions with a word about the tool for one that has it. A
    /// thread of Codex that goes on has what it was given at its start.
    pub(crate) fn with_computer_told(
        &self,
        instructions: Option<String>,
        agent: AgentKind,
        goes_on: bool,
    ) -> Option<String> {
        if !self.has_computer(agent) || (goes_on && agent == AgentKind::Codex) {
            return instructions;
        }
        let given = instructions.map(|given| format!("{given}\n\n"));
        Some(given.unwrap_or_default() + COMPUTER_TOLD)
    }

    /// Whether an agent that was started with the tool, or without it, has to
    /// start again for what the user wants now. A thread of Codex takes tools
    /// only when it begins, so that would not help it.
    pub(crate) fn computer_changed(&self, agent: AgentKind, had_it: bool) -> bool {
        agent != AgentKind::Codex && self.has_computer(agent) != had_it
    }

    fn computer_use(&self) -> ComputerUse {
        self.settings().computer
    }

    /// What the step would do as the screen is now.
    pub(super) fn with_computer(
        &self,
        policy: Policy,
        session_id: &str,
        call: ToolCall<'_>,
    ) -> Policy {
        // Nothing is asked of the screen for a call that is refused anyway.
        if call.tool != COMPUTER_TOOL || policy.for_an_agent {
            return policy;
        }
        self.computers.keep_open(self.settings().opened);
        let computer = self
            .computers
            .gate(session_id, call.input, self.computer_use());
        Policy { computer, ..policy }
    }

    /// One call of the tool, from the session's own agent. It was decided on
    /// before where a hook asked; one that comes without is decided on here.
    pub(crate) async fn use_computer(&self, session_id: &str, input: &Value) -> ComputerAnswer {
        if !self.computers.take_pass(session_id, input) {
            let answer = self.decide(session_id, None, COMPUTER_TOOL, input).await;
            if !answer.allow {
                self.computers.forget_step(session_id, input);
                return ComputerAnswer::refused(answer.message);
            }
        }
        if self.computer_use() == ComputerUse::Off {
            return ComputerAnswer::refused(TURNED_OFF);
        }
        let before = self.computers.open_to(session_id);
        let (computers, id, step) = (
            Arc::clone(&self.computers),
            session_id.to_owned(),
            input.clone(),
        );
        let answer = tokio::task::spawn_blocking(move || computers.serve(&id, &step))
            .await
            .unwrap_or_else(|_| ComputerAnswer::refused("Refused: the step broke off."));
        self.tell_opened(session_id, &before);
        if let Some(Pointed { place, text }) = &answer.pointed {
            let pointed = EventKind::ComputerPointed {
                left: place.left,
                top: place.top,
                width: place.width,
                height: place.height,
                text: mask_secrets(text).into_owned(),
            };
            self.recorder.pass_by(session_id, pointed);
        }
        answer
    }

    /// Closes every program to the chat; what waits for an answer is refused
    /// once it is given.
    pub(crate) fn close_computer(&self, session_id: &str) {
        let before = self.computers.open_to(session_id);
        self.computers.close(session_id);
        self.tell_opened(session_id, &before);
    }

    fn tell_opened(&self, session_id: &str, before: &OpenPrograms) {
        let open = self.computers.open_to(session_id);
        if open == *before {
            return;
        }
        let itself = self.itself.get().cloned();
        let stop_key = self.computers.hold_stop_key(move || {
            if let Some(shared) = itself.as_ref().and_then(Weak::upgrade) {
                shared.stop_at_the_computer();
            }
        });
        // The chat then shows an older state; what is open is not decided by it.
        let told = EventKind::ComputerApps {
            apps: open.apps,
            stop_key,
            only_shown: open.only_shown,
        };
        let _ = self.recorder.record(session_id, &told);
    }

    /// The user pressed the key for it. An agent that only lost its programs
    /// would ask for them again, so its work stops with them.
    fn stop_at_the_computer(&self) {
        for session_id in self.computers.chats() {
            if !self.computers.open_to(&session_id).apps.is_empty() {
                let commands = lock(&self.sessions)
                    .get(&session_id)
                    .map(|entry| entry.commands.clone());
                // One that is over already has nothing to stop.
                if let Some(commands) = commands {
                    let _ = commands.try_send(Command::Stop);
                }
            }
            self.close_computer(&session_id);
        }
    }

    /// The user turned it off; no chat keeps a program.
    pub(super) fn close_computers_if_off(&self) {
        if self.computer_use() != ComputerUse::Off {
            return;
        }
        for session_id in self.computers.chats() {
            self.close_computer(&session_id);
        }
    }
}

impl<L: AgentLauncher> Core<L> {
    /// Works in `desktop` instead of this computer's own; `None` offers the
    /// tool to nobody. Only for tests.
    pub fn working_in(mut self, desktop: Option<Arc<dyn Desktop>>) -> Self {
        Arc::get_mut(&mut self.shared)
            .expect("the desktop is set before any session starts")
            .computers = Arc::new(Computers::new(desktop));
        self
    }

    /// One call of the tool, through the helper.
    pub async fn use_computer(&self, key: &str, input: &Value) -> ComputerAnswer {
        match self.shared.computers.session_of(key) {
            Some(session_id) => self.shared.use_computer(&session_id, input).await,
            None => ComputerAnswer::refused("Refused: Phoenix does not know this session."),
        }
    }

    /// The user's "stop" beside the programs a chat has open.
    pub fn close_computer(&self, session_id: &str) {
        self.shared.close_computer(session_id);
    }

    /// Whether agents can work in other programs on this system at all.
    pub fn can_use_computer(&self) -> bool {
        self.shared.computers.is_offered()
    }
}
