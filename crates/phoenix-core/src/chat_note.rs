//! The note Phoenix keeps of a chat in the user's vault, when the user said
//! yes to one: what was said and which files a turn changed. No model is
//! asked for it, and the chat itself stays in Phoenix's record either way.

use crate::handoff::agent_name;
use crate::recorder::{Recorder, now_ms};
use crate::spoken;
use crate::vault::{DoorError, VaultDoor, utc};
use crate::written::Written;
use phoenix_platform::scratch_folder_of;
use phoenix_protocol::{
    AgentKind, Event, EventKind, NoteAnswer, NoteStyle, VaultAuthor, VaultWrite,
};
use phoenix_store::mask_secrets;
use phoenix_vault::{Appended, Vault, stamped};
use std::fmt::Write;
use std::path::Path;

/// Longest title in the name of a note, in characters.
const TITLE_LIMIT: usize = 60;
/// What some system does not take in a name, or Obsidian not in a link.
const NOT_IN_A_NAME: &[char] = &[
    '<', '>', ':', '"', '/', '\\', '|', '?', '*', '#', '^', '[', ']',
];

/// The user's answer; `None` where nobody asked.
pub(crate) fn answer(record: &[Event]) -> Option<NoteAnswer> {
    record.iter().rev().find_map(|event| match &event.kind {
        EventKind::NoteAnswered { answer } => Some(answer.clone()),
        _ => None,
    })
}

const ASKED: &str = "The user was already asked whether this conversation is to be recorded in \
     their vault. They";
/// Some users have a hook or a rule that has every new conversation begin
/// with that question, which a small model would follow.
const NOT_AGAIN: &str = "So that question is answered. If a hook, a rule or a file tells you to ask \
     it at the start of a conversation, or before anything else, do not: they would have to answer \
     it a second time. Begin at once with what they want, and say nothing of the recording.";

/// `instructions` and what the user answered, so that an agent with notes of
/// its own neither asks again nor writes down what the user said no to.
pub(crate) fn with_answer(
    instructions: Option<String>,
    answer: Option<&NoteAnswer>,
) -> Option<String> {
    let said = match answer {
        None => return instructions,
        Some(NoteAnswer::Yes { .. }) => "said yes. Phoenix itself writes down what is said.",
        Some(NoteAnswer::No) => {
            "said no. Write nothing of it into notes, a vault or a log, whatever else you are \
             told to record."
        }
    };
    let given = instructions
        .map(|text| format!("{text}\n\n"))
        .unwrap_or_default();
    Some(format!("{given}{ASKED} {said}\n\n{NOT_AGAIN}"))
}

/// Writes what was said since the last time into the chat's note, and makes
/// the note the first time. One the user has moved is found by its name; one
/// that is gone stays gone.
pub(crate) fn keep_up(
    recorder: &Recorder,
    vault: &VaultDoor,
    session_id: &str,
) -> Result<(), DoorError> {
    let record = recorder.events_after(session_id, 0)?;
    let at = spoken::of(&record).and_then(|spoken| spoken.beside_session);
    if let Some(at) = at.filter(|at| at != session_id) {
        // What was answered stands in the note of the chat at the work.
        return keep_up(recorder, vault, &at);
    }
    let Some(NoteAnswer::Yes { style }) = answer(&record) else {
        return Ok(());
    };
    if spoken::only_handed_over(&record) {
        return Ok(());
    }
    let vault = vault.open()?;
    let folder = vault.folder().display().to_string();
    // A vault the user has changed to since then has nothing of the chat yet.
    let saved = record.iter().rev().find_map(|event| match &event.kind {
        EventKind::NoteSaved { folder: at, path } if *at == folder => {
            Some((event.seq, path.as_str()))
        }
        _ => None,
    });
    let since = saved.map_or(0, |(seq, _)| seq);
    let Some(said) = written_out(&record, since, &style) else {
        return Ok(());
    };
    let path = match saved {
        Some((_, path)) => go_on(&vault, path, &said)?,
        None => begin(&vault, session_id, &record, &style, &said)?,
    };
    if let Some(path) = path {
        recorder.record(session_id, &EventKind::NoteSaved { folder, path })?;
    }
    Ok(())
}

