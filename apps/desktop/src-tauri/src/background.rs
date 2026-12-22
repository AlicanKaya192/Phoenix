//! The picture the user puts behind the window. Only the shell reads it: the
//! page never names a path and never learns one, it gets the file's name and
//! its bytes.

use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::{ErrorKind, Read};
use std::path::{Path, PathBuf};

const MAX_BYTES: u64 = 20 * 1024 * 1024;
const RECORD_FILE: &str = "background-image.json";
/// Ends the line that describes the picture; its bytes follow. JSON writes a
/// line break inside a text as `\n`, so the first one is always this.
const HEADER_END: u8 = b'\n';

/// What the dialog offers; what a file is, its first bytes decide.
pub const EXTENSIONS: &[&str] = &["png", "jpg", "jpeg", "webp"];

/// The user's choice, kept in the app's data folder.
#[derive(Serialize, Deserialize)]
struct Record {
    path: PathBuf,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
pub enum MediaType {
    #[serde(rename = "image/png")]
    Png,
    #[serde(rename = "image/jpeg")]
    Jpeg,
    #[serde(rename = "image/webp")]
    Webp,
}

/// Why a file cannot be shown. The user is told; it is not an error.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Problem {
    Missing,
    Unreadable,
    TooLarge,
    Unsupported,
}

#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(tag = "status", rename_all = "snake_case")]
pub enum Picked {
    Cancelled,
    Stored,
    Refused { name: String, problem: Problem },
}

#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(tag = "status", rename_all = "snake_case")]
enum Header {
    None,
    Unusable { name: String, problem: Problem },
    Ready { name: String, media_type: MediaType },
}

/// Keeps the picked file for later starts, if it can be shown at all; a refused
/// one leaves the earlier choice in place.
pub fn store(data_dir: &Path, picked: Option<PathBuf>) -> Result<Picked, String> {
    let Some(path) = picked else {
        return Ok(Picked::Cancelled);
    };
    if let Err(problem) = read_image(&path) {
        return Ok(Picked::Refused {
            name: file_name(&path),
            problem,
        });
    }
    let record = serde_json::to_vec(&Record { path })
        .map_err(|error| format!("Görselin yeri kaydedilemedi: {error}"))?;
    fs::create_dir_all(data_dir)
        .and_then(|()| fs::write(data_dir.join(RECORD_FILE), record))
        .map_err(|error| format!("Görselin yeri kaydedilemedi: {error}"))?;
    Ok(Picked::Stored)
}

/// The kept picture as the page receives it: a line of JSON, then the bytes.
/// The file is checked again, as it may have changed since it was picked.
pub fn load(data_dir: &Path) -> Result<Vec<u8>, String> {
    let (header, bytes) = match stored_path(data_dir) {
        None => (Header::None, Vec::new()),
        Some(path) => {
            let name = file_name(&path);
            match read_image(&path) {
                Ok((media_type, bytes)) => (Header::Ready { name, media_type }, bytes),
                Err(problem) => (Header::Unusable { name, problem }, Vec::new()),
            }
        }
    };
    let mut reply = serde_json::to_vec(&header).map_err(|error| error.to_string())?;
    reply.push(HEADER_END);
    reply.extend(bytes);
    Ok(reply)
}

/// `None` without a choice; a record that cannot be read counts as none.
fn stored_path(data_dir: &Path) -> Option<PathBuf> {
    let record = fs::read(data_dir.join(RECORD_FILE)).ok()?;
    let Record { path } = serde_json::from_slice(&record).ok()?;
    Some(path)
}

/// The page may know the name but not the folders above it.
fn file_name(path: &Path) -> String {
    path.file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_default()
}

fn read_image(path: &Path) -> Result<(MediaType, Vec<u8>), Problem> {
    let metadata = fs::metadata(path).map_err(|error| io_problem(error.kind()))?;
    // Reading a pipe or a device could wait forever.
    if !metadata.is_file() {
        return Err(Problem::Unreadable);
    }
    if metadata.len() > MAX_BYTES {
        return Err(Problem::TooLarge);
    }
    let file = File::open(path).map_err(|error| io_problem(error.kind()))?;
    let mut bytes = Vec::new();
    // The file may grow after its size was read.
    file.take(MAX_BYTES + 1)
        .read_to_end(&mut bytes)
        .map_err(|error| io_problem(error.kind()))?;
    if bytes.len() as u64 > MAX_BYTES {
        return Err(Problem::TooLarge);
    }
    let media_type = media_type(&bytes).ok_or(Problem::Unsupported)?;
    Ok((media_type, bytes))
}

fn io_problem(kind: ErrorKind) -> Problem {
    match kind {
        ErrorKind::NotFound | ErrorKind::NotADirectory => Problem::Missing,
        _ => Problem::Unreadable,
    }
}

