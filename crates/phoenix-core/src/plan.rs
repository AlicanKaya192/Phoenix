//! The plan a user may want to see before an agent changes anything: whether
//! a session needs one, what its agent proposed and what the user approved.
//!
//! All of it is worked out from the session's record, while it runs and
//! after a restart alike, so no approval holds that is not on record.

use crate::guidelines::{is_invisible, revealed, single_spaced};
use crate::recorder::Recorder;
use crate::session::{lock, new_id};
use phoenix_permission::{
    AnswerError, Approvals, PlanGate, Ticket, Unanswered, names_the_whole_project,
};
use phoenix_protocol::{
    DecisionSource, Event, EventKind, LONGEST_PLAN_PATH, LONGEST_PLAN_TEXT, MOST_PLAN_PATHS,
    MOST_PLAN_STEPS, PlanLine, PlanMark, PlanTool,
};
use phoenix_store::{StoreError, mask_secrets};
use serde_json::{Value, json};
use std::borrow::Cow;
use std::collections::HashMap;
use std::collections::hash_map::Entry;
use std::path::Path;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

/// Work that was handed on more often than this goes by no plan any more.
const LONGEST_CHAIN: usize = 32;

/// An answer that was given before the call it is for is not kept for longer.
const ANSWER_KEPT: Duration = Duration::from_secs(60);

const NOT_WANTED: &str = "The user has not asked for a plan in this session. Go on without one.";
const NOT_READABLE: &str = "Refused: Phoenix could not read or record the plan.";
const NOTHING_APPROVED: &str =
    "No plan is approved, so no step can be done. Propose one with propose_plan.";
/// What an agent hears when a call is refused for want of a plan.
pub(crate) const PLAN_FIRST: &str = "Refused: the user wants a plan first, and none is approved. \
    Nothing was run. Show the plan with Phoenix's propose_plan tool and wait for the answer; until \
    then you may only read.";
pub(crate) const NOT_IN_PLAN: &str = "Refused: no unfinished step of the approved plan names this \
    file. Nothing was written. If the plan has to change, propose the whole plan again with \
    propose_plan.";

/// Goes to the agent before a message while no plan is approved. Codex hears
/// no reason when a call is declined, so it has to know beforehand.
const ASKED_FOR: &str = "[Phoenix] The user wants a plan first in this session, and none is \
    approved. Every call that changes something is refused until they approve one. Read what you \
    need, show the plan with Phoenix's propose_plan tool and wait for the answer. The user's \
    message:";

/// What a tool for the plan says to the agent.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PlanReply {
    pub done: bool,
    pub text: String,
}

impl PlanReply {
    fn done(text: String) -> Self {
        Self { done: true, text }
    }

