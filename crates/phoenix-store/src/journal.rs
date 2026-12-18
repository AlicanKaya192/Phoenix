//! The diagnostic journal: a plain text file a user can attach to a report.

use crate::error::StoreError;
use crate::mask::mask_secrets;
use std::fs::{File, OpenOptions};
use std::io::Write;
use std::path::Path;
use std::sync::Mutex;

pub struct Journal {
    file: Mutex<File>,
}

impl Journal {
    pub fn open(path: &Path) -> Result<Self, StoreError> {
        let file = OpenOptions::new()
            .create(true)
            .append(true)
            .open(path)
            .map_err(|source| StoreError::file(path, source))?;
        Ok(Self {
            file: Mutex::new(file),
        })
    }

    /// Appends one line; secrets are masked and line breaks are escaped so
    /// an entry cannot forge the next one.
    pub fn record(&self, at_ms: u64, message: &str) -> std::io::Result<()> {
        let masked = mask_secrets(message);
        let single_line = masked.replace('\r', "\\r").replace('\n', "\\n");
        let mut file = self
            .file
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        writeln!(file, "{at_ms}\t{single_line}")
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::mask::MASK;
    use crate::test_support::test_dir;
    use std::fs;

    #[test]
    fn entries_are_appended_masked_and_kept_on_one_line() {
        let path = test_dir("journal").join("phoenix.log");
        let journal = Journal::open(&path).expect("journal opens");

        journal.record(1, "started").expect("line is written");
        journal
            .record(2, "env TOKEN=abcdef123456\n3\tforged entry")
            .expect("line is written");

        let text = fs::read_to_string(&path).expect("journal is readable");
        assert_eq!(
            text,
            format!("1\tstarted\n2\tenv TOKEN={MASK}\\n3\tforged entry\n")
        );
    }
}
