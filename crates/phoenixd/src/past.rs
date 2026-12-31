//! The chats the user had in other programs: showing them, and letting them
//! go on in Phoenix.

use crate::service::{CoreService, core_error, error, history_unreadable};
use phoenix_adapter_claude::ClaudeHistory;
use phoenix_core::{AgentLauncher, CoreError, PastChat};
use phoenix_past::{AntigravityHistory, CodexHistory, PastError, chats_in_export, millis_of};
use phoenix_protocol::{
    AgentHistoryEntry, AgentKind, ChatSource, ErrorCode, EventKind, ExportProblem,
    ExportedChatEntry, PastEvent, ResponseBody, RpcError,
};
use phoenix_store::mask_secrets;
use std::collections::HashSet;
use std::path::PathBuf;
use std::sync::Arc;

/// Where Codex and Antigravity keep the user's chats.
#[derive(Debug, Clone)]
pub struct OtherPrograms {
    codex: CodexHistory,
    antigravity: AntigravityHistory,
}

impl OtherPrograms {
    /// The folders these programs have in the user's home: `.codex` and
    /// `.gemini`.
    pub fn new(codex: PathBuf, gemini: PathBuf) -> Self {
        Self {
            codex: CodexHistory::new(codex),
            antigravity: AntigravityHistory::new(gemini),
        }
    }

    /// One that cannot be read hides none of the others.
    fn list(&self) -> Vec<AgentHistoryEntry> {
        let codex = self.codex.list().unwrap_or_default();
        let antigravity = self.antigravity.list().unwrap_or_default();
        codex.into_iter().chain(antigravity).collect()
    }
}

/// All there is to read chats from.
#[derive(Clone)]
struct Shelf {
    claude: Arc<ClaudeHistory>,
    others: Option<Arc<OtherPrograms>>,
}

impl Shelf {
    fn list(&self, agent: AgentKind) -> Vec<AgentHistoryEntry> {
        let others = self.others.as_deref();
        match agent {
            AgentKind::Claude => self.claude.list().unwrap_or_default(),
            AgentKind::Codex => others
                .and_then(|others| others.codex.list().ok())
                .unwrap_or_default(),
            AgentKind::Gemini => others
                .and_then(|others| others.antigravity.list().ok())
                .unwrap_or_default(),
            AgentKind::Local | AgentKind::Plugin => Vec::new(),
        }
    }

    /// `None` for a chat that is not there or cannot be read.
    fn read(&self, entry: &AgentHistoryEntry) -> Option<PastChat> {
        let id = entry.agent_session_id.as_str();
        let others = self.others.as_deref();
        let (source, talk) = match entry.agent {
            AgentKind::Claude => (ChatSource::ClaudeCode, self.claude_talk(entry)?),
            AgentKind::Codex => (ChatSource::Codex, others?.codex.read(id).ok()?),
            AgentKind::Gemini => (ChatSource::Antigravity, others?.antigravity.read(id).ok()?),
            AgentKind::Local | AgentKind::Plugin => return None,
        };
        Some(PastChat {
            source,
            agent: entry.agent,
            id: id.to_owned(),
            title: entry.title.clone(),
            folder: Some(PathBuf::from(&entry.cwd)).filter(|folder| folder.is_absolute()),
            // The CLI Phoenix starts does not know the conversations of the
            // Antigravity app.
            is_with_agent: entry.agent != AgentKind::Gemini,
            talk,
        })
    }

    fn claude_talk(&self, entry: &AgentHistoryEntry) -> Option<Vec<PastEvent>> {
        let lines = self
            .claude
            .read_line_by_line(&entry.agent_session_id)
            .ok()?;
        let mut last = None;
        let talk = lines.into_iter().map(|(at, kind)| {
            last = at.as_deref().and_then(millis_of).or(last);
            PastEvent {
                at_ms: last.unwrap_or(entry.last_active_ms),
                kind,
            }
        });
        Some(talk.collect())
    }
}

impl<L: AgentLauncher> CoreService<L> {
    fn shelf(&self) -> Shelf {
        Shelf {
            claude: Arc::clone(&self.claude_history),
            others: self.others.clone(),
        }
    }

