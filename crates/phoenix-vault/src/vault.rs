//! The vault as Phoenix uses it, for the window and for agents alike.

use crate::files::{Draft, Place, Root, read_within};
use crate::index::{Index, Listing, Names, decoded, is_listed};
use crate::markdown::{author, link_targets, tags};
use crate::name::{NAME_LIMIT, NotePath, without_extension};
use crate::trash::{Trash, in_ms};
use phoenix_protocol::{
    SnippetPart, VaultFolderRemoval, VaultHit, VaultLink, VaultListing, VaultNote, VaultNoteEntry,
    VaultRemoval, VaultVersion, VaultWrite,
};
use phoenix_store::{SearchWords, first_secret, mask_secrets};
use std::fs;
use std::hash::{DefaultHasher, Hasher};
use std::io;
use std::path::Path;
use std::sync::{Mutex, MutexGuard};

/// Longest note, in bytes. Far more than anyone writes by hand.
pub const NOTE_LIMIT: u64 = 1024 * 1024;
const BYTE_ORDER_MARK: &str = "\u{feff}";

/// How often a note is read again that changes while something is added to it.
const MOST_LOOKS: usize = 5;

/// What came of [`Vault::append`].
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Appended {
    Done,
    /// There is no such note, or none Phoenix can show.
    Missing,
    /// The text holds something shaped like a key, or the note is full.
    Refused,
}

#[derive(Debug, thiserror::Error)]
pub enum VaultError {
    #[error("a link stands on the way to the note")]
    LeadsOut,
    #[error("the vault's folder could not be read or written: {0}")]
    Io(#[from] io::Error),
}

pub struct Vault {
    root: Root,
    trash: Trash,
    index: Index,
    /// Nobody looks for secrets in the notes: the user wants it so.
    keeps_secrets: bool,
    /// Held while a file is changed, so two changes at once do not both
    /// take the same version for the last one.
    changing: Mutex<()>,
}

impl Vault {
    /// The notes in `folder`, which must be there.
    pub fn open(folder: &Path) -> Result<Self, VaultError> {
        let root = Root::open(folder)?;
        Ok(Self {
            trash: Trash::of(&root),
            root,
            index: Index::default(),
            keeps_secrets: false,
            changing: Mutex::new(()),
        })
    }

    /// The same vault, whose notes may hold secrets when `on`.
    #[must_use]
    pub fn keeping_secrets(self, on: bool) -> Self {
        Self {
            keeps_secrets: on,
            ..self
        }
    }

    /// Where a secret stands that must not be there.
    fn secret_line(&self, text: &str) -> Option<u32> {
        (!self.keeps_secrets).then(|| secret_line(text)).flatten()
    }

    fn as_shown(&self, text: &str) -> String {
        if self.keeps_secrets {
            text.to_owned()
        } else {
            mask_secrets(text).into_owned()
        }
    }

    /// By its true path.
    pub fn folder(&self) -> &Path {
        self.root.folder()
    }

    pub fn list(&self) -> Result<VaultListing, VaultError> {
        let listing = self.index.scan(&self.root)?;
        let names = names_of(&listing);
        let notes = listing
            .notes
            .iter()
            .map(|note| {
                let mut links: Vec<String> = Vec::new();
                for target in &note.facts.link_targets {
                    if let Some(path) = names.resolve(target, &note.path)
                        && path != note.path
                        && !links.iter().any(|link| link == path)
                    {
                        links.push(path.to_owned());
                    }
                }
                VaultNoteEntry {
                    path: note.path.clone(),
                    modified_at_ms: note.modified_at_ms,
                    links,
                }
            })
            .collect();
        Ok(VaultListing {
            notes,
            folders: listing.folders,
            left_out: listing.left_out,
        })
    }

