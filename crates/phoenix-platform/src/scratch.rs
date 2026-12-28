//! The folders of sessions without a project, in the system's temporary
//! folder. Their names tell them apart from every other folder, so nothing has
//! to be remembered for a session to be kept inside one. Phoenix never removes
//! them.

use std::fs::{self, DirBuilder, OpenOptions};
use std::io::{self, ErrorKind};
use std::path::{Component, Path, PathBuf, Prefix};

const NAME_START: &str = "phoenix-session-";
/// The random part of a name: 16 bytes in hexadecimal digits.
const ID_LENGTH: usize = 32;
/// More copies of one name than anyone makes on purpose.
const MOST_COPIES: u32 = 1_000;

/// Whether `name` is one only Phoenix gives a folder.
pub fn is_scratch_name(name: &str) -> bool {
    let name = name.to_ascii_lowercase();
    name.strip_prefix(NAME_START).is_some_and(|id| {
        id.len() == ID_LENGTH && id.chars().all(|digit| digit.is_ascii_hexdigit())
    })
}

/// The scratch folder `path` is, or is in; `None` for any other path. Links
/// and other spellings of the path are followed while it is there.
pub fn scratch_folder_of(path: &Path) -> Option<PathBuf> {
    let path = canonical(path).unwrap_or_else(|_| path.to_owned());
    named_in(&path).map(Path::to_owned)
}

/// The same judged by the path's text alone, for a list of many paths.
pub fn names_scratch_folder(path: &Path) -> bool {
    named_in(path).is_some()
}

fn named_in(path: &Path) -> Option<&Path> {
    path.ancestors().find(|folder| {
        let name = folder.file_name().unwrap_or_default();
        is_scratch_name(&name.to_string_lossy())
    })
}

/// Makes an empty scratch folder in `base`, for this user alone. `id` has to
/// be random: nobody can then wait for the folder or put something in its
/// place, and one that is there already is never taken.
pub fn make_scratch_folder(base: &Path, id: &str) -> io::Result<PathBuf> {
    let name = format!("{NAME_START}{id}");
    if !is_scratch_name(&name) {
        return Err(ErrorKind::InvalidInput.into());
    }
    let folder = canonical(base)?.join(name);
    create(&folder)?;
    Ok(folder)
}

/// Makes the scratch folder `folder` again, empty, where the system has
/// removed it from its temporary folder meanwhile.
pub fn restore_scratch_folder(folder: &Path) -> io::Result<()> {
    if folder.is_dir() {
        return Ok(());
    }
    let name = folder.file_name().unwrap_or_default();
    if !is_scratch_name(&name.to_string_lossy()) {
        return Err(ErrorKind::InvalidInput.into());
    }
    create(folder)
}

/// For this user alone.
fn create(folder: &Path) -> io::Result<()> {
    let builder = &mut DirBuilder::new();
    #[cfg(unix)]
    std::os::unix::fs::DirBuilderExt::mode(builder, 0o700);
    builder.create(folder)
}

/// Copies the file at `source` into the scratch folder called `name` in
/// `base` and gives the name it has there: another one when its own is taken.
/// Nothing that is there is written over or followed.
pub fn copy_into_scratch(base: &Path, name: &str, source: &Path) -> io::Result<String> {
    let folder = base.join(name);
    if !is_scratch_name(name) || !fs::symlink_metadata(&folder)?.is_dir() {
        return Err(ErrorKind::InvalidInput.into());
    }
    // A pipe or a device could be read forever.
    if !fs::metadata(source)?.is_file() {
        return Err(ErrorKind::InvalidInput.into());
    }
    let mut reader = fs::File::open(source)?;
    for copy in 0..MOST_COPIES {
        let name = copy_name(source, copy).ok_or(ErrorKind::InvalidInput)?;
        let path = folder.join(&name);
        let target = OpenOptions::new().write(true).create_new(true).open(&path);
        match target {
            Ok(mut target) => {
                if let Err(error) = io::copy(&mut reader, &mut target) {
                    drop(target);
                    // Half a file would pass for the whole one.
                    let _ = fs::remove_file(&path);
                    return Err(error);
                }
                return Ok(name);
            }
            Err(error) if error.kind() == ErrorKind::AlreadyExists => {}
            Err(error) => return Err(error),
        }
    }
    Err(ErrorKind::AlreadyExists.into())
}

/// `notlar.csv`, then `notlar (2).csv` and so on.
fn copy_name(source: &Path, copy: u32) -> Option<String> {
    let name = source.file_name()?.to_string_lossy().into_owned();
    if copy == 0 {
        return Some(name);
    }
    let stem = source.file_stem()?.to_string_lossy();
    let ending = source
        .extension()
        .map(|ending| format!(".{}", ending.to_string_lossy()))
        .unwrap_or_default();
    Some(format!("{stem} ({}){ending}", copy + 1))
}

/// The path without links, short names or `..`, written the way programs
/// expect it: Windows' own answer starts with `\\?\`, which some cannot read.
fn canonical(path: &Path) -> io::Result<PathBuf> {
    let found = fs::canonicalize(path)?;
    let mut parts = found.components();
    let Some(Component::Prefix(prefix)) = parts.next() else {
        return Ok(found);
    };
    let Prefix::VerbatimDisk(drive) = prefix.kind() else {
        return Ok(found);
    };
    let mut plain = PathBuf::from(format!("{}:\\", char::from(drive)));
    plain.extend(parts.filter(|part| *part != Component::RootDir));
    Ok(plain)
}

