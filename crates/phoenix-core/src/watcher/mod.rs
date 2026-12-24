//! The watcher: a second model that looks at the agents' tool calls while
//! they work and warns the user. It allows nothing and stops nothing, and
//! the agent does not hear of it.
//!
//! It is off in a new installation. What it looks at is the masked record:
//! the last messages and the calls, never what a tool gave back.

mod question;

use crate::limits::{Limits, Surface};
use crate::local::LocalServers;
use crate::recorder::Recorder;
use crate::session::lock;
use phoenix_local::Endpoint;
use phoenix_protocol::{
    AgentKind, EventKind, WatcherMiss, WatcherModel, WatcherRefusal, WatcherReply, WatcherRequest,
    WatcherState,
};
use phoenix_store::StoreError;
use question::Verdict;
use serde_json::{Value, json};
use std::collections::{HashSet, VecDeque};
use std::sync::{Arc, Mutex};

/// The store's name for the switch and the model.
pub(crate) const WATCHER: &str = "watcher";
/// The Claude model that looks: small, as it is asked often.
pub(crate) const CLAUDE_MODEL: &str = "haiku";
/// Each look costs the user something. A model on this computer has no limit.
pub const MOST_LOOKS_A_DAY: usize = 200;
const DAY_MS: u64 = 24 * 60 * 60 * 1000;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Said {
    pub by_user: bool,
    pub text: String,
}

#[derive(Debug, Clone, PartialEq)]
pub struct WatchedCall {
    pub tool_use_id: String,
    pub tool: String,
    pub input: Value,
}

/// What a session did since the last look.
#[derive(Debug, Clone, PartialEq)]
pub struct Watched {
    pub session_id: String,
    pub said: Vec<Said>,
    pub calls: Vec<WatchedCall>,
}

#[derive(Clone, Default)]
struct Kept {
    on: bool,
    model: Option<WatcherModel>,
}

impl Kept {
    fn load(recorder: &Recorder) -> Self {
        let saved = recorder.setting(WATCHER).ok().flatten();
        let Some(saved) = saved.and_then(|saved| serde_json::from_str::<Value>(&saved).ok()) else {
            return Self::default();
        };
        Self {
            on: saved["on"].as_bool().unwrap_or_default(),
            model: serde_json::from_value(saved["model"].clone()).ok(),
        }
    }

    fn to_saved(&self) -> String {
        json!({"on": self.on, "model": self.model}).to_string()
    }
}

/// Whom to ask, and what.
pub(crate) struct Look {
    pub asked: Asked,
    model: WatcherModel,
}

pub(crate) enum Asked {
    Here {
        endpoint: Endpoint,
        model: String,
        question: String,
    },
    Claude {
        question: String,
    },
    Nobody(WatcherMiss),
}

/// When Claude was asked in the last day.
#[derive(Default)]
struct DayOfLooks(VecDeque<u64>);

impl DayOfLooks {
    /// Counts one more look, unless the day's are used up.
    fn take(&mut self, now: u64) -> bool {
        while self.0.front().is_some_and(|at| at + DAY_MS <= now) {
            self.0.pop_front();
        }
        let may = self.0.len() < MOST_LOOKS_A_DAY;
        if may {
            self.0.push_back(now);
        }
        may
    }
}

pub(crate) struct Watcher {
    recorder: Arc<Recorder>,
    limits: Arc<Limits>,
    kept: Mutex<Kept>,
    looks: Mutex<DayOfLooks>,
    /// The sessions whose user was told that nobody looks.
    missed: Mutex<HashSet<String>>,
}

impl Watcher {
    pub fn new(recorder: Arc<Recorder>, limits: Arc<Limits>) -> Self {
        Self {
            kept: Mutex::new(Kept::load(&recorder)),
            recorder,
            limits,
            looks: Mutex::default(),
            missed: Mutex::default(),
        }
    }

    /// The model that looks now, if any does.
    pub fn watching(&self) -> Option<WatcherModel> {
        let kept = lock(&self.kept).clone();
        kept.model
            .filter(|model| kept.on && self.check_allowed(model).is_ok())
    }

    pub fn answer(
        &self,
        request: WatcherRequest,
        local: &LocalServers,
    ) -> Result<WatcherReply, StoreError> {
        let refusal = match request {
            WatcherRequest::Look => None,
            WatcherRequest::Choose { model } => self.choose(model, local)?,
            WatcherRequest::Switch { on } => self.switch(on, local)?,
        };
        Ok(match refusal {
            Some(refusal) => WatcherReply::Refused { refusal },
            None => WatcherReply::State {
                state: WatcherState {
                    on: self.watching().is_some(),
                    model: lock(&self.kept).model.clone(),
                    local_models: local.usable(),
                },
            },
        })
    }