    /// `None` when there is no such note, or none Phoenix can show.
    pub fn read(&self, path: &str) -> Result<Option<VaultNote>, VaultError> {
        let Some(place) = self.place(path)?.filter(|place| place.exists) else {
            return Ok(None);
        };
        let Some(bytes) = read_within(&place.file, NOTE_LIMIT)? else {
            return Ok(None);
        };
        let Some(text) = decoded(&bytes) else {
            return Ok(None);
        };
        let modified = fs::metadata(&place.file)?.modified()?;
        let listing = self.index.scan(&self.root)?;
        let names = names_of(&listing);
        let path = place.note.as_str().to_owned();
        let links = link_targets(&text)
            .into_iter()
            .map(|target| VaultLink {
                path: names.resolve(&target, &path).map(str::to_owned),
                target: self.as_shown(&target),
            })
            .collect();
        let linked_from = listing
            .notes
            .iter()
            .filter(|note| {
                note.path != path
                    && note
                        .facts
                        .link_targets
                        .iter()
                        .any(|target| names.resolve(target, &note.path) == Some(&path))
            })
            .map(|note| note.path.clone())
            .collect();
        let masked = self.as_shown(&text);
        Ok(Some(VaultNote {
            version: version_of(&bytes),
            modified_at_ms: in_ms(modified),
            tags: tags(&masked),
            author: author(&masked),
            links,
            linked_from,
            secret_line: self.secret_line(&text),
            text: masked,
            path,
        }))
    }

    /// The notes with every word in their text or name: those with the
    /// words in the name first, then the last changed.
    pub fn search(&self, query: &str, limit: usize) -> Result<Vec<VaultHit>, VaultError> {
        let Some(words) = SearchWords::new(query) else {
            return Ok(Vec::new());
        };
        let mut found: Vec<(bool, u64, VaultHit)> = Vec::new();
        for note in self.index.scan(&self.root)?.notes {
            let text = &note.facts.text;
            let named = words.snippet(&note.path).is_some();
            let snippet = words
                .snippet(text)
                .or_else(|| named.then(|| first_line(text)))
                // The words may be spread over the name and the text.
                .or_else(|| words.snippet(&format!("{}\n{text}", note.path)));
            if let Some(snippet) = snippet {
                let path = note.path;
                found.push((named, note.modified_at_ms, VaultHit { path, snippet }));
            }
        }
        found.sort_by(|a, b| (b.0, b.1, &a.2.path).cmp(&(a.0, a.1, &b.2.path)));
        found.truncate(limit);
        Ok(found.into_iter().map(|(_, _, hit)| hit).collect())
    }

    /// Whether the folder a note of this path belongs in is there.
    pub fn has_folder_for(&self, path: &str) -> Result<bool, VaultError> {
        Ok(self.place(path)?.is_some_and(|place| place.has_folder))
    }

    /// Writes a whole note. `based_on` is the version the text was made
    /// from, or `None` for a new note; where something else is by now, both
    /// are kept.
    pub fn write(
        &self,
        path: &str,
        text: &str,
        based_on: Option<&str>,
    ) -> Result<VaultWrite, VaultError> {
        self.write_while(path, text, based_on, || ())
    }

    /// Puts `text` at the end of a note that is there. What stands in it is
    /// not touched, so nothing goes to the trash.
    pub fn append(&self, path: &str, text: &str) -> Result<Appended, VaultError> {
        self.append_while(path, text, || ())
    }

    /// `meanwhile` runs just before each last look at the file; tests change
    /// it there as another program would.
    fn append_while(
        &self,
        path: &str,
        text: &str,
        mut meanwhile: impl FnMut(),
    ) -> Result<Appended, VaultError> {
        if self.secret_line(text).is_some() {
            return Ok(Appended::Refused);
        }
        let _changing = self.change();
        let Some(place) = self.place(path)?.filter(|place| place.exists) else {
            return Ok(Appended::Missing);
        };
        let mut before = fs::read(&place.file)?;
        for _ in 0..MOST_LOOKS {
            let Some(there) = decoded(&before) else {
                return Ok(Appended::Missing);
            };
            let line_end = if there.is_empty() || there.ends_with('\n') {
                ""
            } else {
                "\n"
            };
            let bytes = as_before(&format!("{there}{line_end}{text}"), Some(&before));
            if u64::try_from(bytes.len()).is_ok_and(|length| length > NOTE_LIMIT) {
                return Ok(Appended::Refused);
            }
            let draft = Draft::write(&place.file, &bytes)?;
            meanwhile();
            // Writing took a moment; what another program wrote in it stays.
            let now = fs::read(&place.file)?;
            if now == before {
                draft.replace(&place.file)?;
                return Ok(Appended::Done);
            }
            before = now;
        }
        Err(VaultError::Io(io::Error::other(
            "another program keeps writing in the note",
        )))
    }

