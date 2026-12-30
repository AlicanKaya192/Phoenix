//! The sessions in the rooms of their projects: who is there, what a call
//! of theirs does, and how a message gets to an agent.

use super::{Core, CoreError, Shared};
use crate::agent::AgentLauncher;
use crate::handoff::agent_name;
use crate::memory::project_of;
use crate::room::{Mail, Present, RoomAnswer, RoomUser};
use crate::session::{Command, Message, lock};
use phoenix_permission::{
    DenyReason, Policy, RoomGate, ToolCall, Verdict, room_tool, room_tool_name,
};
use phoenix_protocol::{
    AgentKind, AgentPermissions, Delivery, EventKind, RoomMember, RoomRefusal, RoomReply,
    RoomRequest, RoomTool,
};
use serde_json::Value;
use std::path::Path;
use std::sync::Arc;
use tokio::sync::oneshot;

/// A session without a project has no room, and a local model no tools.
fn can_be_in_a_room(agent: AgentKind, confined: bool) -> bool {
    !confined && agent.takes_tools()
}

impl Shared {
    /// Whether an agent that starts now is given the tools for the room. A
    /// thread of Codex takes tools only when it begins, and the user may
    /// open the room later, so it always has them; each call is decided on.
    pub(crate) fn has_room_tools(&self, agent: AgentKind, cwd: &Path, confined: bool) -> bool {
        can_be_in_a_room(agent, confined)
            && (agent == AgentKind::Codex || self.rooms.is_open(&project_of(cwd)))
    }

    /// The way to the room's tools for an agent that is about to start.
    /// Codex calls them in its own stream; for it the key only says that it
    /// has them.
    pub(crate) fn room_key(
        &self,
        agent: AgentKind,
        session_id: &str,
        cwd: &Path,
        confined: bool,
    ) -> Option<String> {
        self.rooms.drop_key(session_id);
        self.has_room_tools(agent, cwd, confined)
            .then(|| self.rooms.new_key(session_id, &project_of(cwd)))
    }

    pub(crate) fn room_notice(&self, session_id: &str, cwd: &Path) -> Option<String> {
        self.rooms.notice(session_id, &project_of(cwd))
    }

    /// The agents that run in the project and may work there.
    fn present_in(&self, project: &str) -> Vec<Present> {
        let mut running: Vec<_> = lock(&self.sessions)
            .iter()
            .filter(|(_, entry)| {
                can_be_in_a_room(entry.agent, entry.confined) && !entry.commands.is_closed()
            })
            .map(|(id, entry)| {
                let definition_id = entry.definition_id.clone();
                (id.clone(), entry.agent, entry.cwd.clone(), definition_id)
            })
            .collect();
        running.sort_by(|one, other| one.0.cmp(&other.0));
        running
            .into_iter()
            .filter(|(_, agent, cwd, _)| self.allows(*agent) && project_of(cwd) == project)
            .map(|(session_id, agent, _, definition_id)| {
                let definition = definition_id.as_deref().and_then(|id| self.definition(id));
                let wanted = definition.map_or_else(
                    || agent_name(agent).to_owned(),
                    |definition| definition.name,
                );
                Present {
                    permissions: self.permissions_of(definition_id.as_deref()),
                    member: RoomMember {
                        name: self.rooms.name_of(&session_id, &wanted),
                        session_id,
                        agent,
                    },
                }
            })
            .collect()
    }

    pub(super) fn room_user(&self, session_id: &str) -> Option<RoomUser> {
        let cwd = lock(&self.sessions).get(session_id)?.cwd.clone();
        let project = project_of(&cwd);
        let present = self.present_in(&project);
        let me = present
            .iter()
            .find(|present| present.member.session_id == session_id)?;
        Some(RoomUser {
            member: me.member.clone(),
            permissions: self.policy_for(session_id)?.permissions,
            project,
            present,
        })
    }

    /// The rules that hold for this very call: only of one for the room it
    /// has to be known what it would do.
    pub(super) fn policy_for_call(&self, session_id: &str, call: ToolCall<'_>) -> Option<Policy> {
        let policy = self.with_computer(self.policy_for(session_id)?, session_id, call);
        let policy = self.with_browser(policy, session_id, call);
        let policy = self.with_phone(policy, session_id, call);
        let Some(tool) = room_tool(call.tool) else {
            return Some(policy);
        };
        let room = self.room_user(session_id).map_or(RoomGate::Closed, |user| {
            self.rooms.gate(tool, call.input, &user)
        });
        Some(Policy { room, ..policy })
    }

    /// The user has said yes to a call; if it was one agent's first message
    /// to another, the next ones go unasked.
    pub(super) fn agree_to_room_post(&self, session_id: &str, call: ToolCall<'_>) {
        if room_tool(call.tool) == Some(RoomTool::Post)
            && let Some(user) = self.room_user(session_id)
        {
            self.rooms.agree(call.input, &user);
        }
    }