    fn choose(
        &self,
        model: WatcherModel,
        local: &LocalServers,
    ) -> Result<Option<WatcherRefusal>, StoreError> {
        if let Err(refusal) = self.check_usable(&model, local) {
            return Ok(Some(refusal));
        }
        self.change(|kept| {
            kept.on &= kept.model.as_ref() == Some(&model);
            kept.model = Some(model);
        })
    }

    fn switch(&self, on: bool, local: &LocalServers) -> Result<Option<WatcherRefusal>, StoreError> {
        if on {
            let Some(model) = lock(&self.kept).model.clone() else {
                return Ok(Some(WatcherRefusal::NoModel));
            };
            if let Err(refusal) = self.check_usable(&model, local) {
                return Ok(Some(refusal));
            }
        }
        self.change(|kept| kept.on = on)
    }

    fn check_allowed(&self, model: &WatcherModel) -> Result<(), WatcherRefusal> {
        let provider = match model {
            WatcherModel::Local { .. } => AgentKind::Local,
            WatcherModel::Claude => AgentKind::Claude,
        };
        if !self.limits.allows(Surface::Watcher) {
            Err(WatcherRefusal::LockedByPolicy)
        } else if !self.limits.allows(Surface::Provider(provider)) {
            Err(WatcherRefusal::ModelNotAllowed)
        } else {
            Ok(())
        }
    }

    fn check_usable(
        &self,
        model: &WatcherModel,
        local: &LocalServers,
    ) -> Result<(), WatcherRefusal> {
        self.check_allowed(model)?;
        match model {
            WatcherModel::Local { id } if local.place_of(id).is_none() => {
                Err(WatcherRefusal::ModelNotAllowed)
            }
            _ => Ok(()),
        }
    }

    /// Saves the change, then applies it.
    fn change(&self, change: impl FnOnce(&mut Kept)) -> Result<Option<WatcherRefusal>, StoreError> {
        let mut kept = lock(&self.kept);
        let mut now = kept.clone();
        change(&mut now);
        self.recorder.set_setting(WATCHER, &now.to_saved())?;
        *kept = now;
        lock(&self.missed).clear();
        Ok(None)
    }

    /// Whom to ask about what was seen; `None` while nobody watches.
    pub fn look(&self, seen: &Watched, local: &LocalServers, now: u64) -> Option<Look> {
        let model = self.watching()?;
        let asked = match &model {
            WatcherModel::Local { id } => match local.place_of(id) {
                Some((endpoint, model)) => Asked::Here {
                    endpoint,
                    model,
                    question: question::question(seen),
                },
                None => Asked::Nobody(WatcherMiss::ModelGone),
            },
            WatcherModel::Claude if lock(&self.looks).take(now) => Asked::Claude {
                question: question::question(seen),
            },
            WatcherModel::Claude => Asked::Nobody(WatcherMiss::DayLimit),
        };
        Some(Look { asked, model })
    }

    /// What goes on record after the look. Nothing, once the user has
    /// switched the watcher off or to another model meanwhile.
    pub fn told(&self, seen: &Watched, look: &Look, answer: Option<&str>) -> Option<EventKind> {
        if self.watching().as_ref() != Some(&look.model) {
            return None;
        }
        let verdict = match look.asked {
            Asked::Nobody(miss) => Err(miss),
            Asked::Here { .. } | Asked::Claude { .. } => answer
                .and_then(question::verdict)
                .ok_or(WatcherMiss::NoAnswer),
        };
        let mut missed = lock(&self.missed);
        match verdict {
            Err(reason) => missed
                .insert(seen.session_id.clone())
                .then_some(EventKind::WatcherMissed { reason }),
            Ok(verdict) => {
                missed.remove(&seen.session_id);
                let Verdict::Warning { text, call } = verdict else {
                    return None;
                };
                let call = call.and_then(|place| seen.calls.get(place));
                Some(EventKind::WatcherWarned {
                    model: look.model.clone(),
                    text,
                    tool_use_id: call.map(|call| call.tool_use_id.clone()),
                })
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn claude_is_asked_so_often_a_day_and_no_more() {
        let mut looks = DayOfLooks::default();
        for _ in 0..MOST_LOOKS_A_DAY {
            assert!(looks.take(1_000));
        }

        assert!(!looks.take(999 + DAY_MS));
        assert!(looks.take(1_000 + DAY_MS));
    }
}
