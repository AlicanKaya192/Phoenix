//! Opening the encrypted database file and bringing its schema up to date.

use crate::error::StoreError;
use crate::key::DatabaseKey;
use rusqlite::{Connection, ErrorCode, OpenFlags};
use std::fs;
use std::path::{Path, PathBuf};

/// One entry per schema version, applied in order. Released entries never
/// change; a schema change is a new entry.
pub(crate) const MIGRATIONS: &[&str] = &[
    "CREATE TABLE events (
         seq INTEGER PRIMARY KEY AUTOINCREMENT,
         session_id TEXT NOT NULL,
         at_ms INTEGER NOT NULL,
         payload TEXT NOT NULL
     ) STRICT;
     CREATE INDEX events_by_session ON events (session_id, seq);
     CREATE TRIGGER events_reject_update BEFORE UPDATE ON events
     BEGIN SELECT RAISE(ABORT, 'events are append-only'); END;
     CREATE TRIGGER events_reject_delete BEFORE DELETE ON events
     BEGIN SELECT RAISE(ABORT, 'events are append-only'); END;",
    // Settings live in the encrypted file, not in a plain one an agent's
    // file tools could edit to loosen its own permissions.
    "CREATE TABLE settings (
         name TEXT PRIMARY KEY,
         value TEXT NOT NULL
     ) STRICT;",
    // Lets a search read the messages alone: tools' output, by far the most
    // of the log, stays unread on the disk.
    "CREATE INDEX events_by_type ON events (json_extract(payload, '$.type'), seq);",
    // The task boards. A card is no event: the user moves, rewrites and
    // removes it.
    "CREATE TABLE board_cards (
         id TEXT PRIMARY KEY,
         project TEXT NOT NULL,
         lane TEXT NOT NULL,
         place INTEGER NOT NULL,
         title TEXT NOT NULL,
         details TEXT NOT NULL,
         label TEXT NOT NULL,
         session_id TEXT,
         branch TEXT
     ) STRICT;
     CREATE INDEX board_cards_by_place ON board_cards (project, lane, place);",
    // What a memory says is in its own row only, so that it can be deleted.
    // The log has no text of one. It is bounded, apart for what agents
    // bring about and for the rest, so no agent can push the user's lines
    // out; only what is past the bound can go.
    "CREATE TABLE memories (
         id TEXT PRIMARY KEY,
         project TEXT NOT NULL,
         text TEXT NOT NULL,
         state TEXT NOT NULL,
         origin TEXT NOT NULL,
         sources TEXT NOT NULL,
         merged_into TEXT,
         proposed_at_ms INTEGER NOT NULL,
         kept_at_ms INTEGER
     ) STRICT;
     CREATE INDEX memories_by_project ON memories (project, state);
     CREATE TABLE memory_log (
         seq INTEGER PRIMARY KEY AUTOINCREMENT,
         at_ms INTEGER NOT NULL,
         project TEXT NOT NULL,
         by_agent INTEGER NOT NULL,
         act TEXT NOT NULL
     ) STRICT;
     CREATE INDEX memory_log_by_agent ON memory_log (by_agent, seq);
     CREATE TRIGGER memory_log_rejects_update BEFORE UPDATE ON memory_log
     BEGIN SELECT RAISE(ABORT, 'the memory log is append-only'); END;
     CREATE TRIGGER memory_log_rejects_delete BEFORE DELETE ON memory_log
     WHEN (SELECT count(*) FROM memory_log
           WHERE by_agent = OLD.by_agent AND seq > OLD.seq) < 1000
     BEGIN SELECT RAISE(ABORT, 'the memory log is append-only'); END;
     CREATE TRIGGER memory_log_stays_bounded AFTER INSERT ON memory_log
     BEGIN DELETE FROM memory_log
           WHERE by_agent = NEW.by_agent AND seq <= (
               SELECT seq FROM memory_log WHERE by_agent = NEW.by_agent
               ORDER BY seq DESC LIMIT 1 OFFSET 1000);
     END;",
    // The projects' rooms. A message's fate is written once it is known, and
    // a note is the user's to delete, so neither is an event.
    "CREATE TABLE room_messages (
         seq INTEGER PRIMARY KEY AUTOINCREMENT,
         id TEXT NOT NULL,
         project TEXT NOT NULL,
         at_ms INTEGER NOT NULL,
         by_user INTEGER NOT NULL,
         author TEXT NOT NULL,
         target TEXT NOT NULL,
         text TEXT NOT NULL,
         no_reply INTEGER NOT NULL,
         step INTEGER,
         fate TEXT NOT NULL
     ) STRICT;
     CREATE INDEX room_messages_by_project ON room_messages (project, by_user, seq);
     CREATE INDEX room_messages_by_id ON room_messages (id);
     CREATE TABLE room_notes (
         id TEXT PRIMARY KEY,
         project TEXT NOT NULL,
         at_ms INTEGER NOT NULL,
         author TEXT NOT NULL,
         text TEXT NOT NULL
     ) STRICT;
     CREATE INDEX room_notes_by_project ON room_notes (project, at_ms);",
    // The user can delete a chat. Only what belongs to one named here can go,
    // and nothing is written for it any more.
    "CREATE TABLE deleted_sessions (
         session_id TEXT PRIMARY KEY,
         at_ms INTEGER NOT NULL
     ) STRICT;
     DROP TRIGGER events_reject_delete;
     CREATE TRIGGER events_reject_delete BEFORE DELETE ON events
     WHEN OLD.session_id NOT IN (SELECT session_id FROM deleted_sessions)
     BEGIN SELECT RAISE(ABORT, 'events are append-only'); END;
     CREATE TRIGGER events_reject_deleted_session BEFORE INSERT ON events
     WHEN NEW.session_id IN (SELECT session_id FROM deleted_sessions)
     BEGIN SELECT RAISE(ABORT, 'the session was deleted'); END;",
];

