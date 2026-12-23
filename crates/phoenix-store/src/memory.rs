//! What the agents remember, and the log of what became of it.
//!
//! A memory's text is in one row and nowhere else. Every connection writes
//! over what it deletes (see `schema.rs`), so a memory that is deleted is
//! gone from the file. The log only grows, up to a bound the schema keeps;
//! an agent's lines are counted apart from the user's.

use crate::error::StoreError;
use crate::mask::mask_secrets;
use crate::store::{Store, from_sql_integer, to_sql_integer};
use phoenix_protocol::{MemoryAct, MemoryLogEntry, MemoryOrigin, MemoryState};
use rusqlite::{Connection, params};
use serde_json::json;

/// A memory as the store holds it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StoredMemory {
    pub id: String,
    /// The project's folder.
    pub project: String,
    pub text: String,
    pub state: MemoryState,
    pub origin: MemoryOrigin,
    /// The memories a waiting merge would stand for.
    pub sources: Vec<String>,
    /// The memory that stands in place of this one.
    pub merged_into: Option<String>,
    pub proposed_at_ms: u64,
    pub kept_at_ms: Option<u64>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StoredMemoryLine {
    pub project: String,
    pub entry: MemoryLogEntry,
}

const COLUMNS: &str =
    "id, project, text, state, origin, sources, merged_into, proposed_at_ms, kept_at_ms";

impl Store {
    /// Does all of `work` or none of it.
    pub fn at_once<T>(
        &self,
        work: impl FnOnce(&Self) -> Result<T, StoreError>,
    ) -> Result<T, StoreError> {
        let transaction = self.connection.unchecked_transaction()?;
        let done = work(self)?;
        transaction.commit()?;
        Ok(done)
    }

    /// The memories of the project, whatever their state, the newest first.
    pub fn memories(&self, project: &str) -> Result<Vec<StoredMemory>, StoreError> {
        select(
            &self.connection,
            "WHERE project = ?1 ORDER BY proposed_at_ms DESC, rowid DESC",
            params![project],
        )
    }

    pub fn memory(&self, id: &str) -> Result<Option<StoredMemory>, StoreError> {
        Ok(select(&self.connection, "WHERE id = ?1", params![id])?.pop())
    }

    /// The projects that have memories, with how many wait and are kept.
    pub fn memory_projects(&self) -> Result<Vec<(String, u32, u32)>, StoreError> {
        let mut statement = self.connection.prepare(
            "SELECT project, sum(state = ?1), sum(state = ?2) FROM memories
             GROUP BY project ORDER BY project",
        )?;
        let states = params![text_of(MemoryState::Waiting), text_of(MemoryState::Kept)];
        let rows =
            statement.query_map(states, |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)))?;
        Ok(rows.collect::<Result<_, _>>()?)
    }

    pub fn add_memory(&self, memory: &StoredMemory) -> Result<(), StoreError> {
        insert(&self.connection, memory)
    }

    /// Writes everything but the text, which never changes.
    pub fn update_memory(&self, memory: &StoredMemory) -> Result<(), StoreError> {
        self.connection.execute(
            "UPDATE memories SET state = ?2, sources = ?3, merged_into = ?4, kept_at_ms = ?5
             WHERE id = ?1",
            params![
                memory.id,
                text_of(memory.state),
                json!(memory.sources).to_string(),
                memory.merged_into,
                memory.kept_at_ms.map(to_sql_integer).transpose()?,
            ],
        )?;
        Ok(())
    }

    /// The text is written over, not only let go of.
    pub fn delete_memory(&self, id: &str) -> Result<(), StoreError> {
        self.connection
            .execute("DELETE FROM memories WHERE id = ?1", params![id])?;
        Ok(())
    }

    pub fn log_memory(&self, at_ms: u64, project: &str, act: &MemoryAct) -> Result<(), StoreError> {
        self.connection.execute(
            "INSERT INTO memory_log (at_ms, project, by_agent, act) VALUES (?1, ?2, ?3, ?4)",
            params![
                to_sql_integer(at_ms)?,
                project,
                act.is_an_agents(),
                json!(act).to_string()
            ],
        )?;
        Ok(())
    }

    /// The last `limit` lines about the project, the newest first.
    pub fn memory_log(&self, project: &str, limit: u32) -> Result<Vec<MemoryLogEntry>, StoreError> {
        let lines = select_lines(
            &self.connection,
            "WHERE project = ?1 ORDER BY seq DESC LIMIT ?2",
            params![project, limit],
        )?;
        Ok(lines.into_iter().map(|line| line.entry).collect())
    }

    /// What the user and Phoenix did since `from_ms` in any project, the
    /// oldest first.
    pub fn memory_log_since(&self, from_ms: u64) -> Result<Vec<StoredMemoryLine>, StoreError> {
        select_lines(
            &self.connection,
            "WHERE by_agent = 0 AND at_ms >= ?1 ORDER BY seq",
            params![to_sql_integer(from_ms)?],
        )
    }
}