    /// One call of a tool for the room, from the session's own agent. It was
    /// decided on before where a hook asked; one that comes without, as from
    /// Codex or from a program that found the key, is decided on here.
    pub(crate) async fn use_room(
        self: &Arc<Self>,
        session_id: &str,
        tool: RoomTool,
        input: &Value,
    ) -> RoomAnswer {
        let name = room_tool_name(tool);
        let call = ToolCall { tool: &name, input };
        let verdict = self
            .policy_for_call(session_id, call)
            .map_or(Verdict::Deny(DenyReason::Room), |policy| {
                policy.evaluate(call)
            });
        match verdict {
            Verdict::Allow => {}
            Verdict::Deny(DenyReason::Room) => return RoomAnswer::closed(),
            Verdict::Deny(_) | Verdict::Ask(_) => {
                let answer = self.decide(session_id, None, &name, input).await;
                if !answer.allow {
                    return RoomAnswer::refused(answer.message);
                }
            }
        }
        let Some(user) = self.room_user(session_id) else {
            return RoomAnswer::closed();
        };
        if tool == RoomTool::Ask {
            return self.ask_up(session_id, input, &user).await;
        }
        if tool == RoomTool::Wait {
            return self.wait_in_room(session_id, input, &user);
        }
        let (answer, mail) = self.rooms.serve(tool, input, &user);
        if let Some(mail) = mail
            && !self.send_mail(mail).await
        {
            return RoomAnswer::refused("The agent ended before the message reached it.");
        }
        answer
    }

    /// Hands a message to the agent it is for, on that session's record
    /// first. It waits behind whatever the agent is at. Whether the session
    /// took it.
    pub(super) async fn send_mail(&self, mail: Mail) -> bool {
        let commands = lock(&self.sessions)
            .get(&mail.to_session_id)
            .map(|entry| entry.commands.clone());
        let is_recorded = self
            .recorder
            .record(&mail.to_session_id, &mail.received())
            .is_ok();
        if is_recorded && let Some(commands) = commands {
            let (taken, _) = oneshot::channel();
            let command = Command::Send {
                message: mail.message(),
                delivery: Delivery::Queue,
                taken,
            };
            if commands.send(command).await.is_ok() {
                return true;
            }
        }
        self.rooms.settle(&mail.id, false);
        let failed = EventKind::HandoffFailed {
            handoff_id: mail.id,
        };
        // Whoever wrote it learns of the failure either way.
        let _ = self.recorder.record(&mail.to_session_id, &failed);
        false
    }

    /// The turn that `message` begins may do no more than whoever wrote it.
    /// One that only goes on stays what it was.
    pub(crate) fn hold_turn(&self, session_id: &str, message: &Message) {
        if message.goes_on {
            return;
        }
        if let Some(entry) = lock(&self.sessions).get_mut(session_id) {
            entry.turn_limit = message.limit;
        }
    }

    pub(super) fn turn_limit(&self, session_id: &str) -> Option<AgentPermissions> {
        lock(&self.sessions).get(session_id)?.turn_limit
    }
}

impl<L: AgentLauncher> Core<L> {
    /// One call of a tool for the room, through the helper.
    pub async fn use_room(&self, key: &str, tool: RoomTool, input: &Value) -> RoomAnswer {
        match self.shared.rooms.session_of(key) {
            Some(session_id) => self.shared.use_room(&session_id, tool, input).await,
            None => RoomAnswer::closed(),
        }
    }

    /// In how many projects the room is open.
    pub fn open_rooms(&self) -> usize {
        self.shared.rooms.open_ones()
    }

    /// Answers the window; everything here is the user's own doing.
    pub async fn room(&self, request: RoomRequest) -> Result<RoomReply, CoreError> {
        let rooms = &self.shared.rooms;
        let (folder, outcome) = match request {
            RoomRequest::View { folder } => (folder, Ok(())),
            RoomRequest::SetOpen { folder, open } => {
                rooms.set_open(&project_at(&folder), open)?;
                (folder, Ok(()))
            }
            RoomRequest::SetLeader { folder, session_id } => {
                let outcome = self.set_leader(&project_at(&folder), session_id)?;
                (folder, outcome)
            }
            RoomRequest::Post {
                folder,
                to,
                text,
                no_reply,
            } => {
                let project = project_at(&folder);
                let present = self.shared.present_in(&project);
                let posted =
                    rooms.post_of_user(&project, to.as_deref(), &text, no_reply, &present)?;
                let outcome = match posted {
                    Ok(mails) => {
                        for mail in mails {
                            // What did not arrive says so in the room.
                            self.shared.send_mail(mail).await;
                        }
                        Ok(())
                    }
                    Err(reason) => Err(reason),
                };
                (folder, outcome)
            }
            RoomRequest::AddNote { folder, text } => {
                let outcome = rooms.add_note_of_user(&project_at(&folder), &text)?;
                (folder, outcome)
            }
            RoomRequest::DeleteNote { folder, id } => {
                rooms.delete_note(&project_at(&folder), &id)?;
                (folder, Ok(()))
            }
        };
        if let Err(reason) = outcome {
            return Ok(RoomReply::Refused { reason });
        }
        let project = project_at(&folder);
        let present = self.shared.present_in(&project);
        Ok(RoomReply::Room {
            room: rooms.view(&project, present)?,
        })
    }

    /// Only an agent that is in the room can be made its leader.
    fn set_leader(
        &self,
        project: &str,
        session_id: Option<String>,
    ) -> Result<Result<(), RoomRefusal>, CoreError> {
        let present = self.shared.present_in(project);
        let is_there = |id: &String| {
            present
                .iter()
                .any(|present| present.member.session_id == *id)
        };
        if !session_id.as_ref().is_none_or(is_there) {
            return Ok(Err(RoomRefusal::Gone));
        }
        self.shared.rooms.set_leader(project, session_id)?;
        Ok(Ok(()))
    }
}

fn project_at(folder: &str) -> String {
    project_of(Path::new(folder))
}
