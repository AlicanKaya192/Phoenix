//! What was written in the projects' rooms, and the notes kept there. The
//! messages only grow; a note can be deleted, and like every deleted text it
//! is then written over (see `schema.rs`).

use crate::error::StoreError;
use crate::mask::mask_secrets;
use crate::store::{Store, from_sql_integer, to_sql_integer};
use phoenix_protocol::{RoomAuthor, RoomFate, RoomMessage, RoomNote};
use rusqlite::{Connection, Params, params};
use serde_json::json;

/// The first schema that keeps rooms.
pub(crate) const ROOMS_SINCE: u32 = 6;
const MESSAGE: &str =
    "seq, id, project, at_ms, by_user, author, target, text, no_reply, step, fate";
const NOTE: &str = "id, project, at_ms, author, text";

/// A message as the file holds it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StoredRoomMessage {
    /// Also stands for its way to the agents it is for.
    pub id: String,
    /// The project's folder.
    pub project: String,
    pub message: RoomMessage,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StoredRoomNote {
    pub project: String,
    pub note: RoomNote,
}

impl Store {
    /// Writes a message and gives its place in the room; the one it has is
    /// not looked at.
    pub fn add_room_message(&self, stored: &StoredRoomMessage) -> Result<u64, StoreError> {
        let mut stored = stored.clone();
        let text = mask_secrets(&stored.message.text).into_owned();
        stored.message.text = text;
        insert_message(&self.connection, &stored, None)?;
        from_sql_integer(self.connection.last_insert_rowid())
    }

    /// The last `limit` messages of the project, the oldest first.
    pub fn room_messages(&self, project: &str, limit: u32) -> Result<Vec<RoomMessage>, StoreError> {
        let mut messages = select_messages(
            &self.connection,
            "WHERE project = ?1 ORDER BY seq DESC LIMIT ?2",
            params![project, limit],
        )?;
        messages.reverse();
        Ok(messages.into_iter().map(|stored| stored.message).collect())
    }

    /// The user's last message in the project's room and everything after it,
    /// the oldest first; all there is where the user wrote none.
    pub fn room_since_user(&self, project: &str) -> Result<Vec<RoomMessage>, StoreError> {
        let messages = select_messages(
            &self.connection,
            "WHERE project = ?1 AND seq >= (
                 SELECT coalesce(max(seq), 0) FROM room_messages
                 WHERE project = ?1 AND by_user = 1)
             ORDER BY seq",
            params![project],
        )?;
        Ok(messages.into_iter().map(|stored| stored.message).collect())
    }

    /// The place of the last message in the project's room; 0 without one.
    pub fn last_room_message(&self, project: &str) -> Result<u64, StoreError> {
        let last = self.connection.query_row(
            "SELECT coalesce(max(seq), 0) FROM room_messages WHERE project = ?1",
            params![project],
            |row| row.get(0),
        )?;
        from_sql_integer(last)
    }

    /// Notes that a message got to an agent or was lost on its way. One that
    /// reached somebody is not lost.
    pub fn settle_room_message(&self, id: &str, delivered: bool) -> Result<(), StoreError> {
        let (fate, before) = if delivered {
            (RoomFate::Delivered, [RoomFate::OnItsWay, RoomFate::Lost])
        } else {
            (RoomFate::Lost, [RoomFate::OnItsWay; 2])
        };
        self.connection.execute(
            "UPDATE room_messages SET fate = ?2 WHERE id = ?1 AND fate IN (?3, ?4)",
            params![id, written(fate), written(before[0]), written(before[1])],
        )?;
        Ok(())
    }

    /// No session runs any more that could still get a message.
    pub fn lose_room_messages_on_their_way(&self) -> Result<(), StoreError> {
        self.connection.execute(
            "UPDATE room_messages SET fate = ?1 WHERE fate = ?2",
            params![written(RoomFate::Lost), written(RoomFate::OnItsWay)],
        )?;
        Ok(())
    }

    /// The notes of the project's room, the newest first.
    pub fn room_notes(&self, project: &str) -> Result<Vec<RoomNote>, StoreError> {
        let notes = select_notes(
            &self.connection,
            "WHERE project = ?1 ORDER BY at_ms DESC, rowid DESC",
            params![project],
        )?;
        Ok(notes.into_iter().map(|stored| stored.note).collect())
    }

    pub fn add_room_note(&self, stored: &StoredRoomNote) -> Result<(), StoreError> {
        let mut stored = stored.clone();
        let text = mask_secrets(&stored.note.text).into_owned();
        stored.note.text = text;
        insert_note(&self.connection, &stored)
    }

    /// The text is written over, not only let go of.
    pub fn delete_room_note(&self, project: &str, id: &str) -> Result<(), StoreError> {
        self.connection.execute(
            "DELETE FROM room_notes WHERE project = ?1 AND id = ?2",
            params![project, id],
        )?;
        Ok(())
    }
}

