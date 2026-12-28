//! The vault's folder on the disk: finding a note's file without following
//! a link, and putting files in place whole.

use crate::name::{NotePath, file_key};
use crate::vault::VaultError;
use phoenix_git::{look, true_path};
use std::fs::{self, File, Metadata, OpenOptions, Permissions};
use std::io::{self, Read, Write};
use std::path::{Path, PathBuf};
use std::time::SystemTime;

/// The vault's folder, by its true path.
pub(crate) struct Root(PathBuf);

/// Where a note is or would be.
pub(crate) struct Place {
    /// The path as the disk spells it, where that differs only in case.
    pub note: NotePath,
    pub file: PathBuf,
    pub exists: bool,
    /// Whether the folder it belongs in is there.
    pub has_folder: bool,
}

impl Root {
    pub fn open(folder: &Path) -> io::Result<Self> {
        let folder = true_path(folder)?;
        if !fs::metadata(&folder)?.is_dir() {
            return Err(io::ErrorKind::NotADirectory.into());
        }
        Ok(Self(folder))
    }

    pub fn folder(&self) -> &Path {
        &self.0
    }

    /// `None` when a file stands where a folder is needed, or the other way
    /// round.
    pub fn locate(&self, note: &NotePath) -> Result<Option<Place>, VaultError> {
        let (folders, file) = note.parts();
        let mut at = self.0.clone();
        let mut spelled = String::new();
        let mut has_folder = true;
        for name in folders {
            match entry(&at, name)?.filter(|_| has_folder) {
                Some((name, found)) => {
                    at.push(&name);
                    spelled.push_str(&name);
                    self.check(&at, &found)?;
                    if !found.is_dir() {
                        return Ok(None);
                    }
                }
                None => {
                    has_folder = false;
                    at.push(name);
                    spelled.push_str(name);
                }
            }
            spelled.push('/');
        }
        let found = entry(&at, file)?;
        let name = found.as_ref().map_or(file, |(name, _)| name);
        at.push(name);
        spelled.push_str(name);
        if let Some((_, found)) = &found {
            self.check(&at, found)?;
            if !found.is_file() {
                return Ok(None);
            }
        }
        Ok(NotePath::parse(&spelled).map(|note| Place {
            note,
            file: at,
            exists: found.is_some(),
            has_folder,
        }))
    }

    /// A link is refused by what it is, wherever it leads. The true path is
    /// looked at too, for what no list of kinds would name.
    fn check(&self, path: &Path, found: &Metadata) -> Result<(), VaultError> {
        if phoenix_git::is_link(found) || !true_path(path)?.starts_with(&self.0) {
            return Err(VaultError::LeadsOut);
        }
        Ok(())
    }

    /// Takes a folder of the vault away unless something is in it; says
    /// whether it is gone.
    pub fn remove_if_empty(&self, folder: &str) -> Result<bool, VaultError> {
        let folder = self.0.join(folder);
        let Some(found) = look(&folder)? else {
            return Ok(true);
        };
        self.check(&folder, &found)?;
        // The system itself refuses one that is not empty.
        Ok(fs::remove_dir(&folder).is_ok())
    }

    /// Makes the folders on the way to `file` and makes sure they are
    /// still the vault's.
    pub fn make_way(&self, file: &Path) -> Result<(), VaultError> {
        let folder = file.parent().unwrap_or(&self.0);
        fs::create_dir_all(folder)?;
        if !true_path(folder)?.starts_with(&self.0) {
            return Err(VaultError::LeadsOut);
        }
        Ok(())
    }
}

/// What `folder` has under `name`: in this spelling or, failing that, in
/// another letter case. Nothing when there is no such folder.
fn entry(folder: &Path, name: &str) -> io::Result<Option<(String, Metadata)>> {
    if look(folder)?.is_none() {
        return Ok(None);
    }
    let wanted = file_key(name);
    let mut close = None;
    for entry in fs::read_dir(folder)? {
        let entry = entry?;
        let Some(found) = entry.file_name().to_str().map(str::to_owned) else {
            continue;
        };
        if found == name {
            return Ok(Some((found, entry.metadata()?)));
        }
        if file_key(&found) == wanted {
            close = Some((found, entry.metadata()?));
        }
    }
    Ok(close)
}

