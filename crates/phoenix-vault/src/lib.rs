//! The user's vault: notes in plain Markdown files below one folder.
//!
//! Other programs may change the files at any time, so nothing here trusts
//! what it saw a moment ago. No path leaves the folder, no note with
//! something shaped like a key is written, and what is written over or
//! removed stays in the vault's trash.

mod carry;
mod files;
mod index;
mod markdown;
mod name;
mod trash;
mod vault;

pub use carry::{CarryError, NotesWithSecrets, carry, look_over};
pub use files::{Draft, read_within};
pub use markdown::{ForgedAuthor, stamped};
pub use name::NotePath;
pub use vault::{Appended, NOTE_LIMIT, Vault, VaultError};

use std::path::{Path, PathBuf};

/// The one true path of a folder that is there, links followed.
pub fn true_folder(folder: &Path) -> Option<PathBuf> {
    phoenix_git::true_path(folder).ok()
}