#[cfg(test)]
mod tests {
    use super::*;

    const ID: &str = "0123456789abcdef0123456789abcdef";

    const ROOT: &str = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../../target/test-data/phoenix-platform"
    );

    fn base(name: &str) -> PathBuf {
        let made = phoenix_testkit::fresh_dir(ROOT, name);
        canonical(&made).expect("the folder is there")
    }

    #[test]
    fn new_folder_is_empty_and_known_by_its_name_from_anywhere_inside() {
        let base = base("scratch-new");

        let folder = make_scratch_folder(&base, ID).expect("the folder is made");
        let below = folder.join("alt").join("dosya.txt");

        assert_eq!(fs::read_dir(&folder).expect("readable").count(), 0);
        assert!(!folder.to_string_lossy().starts_with(r"\\?\"));
        assert_eq!(scratch_folder_of(&folder), Some(folder.clone()));
        assert_eq!(scratch_folder_of(&below), Some(folder));
        assert_eq!(scratch_folder_of(&base), None);
    }

    #[test]
    fn folder_that_is_there_already_is_never_taken() {
        let base = base("scratch-taken");
        let waiting = base.join(format!("{NAME_START}{ID}"));
        fs::create_dir(&waiting).expect("made");

        let made = make_scratch_folder(&base, ID);

        assert_eq!(
            made.expect_err("it is taken").kind(),
            ErrorKind::AlreadyExists
        );
    }

    #[test]
    fn folder_the_system_removed_is_made_again_and_no_other_is() {
        let base = base("scratch-restored");
        let folder = make_scratch_folder(&base, ID).expect("made");
        fs::write(folder.join("a.txt"), "a").expect("written");

        restore_scratch_folder(&folder).expect("it is there");
        assert!(folder.join("a.txt").is_file());
        fs::remove_dir_all(&folder).expect("removed");
        restore_scratch_folder(&folder).expect("made again");
        assert!(folder.is_dir());

        let other = base.join("proje");
        assert!(restore_scratch_folder(&other).is_err());
        assert!(!other.exists());
    }

    #[cfg(unix)]
    #[test]
    fn link_that_waits_under_the_name_is_not_followed_and_nobody_else_may_look_in() {
        use std::os::unix::fs::{PermissionsExt, symlink};
        let base = base("scratch-link");
        let elsewhere = base.join("baska");
        fs::create_dir(&elsewhere).expect("made");
        symlink(&elsewhere, base.join(format!("{NAME_START}{ID}"))).expect("linked");

        assert!(make_scratch_folder(&base, ID).is_err());

        let folder = make_scratch_folder(&base, &"f".repeat(ID_LENGTH)).expect("made");
        let mode = fs::metadata(folder).expect("there").permissions().mode();
        assert_eq!(mode & 0o777, 0o700);
    }

    #[test]
    fn only_a_random_name_of_the_full_length_counts() {
        for name in [
            "phoenix-session-",
            "phoenix-session-0123",
            "phoenix-session-0123456789abcdef0123456789abcdeg",
            "x-phoenix-session-0123456789abcdef0123456789abcdef",
            "phoenix-session-0123456789abcdef0123456789abcdef-2",
            "..",
            "",
        ] {
            assert!(!is_scratch_name(name), "{name}");
        }
        assert!(is_scratch_name(&format!("{NAME_START}{ID}")));
        assert!(is_scratch_name(&format!("{NAME_START}{ID}").to_uppercase()));
        assert!(make_scratch_folder(&std::env::temp_dir(), "../x").is_err());
    }

    #[test]
    fn copy_of_a_file_gets_a_name_of_its_own_and_writes_over_nothing() {
        let base = base("scratch-copy");
        let folder = make_scratch_folder(&base, ID).expect("the folder is made");
        let name = format!("{NAME_START}{ID}");
        let source = base.join("notlar.csv");
        fs::write(&source, "ilk").expect("written");

        let first = copy_into_scratch(&base, &name, &source).expect("copied");
        fs::write(&source, "ikinci").expect("written");
        let second = copy_into_scratch(&base, &name, &source).expect("copied");

        assert_eq!(
            (first.as_str(), second.as_str()),
            ("notlar.csv", "notlar (2).csv")
        );
        let read = |name: &str| fs::read_to_string(folder.join(name)).expect("readable");
        assert_eq!(
            (read(&first), read(&second)),
            ("ilk".into(), "ikinci".into())
        );
    }

    #[test]
    fn nothing_is_copied_anywhere_but_into_a_scratch_folder() {
        let base = base("scratch-elsewhere");
        fs::create_dir(base.join("proje")).expect("made");
        let source = base.join("a.txt");
        fs::write(&source, "x").expect("written");

        for name in ["proje", "..", ".", "", "phoenix-session-yok"] {
            assert!(copy_into_scratch(&base, name, &source).is_err(), "{name}");
        }
        let gone = format!("{NAME_START}{ID}");
        assert!(copy_into_scratch(&base, &gone, &source).is_err());
        make_scratch_folder(&base, ID).expect("the folder is made");
        assert!(copy_into_scratch(&base, &gone, &base).is_err(), "a folder");
        assert_eq!(fs::read_dir(base.join("proje")).expect("there").count(), 0);
    }
}