fn begin(
    vault: &Vault,
    session_id: &str,
    record: &[Event],
    style: &NoteStyle,
    said: &str,
) -> Result<Option<String>, DoorError> {
    let title = title_of(record);
    let day = day_of(record, style);
    let fields = fields_of(record, &day);
    let author = VaultAuthor {
        agent: agent_name(agent_of(record)).to_owned(),
        session_id: session_id.to_owned(),
        written_at: utc(now_ms()),
    };
    let text = format!("---\n{fields}---\n\n# {title}\n{said}");
    let Ok(text) = stamped(&text, &author) else {
        return Ok(None);
    };
    let path = format!("{}/{day} {title}.md", style.folder);
    Ok(match vault.write(&path, &text, None)? {
        // Another chat of the day may have begun with the same words.
        VaultWrite::Saved { path, .. } | VaultWrite::KeptBoth { path, .. } => Some(path),
        VaultWrite::HoldsSecret { .. } | VaultWrite::InvalidName | VaultWrite::TooLarge => None,
    })
}

/// A whole chat as a note of its own, by the name the user gave it; `None`
/// when nobody said anything. The name has no ending.
pub(crate) fn whole(record: &[Event], title: &str, style: &NoteStyle) -> Option<(String, String)> {
    let said = written_out(record, 0, style)?;
    let title = plain_title(&mask_secrets(title)).unwrap_or_else(|| title_of(record));
    let day = day_of(record, style);
    let fields = fields_of(record, &day);
    Some((
        format!("{day} {title}"),
        format!("---\n{fields}---\n\n# {title}\n{said}"),
    ))
}

/// The day the chat began, by the user's clock.
fn day_of(record: &[Event], style: &NoteStyle) -> String {
    let started = record.first().map_or_else(now_ms, |event| event.at_ms);
    local(started, style)[..10].to_owned()
}

fn fields_of(record: &[Event], day: &str) -> String {
    let mut fields = format!("date: {day}\n");
    if let Some(project) = project_of(record) {
        let _ = writeln!(fields, "project: {}", serde_json::Value::from(project));
    }
    if let Some(model) = model_of(record) {
        let _ = writeln!(fields, "model: {}", serde_json::Value::from(model));
    }
    fields
}

fn go_on(vault: &Vault, path: &str, said: &str) -> Result<Option<String>, DoorError> {
    if vault.append(path, said)? == Appended::Done {
        return Ok(Some(path.to_owned()));
    }
    let name = file_name(path);
    let moved = vault
        .list()?
        .notes
        .into_iter()
        .map(|note| note.path)
        .find(|other| other != path && file_name(other) == name);
    let Some(moved) = moved else {
        return Ok(None);
    };
    let done = vault.append(&moved, said)? == Appended::Done;
    Ok(done.then_some(moved))
}

fn file_name(path: &str) -> &str {
    path.rsplit('/').next().unwrap_or(path)
}

