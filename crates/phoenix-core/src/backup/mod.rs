//! Backups of the record: the sessions, the settings, the task boards and the user's rules,
//! in one encrypted file each, in a folder the user picked.
//!
//! A backup is made from the store beside its use: rows are read a few at a
//! time, looked through for secrets and written to a new file, so a
//! decision of the user never waits for it. A restore is prepared the same
//! way and takes the store's place when the core starts again.
//!
//! The key goes into no backup and into no answer. It is written to a file
//! only when the user asks for it, and never beside the backups.

mod arrival;
mod memories;
mod place;
mod remote;
mod restart;
mod search;

#[cfg(test)]
pub(crate) use arrival::setting_names;
pub use restart::finish_restore;

use crate::recorder::{Recorder, now_ms};
use crate::session::lock;
use crate::vault::VaultDoor;
use arrival::{Arrival, BACKUP_SETTINGS, Settings, arrive, goes_into_backups};
use memories::ArrivedMemories;
use phoenix_protocol::{
    BackupCare, BackupChange, BackupClosed, BackupEntry, BackupKeyExport, BackupListing,
    BackupOpening, BackupPart, BackupPlaceProblem, BackupPreview, BackupProblem, BackupRestore,
    BackupSettings, BackupState, BackupWrite,
};
use phoenix_store::{
    AboutCopy, DatabaseKey, Moment, StoreError, StoreReader, StoreWriter, StoredEvent,
};
use phoenix_vault::{Draft, read_within};
use place::{Taken, lies_in};
use restart::waiting_beside;
use search::{Search, Secrets};
use std::fs::{File, OpenOptions};
use std::hash::{BuildHasher, RandomState};
use std::io;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::UNIX_EPOCH;

const VERSION: &str = env!("CARGO_PKG_VERSION");
/// How many events are read while the store is locked.
const EVENTS_AT_ONCE: u32 = 200;
/// Far more than a key file needs, in bytes.
const KEY_FILE_LIMIT: u64 = 1024;

pub struct Backups {
    recorder: Arc<Recorder>,
    vault: Arc<VaultDoor>,
    database: PathBuf,
    key: DatabaseKey,
    /// Makes fingerprints no one can work out.
    marks: RandomState,
    /// Held while a file is written, so two at once cannot mix.
    working: Mutex<()>,
}

/// Why a store could not be filled.
enum Fault {
    Reading(StoreError),
    Writing(StoreError),
}

/// A backup that was opened and is whole.
struct Opened {
    reader: StoreReader,
    about: AboutCopy,
}

/// What a restore of a backup would do.
struct Plan {
    preview: BackupPreview,
    settings: Settings,
    memories: ArrivedMemories,
}

impl Backups {
    pub(crate) fn new(
        recorder: Arc<Recorder>,
        vault: Arc<VaultDoor>,
        database: PathBuf,
        key: DatabaseKey,
    ) -> Self {
        Self {
            recorder,
            vault,
            database,
            key,
            marks: RandomState::new(),
            working: Mutex::default(),
        }
    }

    pub fn key_exported_at_ms(&self) -> Option<u64> {
        self.settings().key_exported_at_ms
    }

    /// How much care backups are written with now.
    pub fn care(&self) -> BackupCare {
        self.settings().care
    }

    pub fn list(&self) -> BackupListing {
        let settings = self.settings();
        let folder = settings.folder.as_deref().map(Path::new);
        let found = folder.and_then(|folder| place::backups_in(folder).ok());
        let mut backups: Vec<BackupEntry> = found
            .unwrap_or_default()
            .iter()
            .filter_map(|file| self.entry(file))
            .collect();
        backups.sort_by(|one, other| (other.at_ms, &other.file).cmp(&(one.at_ms, &one.file)));
        BackupListing {
            problem: folder.and_then(|folder| self.problem_of(folder)),
            folder: settings.folder,
            backups,
            restore_waits: waiting_beside(&self.database).is_file(),
            key_exported_at_ms: settings.key_exported_at_ms,
            care: settings.care,
            remote: settings.remote,
        }
    }

