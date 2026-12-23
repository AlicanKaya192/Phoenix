//! Which files of a folder were written lately, by their own dates: a command
//! changes them as well as an editing tool does. One that was removed leaves
//! nothing to see.

use std::collections::VecDeque;
use std::fs::{self, Metadata};
use std::path::{Path, PathBuf};
use std::time::{Duration, UNIX_EPOCH};

/// A folder with more in it is looked at in part.
const MOST_LOOKED_AT: usize = 20_000;
/// What tools make by themselves, and nobody watches.
const LEFT_OUT: &[&str] = &[
    ".git",
    ".wt",
    "node_modules",
    "target",
    "__pycache__",
    ".venv",
];

/// The first `most` files at or below `path` in `folder` that were written at
/// `since_ms` or later, as `folder` knows them. No link is followed.
pub(crate) fn since(folder: &Path, path: &str, since_ms: u64, most: usize) -> Vec<String> {
    let began = UNIX_EPOCH + Duration::from_millis(since_ms);
    let is_new = |about: &Metadata| about.modified().is_ok_and(|at| at >= began);
    let mut found = Vec::new();
    let mut left = MOST_LOOKED_AT;
    let mut places = VecDeque::from([folder.join(path)]);
    while let Some(place) = places.pop_front() {
        let Ok(about) = fs::symlink_metadata(&place) else {
            continue;
        };
        if about.is_file() && is_new(&about) {
            found.push(place.clone());
        } else if about.is_dir() {
            let mut inside = entries(&place);
            inside.truncate(left);
            left -= inside.len();
            places.extend(inside);
        }
        if found.len() == most {
            break;
        }
    }
    found
        .iter()
        .map(|file| file.strip_prefix(folder).unwrap_or(file))
        .map(|file| file.display().to_string())
        .collect()
}

fn entries(folder: &Path) -> Vec<PathBuf> {
    let Ok(entries) = fs::read_dir(folder) else {
        return Vec::new();
    };
    let mut inside: Vec<PathBuf> = entries
        .filter_map(Result::ok)
        .filter(|entry| {
            let name = entry.file_name();
            !LEFT_OUT.iter().any(|left_out| name == *left_out)
        })
        .map(|entry| entry.path())
        .collect();
    inside.sort();
    inside
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::SystemTime;

    const MINUTE: Duration = Duration::from_secs(60);

    fn folder(name: &str) -> PathBuf {
        let root = concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../target/test-data/phoenix-core"
        );
        phoenix_testkit::fresh_dir(root, name)
    }

    fn write(folder: &Path, name: &str, at: SystemTime) {
        let path = folder.join(name);
        fs::create_dir_all(path.parent().expect("it is in a folder")).expect("a folder");
        let file = fs::File::create(path).expect("a file");
        file.set_modified(at).expect("its date is set");
    }

    fn now_ms(at: SystemTime) -> u64 {
        let since = at.duration_since(UNIX_EPOCH).expect("after 1970");
        u64::try_from(since.as_millis()).expect("it fits")
    }

    #[test]
    fn only_what_was_written_since_then_and_below_the_path_is_found() {
        let folder = folder("changed-below");
        let began = SystemTime::now();
        write(&folder, "docs/old.md", began - MINUTE);
        write(&folder, "docs/deep/new.md", began + MINUTE);
        write(&folder, "src/new.rs", began + MINUTE);

        let found = since(&folder, "docs", now_ms(began), 5);

        let expected = Path::new("docs").join("deep").join("new.md");
        assert_eq!(found, [expected.display().to_string()]);
    }

    #[test]
    fn what_tools_make_by_themselves_is_left_out() {
        let folder = folder("changed-left-out");
        let began = SystemTime::now();
        for name in LEFT_OUT {
            write(&folder, &format!("{name}/made.txt"), began + MINUTE);
        }

        assert!(since(&folder, "", now_ms(began), 5).is_empty());
    }

    #[test]
    fn no_more_than_asked_for_are_named() {
        let folder = folder("changed-most");
        let began = SystemTime::now();
        for name in ["a.txt", "b.txt", "c.txt"] {
            write(&folder, name, began + MINUTE);
        }

        let found = since(&folder, "", now_ms(began), 2);

        assert_eq!(found, ["a.txt", "b.txt"]);
    }

    #[test]
    fn path_that_is_not_there_yet_has_nothing_new() {
        let folder = folder("changed-not-there");

        assert!(since(&folder, "later", 0, 5).is_empty());
    }
}
