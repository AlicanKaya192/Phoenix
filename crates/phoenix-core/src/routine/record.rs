//! What the record of a session says of the run it is.

use phoenix_protocol::{EndReason, Event, EventKind, QuotaWait, RunOutcome, RunQuestion};
use serde_json::Value;

/// What a call names, in the order in which it says the most.
const TELLING_FIELDS: &[&str] = &[
    "command",
    "file_path",
    "notebook_path",
    "path",
    "url",
    "query",
    "pattern",
];

/// Which run of which routine a session is.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Mark {
    pub routine_id: String,
    pub limit_micro_usd: Option<u64>,
}

pub(crate) fn mark_of(record: &[Event]) -> Option<Mark> {
    record.iter().find_map(|event| match &event.kind {
        EventKind::RunByRoutine {
            routine_id,
            spending_limit_micro_usd,
            ..
        } => Some(Mark {
            routine_id: routine_id.clone(),
            limit_micro_usd: *spending_limit_micro_usd,
        }),
        _ => None,
    })
}

/// What an agent said it has spent.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub(crate) struct Spent {
    micro_usd: u64,
    was_told: bool,
    /// It named no price for something it did.
    is_lost: bool,
}

impl Spent {
    pub fn add(&mut self, event: &EventKind) {
        let EventKind::TokensSpent { models, .. } = event else {
            return;
        };
        self.was_told = true;
        for model in models {
            match model.cost_micro_usd {
                Some(cost) => self.micro_usd = self.micro_usd.saturating_add(cost),
                None => self.is_lost = true,
            }
        }
    }

    /// Whether nothing more may be spent.
    pub fn is_up(self, limit_micro_usd: u64) -> bool {
        self.is_lost || self.micro_usd >= limit_micro_usd
    }

    pub fn left_of(self, limit_micro_usd: u64) -> u64 {
        limit_micro_usd.saturating_sub(self.micro_usd)
    }

    fn known(self) -> Option<u64> {
        (self.was_told && !self.is_lost).then_some(self.micro_usd)
    }
}

/// Where a run stands.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Standing {
    pub outcome: RunOutcome,
    pub spent_micro_usd: Option<u64>,
    pub question: Option<RunQuestion>,
    pub quota: Option<QuotaWait>,
}

/// The run is over with the first turn, or with the session if that comes
/// first; what the user says there afterwards is no part of it. One whose
/// account had no usage left goes on with the next turn, and its agent may be
/// gone until then.
pub(crate) fn standing(record: &[Event], limit_micro_usd: impl Into<Option<u64>>) -> Standing {
    let limit_micro_usd = limit_micro_usd.into();
    let is_up = |spent: Spent| limit_micro_usd.is_some_and(|limit| spent.is_up(limit));
    let mut spent = Spent::default();
    let mut waits: Vec<(String, Option<RunQuestion>)> = Vec::new();
    let mut is_cut_off = false;
    let mut over = None;
    let mut reached = None;
    let mut quota = None;
    for event in record {
        spent.add(&event.kind);
        match &event.kind {
            EventKind::PermissionRequested {
                request_id,
                fingerprint,
                tool,
                input,
                ..
            } if !fingerprint.is_empty() => {
                let question = RunQuestion {
                    request_id: request_id.clone(),
                    fingerprint: fingerprint.clone(),
                    tool: tool.clone(),
                    about: named_in(input),
                };
                waits.push((request_id.clone(), Some(question)));
            }
            EventKind::QuestionAsked { request_id, .. }
            | EventKind::SecretRequested { request_id, .. } => {
                waits.push((request_id.clone(), None));
            }
            EventKind::PermissionResolved { request_id, .. }
            | EventKind::QuestionAnswered { request_id, .. }
            | EventKind::SecretResolved { request_id, .. } => {
                waits.retain(|(waiting, _)| waiting != request_id);
            }
            // Its agent is not needed until there is usage again.
            EventKind::SessionEnded { .. } | EventKind::AgentLost { .. } if quota.is_some() => {}
            EventKind::AgentLost { interrupted } => {
                waits.clear();
                is_cut_off = !interrupted.is_empty();
            }
            EventKind::InterruptedSettled { .. } => is_cut_off = false,
            EventKind::QuotaReached { resets_at_ms } => {
                reached = Some(QuotaWait {
                    since_ms: event.at_ms,
                    resets_at_ms: *resets_at_ms,
                });
            }
            EventKind::UserMessage { .. } | EventKind::TurnContinued => quota = None,
            EventKind::TurnFinished { is_error: true, .. }
                if reached.is_some() && !is_up(spent) =>
            {
                waits.clear();
                quota = reached.take();
            }
            EventKind::TurnFinished { is_error, .. } => {
                over = Some(match is_error {
                    false => RunOutcome::Finished,
                    true if is_up(spent) => stopped_for(spent),
                    true => RunOutcome::Failed,
                });
            }
            EventKind::SessionEnded { reason } => {
                over = Some(match reason {
                    EndReason::SpendingLimit => stopped_for(spent),
                    EndReason::Stopped => RunOutcome::Stopped,
                    _ => RunOutcome::Failed,
                });
            }
            _ => {}
        }
        if over.is_some() {
            break;
        }
    }
    let question = waits.into_iter().next_back();
    let outcome = over.unwrap_or(if quota.is_some() {
        RunOutcome::WaitsForQuota
    } else if question.is_some() || is_cut_off {
        RunOutcome::NeedsUser
    } else {
        RunOutcome::Running
    });
    Standing {
        outcome,
        spent_micro_usd: spent.known(),
        question: question
            .and_then(|(_, question)| question)
            .filter(|_| outcome == RunOutcome::NeedsUser),
        quota: quota.filter(|_| outcome == RunOutcome::WaitsForQuota),
    }
}