    /// Holds for the backups that are written from now on.
    pub fn set_care(&self, care: BackupCare) -> Result<(), StoreError> {
        let _alone = lock(&self.working);
        self.save(&BackupSettings {
            care,
            ..self.settings()
        })
    }

    /// Whether backups go to `folder` from now on, or why not. Those in the
    /// folder used so far stay where they are.
    pub fn set_folder(&self, folder: &str) -> Result<Option<BackupPlaceProblem>, StoreError> {
        let problem = self.problem_of(Path::new(folder));
        if problem.is_none() {
            let _alone = lock(&self.working);
            self.save(&BackupSettings {
                folder: Some(folder.to_owned()),
                ..self.settings()
            })?;
        }
        Ok(problem)
    }

    /// Writes a new backup beside those that are there.
    pub fn make(&self, hide_secrets: bool) -> Result<BackupWrite, StoreError> {
        let _alone = lock(&self.working);
        self.write(hide_secrets, false)
    }

    /// What restoring `file` would do. All of the file is looked at.
    pub fn preview(
        &self,
        file: &str,
        key_file: Option<&Path>,
    ) -> Result<BackupOpening, StoreError> {
        let opened = match self.open(file, key_file) {
            Ok(opened) => opened,
            Err(problem) => return Ok(BackupOpening::Refused { problem }),
        };
        let Plan { preview, .. } = self.plan(file, &opened)?;
        Ok(BackupOpening::Ready { preview })
    }

    /// Prepares the restore the user saw. The store itself stays as it is
    /// until the next start; see [`finish_restore`].
    pub fn restore(
        &self,
        file: &str,
        key_file: Option<&Path>,
        fingerprint: &str,
        hide_secrets: bool,
    ) -> Result<BackupRestore, StoreError> {
        let _alone = lock(&self.working);
        let opened = match self.open(file, key_file) {
            Ok(opened) => opened,
            Err(problem) => return Ok(BackupRestore::Refused { problem }),
        };
        let plan = self.plan(file, &opened)?;
        if plan.preview.fingerprint != fingerprint {
            return Ok(BackupRestore::Changed);
        }
        let kept_as = match self.write(hide_secrets, true)? {
            BackupWrite::Written { file } => file,
            BackupWrite::HoldsSecret { secrets } => {
                return Ok(BackupRestore::HoldsSecret { secrets });
            }
            BackupWrite::Refused { problem } => return Ok(BackupRestore::NotKept { problem }),
        };
        self.prepare(&opened.reader, &plan)?;
        Ok(BackupRestore::Prepared { kept_as })
    }

    /// Writes the key to a new file in `folder`: not where backups are, and
    /// nowhere an agent works. That it was written is on record from before
    /// it is.
    pub fn export_key(
        &self,
        folder: &Path,
        projects: &[PathBuf],
    ) -> Result<BackupKeyExport, StoreError> {
        let _alone = lock(&self.working);
        let settings = self.settings();
        if let Some(problem) = self.problem_for_key(folder, &settings, projects) {
            return Ok(BackupKeyExport::Refused { problem });
        }
        let at_ms = now_ms();
        self.save(&BackupSettings {
            key_exported_at_ms: Some(at_ms),
            ..settings.clone()
        })?;
        match self.write_key(folder, at_ms) {
            Ok(file) => Ok(BackupKeyExport::Written { file }),
            Err(failure) => {
                eprintln!("phoenixd: the backup key was not written: {failure}");
                self.save(&settings)?;
                Ok(BackupKeyExport::Refused {
                    problem: BackupPlaceProblem::Unwritable,
                })
            }
        }
    }
}

impl Backups {
    /// Settings that cannot be read are those of a new installation: no
    /// folder, so nothing is written.
    fn settings(&self) -> BackupSettings {
        self.recorder
            .setting(BACKUP_SETTINGS)
            .ok()
            .flatten()
            .and_then(|saved| serde_json::from_str(&saved).ok())
            .unwrap_or_default()
    }