/// The file's bytes; `None` when it is longer than `limit`.
pub fn read_within(file: &Path, limit: u64) -> io::Result<Option<Vec<u8>>> {
    let mut bytes = Vec::new();
    File::open(file)?.take(limit + 1).read_to_end(&mut bytes)?;
    let fits = u64::try_from(bytes.len()).is_ok_and(|length| length <= limit);
    Ok(fits.then_some(bytes))
}

/// Not the vault's alone: whatever Phoenix writes for the user goes in place
/// this way.
///
/// A whole file beside the place it is meant for. Gone when dropped before
/// it was put there.
pub struct Draft(PathBuf);

impl Draft {
    pub fn write(target: &Path, bytes: &[u8]) -> io::Result<Self> {
        let (draft, mut file) = Self::begin(target)?;
        file.write_all(bytes)?;
        file.sync_all()?;
        Ok(draft)
    }

    /// The same with what `from` holds, however much it is; `None` when
    /// `from` cannot be read to its end.
    pub fn copy(target: &Path, from: &mut impl Read) -> io::Result<Option<Self>> {
        let (draft, mut file) = Self::begin(target)?;
        let mut part = vec![0; 64 * 1024];
        loop {
            match from.read(&mut part) {
                Ok(0) => break,
                Ok(length) => file.write_all(&part[..length])?,
                Err(error) if error.kind() == io::ErrorKind::Interrupted => {}
                Err(_) => return Ok(None),
            }
        }
        file.sync_all()?;
        Ok(Some(draft))
    }

    /// An empty one, for what is written by something that takes a path.
    pub fn empty(target: &Path) -> io::Result<Self> {
        Self::begin(target).map(|(draft, _)| draft)
    }

    pub fn path(&self) -> &Path {
        &self.0
    }

    fn begin(target: &Path) -> io::Result<(Self, File)> {
        let folder = target.parent().unwrap_or(target);
        for number in 0_u32.. {
            let path = folder.join(format!(".phoenix-{number}.tmp"));
            match OpenOptions::new().write(true).create_new(true).open(&path) {
                Ok(file) => return Ok((Self(path), file)),
                // Another one, or one left by a computer that went off.
                Err(error) if error.kind() == io::ErrorKind::AlreadyExists => {}
                Err(error) => return Err(error),
            }
        }
        Err(io::ErrorKind::AlreadyExists.into())
    }

    /// Lets the same people read and write it as the file it is to replace.
    pub fn open_to_the_same(&self, permissions: Permissions) -> io::Result<()> {
        fs::set_permissions(&self.0, permissions)
    }

    pub fn set_modified(&self, modified: SystemTime) -> io::Result<()> {
        File::options()
            .write(true)
            .open(&self.0)?
            .set_modified(modified)
    }

    /// Takes the place of what is at `target`.
    pub fn replace(&self, target: &Path) -> io::Result<()> {
        fs::rename(&self.0, target)
    }

    /// Takes `target` only if nothing is there; says whether it did.
    pub fn take(&self, target: &Path) -> io::Result<bool> {
        // Renaming would replace a file that came meanwhile, so the name is
        // held by an empty file first.
        match OpenOptions::new().write(true).create_new(true).open(target) {
            Ok(_) => {}
            Err(error) if error.kind() == io::ErrorKind::AlreadyExists => return Ok(false),
            Err(error) => return Err(error),
        }
        if let Err(error) = fs::rename(&self.0, target) {
            // The empty file is ours; the caller hears why it is not more.
            let _ = fs::remove_file(target);
            return Err(error);
        }
        Ok(true)
    }
}

impl Drop for Draft {
    fn drop(&mut self) {
        // Fails when the draft is in its place, which is what is wanted.
        let _ = fs::remove_file(&self.0);
    }
}