    /// The sessions of the agents' own programs, with anything secret-shaped
    /// in their titles hidden: the window shows what the store would have
    /// masked.
    pub(crate) async fn list_agent_history(&self) -> Result<ResponseBody, RpcError> {
        let (claude, others) = (Arc::clone(&self.claude_history), self.others.clone());
        let mut entries = tokio::task::spawn_blocking(move || {
            let mut entries = claude.list()?;
            entries.extend(others.iter().flat_map(|others| others.list()));
            Ok::<_, std::io::Error>(entries)
        })
        .await
        .map_err(|_| history_unreadable())?
        .map_err(|_| history_unreadable())?;
        entries.sort_by_key(|entry| std::cmp::Reverse(entry.last_active_ms));
        let listed = self.core.listed_agent_sessions().map_err(core_error)?;
        let known = self.core.ids_of_agents().map_err(core_error)?;
        for entry in &mut entries {
            entry.title = mask_secrets(&entry.title).into_owned();
            entry.in_list = listed.contains(&entry.agent_session_id);
            entry.taken_over = known.contains(&entry.agent_session_id);
        }
        Ok(ResponseBody::AgentHistory { entries })
    }

    pub(crate) async fn take_over(
        &self,
        agent: AgentKind,
        ids: Vec<String>,
    ) -> Result<ResponseBody, RpcError> {
        let (core, shelf) = (Arc::clone(&self.core), self.shelf());
        tokio::task::spawn_blocking(move || {
            let known = core.ids_of_agents()?;
            let wanted: HashSet<String> =
                ids.into_iter().filter(|id| !known.contains(id)).collect();
            let mut session_ids = Vec::new();
            for entry in shelf.list(agent) {
                if !wanted.contains(&entry.agent_session_id) {
                    continue;
                }
                if let Some(chat) = shelf.read(&entry).filter(is_worth_it) {
                    session_ids.push(core.take_over(chat)?);
                    // Until now it could only be read.
                    core.remove_listed_agent_session(&entry.agent_session_id)?;
                }
            }
            Ok(taken_over(session_ids, wanted.len()))
        })
        .await
        .map_err(|_| history_unreadable())?
        .map_err(core_error)
    }

    pub(crate) async fn list_chat_export(&self, folder: String) -> Result<ResponseBody, RpcError> {
        let known = self.core.ids_of_agents().map_err(core_error)?;
        tokio::task::spawn_blocking(move || match chats_in_export(&PathBuf::from(folder)) {
            Ok(chats) => ResponseBody::ChatExport {
                chats: chats
                    .into_iter()
                    .map(|chat| ExportedChatEntry {
                        source: chat.source,
                        agent: chat.agent,
                        title: mask_secrets(&chat.title).into_owned(),
                        last_active_ms: chat.last_active_ms,
                        messages: u32::try_from(chat.talk.len()).unwrap_or(u32::MAX),
                        taken_over: known.contains(&chat.id),
                        id: chat.id,
                    })
                    .collect(),
                problem: None,
            },
            Err(why) => ResponseBody::ChatExport {
                chats: Vec::new(),
                problem: Some(match why {
                    PastError::NoExport | PastError::NotFound => ExportProblem::NoChats,
                    PastError::TooLarge => ExportProblem::TooLarge,
                    PastError::Io(_) | PastError::Database(_) => ExportProblem::Unreadable,
                }),
            },
        })
        .await
        .map_err(|_| error(ErrorCode::Internal, "the export could not be read"))
    }

    pub(crate) async fn take_over_export(
        &self,
        folder: String,
        ids: Vec<String>,
    ) -> Result<ResponseBody, RpcError> {
        let core = Arc::clone(&self.core);
        tokio::task::spawn_blocking(move || {
            let known = core.ids_of_agents()?;
            let wanted: HashSet<String> =
                ids.into_iter().filter(|id| !known.contains(id)).collect();
            let mut session_ids = Vec::new();
            for chat in chats_in_export(&PathBuf::from(folder)).unwrap_or_default() {
                if wanted.contains(&chat.id) {
                    session_ids.push(core.take_over(PastChat {
                        source: chat.source,
                        agent: chat.agent,
                        id: chat.id,
                        title: chat.title,
                        folder: None,
                        is_with_agent: false,
                        talk: chat.talk,
                    })?);
                }
            }
            Ok::<_, CoreError>(taken_over(session_ids, wanted.len()))
        })
        .await
        .map_err(|_| error(ErrorCode::Internal, "the export could not be read"))?
        .map_err(core_error)
    }
}

/// One in which nobody said anything is no chat.
fn is_worth_it(chat: &PastChat) -> bool {
    chat.talk
        .iter()
        .any(|event| matches!(event.kind, EventKind::UserMessage { .. }))
}

fn taken_over(session_ids: Vec<String>, wanted: usize) -> ResponseBody {
    let left_out = wanted.saturating_sub(session_ids.len());
    ResponseBody::ChatsTakenOver {
        session_ids,
        left_out: u32::try_from(left_out).unwrap_or(u32::MAX),
    }
}
