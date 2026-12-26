//! How an agent's call of the tool for its browser comes to be done.

use super::{Core, Shared};
use crate::agent::AgentLauncher;
use crate::browser::{AgentBrowsers, BrowserAnswer, Browsers};
use phoenix_permission::{BROWSER_TOOL, Policy, ToolCall};
use phoenix_protocol::AgentKind;
use serde_json::Value;
use std::sync::Arc;
use std::time::Duration;

const TURNED_OFF: &str = "Refused: the user has the browser of the agents off.";

impl Shared {
    fn has_browser(&self, agent: AgentKind) -> bool {
        agent != AgentKind::Local && self.browsers.is_on()
    }

    /// The way to the tool for an agent that is about to start.
    pub(crate) fn browser_key(&self, agent: AgentKind, session_id: &str) -> Option<String> {
        self.has_browser(agent)
            .then(|| self.browsers.new_key(session_id))
    }

    /// Whether an agent that was started with the tool, or without it, has to
    /// start again for what the user wants now. A thread of Codex takes tools
    /// only when it begins, so that would not help it.
    pub(crate) fn browser_changed(&self, agent: AgentKind, had_it: bool) -> bool {
        agent != AgentKind::Codex && self.has_browser(agent) != had_it
    }

    /// What the step would do as the page is known now.
    pub(super) fn with_browser(
        &self,
        policy: Policy,
        session_id: &str,
        call: ToolCall<'_>,
    ) -> Policy {
        if call.tool != BROWSER_TOOL {
            return policy;
        }
        let browser = self.browsers.gate(session_id, call.input);
        Policy { browser, ..policy }
    }

    /// One call of the tool, from the session's own agent. It was decided on
    /// before where a hook asked; one that comes without is decided on here.
    pub(crate) async fn use_browser(&self, session_id: &str, input: &Value) -> BrowserAnswer {
        if !self.browsers.take_pass(session_id, input) {
            let answer = self.decide(session_id, None, BROWSER_TOOL, input).await;
            if !answer.allow {
                return BrowserAnswer::refused(answer.message);
            }
        }
        if !self.browsers.is_on() {
            return BrowserAnswer::refused(TURNED_OFF);
        }
        let (browsers, id, step) = (
            Arc::clone(&self.browsers),
            session_id.to_owned(),
            input.clone(),
        );
        let served = tokio::task::spawn_blocking(move || browsers.serve(&id, &step)).await;
        let Ok((answer, started)) = served else {
            return BrowserAnswer::refused("Refused: the step broke off.");
        };
        if let Some((browser, for_ms)) = started {
            let (browsers, id) = (Arc::downgrade(&self.browsers), session_id.to_owned());
            tokio::spawn(async move {
                tokio::time::sleep(Duration::from_millis(for_ms)).await;
                if let Some(browsers) = browsers.upgrade() {
                    browsers.close_after_time(&id, &browser);
                }
            });
        }
        answer
    }
}

impl<L: AgentLauncher> Core<L> {
    /// Gives the agents a browser to work in. Called before any session
    /// starts.
    pub fn browsing_with(mut self, browsers: Arc<dyn Browsers>) -> Self {
        Arc::get_mut(&mut self.shared_before_start().browsers)
            .expect("no chat has one yet")
            .drive(browsers);
        self
    }

    pub fn browsers(&self) -> &AgentBrowsers {
        &self.shared.browsers
    }

    /// One call of the tool, through the helper.
    pub async fn use_browser(&self, key: &str, input: &Value) -> BrowserAnswer {
        match self.shared.browsers.session_of(key) {
            Some(session_id) => self.shared.use_browser(&session_id, input).await,
            None => BrowserAnswer::refused("Refused: Phoenix does not know this session."),
        }
    }
}
