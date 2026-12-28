//! Whole copies of a store: what a backup is read from and written to.
//!
//! The rows are read a few at a time and written into a new store of this
//! version's own form. SQLCipher's `sqlcipher_export` would do it in one
//! statement, but it would keep the store locked against new events for as
//! long as it takes, no row could be looked at before it is written, and
//! triggers of the file read would come along.

use crate::cards::{CARDS_SINCE, StoredCard, all_cards, insert_card};
use crate::error::StoreError;
use crate::key::DatabaseKey;
use crate::memory::{
    StoredMemory, StoredMemoryLine, every_line, every_memory, insert, insert_line,
};
use crate::room::{
    ROOMS_SINCE, StoredRoomMessage, StoredRoomNote, every_room_message, every_room_note,
    insert_message, insert_note,
};
use crate::schema::{begin_new, open_to_read, schema_version};
use crate::store::{from_sql_integer, to_sql_integer};
use rusqlite::{Connection, OptionalExtension, params};
use std::collections::BTreeSet;
use std::path::Path;

/// The first schema that keeps settings.
const SETTINGS_SINCE: u32 = 2;
/// The first schema that keeps what the agents remember.
const MEMORY_SINCE: u32 = 5;
/// The table only a copy has.
const ABOUT_TABLE: &str = "CREATE TABLE about_copy (
     made_at_ms INTEGER NOT NULL,
     version TEXT NOT NULL,
     events INTEGER NOT NULL,
     sessions INTEGER NOT NULL,
     scanned INTEGER NOT NULL
 ) STRICT;";

/// An event as the file holds it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StoredEvent {
    pub seq: i64,
    pub session_id: String,
    pub at_ms: i64,
    /// JSON.
    pub payload: String,
}

/// What a store holds at one moment. Events are never changed or removed,
/// so those up to `last_seq` can be read later just as well.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Moment {
    pub last_seq: i64,
    /// By name.
    pub settings: Vec<(String, String)>,
    /// Unlike events they change and go, so they are read at once.
    pub memories: Vec<StoredMemory>,
    pub memory_log: Vec<StoredMemoryLine>,
    pub cards: Vec<StoredCard>,
    pub room_messages: Vec<StoredRoomMessage>,
    pub room_notes: Vec<StoredRoomNote>,
}

/// What a copy says about itself.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AboutCopy {
    pub made_at_ms: u64,
    /// Of the Phoenix that made it.
    pub version: String,
    pub events: u32,
    pub sessions: u32,
    /// Somebody looked for secrets in it before it was written.
    pub scanned: bool,
}

/// Reads a store that is in use, or a copy; never writes to it.
pub struct StoreReader {
    connection: Connection,
    schema: u32,
    is_encrypted: bool,
}

impl StoreReader {
    /// A file with a newer schema is refused before anything in it is read.
    pub fn open(path: &Path, key: &DatabaseKey) -> Result<Self, StoreError> {
        Self::of(open_to_read(path, Some(key))?, true)
    }

    /// The same for a file that was written without a key.
    pub fn open_unlocked(path: &Path) -> Result<Self, StoreError> {
        Self::of(open_to_read(path, None)?, false)
    }

    /// Whether it took a key to open it.
    pub fn is_encrypted(&self) -> bool {
        self.is_encrypted
    }

    fn of(connection: Connection, is_encrypted: bool) -> Result<Self, StoreError> {
        let schema = schema_version(&connection)?;
        if schema == 0 {
            return Err(StoreError::NoStore);
        }
        Ok(Self {
            connection,
            schema,
            is_encrypted,
        })
    }

    /// Whether every page still has the seal it was written with, and all
    /// of them fit together.
    pub fn is_whole(&self) -> bool {
        self.first_answer("PRAGMA cipher_integrity_check") == Ok(None)
            && self.first_answer("PRAGMA integrity_check(1)") == Ok(Some("ok".to_owned()))
    }

    fn first_answer(&self, question: &str) -> Result<Option<String>, rusqlite::Error> {
        self.connection
            .query_row(question, [], |row| row.get(0))
            .optional()
    }

