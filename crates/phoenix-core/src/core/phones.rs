//! Does what a paired phone asks for.
//!
//! Each call is held against what the user lets that phone do now, and
//! against the chats they have picked for it. A turn it begins is held as one
//! another agent asked for: nothing the user has allowed for longer than one
//! call holds in it.

use super::routed::Start;
use super::{Core, CoreError, NewSession};
use crate::agent::AgentLauncher;
use crate::marks::MarkChange;
use crate::phones::Phones;
use crate::session::{BridgeWriter, Message};
use phoenix_permission::{AnswerError, Resolution};
use phoenix_protocol::{
    AgentKind, AgentPermissions, Decision, DecisionSource, Delivery, Event, EventKind,
    OLDEST_PHONE_PROTOCOL_VERSION, PHONE_PROTOCOL_VERSION, PhoneAnswer, PhoneCall, PhoneDenial,
    PhoneNote, PhoneRights, SessionSummary, VaultNoteEntry,
};
use phoenix_vault::{Vault, VaultError};
use std::path::PathBuf;

/// What a phone is told of the computer it has called.
#[derive(Debug, Clone)]
pub struct ThisComputer {
    pub name: String,
    pub addresses: Vec<String>,
}

impl From<CoreError> for PhoneDenial {
    /// The phone is told no more: the reason can name files of the computer.
    fn from(failure: CoreError) -> Self {
        match failure {
            CoreError::UnknownSession => Self::NoSuchChat,
            CoreError::MovingIsOff => Self::MovingIsOff,
            CoreError::ConversationChanged => Self::ChatChanged,
            _ => {
                eprintln!("phoenix: a call of a phone failed: {failure}");
                Self::Failed
            }
        }
    }
}

impl<L: AgentLauncher> Core<L> {
    pub fn phones(&self) -> &Phones {
        &self.phones
    }

    /// Whether the phones hear of it.
    pub fn is_for_phones(&self, event: &Event) -> bool {
        self.phones.shows(&event.session_id)
    }

