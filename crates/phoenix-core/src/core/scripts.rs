//! What a script of this computer is told through the local API.

use super::{Core, CoreError};
use crate::agent::AgentLauncher;
use phoenix_protocol::{ApiMessage, ApiSession, ApiSessionState, ApiSpeaker, Event, EventKind};
use std::cmp::Reverse;
use std::collections::HashSet;

/// How much one answer holds; the rest is asked for with the next.
const MESSAGES_AT_ONCE: usize = 200;

/// What is said of a session is one page of it.
#[derive(Debug, PartialEq, Eq)]
pub struct ApiMessages {
    pub messages: Vec<ApiMessage>,
    /// More has been said after the last of them.
    pub more: bool,
}

impl<L: AgentLauncher> Core<L> {
    /// The listed sessions and how each stands, the one that did something
    /// last first.
    pub fn api_sessions(&self) -> Result<Vec<ApiSession>, CoreError> {
        let in_a_turn: HashSet<String> = self.recorder.sessions_in_a_turn()?.into_iter().collect();
        let mut sessions: Vec<ApiSession> = self
            .sessions()?
            .into_iter()
            .filter(|session| !session.removed)
            .map(|session| ApiSession {
                state: if !session.running {
                    ApiSessionState::Closed
                } else if self.shared.cards_of(&session.session_id).0 {
                    ApiSessionState::WaitingForYou
                } else if in_a_turn.contains(&session.session_id) {
                    ApiSessionState::Working
                } else {
                    ApiSessionState::Idle
                },
                id: session.session_id,
                title: session.title,
                agent: session.agent,
                folder: session.cwd,
                started_at_ms: session.started_at_ms,
                last_event_at_ms: session.last_event_at_ms,
            })
            .collect();
        sessions.sort_by_key(|session| Reverse(session.last_event_at_ms));
        Ok(sessions)
    }

    /// What was said in a listed session after `after`; `None` for one that
    /// is not on the list.
    pub fn api_messages(
        &self,
        session_id: &str,
        after: u64,
    ) -> Result<Option<ApiMessages>, CoreError> {
        let is_listed = self
            .sessions()?
            .iter()
            .any(|session| session.session_id == session_id && !session.removed);
        if !is_listed {
            return Ok(None);
        }
        let mut said = self
            .events_after(session_id, after)?
            .into_iter()
            .filter_map(message);
        let messages: Vec<ApiMessage> = said.by_ref().take(MESSAGES_AT_ONCE).collect();
        Ok(Some(ApiMessages {
            messages,
            more: said.next().is_some(),
        }))
    }
}

fn message(event: Event) -> Option<ApiMessage> {
    let (from, text) = match event.kind {
        EventKind::UserMessage { text } => (ApiSpeaker::User, text),
        EventKind::AssistantText { text } => (ApiSpeaker::Agent, text),
        _ => return None,
    };
    Some(ApiMessage {
        seq: event.seq,
        at_ms: event.at_ms,
        from,
        text,
    })
}