    pub fn moment(&self) -> Result<Moment, StoreError> {
        let one_look = self.connection.unchecked_transaction()?;
        let last_seq =
            one_look.query_row("SELECT coalesce(max(seq), 0) FROM events", [], |row| {
                row.get(0)
            })?;
        let settings = if self.schema < SETTINGS_SINCE {
            Vec::new()
        } else {
            let mut statement =
                one_look.prepare("SELECT name, value FROM settings ORDER BY name")?;
            let rows = statement.query_map([], |row| Ok((row.get(0)?, row.get(1)?)))?;
            rows.collect::<Result<_, _>>()?
        };
        let (memories, memory_log) = if self.schema < MEMORY_SINCE {
            Default::default()
        } else {
            (every_memory(&one_look)?, every_line(&one_look)?)
        };
        let cards = if self.schema < CARDS_SINCE {
            Vec::new()
        } else {
            all_cards(&one_look)?
        };
        let (room_messages, room_notes) = if self.schema < ROOMS_SINCE {
            Default::default()
        } else {
            (every_room_message(&one_look)?, every_room_note(&one_look)?)
        };
        Ok(Moment {
            last_seq,
            settings,
            memories,
            memory_log,
            cards,
            room_messages,
            room_notes,
        })
    }

    /// At most `limit` events after `after`, oldest first. The store is
    /// locked only while they are read.
    pub fn events(
        &self,
        after: i64,
        last_seq: i64,
        limit: u32,
    ) -> Result<Vec<StoredEvent>, StoreError> {
        let mut statement = self.connection.prepare_cached(
            "SELECT seq, session_id, at_ms, payload FROM events
             WHERE seq > ?1 AND seq <= ?2 ORDER BY seq LIMIT ?3",
        )?;
        let rows = statement.query_map(params![after, last_seq, limit], |row| {
            Ok(StoredEvent {
                seq: row.get(0)?,
                session_id: row.get(1)?,
                at_ms: row.get(2)?,
                payload: row.get(3)?,
            })
        })?;
        Ok(rows.collect::<Result<_, _>>()?)
    }

    pub fn session_ids(&self) -> Result<BTreeSet<String>, StoreError> {
        let mut statement = self
            .connection
            .prepare("SELECT DISTINCT session_id FROM events")?;
        let rows = statement.query_map([], |row| row.get(0))?;
        Ok(rows.collect::<Result<_, _>>()?)
    }

    /// `None` for a store that is no copy.
    pub fn about(&self) -> Result<Option<AboutCopy>, StoreError> {
        let is_copy = self.connection.table_exists(None, "about_copy")?;
        if !is_copy {
            return Ok(None);
        }
        let (made_at_ms, version, events, sessions) = self.connection.query_row(
            "SELECT made_at_ms, version, events, sessions FROM about_copy",
            [],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?)),
        )?;
        // Those of an older Phoenix do not say it, and all of them were.
        let scanned = !self
            .connection
            .column_exists(None, "about_copy", "scanned")?
            || (self.connection)
                .query_row("SELECT scanned FROM about_copy", [], |row| row.get(0))?;
        Ok(Some(AboutCopy {
            made_at_ms: from_sql_integer(made_at_ms)?,
            version,
            events,
            sessions,
            scanned,
        }))
    }
}

/// Fills a new store. Until it is finished the file is no store.
pub struct StoreWriter {
    connection: Connection,
}

impl StoreWriter {
    /// Begins a store in the empty file at `path`.
    pub fn begin(path: &Path, key: &DatabaseKey) -> Result<Self, StoreError> {
        Ok(Self {
            connection: begin_new(path, Some(key))?,
        })
    }

    /// The same without a key: whoever has the file can read it.
    pub fn begin_unlocked(path: &Path) -> Result<Self, StoreError> {
        Ok(Self {
            connection: begin_new(path, None)?,
        })
    }

    pub fn add_event(&self, event: &StoredEvent) -> Result<(), StoreError> {
        self.connection
            .prepare_cached(
                "INSERT INTO events (seq, session_id, at_ms, payload) VALUES (?1, ?2, ?3, ?4)",
            )?
            .execute(params![
                event.seq,
                event.session_id,
                event.at_ms,
                event.payload
            ])?;
        Ok(())
    }

