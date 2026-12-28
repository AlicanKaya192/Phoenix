//! Messages whose model the user leaves to the routing rules: what a rule
//! picks is looked at before anything is sent, and a rule that cannot be
//! followed stops the message instead of making way for another.

use super::{Core, CoreError, NewSession, aside_of, is_model_id};
use crate::agent::{AgentLauncher, LaunchRequest, ModelsError};
use crate::routing::{
    Place, Route, Standing, Work, are_valid, asks_in_new, files_named, first_match, standing_of,
};
use crate::session::{Message, lock};
use phoenix_permission::can_confine;
use phoenix_protocol::{
    AgentKind, AgentState, Delivery, EventKind, RoutedRule, RoutingHeld, RoutingInput,
    RoutingOutcome, RoutingProblem, RoutingSettings, RoutingStanding, RoutingTarget, RoutingTrial,
    SessionChoices, SpokenChat,
};

/// A session about to start.
#[derive(Debug, Clone)]
pub struct Start {
    pub new: NewSession,
    /// How hard the model is to work. It belongs to the model the user
    /// picked, so a rule that picks another does without it.
    pub(super) effort: Option<String>,
    /// What the rules had to say of it, for its record; `None` when the user
    /// picked the agent and the model, or the rules are off.
    pub(super) routed: Option<EventKind>,
    /// What else the user said of it.
    pub(super) choices: SessionChoices,
}

impl From<NewSession> for Start {
    fn from(new: NewSession) -> Self {
        Self {
            new,
            effort: None,
            routed: None,
            choices: SessionChoices::default(),
        }
    }
}

impl Start {
    /// Has the model the user picked work this hard. One a rule picked goes
    /// on as it is.
    pub fn with_effort(self, effort: Option<String>) -> Self {
        let effort = effort.filter(|_| self.routed.is_none());
        Self { effort, ..self }
    }

    pub fn with_choices(self, choices: SessionChoices) -> Self {
        Self { choices, ..self }
    }

    /// What to tell the user when the agent a rule picked turned out not to
    /// be ready; `None` when it was the user who picked it.
    pub fn stopped_by(&self, state: AgentState) -> Option<RoutingHeld> {
        let Some(EventKind::ModelRouted { rule, standing, .. }) = &self.routed else {
            return None;
        };
        Some(RoutingHeld::Stopped {
            rule: rule.clone(),
            to: RoutingTarget {
                tier: standing.tier.unwrap_or_default(),
                agent: standing.agent,
                model: standing.model.clone(),
            },
            problem: RoutingProblem::AgentNotReady { state },
        })
    }
}

/// What the rules make of a new session.
#[derive(Debug)]
pub enum Picked {
    Go(Box<Start>),
    Held(RoutingHeld),
}

/// Whether the new session has a project.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Project {
    Some,
    None,
}

impl<L: AgentLauncher> Core<L> {
    pub fn routing(&self) -> RoutingSettings {
        self.shared.routing.settings()
    }

    /// Replaces the rules. They hold from the next message on; a session
    /// that works goes on as it is.
    pub fn save_routing(&self, settings: RoutingSettings) -> Result<(), CoreError> {
        if !are_valid(&settings, is_model_id) {
            return Err(CoreError::InvalidRouting);
        }
        Ok(self.shared.routing.save(settings)?)
    }

    /// What the rules make of `text` in a new session, whether or not they
    /// are on. Nothing is started, asked or recorded.
    pub fn try_routing(&self, text: &str, plan_first: bool) -> RoutingTrial {
        let settings = self.routing();
        let work = Work {
            text,
            attached: 0,
            plan_first,
        };
        let (rule, to) = match first_match(&settings, &work) {
            Some((rule, to)) => (Some(rule), to),
            None => (None, settings.fallback.clone()),
        };
        RoutingTrial {
            files: files_named(text),
            asks: rule.is_some() && asks_in_new(&to, &settings.fallback),
            rule,
            to,
        }
    }

