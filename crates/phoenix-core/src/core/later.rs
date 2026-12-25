//! Sends the messages written for a later time, and has the runs go on that
//! waited until their account had usage again.

use super::{Core, CoreError, Shared};
use crate::agent::AgentLauncher;
use crate::handoff::started_agent;
use crate::later::{LaterFault, LaterMessages};
use crate::recorder::now_ms;
use crate::session::{Message, lock};
use phoenix_protocol::{
    AgentKind, Delivery, Event, EventKind, LaterMessage, LaterRefusal, LaterReply, LaterRequest,
    QuotaWait,
};

/// From here on nothing of a window is left, in percent.
const WHOLE: f64 = 100.0;
/// How often the CLIs are asked while nobody knows when there is usage again.
const ASK_EVERY_MS: u64 = 15 * 60 * 1000;

/// What a record says its account ran out of, until a turn went well.
fn quota_on(record: &[Event]) -> Option<QuotaWait> {
    record.iter().fold(None, |wait, event| match event.kind {
        EventKind::QuotaReached { resets_at_ms } => Some(QuotaWait {
            since_ms: event.at_ms,
            resets_at_ms,
        }),
        EventKind::TurnFinished {
            is_error: false, ..
        } => None,
        _ => wait,
    })
}

impl Shared {
    /// Remembers for every chat of an agent what one of them has met.
    pub(crate) fn note_quota(&self, agent: AgentKind, event: &EventKind) {
        let mut reached = lock(&self.quota_reached);
        match event {
            EventKind::QuotaReached { resets_at_ms } => {
                let wait = QuotaWait {
                    since_ms: now_ms(),
                    resets_at_ms: *resets_at_ms,
                };
                reached.insert(agent, wait);
            }
            EventKind::TurnFinished {
                is_error: false, ..
            } => {
                reached.remove(&agent);
            }
            _ => {}
        }
    }
}

impl<L: AgentLauncher> Core<L> {
    pub(super) fn later(&self) -> &LaterMessages {
        &self.shared.later
    }

    /// What the user asks of the messages for a later time.
    pub fn later_messages(&self, request: LaterRequest) -> Result<LaterReply, CoreError> {
        let later = self.later();
        let session_id = match &request {
            LaterRequest::Look { session_id } | LaterRequest::Add { session_id, .. } => {
                Ok(session_id.clone())
            }
            LaterRequest::Edit { id, .. }
            | LaterRequest::Cancel { id }
            | LaterRequest::SendNow { id } => later.chat_of(id),
        };
        let session_id = match session_id {
            Ok(session_id) => session_id,
            Err(refusal) => return Ok(LaterReply::Refused { refusal }),
        };
        let done = match request {
            LaterRequest::Look { .. } => Ok(()),
            LaterRequest::Add { text, at_ms, .. } => {
                if self.recorder.events_after(&session_id, 0)?.is_empty() {
                    Err(LaterRefusal::NoSuchChat.into())
                } else {
                    later.add(&session_id, &text, at_ms)
                }
            }
            LaterRequest::Edit { id, text, at_ms } => later.edit(&id, &text, at_ms),
            LaterRequest::Cancel { id } => later.cancel(&id),
            LaterRequest::SendNow { id } => later.send_now(&id),
        };
        match done {
            Ok(()) => Ok(LaterReply::Listing {
                messages: later.of(&session_id),
                quota: self.quota_of(&session_id),
                allowed: later.is_allowed(),
            }),
            Err(LaterFault::Refused(refusal)) => Ok(LaterReply::Refused { refusal }),
            Err(LaterFault::Store(failure)) => Err(failure.into()),
        }
    }

    /// What usage the agent of a chat ran out of and does not have again yet,
    /// as far as its CLI has said.
    fn quota_of(&self, session_id: &str) -> Option<QuotaWait> {
        let record = self.recorder.events_after(session_id, 0).ok()?;
        let agent = started_agent(&record)?;
        let heard = lock(&self.shared.quota_reached).get(&agent).copied();
        let wait = heard.max_by_since(quota_on(&record))?;
        (!self.is_there_again(agent, wait, now_ms())).then_some(wait)
    }

    fn is_there_again(&self, agent: AgentKind, wait: QuotaWait, now_ms: u64) -> bool {
        if wait.resets_at_ms.is_some_and(|at| at <= now_ms) {
            return true;
        }
        let quotas = self.agent_quotas().unwrap_or_default();
        quotas.iter().any(|quota| {
            quota.agent == agent
                && quota.at_ms > wait.since_ms
                && !quota.windows.is_empty()
                && quota
                    .windows
                    .iter()
                    .all(|window| window.utilization.is_some_and(|used| used < WHOLE))
        })
    }

    /// Sends what is due, and has the runs go on that can.
    pub async fn catch_up(&self) -> Result<(), CoreError> {
        self.ask_when_nobody_knows().await?;
        let due = self
            .later()
            .take_due(now_ms(), |session_id| self.quota_of(session_id))?;
        for message in due {
            self.send_later(message).await?;
        }
        let is_back = |agent, wait| self.is_there_again(agent, wait, now_ms());
        for (run_id, session_id) in self.routines().take_waiting(now_ms(), is_back)? {
            let again = Message::with_quota_back();
            if let Err(failure) = self.send(&session_id, again, Delivery::Queue).await {
                let outcome = Self::outcome_of(&failure);
                self.routines().did_not_start(&run_id, outcome)?;
            }
        }
        Ok(())
    }

    async fn send_later(&self, message: LaterMessage) -> Result<(), CoreError> {
        let text = message.text.clone();
        let sent = self.send_message(&message.session_id, text, Delivery::Queue);
        if sent.await.is_err() {
            self.later().was_not_taken(message)?;
        }
        Ok(())
    }

    /// Asks the CLIs how much is used, where one ran out and did not say until
    /// when. That starts no turn.
    async fn ask_when_nobody_knows(&self) -> Result<(), CoreError> {
        if !self.later().waits_blindly() && !self.routines().waits_blindly() {
            return Ok(());
        }
        let now = now_ms();
        {
            let mut asked_ms = lock(&self.shared.quota_asked_ms);
            if now.saturating_sub(*asked_ms) < ASK_EVERY_MS {
                return Ok(());
            }
            *asked_ms = now;
        }
        // Only words the CLIs say depend on it, and none are read here.
        let utc_offset_mins = 0;
        self.ask_quotas(utc_offset_mins).await?;
        Ok(())
    }

    /// When to look again at the latest.
    pub fn next_catch_up(&self) -> Option<u64> {
        let due = [self.later().next_look(), self.routines().next_try()];
        due.into_iter().flatten().min()
    }

    /// Ends when there may be something to send before that.
    pub async fn later_changed(&self) {
        tokio::select! {
            () = self.later().changed() => {}
            () = self.routines().waiting_changed() => {}
        }
    }
}

/// The newer of two.
trait Newer {
    fn max_by_since(self, other: Self) -> Self;
}

impl Newer for Option<QuotaWait> {
    fn max_by_since(self, other: Self) -> Self {
        [self, other]
            .into_iter()
            .flatten()
            .max_by_key(|wait| wait.since_ms)
    }
}