    /// Does what the phone with `id` asks for. `computer` is what it is told
    /// of this one.
    pub async fn answer_phone(
        &self,
        id: &str,
        computer: &ThisComputer,
        call: PhoneCall,
    ) -> Result<PhoneAnswer, PhoneDenial> {
        let rights = self.phones.rights_of(id).ok_or(PhoneDenial::NotAllowed)?;
        match call {
            PhoneCall::Hello { version, .. } => {
                let answer = welcome(version, computer, rights)?;
                self.phone_hands().heard(id, version);
                Ok(answer)
            }
            PhoneCall::Used { step, outcome } => {
                allowed(rights.used)?;
                self.phone_hands().settle(id, step, outcome);
                Ok(PhoneAnswer::Done)
            }
            PhoneCall::VaultNotes => {
                allowed(rights.reads_vault)?;
                let listing = self.at_vault(|vault| vault.list()).await?;
                let told = |note: VaultNoteEntry| PhoneNote {
                    path: note.path,
                    modified_at_ms: note.modified_at_ms,
                };
                Ok(PhoneAnswer::VaultNotes {
                    notes: listing.notes.into_iter().map(told).collect(),
                })
            }
            PhoneCall::VaultNote { path } => {
                allowed(rights.reads_vault)?;
                let note = self.at_vault(move |vault| vault.read(&path)).await?;
                let note = note.ok_or(PhoneDenial::NoVault)?;
                Ok(PhoneAnswer::VaultNote { text: note.text })
            }
            PhoneCall::Chats => Ok(PhoneAnswer::Chats {
                sessions: self.chats_for_phones()?,
            }),
            PhoneCall::Record {
                session_id,
                after_seq,
            } => {
                self.seen_by_phones(&session_id)?;
                let events = self.events_after(&session_id, after_seq)?;
                Ok(PhoneAnswer::Record { events })
            }
            PhoneCall::Statistics { from_ms } => {
                let (turns, decisions) = self.spending_since(from_ms)?;
                Ok(PhoneAnswer::Statistics { turns, decisions })
            }
            PhoneCall::Write { session_id, text } => {
                let message = self.written_at(id, rights, text)?;
                self.seen_by_phones(&session_id)?;
                self.send(&session_id, message, Delivery::Queue).await?;
                Ok(PhoneAnswer::Done)
            }
            PhoneCall::Begin {
                agent,
                text,
                beside,
                model,
            } => {
                let message = self.written_at(id, rights, text)?;
                let session_id = self.begin_for_phone(agent, model, message, beside).await?;
                Ok(PhoneAnswer::Begun { session_id })
            }
            PhoneCall::Stop { session_id } => {
                allowed(rights.writes)?;
                self.seen_by_phones(&session_id)?;
                self.stop_session(&session_id).await?;
                Ok(PhoneAnswer::Done)
            }
            PhoneCall::Delete { session_id } => {
                allowed(rights.writes)?;
                self.listed_for_phones(&session_id)?;
                self.delete_session(&session_id).await?;
                Ok(PhoneAnswer::Done)
            }
            PhoneCall::Mark {
                session_id,
                title,
                pinned,
            } => {
                allowed(rights.writes)?;
                self.listed_for_phones(&session_id)?;
                let change = MarkChange {
                    title,
                    pinned,
                    ..MarkChange::default()
                };
                self.mark_session(&session_id, change)?;
                Ok(PhoneAnswer::Done)
            }
            PhoneCall::Quotas => Ok(PhoneAnswer::Quotas {
                quotas: self.agent_quotas()?,
            }),
            PhoneCall::AskQuotas { utc_offset_mins } => Ok(PhoneAnswer::Quotas {
                quotas: self.ask_quotas(utc_offset_mins).await?,
            }),
            PhoneCall::Models { agent } => {
                allowed(rights.writes)?;
                let models = self.models(agent).await?;
                Ok(PhoneAnswer::Models { models })
            }
            PhoneCall::ChangeModel {
                session_id,
                model,
                effort,
            } => {
                allowed(rights.writes)?;
                self.listed_for_phones(&session_id)?;
                self.change_model(&session_id, model, effort).await?;
                Ok(PhoneAnswer::Done)
            }
            PhoneCall::PreviewMove { session_id, agent } => {
                allowed(rights.writes)?;
                self.listed_for_phones(&session_id)?;
                let preview = self.preview_move(&session_id, agent)?;
                Ok(PhoneAnswer::MovePreview { preview })
            }
            PhoneCall::Move {
                session_id,
                agent,
                fingerprint,
            } => {
                allowed(rights.writes)?;
                self.listed_for_phones(&session_id)?;
                let as_from_phone = |message: &mut Message| self.mark_as_from(id, message);
                let show = |new: &str| {
                    let _ = self.phones.show(new, true);
                };
                let session_id = self
                    .move_as(&session_id, agent, &fingerprint, as_from_phone, show)
                    .await?;
                Ok(PhoneAnswer::Begun { session_id })
            }
            PhoneCall::AnswerPermission {
                session_id,
                request_id,
                fingerprint,
                allow,
            } => {
                self.asked_in(rights, &session_id, &request_id)?;
                let resolution = Resolution {
                    decision: if allow {
                        Decision::AllowOnce
                    } else {
                        Decision::Deny
                    },
                    source: DecisionSource::Phone,
                };
                self.shared
                    .approvals
                    .answer(&request_id, &fingerprint, resolution)
                    .map_err(answered)?;
                Ok(PhoneAnswer::Done)
            }
            PhoneCall::AnswerQuestion {
                session_id,
                request_id,
                fingerprint,
                answers,
            } => {
                self.asked_in(rights, &session_id, &request_id)?;
                self.answer_question(&request_id, &fingerprint, answers)
                    .map_err(answered)?;
                Ok(PhoneAnswer::Done)
            }
            PhoneCall::AnswerPlan {
                session_id,
                request_id,
                fingerprint,
                approve,
            } => {
                self.asked_in(rights, &session_id, &request_id)?;
                self.answer_plan(&request_id, &fingerprint, approve)
                    .map_err(answered)?;
                Ok(PhoneAnswer::Done)
            }
        }
    }

