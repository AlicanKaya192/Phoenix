//! How an agent's step on the user's phone comes to be done.

use super::{Core, Shared};
use crate::agent::AgentLauncher;
use crate::phone_hands::{PhoneHands, PhoneStepAnswer};
use phoenix_permission::{PHONE_TOOL, Policy, ToolCall};
use phoenix_protocol::AgentKind;
use serde_json::Value;

impl Shared {
    /// Whether an agent that starts now gets the tool: a phone is there that
    /// the user has opened to the agents.
    pub(crate) fn offers_phone(&self, agent: AgentKind) -> bool {
        agent.takes_tools() && self.phone_hands.has_one()
    }

    /// What the step would do as the screen is known now.
    pub(super) fn with_phone(
        &self,
        policy: Policy,
        session_id: &str,
        call: ToolCall<'_>,
    ) -> Policy {
        if call.tool != PHONE_TOOL {
            return policy;
        }
        let phone = self.phone_hands.gate(session_id, call.input);
        Policy { phone, ..policy }
    }

    /// One call of the tool, from the session's own agent. It was decided on
    /// before where a hook asked; one that comes without is decided on here.
    pub(crate) async fn use_phone(&self, session_id: &str, input: &Value) -> PhoneStepAnswer {
        if !self.phone_hands.take_pass(session_id, input) {
            let answer = self.decide(session_id, None, PHONE_TOOL, input).await;
            if !answer.allow {
                return PhoneStepAnswer::refused(&answer.message);
            }
        }
        self.phone_hands.serve(session_id, input).await
    }
}

impl<L: AgentLauncher> Core<L> {
    /// Where the lines to the phones take the agents' steps from.
    pub fn phone_hands(&self) -> &PhoneHands {
        &self.shared.phone_hands
    }
}
