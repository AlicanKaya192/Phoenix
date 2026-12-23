//! Which folders may hold backups or the key, and what the files in them
//! are called.

use crate::vault::utc;
use phoenix_permission::is_inside;
use phoenix_protocol::BackupPlaceProblem;
use std::ffi::OsStr;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};

const BACKUP_ENDING: &str = "phoenix-backup";
const KEY_ENDING: &str = "phoenix-key";
/// Marks a backup Phoenix made by itself.
const BEFORE_RESTORE: &str = "before-restore";
const GIT_FOLDER: &str = ".git";

/// Folders that have a use of their own.
pub(super) struct Taken {
    /// Phoenix's own.
    pub data: PathBuf,
    pub vault: Vec<PathBuf>,
}

impl Taken {
    /// What is wrong with `folder` for backups and for the key alike.
    pub fn problem_of(&self, folder: &Path) -> Option<BackupPlaceProblem> {
        let real = phoenix_vault::true_folder(folder);
        let Some(real) = real.filter(|real| folder.is_absolute() && real.is_dir()) else {
            return Some(BackupPlaceProblem::Missing);
        };
        if lies_in(folder, &self.data) {
            return Some(BackupPlaceProblem::PhoenixData);
        }
        if self.vault.iter().any(|vault| lies_in(folder, vault)) {
            return Some(BackupPlaceProblem::Vault);
        }
        [folder, &real]
            .into_iter()
            .any(is_in_git_folder)
            .then_some(BackupPlaceProblem::GitFolder)
    }
}

fn is_in_git_folder(folder: &Path) -> bool {
    folder
        .components()
        .any(|part| part.as_os_str().eq_ignore_ascii_case(GIT_FOLDER))
}

/// Whether `folder` is `other` or below it, by the name it was picked by or
/// by where that name leads.
pub(super) fn lies_in(folder: &Path, other: &Path) -> bool {
    let truly = phoenix_vault::true_folder(folder)
        .zip(phoenix_vault::true_folder(other))
        .is_some_and(|(folder, other)| is_inside(&folder, &other));
    truly || is_inside(folder, other)
}

/// The files of one kind right in `folder`; a link is none of them.
fn files_ending(folder: &Path, ending: &str) -> io::Result<Vec<PathBuf>> {
    let mut files = Vec::new();
    for entry in fs::read_dir(folder)? {
        let entry = entry?;
        let file = entry.path();
        if file.extension() == Some(OsStr::new(ending)) && entry.file_type()?.is_file() {
            files.push(file);
        }
    }
    Ok(files)
}

pub(super) fn backups_in(folder: &Path) -> io::Result<Vec<PathBuf>> {
    files_ending(folder, BACKUP_ENDING)
}

pub(super) fn holds_backups(folder: &Path) -> bool {
    backups_in(folder).is_ok_and(|backups| !backups.is_empty())
}

pub(super) fn holds_key(folder: &Path) -> bool {
    files_ending(folder, KEY_ENDING).is_ok_and(|keys| !keys.is_empty())
}

/// The names a new backup may get; the first that is free is taken.
pub(super) fn backup_names(at_ms: u64, before_restore: bool) -> impl Iterator<Item = String> {
    let kind = if before_restore {
        format!("-{BEFORE_RESTORE}")
    } else {
        String::new()
    };
    stamps(at_ms).map(move |stamp| format!("phoenix-{stamp}{kind}.{BACKUP_ENDING}"))
}

pub(super) fn key_names(at_ms: u64) -> impl Iterator<Item = String> {
    stamps(at_ms).map(|stamp| format!("phoenix-{stamp}.{KEY_ENDING}"))
}

/// The time, and the time with a number after it.
pub(super) fn stamps(at_ms: u64) -> impl Iterator<Item = String> {
    let stamp = utc(at_ms).replace(['-', ':'], "");
    let numbered = stamp.clone();
    std::iter::once(stamp).chain((2_u32..).map(move |number| format!("{numbered}-{number}")))
}

pub(super) fn is_before_restore(file: &str) -> bool {
    file.ends_with(&format!("-{BEFORE_RESTORE}.{BACKUP_ENDING}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_name_that_is_taken_is_followed_by_a_numbered_one() {
        let names: Vec<String> = backup_names(0, true).take(2).collect();

        assert_eq!(
            names,
            [
                "phoenix-19700101T000000Z-before-restore.phoenix-backup",
                "phoenix-19700101T000000Z-2-before-restore.phoenix-backup"
            ]
        );
        assert!(names.iter().all(|name| is_before_restore(name)));
        assert!(
            !backup_names(0, false)
                .take(2)
                .any(|name| is_before_restore(&name))
        );
        assert_eq!(
            key_names(0).next().as_deref(),
            Some("phoenix-19700101T000000Z.phoenix-key")
        );
    }

    #[test]
    fn git_folder_is_known_in_any_letter_case_and_only_by_its_whole_name() {
        assert!(is_in_git_folder(Path::new("C:/kod/proje/.git/yedek")));
        assert!(is_in_git_folder(Path::new("C:/kod/proje/.GIT")));
        assert!(!is_in_git_folder(Path::new("C:/kod/proje.git-yedek")));
    }
}
