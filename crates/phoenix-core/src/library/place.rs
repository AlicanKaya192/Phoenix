//! The way from a home or project folder to a file, without following a link.

use phoenix_git::{is_link, look, true_path};
use phoenix_protocol::LibraryProblem;
use std::ffi::{OsStr, OsString};
use std::fs::Metadata;
use std::io;
use std::path::{Path, PathBuf};

/// A file by the folder the look began at and the names on the way to it.
/// Nothing of it is taken for granted later: [`Place::find`] walks it anew.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct Place {
    /// The home folder or a project, by its true path when it was looked at.
    root: PathBuf,
    names: Vec<OsString>,
}

pub(super) enum Found {
    Nothing,
    Folder(PathBuf),
    File(PathBuf, Metadata),
}

impl Place {
    pub fn new(root: &Path, names: &[&str]) -> Self {
        Self {
            root: root.to_path_buf(),
            names: names.iter().map(OsString::from).collect(),
        }
    }

    pub fn below(&self, name: impl Into<OsString>) -> Self {
        let mut below = self.clone();
        below.names.push(name.into());
        below
    }

    pub fn path(&self) -> PathBuf {
        let mut path = self.root.clone();
        path.extend(&self.names);
        path
    }

    pub fn last_name(&self) -> &OsStr {
        self.names
            .last()
            .map_or(OsStr::new(""), OsString::as_os_str)
    }

    /// The name of the folder it is in.
    pub fn folder_name(&self) -> &OsStr {
        let above = self.names.iter().rev().nth(1);
        above.map_or(OsStr::new(""), OsString::as_os_str)
    }

    /// What is there now. A link is refused by what it is, wherever on the
    /// way it stands and wherever it leads; the true path is looked at too,
    /// for what no list of kinds would name.
    pub fn find(&self) -> Result<Found, LibraryProblem> {
        self.walk().map_err(|failure| problem_of(&failure))?
    }

    fn walk(&self) -> io::Result<Result<Found, LibraryProblem>> {
        let mut at = self.root.clone();
        let mut last = None;
        for name in &self.names {
            at.push(name);
            let Some(found) = look(&at)? else {
                return Ok(Ok(Found::Nothing));
            };
            if is_link(&found) {
                return Ok(Err(LibraryProblem::Link));
            }
            last = Some(found);
        }
        // The root itself may have become a link to somewhere else meanwhile.
        if !true_path(&at)?.starts_with(&self.root) {
            return Ok(Err(LibraryProblem::Link));
        }
        Ok(Ok(match last {
            Some(found) if found.is_file() => Found::File(at, found),
            Some(found) if !found.is_dir() => Found::Nothing,
            _ => Found::Folder(at),
        }))
    }
}

pub(super) fn problem_of(failure: &io::Error) -> LibraryProblem {
    match failure.kind() {
        io::ErrorKind::NotFound | io::ErrorKind::NotADirectory => LibraryProblem::Gone,
        _ => LibraryProblem::Unreadable,
    }
}