    /// `meanwhile` runs just before the last look at the file; tests change
    /// it there as another program would.
    fn write_while(
        &self,
        path: &str,
        text: &str,
        based_on: Option<&str>,
        meanwhile: impl FnOnce(),
    ) -> Result<VaultWrite, VaultError> {
        if let Some(line) = self.secret_line(text) {
            return Ok(VaultWrite::HoldsSecret { line });
        }
        let _changing = self.change();
        let Some(place) = self.place(path)?.filter(|place| is_listed(&place.note)) else {
            return Ok(VaultWrite::InvalidName);
        };
        let before = if place.exists {
            Some(fs::read(&place.file)?)
        } else {
            None
        };
        let bytes = as_before(text, before.as_deref());
        if u64::try_from(bytes.len()).is_ok_and(|length| length > NOTE_LIMIT) {
            return Ok(VaultWrite::TooLarge);
        }
        // It is shown with the key hidden, so the new text has lost it.
        let hidden = before
            .as_deref()
            .filter(|before| based_on == Some(version_of(before).as_str()))
            .and_then(|before| self.secret_line(&decoded(before)?));
        if let Some(line) = hidden {
            return Ok(VaultWrite::HoldsSecret { line });
        }
        let saved = |note: &NotePath| VaultWrite::Saved {
            path: note.as_str().to_owned(),
            version: version_of(&bytes),
        };
        if before.as_deref() == Some(bytes.as_slice()) {
            return Ok(saved(&place.note));
        }
        self.root.make_way(&place.file)?;
        let draft = Draft::write(&place.file, &bytes)?;
        match before {
            None if draft.take(&place.file)? => return Ok(saved(&place.note)),
            Some(before) if based_on == Some(version_of(&before).as_str()) => {
                self.trash.keep(place.note.as_str(), &before)?;
                meanwhile();
                // Keeping it took a moment; whoever wrote in it is not
                // written over. What a program does between this look and
                // the next line cannot be seen without its help.
                if fs::read(&place.file).is_ok_and(|now| now == before) {
                    draft.replace(&place.file)?;
                    return Ok(saved(&place.note));
                }
            }
            _ => {}
        }
        let beside = keep_beside(&place, &draft)?;
        Ok(VaultWrite::KeptBoth {
            path: beside.as_str().to_owned(),
            version: version_of(&bytes),
            theirs: place.note.as_str().to_owned(),
        })
    }

    /// Moves the note to the trash if it is still the version the user saw.
    pub fn remove(&self, path: &str, version: &str) -> Result<VaultRemoval, VaultError> {
        let _changing = self.change();
        let Some(place) = self.place(path)?.filter(|place| place.exists) else {
            return Ok(VaultRemoval::Missing);
        };
        if version_of(&fs::read(&place.file)?) != version {
            return Ok(VaultRemoval::Changed);
        }
        let id = self.trash.take(place.note.as_str(), &place.file)?;
        Ok(VaultRemoval::Removed { id })
    }

    /// Moves every note below `path` to the trash and takes away the folders
    /// that are empty then. What the vault does not list is not touched, and
    /// neither is the folder it is in.
    pub fn remove_folder(&self, path: &str) -> Result<VaultFolderRemoval, VaultError> {
        let _changing = self.change();
        let listing = self.index.scan(&self.root)?;
        let below = format!("{path}/");
        let mut removal = VaultFolderRemoval::default();
        for note in listing.notes.iter().filter(|n| n.path.starts_with(&below)) {
            match self.take(&note.path) {
                Ok(id) => removal.ids.extend(id),
                Err(error) if removal.ids.is_empty() => return Err(error),
                // Another program holds this one. The user has to hear of
                // those that went, to be able to bring them back.
                Err(_) => {}
            }
        }
        // They are sorted, so what is deeper comes later.
        for folder in listing.folders.iter().rev() {
            if folder == path || folder.starts_with(&below) {
                removal.stays = !self.root.remove_if_empty(folder)?;
            }
        }
        Ok(removal)
    }

