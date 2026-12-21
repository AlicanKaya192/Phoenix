//! The text an agent is given with its system prompt, handed to the CLI as a
//! file: on the command line every program on the computer could read it.

use std::fs::{self, OpenOptions};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::process;
use std::sync::atomic::{AtomicU32, Ordering};

static NEXT_FILE: AtomicU32 = AtomicU32::new(0);

/// Removed when dropped.
pub(crate) struct InstructionFile(PathBuf);

impl InstructionFile {
    /// Writes a new file into `folder`; never into one that is there.
    pub(crate) fn write(folder: &Path, text: &str) -> io::Result<Self> {
        fs::create_dir_all(folder)?;
        loop {
            let number = NEXT_FILE.fetch_add(1, Ordering::Relaxed);
            let path = folder.join(format!("{}-{number}.md", process::id()));
            match OpenOptions::new().write(true).create_new(true).open(&path) {
                Ok(mut file) => {
                    let written = Self(path);
                    file.write_all(text.as_bytes())?;
                    return Ok(written);
                }
                // Left behind by an earlier run that had the same process id.
                Err(error) if error.kind() == io::ErrorKind::AlreadyExists => {}
                Err(error) => return Err(error),
            }
        }
    }

    pub(crate) fn path(&self) -> &Path {
        &self.0
    }
}

impl Drop for InstructionFile {
    fn drop(&mut self) {
        // Nothing depends on it any more; a file that stays holds only
        // what the user wrote.
        let _ = fs::remove_file(&self.0);
    }
}