fn stopped_for(spent: Spent) -> RunOutcome {
    if spent.is_lost {
        RunOutcome::SpendingLost
    } else {
        RunOutcome::OverLimit
    }
}

fn named_in(input: &Value) -> Option<String> {
    TELLING_FIELDS
        .iter()
        .find_map(|field| input[*field].as_str())
        .map(str::to_owned)
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_protocol::{Decision, DecisionSource, ModelSpend, Risk, TurnTiming};
    use serde_json::json;

    const LIMIT: u64 = 1_000_000;

    fn asked(id: &str, fingerprint: &str) -> EventKind {
        EventKind::PermissionRequested {
            request_id: id.to_owned(),
            fingerprint: fingerprint.to_owned(),
            tool_use_id: None,
            tool: "Bash".to_owned(),
            input: json!({ "command": "git push", "description": "gönder" }),
            risk: Risk::Normal,
            session_scope: None,
            project_scope: None,
        }
    }

    fn answered(id: &str) -> EventKind {
        EventKind::PermissionResolved {
            request_id: id.to_owned(),
            decision: Decision::AllowOnce,
            source: DecisionSource::Desktop,
        }
    }

    fn cost(micro_usd: Option<u64>) -> EventKind {
        EventKind::TokensSpent {
            models: vec![ModelSpend {
                model: "m".to_owned(),
                input_tokens: 1,
                cache_read_tokens: 0,
                cache_write_tokens: 0,
                output_tokens: 1,
                cost_micro_usd: micro_usd,
            }],
            timing: TurnTiming::default(),
        }
    }

    fn finished(is_error: bool) -> EventKind {
        EventKind::TurnFinished {
            is_error,
            context: None,
        }
    }

    fn ended(reason: EndReason) -> EventKind {
        EventKind::SessionEnded { reason }
    }

    fn record(kinds: &[EventKind]) -> Vec<Event> {
        kinds
            .iter()
            .zip(1..)
            .map(|(kind, seq)| Event {
                seq,
                session_id: "s".to_owned(),
                at_ms: seq,
                kind: kind.clone(),
            })
            .collect()
    }

    fn after(kinds: &[EventKind]) -> Standing {
        standing(&record(kinds), LIMIT)
    }

    #[test]
    fn run_waits_for_the_user_while_a_card_is_open() {
        assert_eq!(after(&[]).outcome, RunOutcome::Running);
        // Settled by a rule; nobody is asked.
        let by_rule = after(&[asked("a", "")]);
        assert_eq!(by_rule.outcome, RunOutcome::Running);

        let waiting = after(&[asked("a", "iz")]);
        assert_eq!(waiting.outcome, RunOutcome::NeedsUser);
        let question = waiting.question.expect("it is told");
        assert_eq!(question.about.as_deref(), Some("git push"));
        assert_eq!(question.fingerprint, "iz");

        let on = after(&[asked("a", "iz"), answered("a")]);
        assert_eq!((on.outcome, on.question), (RunOutcome::Running, None));
    }

    #[test]
    fn calls_that_were_cut_off_wait_for_the_user_too() {
        let lost = EventKind::AgentLost {
            interrupted: vec!["t".to_owned()],
        };
        let waiting = after(&[asked("a", "iz"), lost.clone()]);
        assert_eq!(waiting.outcome, RunOutcome::NeedsUser);
        assert_eq!(waiting.question, None, "that card is gone");
        let settled = EventKind::InterruptedSettled { again: true };
        assert_eq!(after(&[lost, settled]).outcome, RunOutcome::Running);
    }

    #[test]
    fn first_turn_ends_the_run_and_nothing_after_it_counts() {
        let run = after(&[
            cost(Some(300)),
            finished(false),
            cost(Some(LIMIT)),
            finished(true),
        ]);
        assert_eq!(run.outcome, RunOutcome::Finished);
        assert_eq!(run.spent_micro_usd, Some(300));
        let stopped = after(&[ended(EndReason::Stopped)]);
        assert_eq!(stopped.outcome, RunOutcome::Stopped);
        assert_eq!(after(&[finished(true)]).outcome, RunOutcome::Failed);
        assert_eq!(
            after(&[ended(EndReason::AgentExited)]).outcome,
            RunOutcome::Failed
        );
    }

    #[test]
    fn run_that_was_stopped_for_its_cost_says_so() {
        let over = after(&[cost(Some(LIMIT)), ended(EndReason::SpendingLimit)]);
        assert_eq!(over.outcome, RunOutcome::OverLimit);
        assert_eq!(over.spent_micro_usd, Some(LIMIT));
        // The agent's program stopped by itself at the limit it was given.
        let by_itself = after(&[cost(Some(LIMIT)), finished(true)]);
        assert_eq!(by_itself.outcome, RunOutcome::OverLimit);
        let lost = after(&[cost(None), ended(EndReason::SpendingLimit)]);
        assert_eq!(lost.outcome, RunOutcome::SpendingLost);
        assert_eq!(lost.spent_micro_usd, None);
    }

    #[test]
    fn without_a_limit_neither_a_cost_nor_a_missing_price_stops_a_run() {
        let ends = |events: &[EventKind]| standing(&record(events), None).outcome;
        let dear = [cost(Some(u64::MAX)), finished(true)];
        assert_eq!(ends(&dear), RunOutcome::Failed, "for its own reason");
        assert_eq!(ends(&[cost(None), finished(false)]), RunOutcome::Finished);
    }

    #[test]
    fn what_was_never_told_is_not_nought() {
        assert_eq!(after(&[finished(false)]).spent_micro_usd, None);
        assert_eq!(after(&[cost(Some(0))]).spent_micro_usd, Some(0));
    }

    fn reached(resets_at_ms: Option<u64>) -> EventKind {
        EventKind::QuotaReached { resets_at_ms }
    }

    #[test]
    fn run_without_usage_waits_until_the_next_turn_whatever_became_of_its_agent() {
        let dry = [cost(Some(5)), reached(Some(900)), finished(true)];
        let waits = after(&dry);
        assert_eq!(waits.outcome, RunOutcome::WaitsForQuota);
        let quota = waits.quota.expect("it is told");
        assert_eq!((quota.since_ms, quota.resets_at_ms), (2, Some(900)));

        let gone = [&dry[..], &[ended(EndReason::Stopped)]].concat();
        assert_eq!(after(&gone).outcome, RunOutcome::WaitsForQuota);

        let again = [&gone[..], &[EventKind::TurnContinued]].concat();
        assert_eq!(after(&again).outcome, RunOutcome::Running);
        assert_eq!(after(&again).quota, None);
        let well = [&again[..], &[finished(false)]].concat();
        assert_eq!(after(&well).outcome, RunOutcome::Finished);
        // What fails for another reason has failed.
        let failed = [&again[..], &[finished(true)]].concat();
        assert_eq!(after(&failed).outcome, RunOutcome::Failed);
    }

    #[test]
    fn run_that_may_spend_no_more_does_not_wait_for_usage() {
        let over = after(&[cost(Some(LIMIT)), reached(None), finished(true)]);
        assert_eq!(over.outcome, RunOutcome::OverLimit);
        assert_eq!(over.quota, None);
    }
}