    fn take(&self, path: &str) -> Result<Option<String>, VaultError> {
        match self.place(path)?.filter(|place| place.exists) {
            Some(place) => self.trash.take(place.note.as_str(), &place.file).map(Some),
            None => Ok(None),
        }
    }

    pub fn versions(&self) -> Result<Vec<VaultVersion>, VaultError> {
        self.trash.list()
    }

    /// Deletes these versions for good. One that another program holds does
    /// not keep the others; what went wrong is told in the end.
    pub fn delete_versions(&self, ids: &[String]) -> Result<(), VaultError> {
        let _changing = self.change();
        let tried: Vec<_> = ids.iter().map(|id| self.trash.delete(id)).collect();
        tried.into_iter().collect()
    }

    /// Puts a version back where it was and says where that is. What stands
    /// there now goes to the trash, and the version stays in it too.
    pub fn restore(&self, id: &str) -> Result<Option<String>, VaultError> {
        let _changing = self.change();
        let Some((version, bytes)) = self.trash.open(id)? else {
            return Ok(None);
        };
        let Some(place) = self.place(&version.path)? else {
            return Ok(None);
        };
        let path = place.note.as_str().to_owned();
        self.root.make_way(&place.file)?;
        let draft = Draft::write(&place.file, &bytes)?;
        if draft.take(&place.file)? {
            return Ok(Some(path));
        }
        let now = fs::read(&place.file)?;
        if now != bytes {
            self.trash.keep(&path, &now)?;
            draft.replace(&place.file)?;
        }
        Ok(Some(path))
    }

    fn place(&self, path: &str) -> Result<Option<Place>, VaultError> {
        match NotePath::parse(path) {
            Some(note) => self.root.locate(&note),
            None => Ok(None),
        }
    }

    fn change(&self) -> MutexGuard<'_, ()> {
        self.changing
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }
}

fn names_of(listing: &Listing) -> Names<'_> {
    Names::new(listing.notes.iter().map(|note| note.path.as_str()))
}

/// Puts the draft next to a note that is someone else's by now, as
/// `name (2).md`.
fn keep_beside(place: &Place, draft: &Draft) -> Result<NotePath, VaultError> {
    let name = place.note.as_str().rsplit('/').next().unwrap_or_default();
    let stem = shortened(without_extension(name).unwrap_or(name));
    for number in 2_u32.. {
        let file = format!("{stem} ({number}).md");
        if draft.take(&place.file.with_file_name(&file))? {
            return Ok(place.note.beside(&file));
        }
    }
    Err(io::Error::from(io::ErrorKind::AlreadyExists).into())
}

/// `stem` with room left for a number, the extension and still a name every
/// system keeps.
fn shortened(stem: &str) -> &str {
    let mut end = stem.len().min(NAME_LIMIT - " (99999).md".len());
    while !stem.is_char_boundary(end) {
        end -= 1;
    }
    &stem[..end]
}

/// The bytes of `text` with the line ends and the first mark the file has,
/// so a change of one line stays one for every other program.
fn as_before(text: &str, before: Option<&[u8]>) -> Vec<u8> {
    let text = text.replace("\r\n", "\n");
    let before = before.unwrap_or_default();
    let mark = if before.starts_with(BYTE_ORDER_MARK.as_bytes()) {
        BYTE_ORDER_MARK
    } else {
        ""
    };
    let lines = before.iter().filter(|byte| **byte == b'\n').count();
    let of_windows = before.windows(2).filter(|pair| pair == b"\r\n").count();
    let text = if of_windows * 2 > lines {
        text.replace('\n', "\r\n")
    } else {
        text
    };
    [mark, &text].concat().into_bytes()
}

/// Tells two contents of a file apart; it is no proof against someone who
/// looks for two that match.
fn version_of(bytes: &[u8]) -> String {
    let mut hasher = DefaultHasher::new();
    hasher.write(bytes);
    format!("{:016x}-{}", hasher.finish(), bytes.len())
}

