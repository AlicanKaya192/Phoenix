//! What of this computer a container sees: the project, and in it the places
//! that decide what runs here only to be read.

use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, PoisonError};

/// Git runs what these name, on this computer too.
const GIT: &str = ".git";
const GIT_PLACES: &[&str] = &["hooks", "config"];
/// An agent's CLI reads what it may do and what it starts from these.
const AGENT_FOLDERS: &[&str] = &[".claude", ".codex", ".gemini"];

/// Where `path` of this computer stands in the container: the same place
/// written the Unix way, `C:\work` as `/c/work`. Phoenix's rules read a path
/// written so as the place it is here, so a call means the same to them.
/// `None` for a place on another computer.
pub fn inside(path: &Path) -> Option<String> {
    let text = path.to_str()?;
    if !cfg!(windows) {
        return path.is_absolute().then(|| text.to_owned());
    }
    let text = text
        .strip_prefix(r"\\?\")
        .unwrap_or(text)
        .replace('\\', "/");
    let (drive, rest) = text.split_once(":/")?;
    let is_letter = drive.len() == 1 && drive.as_bytes()[0].is_ascii_alphabetic();
    is_letter.then(|| {
        let place = format!("/{}/{rest}", drive.to_ascii_lowercase());
        place.trim_end_matches('/').to_owned()
    })
}

/// The same the other way: `/c/work` as `C:\work`. What is no place of this
/// computer stays as it is.
pub fn outside(place: &str) -> String {
    let parts = place.strip_prefix('/').and_then(|it| it.split_once('/'));
    match parts {
        Some((drive, rest))
            if cfg!(windows) && drive.len() == 1 && drive.as_bytes()[0].is_ascii_alphabetic() =>
        {
            let rest = rest.replace('/', "\\");
            format!("{}:\\{rest}", drive.to_ascii_uppercase())
        }
        _ => place.to_owned(),
    }
}

/// One `--mount` of a file or folder of this computer. The engine reads it
/// as a line of a table, where a quoted field may hold a comma.
pub(crate) fn bind(source: &Path, target: &str, is_writable: bool) -> String {
    let field = |text: String| {
        if text.contains([',', '"']) {
            format!("\"{}\"", text.replace('"', "\"\""))
        } else {
            text
        }
    };
    let mut fields = vec![
        "type=bind".to_owned(),
        field(format!("source={}", source.display())),
        field(format!("target={target}")),
    ];
    if !is_writable {
        fields.push("readonly".to_owned());
    }
    fields.join(",")
}

/// What of `project` may only be read, as far as it is there.
pub(crate) fn read_only(project: &Path) -> Vec<PathBuf> {
    let git = project.join(GIT);
    let git_places = if git.is_file() {
        // A worktree: the file says where its repository is.
        vec![git]
    } else {
        GIT_PLACES.iter().map(|place| git.join(place)).collect()
    };
    let folders = AGENT_FOLDERS.iter().map(|name| project.join(name));
    git_places
        .into_iter()
        .chain(folders)
        .filter(|place| place.exists())
        .collect()
}

/// Folders that were not there: an agent could make one, and what it wrote
/// in it would hold here as well. So they stand there, empty, while a
/// container of the project runs.
pub(crate) struct Fillers(Vec<PathBuf>);

/// How many containers need each folder that was put there.
static NEEDED: Mutex<BTreeMap<PathBuf, usize>> = Mutex::new(BTreeMap::new());

impl Fillers {
    pub fn lay(project: &Path) -> Self {
        let mut needed = NEEDED.lock().unwrap_or_else(PoisonError::into_inner);
        let folders = AGENT_FOLDERS.iter().map(|name| project.join(name));
        let laid = folders
            .filter(|folder| needed.contains_key(folder) || fs::create_dir(folder).is_ok())
            .collect::<Vec<_>>();
        for folder in &laid {
            *needed.entry(folder.clone()).or_default() += 1;
        }
        Self(laid)
    }
}

impl Drop for Fillers {
    fn drop(&mut self) {
        let mut needed = NEEDED.lock().unwrap_or_else(PoisonError::into_inner);
        for folder in &self.0 {
            let Some(count) = needed.get_mut(folder) else {
                continue;
            };
            *count -= 1;
            if *count == 0 {
                needed.remove(folder);
                // Not taken away where the user has put something in it.
                let _ = fs::remove_dir(folder);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn project(name: &str) -> PathBuf {
        phoenix_testkit::fresh_dir(&std::env::temp_dir().to_string_lossy(), name)
    }

    #[cfg(windows)]
    #[test]
    fn place_is_written_as_the_rules_read_it() {
        for (path, place) in [
            (r"C:\work\a b", "/c/work/a b"),
            (r"\\?\D:\x", "/d/x"),
            ("C:/work/", "/c/work"),
        ] {
            assert_eq!(inside(Path::new(path)).as_deref(), Some(place), "{path}");
        }
        for path in [r"\\server\share\x", r"work\x", r"\\?\UNC\server\x"] {
            assert_eq!(inside(Path::new(path)), None, "{path}");
        }
    }

    #[cfg(windows)]
    #[test]
    fn place_comes_back_as_it_was() {
        for path in [r"C:\work\a b", r"D:\x"] {
            let there = inside(Path::new(path)).expect("it can be shown");
            assert_eq!(outside(&there), path);
        }
        for place in ["/etc/passwd", "a/b", "/c", "/tmp"] {
            assert_eq!(outside(place), place);
        }
    }

    #[test]
    fn place_with_a_comma_is_still_one_place() {
        let mount = bind(Path::new("/a,readonly"), "/b", true);
        assert_eq!(mount, "type=bind,\"source=/a,readonly\",target=/b");
        assert_eq!(
            bind(Path::new("/a"), "/b", false),
            "type=bind,source=/a,target=/b,readonly"
        );
    }

    #[test]
    fn what_runs_here_is_only_to_be_read() {
        let project = project("box-read-only");
        fs::create_dir_all(project.join(".git/hooks")).expect("made");
        fs::write(project.join(".git/config"), "").expect("written");
        fs::create_dir(project.join(".codex")).expect("made");
        assert_eq!(
            read_only(&project),
            [".git/hooks", ".git/config", ".codex"].map(|place| project.join(place))
        );
    }

    #[test]
    fn worktree_keeps_the_file_that_names_its_repository() {
        let project = project("box-worktree");
        fs::write(project.join(".git"), "gitdir: x").expect("written");
        assert_eq!(read_only(&project), [project.join(".git")]);
    }

    #[test]
    fn missing_folders_stand_there_only_while_a_container_needs_them() {
        let project = project("box-fillers");
        let own = project.join(".claude");
        fs::create_dir(&own).expect("made");
        let missing = project.join(".codex");

        let first = Fillers::lay(&project);
        let second = Fillers::lay(&project);
        drop(first);
        assert!(missing.is_dir());
        drop(second);

        assert!(!missing.exists());
        assert!(own.is_dir());
    }

    #[test]
    fn folder_the_user_has_filled_meanwhile_stays() {
        let project = project("box-fillers-used");
        let fillers = Fillers::lay(&project);
        let theirs = project.join(".gemini/settings.json");
        fs::write(&theirs, "{}").expect("written");
        drop(fillers);
        assert!(theirs.is_file());
    }
}
