//! How an agent comes to wait for another one or for a file, and how it is
//! told that the waiting is over.

use super::Shared;
use crate::changed;
use crate::handoff;
use crate::memory::project_of;
use crate::room::{RoomAnswer, RoomUser, shown};
use crate::session::lock;
use crate::waits::{FILES_TOLD, Happened, Woken};
use phoenix_permission::{can_enforce, is_inside};
use phoenix_protocol::{AgentPermissions, EventKind, LONGEST_ROOM_PATH, RoomWaitFor};
use serde_json::Value;
use std::path::{Component, Path, PathBuf};
use std::sync::Arc;

/// Whoever watches files only reads in the turn it gets.
const READING: AgentPermissions = AgentPermissions {
    write_files: false,
    run_commands: false,
    ..AgentPermissions::ALL
};

impl Shared {
    /// Called for a room that is open to the session.
    pub(super) fn wait_in_room(
        &self,
        session_id: &str,
        input: &Value,
        user: &RoomUser,
    ) -> RoomAnswer {
        let limit = self.turn_limit(session_id);
        let (agent, path) = (input["agent"].as_str(), input["path"].as_str());
        let begun = match (agent, path) {
            (Some(name), None) => {
                let or_needs_user = input["or_needs_user"].as_bool().unwrap_or(false);
                self.wait_for_agent(name, or_needs_user, user, limit)
            }
            (None, Some(path)) => self.watch(session_id, path, user, limit),
            _ => Err("Give the name of an agent, or a path to watch.".to_owned()),
        };
        match begun {
            Ok(what) => RoomAnswer::done(format!(
                "You are told once {what}. End your turn: it comes to you as a message."
            )),
            Err(refused) => RoomAnswer::refused(refused),
        }
    }

    fn wait_for_agent(
        &self,
        name: &str,
        or_needs_user: bool,
        user: &RoomUser,
        limit: Option<AgentPermissions>,
    ) -> Result<String, String> {
        let Some(other) = user.named(name) else {
            return Err(
                "Refused: nobody in the room has that name. room_read shows who is there."
                    .to_owned(),
            );
        };
        if other.session_id == user.member.session_id {
            return Err("Refused: that is you.".to_owned());
        }
        let until = RoomWaitFor::Agent {
            member: other.clone(),
            or_needs_user,
        };
        // First, so that a turn that ends meanwhile is not missed.
        self.rooms
            .waits
            .begin(&user.project, &user.member, until, limit);
        let working = self.recorder.sessions_in_a_turn().unwrap_or_default();
        if !working.contains(&other.session_id) {
            self.rooms.waits.close(&user.member.session_id);
            return Err(format!(
                "Refused: {} is not working now, so there is nothing to wait for. room_read \
                 shows what it wrote.",
                other.name
            ));
        }
        Ok(format!("{} has ended its turn", other.name))
    }

    fn watch(
        &self,
        session_id: &str,
        raw: &str,
        user: &RoomUser,
        limit: Option<AgentPermissions>,
    ) -> Result<String, String> {
        if self.recorder.holds_secret(session_id, raw) {
            return Err("Refused: that is shaped like a key or a password.".to_owned());
        }
        let limit = limit.unwrap_or(AgentPermissions::ALL).within(READING);
        let me = &user.member;
        let own = user.permissions;
        if !can_enforce(me.agent, own.within(limit)) {
            return Err(
                "Refused: Phoenix cannot hold you to only reading, so you cannot watch files. \
                 Wait for an agent instead."
                    .to_owned(),
            );
        }
        let Some(path) = path_in_project(raw, &user.project) else {
            return Err("Refused: give a path below the project's folder.".to_owned());
        };
        let what = format!("another agent has changed a file at {path}");
        let until = RoomWaitFor::Files { path };
        self.rooms
            .waits
            .begin(&user.project, me, until, Some(limit));
        Ok(what)
    }

    /// A turn of the session is over.
    pub(crate) fn turn_ended(self: &Arc<Self>, session_id: &str, goes_on: bool) {
        let Some(project) = self.project_of_session(session_id) else {
            return;
        };
        self.tell_waiting(session_id, &project, &Happened::TurnEnded { goes_on });
        let watched = self.rooms.waits.watched(session_id, &project);
        if watched.is_empty() {
            return;
        }
        let Some(user) = self.room_user(session_id) else {
            return;
        };
        let Some((folder, since)) = self.last_turn(session_id) else {
            return;
        };
        let (shared, session_id) = (Arc::clone(self), session_id.to_owned());
        tokio::task::spawn_blocking(move || {
            let files: Vec<String> = watched
                .iter()
                .flat_map(|path| changed::since(&folder, path, since, FILES_TOLD))
                .collect();
            let changed = Happened::FilesChanged {
                by: &user.member,
                files: &files,
            };
            shared.tell_waiting(&session_id, &project, &changed);
        });
    }

    /// A card of the session waits for the user.
    pub(super) fn needs_user(&self, session_id: &str) {
        let shared = self.itself.get().and_then(std::sync::Weak::upgrade);
        if let (Some(shared), Some(project)) = (shared, self.project_of_session(session_id)) {
            shared.tell_waiting(session_id, &project, &Happened::NeedsUser);
        }
    }

    pub(crate) fn is_gone(self: &Arc<Self>, session_id: &str) {
        if let Some(project) = self.project_of_session(session_id) {
            self.tell_waiting(session_id, &project, &Happened::Gone);
        }
    }

    fn tell_waiting(self: &Arc<Self>, session_id: &str, project: &str, happened: &Happened<'_>) {
        for woken in self.rooms.waits.over(session_id, project, happened) {
            let shared = Arc::clone(self);
            // The session that did it does not wait for the others.
            tokio::spawn(async move { shared.wake_up(woken).await });
        }
    }

    async fn wake_up(&self, woken: Woken) {
        // One that has ended meanwhile, or may no longer work here.
        let Some(user) = self.room_user(&woken.session_id) else {
            return;
        };
        match self.rooms.wake(&user, woken.event, woken.limit) {
            Ok(Some(mail)) => {
                self.send_mail(mail).await;
            }
            Ok(None) => {}
            Err(failure) => eprintln!("phoenixd: {failure}"),
        }
    }

    fn project_of_session(&self, session_id: &str) -> Option<String> {
        let cwd = lock(&self.sessions).get(session_id)?.cwd.clone();
        Some(project_of(&cwd))
    }

    /// Where the session works and when the turn it was last in began.
    fn last_turn(&self, session_id: &str) -> Option<(PathBuf, u64)> {
        let record = self.recorder.events_after(session_id, 0).ok()?;
        let began = record.iter().rev().find(|event| {
            matches!(
                event.kind,
                EventKind::UserMessage { .. } | EventKind::HandoffDelivered { .. }
            )
        })?;
        Some((handoff::folder(&record)?, began.at_ms))
    }
}

/// The path as the project's folder knows it, on one line.
fn path_in_project(raw: &str, project: &str) -> Option<String> {
    let raw = shown(raw);
    if raw.is_empty() || raw.chars().count() > LONGEST_ROOM_PATH {
        return None;
    }
    let path = Path::new(&raw);
    let path = path.strip_prefix(project).unwrap_or(path);
    let stays_below = path
        .components()
        .all(|part| matches!(part, Component::Normal(_) | Component::CurDir));
    let inside = is_inside(&Path::new(project).join(path), Path::new(project));
    (stays_below && inside).then(|| path.display().to_string())
}