    pub(crate) fn refused(text: &str) -> Self {
        Self {
            done: false,
            text: text.to_owned(),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct Step {
    text: String,
    paths: Vec<String>,
    finished: bool,
}

struct Proposal {
    request_id: String,
    steps: Vec<Step>,
    approved: bool,
}

/// How a card was settled.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Answer {
    Approved,
    Declined,
    /// By Phoenix: another plan took its place, the user wants none any
    /// more, or the session is over.
    Withdrawn,
}

/// One session's plan, as its record tells it.
#[derive(Default)]
struct State {
    /// The user wants a plan first.
    on: bool,
    /// Whose plan it works by while its agent has proposed none.
    follows: Option<String>,
    proposal: Option<Proposal>,
    /// The steps approved last before the present proposal.
    before: Option<Vec<Step>>,
    /// The card that waits in this process, by its request and fingerprint;
    /// no part of the record.
    card: Option<(String, String)>,
}

impl State {
    fn from_record(record: &[Event]) -> Self {
        let mut state = Self::default();
        for event in record {
            state.apply(&event.kind);
        }
        state
    }

    fn apply(&mut self, kind: &EventKind) {
        match kind {
            EventKind::PlanGateChanged { on, follows } => {
                *self = Self {
                    on: *on,
                    follows: follows.clone().filter(|_| *on),
                    ..Self::default()
                };
            }
            EventKind::PlanProposed {
                request_id, lines, ..
            } => {
                if let Some(approved) = self.proposal.take().filter(|earlier| earlier.approved) {
                    self.before = Some(approved.steps);
                }
                self.proposal = Some(Proposal {
                    request_id: request_id.clone(),
                    steps: steps_of(lines),
                    approved: false,
                });
            }
            EventKind::PlanResolved {
                request_id,
                approved: true,
                digest: Some(digest),
                ..
            } => {
                if let Some(proposal) = self.proposed(request_id)
                    && *digest == digest_of(&proposal.steps)
                {
                    proposal.approved = true;
                }
            }
            EventKind::PlanStepFinished { request_id, step } => {
                if let Some(proposal) = self.proposed(request_id).filter(|it| it.approved)
                    && let Some(step) = nth(&mut proposal.steps, u64::from(*step))
                {
                    step.finished = true;
                }
            }
            _ => {}
        }
    }

    fn proposed(&mut self, request_id: &str) -> Option<&mut Proposal> {
        self.proposal
            .as_mut()
            .filter(|proposal| proposal.request_id == request_id)
    }

    /// What a new plan is held against: the steps approved last.
    fn approved_last(&self) -> Option<&[Step]> {
        match &self.proposal {
            Some(proposal) if proposal.approved => Some(&proposal.steps),
            _ => self.before.as_deref(),
        }
    }
}

/// The step an agent calls `number`, counted from one.
fn nth(steps: &mut [Step], number: u64) -> Option<&mut Step> {
    let at = usize::try_from(number).ok()?.checked_sub(1)?;
    steps.get_mut(at)
}

fn steps_of(lines: &[PlanLine]) -> Vec<Step> {
    lines
        .iter()
        .filter(|line| line.mark != PlanMark::Removed)
        .map(|line| Step {
            text: line.text.clone(),
            paths: line.paths.clone(),
            finished: line.mark == PlanMark::Finished,
        })
        .collect()
}

/// The steps themselves, written out in their order: no other plan can have
/// the same.
fn digest_of(steps: &[Step]) -> String {
    let steps: Vec<_> = steps.iter().map(|step| (&step.text, &step.paths)).collect();
    json!(steps).to_string()
}

/// The lines of the card: each step as it stands to the ones approved
/// before, then what is no longer there. A step whose text or paths changed
/// is another step, done or not.
fn compared(steps: Vec<Step>, before: Option<&[Step]>) -> Vec<PlanLine> {
    let line = |step: &Step, mark| PlanLine {
        text: step.text.clone(),
        paths: step.paths.clone(),
        mark,
    };
    let Some(before) = before else {
        return steps.iter().map(|step| line(step, PlanMark::New)).collect();
    };
    let mut left: Vec<&Step> = before.iter().collect();
    let mut lines = Vec::new();
    for step in &steps {
        let known = left
            .iter()
            .position(|old| old.text == step.text && old.paths == step.paths)
            .map(|at| left.remove(at));
        let mark = match known {
            Some(old) if old.finished => PlanMark::Finished,
            Some(_) => PlanMark::Kept,
            None => PlanMark::Added,
        };
        lines.push(line(step, mark));
    }
    lines.extend(left.into_iter().map(|old| line(old, PlanMark::Removed)));
    lines
}

/// The steps and the note of a proposal, cleaned for the card; or what the
/// agent has to do otherwise.
fn read(input: &Value, project: &Path) -> Result<(Vec<Step>, Option<String>), String> {
    let steps = input["steps"].as_array().filter(|steps| !steps.is_empty());
    let steps = steps.ok_or("Refused: give the plan as a list of steps.")?;
    if steps.len() > MOST_PLAN_STEPS {
        return Err(format!(
            "Refused: a plan may have {MOST_PLAN_STEPS} steps at most, this one has {}. Put small \
             steps together.",
            steps.len()
        ));
    }
    let steps = steps
        .iter()
        .zip(1..)
        .map(|(step, number)| read_step(step, number, project))
        .collect::<Result<Vec<_>, String>>()?;
    let note = match &input["note"] {
        Value::Null => None,
        note => Some(shown(note, "the note")?),
    };
    // The record would hide it, and the approval would be for other words.
    if matches!(mask_secrets(&digest_of(&steps)), Cow::Owned(_)) {
        return Err("Refused: a step holds what looks like a secret. Leave it out.".to_owned());
    }
    Ok((steps, note))
}

fn read_step(step: &Value, number: usize, project: &Path) -> Result<Step, String> {
    let text = shown(&step["text"], &format!("the text of step {number}"))?;
    let paths = match &step["paths"] {
        Value::Null => Vec::new(),
        Value::Array(paths) if paths.len() <= MOST_PLAN_PATHS => paths
            .iter()
            .map(|path| read_path(path, number, project))
            .collect::<Result<_, _>>()?,
        _ => {
            return Err(format!(
                "Refused: the paths of step {number} must be a list of {MOST_PLAN_PATHS} at most. \
                 Name a folder, with a slash at its end, or make it several steps."
            ));
        }
    };
    Ok(Step {
        text,
        paths,
        finished: false,
    })
}

/// A text on one line, with what cannot be seen in it written out.
fn shown(text: &Value, what: &str) -> Result<String, String> {
    let text = single_spaced(text.as_str().unwrap_or_default());
    let text = revealed(&text).unwrap_or(text);
    if text.is_empty() || text.chars().count() > LONGEST_PLAN_TEXT {
        return Err(format!(
            "Refused: {what} must be there and have {LONGEST_PLAN_TEXT} characters at most."
        ));
    }
    Ok(text)
}

/// A path is taken as it is or not at all: the user approves what they see.
fn read_path(path: &Value, number: usize, project: &Path) -> Result<String, String> {
    let path = path.as_str().unwrap_or_default();
    let is_plain = !path.trim().is_empty()
        && path.chars().count() <= LONGEST_PLAN_PATH
        && !path.chars().any(is_invisible);
    if !is_plain {
        return Err(format!(
            "Refused: a path of step {number} is empty, longer than {LONGEST_PLAN_PATH} \
             characters or has characters that cannot be seen."
        ));
    }
    if names_the_whole_project(path, project) {
        return Err(format!(
            "Refused: step {number} names the whole project. Name the files and folders it writes."
        ));
    }
    Ok(path.to_owned())
}

/// A proposal whose card waits for the user.
pub(crate) struct Card {
    session_id: String,
    ticket: Ticket<Answer>,
}

/// What the user said to a plan whose call is still to come.
struct EarlyAnswer {
    input: Value,
    reply: PlanReply,
    given: Instant,
}

impl EarlyAnswer {
    /// The answer, if it is for the call with `input` that comes at `now`.
    fn to(self, input: &Value, now: Instant) -> Option<PlanReply> {
        let is_fresh = now.duration_since(self.given) < ANSWER_KEPT;
        (is_fresh && self.input == *input).then_some(self.reply)
    }
}

pub(crate) struct Plans {
    recorder: Arc<Recorder>,
    /// Read from the record when a session is first asked about.
    states: Mutex<HashMap<String, State>>,
    /// The session each key stands for. A key opens nothing; with it one
    /// agent cannot speak for another.
    keys: Mutex<HashMap<String, String>>,
    cards: Approvals<Answer>,
    /// By session.
    early: Mutex<HashMap<String, EarlyAnswer>>,
}

type States = HashMap<String, State>;

impl Plans {
    pub fn new(recorder: Arc<Recorder>) -> Self {
        Self {
            recorder,
            states: Mutex::default(),
            keys: Mutex::default(),
            cards: Approvals::default(),
            early: Mutex::default(),
        }
    }

    /// A new key for a session whose agent is about to start; an earlier one
    /// of the session no longer counts.
    pub fn key_for(&self, session_id: &str) -> String {
        let key = new_id();
        let mut keys = lock(&self.keys);
        keys.retain(|_, session| session != session_id);
        keys.insert(key.clone(), session_id.to_owned());
        key
    }

    pub fn session_of(&self, key: &str) -> Option<String> {
        lock(&self.keys).get(key).cloned()
    }

    /// The agent is gone: its card can no longer be answered.
    pub fn forget_session(&self, session_id: &str) {
        lock(&self.keys).retain(|_, session| session != session_id);
        if let Some(state) = lock(&self.states).get_mut(session_id) {
            self.withdraw(state);
        }
    }

    /// What the session's plan lets through now. A record that cannot be
    /// read lets nothing through.
    pub fn gate(&self, session_id: &str) -> PlanGate {
        let mut states = lock(&self.states);
        match self.state(&mut states, session_id) {
            Err(_) => return PlanGate::Closed,
            Ok(state) if !state.on => return PlanGate::Off,
            Ok(_) => {}
        }
        match self.standing(&mut states, session_id) {
            Some((_, plan)) => PlanGate::Approved(
                plan.steps
                    .iter()
                    .filter(|step| !step.finished)
                    .flat_map(|step| step.paths.clone())
                    .collect(),
            ),
            None => PlanGate::Closed,
        }
    }

    pub fn is_on(&self, session_id: &str) -> bool {
        self.gate(session_id) != PlanGate::Off
    }

    /// What the agent has to hear with a message now, if anything.
    pub fn notice(&self, session_id: &str) -> Option<&'static str> {
        (self.gate(session_id) == PlanGate::Closed).then_some(ASKED_FOR)
    }

    /// Turns the wish for a plan on or off, as the user says.
    pub fn set_gate(&self, session_id: &str, on: bool) -> Result<(), StoreError> {
        let mut states = lock(&self.states);
        let state = self.state(&mut states, session_id)?;
        if state.on == on {
            return Ok(());
        }
        self.withdraw(state);
        let changed = EventKind::PlanGateChanged { on, follows: None };
        self.note(state, session_id, &changed)
    }

    /// Asks for a plan in `to` too if one is asked for in `from`. The new
    /// session gets no approval of its own; one that `follows` works by the
    /// plan that is approved in `from` at the time.
    pub fn pass_on(&self, from: &str, to: &str, follows: bool) -> Result<(), StoreError> {
        let mut states = lock(&self.states);
        if !self.state(&mut states, from)?.on {
            return Ok(());
        }
        let passed = EventKind::PlanGateChanged {
            on: true,
            follows: follows.then(|| from.to_owned()),
        };
        self.note(self.state(&mut states, to)?, to, &passed)
    }

    /// Keeps `reply` for the call with `input` that comes next.
    pub fn leave_answer(&self, session_id: &str, input: &Value, reply: PlanReply) {
        let early = EarlyAnswer {
            input: input.clone(),
            reply,
            given: Instant::now(),
        };
        lock(&self.early).insert(session_id.to_owned(), early);
    }

    /// The answer this very call was given a moment ago; good for one call.
    pub fn take_answer(&self, session_id: &str, input: &Value) -> Option<PlanReply> {
        let early = lock(&self.early).remove(session_id)?;
        early.to(input, Instant::now())
    }

    /// Records the plan in `input`, which ends the approval of any earlier
    /// one, and opens its card.
    pub fn propose(
        &self,
        session_id: &str,
        project: &Path,
        input: &Value,
    ) -> Result<Card, PlanReply> {
        let mut states = lock(&self.states);
        let not_readable = |_| PlanReply::refused(NOT_READABLE);
        let state = self.state(&mut states, session_id).map_err(not_readable)?;
        if !state.on {
            return Err(PlanReply::refused(NOT_WANTED));
        }
        let (steps, note) = read(input, project).map_err(|why| PlanReply::refused(&why))?;
        let lines = compared(steps, state.approved_last());
        let ticket = self.cards.open(
            PlanTool::Propose.name(),
            &json!({ "lines": lines, "note": note }),
        );
        let card = (ticket.request_id.clone(), ticket.fingerprint.clone());
        let proposed = EventKind::PlanProposed {
            request_id: card.0.clone(),
            fingerprint: card.1.clone(),
            note,
            lines,
        };
        self.withdraw(state);
        state.card = Some(card);
        if let Err(error) = self.note(state, session_id, &proposed) {
            self.withdraw(state);
            return Err(not_readable(error));
        }
        Ok(Card {
            session_id: session_id.to_owned(),
            ticket,
        })
    }

    /// Waits for the user's answer to a proposal, records it and tells the
    /// agent. A yes counts only while the plan it was given to is still the
    /// session's latest.
    pub async fn answer_to(&self, card: Card) -> PlanReply {
        let Card { session_id, ticket } = card;
        let request_id = ticket.request_id.clone();
        let answer = self.cards.wait(ticket).await;
        let mut states = lock(&self.states);
        let Ok(state) = self.state(&mut states, &session_id) else {
            return PlanReply::refused(NOT_READABLE);
        };
        state.card.take_if(|(waiting, _)| *waiting == request_id);
        let is_wanted = state.on;
        let latest = state.proposed(&request_id).map(|it| digest_of(&it.steps));
        let digest = latest
            .clone()
            .filter(|_| is_wanted && answer == Ok(Answer::Approved));
        let resolved = EventKind::PlanResolved {
            request_id,
            approved: digest.is_some(),
            source: match answer {
                _ if latest.is_none() => DecisionSource::Plan,
                Ok(Answer::Approved | Answer::Declined) => DecisionSource::Desktop,
                Ok(Answer::Withdrawn) => DecisionSource::Plan,
                Err(Unanswered::TimedOut) => DecisionSource::Timeout,
                Err(Unanswered::Dropped) => DecisionSource::Error,
            },
            digest: digest.clone(),
        };
        let EventKind::PlanResolved { request_id, .. } = &resolved else {
            unreachable!("made above")
        };
        let holds = self.note(state, &session_id, &resolved).is_ok()
            && state.proposed(request_id).is_some_and(|it| it.approved);
        if digest.is_some() != holds {
            return PlanReply::refused(NOT_READABLE);
        }
        if holds {
            return PlanReply::done(
                "The user approved the plan. You may write only the files its unfinished steps \
                 name; commands belong to no step and are asked about one by one. When a step is \
                 done, say so with finish_plan_step. If the plan has to change, propose the whole \
                 plan again."
                    .to_owned(),
            );
        }
        PlanReply::refused(match answer {
            _ if !is_wanted => NOT_WANTED,
            _ if latest.is_none() => "A newer plan took the place of this one.",
            Err(Unanswered::TimedOut) => {
                "Nobody answered in time, so the plan is not approved and nothing may be changed. \
                 Tell the user that you wait for them, and propose it again when they are back."
            }
            _ => {
                "The user said no to this plan. Nothing is approved and nothing may be changed. \
                 Ask what they would have different, or propose another plan."
            }
        })
    }

    /// The window's answer to a proposal; good for one card, once.
    pub fn answer(
        &self,
        request_id: &str,
        fingerprint: &str,
        approve: bool,
    ) -> Result<(), AnswerError> {
        let answer = if approve {
            Answer::Approved
        } else {
            Answer::Declined
        };
        self.cards.answer(request_id, fingerprint, answer)
    }

    /// Marks a step of the approved plan as done, on the record of the
    /// session whose plan it is.
    pub fn finish_step(&self, session_id: &str, input: &Value) -> PlanReply {
        let mut states = lock(&self.states);
        match self.state(&mut states, session_id) {
            Err(_) => return PlanReply::refused(NOT_READABLE),
            Ok(state) if !state.on => return PlanReply::refused(NOT_WANTED),
            Ok(_) => {}
        }
        let Some((owner, plan)) = self.standing(&mut states, session_id) else {
            return PlanReply::refused(NOTHING_APPROVED);
        };
        let (count, request_id) = (plan.steps.len(), plan.request_id.clone());
        let number = input["step"].as_u64().unwrap_or_default();
        let Some(step) = nth(&mut plan.steps, number) else {
            return PlanReply::refused(&format!(
                "Refused: give the number of a step; the approved plan has {count}."
            ));
        };
        if !step.finished {
            let finished = EventKind::PlanStepFinished {
                request_id,
                step: u32::try_from(number).unwrap_or(u32::MAX),
            };
            let recorded = self
                .state(&mut states, &owner)
                .and_then(|state| self.note(state, &owner, &finished));
            if recorded.is_err() {
                return PlanReply::refused(NOT_READABLE);
            }
        }
        PlanReply::done(format!("Step {number} of {count} is done."))
    }

    /// The approved plan the session works by, and the session it was
    /// approved in: its own, or while its agent has proposed none, the one of
    /// the session it was started from.
    fn standing<'a>(
        &self,
        states: &'a mut States,
        session_id: &str,
    ) -> Option<(String, &'a mut Proposal)> {
        let mut owner = session_id.to_owned();
        for _ in 0..LONGEST_CHAIN {
            let state = self.state(states, &owner).ok()?;
            if !state.on {
                return None;
            }
            if state.proposal.is_some() {
                break;
            }
            owner = state.follows.clone()?;
        }
        let plan = states.get_mut(&owner)?.proposal.as_mut();
        plan.filter(|plan| plan.approved).map(|plan| (owner, plan))
    }

