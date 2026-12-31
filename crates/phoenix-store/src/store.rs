use crate::error::StoreError;
use crate::key::DatabaseKey;
use crate::mask::{mask_json, mask_secrets};
use crate::schema::{MIGRATIONS, open_current};
use crate::search::SearchWords;
use phoenix_protocol::{
    AgentQuota, Decision, DecisionSource, Event, EventKind, SearchResult, SessionSummary,
    TurnSpend, UserDecision,
};
use rusqlite::{Connection, Row, params};
use std::collections::{HashMap, HashSet};
use std::path::Path;

/// The encrypted, append-only event log.
pub struct Store {
    pub(crate) connection: Connection,
}

/// What someone wrote in a session, whole.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StoredMessage {
    pub seq: u64,
    pub session_id: String,
    pub at_ms: u64,
    pub text: String,
    /// Not by an agent.
    pub by_user: bool,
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

    /// Writes a chat that was held elsewhere, each event with its own time:
    /// all of them or none.
    pub fn append_past(
        &self,
        session_id: &str,
        past: &[(u64, EventKind)],
    ) -> Result<(), StoreError> {
        let whole = self.connection.unchecked_transaction()?;
        for (at_ms, kind) in past {
            self.append(session_id, *at_ms, kind)?;
        }
        Ok(whole.commit()?)
    }

    /// The ids the agents' own programs gave to the chats that are here.
    pub fn ids_of_agents(&self) -> Result<HashSet<String>, StoreError> {
        let ids_in = |kind: &str, field: &str| {
            format!(
                "SELECT json_extract(payload, '$.{field}') FROM events
                  WHERE json_extract(payload, '$.type') = '{kind}'
                    AND json_extract(payload, '$.{field}') IS NOT NULL
                    AND session_id NOT IN (SELECT session_id FROM deleted_sessions)"
            )
        };
        let mut statement = self.connection.prepare(&format!(
            "{} UNION {}",
            ids_in("session_started", "agent_session_id"),
            ids_in("chat_taken_over", "chat_id")
        ))?;
        let ids = statement.query_map([], |row| row.get(0))?;
        Ok(ids.collect::<Result<_, _>>()?)
    }

    /// The session's events after `after_seq`, oldest first; pass 0 for all.
    pub fn events_after(&self, session_id: &str, after_seq: u64) -> Result<Vec<Event>, StoreError> {
        self.select_events(
            "SELECT seq, session_id, at_ms, payload FROM events
             WHERE session_id = ?1 AND seq > ?2
               AND session_id NOT IN (SELECT session_id FROM deleted_sessions)
             ORDER BY seq",
            params![session_id, to_sql_integer(after_seq)?],
        )
    }

    /// Deletes what was said and done in a session, for good. Only what the
    /// usage is counted from stays: which agent it was, its tokens and the
    /// quotas it reported.
    pub fn delete_session(&self, session_id: &str, at_ms: u64) -> Result<(), StoreError> {
        self.at_once(|store| {
            store.connection.execute(
                "INSERT INTO deleted_sessions (session_id, at_ms) VALUES (?1, ?2)",
                params![session_id, to_sql_integer(at_ms)?],
            )?;
            store.connection.execute(
                "DELETE FROM events WHERE session_id = ?1
                   AND json_extract(payload, '$.type')
                       NOT IN ('session_started', 'tokens_spent', 'quota_updated')",
                params![session_id],
            )?;
            Ok(())
        })
    }

    /// The newest message of each session that holds every word, newest
    /// session first, for at most `limit` sessions. Only what the user and
    /// the agents wrote is searched, not the output of tools.
    pub fn search(
        &self,
        words: &SearchWords,
        limit: usize,
    ) -> Result<Vec<SearchResult>, StoreError> {
        let mut found_in = HashSet::new();
        let mut results = Vec::new();
        self.each_message(|message| {
            if !found_in.contains(&message.session_id)
                && let Some(snippet) = words.snippet(&message.text)
            {
                found_in.insert(message.session_id.clone());
                results.push(SearchResult {
                    seq: message.seq,
                    session_id: message.session_id,
                    at_ms: message.at_ms,
                    snippet,
                });
            }
            results.len() < limit
        })?;
        Ok(results)
    }

    /// The newest message with every word of each of `sessions`, the newest
    /// first and whole, for at most `limit` of them.
    pub fn newest_with(
        &self,
        words: &SearchWords,
        sessions: &HashSet<String>,
        limit: usize,
    ) -> Result<Vec<StoredMessage>, StoreError> {
        let mut found_in = HashSet::new();
        let mut found = Vec::new();
        self.each_message(|message| {
            if sessions.contains(&message.session_id)
                && !found_in.contains(&message.session_id)
                && words.first_place(&message.text).is_some()
            {
                found_in.insert(message.session_id.clone());
                found.push(message);
            }
            found.len() < limit
        })?;
        Ok(found)
    }

    /// Hands over what the user and the agents wrote, the newest first, for
    /// as long as `goes_on` says so.
    fn each_message(
        &self,
        mut goes_on: impl FnMut(StoredMessage) -> bool,
    ) -> Result<(), StoreError> {
        let mut statement = self.connection.prepare(
            "SELECT seq, session_id, at_ms,
                    coalesce(json_extract(payload, '$.text'), json_extract(payload, '$.note'),
                             json_extract(payload, '$.title') || char(10) ||
                             json_extract(payload, '$.details')),
                    json_extract(payload, '$.type') IN ('user_message', 'card_received')
                    OR json_extract(payload, '$.from.kind') IS 'user'
             FROM events
             WHERE json_extract(payload, '$.type')
                   IN ('user_message', 'assistant_text', 'handoff_received', 'card_received',
                       'room_received')
             ORDER BY seq DESC",
        )?;
        let mut rows = statement.query([])?;
        while let Some(row) = rows.next()? {
            let message = StoredMessage {
                seq: from_sql_integer(row.get(0)?)?,
                session_id: row.get(1)?,
                at_ms: from_sql_integer(row.get(2)?)?,
                text: row.get(3)?,
                by_user: row.get(4)?,
            };
            if !goes_on(message) {
                break;
            }
        }
        Ok(())
    }

    /// What each turn used since `from_ms`, oldest first.
    pub fn spending_since(&self, from_ms: u64) -> Result<Vec<TurnSpend>, StoreError> {
        let events = self.events_of_type_since("tokens_spent", from_ms)?;
        Ok(events
            .into_iter()
            .filter_map(|event| match event.kind {
                EventKind::TokensSpent { models, timing } => Some(TurnSpend {
                    session_id: event.session_id,
                    at_ms: event.at_ms,
                    models,
                    timing,
                }),
                _ => None,
            })
            .collect())
    }

    /// The cards the user answered since `from_ms`, oldest first; what a
    /// rule or a timeout settled is not among them.
    pub fn user_decisions_since(&self, from_ms: u64) -> Result<Vec<UserDecision>, StoreError> {
        let events = self.events_of_type_since("permission_resolved", from_ms)?;
        Ok(events
            .into_iter()
            .filter_map(|event| match event.kind {
                EventKind::PermissionResolved {
                    decision,
                    source: DecisionSource::Desktop | DecisionSource::Phone,
                    ..
                } => Some(UserDecision {
                    at_ms: event.at_ms,
                    allowed: decision != Decision::Deny,
                }),
                _ => None,
            })
            .collect())
    }

    /// Every event since `from_ms`, of all sessions, oldest first.
    pub fn events_since(&self, from_ms: u64) -> Result<Vec<Event>, StoreError> {
        self.select_events(
            "SELECT seq, session_id, at_ms, payload FROM events
             WHERE at_ms >= ?1 ORDER BY seq",
            params![to_sql_integer(from_ms)?],
        )
    }

    fn events_of_type_since(&self, kind: &str, from_ms: u64) -> Result<Vec<Event>, StoreError> {
        self.select_events(
            "SELECT seq, session_id, at_ms, payload FROM events
             WHERE json_extract(payload, '$.type') = ?1 AND at_ms >= ?2 ORDER BY seq",
            params![kind, to_sql_integer(from_ms)?],
        )
    }

    /// A saved setting, or `None` when it was never saved.
    pub fn setting(&self, name: &str) -> Result<Option<String>, StoreError> {
        let mut statement = self
            .connection
            .prepare("SELECT value FROM settings WHERE name = ?1")?;
        let mut rows = statement.query_map(params![name], |row| row.get(0))?;
        Ok(rows.next().transpose()?)
    }

    /// Saves a setting, replacing what was saved under the same name.
    pub fn set_setting(&self, name: &str, value: &str) -> Result<(), StoreError> {
        self.connection.execute(
            "INSERT INTO settings (name, value) VALUES (?1, ?2)
             ON CONFLICT (name) DO UPDATE SET value = excluded.value",
            params![name, mask_secrets(value).as_ref()],
        )?;
        Ok(())
    }

    /// Every session in the log, most recently active first. The title is
    /// the name of the routine it is a run of, its first user message, the note it was handed work with, the
    /// title of the card it was started from, or what the conversation moved
    /// to it started with; a branch nothing was
    /// written in yet has the name of what it branched off.
    pub fn sessions(&self) -> Result<Vec<SessionSummary>, StoreError> {
        let first_field = |kind: &str, field: &str| {
            format!(
                "(SELECT json_extract(first.payload, '$.{field}') FROM events first
                  WHERE first.session_id = events.session_id
                    AND json_extract(first.payload, '$.type') = '{kind}'
                  ORDER BY first.seq LIMIT 1)"
            )
        };
        let title = "(SELECT coalesce(json_extract(first.payload, '$.text'),
                                      json_extract(first.payload, '$.note'),
                                      json_extract(first.payload, '$.title'))
                      FROM events first
                      WHERE first.session_id = events.session_id
                        AND json_extract(first.payload, '$.type')
                            IN ('user_message', 'handoff_received', 'conversation_received',
                                'card_received', 'thread_of')
                      ORDER BY first.seq LIMIT 1)";
        // What a chat beside some work handed over before it stood below that
        // one is not what it is about.
        let own_title = "(SELECT json_extract(said.payload, '$.text') FROM events said
                          WHERE said.session_id = events.session_id
                            AND json_extract(said.payload, '$.type') = 'user_message'
                            AND said.seq < (SELECT min(below.seq) FROM events below
                                WHERE below.session_id = events.session_id
                                  AND json_extract(below.payload, '$.type') = 'opened_under')
                          ORDER BY said.seq DESC LIMIT 1)";
        let first_of = |kind: &str| {
            format!(
                "(SELECT min(first.seq) FROM events first
                  WHERE first.session_id = events.session_id
                    AND json_extract(first.payload, '$.type') = '{kind}')"
            )
        };
        // A branch says what it is before its agent has started.
        let cwd = format!(
            "coalesce({}, {})",
            first_field("session_started", "cwd"),
            first_field("session_forked", "cwd"),
        );
        // The user may have had another one go on with it.
        let agent = "(SELECT json_extract(last.payload, '$.agent') FROM events last
                      WHERE last.session_id = events.session_id
                        AND json_extract(last.payload, '$.type')
                            IN ('session_started', 'agent_changed', 'session_forked')
                      ORDER BY last.seq DESC LIMIT 1)";
        let sql = format!(
            "SELECT session_id, min(at_ms), max(at_ms),
                    coalesce({run_name}, nullif({name_before}, ''), {own_title}, {title},
                             {forked_title}),
                    {cwd}, {agent}, {forked_from}, {under}, {beside_session},
                    {thread_of}, {routine},
                    coalesce({spoken_to} < {written}, 0),
                    coalesce({from_phone} < {written}, 0),
                    {brought_from}
             FROM events
             WHERE session_id NOT IN (SELECT session_id FROM deleted_sessions)
             GROUP BY session_id ORDER BY max(seq) DESC",
            name_before = first_field("chat_taken_over", "title"),
            brought_from = first_field("chat_taken_over", "source"),
            forked_title = first_field("session_forked", "title"),
            forked_from = first_field("session_forked", "from_session_id"),
            under = first_field("opened_under", "parent_session_id"),
            beside_session = first_field("spoken_to", "beside_session"),
            thread_of = first_field("thread_of", "parent_session_id"),
            routine = first_field("run_by_routine", "routine_id"),
            run_name = first_field("run_by_routine", "name"),
            // A chat that was written is not begun aloud where it is spoken
            // to later.
            spoken_to = first_of("spoken_to"),
            written = first_of("user_message"),
            // The mark stands right before the words that came from there.
            from_phone = "(SELECT min(first.seq) FROM events first
                WHERE first.session_id = events.session_id
                  AND json_extract(first.payload, '$.type') = 'written_by_bridge'
                  AND json_extract(first.payload, '$.by_phone') = 1)",
        );
        let mut statement = self.connection.prepare(&sql)?;
        let rows = statement.query_map([], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, i64>(1)?,
                row.get::<_, i64>(2)?,
                row.get::<_, Option<String>>(3)?,
                row.get::<_, Option<String>>(4)?,
                row.get::<_, Option<String>>(5)?,
                row.get::<_, Option<String>>(6)?,
                row.get::<_, Option<String>>(7)?,
                row.get::<_, Option<String>>(8)?,
                row.get::<_, Option<String>>(9)?,
                row.get::<_, Option<String>>(10)?,
                row.get::<_, bool>(11)?,
                row.get::<_, bool>(12)?,
                row.get::<_, Option<String>>(13)?,
            ))
        })?;
        let mut sessions = Vec::new();
        for row in rows {
            let (
                session_id,
                started,
                last,
                title,
                cwd,
                agent,
                forked_from,
                under,
                beside_session,
                thread_of,
                routine,
                spoken,
                by_phone,
                brought_from,
            ) = row?;
            sessions.push(SessionSummary {
                session_id,
                title: title.unwrap_or_default(),
                cwd: cwd.unwrap_or_default(),
                // A name a newer version wrote reads as unknown.
                agent: agent.and_then(|name| serde_json::from_value(name.into()).ok()),
                started_at_ms: from_sql_integer(started)?,
                last_event_at_ms: from_sql_integer(last)?,
                forked_from,
                under,
                beside_session,
                thread_of,
                routine,
                spoken,
                by_phone,
                brought_from: brought_from
                    .and_then(|name| serde_json::from_value(name.into()).ok()),
                // The record knows none of these; the core fills them in.
                running: false,
                removed: false,
                pinned: false,
                symbol: None,
                unread: false,
                group: None,
                scratch: false,
            });
        }
        Ok(sessions)
    }

    /// The sessions whose record stops in the middle of a turn.
    pub fn sessions_in_a_turn(&self) -> Result<Vec<String>, StoreError> {
        const BEGINS: &str = "'user_message', 'handoff_delivered', 'turn_continued'";
        const ENDS: &str = "'turn_finished', 'agent_lost', 'session_ended'";
        let sql = format!(
            "SELECT session_id FROM (
                 SELECT DISTINCT session_id FROM events
                 WHERE json_extract(payload, '$.type') IN ({BEGINS})
             ) AS spoken
             WHERE (
                 SELECT json_extract(last.payload, '$.type') FROM events AS last
                 WHERE last.session_id = spoken.session_id
                   AND json_extract(last.payload, '$.type') IN ({BEGINS}, {ENDS})
                 ORDER BY last.seq DESC LIMIT 1
             ) IN ({BEGINS})"
        );
        let mut statement = self.connection.prepare(&sql)?;
        let ids = statement.query_map([], |row| row.get(0))?;
        Ok(ids.collect::<Result<_, _>>()?)
    }

    /// What each session began with: the user's message, or what came from
    /// another session. Oldest session first.
    pub fn origins(&self) -> Result<Vec<Event>, StoreError> {
        self.select_events(
            "SELECT seq, session_id, at_ms, payload FROM events WHERE seq IN (
                 SELECT min(seq) FROM events
                 WHERE json_extract(payload, '$.type')
                       IN ('user_message', 'turn_waiting', 'handoff_received',
                           'conversation_received', 'card_received', 'session_forked')
                 GROUP BY session_id
             ) ORDER BY seq",
            params![],
        )
    }

    /// Every branch, the oldest first.
    pub fn forks(&self) -> Result<Vec<Event>, StoreError> {
        self.events_of_type_since("session_forked", 0)
    }

    /// The name each session's agent of the user's had when it was chosen.
    pub fn definition_names(&self) -> Result<HashMap<String, String>, StoreError> {
        let chosen = self.events_of_type_since("definition_chosen", 0)?;
        Ok(chosen
            .into_iter()
            .filter_map(|event| match event.kind {
                EventKind::DefinitionChosen { name, .. } => Some((event.session_id, name)),
                _ => None,
            })
            .collect())
    }

    /// How many messages the user and the agent wrote in each session.
    pub fn message_counts(&self) -> Result<HashMap<String, u32>, StoreError> {
        let mut statement = self.connection.prepare(
            "SELECT session_id, count(*) FROM events
             WHERE json_extract(payload, '$.type') IN ('user_message', 'assistant_text')
             GROUP BY session_id",
        )?;
        let rows = statement.query_map([], |row| Ok((row.get(0)?, row.get(1)?)))?;
        Ok(rows.collect::<Result<_, _>>()?)
    }

    /// The newest quota each agent reported, in any session. A report that
    /// names no window says nothing and is passed over.
    pub fn latest_quotas(&self) -> Result<Vec<AgentQuota>, StoreError> {
        let mut statement = self.connection.prepare(
            // Whose it is says what came before it: another agent may have
            // gone on with the session. One may tell before it has started.
            "WITH told AS (
                 SELECT session_id, seq, at_ms, payload,
                        json_extract(payload, '$.type') = 'quota_updated' AS is_quota
                 FROM events
                 WHERE json_extract(payload, '$.type')
                       IN ('session_started', 'agent_changed', 'quota_updated')
             ), placed AS (
                 SELECT seq, at_ms, payload, is_quota,
                        coalesce(
                            max(iif(is_quota, NULL, seq))
                                OVER (PARTITION BY session_id ORDER BY seq),
                            min(iif(is_quota, NULL, seq)) OVER (PARTITION BY session_id)
                        ) AS began
                 FROM told
             )
             SELECT json_extract(began.payload, '$.agent') AS agent,
                    max(placed.seq), placed.at_ms, placed.payload
             FROM placed JOIN events began ON began.seq = placed.began
             WHERE placed.is_quota AND json_array_length(placed.payload, '$.windows') > 0
             GROUP BY agent ORDER BY agent",
        )?;
        let rows = statement.query_map([], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, i64>(2)?,
                row.get::<_, String>(3)?,
            ))
        })?;
        let mut quotas = Vec::new();
        for row in rows {
            let (agent, at_ms, payload) = row?;
            // An agent a newer version added has no name here yet.
            let Ok(agent) = serde_json::from_value(agent.into()) else {
                continue;
            };
            if let EventKind::QuotaUpdated { windows } = serde_json::from_str(&payload)? {
                quotas.push(AgentQuota {
                    agent,
                    windows,
                    at_ms: from_sql_integer(at_ms)?,
                });
            }
        }
        Ok(quotas)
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

