//! The cards of the task boards. Unlike the events they are changed in place
//! and can be removed. What the user writes on one is masked like the
//! settings are.

use crate::error::StoreError;
use crate::mask::mask_secrets;
use crate::store::Store;
use phoenix_protocol::{BoardCard, BoardLane, CardDraft};
use rusqlite::{Connection, OptionalExtension, Row, params};

/// The first schema that keeps cards.
pub(crate) const CARDS_SINCE: u32 = 4;
const COLUMNS: &str = "id, project, lane, place, title, details, label, session_id, branch";

/// A card as the file holds it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StoredCard {
    /// The folder of the project it belongs to.
    pub project: String,
    /// Its place in the lane, from the smallest on.
    pub place: i64,
    /// Says nothing of who works on it.
    pub card: BoardCard,
}

impl Store {
    /// Every folder that has cards, as it was written with the first one.
    pub fn card_projects(&self) -> Result<Vec<String>, StoreError> {
        let mut statement = self
            .connection
            .prepare("SELECT DISTINCT project FROM board_cards ORDER BY project")?;
        let rows = statement.query_map([], |row| row.get(0))?;
        Ok(rows.collect::<Result<_, _>>()?)
    }

    /// The cards of a project, each lane in its order.
    pub fn cards(&self, project: &str) -> Result<Vec<BoardCard>, StoreError> {
        let mut statement = self.connection.prepare(&format!(
            "SELECT {COLUMNS} FROM board_cards WHERE project = ?1 ORDER BY lane, place, id"
        ))?;
        let rows = statement.query_map(params![project], read_card)?;
        rows.map(|row| Ok(row??.card)).collect()
    }

    pub fn card(&self, id: &str) -> Result<Option<StoredCard>, StoreError> {
        let sql = format!("SELECT {COLUMNS} FROM board_cards WHERE id = ?1");
        self.connection
            .query_row(&sql, params![id], read_card)
            .optional()?
            .transpose()
    }

    /// Puts a new card at the end of a lane.
    pub fn add_card(
        &self,
        id: &str,
        project: &str,
        lane: BoardLane,
        draft: &CardDraft,
    ) -> Result<(), StoreError> {
        let name = lane_name(lane);
        self.connection.execute(
            "INSERT INTO board_cards (id, project, lane, place, title, details, label)
             VALUES (?1, ?2, ?3,
                     (SELECT coalesce(max(place), 0) + 1 FROM board_cards
                      WHERE project = ?2 AND lane = ?3),
                     ?4, ?5, ?6)",
            params![
                id,
                project,
                name,
                mask_secrets(&draft.title).as_ref(),
                mask_secrets(&draft.details).as_ref(),
                mask_secrets(&draft.label).as_ref()
            ],
        )?;
        Ok(())
    }

    /// Whether there was such a card.
    pub fn edit_card(&self, id: &str, draft: &CardDraft) -> Result<bool, StoreError> {
        let changed = self.connection.execute(
            "UPDATE board_cards SET title = ?2, details = ?3, label = ?4 WHERE id = ?1",
            params![
                id,
                mask_secrets(&draft.title).as_ref(),
                mask_secrets(&draft.details).as_ref(),
                mask_secrets(&draft.label).as_ref()
            ],
        )?;
        Ok(changed > 0)
    }

    /// Puts a card before another one of `lane`, or at its end when there is
    /// no such card. Whether the card itself was there.
    pub fn move_card(
        &self,
        id: &str,
        lane: BoardLane,
        before: Option<&str>,
    ) -> Result<bool, StoreError> {
        let whole = self.connection.unchecked_transaction()?;
        let moved = place_card(&whole, id, lane, before)?;
        whole.commit()?;
        Ok(moved)
    }

    /// Whether there was such a card.
    pub fn remove_card(&self, id: &str) -> Result<bool, StoreError> {
        let removed = self
            .connection
            .execute("DELETE FROM board_cards WHERE id = ?1", params![id])?;
        Ok(removed > 0)
    }

    /// Notes the session that was started from a card and its branch, and
    /// puts the card among the running ones. Whether the card is still there.
    pub fn start_card(&self, id: &str, session_id: &str, branch: &str) -> Result<bool, StoreError> {
        let whole = self.connection.unchecked_transaction()?;
        whole.execute(
            "UPDATE board_cards SET session_id = ?2, branch = ?3 WHERE id = ?1",
            params![id, session_id, branch],
        )?;
        let is_there = place_card(&whole, id, BoardLane::Running, None)?;
        whole.commit()?;
        Ok(is_there)
    }

    /// The cards forget a session; they stay where they are.
    pub fn forget_card_session(&self, session_id: &str) -> Result<(), StoreError> {
        self.connection.execute(
            "UPDATE board_cards SET session_id = NULL WHERE session_id = ?1",
            params![session_id],
        )?;
        Ok(())
    }
}

