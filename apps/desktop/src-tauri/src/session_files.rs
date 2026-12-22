//! Files the user adds to a session without a project. They are copied into
//! its folder, so the agent gets the copy and no way to where they came from.

use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};

/// Why a file was not added. The user is told; it is not an error.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Problem {
    /// It holds keys or passwords by its name; nobody gets those from here.
    Secret,
    NotCopied,
}

#[derive(Debug, PartialEq, Eq, Serialize)]
pub struct Refused {
    name: String,
    problem: Problem,
}

/// What became of the picked files, by name; nothing at all when the user
/// cancelled.
#[derive(Debug, Default, PartialEq, Eq, Serialize)]
pub struct Added {
    names: Vec<String>,
    refused: Vec<Refused>,
}

/// Copies the picked files into the session folder called `folder` in `base`.
/// Any other folder is refused, whatever the page asks for.
pub fn add(base: &Path, folder: &str, picked: &[PathBuf]) -> Added {
    let mut added = Added::default();
    for path in picked {
        match copy(base, folder, path) {
            Ok(name) => added.names.push(name),
            Err(problem) => added.refused.push(Refused {
                name: file_name(path),
                problem,
            }),
        }
    }
    added
}

fn copy(base: &Path, folder: &str, picked: &Path) -> Result<String, Problem> {
    // A link has the name it was given; the file behind it has its own.
    let file = fs::canonicalize(picked).map_err(|_| Problem::NotCopied)?;
    if [picked, &file]
        .iter()
        .any(|path| phoenix_git::is_secret(&file_name(path)))
    {
        return Err(Problem::Secret);
    }
    phoenix_platform::copy_into_scratch(base, folder, picked).map_err(|_| Problem::NotCopied)
}

/// The page may know the name but not the folders above it.
fn file_name(path: &Path) -> String {
    path.file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::kept_file::testing;

    const NAME: &str = "phoenix-session-00112233445566778899aabbccddeeff";

    #[test]
    fn picked_files_are_copied_and_only_their_names_are_told() {
        let base = testing::folder();
        fs::create_dir(base.join(NAME)).expect("made");
        let notes = testing::file(&base, "notlar.csv", b"a,b");

        let added = add(&base, NAME, &[notes, base.join("yok.txt")]);

        assert_eq!(
            serde_json::to_value(&added).expect("serialises"),
            serde_json::json!({
                "names": ["notlar.csv"],
                "refused": [{ "name": "yok.txt", "problem": "not_copied" }]
            })
        );
        let copy = fs::read(base.join(NAME).join("notlar.csv"));
        assert_eq!(copy.expect("it is there"), b"a,b");
    }

    #[test]
    fn file_of_keys_stays_where_it_is() {
        let base = testing::folder();
        fs::create_dir(base.join(NAME)).expect("made");
        let keys = testing::file(&base, ".ENV.local", b"ANAHTAR=1");

        let added = add(&base, NAME, &[keys]);

        assert_eq!(added.names, [""; 0]);
        assert_eq!(added.refused[0].problem, Problem::Secret);
        let copied = fs::read_dir(base.join(NAME)).expect("there").count();
        assert_eq!(copied, 0);
    }

    #[test]
    fn page_cannot_have_files_put_into_another_folder() {
        let base = testing::folder();
        fs::create_dir(base.join("proje")).expect("made");
        let notes = testing::file(&base, "notlar.csv", b"a,b");

        for folder in ["proje", "..", "", NAME] {
            let added = add(&base, folder, std::slice::from_ref(&notes));
            assert_eq!(added.names, [""; 0], "{folder}");
        }
        assert_eq!(fs::read_dir(base.join("proje")).expect("there").count(), 0);
    }
}
