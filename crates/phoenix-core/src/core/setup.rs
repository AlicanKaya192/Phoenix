//! What an agent shows the user to set Phoenix up: agents of theirs, and the
//! skills at an address on GitHub. Only the user's answer changes anything.

use super::{Core, Shared, store_definitions};
use crate::agent::AgentLauncher;
use crate::agent_suggestion::{SuggestedAgent, is_taken};
use crate::library::{Shelves, SkillAnswer, SkillHub, SourceCard, SuggestionError};
use crate::session::{lock, new_id};
use phoenix_protocol::{
    AgentAdding, AgentChoice, AgentDefinition, AgentKind, Event, EventKind, NetworkAccess,
    RefusedSkill, RoomAuthor,
};
use phoenix_store::StoreError;
use serde_json::Value;
use std::sync::Arc;

const NO_SESSION: &str = "Refused: no such running session.";
const INTERRUPTED: &str = "Phoenix could not show the suggestion.";

impl Shared {
    /// Whether an agent that starts now is given the tools for this. A thread
    /// is not: another agent gave it its work. No setting opens them: they are
    /// for what the user asks for, and their answer is still to come.
    pub(crate) fn sets_up(&self, agent: AgentKind, is_a_thread: bool) -> bool {
        !is_a_thread && agent.takes_tools() && self.skills.is_some()
    }

    /// Why the session may show nothing of the kind now.
    fn why_no_setup(&self, session_id: &str) -> Option<&'static str> {
        if self.is_unwatched(session_id) {
            return Some("Refused: nobody watches this run.");
        }
        let record = self.recorder.events_after(session_id, 0);
        if !record.is_ok_and(|record| !is_an_agents_turn(&record)) {
            return Some(
                "Refused: another agent gave you this turn, and only the user has Phoenix set up.",
            );
        }
        None
    }

    /// One call of the tool that shows an agent, from the session's own agent.
    pub(crate) async fn suggest_agent(
        self: &Arc<Self>,
        session_id: &str,
        input: &Value,
    ) -> SkillAnswer {
        let (shared, session_id, input) = (Arc::clone(self), session_id.to_owned(), input.clone());
        tokio::task::spawn_blocking(move || match shared.why_no_setup(&session_id) {
            Some(why) => SkillAnswer::refused(why),
            None => {
                let agents = shared.definitions();
                shared.new_agents.propose(&session_id, &input, &agents)
            }
        })
        .await
        .unwrap_or_else(|_| SkillAnswer::refused(INTERRUPTED))
    }

    /// One call of the tool that shows the skills at an address, from the
    /// session's own agent. The agent does not wait for the network.
    pub(crate) async fn suggest_skills_from(
        self: &Arc<Self>,
        session_id: &str,
        input: &Value,
    ) -> SkillAnswer {
        let network = self.limits.network();
        if self.hub.is_none() || network == NetworkAccess::Off {
            return SkillAnswer::refused("Not shown: Phoenix may not look for skills on GitHub.");
        }
        let (shared, id, input) = (Arc::clone(self), session_id.to_owned(), input.clone());
        let proposed = tokio::task::spawn_blocking(move || match shared.why_no_setup(&id) {
            Some(why) => (SkillAnswer::refused(why), None),
            None => {
                let always_asks = network == NetworkAccess::Ask;
                shared.skill_sources.propose(&id, &input, always_asks)
            }
        });
        let Ok((answer, card)) = proposed.await else {
            return SkillAnswer::refused(INTERRUPTED);
        };
        if let Some(card) = card {
            let (shared, id) = (Arc::clone(self), session_id.to_owned());
            tokio::task::spawn_blocking(move || {
                if let Err(failure) = shared.look_at_source(&id, &card) {
                    eprintln!("phoenix: the skills of an address are not shown: {failure}");
                }
            });
        }
        answer
    }

    fn look_at_source(&self, session_id: &str, card: &SourceCard) -> Result<(), SuggestionError> {
        let shelves = self.shelves().ok_or(SuggestionError::Closed)?;
        let SourceCard {
            suggestion_id,
            fingerprint,
        } = card;
        self.skill_sources
            .look(session_id, suggestion_id, fingerprint, shelves)
    }

    /// `None` where Phoenix has no skills of its own, and while the policy
    /// file keeps it off the network.
    fn shelves(&self) -> Option<Shelves<'_>> {
        if self.limits.network() == NetworkAccess::Off {
            return None;
        }
        Some(Shelves {
            hub: self.hub.as_deref()?,
            own: self.skills.as_deref()?,
        })
    }

    /// Puts an agent the user said yes to on their list, with what stood on
    /// its card then; no running session is touched.
    fn add_agent(&self, agent: SuggestedAgent) -> Result<AgentAdding, StoreError> {
        let mut agents = lock(&self.definitions);
        if is_taken(&agent.name, &agents) {
            return Ok(AgentAdding::Taken);
        }
        let mut with_it = agents.clone();
        with_it.push(AgentDefinition {
            id: new_id(),
            name: agent.name,
            role: agent.role,
            permissions: agent.permissions,
            role_id: None,
            runs_on: agent.runs_on,
            effort: agent.effort,
            character: None,
        });
        store_definitions(&self.recorder, &with_it)?;
        *agents = with_it;
        Ok(AgentAdding::Added)
    }
}