pub(crate) fn to_sql_integer(value: u64) -> Result<i64, StoreError> {
    i64::try_from(value)
        .map_err(|error| rusqlite::Error::ToSqlConversionFailure(error.into()).into())
}

pub(crate) fn from_sql_integer(value: i64) -> Result<u64, StoreError> {
    u64::try_from(value).map_err(|_| rusqlite::Error::IntegralValueOutOfRange(0, value).into())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::test_support::test_dir;
    use phoenix_protocol::{AgentKind, ModelSpend, QuotaWindow, TurnTiming};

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

    fn started(agent: AgentKind) -> EventKind {
        EventKind::SessionStarted {
            agent,
            agent_session_id: None,
            model: None,
            cli_version: None,
            cwd: "C:/projeler/örnek".to_owned(),
        }
    }

    fn quota(utilizations: &[f64]) -> EventKind {
        EventKind::QuotaUpdated {
            windows: utilizations
                .iter()
                .map(|share| QuotaWindow {
                    name: "five_hour".to_owned(),
                    utilization: Some(*share),
                    resets_at_ms: None,
                    duration_mins: Some(300),
                })
                .collect(),
        }
    }

    #[test]
    fn newest_quota_of_each_agent_counts_whichever_session_reported_it() {
        let (store, _) = open_store("quotas");
        for (session, at_ms, kind) in [
            ("claude-1", 1, started(AgentKind::Claude)),
            ("claude-2", 2, started(AgentKind::Claude)),
            ("codex", 3, started(AgentKind::Codex)),
            ("claude-1", 10, quota(&[20.0])),
            ("codex", 11, quota(&[5.0])),
            ("claude-2", 12, quota(&[45.0])),
            // Says nothing, so what was known stays.
            ("claude-1", 13, quota(&[])),
            // Codex went on with a chat of Claude's.
            (
                "claude-2",
                14,
                EventKind::AgentChanged {
                    agent: AgentKind::Codex,
                },
            ),
            ("claude-2", 15, quota(&[7.0])),
        ] {
            store
                .append(session, at_ms, &kind)
                .expect("event is written");
        }

        let quotas = store.latest_quotas().expect("quotas are readable");

        let read: Vec<_> = quotas
            .iter()
            .map(|quota| (quota.agent, quota.windows[0].utilization, quota.at_ms))
            .collect();
        assert_eq!(
            read,
            [
                (AgentKind::Claude, Some(45.0), 12),
                (AgentKind::Codex, Some(7.0), 15)
            ]
        );
    }

    #[test]
    fn quota_is_absent_until_an_agent_reports_one() {
        let (store, _) = open_store("no-quota");
        store
            .append("s-1", 1, &started(AgentKind::Claude))
            .expect("event is written");

        assert_eq!(store.latest_quotas().expect("quotas are readable"), []);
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
    fn events_since_a_moment_are_those_of_every_session_from_it_on() {
        let (store, _) = open_store("since");
        for (session, at_ms, text) in [("s-1", 9, "eski"), ("s-1", 10, "bir"), ("s-2", 11, "iki")] {
            store
                .append(session, at_ms, &user_message(text))
                .expect("event is written");
        }

        let events = store.events_since(10).expect("events are readable");

        let read: Vec<_> = events
            .iter()
            .map(|event| (event.session_id.as_str(), event.at_ms))
            .collect();
        assert_eq!(read, [("s-1", 10), ("s-2", 11)]);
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
    fn deleted_session_is_gone_but_for_what_the_usage_is_counted_from() {
        let (store, _) = open_store("deleted-session");
        for (session, share) in [("s-2", 20.0), ("s-1", 45.0)] {
            store
                .append(session, 1, &started(AgentKind::Claude))
                .expect("event is written");
            store
                .append(session, 2, &user_message("gizli vergi hesabı"))
                .expect("event is written");
            store
                .append(session, 3, &quota(&[share]))
                .expect("event is written");
        }

        store.delete_session("s-1", 9).expect("it is deleted");

        let left: Vec<String> = store
            .sessions()
            .expect("sessions are listed")
            .into_iter()
            .map(|session| session.session_id)
            .collect();
        assert_eq!(left, ["s-2"]);
        assert_eq!(store.events_after("s-1", 0).expect("readable"), []);
        assert_eq!(store.events_after("s-2", 0).expect("readable").len(), 3);
        let said: u32 = store
            .connection
            .query_row(
                "SELECT count(*) FROM events WHERE session_id = 's-1' AND payload LIKE '%vergi%'",
                [],
                |row| row.get(0),
            )
            .expect("counted");
        assert_eq!(said, 0, "what was written is in the file no more");
        let quotas = store.latest_quotas().expect("quotas are readable");
        assert_eq!(quotas[0].windows[0].utilization, Some(45.0));
        // An agent that is slow to end brings nothing of it back.
        assert!(store.append("s-1", 10, &user_message("geç")).is_err());
        assert!(store.connection.execute("DELETE FROM events", []).is_err());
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

    fn forked(from: &str) -> EventKind {
        EventKind::SessionForked {
            from_session_id: from.to_owned(),
            from_seq: 2,
            from_at_ms: 11,
            agent: AgentKind::Codex,
            cwd: "C:/projeler/örnek".to_owned(),
            title: "ilk iş".to_owned(),
            messages: Vec::new(),
            left_out: 0,
            copied: false,
        }
    }

    #[test]
    fn branch_is_listed_as_what_it_branched_off_until_something_is_written_in_it() {
        let (store, _) = open_store("fork-listed");
        store.append("dal", 10, &forked("asıl")).expect("written");

        let listed = || store.sessions().expect("readable").remove(0);
        let empty = listed();
        store
            .append("dal", 20, &user_message("başka yoldan"))
            .expect("written");
        let written_in = listed();

        assert_eq!(empty.title, "ilk iş");
        assert_eq!(empty.cwd, "C:/projeler/örnek");
        assert_eq!(empty.agent, Some(AgentKind::Codex));
        assert_eq!(empty.forked_from.as_deref(), Some("asıl"));
        assert_eq!(written_in.title, "başka yoldan");
        assert_eq!(written_in.forked_from, empty.forked_from);
    }

    #[test]
    fn each_session_began_with_the_first_thing_that_came_to_it() {
        let (store, _) = open_store("origins");
        for (session, kind) in [
            ("asıl", started(AgentKind::Claude)),
            ("asıl", user_message("ilk")),
            ("dal", forked("asıl")),
            ("asıl", user_message("ikinci")),
            (
                "asıl",
                EventKind::AssistantText {
                    text: "cevap".to_owned(),
                },
            ),
            ("dal", user_message("dalda")),
            ("boş", started(AgentKind::Codex)),
        ] {
            store.append(session, 10, &kind).expect("written");
        }

        let origins = store.origins().expect("readable");
        let counts = store.message_counts().expect("readable");

        let read: Vec<_> = origins
            .iter()
            .map(|event| (event.session_id.as_str(), event.seq))
            .collect();
        assert_eq!(read, [("asıl", 2), ("dal", 3)]);
        assert_eq!(
            counts,
            HashMap::from([("asıl".into(), 3), ("dal".into(), 1)])
        );
        assert_eq!(store.forks().expect("readable"), origins[1..]);
    }

    #[test]
    fn session_that_began_with_handed_over_work_is_named_after_the_note() {
        let (store, _) = open_store("handoff-title");
        let received = |note: &str| EventKind::HandoffReceived {
            handoff_id: "h".to_owned(),
            from_session_id: "gönderen".to_owned(),
            from_agent: AgentKind::Claude,
            note: note.to_owned(),
            shared: None,
        };
        for (session, kind) in [
            ("devirle", received("sürüm notunu yaz")),
            ("devirle", user_message("devam")),
            ("mesajla", user_message("ilk iş")),
            ("mesajla", received("ek iş")),
        ] {
            store.append(session, 10, &kind).expect("event is written");
        }

        let titles: Vec<String> = store
            .sessions()
            .expect("sessions are readable")
            .into_iter()
            .map(|session| session.title)
            .collect();

        assert_eq!(titles, ["ilk iş", "sürüm notunu yaz"]);
    }

    #[test]
    fn session_started_from_a_card_is_named_after_it_and_found_by_its_words() {
        let (store, _) = open_store("card-title");
        let received = EventKind::CardReceived {
            handoff_id: "h".to_owned(),
            card_id: "k".to_owned(),
            title: "Arama kutusu".to_owned(),
            details: "Dersleri başlığa göre süzsün".to_owned(),
        };
        for kind in [received, user_message("devam")] {
            store.append("s", 10, &kind).expect("event is written");
        }

        assert_eq!(store.sessions().expect("readable")[0].title, "Arama kutusu");
        assert_eq!(store.origins().expect("readable")[0].seq, 1);
        for word in ["kutusu", "süzsün"] {
            let words = SearchWords::new(word).expect("a word");
            let found = store.search(&words, 9).expect("search runs");
            assert_eq!(found.len(), 1, "{word}");
        }
    }

    #[test]
    fn newest_message_with_the_words_comes_whole_and_only_from_the_sessions_named() {
        let (store, _) = open_store("newest-with");
        let long = format!("kaydırma {}", "uzun ".repeat(100));
        let answer = |text: &str| EventKind::AssistantText {
            text: text.to_owned(),
        };
        for (session, kind) in [
            ("bir", user_message("kaydırma bozuk")),
            ("bir", answer(&long)),
            ("iki", user_message("Kaydirma yavaş")),
            ("üç", user_message("kaydırma gizli")),
            ("dört", user_message("başka")),
        ] {
            store.append(session, 10, &kind).expect("event is written");
        }
        let words = SearchWords::new("kaydırma").expect("a word");
        let among = ["bir", "iki", "dört"].map(str::to_owned).into();

        let found = store.newest_with(&words, &among, 9).expect("it reads");

        let told: Vec<(&str, &str, bool)> = found
            .iter()
            .map(|it| (it.session_id.as_str(), it.text.as_str(), it.by_user))
            .collect();
        assert_eq!(
            told,
            [
                ("iki", "Kaydirma yavaş", true),
                ("bir", long.as_str(), false)
            ]
        );
        let one = store.newest_with(&words, &among, 1).expect("it reads");
        assert_eq!(one.len(), 1);
    }

    #[test]
    fn search_gives_the_newest_message_of_each_session_and_never_a_tools_output() {
        let (store, _) = open_store("search");
        let answer = |text: &str| EventKind::AssistantText {
            text: text.to_owned(),
        };
        let output = EventKind::ToolFinished {
            tool_use_id: "t".to_owned(),
            is_error: false,
            output: "kaydırma çıktısı".to_owned(),
        };
        for (session, kind) in [
            ("bir", user_message("kaydırma bozuk")),
            ("iki", output),
            ("üç", user_message("Kaydirma yavaş")),
            ("bir", answer("KAYDIRMA düzeldi")),
            ("bir", user_message("sağ ol")),
        ] {
            store.append(session, 10, &kind).expect("event is written");
        }
        let words = SearchWords::new("kaydırma").expect("a word");
        let sessions = |limit| -> Vec<(String, u64)> {
            store
                .search(&words, limit)
                .expect("search runs")
                .into_iter()
                .map(|result| (result.session_id, result.seq))
                .collect()
        };

        assert_eq!(sessions(9), [("bir".to_owned(), 4), ("üç".to_owned(), 3)]);
        assert_eq!(sessions(1), [("bir".to_owned(), 4)]);
    }

    #[test]
    fn spending_and_the_users_own_answers_are_read_from_a_moment_on() {
        let (store, _) = open_store("spending");
        let spent = |output_tokens| EventKind::TokensSpent {
            models: vec![ModelSpend {
                model: "m".to_owned(),
                input_tokens: 1,
                cache_read_tokens: 2,
                cache_write_tokens: 3,
                output_tokens,
                cost_micro_usd: Some(5),
            }],
            timing: TurnTiming {
                first_token_ms: Some(700),
                model_ms: None,
            },
        };
        let resolved = |decision, source| EventKind::PermissionResolved {
            request_id: "r".to_owned(),
            decision,
            source,
        };
        for (at_ms, kind) in [
            (10, spent(100)),
            (20, spent(200)),
            (10, resolved(Decision::Deny, DecisionSource::Desktop)),
            (
                20,
                resolved(Decision::AllowForSession, DecisionSource::Desktop),
            ),
            (21, resolved(Decision::Deny, DecisionSource::Rule)),
            (22, resolved(Decision::Deny, DecisionSource::Phone)),
        ] {
            store.append("s", at_ms, &kind).expect("event is written");
        }

        let turns = store.spending_since(20).expect("turns are readable");
        assert_eq!(turns.len(), 1);
        assert_eq!(
            (turns[0].at_ms, turns[0].models[0].output_tokens),
            (20, 200)
        );
        assert_eq!(turns[0].timing.first_token_ms, Some(700));
        let answers: Vec<(u64, bool)> = store
            .user_decisions_since(20)
            .expect("answers are readable")
            .iter()
            .map(|answer| (answer.at_ms, answer.allowed))
            .collect();
        assert_eq!(answers, [(20, true), (22, false)]);
    }

    #[test]
    fn sessions_are_listed_newest_first_with_their_first_message_folder_and_agent() {
        let (store, _) = open_store("sessions");
        let started = EventKind::SessionStarted {
            agent: AgentKind::Codex,
            agent_session_id: None,
            model: None,
            cli_version: None,
            cwd: "C:/projeler/örnek".to_owned(),
        };
        store
            .append("eski", 10, &user_message("ilk iş"))
            .expect("event is written");
        store
            .append("eski", 11, &started)
            .expect("event is written");
        store
            .append("yeni", 20, &user_message("ikinci iş"))
            .expect("event is written");
        store
            .append("eski", 30, &user_message("devam"))
            .expect("event is written");
        store
            .append("yeni", 40, &user_message("son"))
            .expect("event is written");

        let sessions = store.sessions().expect("sessions are readable");

        assert_eq!(
            sessions,
            vec![
                SessionSummary {
                    session_id: "yeni".to_owned(),
                    title: "ikinci iş".to_owned(),
                    cwd: String::new(),
                    agent: None,
                    started_at_ms: 20,
                    last_event_at_ms: 40,
                    running: false,
                    removed: false,
                    pinned: false,
                    symbol: None,
                    unread: false,
                    group: None,
                    forked_from: None,
                    under: None,
                    beside_session: None,
                    thread_of: None,
                    routine: None,
                    spoken: false,
                    by_phone: false,
                    brought_from: None,
                    scratch: false,
                },
                SessionSummary {
                    session_id: "eski".to_owned(),
                    title: "ilk iş".to_owned(),
                    cwd: "C:/projeler/örnek".to_owned(),
                    agent: Some(AgentKind::Codex),
                    started_at_ms: 10,
                    last_event_at_ms: 30,
                    running: false,
                    removed: false,
                    pinned: false,
                    symbol: None,
                    unread: false,
                    group: None,
                    forked_from: None,
                    under: None,
                    beside_session: None,
                    thread_of: None,
                    routine: None,
                    spoken: false,
                    by_phone: false,
                    brought_from: None,
                    scratch: false,
                },
            ]
        );
    }

    #[test]
    fn setting_is_kept_by_name_and_replaced_when_saved_again() {
        let (store, path) = open_store("settings");

        let before = store.setting("permissions").expect("settings are readable");
        store
            .set_setting("permissions", "birinci")
            .expect("setting is written");
        store
            .set_setting("permissions", "ikinci")
            .expect("setting is written");
        drop(store);
        let key = DatabaseKey::from_bytes(&[9; crate::KEY_LEN]).expect("valid length");
        let reopened = Store::open(&path, &key).expect("store opens");

        assert_eq!(before, None);
        assert_eq!(
            reopened
                .setting("permissions")
                .expect("settings are readable"),
            Some("ikinci".to_owned())
        );
        assert_eq!(
            reopened.setting("başka").expect("settings are readable"),
            None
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
