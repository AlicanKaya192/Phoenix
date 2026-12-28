//! The pictures of windows the CLI puts beside its transcripts.

use std::fs;
use std::io;
use std::path::Path;
use std::time::{Duration, SystemTime};

/// How the CLI names what a tool of the server `phoenix` gave it. Nothing but
/// pictures of windows comes from there.
const NAME_START: &str = "mcp-phoenix-blob-";
const NAME_END: &str = ".png";
const FOLDER: &str = "tool-results";

/// Deletes those that are older than `age`, and returns how many. The agent
/// has seen each of them when its step was done, and nobody looks at them
/// again, but every step leaves half a megabyte.
pub fn clear_pictures(projects_dir: &Path, age: Duration) -> usize {
    let now = SystemTime::now();
    let is_old = |file: &fs::DirEntry| {
        file.metadata()
            .and_then(|about| about.modified())
            .is_ok_and(|at| now.duration_since(at).is_ok_and(|since| since >= age))
    };
    folders(projects_dir)
        .flat_map(|project| folders(&project.path()))
        .filter_map(|chat| entries(&chat.path().join(FOLDER)).ok())
        .flatten()
        .filter(|file| file.file_type().is_ok_and(|it| it.is_file()))
        .filter(|file| {
            let name = file.file_name();
            name.to_str()
                .is_some_and(|name| name.starts_with(NAME_START) && name.ends_with(NAME_END))
        })
        .filter(is_old)
        // One that is held open goes the next time.
        .filter(|file| fs::remove_file(file.path()).is_ok())
        .count()
}

fn entries(folder: &Path) -> io::Result<impl Iterator<Item = fs::DirEntry> + use<>> {
    Ok(fs::read_dir(folder)?.filter_map(Result::ok))
}

/// Links are left alone: what they lead to is not the CLI's.
fn folders(folder: &Path) -> impl Iterator<Item = fs::DirEntry> + use<> {
    entries(folder)
        .into_iter()
        .flatten()
        .filter(|entry| entry.file_type().is_ok_and(|it| it.is_dir()))
}
