//! What the agents of a room wait for: another one's turn to end, or a file
//! to change. Each waits for one thing, and is told of it once.

use crate::session::lock;
use phoenix_permission::is_inside;
use phoenix_protocol::{AgentPermissions, RoomEvent, RoomMember, RoomWait, RoomWaitFor};
use std::collections::HashMap;
use std::path::Path;
use std::sync::Mutex;

/// How many changed files an agent is told by name.
pub(crate) const FILES_TOLD: usize = 5;

struct Waiting {
    project: String,
    member: RoomMember,
    until: RoomWaitFor,
    /// What the turn was held to in which it began to wait.
    limit: Option<AgentPermissions>,
}

/// What one agent did that others may wait for.
pub(crate) enum Happened<'a> {
    /// Its turn has ended; `goes_on` with one that waited behind it.
    TurnEnded {
        goes_on: bool,
    },
    /// In the turn `by` has ended.
    FilesChanged {
        by: &'a RoomMember,
        files: &'a [String],
    },
    NeedsUser,
    Gone,
}

/// An agent whose waiting is over.
pub(crate) struct Woken {
    pub session_id: String,
    pub event: RoomEvent,
    pub limit: Option<AgentPermissions>,
}

#[derive(Default)]
pub(crate) struct Waits {
    /// By the session that waits.
    waiting: Mutex<HashMap<String, Waiting>>,
}

impl Waits {
    pub fn begin(
        &self,
        project: &str,
        member: &RoomMember,
        until: RoomWaitFor,
        limit: Option<AgentPermissions>,
    ) {
        let waiting = Waiting {
            project: project.to_owned(),
            member: member.clone(),
            until,
            limit,
        };
        lock(&self.waiting).insert(member.session_id.clone(), waiting);
    }

    pub fn close(&self, session_id: &str) {
        lock(&self.waiting).remove(session_id);
    }

    pub fn close_all_in(&self, project: &str) {
        lock(&self.waiting).retain(|_, waiting| waiting.project != project);
    }

    /// The paths that others than `session_id` watch.
    pub fn watched(&self, session_id: &str, project: &str) -> Vec<String> {
        lock(&self.waiting)
            .iter()
            .filter(|(waiter, waiting)| *waiter != session_id && waiting.project == project)
            .filter_map(|(_, waiting)| match &waiting.until {
                RoomWaitFor::Files { path } => Some(path.clone()),
                RoomWaitFor::Agent { .. } => None,
            })
            .collect()
    }

    pub fn in_project(&self, project: &str) -> Vec<RoomWait> {
        let mut waits: Vec<RoomWait> = lock(&self.waiting)
            .values()
            .filter(|waiting| waiting.project == project)
            .map(|waiting| RoomWait {
                member: waiting.member.clone(),
                until: waiting.until.clone(),
            })
            .collect();
        waits.sort_by(|one, other| one.member.name.cmp(&other.member.name));
        waits
    }

    /// The agents that had waited for this, which `session_id` of `project`
    /// did.
    pub fn over(&self, session_id: &str, project: &str, happened: &Happened<'_>) -> Vec<Woken> {
        lock(&self.waiting)
            .extract_if(|waiter, waiting| {
                waiter != session_id && event_for(waiting, session_id, project, happened).is_some()
            })
            .filter_map(|(waiter, waiting)| {
                let event = event_for(&waiting, session_id, project, happened)?;
                Some(Woken {
                    session_id: waiter,
                    event,
                    limit: waiting.limit,
                })
            })
            .collect()
    }
}

fn event_for(
    waiting: &Waiting,
    session_id: &str,
    project: &str,
    happened: &Happened<'_>,
) -> Option<RoomEvent> {
    match &waiting.until {
        RoomWaitFor::Agent {
            member,
            or_needs_user,
        } if member.session_id == session_id => {
            let member = member.clone();
            match happened {
                Happened::TurnEnded { goes_on: false } => Some(RoomEvent::Stopped { member }),
                Happened::NeedsUser if *or_needs_user => Some(RoomEvent::NeedsUser { member }),
                Happened::Gone => Some(RoomEvent::Ended { member }),
                Happened::TurnEnded { .. }
                | Happened::FilesChanged { .. }
                | Happened::NeedsUser => None,
            }
        }
        RoomWaitFor::Agent { .. } => None,
        RoomWaitFor::Files { path } => {
            let Happened::FilesChanged { by, files } = happened else {
                return None;
            };
            if waiting.project != project {
                return None;
            }
            // Each agent may have a worktree of its own, so both are seen
            // from the project's folder.
            let place = |path: &str| Path::new(project).join(path);
            let files: Vec<String> = files
                .iter()
                .filter(|file| is_inside(&place(file), &place(path)))
                .take(FILES_TOLD)
                .cloned()
                .collect();
            (!files.is_empty()).then(|| RoomEvent::Changed {
                member: (*by).clone(),
                files,
            })
        }
    }
}
