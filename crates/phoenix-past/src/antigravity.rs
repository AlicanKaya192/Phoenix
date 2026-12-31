//! The conversations of Antigravity, Google's app for Gemini. A conversation
//! itself is in a format of its own; what was said in it stands in the index
//! its search goes through.

use crate::{PastError, entry, millis_of, said};
use phoenix_protocol::{AgentHistoryEntry, AgentKind, PastEvent};
use rusqlite::{Connection, OpenFlags, params};
use std::path::PathBuf;

/// The app, the editor and the CLI keep theirs apart.
const FOLDERS: [&str; 3] = ["antigravity", "antigravity-ide", "antigravity-cli"];
const INDEX: &str = "conversation_summaries.db";

#[derive(Debug, Clone)]
pub struct AntigravityHistory {
    home: PathBuf,
}

impl AntigravityHistory {
    /// `home` is the folder `.gemini` of the user.
    pub fn new(home: PathBuf) -> Self {
        Self { home }
    }

    /// Every conversation of the user's, the latest first.
    pub fn list(&self) -> Result<Vec<AgentHistoryEntry>, PastError> {
        let mut found = Vec::new();
        for index in self.indexes() {
            // A version that keeps them another way hides none of the others.
            found.extend(index.and_then(|index| listed(&index)).unwrap_or_default());
        }
        found.sort_by_key(|entry| std::cmp::Reverse(entry.last_active_ms));
        Ok(found)
    }

    /// What was said in one, oldest first.
    pub fn read(&self, conversation_id: &str) -> Result<Vec<PastEvent>, PastError> {
        for index in self.indexes() {
            let Ok(index) = index else { continue };
            let talk = talk(&index, conversation_id)?;
            if !talk.is_empty() {
                return Ok(talk);
            }
        }
        Err(PastError::NotFound)
    }

    fn indexes(&self) -> impl Iterator<Item = Result<Connection, PastError>> {
        FOLDERS
            .iter()
            .map(|folder| self.home.join(folder).join(INDEX))
            .filter(|path| path.is_file())
            .map(|path| {
                let flags = OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX;
                Ok(Connection::open_with_flags(path, flags)?)
            })
    }
}

fn listed(index: &Connection) -> Result<Vec<AgentHistoryEntry>, PastError> {
    // The first row of a conversation in the index has its title and nothing
    // that was said; one without any words was only opened.
    let mut select = index.prepare(
        "SELECT summary.conversation_id, summary.preview, summary.workspace_uris,
                summary.last_modified_time,
                (SELECT title FROM conversations_fts said
                  WHERE said.conversation_id = summary.conversation_id
                    AND said.chunk_index = -1)
           FROM conversation_summaries summary
          WHERE summary.parent_conversation_id = ''
            AND EXISTS (SELECT 1 FROM conversations_fts said
                         WHERE said.conversation_id = summary.conversation_id
                           AND said.user_body <> '')",
    )?;
    let rows = select.query_map([], |row| {
        let text = |at: usize| {
            row.get::<_, Option<String>>(at)
                .map(Option::unwrap_or_default)
        };
        Ok((text(0)?, text(1)?, text(2)?, text(3)?, text(4)?))
    })?;
    rows.map(|row| {
        let (id, preview, workspaces, changed, title) = row?;
        let title = if title.trim().is_empty() {
            preview
        } else {
            title
        };
        let at_ms = millis_of(&changed).unwrap_or_default();
        let cwd = first_folder(&workspaces).unwrap_or_default();
        Ok(entry(AgentKind::Gemini, &id, &title, cwd, at_ms))
    })
    .collect()
}

