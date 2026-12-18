//! The requests of admitted connections, answered by the session manager.

use crate::gate::Role;
use crate::server::Service;
use phoenix_core::{AgentLauncher, Core, CoreError};
use phoenix_protocol::{ErrorCode, Event, PROTOCOL_VERSION, Request, ResponseBody, RpcError};
use std::path::PathBuf;
use std::sync::Arc;
use tokio::sync::broadcast;

pub struct CoreService<L: AgentLauncher> {
    core: Arc<Core<L>>,
}

impl<L: AgentLauncher> CoreService<L> {
    pub fn new(core: Arc<Core<L>>) -> Self {
        Self { core }
    }
}

impl<L: AgentLauncher> Service for CoreService<L> {
    async fn call(&self, role: Role, request: Request) -> Result<ResponseBody, RpcError> {
        match (role, request) {
            // The helper's token is readable by the agent's own tools, so it
            // opens exactly one door.
            (
                Role::Broker,
                Request::AskPermission {
                    agent_session_id,
                    tool_use_id,
                    tool,
                    input,
                },
            ) => {
                let answer = self
                    .core
                    .ask_permission(agent_session_id.as_deref(), tool_use_id, &tool, &input)
                    .await;
                Ok(ResponseBody::PermissionDecision {
                    allow: answer.allow,
                    message: answer.message,
                })
            }
            (Role::Broker, _) | (Role::Client, Request::AskPermission { .. }) => Err(forbidden()),
            (Role::Client, request) => self.call_from_window(request).await,
        }
    }

    fn events(&self) -> broadcast::Receiver<Event> {
        self.core.subscribe()
    }
}

impl<L: AgentLauncher> CoreService<L> {
    async fn call_from_window(&self, request: Request) -> Result<ResponseBody, RpcError> {
        match request {
            Request::Hello { protocol_version } if protocol_version == PROTOCOL_VERSION => {
                Ok(ResponseBody::Hello {
                    protocol_version: PROTOCOL_VERSION,
                })
            }
            Request::Hello { .. } => Err(error(
                ErrorCode::UnsupportedProtocol,
                "the window and the core are different versions",
            )),
            Request::StartSession { cwd, prompt } => {
                let cwd = PathBuf::from(cwd);
                if !cwd.is_dir() {
                    return Err(error(
                        ErrorCode::InvalidRequest,
                        "the project folder does not exist",
                    ));
                }
                let session_id = self
                    .core
                    .start_session(cwd, prompt)
                    .await
                    .map_err(core_error)?;
                Ok(ResponseBody::SessionStarted { session_id })
            }
            Request::SendMessage {
                session_id,
                text,
                delivery,
            } => {
                self.core
                    .send_message(&session_id, text, delivery)
                    .await
                    .map_err(core_error)?;
                Ok(ResponseBody::Accepted)
            }
            Request::StopSession { session_id } => {
                self.core
                    .stop_session(&session_id)
                    .await
                    .map_err(core_error)?;
                Ok(ResponseBody::Accepted)
            }
            Request::AnswerPermission {
                request_id,
                fingerprint,
                decision,
            } => self
                .core
                .answer_permission(&request_id, &fingerprint, decision)
                .map(|()| ResponseBody::Accepted)
                .map_err(|refusal| {
                    error(ErrorCode::UnknownPermissionRequest, &refusal.to_string())
                }),
            Request::ListSessions => Ok(ResponseBody::Sessions {
                sessions: self.core.sessions().map_err(core_error)?,
            }),
            Request::ReplayEvents {
                session_id,
                after_seq,
            } => Ok(ResponseBody::Events {
                events: self
                    .core
                    .events_after(&session_id, after_seq)
                    .map_err(core_error)?,
            }),
            Request::AskPermission { .. } => Err(forbidden()),
        }
    }
}

fn forbidden() -> RpcError {
    error(
        ErrorCode::Forbidden,
        "this connection may not send this request",
    )
}

fn error(code: ErrorCode, message: &str) -> RpcError {
    RpcError {
        code,
        message: message.to_owned(),
        agent_state: None,
    }
}

fn core_error(failure: CoreError) -> RpcError {
    match failure {
        CoreError::UnknownSession => error(ErrorCode::UnknownSession, "no such running session"),
        CoreError::AgentNotReady(state) => RpcError {
            code: ErrorCode::AgentNotReady,
            message: "the agent cannot be started".to_owned(),
            agent_state: Some(state),
        },
        CoreError::Store(_) => error(ErrorCode::Internal, "the event store failed"),
    }
}