    fn save(&self, settings: &BackupSettings) -> Result<(), StoreError> {
        let saved = serde_json::to_string(settings).expect("backup settings serialise");
        self.recorder.set_setting(BACKUP_SETTINGS, &saved)
    }

    fn taken(&self) -> Taken {
        Taken {
            data: self.database.parent().unwrap_or(&self.database).to_owned(),
            vault: self.vault.guarded(),
        }
    }

    fn problem_of(&self, folder: &Path) -> Option<BackupPlaceProblem> {
        self.taken()
            .problem_of(folder)
            .or_else(|| place::holds_key(folder).then_some(BackupPlaceProblem::HoldsKey))
    }

    fn problem_for_key(
        &self,
        folder: &Path,
        settings: &BackupSettings,
        projects: &[PathBuf],
    ) -> Option<BackupPlaceProblem> {
        let backups = settings.folder.as_deref().map(Path::new);
        self.taken().problem_of(folder).or_else(|| {
            if backups.is_some_and(|backups| lies_in(folder, backups))
                || place::holds_backups(folder)
            {
                return Some(BackupPlaceProblem::HoldsBackups);
            }
            projects
                .iter()
                .any(|project| lies_in(folder, project))
                .then_some(BackupPlaceProblem::Project)
        })
    }

    /// What the list shows of a file; `None` when it is gone again.
    fn entry(&self, file: &Path) -> Option<BackupEntry> {
        let metadata = file.metadata().ok()?;
        let name = file.file_name()?.to_str()?.to_owned();
        let reader = opened(file, &self.key);
        let encrypted = reader.as_ref().is_ok_and(StoreReader::is_encrypted);
        let about = reader.and_then(|reader| reader.about()?.ok_or(StoreError::NoStore));
        let written_at = metadata
            .modified()
            .ok()
            .and_then(|at| at.duration_since(UNIX_EPOCH).ok())
            .and_then(|since| u64::try_from(since.as_millis()).ok());
        Some(BackupEntry {
            at_ms: about
                .as_ref()
                .map_or(written_at.unwrap_or_default(), |about| about.made_at_ms),
            size_bytes: metadata.len(),
            sessions: about.as_ref().ok().map(|about| about.sessions),
            scanned: about.as_ref().is_ok_and(|about| about.scanned),
            encrypted,
            state: match &about {
                Ok(about) if is_newer(&about.version) => BackupState::Newer,
                Ok(_) => BackupState::Ready,
                Err(failure) => match problem_of(failure) {
                    BackupProblem::OtherKey => BackupState::OtherKey,
                    BackupProblem::Newer => BackupState::Newer,
                    _ => BackupState::Damaged,
                },
            },
            before_restore: place::is_before_restore(&name),
            file: name,
        })
    }

    fn write(&self, hide_secrets: bool, before_restore: bool) -> Result<BackupWrite, StoreError> {
        let Some(folder) = self.settings().folder.map(PathBuf::from) else {
            return Ok(BackupWrite::Refused { problem: None });
        };
        let refused = |problem| {
            Ok(BackupWrite::Refused {
                problem: Some(problem),
            })
        };
        if let Some(problem) = self.problem_of(&folder) {
            return refused(problem);
        }
        let secrets = match self.settings().care.keeps_secrets {
            _ if hide_secrets => Secrets::Hidden,
            true => Secrets::Kept,
            false => Secrets::LookedFor,
        };
        match self.write_to(&folder, secrets, before_restore) {
            Ok(write) => Ok(write),
            Err(Fault::Reading(failure)) => Err(failure),
            Err(Fault::Writing(failure)) => {
                eprintln!("phoenixd: a backup was not written: {failure}");
                // A stick may have been taken out meanwhile.
                refused(
                    self.problem_of(&folder)
                        .unwrap_or(BackupPlaceProblem::Unwritable),
                )
            }
        }
    }