/// Every message of every room.
pub(crate) fn every_room_message(
    connection: &Connection,
) -> Result<Vec<StoredRoomMessage>, StoreError> {
    select_messages(connection, "ORDER BY seq", [])
}

pub(crate) fn every_room_note(connection: &Connection) -> Result<Vec<StoredRoomNote>, StoreError> {
    select_notes(connection, "ORDER BY rowid", [])
}

/// `seq` is the place of a message of another store; a new one gets the next.
pub(crate) fn insert_message(
    connection: &Connection,
    stored: &StoredRoomMessage,
    seq: Option<u64>,
) -> Result<(), StoreError> {
    let RoomMessage {
        seq: _,
        at_ms,
        from,
        to,
        text,
        no_reply,
        step,
        fate,
    } = &stored.message;
    connection.execute(
        &format!(
            "INSERT INTO room_messages ({MESSAGE})
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)"
        ),
        params![
            seq.map(to_sql_integer).transpose()?,
            stored.id,
            stored.project,
            to_sql_integer(*at_ms)?,
            *from == RoomAuthor::User,
            json!(from).to_string(),
            json!(to).to_string(),
            text,
            no_reply,
            step,
            written(*fate)
        ],
    )?;
    Ok(())
}

pub(crate) fn insert_note(
    connection: &Connection,
    stored: &StoredRoomNote,
) -> Result<(), StoreError> {
    let RoomNote {
        id,
        at_ms,
        by,
        text,
    } = &stored.note;
    connection.execute(
        &format!("INSERT INTO room_notes ({NOTE}) VALUES (?1, ?2, ?3, ?4, ?5)"),
        params![
            id,
            stored.project,
            to_sql_integer(*at_ms)?,
            json!(by).to_string(),
            text
        ],
    )?;
    Ok(())
}

fn select_messages(
    connection: &Connection,
    which: &str,
    values: impl Params,
) -> Result<Vec<StoredRoomMessage>, StoreError> {
    let mut statement =
        connection.prepare(&format!("SELECT {MESSAGE} FROM room_messages {which}"))?;
    let mut rows = statement.query(values)?;
    let mut messages = Vec::new();
    while let Some(row) = rows.next()? {
        messages.push(StoredRoomMessage {
            id: row.get("id")?,
            project: row.get("project")?,
            message: RoomMessage {
                seq: from_sql_integer(row.get("seq")?)?,
                at_ms: from_sql_integer(row.get("at_ms")?)?,
                from: serde_json::from_str(&row.get::<_, String>("author")?)?,
                to: serde_json::from_str(&row.get::<_, String>("target")?)?,
                text: row.get("text")?,
                no_reply: row.get("no_reply")?,
                step: row.get("step")?,
                fate: serde_json::from_value(row.get::<_, String>("fate")?.into())?,
            },
        });
    }
    Ok(messages)
}

