//! A file the user picks once and the window uses from then on. Only the shell
//! reads it: the page never names a path and never learns one, it gets the
//! file's name and its bytes.

use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::{ErrorKind, Read};
use std::path::{Path, PathBuf};

/// Ends the line that describes the file; its bytes follow. JSON writes a line
/// break inside a text as `\n`, so the first one is always this.
const HEADER_END: u8 = b'\n';

/// What a kind of file has to be, and where the choice is kept.
pub struct Kind<T> {
    /// In the app's data folder.
    pub record_file: &'static str,
    pub max_bytes: u64,
    /// What the file is by its first bytes, whatever it is called.
    pub media_type: fn(&[u8]) -> Option<T>,
}

/// The user's choice, kept in the app's data folder.
#[derive(Serialize, Deserialize)]
struct Record {
    path: PathBuf,
}

/// Why a file cannot be used. The user is told; it is not an error.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Problem {
    Missing,
    Unreadable,
    TooLarge,
    Unsupported,
}

#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(tag = "status", rename_all = "snake_case")]
pub enum Picked {
    Cancelled,
    Stored,
    Refused { name: String, problem: Problem },
}

#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(tag = "status", rename_all = "snake_case")]
enum Header<T> {
    None,
    Unusable { name: String, problem: Problem },
    Ready { name: String, media_type: T },
}

impl<T: Serialize> Kind<T> {
    /// Keeps the picked file for later starts, if it can be used at all; a refused
    /// one leaves the earlier choice in place.
    pub fn store(&self, data_dir: &Path, picked: Option<PathBuf>) -> Result<Picked, String> {
        let Some(path) = picked else {
            return Ok(Picked::Cancelled);
        };
        if let Err(problem) = self.read(&path) {
            return Ok(Picked::Refused {
                name: file_name(&path),
                problem,
            });
        }
        let record = serde_json::to_vec(&Record { path })
            .map_err(|error| format!("Dosyanın yeri kaydedilemedi: {error}"))?;
        fs::create_dir_all(data_dir)
            .and_then(|()| fs::write(data_dir.join(self.record_file), record))
            .map_err(|error| format!("Dosyanın yeri kaydedilemedi: {error}"))?;
        Ok(Picked::Stored)
    }

    /// The kept file as the page receives it: a line of JSON, then the bytes.
    /// It is checked again, as it may have changed since it was picked.
    pub fn load(&self, data_dir: &Path) -> Result<Vec<u8>, String> {
        let (header, bytes) = match self.stored_path(data_dir) {
            None => (Header::None, Vec::new()),
            Some(path) => {
                let name = file_name(&path);
                match self.read(&path) {
                    Ok((media_type, bytes)) => (Header::Ready { name, media_type }, bytes),
                    Err(problem) => (Header::Unusable { name, problem }, Vec::new()),
                }
            }
        };
        let mut reply = serde_json::to_vec(&header).map_err(|error| error.to_string())?;
        reply.push(HEADER_END);
        reply.extend(bytes);
        Ok(reply)
    }

    /// `None` without a choice; a record that cannot be read counts as none.
    fn stored_path(&self, data_dir: &Path) -> Option<PathBuf> {
        let record = fs::read(data_dir.join(self.record_file)).ok()?;
        let Record { path } = serde_json::from_slice(&record).ok()?;
        Some(path)
    }

    pub fn read(&self, path: &Path) -> Result<(T, Vec<u8>), Problem> {
        let metadata = fs::metadata(path).map_err(|error| io_problem(error.kind()))?;
        // Reading a pipe or a device could wait forever.
        if !metadata.is_file() {
            return Err(Problem::Unreadable);
        }
        if metadata.len() > self.max_bytes {
            return Err(Problem::TooLarge);
        }
        let file = File::open(path).map_err(|error| io_problem(error.kind()))?;
        let mut bytes = Vec::new();
        // The file may grow after its size was read.
        file.take(self.max_bytes + 1)
            .read_to_end(&mut bytes)
            .map_err(|error| io_problem(error.kind()))?;
        if bytes.len() as u64 > self.max_bytes {
            return Err(Problem::TooLarge);
        }
        let media_type = (self.media_type)(&bytes).ok_or(Problem::Unsupported)?;
        Ok((media_type, bytes))
    }
}

/// The page may know the name but not the folders above it.
fn file_name(path: &Path) -> String {
    path.file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_default()
}

fn io_problem(kind: ErrorKind) -> Problem {
    match kind {
        ErrorKind::NotFound | ErrorKind::NotADirectory => Problem::Missing,
        _ => Problem::Unreadable,
    }
}

/// What the tests of each kind of file share.
#[cfg(test)]
pub mod testing {
    use super::*;
    use std::sync::atomic::{AtomicU32, Ordering};

    /// A folder of one test alone, under the system's temporary one.
    pub fn folder() -> PathBuf {
        static NEXT: AtomicU32 = AtomicU32::new(0);
        let folder = std::env::temp_dir().join(format!(
            "phoenix-kept-file-{}-{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        ));
        fs::create_dir_all(&folder).expect("the test folder is made");
        folder
    }

    pub fn file(folder: &Path, name: &str, bytes: &[u8]) -> PathBuf {
        let path = folder.join(name);
        fs::write(&path, bytes).expect("the test file is written");
        path
    }

    /// The header line and the bytes after it.
    pub fn split(reply: &[u8]) -> (serde_json::Value, Vec<u8>) {
        let end = reply
            .iter()
            .position(|byte| *byte == HEADER_END)
            .expect("a header line");
        let header = serde_json::from_slice(&reply[..end]).expect("the header is JSON");
        (header, reply[end + 1..].to_vec())
    }

    pub fn refused(name: &str, problem: Problem) -> Picked {
        Picked::Refused {
            name: name.to_owned(),
            problem,
        }
    }
}
