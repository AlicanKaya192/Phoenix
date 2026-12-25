//! Requests that are waiting for a person: permission questions, and
//! requests for a secret.
//!
//! A request is settled exactly once: by the first answer that names both
//! its id and the fingerprint of what was shown, or by the timeout. Every
//! way of not getting a valid answer ends in a denial.

use phoenix_protocol::{Decision, DecisionSource};
use serde_json::Value;
use std::collections::HashMap;
use std::hash::{BuildHasher, RandomState};
use std::sync::{Mutex, MutexGuard};
use std::time::Duration;
use tokio::sync::oneshot;

/// How long a request waits before it is denied.
pub const ANSWER_TIMEOUT: Duration = Duration::from_secs(5 * 60);
/// The same in a run nobody watches: what is asked in the night is answered
/// the day after.
pub const UNWATCHED_ANSWER_TIMEOUT: Duration = Duration::from_secs(20 * 60 * 60);
const REQUEST_ID_BYTES: usize = 16;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Resolution {
    pub decision: Decision,
    pub source: DecisionSource,
}

impl Resolution {
    const fn denied_by(source: DecisionSource) -> Self {
        Self {
            decision: Decision::Deny,
            source,
        }
    }
}

#[derive(Debug, thiserror::Error, PartialEq, Eq)]
pub enum AnswerError {
    /// Never asked, already answered, or timed out.
    #[error("no permission request with this id is waiting")]
    NotWaiting,
    /// The answer was given for something other than what is waiting; the
    /// request stays open.
    #[error("the answer does not match what the request asked for")]
    FingerprintMismatch,
}

/// A request that has been opened and is waiting for its answer `A`.
#[derive(Debug)]
pub struct Ticket<A = Resolution> {
    pub request_id: String,
    /// Identifies the tool call the request is about; an answer must echo it.
    pub fingerprint: String,
    answer: oneshot::Receiver<A>,
}

/// Why a request ended without an answer.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Unanswered {
    TimedOut,
    /// The asker went away.
    Dropped,
}

struct Waiting<A> {
    fingerprint: String,
    answer: oneshot::Sender<A>,
}

pub struct Approvals<A = Resolution> {
    waiting: Mutex<HashMap<String, Waiting<A>>>,
    /// Keyed per process, so a fingerprint cannot be computed from outside.
    fingerprint_key: RandomState,
    timeout: Duration,
}

impl<A> Default for Approvals<A> {
    fn default() -> Self {
        Self::with_timeout(ANSWER_TIMEOUT)
    }
}

impl<A> Approvals<A> {
    pub fn with_timeout(timeout: Duration) -> Self {
        Self {
            waiting: Mutex::new(HashMap::new()),
            fingerprint_key: RandomState::new(),
            timeout,
        }
    }

    /// Registers a request for one tool call.
    pub fn open(&self, tool: &str, input: &Value) -> Ticket<A> {
        let (sender, receiver) = oneshot::channel();
        let request_id = new_request_id();
        let fingerprint = format!(
            "{:016x}",
            self.fingerprint_key.hash_one((tool, input.to_string()))
        );
        self.lock().insert(
            request_id.clone(),
            Waiting {
                fingerprint: fingerprint.clone(),
                answer: sender,
            },
        );
        Ticket {
            request_id,
            fingerprint,
            answer: receiver,
        }
    }

    /// Settles a waiting request. Only the first valid answer counts; a
    /// later one finds nothing waiting.
    pub fn answer(
        &self,
        request_id: &str,
        fingerprint: &str,
        resolution: A,
    ) -> Result<(), AnswerError> {
        let mut waiting = self.lock();
        let request = waiting.get(request_id).ok_or(AnswerError::NotWaiting)?;
        if request.fingerprint != fingerprint {
            return Err(AnswerError::FingerprintMismatch);
        }
        let request = waiting.remove(request_id).expect("request was just found");
        // The asker may have gone away; the request is settled either way.
        let _ = request.answer.send(resolution);
        Ok(())
    }

    /// Waits for the answer to `ticket`, or says why none came.
    pub async fn wait(&self, ticket: Ticket<A>) -> Result<A, Unanswered> {
        self.wait_within(self.timeout, ticket).await
    }

    /// The same with another limit.
    pub async fn wait_within(&self, timeout: Duration, ticket: Ticket<A>) -> Result<A, Unanswered> {
        match tokio::time::timeout(timeout, ticket.answer).await {
            Ok(Ok(answer)) => Ok(answer),
            Ok(Err(_)) => Err(Unanswered::Dropped),
            Err(_) => {
                self.lock().remove(&ticket.request_id);
                Err(Unanswered::TimedOut)
            }
        }
    }

    /// Waits for as long as it takes, for a request nothing stands still for.
    /// Whoever stops waiting withdraws it.
    pub async fn wait_on(&self, ticket: Ticket<A>) -> Option<A> {
        ticket.answer.await.ok()
    }

    /// The request is no longer open; an answer finds nothing waiting.
    pub fn withdraw(&self, request_id: &str) {
        self.lock().remove(request_id);
    }

    fn lock(&self) -> MutexGuard<'_, HashMap<String, Waiting<A>>> {
        self.waiting
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }
}

impl Approvals<Resolution> {
    /// Waits for the answer to a permission question. No answer in time, or
    /// a broker that went away, is a denial.
    pub async fn resolution(&self, ticket: Ticket) -> Resolution {
        self.resolution_within(self.timeout, ticket).await
    }