/// Numbers the lane anew with the card in it.
fn place_card(
    connection: &Connection,
    id: &str,
    lane: BoardLane,
    before: Option<&str>,
) -> Result<bool, StoreError> {
    let project: Option<String> = connection
        .query_row(
            "SELECT project FROM board_cards WHERE id = ?1",
            params![id],
            |row| row.get(0),
        )
        .optional()?;
    let Some(project) = project else {
        return Ok(false);
    };
    let name = lane_name(lane);
    let mut statement = connection.prepare(
        "SELECT id FROM board_cards WHERE project = ?1 AND lane = ?2 ORDER BY place, id",
    )?;
    let mut lane_ids: Vec<String> = statement
        .query_map(params![project, name], |row| row.get(0))?
        .collect::<Result<_, _>>()?;
    if before == Some(id) && lane_ids.iter().any(|one| one == id) {
        return Ok(true);
    }
    lane_ids.retain(|one| one != id);
    let at = lane_ids
        .iter()
        .position(|one| Some(one.as_str()) == before)
        .unwrap_or(lane_ids.len());
    lane_ids.insert(at, id.to_owned());
    let mut update =
        connection.prepare("UPDATE board_cards SET lane = ?2, place = ?3 WHERE id = ?1")?;
    for (place, one) in (1_i64..).zip(&lane_ids) {
        update.execute(params![one, name, place])?;
    }
    Ok(true)
}

/// Every card of every project.
pub(crate) fn all_cards(connection: &Connection) -> Result<Vec<StoredCard>, StoreError> {
    let mut statement = connection.prepare(&format!(
        "SELECT {COLUMNS} FROM board_cards ORDER BY project, lane, place, id"
    ))?;
    let rows = statement.query_map([], read_card)?;
    rows.map(|row| row?).collect()
}

/// Writes a card of another store as it is there.
pub(crate) fn insert_card(connection: &Connection, stored: &StoredCard) -> Result<(), StoreError> {
    let StoredCard {
        project,
        place,
        card,
    } = stored;
    connection.execute(
        &format!("INSERT INTO board_cards ({COLUMNS}) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)"),
        params![
            card.id,
            project,
            lane_name(card.lane),
            place,
            card.title,
            card.details,
            card.label,
            card.session_id,
            card.branch
        ],
    )?;
    Ok(())
}

fn read_card(row: &Row) -> rusqlite::Result<Result<StoredCard, StoreError>> {
    let (id, project, lane, place) = (
        row.get(0)?,
        row.get(1)?,
        row.get::<_, String>(2)?,
        row.get(3)?,
    );
    let (title, details, label) = (row.get(4)?, row.get(5)?, row.get(6)?);
    let (session_id, branch) = (row.get(7)?, row.get(8)?);
    Ok(serde_json::from_value(lane.into())
        .map(|lane| StoredCard {
            project,
            place,
            card: BoardCard {
                id,
                lane,
                title,
                details,
                label,
                session_id,
                worker: None,
                branch,
            },
        })
        .map_err(StoreError::from))
}