fn talk(index: &Connection, conversation_id: &str) -> Result<Vec<PastEvent>, PastError> {
    let at_ms = index
        .query_row(
            "SELECT last_modified_time FROM conversation_summaries WHERE conversation_id = ?1",
            params![conversation_id],
            |row| row.get::<_, String>(0),
        )
        .ok()
        .and_then(|changed| millis_of(&changed))
        .unwrap_or_default();
    let mut select = index.prepare(
        "SELECT CAST(user_step_byte_offsets AS TEXT), user_body,
                CAST(agent_step_byte_offsets AS TEXT), agent_body
           FROM conversations_fts
          WHERE conversation_id = ?1 AND chunk_index >= 0
          ORDER BY chunk_index",
    )?;
    let rows = select.query_map(params![conversation_id], |row| {
        let text = |at: usize| {
            row.get::<_, Option<String>>(at)
                .map(Option::unwrap_or_default)
        };
        Ok([(true, text(0)?, text(1)?), (false, text(2)?, text(3)?)])
    })?;
    let mut talk = Vec::new();
    for row in rows {
        let mut steps: Vec<(u64, bool, String)> = Vec::new();
        for (by_user, offsets, body) in row? {
            let said = parts(&offsets, &body).into_iter();
            steps.extend(said.map(|(step, text)| (step, by_user, text)));
        }
        steps.sort_by_key(|(step, ..)| *step);
        talk.extend(
            steps
                .into_iter()
                .map(|(_, by_user, text)| said(at_ms, by_user, text)),
        );
    }
    Ok(talk)
}

/// `[[0,0],[6,75]]` says that step 0 begins at byte 0 and step 6 at byte 75.
fn parts(offsets: &str, body: &str) -> Vec<(u64, String)> {
    let steps: Vec<(u64, usize)> = serde_json::from_str(offsets).unwrap_or_default();
    let ends = steps.iter().skip(1).map(|(_, at)| *at).chain([body.len()]);
    steps
        .iter()
        .zip(ends)
        .filter_map(|((step, from), to)| {
            let text = body.get(*from..to)?.trim();
            (!text.is_empty()).then(|| (*step, text.to_owned()))
        })
        .collect()
}

/// Of `["file:///c:/Users/Ada/Yeni%20proje"]` the folder.
fn first_folder(workspaces: &str) -> Option<String> {
    let first = serde_json::from_str::<Vec<String>>(workspaces)
        .ok()
        .and_then(|all| all.into_iter().next())
        .unwrap_or_else(|| workspaces.trim().to_owned());
    let path = decoded(first.strip_prefix("file://")?)?;
    // A drive stands behind a slash there; no other path loses its first one.
    let drive = path.strip_prefix('/').filter(|path| {
        path.chars().next().is_some_and(|c| c.is_ascii_alphabetic()) && path[1..].starts_with(':')
    });
    Some(drive.map_or_else(
        || path.clone(),
        |path| format!("{}{}", path[..1].to_uppercase(), &path[1..]),
    ))
}

fn decoded(text: &str) -> Option<String> {
    let mut bytes = Vec::with_capacity(text.len());
    let mut rest = text.as_bytes();
    while let Some((first, after)) = rest.split_first() {
        let hex = (*first == b'%').then(|| after.get(..2)).flatten();
        if let Some(hex) = hex {
            bytes.push(u8::from_str_radix(std::str::from_utf8(hex).ok()?, 16).ok()?);
            rest = &after[2..];
        } else {
            bytes.push(*first);
            rest = after;
        }
    }
    String::from_utf8(bytes).ok()
}

#[cfg(test)]
mod tests {
    use super::{first_folder, parts};

    #[test]
    fn a_folder_is_read_from_its_address() {
        for (address, folder) in [
            (
                r#"["file:///c:/Users/Ada/Yeni%20proje"]"#,
                Some("C:/Users/Ada/Yeni proje"),
            ),
            (r#"["file:///c%3A/kod"]"#, Some("C:/kod")),
            (
                r#"["file:///home/ada/%C3%B6rnek", "file:///x"]"#,
                Some("/home/ada/örnek"),
            ),
            ("[]", None),
            ("", None),
        ] {
            assert_eq!(first_folder(address).as_deref(), folder, "{address}");
        }
    }

    #[test]
    fn a_body_is_cut_where_its_steps_begin() {
        let said = parts("[[3,0],[6,5],[9,99]]", "bir\n\niki");
        assert_eq!(said, [(3, "bir".to_owned())]);
        assert_eq!(
            parts("[[3,0],[6,5]]", "bir\n\niki"),
            [(3, "bir".to_owned()), (6, "iki".to_owned())]
        );
        assert!(parts("bozuk", "bir").is_empty());
    }
}