    /// The file gets its name only once it is whole; until then it is no
    /// backup to anyone.
    fn write_to(
        &self,
        folder: &Path,
        secrets: Secrets,
        before_restore: bool,
    ) -> Result<BackupWrite, Fault> {
        let key = (!self.settings().care.unencrypted).then_some(&self.key);
        let made_at_ms = now_ms();
        let draft =
            Draft::empty(&folder.join("backup")).map_err(|error| unwritten(folder, error))?;
        let reader = StoreReader::open(&self.database, &self.key).map_err(Fault::Reading)?;
        let writer = match key {
            Some(key) => StoreWriter::begin(draft.path(), key),
            None => StoreWriter::begin_unlocked(draft.path()),
        }
        .map_err(Fault::Writing)?;
        let moment = reader.moment().map_err(Fault::Reading)?;
        let mut search = Search::new(secrets);
        for (name, value) in &moment.settings {
            if goes_into_backups(name)
                && let Some(value) = search.take_setting(name, value)
            {
                writer.add_setting(name, &value).map_err(Fault::Writing)?;
            }
        }
        for memory in moment.memories {
            if let Some(memory) = search.take_memory(memory) {
                writer.add_memory(&memory).map_err(Fault::Writing)?;
            }
        }
        for line in &moment.memory_log {
            writer.add_memory_line(line).map_err(Fault::Writing)?;
        }
        for card in &moment.cards {
            if let Some(card) = search.take_card(card) {
                writer.add_card(&card).map_err(Fault::Writing)?;
            }
        }
        for mut stored in moment.room_messages {
            if let Some(text) = search.take_room_text(stored.message.text) {
                stored.message.text = text;
                writer.add_room_message(&stored).map_err(Fault::Writing)?;
            }
        }
        for mut stored in moment.room_notes {
            if let Some(text) = search.take_room_text(stored.note.text) {
                stored.note.text = text;
                writer.add_room_note(&stored).map_err(Fault::Writing)?;
            }
        }
        for_each_event(&reader, moment.last_seq, |event| {
            match search.take_event(event).map_err(Fault::Reading)? {
                Some(event) => writer.add_event(&event).map_err(Fault::Writing),
                None => Ok(()),
            }
        })?;
        if search.found_any() {
            let sessions = self.recorder.sessions().map_err(Fault::Reading)?;
            return Ok(BackupWrite::HoldsSecret {
                secrets: search.told(&sessions),
            });
        }
        let about = AboutCopy {
            made_at_ms,
            version: VERSION.to_owned(),
            events: search.events(),
            sessions: search.sessions(),
            scanned: secrets != Secrets::Kept,
        };
        writer.finish(Some(&about)).map_err(Fault::Writing)?;
        check(draft.path(), key).map_err(Fault::Writing)?;
        for name in place::backup_names(made_at_ms, before_restore) {
            let file = folder.join(&name);
            if draft.take(&file).map_err(|error| unwritten(&file, error))? {
                return Ok(BackupWrite::Written { file: name });
            }
        }
        Err(unwritten(folder, io::ErrorKind::AlreadyExists.into()))
    }

    /// Opens one of the listed files and looks at all of it.
    fn open(&self, file: &str, key_file: Option<&Path>) -> Result<Opened, BackupProblem> {
        let folder = self.settings().folder.ok_or(BackupProblem::Gone)?;
        let folder = Path::new(&folder);
        let path = folder.join(file);
        // A name from the list, never a way to another place.
        if !place::backups_in(folder).is_ok_and(|found| found.contains(&path)) {
            return Err(BackupProblem::Gone);
        }
        let other_key = key_file.map(read_key).transpose()?;
        let key = other_key.as_ref().unwrap_or(&self.key);
        let reader = opened(&path, key).map_err(|failure| problem_of(&failure))?;
        if !reader.is_whole() {
            return Err(BackupProblem::Damaged);
        }
        let about = reader
            .about()
            .ok()
            .flatten()
            .ok_or(BackupProblem::Damaged)?;
        if is_newer(&about.version) {
            return Err(BackupProblem::Newer);
        }
        Ok(Opened { reader, about })
    }