pub(crate) fn every_memory(connection: &Connection) -> Result<Vec<StoredMemory>, StoreError> {
    select(connection, "ORDER BY rowid", params![])
}

pub(crate) fn every_line(connection: &Connection) -> Result<Vec<StoredMemoryLine>, StoreError> {
    select_lines(connection, "ORDER BY seq", params![])
}

pub(crate) fn insert(connection: &Connection, memory: &StoredMemory) -> Result<(), StoreError> {
    connection.execute(
        &format!("INSERT INTO memories ({COLUMNS}) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)"),
        params![
            memory.id,
            memory.project,
            mask_secrets(&memory.text).as_ref(),
            text_of(memory.state),
            mask_secrets(&json!(memory.origin).to_string()).as_ref(),
            json!(memory.sources).to_string(),
            memory.merged_into,
            to_sql_integer(memory.proposed_at_ms)?,
            memory.kept_at_ms.map(to_sql_integer).transpose()?,
        ],
    )?;
    Ok(())
}

/// With the place in the log it had.
pub(crate) fn insert_line(
    connection: &Connection,
    line: &StoredMemoryLine,
) -> Result<(), StoreError> {
    let MemoryLogEntry { seq, at_ms, act } = &line.entry;
    connection.execute(
        "INSERT INTO memory_log (seq, at_ms, project, by_agent, act) VALUES (?1, ?2, ?3, ?4, ?5)",
        params![
            to_sql_integer(*seq)?,
            to_sql_integer(*at_ms)?,
            line.project,
            act.is_an_agents(),
            json!(act).to_string()
        ],
    )?;
    Ok(())
}

fn select(
    connection: &Connection,
    which: &str,
    parameters: &[&dyn rusqlite::ToSql],
) -> Result<Vec<StoredMemory>, StoreError> {
    let mut statement = connection.prepare(&format!("SELECT {COLUMNS} FROM memories {which}"))?;
    let mut rows = statement.query(parameters)?;
    let mut memories = Vec::new();
    while let Some(row) = rows.next()? {
        memories.push(StoredMemory {
            id: row.get(0)?,
            project: row.get(1)?,
            text: row.get(2)?,
            state: serde_json::from_value(row.get::<_, String>(3)?.into())?,
            origin: serde_json::from_str(&row.get::<_, String>(4)?)?,
            sources: serde_json::from_str(&row.get::<_, String>(5)?)?,
            merged_into: row.get(6)?,
            proposed_at_ms: from_sql_integer(row.get(7)?)?,
            kept_at_ms: row
                .get::<_, Option<i64>>(8)?
                .map(from_sql_integer)
                .transpose()?,
        });
    }
    Ok(memories)
}

