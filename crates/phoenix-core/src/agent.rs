//! What the session manager needs from an agent, whichever CLI drives it.

use phoenix_adapter_claude::{
    BrokerLink, ClaudeCli, ClaudeSession, PermissionMode, SessionConfig, SessionOutput,
};
use phoenix_protocol::{AgentState, EventKind, SESSION_VARIABLE};
use std::future::Future;
use std::path::PathBuf;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LaunchRequest {
    /// The Phoenix session the agent runs for.
    pub session_id: String,
    pub cwd: PathBuf,
    /// The agent's own session id, to continue an earlier session.
    pub resume: Option<String>,
}

#[derive(Debug)]
pub enum AgentOutput {
    Event(EventKind),
    /// The agent's stream can no longer be trusted.
    Halted(String),
    /// Text for the journal.
    Diagnostic(String),
}

/// One running agent process.
pub trait AgentSession: Send + 'static {
    fn send_user_message(&mut self, text: &str) -> impl Future<Output = Result<(), String>> + Send;
    /// The next output; `None` once the agent has exited. Must be safe to
    /// drop while it waits.
    fn next_output(&mut self) -> impl Future<Output = Option<AgentOutput>> + Send;
    fn stop(&mut self) -> impl Future<Output = ()> + Send;
}

pub trait AgentLauncher: Send + Sync + 'static {
    type Session: AgentSession;

    /// Whether an agent could be started now; starts nothing.
    fn status(&self) -> impl Future<Output = AgentState> + Send;

    /// Starts an agent, or says why it cannot be started.
    fn launch(
        &self,
        request: &LaunchRequest,
    ) -> impl Future<Output = Result<Self::Session, AgentState>> + Send;
}

/// Launches the `claude` CLI. The CLI always runs in its manual mode: what
/// may run unasked is decided by Phoenix's own policy, at the hook.
pub struct ClaudeLauncher {
    pub broker: BrokerLink,
    /// The model to ask for; `None` leaves the choice to the CLI.
    pub model: Option<String>,
    pub load_user_settings: bool,
}

impl ClaudeLauncher {
    fn broker_for(&self, session_id: &str) -> BrokerLink {
        let mut broker = self.broker.clone();
        broker
            .environment
            .push((SESSION_VARIABLE.to_owned(), session_id.to_owned()));
        broker
    }
}

impl AgentLauncher for ClaudeLauncher {
    type Session = ClaudeSession;

    async fn status(&self) -> AgentState {
        match ClaudeCli::locate() {
            Some(cli) => cli.state().await,
            None => AgentState::CliMissing,
        }
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<ClaudeSession, AgentState> {
        let cli = ClaudeCli::locate().ok_or(AgentState::CliMissing)?;
        let config = SessionConfig {
            cwd: request.cwd.clone(),
            model: self.model.clone(),
            permission_mode: PermissionMode::Manual,
            resume: request.resume.clone(),
            load_user_settings: self.load_user_settings,
            broker: self.broker_for(&request.session_id),
        };
        ClaudeSession::start(&cli, &config)
            .await
            .map_err(|error| match error {
                phoenix_adapter_claude::AdapterError::NotReady(state) => state,
                _ => AgentState::CliMissing,
            })
    }
}

impl AgentSession for ClaudeSession {
    async fn send_user_message(&mut self, text: &str) -> Result<(), String> {
        ClaudeSession::send_user_message(self, text)
            .await
            .map_err(|error| error.to_string())
    }

    async fn next_output(&mut self) -> Option<AgentOutput> {
        Some(match ClaudeSession::next_output(self).await? {
            SessionOutput::Event(event) => AgentOutput::Event(event),
            SessionOutput::Halted(error) => AgentOutput::Halted(error.to_string()),
            SessionOutput::Diagnostic(line) => AgentOutput::Diagnostic(line),
        })
    }

    async fn stop(&mut self) {
        ClaudeSession::stop(self).await;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn helper_learns_the_session_it_speaks_for_and_keeps_its_way_to_the_core() {
        let launcher = ClaudeLauncher {
            broker: BrokerLink {
                program: PathBuf::from("phoenix-broker"),
                environment: vec![(
                    "PHOENIX_BROKER_ADDRESS".to_owned(),
                    "127.0.0.1:1".to_owned(),
                )],
            },
            model: None,
            load_user_settings: false,
        };

        let broker = launcher.broker_for("oturum-1");

        assert_eq!(
            broker.environment,
            [
                (
                    "PHOENIX_BROKER_ADDRESS".to_owned(),
                    "127.0.0.1:1".to_owned()
                ),
                (SESSION_VARIABLE.to_owned(), "oturum-1".to_owned()),
            ]
        );
    }
}
