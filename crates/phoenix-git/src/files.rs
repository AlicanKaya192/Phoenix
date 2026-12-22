//! Paths and files on the user's disk, looked at without following links.

use std::fs::{self, File, Metadata};
use std::io;
use std::path::{Component, Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

/// What Windows puts before a path that is given to it as it is; other
/// programs, git among them, do not understand it.
const VERBATIM: &str = r"\\?\";
const VERBATIM_SHARE: &str = r"\\?\UNC\";

/// The one true path of something that exists, links followed, written the
/// way other programs read it.
pub(crate) fn true_path(path: &Path) -> io::Result<PathBuf> {
    let path = fs::canonicalize(path)?;
    if !cfg!(windows) {
        return Ok(path);
    }
    let plain = path.to_str().and_then(|text| {
        text.strip_prefix(VERBATIM_SHARE)
            .map(|share| format!(r"\\{share}"))
            .or_else(|| text.strip_prefix(VERBATIM).map(str::to_owned))
    });
    Ok(plain.map_or(path, PathBuf::from))
}

/// Whether this is a symbolic link or, on Windows, a junction.
pub(crate) fn is_link(metadata: &Metadata) -> bool {
    metadata.file_type().is_symlink()
}

/// What is at a path, or `None` when nothing is.
pub(crate) fn look(path: &Path) -> io::Result<Option<Metadata>> {
    match fs::symlink_metadata(path) {
        Ok(metadata) => Ok(Some(metadata)),
        // `a/b` where `a` is a file is reported as either.
        Err(error)
            if matches!(
                error.kind(),
                io::ErrorKind::NotFound | io::ErrorKind::NotADirectory
            ) =>
        {
            Ok(None)
        }
        Err(error) => Err(error),
    }
}

/// `root` with `name` below it, unless `name` leads anywhere else or into
/// a folder of git's.
pub(crate) fn below(root: &Path, name: &str) -> Option<PathBuf> {
    let is_plain = |part: Component| match part {
        Component::Normal(part) => {
            let part = part.to_string_lossy().to_lowercase();
            if cfg!(windows) {
                // Other spellings Windows opens the same folder for, and a
                // colon, which names a drive or a hidden stream.
                let name = part.trim_end_matches(['.', ' ']);
                let is_short_name = name
                    .strip_prefix("git~")
                    .is_some_and(|rest| rest.bytes().all(|byte| byte.is_ascii_digit()));
                name != ".git" && !is_short_name && !name.contains(':')
            } else {
                part != ".git"
            }
        }
        _ => false,
    };
    let path = Path::new(name);
    (!name.is_empty() && path.components().all(is_plain)).then(|| root.join(path))
}

/// The links to folders below `folder`, which are not entered.
pub(crate) fn linked_folders(folder: &Path) -> io::Result<Vec<PathBuf>> {
    let mut links = Vec::new();
    let mut open = vec![folder.to_path_buf()];
    while let Some(next) = open.pop() {
        for entry in fs::read_dir(next)? {
            let entry = entry?;
            let kind = entry.file_type()?;
            if kind.is_dir() {
                open.push(entry.path());
            } else if kind.is_symlink() && !is_file_link(kind) {
                links.push(entry.path());
            }
        }
    }
    Ok(links)
}

#[cfg(windows)]
fn is_file_link(kind: fs::FileType) -> bool {
    use std::os::windows::fs::FileTypeExt;
    kind.is_symlink_file()
}

#[cfg(not(windows))]
fn is_file_link(_kind: fs::FileType) -> bool {
    false
}

/// Holds the lock file at `path` until dropped. The system lets go of the
/// lock when its process ends, so none is ever left behind; the empty file
/// stays.
pub(crate) fn hold_lock(path: &Path) -> io::Result<File> {
    let file = File::options()
        .create(true)
        .truncate(false)
        .write(true)
        .open(path)?;
    file.lock()?;
    Ok(file)
}

pub(crate) fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| u64::try_from(elapsed.as_millis()).unwrap_or(u64::MAX))
        .unwrap_or(0)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_names_inside_the_root_are_below_it() {
        let root = Path::new("root");

        assert_eq!(below(root, "a/ş b.txt"), Some(root.join("a/ş b.txt")));
        for name in ["", "../a", "a/../../b", "/a", ".git/config", "a/.GIT/x"] {
            assert_eq!(below(root, name), None, "{name:?}");
        }
        #[cfg(windows)]
        for name in [
            "C:/a",
            "C:a",
            "a:stream",
            ".git./x",
            "GIT~1/x",
            r"..\a",
            r"\\server\share",
        ] {
            assert_eq!(below(root, name), None, "{name:?}");
        }
    }

    /// Every Windows has junctions in the folder new users are made from;
    /// making one here would need a program of the system's.
    #[cfg(windows)]
    #[test]
    fn a_junction_is_a_link_and_is_not_entered() {
        let drive = std::env::var("SystemDrive").expect("Windows has a system drive");
        let old_name = PathBuf::from(format!("{drive}/Documents and Settings"));
        let metadata = fs::symlink_metadata(old_name).expect("the junction is there");
        assert!(is_link(&metadata));

        let default_user = PathBuf::from(format!("{drive}/Users/Default"));
        let links = linked_folders(&default_user.join("Documents")).expect("it is listed");

        assert!(!links.is_empty());
        assert!(
            links
                .iter()
                .all(|link| link.parent() == Some(&default_user.join("Documents")))
        );
    }
}