    fn state<'a>(
        &self,
        states: &'a mut States,
        session_id: &str,
    ) -> Result<&'a mut State, StoreError> {
        match states.entry(session_id.to_owned()) {
            Entry::Occupied(known) => Ok(known.into_mut()),
            Entry::Vacant(unknown) => {
                let record = self.recorder.events_after(session_id, 0)?;
                Ok(unknown.insert(State::from_record(&record)))
            }
        }
    }

    /// Records `kind` and goes by it as it was stored: what was hidden there
    /// is hidden from the user too, and they approve what they see.
    fn note(
        &self,
        state: &mut State,
        session_id: &str,
        kind: &EventKind,
    ) -> Result<(), StoreError> {
        let stored = self.recorder.record(session_id, kind)?;
        state.apply(&stored.kind);
        Ok(())
    }

    fn withdraw(&self, state: &mut State) {
        if let Some((request_id, fingerprint)) = state.card.take() {
            // The user may have answered in the same moment; that answer then
            // finds that its plan is no longer the latest.
            let _ = self
                .cards
                .answer(&request_id, &fingerprint, Answer::Withdrawn);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn early(given: Instant) -> EarlyAnswer {
        EarlyAnswer {
            input: json!({ "steps": [{ "text": "Write", "paths": ["a.txt"] }] }),
            reply: PlanReply::done("Approved.".to_owned()),
            given,
        }
    }

    #[test]
    fn early_answer_is_only_for_the_plan_it_was_given_to() {
        let now = Instant::now();
        let same = early(now).input;
        let other = json!({ "steps": [{ "text": "Write", "paths": ["b.txt"] }] });

        assert!(early(now).to(&same, now).is_some());
        assert!(early(now).to(&other, now).is_none());
    }

    #[test]
    fn early_answer_does_not_wait_for_ever() {
        let given = Instant::now();
        let same = early(given).input;

        assert!(early(given).to(&same, given + ANSWER_KEPT / 2).is_some());
        assert!(early(given).to(&same, given + ANSWER_KEPT).is_none());
    }
}
