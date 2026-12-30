//! Every chat on the list, written out for the user as notes anybody can
//! read. What is shaped like a secret is hidden, as in the record.

use crate::AgentLauncher;
use crate::chat_note::{local, plain_title, whole};
use crate::core::{Core, CoreError};
use crate::recorder::now_ms;
use phoenix_protocol::{BackupPlaceProblem, ChatExport, NoteStyle};
use std::collections::BTreeSet;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};

/// The name of the new folder where the window gives none that can be one.
const FOLDER: &str = "Phoenix";

impl<L: AgentLauncher> Core<L> {
    /// Writes the chats into a new folder below `folder`; nothing that is
    /// there is touched. Chats the user took off the list stay out.
    pub fn export_chats(&self, folder: &Path, style: &NoteStyle) -> Result<ChatExport, CoreError> {
        let refused = |problem| Ok(ChatExport::Refused { problem });
        if !folder.is_absolute() || !folder.is_dir() {
            return refused(BackupPlaceProblem::Missing);
        }
        if self.is_own_folder(folder) {
            return refused(BackupPlaceProblem::PhoenixData);
        }
        let mut into = None;
        let mut taken = BTreeSet::new();
        let mut chats = 0;
        for session in self.sessions()?.into_iter().filter(|it| !it.removed) {
            let record = self.events_after(&session.session_id, 0)?;
            let Some((name, text)) = whole(&record, &session.title, style) else {
                continue;
            };
            let written = match &into {
                Some(into) => Ok(into),
                None => new_folder(folder, style).map(|made| &*into.insert(made)),
            }
            .and_then(|into| write_new(into, &name, &mut taken, &text));
            if let Err(failure) = written {
                eprintln!("phoenixd: the chats were not written out: {failure}");
                return refused(BackupPlaceProblem::Unwritable);
            }
            chats += 1;
        }
        Ok(
            into.map_or(ChatExport::NothingSaid, |into| ChatExport::Written {
                folder: into.display().to_string(),
                chats,
            }),
        )
    }
}

/// Makes a folder named after the moment.
fn new_folder(below: &Path, style: &NoteStyle) -> io::Result<PathBuf> {
    let name = plain_title(&style.folder).unwrap_or_else(|| FOLDER.to_owned());
    let moment = local(now_ms(), style)[..16]
        .replace('T', " ")
        .replace(':', ".");
    let mut number = 1;
    loop {
        let folder = below.join(numbered(&format!("{name} {moment}"), number));
        match fs::create_dir(&folder) {
            Err(failure) if failure.kind() == io::ErrorKind::AlreadyExists => number += 1,
            made => return made.map(|()| folder),
        }
    }
}

/// Two chats of a day may have one name, in letters of any size.
fn write_new(
    folder: &Path,
    name: &str,
    taken: &mut BTreeSet<String>,
    text: &str,
) -> io::Result<()> {
    let free = (1..)
        .map(|number| numbered(name, number))
        .find(|name| taken.insert(name.to_lowercase()))
        .expect("numbers do not end");
    fs::write(folder.join(format!("{free}.md")), text)
}

fn numbered(name: &str, number: u32) -> String {
    match number {
        1 => name.to_owned(),
        number => format!("{name} ({number})"),
    }
}
