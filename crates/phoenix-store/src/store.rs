use crate::error::StoreError;
use crate::key::DatabaseKey;
use crate::mask::mask_json;
use crate::schema::{MIGRATIONS, open_current};
use phoenix_protocol::{Event, EventKind};
use rusqlite::{Connection, Row, params};
use std::path::Path;

/// The encrypted, append-only event log.
pub struct Store {
    connection: Connection,
}

impl Store {
    pub fn open(path: &Path, key: &DatabaseKey) -> Result<Self, StoreError> {
        let connection = open_current(path, key, MIGRATIONS)?;
        Ok(Self { connection })
    }

    /// Writes one event and returns it as stored: with its sequence number
    /// and with secrets masked.
    pub fn append(
        &self,
        session_id: &str,
        at_ms: u64,
        kind: &EventKind,
    ) -> Result<Event, StoreError> {
        if *kind == EventKind::Unknown {
            return Err(StoreError::UnknownEvent);
        }
        let mut payload = serde_json::to_value(kind)?;
        mask_json(&mut payload);
        self.connection.execute(
            "INSERT INTO events (session_id, at_ms, payload) VALUES (?1, ?2, ?3)",
            params![session_id, to_sql_integer(at_ms)?, payload.to_string()],
        )?;
        Ok(Event {
            seq: from_sql_integer(self.connection.last_insert_rowid())?,
            session_id: session_id.to_owned(),
            at_ms,
            kind: serde_json::from_value(payload)?,
        })
    }

    /// The session's events after `after_seq`, oldest first; pass 0 for all.
    pub fn events_after(&self, session_id: &str, after_seq: u64) -> Result<Vec<Event>, StoreError> {
        self.select_events(
            "SELECT seq, session_id, at_ms, payload FROM events
             WHERE session_id = ?1 AND seq > ?2 ORDER BY seq",
            params![session_id, to_sql_integer(after_seq)?],
        )
    }

    /// Events whose content contains `needle`, oldest first.
    // A full scan; the search index replaces it when history search lands.
    pub fn search(&self, needle: &str) -> Result<Vec<Event>, StoreError> {
        self.select_events(
            "SELECT seq, session_id, at_ms, payload FROM events
             WHERE instr(payload, ?1) > 0 ORDER BY seq",
            params![needle],
        )
    }

    fn select_events(
        &self,
        sql: &str,
        parameters: &[&dyn rusqlite::ToSql],
    ) -> Result<Vec<Event>, StoreError> {
        let mut statement = self.connection.prepare(sql)?;
        let rows = statement.query_map(parameters, read_row)?;
        let mut events = Vec::new();
        for row in rows {
            let (seq, session_id, at_ms, payload) = row?;
            let kind: EventKind = serde_json::from_str(&payload)?;
            // Written by a newer version; readers skip what they do not know.
            if kind == EventKind::Unknown {
                continue;
            }
            events.push(Event {
                seq: from_sql_integer(seq)?,
                session_id,
                at_ms: from_sql_integer(at_ms)?,
                kind,
            });
        }
        Ok(events)
    }
}

fn read_row(row: &Row) -> rusqlite::Result<(i64, String, i64, String)> {
    Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?))
}

fn to_sql_integer(value: u64) -> Result<i64, StoreError> {
    i64::try_from(value)
        .map_err(|error| rusqlite::Error::ToSqlConversionFailure(error.into()).into())
}

fn from_sql_integer(value: i64) -> Result<u64, StoreError> {
    u64::try_from(value).map_err(|_| rusqlite::Error::IntegralValueOutOfRange(0, value).into())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::test_support::test_dir;
    use phoenix_protocol::AgentKind;

    fn open_store(name: &str) -> (Store, std::path::PathBuf) {
        let path = test_dir(name).join("phoenix.db");
        let key = DatabaseKey::from_bytes(&[9; crate::KEY_LEN]).expect("valid length");
        (Store::open(&path, &key).expect("store opens"), path)
    }

    fn user_message(text: &str) -> EventKind {
        EventKind::UserMessage {
            text: text.to_owned(),
        }
    }

    #[test]
    fn appended_events_get_increasing_sequence_numbers() {
        let (store, _) = open_store("sequence");

        let first = store
            .append("s-1", 10, &user_message("bir"))
            .expect("event is written");
        let second = store
            .append("s-2", 20, &user_message("iki"))
            .expect("event is written");

        assert_eq!((first.seq, second.seq), (1, 2));
        assert_eq!(second.at_ms, 20);
    }

    #[test]
    fn replay_returns_only_the_session_events_after_the_given_one() {
        let (store, _) = open_store("replay");
        store
            .append("s-1", 1, &user_message("bir"))
            .expect("event is written");
        store
            .append("s-2", 2, &user_message("başka oturum"))
            .expect("event is written");
        let third = store
            .append("s-1", 3, &user_message("üç"))
            .expect("event is written");

        let replayed = store.events_after("s-1", 1).expect("events are readable");

        assert_eq!(replayed, vec![third]);
        assert_eq!(
            store
                .events_after("s-1", 0)
                .expect("events are readable")
                .len(),
            2
        );
    }

    #[test]
    fn stored_event_cannot_be_changed_or_removed() {
        let (store, _) = open_store("append-only");
        let written = store
            .append("s-1", 1, &user_message("kalıcı"))
            .expect("event is written");

        let update = store
            .connection
            .execute("UPDATE events SET payload = '{}'", []);
        let delete = store.connection.execute("DELETE FROM events", []);

        assert!(
            update
                .expect_err("update is rejected")
                .to_string()
                .contains("append-only")
        );
        assert!(
            delete
                .expect_err("delete is rejected")
                .to_string()
                .contains("append-only")
        );
        assert_eq!(
            store.events_after("s-1", 0).expect("events are readable"),
            vec![written]
        );
    }

    #[test]
    fn event_of_a_newer_version_is_skipped_on_replay() {
        let (store, _) = open_store("newer-event");
        store
            .connection
            .execute(
                "INSERT INTO events (session_id, at_ms, payload) VALUES ('s-1', 1, ?1)",
                [r#"{"type":"hologram_projected","beam":"amber"}"#],
            )
            .expect("row is inserted");
        let known = store
            .append("s-1", 2, &user_message("bilinen"))
            .expect("event is written");

        assert_eq!(
            store.events_after("s-1", 0).expect("events are readable"),
            vec![known]
        );
    }

    #[test]
    fn unknown_event_cannot_be_written() {
        let (store, _) = open_store("unknown");
        let outcome = store.append("s-1", 1, &EventKind::Unknown);
        assert!(matches!(outcome, Err(StoreError::UnknownEvent)));
    }

    #[test]
    fn file_on_disk_is_not_a_readable_sqlite_database() {
        let (store, path) = open_store("encrypted");
        let started = EventKind::SessionStarted {
            agent: AgentKind::Claude,
            agent_session_id: None,
            model: None,
            cli_version: None,
            cwd: "C:/projeler/açık metin işareti".to_owned(),
        };
        store.append("s-1", 1, &started).expect("event is written");
        drop(store);

        let bytes = std::fs::read(&path).expect("file is readable");
        let contains = |needle: &[u8]| bytes.windows(needle.len()).any(|window| window == needle);

        assert!(!contains(b"SQLite format 3"));
        assert!(!contains("açık metin işareti".as_bytes()));
        assert!(!contains(b"session_started"));
    }
}