/// As the protocol spells it.
fn lane_name(lane: BoardLane) -> String {
    match serde_json::to_value(lane) {
        Ok(serde_json::Value::String(name)) => name,
        _ => unreachable!("a lane is written as its name"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::schema::{MIGRATIONS, open_current};
    use crate::test_support::test_dir;
    use crate::{DatabaseKey, MASK};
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

    fn draft(title: &str) -> CardDraft {
        CardDraft {
            title: title.to_owned(),
            details: String::new(),
            label: String::new(),
        }
    }

    fn with_cards(name: &str, ids: &[&str]) -> (Store, PathBuf) {
        let (store, path) = fresh(name);
        for id in ids {
            store
                .add_card(id, PROJECT, BoardLane::Todo, &draft(id))
                .expect("the card is written");
        }
        (store, path)
    }

    fn lane(store: &Store, lane: BoardLane) -> Vec<String> {
        let cards = store.cards(PROJECT).expect("the cards are read");
        cards
            .into_iter()
            .filter(|card| card.lane == lane)
            .map(|card| card.id)
            .collect()
    }

    #[test]
    fn the_board_is_the_same_after_the_store_is_opened_again() {
        let (store, path) = with_cards("cards-reopen", &["a", "b", "c"]);
        store.move_card("c", BoardLane::Todo, Some("a")).unwrap();
        store.start_card("b", "s-1", "phoenix/b").unwrap();
        let before = store.cards(PROJECT).unwrap();
        drop(store);

        let after = open(&path).cards(PROJECT).unwrap();

        assert_eq!(after, before);
        let started = after.iter().find(|card| card.id == "b").expect("it stays");
        assert_eq!(started.lane, BoardLane::Running);
        assert_eq!(started.session_id.as_deref(), Some("s-1"));
        assert_eq!(started.branch.as_deref(), Some("phoenix/b"));
    }

    #[test]
    fn a_file_from_before_the_boards_gains_an_empty_one_and_keeps_its_events() {
        let path = test_dir("cards-old-schema").join("phoenix.db");
        let before = usize::try_from(CARDS_SINCE - 1).expect("a small number");
        let old = open_current(&path, &key(), &MIGRATIONS[..before]).expect("store opens");
        let insert = "INSERT INTO events (session_id, at_ms, payload)
                      VALUES ('s', 1, '{\"type\": \"user_message\", \"text\": \"eski\"}')";
        old.execute(insert, []).expect("row is inserted");
        assert!(old.prepare("SELECT * FROM board_cards").is_err());
        drop(old);

        let store = open(&path);

        assert_eq!(store.events_after("s", 0).unwrap().len(), 1);
        assert_eq!(store.cards(PROJECT).unwrap(), []);
        store
            .add_card("a", PROJECT, BoardLane::Todo, &draft("yeni"))
            .expect("a card fits in");
        assert_eq!(lane(&store, BoardLane::Todo), ["a"]);
    }

    #[test]
    fn a_card_goes_before_the_named_one_or_to_the_end() {
        let (store, _) = with_cards("cards-move", &["a", "b", "c"]);

        store.move_card("c", BoardLane::Todo, Some("b")).unwrap();
        assert_eq!(lane(&store, BoardLane::Todo), ["a", "c", "b"]);
        store.move_card("a", BoardLane::Todo, None).unwrap();
        assert_eq!(lane(&store, BoardLane::Todo), ["c", "b", "a"]);
        store.move_card("b", BoardLane::Todo, Some("b")).unwrap();
        assert_eq!(lane(&store, BoardLane::Todo), ["c", "b", "a"]);

        store.move_card("b", BoardLane::Done, Some("yok")).unwrap();
        store.move_card("a", BoardLane::Done, Some("b")).unwrap();
        assert_eq!(lane(&store, BoardLane::Todo), ["c"]);
        assert_eq!(lane(&store, BoardLane::Done), ["a", "b"]);
        assert!(!store.move_card("yok", BoardLane::Done, None).unwrap());
    }

    #[test]
    fn a_card_is_only_on_its_own_projects_board() {
        let (store, _) = with_cards("cards-projects", &["a"]);
        store
            .add_card("t", "C:/kod/tez", BoardLane::Todo, &draft("t"))
            .unwrap();

        // A card of another project is nothing to stand before.
        store.move_card("a", BoardLane::Todo, Some("t")).unwrap();

        assert_eq!(lane(&store, BoardLane::Todo), ["a"]);
        assert_eq!(store.cards("C:/kod/tez").unwrap().len(), 1);
        assert_eq!(store.card_projects().unwrap(), [PROJECT, "C:/kod/tez"]);
        assert_eq!(store.cards("C:/kod/baska").unwrap(), []);
    }

    #[test]
    fn a_forgotten_session_leaves_the_card_and_its_branch() {
        let (store, _) = with_cards("cards-forget", &["a", "b"]);
        store.start_card("a", "s-1", "phoenix/a").unwrap();
        store.start_card("b", "s-2", "phoenix/b").unwrap();

        store.forget_card_session("s-1").unwrap();

        let card = store.card("a").unwrap().expect("the card stays").card;
        assert_eq!(card.session_id, None);
        assert_eq!(card.branch.as_deref(), Some("phoenix/a"));
        assert_eq!(card.lane, BoardLane::Running);
        let other = store.card("b").unwrap().expect("the card stays").card;
        assert_eq!(other.session_id.as_deref(), Some("s-2"));
    }

    #[test]
    fn what_is_written_on_a_card_is_masked_and_not_readable_in_the_file() {
        let secret = "sk-ant-api03-AbCdEfGhIjKlMnOpQrStUvWxYz0123456789";
        let (store, path) = fresh("cards-mask");
        let with_secret = CardDraft {
            title: format!("dene {secret}"),
            details: format!("anahtar {secret}"),
            label: "gizlikelime".to_owned(),
        };
        store
            .add_card("a", PROJECT, BoardLane::Todo, &with_secret)
            .unwrap();
        store
            .add_card("b", PROJECT, BoardLane::Todo, &draft("b"))
            .unwrap();
        store.edit_card("b", &with_secret).unwrap();

        for card in store.cards(PROJECT).unwrap() {
            assert!(card.title.contains(MASK), "{card:?}");
            assert!(card.details.contains(MASK), "{card:?}");
            assert!(!format!("{card:?}").contains(secret));
        }
        drop(store);
        let bytes = std::fs::read(path).expect("the file is readable");
        assert!(!bytes.windows(11).any(|part| part == b"gizlikelime"));
    }
}