fn select_lines(
    connection: &Connection,
    which: &str,
    parameters: &[&dyn rusqlite::ToSql],
) -> Result<Vec<StoredMemoryLine>, StoreError> {
    let mut statement = connection.prepare(&format!(
        "SELECT seq, at_ms, project, act FROM memory_log {which}"
    ))?;
    let mut rows = statement.query(parameters)?;
    let mut lines = Vec::new();
    while let Some(row) = rows.next()? {
        lines.push(StoredMemoryLine {
            entry: MemoryLogEntry {
                seq: from_sql_integer(row.get(0)?)?,
                at_ms: from_sql_integer(row.get(1)?)?,
                act: serde_json::from_str(&row.get::<_, String>(3)?)?,
            },
            project: row.get(2)?,
        });
    }
    Ok(lines)
}

/// The bare name of a state, as SQL compares it.
fn text_of(state: MemoryState) -> String {
    json!(state).as_str().unwrap_or_default().to_owned()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::key::{DatabaseKey, KEY_LEN};
    use crate::schema::{MIGRATIONS, configure, open_current};
    use crate::test_support::test_dir;
    use phoenix_protocol::{AgentKind, MemoryActor, MemorySource};
    use std::fs;
    use std::path::{Path, PathBuf};

    const PROJECT: &str = "C:/kod/odyssey";

    fn key() -> DatabaseKey {
        DatabaseKey::from_bytes(&[4; KEY_LEN]).expect("valid length")
    }

    fn open(name: &str) -> (Store, PathBuf) {
        let path = test_dir(name).join("phoenix.db");
        (Store::open(&path, &key()).expect("store opens"), path)
    }

    fn memory(id: &str, project: &str, text: &str) -> StoredMemory {
        StoredMemory {
            id: id.to_owned(),
            project: project.to_owned(),
            text: text.to_owned(),
            state: MemoryState::Waiting,
            origin: MemoryOrigin {
                agent: AgentKind::Codex,
                name: Some("Belgeci".to_owned()),
                model: None,
                source: MemorySource::Merge,
            },
            sources: vec!["a".to_owned()],
            merged_into: None,
            proposed_at_ms: 7,
            kept_at_ms: None,
        }
    }

    fn by_agent() -> MemoryAct {
        MemoryAct::Read {
            by: MemoryActor {
                agent: AgentKind::Claude,
                name: None,
            },
            count: 1,
        }
    }

    #[test]
    fn memory_is_read_back_as_it_was_written_and_only_in_its_project() {
        let (store, _) = open("memory-round");
        let mut kept = memory("1", PROJECT, "Testler pytest ile çalışır.");
        store.add_memory(&kept).expect("written");
        store
            .add_memory(&memory("2", "C:/kod/baska", "başka"))
            .expect("written");

        kept.state = MemoryState::Kept;
        kept.sources = Vec::new();
        kept.merged_into = Some("9".to_owned());
        kept.kept_at_ms = Some(12);
        store.update_memory(&kept).expect("changed");

        assert_eq!(store.memories(PROJECT).expect("read"), [kept.clone()]);
        assert_eq!(store.memory("1").expect("read"), Some(kept));
        assert_eq!(
            store.memory_projects().expect("read"),
            [
                ("C:/kod/baska".to_owned(), 1, 0),
                (PROJECT.to_owned(), 0, 1)
            ]
        );
    }

    #[test]
    fn work_that_fails_half_way_changes_nothing() {
        let (store, _) = open("memory-at-once");

        let failed: Result<(), StoreError> = store.at_once(|store| {
            store.add_memory(&memory("1", PROJECT, "yarım"))?;
            Err(StoreError::UnknownEvent)
        });

        assert!(failed.is_err());
        assert_eq!(store.memory("1").expect("read"), None);
    }

    /// The pages of the real file are encrypted, so the file is looked into
    /// where the very same schema and settings are used without a key.
    #[test]
    fn deleted_text_is_nowhere_in_the_file() {
        let path = test_dir("memory-deleted").join("acik.db");
        let connection = Connection::open(&path).expect("the file opens");
        configure(&connection).expect("configured");
        for migration in MIGRATIONS {
            connection.execute_batch(migration).expect("applied");
        }
        let store = Store { connection };
        let canary = "KANARYA-SILINEN-METIN-7731";
        // Long enough to leave the row's own page too.
        let long = format!("{canary} {}", "uzun ".repeat(2000));
        for (id, text) in [("1", canary), ("2", long.as_str()), ("3", "kalan kayıt")] {
            store
                .add_memory(&memory(id, PROJECT, text))
                .expect("written");
        }
        assert!(holds(&path, canary));

        store.delete_memory("1").expect("deleted");
        store.delete_memory("2").expect("deleted");

        assert!(!holds(&path, canary));
        assert!(holds(&path, "kalan kayıt"));
    }

    fn holds(path: &Path, text: &str) -> bool {
        let bytes = fs::read(path).expect("the file is readable");
        bytes
            .windows(text.len())
            .any(|part| part == text.as_bytes())
    }

    #[test]
    fn every_store_writes_over_what_it_deletes() {
        let (store, _) = open("memory-secure");

        let mode: i64 = store
            .connection
            .pragma_query_value(None, "secure_delete", |row| row.get(0))
            .expect("the mode is read");
        assert_eq!(mode, 1);
    }

    #[test]
    fn secret_does_not_reach_the_row_even_if_it_was_let_through() {
        let (store, _) = open("memory-masked");
        let key = "ghp_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789";

        store
            .add_memory(&memory("1", PROJECT, &format!("anahtar {key}")))
            .expect("written");

        let read = store.memory("1").expect("read").expect("there");
        assert!(!read.text.contains("ghp_"), "{}", read.text);
    }

    #[test]
    fn log_can_neither_be_changed_nor_shortened() {
        let (store, _) = open("memory-log");
        store
            .log_memory(5, PROJECT, &MemoryAct::Declined)
            .expect("written");

        for sql in ["UPDATE memory_log SET at_ms = 1", "DELETE FROM memory_log"] {
            let refused = store.connection.execute(sql, []).expect_err("refused");
            assert!(refused.to_string().contains("append-only"), "{refused}");
        }
        let log = store.memory_log(PROJECT, 9).expect("read");
        assert_eq!(log.len(), 1);
        assert_eq!((log[0].at_ms, &log[0].act), (5, &MemoryAct::Declined));
        assert_eq!(store.memory_log("C:/kod/baska", 9).expect("read"), []);
    }

    #[test]
    fn log_is_bounded_and_an_agent_cannot_push_the_users_lines_out() {
        let (store, _) = open("memory-log-bound");
        store
            .log_memory(1, PROJECT, &MemoryAct::Deleted)
            .expect("written");

        store
            .at_once(|store| {
                (0..1_100).try_for_each(|at| store.log_memory(2 + at, PROJECT, &by_agent()))
            })
            .expect("written");

        let log = store.memory_log(PROJECT, 5_000).expect("read");
        let agents = log.iter().filter(|line| line.act.is_an_agents()).count();
        assert_eq!(agents, 1_000);
        assert_eq!(log[0].at_ms, 1_101, "the newest are the ones that stay");
        assert_eq!(log.last().expect("a line").act, MemoryAct::Deleted);
        let since = store.memory_log_since(0).expect("read");
        assert_eq!(since.len(), 1, "an agent's lines are left out");
    }

    #[test]
    fn store_of_the_version_before_gains_the_memory_and_keeps_the_rest() {
        let path = test_dir("memory-migration").join("phoenix.db");
        let before = open_current(&path, &key(), &MIGRATIONS[..3]).expect("store opens");
        before
            .execute_batch(
                "INSERT INTO events (session_id, at_ms, payload)
                 VALUES ('s', 1, '{\"type\":\"user_message\",\"text\":\"eski\"}');
                 INSERT INTO settings (name, value) VALUES ('a', '1');",
            )
            .expect("rows are inserted");
        drop(before);

        let store = Store::open(&path, &key()).expect("the upgrade succeeds");

        assert_eq!(store.events_after("s", 0).expect("read").len(), 1);
        assert_eq!(store.setting("a").expect("read").as_deref(), Some("1"));
        assert_eq!(store.memories(PROJECT).expect("read"), []);
        store
            .add_memory(&memory("1", PROJECT, "yeni"))
            .expect("written");
    }
}