/// Opens the database at `path`, creating or upgrading it as needed.
///
/// Before an existing file is upgraded it is copied aside; if the upgrade
/// fails the copy is put back, so a failed upgrade loses nothing.
pub(crate) fn open_current(
    path: &Path,
    key: &DatabaseKey,
    migrations: &[&str],
) -> Result<Connection, StoreError> {
    let connection = open_keyed(path, key)?;
    let (found, supported) = (
        supported_version(&connection, migrations)?,
        version_after(migrations),
    );
    if found == supported {
        return Ok(connection);
    }

    drop(connection);
    let backup = (found > 0).then(|| backup_path(path, found));
    if let Some(backup) = &backup {
        fs::copy(path, backup).map_err(|source| StoreError::file(backup, source))?;
    }
    let mut connection = open_keyed(path, key)?;
    match apply_pending(&mut connection, found, migrations) {
        Ok(()) => Ok(connection),
        Err((target, cause)) => {
            drop(connection);
            if let Some(backup) = &backup {
                fs::copy(backup, path).map_err(|source| StoreError::file(path, source))?;
            }
            Err(StoreError::MigrationRolledBack { target, cause })
        }
    }
}

/// Opens a database that is only looked at: it is neither made nor upgraded.
pub(crate) fn open_to_read(
    path: &Path,
    key: Option<&DatabaseKey>,
) -> Result<Connection, StoreError> {
    let flags = OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX;
    let connection = unlock(Connection::open_with_flags(path, flags)?, key)?;
    supported_version(&connection, MIGRATIONS)?;
    Ok(connection)
}

/// Makes the current schema in the empty file at `path` and begins the
/// transaction that fills it. Nothing else reads the file meanwhile, so what
/// would undo a half-done write is kept in memory, not in a file beside it.
pub(crate) fn begin_new(path: &Path, key: Option<&DatabaseKey>) -> Result<Connection, StoreError> {
    let connection = unlock(Connection::open(path)?, key)?;
    connection.pragma_update(None, "journal_mode", "MEMORY")?;
    connection.execute_batch("BEGIN")?;
    for migration in MIGRATIONS {
        connection.execute_batch(migration)?;
    }
    connection.pragma_update(None, "user_version", version_after(MIGRATIONS))?;
    Ok(connection)
}

fn open_keyed(path: &Path, key: &DatabaseKey) -> Result<Connection, StoreError> {
    unlock(Connection::open(path)?, Some(key))
}

/// Without a key the file is one everybody can read.
fn unlock(connection: Connection, key: Option<&DatabaseKey>) -> Result<Connection, StoreError> {
    if let Some(key) = key {
        connection.pragma_update(None, "key", key.to_sqlcipher_literal().as_str())?;
    }
    // SQLCipher only notices a wrong key on the first read of the file.
    match connection.query_row("SELECT count(*) FROM sqlite_master", [], |_| Ok(())) {
        Ok(()) => {
            configure(&connection)?;
            Ok(connection)
        }
        Err(error) if error.sqlite_error_code() == Some(ErrorCode::NotADatabase) => {
            Err(StoreError::WrongKey)
        }
        Err(error) => Err(error.into()),
    }
}

/// Has the connection write zeros over what it deletes: a memory the user
/// deletes is not to be found in the file any more.
pub(crate) fn configure(connection: &Connection) -> Result<(), StoreError> {
    // It answers with the mode it is in, so it is asked for and not set.
    connection.pragma_update_and_check(None, "secure_delete", true, |_| Ok(()))?;
    Ok(())
}

pub(crate) fn schema_version(connection: &Connection) -> Result<u32, StoreError> {
    Ok(connection.pragma_query_value(None, "user_version", |row| row.get(0))?)
}

/// The schema version of the file, which must be one that is known here.
fn supported_version(connection: &Connection, migrations: &[&str]) -> Result<u32, StoreError> {
    let (found, supported) = (schema_version(connection)?, version_after(migrations));
    if found > supported {
        return Err(StoreError::SchemaTooNew { found, supported });
    }
    Ok(found)
}

fn version_after(migrations: &[&str]) -> u32 {
    u32::try_from(migrations.len()).expect("migration count fits in u32")
}