    /// The agent and the model of a new session the user picked neither for.
    /// While the rules are off it stays as it is.
    pub async fn pick_for(
        &self,
        new: NewSession,
        input: &RoutingInput,
    ) -> Result<Picked, CoreError> {
        self.pick(new, input, Project::Some).await
    }

    /// The same for one without a project.
    pub async fn pick_for_scratch(
        &self,
        new: NewSession,
        input: &RoutingInput,
    ) -> Result<Picked, CoreError> {
        self.pick(new, input, Project::None).await
    }

    async fn pick(
        &self,
        new: NewSession,
        input: &RoutingInput,
        project: Project,
    ) -> Result<Picked, CoreError> {
        let settings = self.routing();
        if !settings.on {
            return Ok(Picked::Go(Box::new(new.into())));
        }
        let from = standing_of(&settings.fallback);
        let work = Work {
            text: &new.prompt,
            attached: input.attached,
            // It can be asked for only once there is a session.
            plan_first: false,
        };
        let mut picked = (
            from.clone(),
            EventKind::ModelRouted {
                rule: None,
                outcome: RoutingOutcome::Picked,
                standing: from.clone(),
            },
        );
        if let Some((rule, to)) = first_match(&settings, &work) {
            // Before the question, so that no yes leads nowhere.
            if let Some(problem) = self.problem_with(&to, project).await {
                return Ok(stopped(Some(rule), to, problem));
            }
            let mut route = Route::new(rule, to, input.answer.clone())
                .going_up_unasked(settings.goes_up_unasked);
            let question = route.question(&self.shared.routing, Place::New, &new.prompt, &from);
            if let Some(question) = question {
                return Ok(Picked::Held(RoutingHeld::Asks { question }));
            }
            if let Ok(settled) = route.settled(Place::New, &from) {
                picked = (settled.standing.clone(), route.event(&settled));
            }
        }
        let (runs, event) = picked;
        if runs == from
            && let Some(problem) = self.problem_with(&settings.fallback, project).await
        {
            return Ok(stopped(None, settings.fallback, problem));
        }
        let RoutingStanding { agent, model, .. } = runs;
        Ok(Picked::Go(Box::new(Start {
            new: NewSession {
                agent,
                model,
                ..new
            },
            effort: None,
            routed: Some(event),
            choices: SessionChoices::default(),
        })))
    }

    /// Sends a message to a session whichever way it goes on: at once, behind
    /// a running turn or where a session from the history left off. `None`
    /// once it is taken; one that is held was not sent.
    pub async fn send_by_rules(
        &self,
        session_id: &str,
        text: String,
        delivery: Delivery,
        input: RoutingInput,
    ) -> Result<Option<RoutingHeld>, CoreError> {
        self.send_with_pictures(session_id, text, delivery, input, &[], None)
            .await
    }

    /// The same with pictures the user took, by their ids, and with what goes
    /// along with words that were spoken.
    pub async fn send_with_pictures(
        &self,
        session_id: &str,
        text: String,
        delivery: Delivery,
        input: RoutingInput,
        pictures: &[String],
        spoken: Option<&SpokenChat>,
    ) -> Result<Option<RoutingHeld>, CoreError> {
        let mut message = Message::from_user(text);
        message.aside = aside_of(spoken);
        message.pictures = self.pictures_named(pictures, self.agent_of(session_id))?;
        if let Some((route, runs)) = self.route_in(session_id, &message.text, input)? {
            let changes = route.to.agent == runs.agent && route.to.model != runs.model;
            if changes && let Some(problem) = self.problem_with(&route.to, Project::Some).await {
                return Ok(Some(RoutingHeld::Stopped {
                    rule: Some(route.rule().clone()),
                    to: route.to,
                    problem,
                }));
            }
            message.route = Some(Box::new(route));
        }
        let question = self.send(session_id, message, delivery).await?;
        if question.is_none() {
            self.shared.pictures.forget(pictures);
        }
        Ok(question.map(|question| RoutingHeld::Asks { question }))
    }

