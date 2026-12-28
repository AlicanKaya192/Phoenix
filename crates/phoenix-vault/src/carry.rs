//! Copying a whole vault into another folder: the user's Obsidian vault into
//! Phoenix's, or the other way round.
//!
//! Folders, notes and every other file go over byte by byte. What they are
//! taken from is only read. Nothing there is written over: a file of the
//! same name with other contents gets its place beside it, and one that is
//! there already, under either name, is not copied again. A note with
//! something shaped like a key stays where it is, as everywhere in the vault.

use crate::files::{Draft, read_within};
use crate::index::decoded;
use crate::name::{DEPTH_LIMIT, is_note, is_portable};
use crate::vault::NOTE_LIMIT;
use phoenix_git::{is_link, look, true_path};
use phoenix_protocol::{VaultCarry, VaultSkipped};
use phoenix_store::first_secret;
use std::fs::{self, DirEntry, File, Metadata};
use std::io::{self, BufReader, Read};
use std::path::{Path, PathBuf};

/// Files and folders looked at before the rest is left out.
const ENTRY_LIMIT: u32 = 100_000;
/// Names of what stays behind that are told; the rest is only counted.
const NAMED: usize = 20;
/// Other files of one name before another one is given up.
const BESIDE_LIMIT: u32 = 100;

#[derive(Debug, thiserror::Error)]
pub enum CarryError {
    #[error("one of the folders is the other or lies in it")]
    SameFolder,
    #[error("a folder could not be read or written: {0}")]
    Io(#[from] io::Error),
}

/// What becomes of a note with something in it that looks like a key or a
/// password.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum NotesWithSecrets {
    StayBehind,
    ComeAlong,
}

/// What [`carry`] would do now. Changes nothing.
pub fn look_over(
    from: &Path,
    to: &Path,
    with_secrets: NotesWithSecrets,
) -> Result<VaultCarry, CarryError> {
    walk(from, to, Doing::Looking, with_secrets)
}

/// Copies what is in `from` into `to`; both must be there.
pub fn carry(
    from: &Path,
    to: &Path,
    with_secrets: NotesWithSecrets,
) -> Result<VaultCarry, CarryError> {
    walk(from, to, Doing::Copying, with_secrets)
}