    /// The notes are files, so work on them runs beside the line.
    async fn at_vault<T: Send + 'static>(
        &self,
        work: impl FnOnce(&Vault) -> Result<T, VaultError> + Send + 'static,
    ) -> Result<T, PhoneDenial> {
        let vault = self.vault().open().map_err(|_| PhoneDenial::NoVault)?;
        let done = tokio::task::spawn_blocking(move || work(&vault)).await;
        done.map_err(|_| PhoneDenial::Failed)?
            .map_err(|_| PhoneDenial::NoVault)
    }

    fn chats_for_phones(&self) -> Result<Vec<SessionSummary>, CoreError> {
        let mut sessions = self.sessions()?;
        sessions.retain(|session| !session.removed && self.phones.shows(&session.session_id));
        Ok(sessions)
    }

    fn seen_by_phones(&self, session_id: &str) -> Result<(), PhoneDenial> {
        if self.phones.shows(session_id) {
            Ok(())
        } else {
            Err(PhoneDenial::NoSuchChat)
        }
    }

    /// Whether the card with `request_id` stands in a chat the phone sees: an
    /// id alone says nothing of where it belongs.
    fn asked_in(
        &self,
        rights: PhoneRights,
        session_id: &str,
        request_id: &str,
    ) -> Result<(), PhoneDenial> {
        allowed(rights.answers)?;
        self.seen_by_phones(session_id)?;
        let record = self.events_after(session_id, 0)?;
        let stands = record.iter().rev().any(|event| match &event.kind {
            EventKind::PermissionRequested { request_id: id, .. }
            | EventKind::QuestionAsked { request_id: id, .. }
            | EventKind::PlanProposed { request_id: id, .. } => id == request_id,
            _ => false,
        });
        if stands {
            Ok(())
        } else {
            Err(PhoneDenial::NotWaiting)
        }
    }

    fn written_at(
        &self,
        id: &str,
        rights: PhoneRights,
        text: String,
    ) -> Result<Message, PhoneDenial> {
        allowed(rights.writes && !text.trim().is_empty())?;
        let mut message = Message::from_user(text);
        self.mark_as_from(id, &mut message);
        Ok(message)
    }

    /// Nothing the user has allowed for longer than one call holds in the turn
    /// it begins.
    fn mark_as_from(&self, id: &str, message: &mut Message) {
        message.limit = Some(AgentPermissions::ALL);
        message.by_bridge = Some(Box::new(BridgeWriter {
            id: id.to_owned(),
            name: self.phones.name_of(id).unwrap_or_default(),
            is_held: true,
            by_phone: true,
        }));
    }

    async fn begin_for_phone(
        &self,
        agent: AgentKind,
        model: Option<String>,
        message: Message,
        beside: Option<String>,
    ) -> Result<String, PhoneDenial> {
        let folder = match beside {
            Some(beside) => Some(self.folder_seen_by_phones(&beside)?),
            None => None,
        };
        let new = |cwd| NewSession {
            agent,
            cwd,
            prompt: String::new(),
            model: model.clone(),
            definition_id: None,
        };
        // Before the first word of it is told, so that the phone hears it.
        let show = |session_id: &str| {
            let _ = self.phones.show(session_id, true);
            Ok(())
        };
        let session_id = match folder {
            Some(folder) => {
                self.start_with(Start::from(new(folder)), message, show)
                    .await?
            }
            None => {
                let begin = async |start| self.start_with(start, message, show).await;
                let start = Start::from(new(PathBuf::new()));
                self.in_a_scratch_folder(start, begin).await?
            }
        };
        Ok(session_id)
    }

    /// The chat as the phone's list has it. What is changed for good has to be
    /// one the user sees there.
    fn listed_for_phones(&self, session_id: &str) -> Result<SessionSummary, PhoneDenial> {
        self.chats_for_phones()?
            .into_iter()
            .find(|session| session.session_id == session_id)
            .ok_or(PhoneDenial::NoSuchChat)
    }

    fn folder_seen_by_phones(&self, session_id: &str) -> Result<PathBuf, PhoneDenial> {
        let session = self.listed_for_phones(session_id)?;
        // The folder of a chat without a project is that chat's alone.
        if session.scratch {
            return Err(PhoneDenial::NoSuchChat);
        }
        Ok(PathBuf::from(session.cwd))
    }
}

/// Somebody was faster, or the card shown is not the one that waits.
fn answered(_: AnswerError) -> PhoneDenial {
    PhoneDenial::NotWaiting
}

fn allowed(is_allowed: bool) -> Result<(), PhoneDenial> {
    if is_allowed {
        Ok(())
    } else {
        Err(PhoneDenial::NotAllowed)
    }
}

fn welcome(
    version: u32,
    computer: &ThisComputer,
    rights: PhoneRights,
) -> Result<PhoneAnswer, PhoneDenial> {
    if version < OLDEST_PHONE_PROTOCOL_VERSION {
        return Err(PhoneDenial::PhoneTooOld);
    }
    if version > PHONE_PROTOCOL_VERSION {
        return Err(PhoneDenial::ComputerTooOld);
    }
    Ok(PhoneAnswer::Welcome {
        computer: computer.name.clone(),
        rights,
        addresses: computer.addresses.clone(),
    })
}