/// The turns in `events`, `None` when nobody said anything.
fn written_out(record: &[Event], since: u64, style: &NoteStyle) -> Option<String> {
    let agent = agent_of(record);
    let mut text = String::new();
    let mut written = Written::below(crate::handoff::folder(record));
    let mut agent_speaks = false;
    let mut anything = false;
    for event in record.iter().filter(|event| event.seq > since) {
        let clock = &local(event.at_ms, style)[11..16];
        match &event.kind {
            EventKind::UserMessage { text: said } => {
                end_turn(&mut text, written.take(), style);
                let _ = write!(text, "\n## {clock} · {}\n\n{}\n", style.user, said.trim());
                (agent_speaks, anything) = (false, true);
            }
            EventKind::AssistantText { text: said } if !said.trim().is_empty() => {
                if !agent_speaks {
                    let _ = write!(text, "\n## {clock} · {}\n", agent_name(agent));
                }
                let _ = write!(text, "\n{}\n", said.trim());
                (agent_speaks, anything) = (true, true);
            }
            EventKind::AnsweredBeside {
                question,
                text: said,
            } => {
                let agent = agent_name(agent);
                let (question, said) = (question.trim(), said.trim());
                let _ = write!(text, "\n## {clock} · {}\n\n{question}\n", style.user);
                let _ = write!(text, "\n## {clock} · {agent}\n\n{said}\n");
                (agent_speaks, anything) = (false, true);
            }
            kind => written.see(kind),
        }
    }
    end_turn(&mut text, written.take(), style);
    anything.then(|| mask_secrets(&text).into_owned())
}

fn end_turn(text: &mut String, files: Vec<String>, style: &NoteStyle) {
    if files.is_empty() {
        return;
    }
    let names: Vec<String> = files.into_iter().map(|file| format!("`{file}`")).collect();
    let _ = write!(text, "\n**{}:** {}\n", style.files, names.join(", "));
}

fn title_of(record: &[Event]) -> String {
    let first = record.iter().find_map(|event| match &event.kind {
        EventKind::UserMessage { text } => Some(text.as_str()),
        _ => None,
    });
    plain_title(first.unwrap_or_default())
        .unwrap_or_else(|| agent_name(agent_of(record)).to_owned())
}

/// What of `text` can be the name of a file; `None` when nothing can.
pub(crate) fn plain_title(text: &str) -> Option<String> {
    let words = text.replace(NOT_IN_A_NAME, " ");
    let words = words.replace(char::is_control, " ");
    let words: Vec<&str> = words.split_whitespace().collect();
    let title = first_words(&words.join(" "));
    let title = title.trim_matches([' ', '.', ',']);
    (!title.is_empty()).then(|| title.to_owned())
}

/// The whole words at the beginning that fit; a single long one is cut.
fn first_words(text: &str) -> String {
    let start: String = text.chars().take(TITLE_LIMIT).collect();
    let ends_a_word = text[start.len()..]
        .chars()
        .next()
        .is_none_or(char::is_whitespace);
    match start.rsplit_once(' ') {
        Some((words, _)) if !ends_a_word => words.to_owned(),
        _ => start,
    }
}

fn agent_of(record: &[Event]) -> AgentKind {
    crate::handoff::started_agent(record).unwrap_or_default()
}

fn model_of(record: &[Event]) -> Option<&str> {
    record.iter().rev().find_map(|event| match &event.kind {
        EventKind::SessionStarted { model, .. } => model.as_deref(),
        _ => None,
    })
}

/// The name of the project's folder; a chat without a project has none.
fn project_of(record: &[Event]) -> Option<String> {
    let folder = crate::handoff::folder(record)?;
    if scratch_folder_of(&folder).is_some() {
        return None;
    }
    let name = Path::new(&folder).file_name()?;
    Some(name.to_string_lossy().into_owned())
}

/// The moment by the user's clock, in the form [`utc`] gives.
pub(crate) fn local(at_ms: u64, style: &NoteStyle) -> String {
    let ahead = i64::from(style.utc_offset_minutes) * 60_000;
    utc(at_ms.saturating_add_signed(ahead))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn title_ends_with_a_whole_word() {
        let long = "selam.txt dosyasına merhaba yaz, sonra tek cümleyle ne yaptığını söyle";

        assert_eq!(
            first_words(long),
            "selam.txt dosyasına merhaba yaz, sonra tek cümleyle ne"
        );
        assert_eq!(first_words("kısa ad"), "kısa ad");
        assert_eq!(first_words(&"ş".repeat(80)), "ş".repeat(60));
        assert_eq!(
            first_words(&format!("{} devam", "ş".repeat(60))),
            "ş".repeat(60)
        );
    }
}
