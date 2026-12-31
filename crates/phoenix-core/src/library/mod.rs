//! The user's commands and skills: the files the agent CLIs read them from,
//! listed, shown and changed one at a time.
//!
//! Nothing is looked at until the window asks. What a file says goes to the
//! window and nowhere else: to no agent, no record and no message of an
//! error. A file is written only as the user saw it change, and what was
//! there before is kept in Phoenix's own folder first.

mod address;
mod difference;
mod hub;
mod own;
mod place;
mod ready;
mod scan;
mod source;
mod suggested;
mod text;
mod web;

use crate::recorder::now_ms;
use crate::session::lock;
use crate::vault::utc;
use difference::Difference;
pub use hub::SkillHub;
pub use own::{InstalledProgram, OwnSkills, SkillAnswer};
use phoenix_protocol::{
    FindProblem, LibraryListing, LibraryOpening, LibraryPreview, LibraryProblem, LibrarySave,
    SkillChange, SkillChanged, SkillFinds, SkillProblem,
};
use phoenix_store::first_secret;
use phoenix_vault::{Draft, read_within};
use place::{Found, Place, problem_of};
use scan::FILE_LIMIT;
pub(crate) use source::{Shelves, SkillSources, SourceCard};
use std::collections::HashMap;
use std::fs::{self, Permissions};
use std::hash::{BuildHasher, RandomState};
use std::io;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
pub(crate) use suggested::SkillSuggestions;
pub use suggested::SuggestionError;

/// Leaves room below the 260 characters many Windows programs allow.
const LONGEST_COPY_NAME: usize = 60;

pub struct Library {
    /// Where the user's own commands and skills are; `None` when it is not
    /// known.
    home: Option<PathBuf>,
    /// Phoenix's own skills, listed before all others.
    own: Option<Arc<OwnSkills>>,
    /// Skills on GitHub.
    hub: Option<Arc<SkillHub>>,
    /// Holds what was written over.
    copies: PathBuf,
    /// Makes ids, versions and fingerprints that no one can work out from a
    /// path or a text.
    key: RandomState,
    /// What the last look found, by id. Nothing else can be opened.
    found: Mutex<HashMap<String, Place>>,
    /// Held while a file is changed, so two changes at once do not both
    /// take the same version for the last one.
    changing: Mutex<()>,
}

/// A file as it is on the disk now.
struct Current {
    file: PathBuf,
    text: String,
    version: String,
    permissions: Permissions,
}

impl Library {
    pub fn new(home: Option<PathBuf>, copies: PathBuf) -> Self {
        Self {
            home,
            own: None,
            hub: None,
            copies,
            key: RandomState::new(),
            found: Mutex::default(),
            changing: Mutex::default(),
        }
    }

    pub fn with_own(mut self, own: Arc<OwnSkills>) -> Self {
        self.own = Some(own);
        self
    }

    pub fn with_hub(mut self, hub: Arc<SkillHub>) -> Self {
        self.hub = Some(hub);
        self
    }

    /// Looks for skills on GitHub; only this and adding one of them go there.
    pub fn find(&self, query: &str) -> SkillFinds {
        match (&self.hub, &self.own) {
            (Some(hub), Some(own)) => hub.find(query, own),
            _ => SkillFinds::Failed {
                problem: FindProblem::NoAnswer,
            },
        }
    }

    /// Adds one of Phoenix's own skills or takes one away.
    pub fn change(&self, change: &SkillChange) -> SkillChanged {
        let gone = SkillChanged::Refused {
            problem: SkillProblem::Gone,
        };
        let Some(own) = &self.own else {
            return gone;
        };
        match change {
            SkillChange::Write {
                name,
                description,
                text,
            } => own.write(name, description, text),
            SkillChange::AddReady { name } => own.add_ready(name),
            SkillChange::Remove { name } => own.remove(name),
            SkillChange::AddFound { id } => match &self.hub {
                Some(hub) => own::answered(hub.add(id, own)),
                None => gone,
            },
            SkillChange::Copy { id } => {
                let place = lock(&self.found).get(id).cloned();
                match place.map(|place| (place.find(), place)) {
                    Some((Ok(Found::File(file, _)), place))
                        if place.last_name() == scan::SKILL_FILE =>
                    {
                        file.parent().map_or(gone, |folder| own.copy(folder))
                    }
                    _ => gone,
                }
            }
        }
    }

    /// Looks through the user's folders and those of `projects`, and
    /// forgets what an earlier look found.
    pub fn look(&self, projects: &[PathBuf]) -> LibraryListing {
        let (listing, places) = scan::look_through(
            self.home.as_deref(),
            self.own.as_deref(),
            projects,
            &self.key,
        );
        *lock(&self.found) = places;
        listing
    }

    pub fn open(&self, id: &str) -> LibraryOpening {
        match self.current(id) {
            Ok(current) => LibraryOpening::Opened {
                text: text::for_editor(&current.text),
                version: current.version,
                read_only: current.permissions.readonly(),
            },
            Err(problem) => LibraryOpening::Closed { problem },
        }
    }