    fn plan(&self, file: &str, opened: &Opened) -> Result<Plan, StoreError> {
        let here = StoreReader::open(&self.database, &self.key)?;
        let (theirs, ours) = (opened.reader.moment()?, here.moment()?);
        let by_name = |moment: &Moment| -> Settings { moment.settings.iter().cloned().collect() };
        let mut arrival = arrive(&by_name(&theirs), &by_name(&ours));
        // A card opens nothing to an agent: it comes back as it was, and only
        // the user starts one from it.
        if theirs.cards != ours.cards {
            arrival.changes.push(BackupChange {
                part: BackupPart::TaskBoards,
                before: Some(count(ours.cards.len())),
                after: Some(count(theirs.cards.len())),
            });
        }
        let cards = theirs.cards;
        // Nor does what was written in the rooms, which come back closed.
        let written = (theirs.room_messages, theirs.room_notes);
        if written != (ours.room_messages.clone(), ours.room_notes.clone()) {
            arrival.changes.push(BackupChange {
                part: BackupPart::Rooms,
                before: Some(count(ours.room_messages.len() + ours.room_notes.len())),
                after: Some(count(written.0.len() + written.1.len())),
            });
        }
        let memories = ArrivedMemories::from_backup(theirs.memories, theirs.memory_log, now_ms());
        if let Some(change) = memories.change_from(&ours.memories) {
            // The number says more than that the settings are others.
            arrival.changes.retain(|told| told.part != change.part);
            arrival.changes.push(change);
        }
        if memories.unanswered > 0 {
            arrival.closed.push(BackupClosed::Memories {
                count: memories.unanswered,
            });
        }
        let (theirs, ours) = (opened.reader.session_ids()?, here.session_ids()?);
        let (added, missing) = (
            count(theirs.difference(&ours).count()),
            count(ours.difference(&theirs).count()),
        );
        let seen = format!(
            "{:?}",
            (
                file,
                &opened.about,
                added,
                missing,
                &arrival,
                &cards,
                &written,
                &memories.kept
            )
        );
        let Arrival {
            settings,
            changes,
            closed,
        } = arrival;
        Ok(Plan {
            preview: BackupPreview {
                at_ms: opened.about.made_at_ms,
                version: opened.about.version.clone(),
                sessions: count(theirs.len()),
                added_sessions: added,
                missing_sessions: missing,
                changes,
                closed,
                fingerprint: format!("{:016x}", self.marks.hash_one(seen)),
            },
            settings,
            memories,
        })
    }

    /// Writes the store the next start will find, under this computer's key
    /// whatever key the backup had.
    fn prepare(&self, backup: &StoreReader, plan: &Plan) -> Result<(), StoreError> {
        let waiting = waiting_beside(&self.database);
        let file_error = |source| StoreError::File {
            path: waiting.clone(),
            source,
        };
        let draft = Draft::empty(&waiting).map_err(file_error)?;
        let writer = StoreWriter::begin(draft.path(), &self.key)?;
        for (name, value) in &plan.settings {
            writer.add_setting(name, value)?;
        }
        for memory in &plan.memories.kept {
            writer.add_memory(memory)?;
        }
        for line in &plan.memories.log {
            writer.add_memory_line(line)?;
        }
        let moment = backup.moment()?;
        for card in &moment.cards {
            writer.add_card(card)?;
        }
        for message in &moment.room_messages {
            writer.add_room_message(message)?;
        }
        for note in &moment.room_notes {
            writer.add_room_note(note)?;
        }
        for_each_event(backup, moment.last_seq, |event| {
            writer.add_event(&event).map_err(Fault::Writing)
        })
        .map_err(|(Fault::Reading(failure) | Fault::Writing(failure))| failure)?;
        writer.finish(None)?;
        check(draft.path(), Some(&self.key))?;
        draft.replace(&waiting).map_err(file_error)
    }

