//! The files of a plugin's folder, each with what is in it.

use crate::trigger::hex;
use phoenix_git::is_link;
use phoenix_protocol::PluginRefusal;
use sha2::{Digest, Sha256};
use std::collections::BTreeMap;
use std::fs::{self, File};
use std::io::{self, Read};
use std::path::Path;

/// More than a plugin with all it leans on needs.
const MOST_FILES: usize = 20_000;
const MOST_BYTES: u64 = 500 * 1024 * 1024;
const DEEPEST: usize = 40;
/// Belongs to whoever writes the plugin, and no program needs it to run.
const NOT_TAKEN: &str = ".git";
const PIECE: usize = 64 * 1024;

/// Each file by its path below the folder, with `/` between its parts, and
/// the digest of its bytes.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub(super) struct Listing(pub BTreeMap<String, String>);

impl Listing {
    pub fn of(folder: &Path) -> Result<Self, PluginRefusal> {
        let mut found = Self::default();
        let mut bytes = 0;
        found.walk(folder, "", 0, &mut bytes)?;
        Ok(found)
    }

    fn walk(
        &mut self,
        folder: &Path,
        below: &str,
        depth: usize,
        bytes: &mut u64,
    ) -> Result<(), PluginRefusal> {
        let unreadable = |_: io::Error| PluginRefusal::FolderUnreadable;
        if depth > DEEPEST {
            return Err(PluginRefusal::TooLarge);
        }
        for entry in fs::read_dir(folder).map_err(unreadable)? {
            let entry = entry.map_err(unreadable)?;
            let name = entry.file_name();
            let name = name.to_str().ok_or(PluginRefusal::FolderUnreadable)?;
            if name == NOT_TAKEN {
                continue;
            }
            let path = format!("{below}{name}");
            let metadata = fs::symlink_metadata(entry.path()).map_err(unreadable)?;
            if is_link(&metadata) {
                return Err(PluginRefusal::LinkInside { file: path });
            }
            if metadata.is_dir() {
                self.walk(&entry.path(), &format!("{path}/"), depth + 1, bytes)?;
                continue;
            }
            *bytes += metadata.len();
            if self.0.len() == MOST_FILES || *bytes > MOST_BYTES {
                return Err(PluginRefusal::TooLarge);
            }
            let digest = digest(&entry.path()).map_err(unreadable)?;
            self.0.insert(path, digest);
        }
        Ok(())
    }

    /// Stands for every file and every byte of it.
    pub fn fingerprint(&self) -> String {
        let mut whole = Sha256::new();
        for (path, digest) in &self.0 {
            whole.update(path);
            whole.update([0]);
            whole.update(digest);
            whole.update([0]);
        }
        hex(&whole.finalize())
    }

    pub fn copy(&self, from: &Path, to: &Path) -> io::Result<()> {
        fs::create_dir_all(to)?;
        for path in self.0.keys() {
            let target = to.join(path);
            if let Some(parent) = target.parent() {
                fs::create_dir_all(parent)?;
            }
            fs::copy(from.join(path), target)?;
        }
        Ok(())
    }

    /// The first file in `folder` that is not what it was. One that came
    /// later is left alone: many programs keep something beside themselves.
    pub fn first_changed(&self, folder: &Path) -> Option<&str> {
        let is_same = |(path, was): &(&String, &String)| {
            digest(&folder.join(path)).is_ok_and(|is| is == **was)
        };
        self.0
            .iter()
            .find(|entry| !is_same(entry))
            .map(|(path, _)| path.as_str())
    }
}

pub(crate) fn digest(path: &Path) -> io::Result<String> {
    let mut file = File::open(path)?;
    let mut whole = Sha256::new();
    let mut piece = vec![0; PIECE];
    loop {
        match file.read(&mut piece)? {
            0 => return Ok(hex(&whole.finalize())),
            length => whole.update(&piece[..length]),
        }
    }
}