fn walk(
    from: &Path,
    to: &Path,
    doing: Doing,
    with_secrets: NotesWithSecrets,
) -> Result<VaultCarry, CarryError> {
    let (from, to) = (true_path(from)?, true_path(to)?);
    if from.starts_with(&to) || to.starts_with(&from) {
        return Err(CarryError::SameFolder);
    }
    if !fs::metadata(&to)?.is_dir() {
        return Err(io::Error::from(io::ErrorKind::NotADirectory).into());
    }
    let mut walk = Walk {
        doing,
        with_secrets,
        looked_at: 0,
        done: VaultCarry::default(),
    };
    walk.folder(&from, &to, "", 0)?;
    Ok(walk.done)
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Doing {
    Looking,
    Copying,
}

struct Walk {
    doing: Doing,
    with_secrets: NotesWithSecrets,
    looked_at: u32,
    done: VaultCarry,
}

impl Walk {
    fn folder(&mut self, from: &Path, to: &Path, prefix: &str, depth: usize) -> io::Result<()> {
        let mut entries = fs::read_dir(from)?.collect::<io::Result<Vec<_>>>()?;
        entries.sort_by_key(DirEntry::file_name);
        for entry in entries {
            if self.looked_at == ENTRY_LIMIT {
                skip(&mut self.done.left_out, prefix);
                return Ok(());
            }
            self.looked_at += 1;
            self.entry(&entry, to, prefix, depth)?;
        }
        Ok(())
    }

    fn entry(&mut self, entry: &DirEntry, to: &Path, prefix: &str, depth: usize) -> io::Result<()> {
        let name = entry.file_name();
        let name = name.to_string_lossy();
        // Hidden: the settings and the trash of the program the vault is of.
        // Obsidian's hold plugins, which are programs.
        if name.starts_with('.') {
            return Ok(());
        }
        let path = format!("{prefix}{name}");
        let Ok(found) = entry.metadata() else {
            skip(&mut self.done.left_out, &path);
            return Ok(());
        };
        if is_link(&found) || !is_portable(&name) {
            skip(&mut self.done.left_out, &path);
            return Ok(());
        }
        let target = to.join(name.as_ref());
        if found.is_dir() {
            return self.below(&entry.path(), &target, &path, depth);
        }
        let file = Source {
            file: entry.path(),
            found,
        };
        let stays_behind = self.with_secrets == NotesWithSecrets::StayBehind;
        if stays_behind && is_note(&name) && file.holds_a_secret() {
            skip(&mut self.done.with_secret, &path);
            return Ok(());
        }
        match self.place(&file, &target)? {
            Placed::There => self.done.same += 1,
            Placed::Nowhere => skip(&mut self.done.left_out, &path),
            Placed::Copied { beside } => {
                let kind = if is_note(&name) {
                    &mut self.done.notes
                } else {
                    &mut self.done.attachments
                };
                *kind += 1;
                self.done.beside += u32::from(beside);
                self.done.bytes += file.found.len();
            }
        }
        Ok(())
    }

    fn below(&mut self, from: &Path, target: &Path, path: &str, depth: usize) -> io::Result<()> {
        let there = look(target)?;
        let is_open = there
            .as_ref()
            .is_none_or(|there| there.is_dir() && !is_link(there));
        if !is_open || depth == DEPTH_LIMIT || fs::read_dir(from).is_err() {
            skip(&mut self.done.left_out, path);
            return Ok(());
        }
        if there.is_none() {
            self.done.folders += 1;
            if self.doing == Doing::Copying {
                fs::create_dir(target)?;
            }
        }
        self.folder(from, target, &format!("{path}/"), depth + 1)
    }

    /// Finds the file its place, `target` or one beside it, and puts it
    /// there.
    fn place(&self, from: &Source, target: &Path) -> io::Result<Placed> {
        for number in 1..=BESIDE_LIMIT {
            let target = numbered(target, number);
            if let Some(there) = look(&target)? {
                match from.is_same_as(&target, &there) {
                    Ok(true) => return Ok(Placed::There),
                    Ok(false) => continue,
                    Err(_) => return Ok(Placed::Nowhere),
                }
            }
            let copied = Placed::Copied { beside: number > 1 };
            if self.doing == Doing::Looking {
                return Ok(copied);
            }
            let Some(draft) = from.draft(&target)? else {
                return Ok(Placed::Nowhere);
            };
            // Otherwise another program was quicker, and the next is tried.
            if draft.take(&target)? {
                return Ok(copied);
            }
        }
        Ok(Placed::Nowhere)
    }
}

fn skip(skipped: &mut VaultSkipped, path: &str) {
    skipped.count += 1;
    if skipped.names.len() < NAMED {
        skipped.names.push(path.to_owned());
    }
}

enum Placed {
    /// The same file is there already.
    There,
    /// It could not be read, or there is no room for one more of its name.
    Nowhere,
    Copied {
        beside: bool,
    },
}

struct Source {
    file: PathBuf,
    found: Metadata,
}

impl Source {
    /// One that cannot be read is found out about when it is copied.
    fn holds_a_secret(&self) -> bool {
        read_within(&self.file, NOTE_LIMIT)
            .ok()
            .flatten()
            .and_then(|bytes| first_secret(&decoded(&bytes)?))
            .is_some()
    }

    fn is_same_as(&self, other: &Path, there: &Metadata) -> io::Result<bool> {
        if !there.is_file() || is_link(there) || there.len() != self.found.len() {
            return Ok(false);
        }
        let mut one = BufReader::new(File::open(&self.file)?).bytes();
        let mut two = BufReader::new(File::open(other)?).bytes();
        loop {
            match (one.next().transpose()?, two.next().transpose()?) {
                (None, None) => return Ok(true),
                (a, b) if a == b => {}
                _ => return Ok(false),
            }
        }
    }

    /// `None` when the file itself cannot be read; an error is about the
    /// place it goes to, and would be the same for the next one.
    fn draft(&self, target: &Path) -> io::Result<Option<Draft>> {
        let Ok(mut file) = File::open(&self.file) else {
            return Ok(None);
        };
        let Some(draft) = Draft::copy(target, &mut file)? else {
            return Ok(None);
        };
        if let Ok(modified) = self.found.modified() {
            // Only the order in lists by date hangs on it.
            let _ = draft.set_modified(modified);
        }
        Ok(Some(draft))
    }
}

/// `target` itself, then `name (2).ext` and so on.
fn numbered(target: &Path, number: u32) -> PathBuf {
    if number == 1 {
        return target.to_owned();
    }
    let part = |part: Option<&std::ffi::OsStr>| {
        part.map(|part| part.to_string_lossy().into_owned())
            .unwrap_or_default()
    };
    let stem = part(target.file_stem());
    let extension = part(target.extension());
    let dot = if extension.is_empty() { "" } else { "." };
    target.with_file_name(format!("{stem} ({number}){dot}{extension}"))
}