    fn write_key(&self, folder: &Path, at_ms: u64) -> io::Result<String> {
        for name in place::key_names(at_ms) {
            let path = folder.join(&name);
            let mut file = match create_private(&path) {
                Ok(file) => file,
                Err(error) if error.kind() == io::ErrorKind::AlreadyExists => continue,
                Err(error) => return Err(error),
            };
            let written = self
                .key
                .write_file(&mut file)
                .and_then(|()| file.sync_all());
            if let Err(error) = written {
                drop(file);
                // Half a key helps nobody; the file was made just now.
                let _ = std::fs::remove_file(&path);
                return Err(error);
            }
            return Ok(name);
        }
        Err(io::ErrorKind::AlreadyExists.into())
    }
}

fn count(number: usize) -> u32 {
    u32::try_from(number).unwrap_or(u32::MAX)
}

/// Only for the user, where the system knows such files.
fn create_private(path: &Path) -> io::Result<File> {
    let mut options = OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    options.open(path)
}

fn read_key(file: &Path) -> Result<DatabaseKey, BackupProblem> {
    read_within(file, KEY_FILE_LIMIT)
        .ok()
        .flatten()
        .and_then(|bytes| String::from_utf8(bytes).ok())
        .and_then(|text| DatabaseKey::from_file(&text).ok())
        .ok_or(BackupProblem::NotAKeyFile)
}

fn for_each_event(
    reader: &StoreReader,
    last_seq: i64,
    mut visit: impl FnMut(StoredEvent) -> Result<(), Fault>,
) -> Result<(), Fault> {
    let mut after = 0;
    while after < last_seq {
        let events = reader
            .events(after, last_seq, EVENTS_AT_ONCE)
            .map_err(Fault::Reading)?;
        let Some(last) = events.last() else {
            return Ok(());
        };
        after = last.seq;
        for event in events {
            visit(event)?;
        }
    }
    Ok(())
}

/// A backup with this key, or one that was written without any.
fn opened(file: &Path, key: &DatabaseKey) -> Result<StoreReader, StoreError> {
    match StoreReader::open(file, key) {
        Err(StoreError::WrongKey) => StoreReader::open_unlocked(file),
        opened => opened,
    }
}

/// Reads back what was written.
fn check(file: &Path, key: Option<&DatabaseKey>) -> Result<(), StoreError> {
    let reader = match key {
        Some(key) => StoreReader::open(file, key),
        None => StoreReader::open_unlocked(file),
    }?;
    if reader.is_whole() {
        Ok(())
    } else {
        Err(StoreError::NoStore)
    }
}

fn unwritten(path: &Path, source: io::Error) -> Fault {
    Fault::Writing(StoreError::File {
        path: path.to_owned(),
        source,
    })
}

fn problem_of(failure: &StoreError) -> BackupProblem {
    match failure {
        StoreError::WrongKey => BackupProblem::OtherKey,
        StoreError::SchemaTooNew { .. } => BackupProblem::Newer,
        _ => BackupProblem::Damaged,
    }
}

/// A version that cannot be read is taken for one of a later Phoenix.
fn is_newer(version: &str) -> bool {
    let numbers = |version: &str| -> Option<Vec<u32>> {
        version.split('.').map(|part| part.parse().ok()).collect()
    };
    numbers(version).is_none_or(|theirs| Some(theirs) > numbers(VERSION))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_a_later_version_or_one_that_cannot_be_read_is_newer() {
        assert!(!is_newer(VERSION));
        assert!(!is_newer("0.0.9"));
        assert!(is_newer("0.1.1"));
        assert!(is_newer("0.10.0"));
        assert!(is_newer("1.0.0"));
        assert!(is_newer("sonraki"));
    }
}