/// Whether another agent began the turn the record ends in.
fn is_an_agents_turn(record: &[Event]) -> bool {
    let began = record.iter().rev().find_map(|event| match &event.kind {
        EventKind::UserMessage { .. } => Some(None),
        EventKind::HandoffDelivered { handoff_id } => Some(Some(handoff_id)),
        _ => None,
    });
    let Some(Some(delivered)) = began else {
        return false;
    };
    record.iter().any(|event| match &event.kind {
        EventKind::ThreadOf { handoff_id, .. } | EventKind::ThreadAnswered { handoff_id, .. } => {
            handoff_id == delivered
        }
        EventKind::RoomReceived {
            handoff_id, from, ..
        } => handoff_id == delivered && !matches!(from, RoomAuthor::User),
        _ => false,
    })
}

impl<L: AgentLauncher> Core<L> {
    /// Shows the skills of an address through `hub`. Called before any
    /// session starts.
    pub fn with_skill_hub(mut self, hub: Arc<SkillHub>) -> Self {
        self.shared_before_start().hub = Some(hub);
        self
    }

    /// Shows the user an agent, from the helper that has `key`.
    pub async fn suggest_agent(&self, key: &str, input: &Value) -> SkillAnswer {
        match self.shared.plans.session_of(key) {
            Some(session_id) => self.shared.suggest_agent(&session_id, input).await,
            None => SkillAnswer::refused(NO_SESSION),
        }
    }

    /// Shows the user the skills at an address, from the helper that has
    /// `key`.
    pub async fn suggest_skills_from(&self, key: &str, input: &Value) -> SkillAnswer {
        match self.shared.plans.session_of(key) {
            Some(session_id) => self.shared.suggest_skills_from(&session_id, input).await,
            None => SkillAnswer::refused(NO_SESSION),
        }
    }

    /// Adds the agent the user saw, with what they chose for it on the card,
    /// or puts it aside; `None` for the latter.
    pub fn answer_agent_suggestion(
        &self,
        session_id: &str,
        suggestion_id: &str,
        fingerprint: &str,
        add: bool,
        choice: Option<AgentChoice>,
    ) -> Result<Option<AgentAdding>, SuggestionError> {
        let shared = &self.shared;
        let add = add.then_some(|agent: SuggestedAgent| shared.add_agent(agent.with(choice)));
        shared
            .new_agents
            .answer(session_id, suggestion_id, fingerprint, add)
    }

    /// Goes to the address on a card because the user said so there. Takes as
    /// long as the network does.
    pub fn look_at_skill_source(
        &self,
        session_id: &str,
        suggestion_id: String,
        fingerprint: String,
    ) -> Result<(), SuggestionError> {
        let card = SourceCard {
            suggestion_id,
            fingerprint,
        };
        self.shared.look_at_source(session_id, &card)
    }

    /// Adds the skills the user picked on a card, or closes it when `ids` is
    /// empty; gives those that could not be added.
    pub fn answer_skill_source(
        &self,
        session_id: &str,
        suggestion_id: &str,
        fingerprint: &str,
        ids: &[String],
    ) -> Result<Vec<RefusedSkill>, SuggestionError> {
        let shelves = self.shared.shelves();
        if shelves.is_none() && !ids.is_empty() {
            return Err(SuggestionError::Closed);
        }
        let sources = &self.shared.skill_sources;
        sources.answer(session_id, suggestion_id, fingerprint, ids, shelves)
    }
}