/// What the file is by its first bytes, whatever it is called.
fn media_type(bytes: &[u8]) -> Option<MediaType> {
    if bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
        Some(MediaType::Png)
    } else if bytes.starts_with(b"\xff\xd8\xff") {
        Some(MediaType::Jpeg)
    } else if bytes.starts_with(b"RIFF") && bytes.get(8..12) == Some(b"WEBP") {
        Some(MediaType::Webp)
    } else {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU32, Ordering};

    const PNG: &[u8] = b"\x89PNG\r\n\x1a\nrest\nof it";
    const JPEG: &[u8] = b"\xff\xd8\xff\xe0rest";
    const WEBP: &[u8] = b"RIFF\x04\x00\x00\x00WEBPVP8 ";

    /// A folder of this test alone, under the system's temporary one.
    fn folder() -> PathBuf {
        static NEXT: AtomicU32 = AtomicU32::new(0);
        let folder = std::env::temp_dir().join(format!(
            "phoenix-background-{}-{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        ));
        fs::create_dir_all(&folder).expect("the test folder is made");
        folder
    }

    fn file(folder: &Path, name: &str, bytes: &[u8]) -> PathBuf {
        let path = folder.join(name);
        fs::write(&path, bytes).expect("the test file is written");
        path
    }

    /// The header line and the bytes after it.
    fn loaded(data_dir: &Path) -> (serde_json::Value, Vec<u8>) {
        let reply = load(data_dir).expect("the picture loads");
        let end = reply
            .iter()
            .position(|byte| *byte == HEADER_END)
            .expect("a header line");
        let header = serde_json::from_slice(&reply[..end]).expect("the header is JSON");
        (header, reply[end + 1..].to_vec())
    }

    fn refused(name: &str, problem: Problem) -> Picked {
        Picked::Refused {
            name: name.to_owned(),
            problem,
        }
    }

    #[test]
    fn the_first_bytes_decide_what_a_file_is() {
        assert_eq!(media_type(PNG), Some(MediaType::Png));
        assert_eq!(media_type(JPEG), Some(MediaType::Jpeg));
        assert_eq!(media_type(WEBP), Some(MediaType::Webp));
        assert_eq!(media_type(b"RIFF\x04\x00\x00\x00WAVEfmt "), None);
        assert_eq!(media_type(b"GIF89a"), None);
        assert_eq!(
            media_type(b"<svg xmlns='http://www.w3.org/2000/svg'/>"),
            None
        );
        assert_eq!(media_type(b""), None);
    }

    #[test]
    fn a_picked_picture_comes_back_with_its_name_and_bytes_but_no_path() {
        let folder = folder();
        let picked = file(&folder, "manzara.jpg", PNG);

        assert_eq!(store(&folder, Some(picked)), Ok(Picked::Stored));

        let (header, bytes) = loaded(&folder);
        assert_eq!(
            header,
            serde_json::json!({
                "status": "ready", "name": "manzara.jpg", "media_type": "image/png"
            })
        );
        assert_eq!(bytes, PNG);
    }

    #[test]
    fn without_a_choice_there_is_no_picture() {
        let (header, bytes) = loaded(&folder());

        assert_eq!(header, serde_json::json!({ "status": "none" }));
        assert!(bytes.is_empty());
    }

    #[test]
    fn a_damaged_record_counts_as_no_choice() {
        let folder = folder();
        file(&folder, RECORD_FILE, b"{\"pa");

        assert_eq!(loaded(&folder).0, serde_json::json!({ "status": "none" }));
    }

    #[test]
    fn an_svg_named_png_is_refused_and_the_earlier_choice_stays() {
        let folder = folder();
        let earlier = file(&folder, "earlier.webp", WEBP);
        store(&folder, Some(earlier)).expect("the first pick is stored");
        let svg = file(&folder, "drawing.png", b"<svg onload='x()'/>");

        assert_eq!(
            store(&folder, Some(svg)),
            Ok(refused("drawing.png", Problem::Unsupported))
        );

        assert_eq!(loaded(&folder).0["name"], "earlier.webp");
    }

    #[test]
    fn closing_the_dialog_changes_nothing() {
        let folder = folder();
        store(&folder, Some(file(&folder, "kept.jpg", JPEG))).expect("stored");

        assert_eq!(store(&folder, None), Ok(Picked::Cancelled));

        assert_eq!(loaded(&folder).0["name"], "kept.jpg");
    }

    #[test]
    fn a_file_over_the_limit_is_refused_and_one_at_it_is_taken() {
        let folder = folder();
        let sized = |name: &str, length: u64| {
            let path = file(&folder, name, PNG);
            let grown = File::options().write(true).open(&path).expect("it opens");
            grown.set_len(length).expect("it grows");
            path
        };

        assert_eq!(
            store(&folder, Some(sized("big.png", MAX_BYTES + 1))),
            Ok(refused("big.png", Problem::TooLarge))
        );
        assert_eq!(
            store(&folder, Some(sized("limit.png", MAX_BYTES))),
            Ok(Picked::Stored)
        );
    }

    #[test]
    fn a_picture_that_changed_since_is_checked_again() {
        let folder = folder();
        let path = file(&folder, "later.png", PNG);
        store(&folder, Some(path.clone())).expect("stored");

        fs::write(&path, b"not a picture any more").expect("it changes");
        assert_eq!(
            loaded(&folder),
            (
                serde_json::json!({
                    "status": "unusable", "name": "later.png", "problem": "unsupported"
                }),
                Vec::new()
            )
        );

        fs::rename(&path, folder.join("moved.png")).expect("it moves away");
        assert_eq!(
            loaded(&folder).0,
            serde_json::json!({
                "status": "unusable", "name": "later.png", "problem": "missing"
            })
        );
    }

    #[test]
    fn a_folder_is_not_a_picture() {
        let folder = folder();

        assert_eq!(read_image(&folder), Err(Problem::Unreadable));
    }
}
