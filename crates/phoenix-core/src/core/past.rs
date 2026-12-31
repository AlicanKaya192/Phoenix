//! Chats of other programs that go on in Phoenix. One is copied into the
//! record once; where it was held it stays as it is.

use super::{AgentLauncher, Core, CoreError};
use crate::session::new_id;
use phoenix_platform::make_scratch_folder;
use phoenix_protocol::{AgentKind, ChatSource, EventKind, PastEvent};
use std::collections::HashSet;
use std::path::PathBuf;

/// The most characters of what a tool gave. Whole files stand in there.
const OUTPUT_LIMIT: usize = 4_000;

/// A chat as it was where the user had it.
#[derive(Debug, Clone)]
pub struct PastChat {
    pub source: ChatSource,
    pub agent: AgentKind,
    /// The id it has there.
    pub id: String,
    pub title: String,
    pub folder: Option<PathBuf>,
    /// The agent's own program has it still, and goes on with it by its id.
    /// Any other is told what was said.
    pub is_with_agent: bool,
    /// Oldest first.
    pub talk: Vec<PastEvent>,
}

impl<L: AgentLauncher> Core<L> {
    /// Makes a chat of Phoenix's of it and gives its id.
    pub fn take_over(&self, chat: PastChat) -> Result<String, CoreError> {
        self.shared.check_provider(chat.agent)?;
        let session_id = new_id();
        let folder = match chat.folder {
            Some(folder) if chat.is_with_agent || folder.is_dir() => folder,
            _ => make_scratch_folder(&self.scratch_base, &session_id)
                .map_err(CoreError::NoScratchFolder)?,
        };
        let began = chat.talk.first().map_or(0, |event| event.at_ms);
        let agent_session_id = chat.is_with_agent.then(|| chat.id.clone());
        let mut past = vec![
            (
                began,
                EventKind::ChatTakenOver {
                    source: chat.source,
                    chat_id: chat.id,
                    title: chat.title,
                },
            ),
            (
                began,
                EventKind::SessionStarted {
                    agent: chat.agent,
                    agent_session_id,
                    model: None,
                    cli_version: None,
                    cwd: folder.to_string_lossy().into_owned(),
                },
            ),
        ];
        let turn_over = EventKind::TurnFinished {
            is_error: false,
            context: None,
        };
        let mut last = None;
        for PastEvent { at_ms, kind } in chat.talk {
            // The files do not say where a turn ended; it did before the
            // user's next message.
            if let (EventKind::UserMessage { .. }, Some(before)) = (&kind, last) {
                past.push((before, turn_over.clone()));
            }
            last = Some(at_ms);
            past.push((at_ms, clipped(kind)));
        }
        past.push((last.unwrap_or(began), turn_over));
        self.recorder.record_past(&session_id, &past)?;
        Ok(session_id)
    }

    /// The ids the agents' own programs have for chats that are in Phoenix.
    pub fn ids_of_agents(&self) -> Result<HashSet<String>, CoreError> {
        Ok(self.recorder.ids_of_agents()?)
    }
}

fn clipped(kind: EventKind) -> EventKind {
    match kind {
        EventKind::ToolFinished {
            tool_use_id,
            is_error,
            output,
        } if output.len() > OUTPUT_LIMIT => EventKind::ToolFinished {
            tool_use_id,
            is_error,
            output: output.chars().take(OUTPUT_LIMIT).chain(['…']).collect(),
        },
        other => other,
    }
}