/// Applies each pending migration in its own transaction. On failure returns
/// the schema version that could not be reached.
fn apply_pending(
    connection: &mut Connection,
    from: u32,
    migrations: &[&str],
) -> Result<(), (u32, rusqlite::Error)> {
    for (index, migration) in migrations.iter().enumerate().skip(from as usize) {
        let target = u32::try_from(index + 1).expect("migration count fits in u32");
        let apply = |connection: &mut Connection| {
            let transaction = connection.transaction()?;
            transaction.execute_batch(migration)?;
            transaction.pragma_update(None, "user_version", target)?;
            transaction.commit()
        };
        apply(connection).map_err(|cause| (target, cause))?;
    }
    Ok(())
}

fn backup_path(path: &Path, version: u32) -> PathBuf {
    let mut name = path.file_name().unwrap_or_default().to_owned();
    name.push(format!(".schema-{version}.bak"));
    path.with_file_name(name)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::test_support::test_dir;

    const BROKEN_MIGRATION: &str = "CREATE TABLE extra (value TEXT); THIS IS NOT SQL;";

    fn key() -> DatabaseKey {
        DatabaseKey::from_bytes(&[3; crate::KEY_LEN]).expect("valid length")
    }

    fn insert_event(connection: &Connection) {
        connection
            .execute(
                "INSERT INTO events (session_id, at_ms, payload) VALUES ('s', 1, '{}')",
                [],
            )
            .expect("row is inserted");
    }

    /// The current schema followed by one more migration.
    fn with_one_more(extra: &'static str) -> Vec<&'static str> {
        MIGRATIONS.iter().copied().chain([extra]).collect()
    }

    fn current() -> u32 {
        u32::try_from(MIGRATIONS.len()).expect("migration count fits in u32")
    }

    fn count(connection: &Connection, table: &str) -> rusqlite::Result<u32> {
        connection.query_row(&format!("SELECT count(*) FROM {table}"), [], |row| {
            row.get(0)
        })
    }

    #[test]
    fn new_file_is_created_at_the_current_schema_without_a_backup() {
        let path = test_dir("fresh").join("phoenix.db");

        let connection = open_current(&path, &key(), MIGRATIONS).expect("store opens");

        assert_eq!(
            schema_version(&connection).expect("version is readable"),
            current()
        );
        assert!(!backup_path(&path, 0).exists());
    }

    #[test]
    fn file_of_the_first_schema_gains_the_settings_table_and_keeps_its_events() {
        let path = test_dir("first-schema").join("phoenix.db");
        insert_event(&open_current(&path, &key(), &MIGRATIONS[..1]).expect("store opens"));

        let upgraded = open_current(&path, &key(), MIGRATIONS).expect("upgrade succeeds");

        assert_eq!(count(&upgraded, "events").expect("events are readable"), 1);
        assert_eq!(
            count(&upgraded, "settings").expect("settings are readable"),
            0
        );
        assert!(backup_path(&path, 1).exists());
    }

    #[test]
    fn failed_upgrade_restores_the_previous_file() {
        let path = test_dir("rollback").join("phoenix.db");
        insert_event(&open_current(&path, &key(), MIGRATIONS).expect("store opens"));

        let outcome = open_current(&path, &key(), &with_one_more(BROKEN_MIGRATION));

        assert!(matches!(
            outcome,
            Err(StoreError::MigrationRolledBack { target, .. }) if target == current() + 1
        ));
        assert!(backup_path(&path, current()).exists());
        let restored = open_current(&path, &key(), MIGRATIONS).expect("previous file still opens");
        assert_eq!(count(&restored, "events").expect("events are readable"), 1);
        assert!(count(&restored, "extra").is_err());
    }

    #[test]
    fn successful_upgrade_keeps_the_data_and_leaves_a_backup() {
        let path = test_dir("upgrade").join("phoenix.db");
        insert_event(&open_current(&path, &key(), MIGRATIONS).expect("store opens"));

        let upgraded = open_current(
            &path,
            &key(),
            &with_one_more("CREATE TABLE extra (value TEXT);"),
        )
        .expect("upgrade succeeds");

        assert_eq!(
            schema_version(&upgraded).expect("version is readable"),
            current() + 1
        );
        assert_eq!(count(&upgraded, "events").expect("events are readable"), 1);
        assert!(backup_path(&path, current()).exists());
    }

    #[test]
    fn file_from_a_newer_version_is_refused_untouched() {
        let path = test_dir("newer").join("phoenix.db");
        drop(open_current(
            &path,
            &key(),
            &with_one_more("CREATE TABLE extra (value TEXT);"),
        ));

        let outcome = open_current(&path, &key(), MIGRATIONS);

        assert!(matches!(
            outcome,
            Err(StoreError::SchemaTooNew { found, supported })
                if found == current() + 1 && supported == current()
        ));
    }

    #[test]
    fn wrong_key_is_reported_as_such() {
        let path = test_dir("wrong-key").join("phoenix.db");
        drop(open_current(&path, &key(), MIGRATIONS).expect("store opens"));
        let other = DatabaseKey::from_bytes(&[4; crate::KEY_LEN]).expect("valid length");

        assert!(matches!(
            open_current(&path, &other, MIGRATIONS),
            Err(StoreError::WrongKey)
        ));
    }
}
