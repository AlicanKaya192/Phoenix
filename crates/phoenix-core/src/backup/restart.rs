//! Puts a prepared restore in place when the core starts, before anything
//! has the store open.
//!
//! There is a whole store under the store's name at every moment: the old
//! one until a single rename, the restored one from then on. The old file
//! is never removed, it only gets another name.

use super::place::stamps;
use crate::recorder::now_ms;
use phoenix_store::{DatabaseKey, Store, StoreError, StoreReader};
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::thread;
use std::time::{Duration, Instant};

const WAITING_ENDING: &str = "restored";
const KEPT_ENDING: &str = "before-restore";
/// A core that is still closing lets go of the file in the meantime.
const PATIENCE: Duration = Duration::from_secs(5);
const PAUSE: Duration = Duration::from_millis(100);

/// What is about to happen; tests stop the work there.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Step {
    Settle,
    Keep,
    Replace,
}

/// Where a prepared restore waits for the next start.
pub(super) fn waiting_beside(database: &Path) -> PathBuf {
    beside(database, WAITING_ENDING)
}

fn beside(database: &Path, ending: &str) -> PathBuf {
    let mut name = database.file_name().unwrap_or_default().to_owned();
    name.push(format!(".{ending}"));
    database.with_file_name(name)
}

/// Whether a restore was waiting and is now the store. After an error the
/// store is the old one, and the restore still waits.
pub fn finish_restore(database: &Path, key: &DatabaseKey) -> Result<bool, StoreError> {
    finish(database, key, |_| Ok(()))
}

fn finish(
    database: &Path,
    key: &DatabaseKey,
    before: impl Fn(Step) -> io::Result<()>,
) -> Result<bool, StoreError> {
    let waiting = waiting_beside(database);
    if !waiting.is_file() {
        return Ok(false);
    }
    if !StoreReader::open(&waiting, key)?.is_whole() {
        return Err(StoreError::NoStore);
    }
    let file_error = |source| StoreError::File {
        path: database.to_owned(),
        source,
    };
    before(Step::Settle).map_err(file_error)?;
    // A write that was cut off is undone when the store is opened. What it
    // left beside the old file must not meet the new one.
    drop(Store::open(database, key)?);
    before(Step::Keep).map_err(file_error)?;
    keep(database).map_err(file_error)?;
    before(Step::Replace).map_err(file_error)?;
    replace(&waiting, database).map_err(file_error)?;
    Ok(true)
}

/// Gives the old file a second name.
fn keep(database: &Path) -> io::Result<()> {
    for stamp in stamps(now_ms()) {
        let kept = beside(database, &format!("{KEPT_ENDING}-{stamp}"));
        match fs::hard_link(database, &kept) {
            Ok(()) => return Ok(()),
            Err(_) if kept.exists() => {}
            // Not every disk can give a file two names.
            Err(_) => return fs::copy(database, &kept).map(|_| ()),
        }
    }
    Err(io::ErrorKind::AlreadyExists.into())
}