fn secret_line(text: &str) -> Option<u32> {
    let at = first_secret(text)?;
    let before = text[..at].matches('\n').count();
    u32::try_from(before + 1).ok()
}

fn first_line(text: &str) -> Vec<SnippetPart> {
    const SHOWN: usize = 140;
    let line = text.lines().find(|line| !line.trim().is_empty());
    vec![SnippetPart {
        text: line.unwrap_or_default().chars().take(SHOWN).collect(),
        hit: false,
    }]
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    fn folder(name: &str) -> PathBuf {
        const ROOT: &str = concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../target/test-data/phoenix-vault"
        );
        phoenix_testkit::fresh_dir(ROOT, name)
    }

    #[test]
    fn change_made_in_the_last_moment_is_not_written_over() {
        let folder = folder("son-an");
        let vault = Vault::open(&folder).expect("the vault opens");
        fs::write(folder.join("a.md"), "ilk").expect("the note is written");
        let version = version_of(b"ilk");

        let written = vault
            .write_while("a.md", "benim", Some(&version), || {
                fs::write(folder.join("a.md"), "onların").expect("another program writes");
            })
            .expect("the write is answered");

        let read = |name: &str| fs::read_to_string(folder.join(name)).expect("the file is there");
        assert_eq!(read("a.md"), "onların");
        assert_eq!(read("a (2).md"), "benim");
        assert!(
            matches!(&written, VaultWrite::KeptBoth { path, theirs, .. }
                if path == "a (2).md" && theirs == "a.md"),
            "{written:?}"
        );
    }

    #[test]
    fn file_keeps_its_line_ends_and_first_mark() {
        let windows = "\u{feff}bir\r\niki\r\n".as_bytes();

        assert_eq!(
            as_before("bir\nüç\n", Some(windows)),
            "\u{feff}bir\r\nüç\r\n".as_bytes()
        );
        assert_eq!(as_before("a\r\nb\n", Some(b"x\ny\n")), b"a\nb\n");
        assert_eq!(as_before("a\nb", None), b"a\nb");
    }

    #[test]
    fn what_another_program_writes_while_text_is_added_stays() {
        let folder = folder("sona-ekle-arada");
        let vault = Vault::open(&folder).expect("the vault opens");
        let note = folder.join("a.md");
        fs::write(&note, "ilk\n").expect("the note is written");
        let mut times = 0;

        let appended = vault.append_while("a.md", "son\n", || {
            times += 1;
            if times < 3 {
                fs::write(&note, format!("onların {times}\n")).expect("another program writes");
            }
        });

        assert_eq!(appended.expect("it is answered"), Appended::Done);
        let now = || fs::read_to_string(&note).expect("the file is there");
        assert_eq!(now(), "onların 2\nson\n");

        // One that never stops is not written over either.
        let mut times = 0;
        let appended = vault.append_while("a.md", "son\n", || {
            times += 1;
            fs::write(&note, format!("sürekli {times}")).expect("another program writes");
        });
        assert!(appended.is_err());
        assert_eq!(now(), format!("sürekli {MOST_LOOKS}"));
    }

    #[test]
    fn text_goes_to_the_end_of_a_note_and_leaves_no_old_version() {
        let folder = folder("sona-ekle");
        let vault = Vault::open(&folder).expect("the vault opens");
        fs::write(folder.join("a.md"), "bir\r\niki").expect("the note is written");

        let appended = vault.append("a.md", "üç\n").expect("it is answered");

        assert_eq!(appended, Appended::Done);
        let now = fs::read_to_string(folder.join("a.md")).expect("the file is there");
        assert_eq!(now, "bir\r\niki\r\nüç\r\n");
        assert_eq!(vault.versions().expect("they are listed"), []);
        let missing = vault.append("yok.md", "üç").expect("it is answered");
        assert_eq!(missing, Appended::Missing);
        assert!(!folder.join("yok.md").exists());
        let key = format!("anahtar: sk-ant-api03-{}", "a1B2".repeat(24));
        let refused = vault.append("a.md", &key).expect("it is answered");
        assert_eq!(refused, Appended::Refused);
    }
}
