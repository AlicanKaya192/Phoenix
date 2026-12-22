//! What is in the vault now. The folder is walked every time, as another
//! program may have changed it; only files that differ are read again.

use crate::files::{Root, read_within};
use crate::markdown::link_targets;
use crate::name::{DEPTH_LIMIT, NotePath, is_note, is_portable, link_key, without_extension};
use crate::trash::in_ms;
use crate::vault::NOTE_LIMIT;
use phoenix_git::is_link;
use phoenix_store::mask_secrets;
use std::cmp::Reverse;
use std::collections::HashMap;
use std::fs::{self, DirEntry};
use std::io;
use std::path::Path;
use std::sync::{Arc, Mutex};
use std::time::SystemTime;

/// Files and folders looked at before the rest is left out, so a folder
/// that is no vault does not hold everything up.
const ENTRY_LIMIT: u32 = 100_000;

/// What was read from a note's file.
pub(crate) struct Facts {
    /// Without what is shaped like a secret.
    pub text: String,
    pub link_targets: Vec<String>,
}

pub(crate) struct Listed {
    pub path: String,
    pub modified_at_ms: u64,
    pub facts: Arc<Facts>,
}

#[derive(Default)]
pub(crate) struct Listing {
    /// By path.
    pub notes: Vec<Listed>,
    pub folders: Vec<String>,
    pub left_out: u32,
}

#[derive(PartialEq, Eq, Clone, Copy)]
struct Stamp {
    modified: Option<SystemTime>,
    length: u64,
}

struct Known {
    stamp: Stamp,
    /// `None` for a file that is no text or too large.
    facts: Option<Arc<Facts>>,
}

#[derive(Default)]
pub(crate) struct Index(Mutex<HashMap<String, Known>>);

impl Index {
    pub fn scan(&self, root: &Root) -> io::Result<Listing> {
        let mut known = self
            .0
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        let mut walk = Walk {
            before: std::mem::take(&mut *known),
            now: HashMap::new(),
            listing: Listing::default(),
            looked_at: 0,
        };
        let walked = walk.folder(root.folder(), "", 0);
        *known = walk.now;
        walked?;
        let mut listing = walk.listing;
        listing.notes.sort_by(|a, b| a.path.cmp(&b.path));
        listing.folders.sort();
        Ok(listing)
    }
}

struct Walk {
    before: HashMap<String, Known>,
    now: HashMap<String, Known>,
    listing: Listing,
    looked_at: u32,
}

impl Walk {
    fn folder(&mut self, folder: &Path, prefix: &str, depth: usize) -> io::Result<()> {
        for entry in fs::read_dir(folder)? {
            if self.looked_at == ENTRY_LIMIT {
                self.listing.left_out += 1;
                return Ok(());
            }
            self.looked_at += 1;
            self.entry(&entry?, prefix, depth)?;
        }
        Ok(())
    }

    fn entry(&mut self, entry: &DirEntry, prefix: &str, depth: usize) -> io::Result<()> {
        let name = entry.file_name();
        let name = name.to_string_lossy();
        // Hidden: Phoenix's own folder and those of other programs.
        if name.starts_with('.') {
            return Ok(());
        }
        let metadata = entry.metadata()?;
        let is_folder = metadata.is_dir();
        let path = format!("{prefix}{name}");
        let is_link = is_link(&metadata);
        if !is_folder && !is_link && !is_note(&name) {
            return Ok(());
        }
        if is_link || !is_portable(&name) || mask_secrets(&path) != path {
            self.listing.left_out += 1;
            return Ok(());
        }
        if is_folder {
            if depth == DEPTH_LIMIT {
                self.listing.left_out += 1;
                return Ok(());
            }
            let below = format!("{path}/");
            self.listing.folders.push(path);
            // One folder that cannot be read does not hide the others.
            if self.folder(&entry.path(), &below, depth + 1).is_err() {
                self.listing.left_out += 1;
            }
            return Ok(());
        }
        let stamp = Stamp {
            modified: metadata.modified().ok(),
            length: metadata.len(),
        };
        let facts = match self.before.remove(&path) {
            Some(known) if known.stamp == stamp => known.facts,
            _ => read_facts(&entry.path()),
        };
        match &facts {
            Some(facts) => self.listing.notes.push(Listed {
                path: path.clone(),
                modified_at_ms: stamp.modified.map_or(0, in_ms),
                facts: Arc::clone(facts),
            }),
            None => self.listing.left_out += 1,
        }
        self.now.insert(path, Known { stamp, facts });
        Ok(())
    }
}