    /// The same with another limit.
    pub async fn resolution_within(&self, timeout: Duration, ticket: Ticket) -> Resolution {
        match self.wait_within(timeout, ticket).await {
            Ok(resolution) => resolution,
            Err(Unanswered::Dropped) => Resolution::denied_by(DecisionSource::Error),
            Err(Unanswered::TimedOut) => Resolution::denied_by(DecisionSource::Timeout),
        }
    }
}

fn new_request_id() -> String {
    let mut bytes = [0u8; REQUEST_ID_BYTES];
    getrandom::fill(&mut bytes).expect("the operating system provides random bytes");
    bytes.iter().map(|byte| format!("{byte:02x}")).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    const ALLOWED: Resolution = Resolution {
        decision: Decision::AllowOnce,
        source: DecisionSource::Desktop,
    };

    fn open(approvals: &Approvals, command: &str) -> Ticket {
        approvals.open("Bash", &json!({ "command": command }))
    }

    #[tokio::test]
    async fn first_answer_settles_the_request() {
        let approvals = Approvals::default();
        let ticket = open(&approvals, "cargo test");

        approvals
            .answer(&ticket.request_id, &ticket.fingerprint, ALLOWED)
            .expect("the request is waiting");

        assert_eq!(approvals.resolution(ticket).await, ALLOWED);
    }

    #[tokio::test(start_paused = true)]
    async fn request_nothing_stands_still_for_waits_until_it_is_answered_or_withdrawn() {
        let approvals = Approvals::default();
        let (first, second) = (open(&approvals, "a"), open(&approvals, "b"));
        let (id, fingerprint) = (first.request_id.clone(), first.fingerprint.clone());
        let late = async {
            tokio::time::sleep(ANSWER_TIMEOUT * 100).await;
            approvals.answer(&id, &fingerprint, ALLOWED)
        };

        let (answer, answered) = tokio::join!(approvals.wait_on(first), late);

        assert_eq!((answer, answered), (Some(ALLOWED), Ok(())));
        approvals.withdraw(&second.request_id);
        assert_eq!(
            approvals.answer(&second.request_id, &second.fingerprint, ALLOWED),
            Err(AnswerError::NotWaiting)
        );
    }

    #[tokio::test]
    async fn second_answer_to_the_same_request_is_rejected() {
        let approvals = Approvals::default();
        let ticket = open(&approvals, "cargo test");
        let (id, fingerprint) = (ticket.request_id.clone(), ticket.fingerprint.clone());
        approvals
            .answer(
                &id,
                &fingerprint,
                Resolution::denied_by(DecisionSource::Desktop),
            )
            .expect("first answer counts");

        let second = approvals.answer(&id, &fingerprint, ALLOWED);

        assert_eq!(second, Err(AnswerError::NotWaiting));
        assert_eq!(approvals.resolution(ticket).await.decision, Decision::Deny);
    }

    #[tokio::test]
    async fn answer_for_a_different_command_is_rejected_and_the_request_stays_open() {
        let approvals = Approvals::default();
        let harmless = open(&approvals, "ls");
        let dangerous = open(&approvals, "rm -rf .");

        let swapped = approvals.answer(&dangerous.request_id, &harmless.fingerprint, ALLOWED);

        assert_eq!(swapped, Err(AnswerError::FingerprintMismatch));
        approvals
            .answer(
                &dangerous.request_id,
                &dangerous.fingerprint,
                Resolution::denied_by(DecisionSource::Desktop),
            )
            .expect("the request is still waiting");
    }

    #[tokio::test]
    async fn answer_to_an_unknown_request_is_rejected() {
        let approvals = Approvals::default();
        assert_eq!(
            approvals.answer("yok", "0000", ALLOWED),
            Err(AnswerError::NotWaiting)
        );
    }

    #[tokio::test(start_paused = true)]
    async fn request_without_an_answer_is_denied_after_five_minutes() {
        let approvals = Approvals::default();
        let ticket = open(&approvals, "cargo test");
        let (id, fingerprint) = (ticket.request_id.clone(), ticket.fingerprint.clone());

        let started = tokio::time::Instant::now();
        let resolution = approvals.resolution(ticket).await;

        assert_eq!(started.elapsed(), ANSWER_TIMEOUT);
        assert_eq!(resolution, Resolution::denied_by(DecisionSource::Timeout));
        assert_eq!(
            approvals.answer(&id, &fingerprint, ALLOWED),
            Err(AnswerError::NotWaiting)
        );
    }

    #[tokio::test]
    async fn request_is_denied_when_the_broker_goes_away() {
        let approvals = Approvals::default();
        let ticket = open(&approvals, "cargo test");
        approvals.lock().clear();

        assert_eq!(
            approvals.resolution(ticket).await,
            Resolution::denied_by(DecisionSource::Error)
        );
    }

    #[tokio::test]
    async fn request_ids_are_unique_and_fingerprints_follow_the_content() {
        let approvals = Approvals::default();
        let first = open(&approvals, "ls");
        let same_content = open(&approvals, "ls");
        let other_content = open(&approvals, "ls -la");

        assert_ne!(first.request_id, same_content.request_id);
        assert_eq!(first.fingerprint, same_content.fingerprint);
        assert_ne!(first.fingerprint, other_content.fingerprint);
    }
}