fn select_notes(
    connection: &Connection,
    which: &str,
    values: impl Params,
) -> Result<Vec<StoredRoomNote>, StoreError> {
    let mut statement = connection.prepare(&format!("SELECT {NOTE} FROM room_notes {which}"))?;
    let mut rows = statement.query(values)?;
    let mut notes = Vec::new();
    while let Some(row) = rows.next()? {
        notes.push(StoredRoomNote {
            project: row.get("project")?,
            note: RoomNote {
                id: row.get("id")?,
                at_ms: from_sql_integer(row.get("at_ms")?)?,
                by: serde_json::from_str(&row.get::<_, String>("author")?)?,
                text: row.get("text")?,
            },
        });
    }
    Ok(notes)
}

/// As the protocol spells it.
fn written(fate: RoomFate) -> String {
    match serde_json::to_value(fate) {
        Ok(serde_json::Value::String(name)) => name,
        _ => unreachable!("a fate is written as its name"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::schema::{MIGRATIONS, open_current};
    use crate::test_support::test_dir;
    use crate::{DatabaseKey, MASK};
    use phoenix_protocol::{AgentKind, RoomMember, RoomTarget};
    use std::path::{Path, PathBuf};

    const PROJECT: &str = "C:/kod/odyssey";

    fn key() -> DatabaseKey {
        DatabaseKey::from_bytes(&[7; crate::KEY_LEN]).expect("valid length")
    }

    fn open(path: &Path) -> Store {
        Store::open(path, &key()).expect("store opens")
    }

    fn fresh(name: &str) -> (Store, PathBuf) {
        let path = test_dir(name).join("phoenix.db");
        (open(&path), path)
    }

    fn member(name: &str) -> RoomMember {
        RoomMember {
            session_id: format!("s-{name}"),
            agent: AgentKind::Codex,
            name: name.to_owned(),
        }
    }

    fn by(name: &str) -> RoomAuthor {
        if name == "user" {
            RoomAuthor::User
        } else {
            RoomAuthor::Agent {
                member: member(name),
            }
        }
    }

    fn message(id: &str, from: &str, text: &str) -> StoredRoomMessage {
        StoredRoomMessage {
            id: id.to_owned(),
            project: PROJECT.to_owned(),
            message: RoomMessage {
                seq: 0,
                at_ms: 40,
                from: by(from),
                to: RoomTarget::Agent {
                    member: member("Uygulayıcı"),
                },
                text: text.to_owned(),
                no_reply: false,
                step: (from != "user").then_some(1),
                fate: RoomFate::OnItsWay,
            },
        }
    }

    fn note(id: &str, at_ms: u64, text: &str) -> StoredRoomNote {
        StoredRoomNote {
            project: PROJECT.to_owned(),
            note: RoomNote {
                id: id.to_owned(),
                at_ms,
                by: by("Planlayıcı"),
                text: text.to_owned(),
            },
        }
    }

    fn texts(messages: Vec<RoomMessage>) -> Vec<String> {
        messages.into_iter().map(|message| message.text).collect()
    }

    #[test]
    fn room_outlives_the_program_and_keeps_its_order() {
        let (store, path) = fresh("room-reopen");
        for (id, from, text) in [
            ("1", "user", "bir"),
            ("2", "Planlayıcı", "iki"),
            ("3", "Planlayıcı", "üç"),
        ] {
            store
                .add_room_message(&message(id, from, text))
                .expect("written");
        }
        store
            .add_room_note(&note("n", 5, "Testler pytest"))
            .expect("kept");
        let before = store.room_messages(PROJECT, 9).expect("read");
        drop(store);

        let store = open(&path);

        assert_eq!(store.room_messages(PROJECT, 9).expect("read"), before);
        assert_eq!(texts(before), ["bir", "iki", "üç"]);
        assert_eq!(
            texts(store.room_messages(PROJECT, 2).expect("read")),
            ["iki", "üç"]
        );
        assert_eq!(store.last_room_message(PROJECT).expect("read"), 3);
        let notes = store.room_notes(PROJECT).expect("read");
        assert_eq!(notes, [note("n", 5, "Testler pytest").note]);
    }

    #[test]
    fn users_last_message_begins_what_counts() {
        let (store, _) = fresh("room-chain");
        for (id, from) in [("1", "Planlayıcı"), ("2", "user"), ("3", "user")] {
            store
                .add_room_message(&message(id, from, id))
                .expect("written");
        }
        assert_eq!(
            texts(store.room_since_user(PROJECT).expect("read")),
            ["3"],
            "the user's last one"
        );

        store
            .add_room_message(&message("4", "Planlayıcı", "4"))
            .expect("written");

        assert_eq!(
            texts(store.room_since_user(PROJECT).expect("read")),
            ["3", "4"]
        );
        assert_eq!(store.room_since_user("C:/kod/baska").expect("read"), []);
        assert_eq!(store.last_room_message("C:/kod/baska").expect("read"), 0);
    }

    #[test]
    fn message_that_reached_somebody_is_not_lost() {
        let (store, _) = fresh("room-fate");
        store
            .add_room_message(&message("1", "user", "bir"))
            .expect("written");
        let fate = || store.room_messages(PROJECT, 9).expect("read")[0].fate;

        store.settle_room_message("1", false).expect("settled");
        assert_eq!(fate(), RoomFate::Lost);
        store.settle_room_message("1", true).expect("settled");
        assert_eq!(fate(), RoomFate::Delivered);
        store.settle_room_message("1", false).expect("settled");
        assert_eq!(fate(), RoomFate::Delivered);
    }

    #[test]
    fn only_what_was_on_its_way_is_lost_when_nothing_runs() {
        let (store, _) = fresh("room-stopped");
        for id in ["1", "2"] {
            store
                .add_room_message(&message(id, "user", id))
                .expect("written");
        }
        store.settle_room_message("1", true).expect("settled");

        store.lose_room_messages_on_their_way().expect("settled");

        let messages = store.room_messages(PROJECT, 9).expect("read");
        let fates: Vec<RoomFate> = messages.iter().map(|message| message.fate).collect();
        assert_eq!(fates, [RoomFate::Delivered, RoomFate::Lost]);
    }

    #[test]
    fn deleted_note_is_not_in_the_file_any_more() {
        let (store, _) = fresh("room-note-gone");
        for (id, at_ms) in [("a", 1), ("b", 2)] {
            store.add_room_note(&note(id, at_ms, id)).expect("kept");
        }
        let left = || -> Vec<String> {
            let notes = store.room_notes(PROJECT).expect("read");
            notes.into_iter().map(|note| note.id).collect()
        };
        assert_eq!(left(), ["b", "a"], "the newest first");

        store
            .delete_room_note("C:/kod/baska", "a")
            .expect("nothing of this project");
        assert_eq!(left(), ["b", "a"]);
        store.delete_room_note(PROJECT, "a").expect("deleted");

        assert_eq!(left(), ["b"]);
    }

    #[test]
    fn nothing_shaped_like_a_secret_is_written() {
        let (store, _) = fresh("room-mask");
        let secret = format!("ghp_{}", "a1B2".repeat(9));
        store
            .add_room_message(&message("1", "user", &secret))
            .expect("written");
        store.add_room_note(&note("n", 1, &secret)).expect("kept");

        assert!(store.room_messages(PROJECT, 9).expect("read")[0].text == MASK);
        assert!(store.room_notes(PROJECT).expect("read")[0].text == MASK);
    }

    #[test]
    fn store_from_before_the_rooms_gets_empty_ones() {
        let path = test_dir("room-old-schema").join("phoenix.db");
        let before = &MIGRATIONS[..ROOMS_SINCE as usize - 1];
        let old = open_current(&path, &key(), before).expect("the old store opens");
        assert!(old.prepare("SELECT * FROM room_messages").is_err());
        drop(old);

        let store = open(&path);

        assert_eq!(store.room_messages(PROJECT, 9).expect("read"), []);
        assert_eq!(store.room_notes(PROJECT).expect("read"), []);
    }
}