fn read_facts(file: &Path) -> Option<Arc<Facts>> {
    let bytes = read_within(file, NOTE_LIMIT).ok().flatten()?;
    let text = decoded(&bytes)?;
    Some(Arc::new(Facts {
        link_targets: link_targets(&text),
        text: mask_secrets(&text).into_owned(),
    }))
}

/// The text of a note's file, without the mark some programs begin it with
/// and with one kind of line end.
pub(crate) fn decoded(bytes: &[u8]) -> Option<String> {
    let text = std::str::from_utf8(bytes).ok()?;
    let text = text.strip_prefix('\u{feff}').unwrap_or(text);
    Some(text.replace("\r\n", "\n"))
}

/// Finds the note a `[[link]]` means.
pub(crate) struct Names<'a>(HashMap<String, Vec<&'a str>>);

impl<'a> Names<'a> {
    pub fn new(paths: impl Iterator<Item = &'a str>) -> Self {
        let mut names: HashMap<String, Vec<&str>> = HashMap::new();
        for path in paths {
            let stem = last_name(stem_of(path));
            names.entry(link_key(stem)).or_default().push(path);
        }
        Self(names)
    }

    /// A name alone is looked for in every folder, a path from the vault's
    /// folder or from any below it. Of several, the one spelled the same
    /// comes first, then one in the same folder, then the highest up.
    pub fn resolve(&self, target: &str, from: &str) -> Option<&'a str> {
        let target = stem_of(target.trim_start_matches('/'));
        let wanted = link_key(target);
        let folder = folder_of(from);
        self.0
            .get(&link_key(last_name(target)))?
            .iter()
            .copied()
            .filter(|path| {
                let key = link_key(stem_of(path));
                let before = key.strip_suffix(wanted.as_str());
                before.is_some_and(|before| before.is_empty() || before.ends_with('/'))
            })
            .min_by_key(|path| {
                (
                    Reverse(stem_of(path).ends_with(target)),
                    Reverse(folder_of(path) == folder),
                    path.matches('/').count(),
                    *path,
                )
            })
    }
}

fn stem_of(path: &str) -> &str {
    without_extension(path).unwrap_or(path)
}

fn last_name(path: &str) -> &str {
    path.rsplit('/').next().unwrap_or(path)
}

fn folder_of(path: &str) -> &str {
    path.rsplit_once('/').map_or("", |(folder, _)| folder)
}

/// Whether the listing's walk would have found this note.
pub(crate) fn is_listed(note: &NotePath) -> bool {
    mask_secrets(note.as_str()) == note.as_str()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn link_leads_to_the_note_a_person_would_mean() {
        let paths = [
            "Gelen/plan.md",
            "kararlar/ADR-001 Rust çekirdek.md",
            "kararlar/Plan.md",
            "sorunlar/derin/plan.md",
            "Şehirler/Isparta.md",
        ];
        let names = Names::new(paths.into_iter());

        for (target, from, expected) in [
            ("ADR-001 Rust çekirdek", "a.md", Some(paths[1])),
            ("adr-001 RUST ÇEKİRDEK.md", "a.md", Some(paths[1])),
            ("ısparta", "a.md", Some(paths[4])),
            // Spelled the same, then in the same folder, then the highest.
            ("Plan", "sorunlar/derin/a.md", Some(paths[2])),
            ("plan", "sorunlar/derin/a.md", Some(paths[3])),
            ("plan", "a.md", Some(paths[0])),
            ("sorunlar/derin/plan", "a.md", Some(paths[3])),
            ("derin/plan", "a.md", Some(paths[3])),
            ("/kararlar/plan", "a.md", Some(paths[2])),
            ("rin/plan", "a.md", None),
            ("yok", "a.md", None),
            ("", "a.md", None),
        ] {
            assert_eq!(names.resolve(target, from), expected, "{target:?}");
        }
    }
}