fn replace(waiting: &Path, database: &Path) -> io::Result<()> {
    let began = Instant::now();
    loop {
        match fs::rename(waiting, database) {
            Err(_) if began.elapsed() < PATIENCE => thread::sleep(PAUSE),
            outcome => return outcome,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_protocol::EventKind;
    use phoenix_store::{KEY_LEN, StoreWriter};

    fn key() -> DatabaseKey {
        DatabaseKey::from_bytes(&[4; KEY_LEN]).expect("valid length")
    }

    /// A store with one old message, and a restore with one of its own.
    fn prepared(name: &str) -> PathBuf {
        let root = concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../target/test-data/phoenix-core"
        );
        let database = phoenix_testkit::fresh_dir(root, name).join("phoenix.db");
        say(&database, "eski");
        let other = database.with_file_name("baska.db");
        say(&other, "geri gelen");
        fs::rename(&other, waiting_beside(&database)).expect("the restore waits");
        database
    }

    fn say(database: &Path, text: &str) {
        let message = EventKind::UserMessage {
            text: text.to_owned(),
        };
        Store::open(database, &key())
            .expect("store opens")
            .append("s-1", 1, &message)
            .expect("event is written");
    }

    fn title(database: &Path) -> String {
        let sessions = Store::open(database, &key())
            .expect("store opens")
            .sessions()
            .expect("sessions are listed");
        sessions[0].title.clone()
    }

    fn kept(database: &Path) -> Vec<PathBuf> {
        let folder = database.parent().expect("it is in a folder");
        fs::read_dir(folder)
            .expect("the folder is read")
            .map(|entry| entry.expect("the entry is read").path())
            .filter(|path| path.to_string_lossy().contains(KEPT_ENDING))
            .collect()
    }

    #[test]
    fn the_restore_takes_the_place_of_the_store_and_the_old_file_stays() {
        let database = prepared("finished");

        assert!(finish_restore(&database, &key()).expect("it is finished"));

        assert_eq!(title(&database), "geri gelen");
        assert!(!waiting_beside(&database).exists());
        let kept = kept(&database);
        assert_eq!(kept.len(), 1);
        assert_eq!(title(&kept[0]), "eski");
        assert!(!finish_restore(&database, &key()).expect("nothing waits any more"));
    }

    #[test]
    fn cut_off_at_any_step_the_old_store_opens_and_the_next_start_goes_on() {
        for step in [Step::Settle, Step::Keep, Step::Replace] {
            let database = prepared(&format!("cut-{step:?}"));

            let cut = finish(&database, &key(), |at| {
                if at == step {
                    return Err(io::ErrorKind::Interrupted.into());
                }
                Ok(())
            });

            assert!(cut.is_err(), "{step:?}");
            assert_eq!(title(&database), "eski", "{step:?}");
            assert!(finish_restore(&database, &key()).expect("it goes on"));
            assert_eq!(title(&database), "geri gelen", "{step:?}");
            assert!(kept(&database).iter().all(|kept| title(kept) == "eski"));
        }
    }

    #[test]
    fn a_half_written_restore_never_takes_the_place_of_the_store() {
        let database = prepared("half");
        let waiting = waiting_beside(&database);
        let bytes = fs::read(&waiting).expect("the restore is read");
        for left in [0, 100, bytes.len() / 2, bytes.len() - 1] {
            fs::write(&waiting, &bytes[..left]).expect("the rest is lost");

            assert!(finish_restore(&database, &key()).is_err(), "{left}");
            assert_eq!(title(&database), "eski", "{left}");
        }
        // Cut off before the last step of writing it.
        fs::write(&waiting, []).expect("the file is emptied");
        let writer = StoreWriter::begin(&waiting, &key()).expect("it begins");
        writer.add_setting("a", "1").expect("setting is written");
        drop(writer);
        assert!(finish_restore(&database, &key()).is_err());
        assert_eq!(title(&database), "eski");
        assert_eq!(kept(&database), Vec::<PathBuf>::new());
    }

    /// Until it is whole a restore does not even have the name that is
    /// looked for.
    #[test]
    fn what_a_restore_left_that_was_cut_off_while_it_was_written_is_passed_over() {
        let database = prepared("left");
        let left = database.with_file_name(".phoenix-0.tmp");
        fs::rename(waiting_beside(&database), &left).expect("it is only a draft");

        assert!(!finish_restore(&database, &key()).expect("nothing waits"));

        assert_eq!(title(&database), "eski");
    }

    /// Another core that is still closing has the file open.
    #[test]
    fn the_file_is_waited_for_while_someone_still_has_it_open() {
        let database = prepared("busy");
        let still_open = Store::open(&database, &key()).expect("store opens");
        let closing = thread::spawn(move || {
            thread::sleep(PAUSE * 5);
            drop(still_open);
        });

        assert!(finish_restore(&database, &key()).expect("it waits"));

        closing.join().expect("the other core is gone");
        assert_eq!(title(&database), "geri gelen");
    }
}
