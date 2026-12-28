//! What was removed or written over. A version is kept until the user
//! deletes it.

use crate::files::Root;
use crate::vault::VaultError;
use phoenix_git::{is_link, look};
use phoenix_protocol::{VaultVersion, VaultVersionReason};
use serde_json::{Value, json};
use std::fs::{self, OpenOptions};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

/// Phoenix's own folder in the vault, and the trash in it. A name with a
/// dot in front is no note's folder.
const OWN_FOLDER: &str = ".phoenix";
const TRASH_FOLDER: &str = "trash";

/// Each version is a pair of files: the note as it was, `<id>.md`, and
/// where it belongs, `<id>.json`.
pub(crate) struct Trash(PathBuf);

impl Trash {
    pub fn of(root: &Root) -> Self {
        Self(root.folder().join(OWN_FOLDER).join(TRASH_FOLDER))
    }

    /// Keeps a copy of what is about to be written over.
    pub fn keep(&self, note: &str, bytes: &[u8]) -> Result<String, VaultError> {
        let id = self.label(note, VaultVersionReason::Overwritten)?;
        let mut file = OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(self.content(&id))?;
        file.write_all(bytes)?;
        file.sync_all()?;
        Ok(id)
    }

    /// Moves a removed note's file here, whatever is in it by now.
    pub fn take(&self, note: &str, file: &Path) -> Result<String, VaultError> {
        let id = self.label(note, VaultVersionReason::Removed)?;
        fs::rename(file, self.content(&id))?;
        Ok(id)
    }

    /// The newest first. What another program left here is passed over.
    pub fn list(&self) -> Result<Vec<VaultVersion>, VaultError> {
        if !self.is_there()? {
            return Ok(Vec::new());
        }
        let mut versions = Vec::new();
        for entry in fs::read_dir(&self.0)? {
            let name = entry?.file_name();
            let id = name.to_str().and_then(|name| name.strip_suffix(".json"));
            versions.extend(id.and_then(|id| self.version(id)));
        }
        versions.sort_by(|a, b| b.id.cmp(&a.id));
        Ok(versions)
    }

    /// One version and what was in the note then.
    pub fn open(&self, id: &str) -> Result<Option<(VaultVersion, Vec<u8>)>, VaultError> {
        if !is_id(id) || !self.is_there()? {
            return Ok(None);
        }
        let Some(version) = self.version(id) else {
            return Ok(None);
        };
        Ok(Some((version, fs::read(self.content(id))?)))
    }

    /// Deletes one version for good; one that is not there is no error.
    pub fn delete(&self, id: &str) -> Result<(), VaultError> {
        if !self.is_there()? || self.version(id).is_none() {
            return Ok(());
        }
        // Without its note a label names nothing, so it goes last.
        fs::remove_file(self.content(id))?;
        fs::remove_file(self.label_file(id))?;
        Ok(())
    }

    fn version(&self, id: &str) -> Option<VaultVersion> {
        let is_file = |path: &Path| {
            let found = look(path).ok().flatten();
            found.is_some_and(|found| found.is_file())
        };
        let label = self.label_file(id);
        if !is_id(id) || !is_file(&label) || !is_file(&self.content(id)) {
            return None;
        }
        let label: Value = serde_json::from_str(&fs::read_to_string(label).ok()?).ok()?;
        Some(VaultVersion {
            id: id.to_owned(),
            path: label["path"].as_str()?.to_owned(),
            at_ms: label["at_ms"].as_u64()?,
            reason: serde_json::from_value(label["reason"].clone()).ok()?,
        })
    }

    /// Writes where a version belongs, under an id nothing has yet.
    fn label(&self, note: &str, reason: VaultVersionReason) -> Result<String, VaultError> {
        self.make()?;
        let at_ms = now_ms();
        let label = json!({ "path": note, "at_ms": at_ms, "reason": reason }).to_string();
        for number in 0_u32.. {
            let id = format!("{at_ms:013}-{number:04}");
            let file = OpenOptions::new()
                .write(true)
                .create_new(true)
                .open(self.label_file(&id));
            match file {
                Ok(mut file) => {
                    file.write_all(label.as_bytes())?;
                    file.sync_all()?;
                    return Ok(id);
                }
                Err(error) if error.kind() == io::ErrorKind::AlreadyExists => {}
                Err(error) => return Err(error.into()),
            }
        }
        Err(io::Error::from(io::ErrorKind::AlreadyExists).into())
    }

    fn make(&self) -> Result<(), VaultError> {
        self.check()?;
        fs::create_dir_all(&self.0)?;
        self.check()
    }

    fn is_there(&self) -> Result<bool, VaultError> {
        self.check()?;
        Ok(look(&self.0)?.is_some())
    }

    /// Neither folder may be a link: the versions would leave the vault.
    fn check(&self) -> Result<(), VaultError> {
        for folder in [self.0.parent().unwrap_or(&self.0), &self.0] {
            if look(folder)?.is_some_and(|found| is_link(&found)) {
                return Err(VaultError::LeadsOut);
            }
        }
        Ok(())
    }

    fn content(&self, id: &str) -> PathBuf {
        self.0.join(format!("{id}.md"))
    }

    fn label_file(&self, id: &str) -> PathBuf {
        self.0.join(format!("{id}.json"))
    }
}

/// An id comes back from the window, so it may name nothing but a version.
fn is_id(text: &str) -> bool {
    !text.is_empty()
        && text
            .bytes()
            .all(|byte| byte.is_ascii_digit() || byte == b'-')
}

fn now_ms() -> u64 {
    in_ms(SystemTime::now())
}

/// Milliseconds since the Unix epoch.
pub(crate) fn in_ms(time: SystemTime) -> u64 {
    time.duration_since(UNIX_EPOCH)
        .map(|elapsed| u64::try_from(elapsed.as_millis()).unwrap_or(u64::MAX))
        .unwrap_or(0)
}