    pub fn add_setting(&self, name: &str, value: &str) -> Result<(), StoreError> {
        self.connection.execute(
            "INSERT INTO settings (name, value) VALUES (?1, ?2)",
            params![name, value],
        )?;
        Ok(())
    }

    pub fn add_memory(&self, memory: &StoredMemory) -> Result<(), StoreError> {
        insert(&self.connection, memory)
    }

    pub fn add_memory_line(&self, line: &StoredMemoryLine) -> Result<(), StoreError> {
        insert_line(&self.connection, line)
    }

    pub fn add_card(&self, card: &StoredCard) -> Result<(), StoreError> {
        insert_card(&self.connection, card)
    }

    pub fn add_room_message(&self, message: &StoredRoomMessage) -> Result<(), StoreError> {
        insert_message(&self.connection, message, Some(message.message.seq))
    }

    pub fn add_room_note(&self, note: &StoredRoomNote) -> Result<(), StoreError> {
        insert_note(&self.connection, note)
    }

    /// Writes everything out. A store that is to be used itself says
    /// nothing about being a copy.
    pub fn finish(self, about: Option<&AboutCopy>) -> Result<(), StoreError> {
        if let Some(about) = about {
            self.connection.execute_batch(ABOUT_TABLE)?;
            self.connection.execute(
                "INSERT INTO about_copy VALUES (?1, ?2, ?3, ?4, ?5)",
                params![
                    to_sql_integer(about.made_at_ms)?,
                    about.version,
                    about.events,
                    about.sessions,
                    about.scanned
                ],
            )?;
        }
        self.connection.execute_batch("COMMIT")?;
        self.connection
            .close()
            .map_err(|(_, error)| StoreError::Database(error))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::Store;
    use crate::schema::MIGRATIONS;
    use crate::test_support::test_dir;
    use phoenix_protocol::{
        AgentKind, BoardLane, CardDraft, EventKind, MemoryAct, MemoryOrigin, MemorySource,
        MemoryState, RoomAuthor, RoomFate, RoomMessage, RoomNote, RoomTarget,
    };
    use std::fs;
    use std::path::PathBuf;

    fn key(byte: u8) -> DatabaseKey {
        DatabaseKey::from_bytes(&[byte; crate::KEY_LEN]).expect("valid length")
    }

    fn message(text: &str) -> EventKind {
        EventKind::UserMessage {
            text: text.to_owned(),
        }
    }

    fn card(title: &str) -> CardDraft {
        CardDraft {
            title: title.to_owned(),
            details: "ayrıntı".to_owned(),
            label: "belge".to_owned(),
        }
    }

    /// A store with `count` events, two settings and the cards of two
    /// projects.
    fn filled(name: &str, count: u64) -> (PathBuf, Store) {
        let path = test_dir(name).join("phoenix.db");
        let store = Store::open(&path, &key(1)).expect("store opens");
        for number in 1..=count {
            store
                .append("s-1", number, &message(&format!("mesaj {number}")))
                .expect("event is written");
        }
        store.set_setting("b", "2").expect("setting is written");
        store.set_setting("a", "1").expect("setting is written");
        let origin = MemoryOrigin {
            agent: AgentKind::Claude,
            name: None,
            model: None,
            source: MemorySource::Merge,
        };
        store
            .add_memory(&StoredMemory {
                id: "h-1".to_owned(),
                project: "C:/kod".to_owned(),
                text: "Testler pytest ile.".to_owned(),
                state: MemoryState::Kept,
                origin,
                sources: Vec::new(),
                merged_into: None,
                proposed_at_ms: 1,
                kept_at_ms: Some(2),
            })
            .expect("memory is written");
        store
            .log_memory(2, "C:/kod", &MemoryAct::Declined)
            .expect("line is written");
        for (id, project) in [("k1", "C:/kod/a"), ("k2", "C:/kod/b"), ("k3", "C:/kod/a")] {
            store
                .add_card(id, project, BoardLane::Todo, &card(id))
                .expect("card is written");
        }
        store
            .start_card("k1", "s-1", "phoenix/k1")
            .expect("card is written");
        store
            .add_room_message(&StoredRoomMessage {
                id: "m-1".to_owned(),
                project: "C:/kod".to_owned(),
                message: RoomMessage {
                    seq: 0,
                    at_ms: 3,
                    from: RoomAuthor::User,
                    to: RoomTarget::Everyone,
                    text: "Testleri bitirin.".to_owned(),
                    no_reply: false,
                    step: None,
                    fate: RoomFate::Delivered,
                },
            })
            .expect("message is written");
        store
            .add_room_note(&StoredRoomNote {
                project: "C:/kod".to_owned(),
                note: RoomNote {
                    id: "n-1".to_owned(),
                    at_ms: 4,
                    by: RoomAuthor::User,
                    text: "Konum birlikte saklanır.".to_owned(),
                },
            })
            .expect("note is written");
        (path, store)
    }

    fn copy(from: &StoreReader, to: &Path, to_key: &DatabaseKey) {
        let moment = from.moment().expect("the moment is read");
        let writer = StoreWriter::begin(to, to_key).expect("the copy begins");
        for (name, value) in &moment.settings {
            writer.add_setting(name, value).expect("setting is written");
        }
        for memory in &moment.memories {
            writer.add_memory(memory).expect("memory is written");
        }
        for line in &moment.memory_log {
            writer.add_memory_line(line).expect("line is written");
        }
        for card in &moment.cards {
            writer.add_card(card).expect("card is written");
        }
        for message in &moment.room_messages {
            writer
                .add_room_message(message)
                .expect("message is written");
        }
        for note in &moment.room_notes {
            writer.add_room_note(note).expect("note is written");
        }
        for event in from
            .events(0, moment.last_seq, u32::MAX)
            .expect("events are read")
        {
            writer.add_event(&event).expect("event is written");
        }
        let about = AboutCopy {
            made_at_ms: 7,
            version: "1.2.3".to_owned(),
            events: 3,
            sessions: 1,
            scanned: true,
        };
        writer.finish(Some(&about)).expect("the copy is finished");
    }

    #[test]
    fn copy_of_an_older_phoenix_was_scanned_and_one_without_a_key_opens_without_it() {
        let (path, _store) = filled("eski-kopya", 1);
        let reader = StoreReader::open(&path, &key(1)).expect("the store opens");
        assert!(reader.is_encrypted());
        let target = path.with_file_name("acik.db");
        let writer = StoreWriter::begin_unlocked(&target).expect("it begins");
        let about = AboutCopy {
            made_at_ms: 7,
            version: "1.2.3".to_owned(),
            events: 0,
            sessions: 0,
            scanned: false,
        };
        writer.finish(Some(&about)).expect("it is finished");
        let read = || {
            let copy = StoreReader::open_unlocked(&target).expect("it opens");
            assert!(copy.is_whole() && !copy.is_encrypted());
            copy.about().expect("it is read").expect("it is a copy")
        };
        assert_eq!(read(), about);

        let older = "ALTER TABLE about_copy DROP COLUMN scanned";
        let changed = Connection::open(&target).and_then(|file| file.execute_batch(older));
        changed.expect("the file is made older");
        assert!(read().scanned);
    }

    #[test]
    fn copy_holds_the_same_rows_under_another_key_and_says_what_it_is() {
        let (path, _store) = filled("copy", 3);
        let reader = StoreReader::open(&path, &key(1)).expect("the store opens");
        assert_eq!(reader.about().expect("it is read"), None);
        let target = path.with_file_name("kopya.db");

        copy(&reader, &target, &key(2));

        let copied = StoreReader::open(&target, &key(2)).expect("the copy opens");
        assert!(copied.is_whole());
        let moment = copied.moment().expect("the moment is read");
        assert_eq!(moment, reader.moment().unwrap());
        assert_eq!((moment.memories.len(), moment.memory_log.len()), (1, 1));
        assert_eq!(moment.cards.len(), 3);
        assert_eq!(
            (moment.room_messages.len(), moment.room_notes.len()),
            (1, 1)
        );
        assert_eq!(
            copied.events(0, 3, 9).unwrap(),
            reader.events(0, 3, 9).unwrap()
        );
        assert_eq!(
            copied.about().unwrap().expect("it is a copy").version,
            "1.2.3"
        );
        let bytes = fs::read(&target).expect("the copy is readable");
        assert!(!bytes.windows(5).any(|part| part == b"mesaj"));
        assert!(matches!(
            StoreReader::open(&target, &key(1)),
            Err(StoreError::WrongKey)
        ));
        // The copy can be gone on with.
        let store = Store::open(&target, &key(2)).expect("the copy is a store");
        assert_eq!(store.append("s-1", 9, &message("yeni")).unwrap().seq, 4);
    }

    /// The user's decisions are recorded while a backup is made.
    #[test]
    fn events_go_on_being_written_between_two_reads() {
        let (path, store) = filled("beside", 5);
        let reader = StoreReader::open(&path, &key(1)).expect("the store opens");
        let moment = reader.moment().expect("the moment is read");

        let first = reader.events(0, moment.last_seq, 2).expect("two are read");
        store
            .append("s-1", 6, &message("bu arada"))
            .expect("nothing holds the store");
        let rest = reader
            .events(2, moment.last_seq, 9)
            .expect("the rest is read");

        assert_eq!((first.len(), rest.len()), (2, 3));
    }

    #[test]
    fn a_changed_or_shortened_file_is_not_whole() {
        let (path, _store) = filled("changed", 300);
        let reader = StoreReader::open(&path, &key(1)).expect("the store opens");
        let whole = path.with_file_name("kopya.db");
        copy(&reader, &whole, &key(1));
        let bytes = fs::read(&whole).expect("the copy is readable");
        let is_whole = |bytes: &[u8]| {
            fs::write(&whole, bytes).expect("the file is written");
            StoreReader::open(&whole, &key(1)).is_ok_and(|reader| reader.is_whole())
        };
        assert!(is_whole(&bytes));

        let mut changed = bytes.clone();
        let near_the_end = bytes.len() - 2000;
        changed[near_the_end] ^= 1;

        assert!(!is_whole(&changed));
        assert!(!is_whole(&bytes[..bytes.len() - 4096]));
        assert!(!is_whole(&bytes[..bytes.len() - 100]));
    }

    #[test]
    fn a_file_of_the_first_schema_is_read_as_it_is() {
        let path = test_dir("first-schema-read").join("phoenix.db");
        let first = crate::schema::open_current(&path, &key(1), &MIGRATIONS[..1]);
        let insert = "INSERT INTO events (session_id, at_ms, payload) VALUES ('s', 1, '{}')";
        first
            .expect("store opens")
            .execute(insert, [])
            .expect("row is inserted");
        let before = fs::read(&path).expect("the file is readable");

        let moment = StoreReader::open(&path, &key(1))
            .and_then(|reader| reader.moment())
            .expect("the old file is read");

        assert_eq!((moment.last_seq, moment.settings), (1, Vec::new()));
        assert_eq!(moment.cards, []);
        assert_eq!(fs::read(&path).expect("the file is readable"), before);
    }

    #[test]
    fn a_newer_an_empty_and_an_unfinished_file_are_no_stores_to_read() {
        let folder = test_dir("not-readable");
        let newer = folder.join("yeni.db");
        let mut migrations = MIGRATIONS.to_vec();
        migrations.push("CREATE TABLE extra (value TEXT);");
        drop(crate::schema::open_current(&newer, &key(1), &migrations));
        assert!(matches!(
            StoreReader::open(&newer, &key(1)),
            Err(StoreError::SchemaTooNew { .. })
        ));

        let empty = folder.join("bos.db");
        fs::write(&empty, []).expect("the file is written");
        assert!(matches!(
            StoreReader::open(&empty, &key(1)),
            Err(StoreError::NoStore)
        ));

        let unfinished = folder.join("yarim.db");
        fs::write(&unfinished, []).expect("the file is written");
        let writer = StoreWriter::begin(&unfinished, &key(1)).expect("it begins");
        writer.add_setting("a", "1").expect("setting is written");
        drop(writer);
        let left = StoreReader::open(&unfinished, &key(1)).and_then(|reader| reader.moment());
        assert!(!left.is_ok_and(|moment| !moment.settings.is_empty()));
    }
}