    /// Sends a message that came with no answer to a question.
    pub async fn send_message(
        &self,
        session_id: &str,
        text: String,
        delivery: Delivery,
    ) -> Result<(), CoreError> {
        let input = RoutingInput::default();
        match self
            .send_by_rules(session_id, text, delivery, input)
            .await?
        {
            None => Ok(()),
            Some(held) => Err(CoreError::HeldByRouting(Box::new(held))),
        }
    }

    /// What the rules pick for a message in an open session, and what the
    /// session runs on. `None` while they are off, where the user picked the
    /// model, and when none matches: the session then stays as it is.
    fn route_in(
        &self,
        session_id: &str,
        text: &str,
        input: RoutingInput,
    ) -> Result<Option<(Route, RoutingStanding)>, CoreError> {
        let settings = self.routing();
        if !settings.on {
            return Ok(None);
        }
        let record = self.recorder.events_after(session_id, 0)?;
        // One that has just been started has not announced itself yet.
        let known = crate::handoff::started_agent(&record).or_else(|| {
            lock(&self.shared.sessions)
                .get(session_id)
                .map(|it| it.agent)
        });
        let Some(agent) = known else {
            return Ok(None);
        };
        let standing = Standing::from_record(&record, agent);
        if standing.by_user {
            return Ok(None);
        }
        let work = Work {
            text,
            attached: input.attached,
            plan_first: self.shared.plans.is_on(session_id),
        };
        Ok(first_match(&settings, &work).map(|(rule, to)| {
            let route = Route::new(rule, to, input.answer);
            (
                route.going_up_unasked(settings.goes_up_unasked),
                standing.runs,
            )
        }))
    }

    /// Why a session could not run on `to` now.
    async fn problem_with(&self, to: &RoutingTarget, project: Project) -> Option<RoutingProblem> {
        if !self.shared.allows(to.agent) {
            return Some(RoutingProblem::LockedByPolicy);
        }
        if project == Project::None && !can_confine(to.agent) {
            return Some(RoutingProblem::NeedsProject);
        }
        let model = to.model.as_deref();
        if to.agent == AgentKind::Local {
            let is_closed = self.shared.is_closed_local(to.agent, model);
            return is_closed.then_some(RoutingProblem::LocalModelOff);
        }
        if to.agent == AgentKind::Plugin {
            let is_there = model.is_some_and(|id| self.shared.plugins.agent_of(id).is_some());
            return (!is_there).then_some(RoutingProblem::ModelGone);
        }
        let model = model?;
        if self.shared.routing.is_listed(to.agent, model) {
            return None;
        }
        match self.launcher.models(to.agent).await {
            Ok(models) => {
                self.shared.routing.note_models(to.agent, &models);
                let is_there = models.iter().any(|listed| listed.id == model);
                (!is_there).then_some(RoutingProblem::ModelGone)
            }
            Err(ModelsError::NotReady(state)) => Some(RoutingProblem::AgentNotReady { state }),
            // Nothing says that the model is gone; the CLI will, if it is.
            Err(ModelsError::NoAnswer) => None,
        }
    }

    /// What goes on record when the user picked the agent, and perhaps the
    /// model. The first alone matters only to the rules, and so does an
    /// effort: it was picked for the agent's own model.
    pub(super) fn choice_by_hand(&self, request: &LaunchRequest) -> Option<EventKind> {
        match &request.model {
            Some(model) => Some(EventKind::ModelChosen {
                model: model.clone(),
            }),
            None => (self.shared.routing.is_on() || request.effort.is_some())
                .then_some(EventKind::ModelLeftToAgent),
        }
    }

    pub(super) fn record_routing(
        &self,
        session_id: &str,
        event: Option<&EventKind>,
    ) -> Result<(), CoreError> {
        if let Some(event) = event {
            self.recorder.record(session_id, event)?;
        }
        Ok(())
    }
}

fn stopped(rule: Option<RoutedRule>, to: RoutingTarget, problem: RoutingProblem) -> Picked {
    Picked::Held(RoutingHeld::Stopped { rule, to, problem })
}