    /// What saving `text` would change in the version it was made from.
    pub fn preview(&self, id: &str, text: &str, version: &str) -> LibraryPreview {
        let current = match self.current(id) {
            Ok(current) if current.version != version => return LibraryPreview::Changed,
            Ok(current) => current,
            Err(problem) => return LibraryPreview::Refused { problem },
        };
        let new = match written(&current, text) {
            Ok(new) => new,
            Err(problem) => return LibraryPreview::Refused { problem },
        };
        let new = text::for_editor(&new);
        let difference = Difference::between(&text::for_editor(&current.text), &new);
        LibraryPreview::Ready {
            hunks: difference.hunks,
            added: difference.added,
            removed: difference.removed,
            left_out: difference.left_out,
            secret_line: first_secret(&new).map(|at| line_of(&new, at)),
            fingerprint: self.fingerprint(id, text, version),
        }
    }

    /// Writes `text` if it is the change the user saw and nobody changed the
    /// file meanwhile.
    pub fn save(&self, id: &str, text: &str, version: &str, fingerprint: &str) -> LibrarySave {
        if fingerprint != self.fingerprint(id, text, version) {
            return LibrarySave::NotShown;
        }
        let _alone = lock(&self.changing);
        let saved = self.current(id).and_then(|current| {
            if current.version != version {
                return Ok(LibrarySave::Changed);
            }
            let new = written(&current, text)?;
            self.replace(id, &current, &new).map_err(|failure| {
                // Says what the system said, not what is in the file.
                eprintln!("phoenixd: a command or skill was not saved: {failure}");
                LibraryProblem::Unwritable
            })
        });
        saved.unwrap_or_else(|problem| LibrarySave::Refused { problem })
    }

    /// Puts `new` in place, with everything looked at once more at the last
    /// moment: the way to the file and what is in it.
    fn replace(&self, id: &str, current: &Current, new: &str) -> io::Result<LibrarySave> {
        let kept_at = self.keep(id, current)?;
        let draft = Draft::write(&current.file, new.as_bytes())?;
        draft.open_to_the_same(current.permissions.clone())?;
        match self.current(id) {
            Err(problem) => return Ok(LibrarySave::Refused { problem }),
            Ok(now) if now.version != current.version || now.file != current.file => {
                return Ok(LibrarySave::Changed);
            }
            Ok(_) => {}
        }
        draft.replace(&current.file)?;
        Ok(LibrarySave::Saved {
            version: self.version_of(new),
            kept_at: kept_at.display().to_string(),
        })
    }

    /// Keeps what is there now, under a name of its own.
    fn keep(&self, id: &str, current: &Current) -> io::Result<PathBuf> {
        fs::create_dir_all(&self.copies)?;
        let name = lock(&self.found).get(id).map(copy_name).unwrap_or_default();
        let at = utc(now_ms()).replace(['-', ':'], "");
        for number in 1_u32.. {
            let nth = if number == 1 {
                String::new()
            } else {
                format!("-{number}")
            };
            let copy = self.copies.join(format!("{at}{nth}-{name}.md"));
            if Draft::write(&copy, current.text.as_bytes())?.take(&copy)? {
                return Ok(copy);
            }
        }
        Err(io::ErrorKind::AlreadyExists.into())
    }

    /// The file an id stands for, found anew: the way to it may have become
    /// another one since the last look.
    fn current(&self, id: &str) -> Result<Current, LibraryProblem> {
        let place = lock(&self.found).get(id).cloned();
        let Found::File(file, metadata) = place.ok_or(LibraryProblem::Gone)?.find()? else {
            return Err(LibraryProblem::Gone);
        };
        let bytes = read_within(&file, FILE_LIMIT)
            .map_err(|failure| problem_of(&failure))?
            .ok_or(LibraryProblem::TooLarge)?;
        let text = text::decoded(&bytes).ok_or(LibraryProblem::NotText)?;
        Ok(Current {
            version: self.version_of(text),
            text: text.to_owned(),
            permissions: metadata.permissions(),
            file,
        })
    }

    fn version_of(&self, text: &str) -> String {
        format!("{:016x}", self.key.hash_one(text))
    }

    fn fingerprint(&self, id: &str, text: &str, version: &str) -> String {
        format!("{:016x}", self.key.hash_one((id, text, version)))
    }
}

/// What the file would hold.
fn written(current: &Current, text: &str) -> Result<String, LibraryProblem> {
    if current.permissions.readonly() {
        return Err(LibraryProblem::ReadOnly);
    }
    let new = text::for_file(&current.text, text);
    if !text::is_text(&new) {
        return Err(LibraryProblem::NotText);
    }
    if new.len() as u64 > FILE_LIMIT {
        return Err(LibraryProblem::TooLarge);
    }
    Ok(new)
}

/// The command's name, or the skill's: every skill's file has the same one.
fn copy_name(place: &Place) -> String {
    let file = Path::new(place.last_name());
    let name = if file == Path::new(scan::SKILL_FILE) {
        place.folder_name()
    } else {
        file.file_stem().unwrap_or_default()
    };
    let name = name.to_string_lossy();
    name.chars().take(LONGEST_COPY_NAME).collect()
}

fn line_of(text: &str, at: usize) -> u32 {
    let before = text[..at].bytes().filter(|byte| *byte == b'\n').count();
    u32::try_from(before + 1).unwrap_or(u32::MAX)
}

/// A GitHub in memory, for tests of what is built on this one.
#[cfg(test)]
pub(crate) mod fakes {
    pub(crate) use super::hub::tests::{CHANGELOG, Shelf, hub_on, shelf};
}
