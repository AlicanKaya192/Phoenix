//! The picture the user puts behind the window. How the file is kept and
//! handed to the page: see `kept_file`.

use crate::kept_file::Kind;
use serde::Serialize;

const MAX_BYTES: u64 = 20 * 1024 * 1024;

/// What the dialog offers; what a file is, its first bytes decide.
pub const EXTENSIONS: &[&str] = &["png", "jpg", "jpeg", "webp"];

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
pub enum MediaType {
    #[serde(rename = "image/png")]
    Png,
    #[serde(rename = "image/jpeg")]
    Jpeg,
    #[serde(rename = "image/webp")]
    Webp,
}

pub const BACKGROUND: Kind<MediaType> = Kind {
    record_file: "background-image.json",
    max_bytes: MAX_BYTES,
    media_type,
};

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
    use crate::kept_file::testing::{file, folder, refused, split};
    use crate::kept_file::{Picked, Problem};
    use std::fs::{self, File};
    use std::path::Path;

    const PNG: &[u8] = b"\x89PNG\r\n\x1a\nrest\nof it";
    const JPEG: &[u8] = b"\xff\xd8\xff\xe0rest";
    const WEBP: &[u8] = b"RIFF\x04\x00\x00\x00WEBPVP8 ";

    /// The header line and the bytes after it.
    fn loaded(data_dir: &Path) -> (serde_json::Value, Vec<u8>) {
        split(&BACKGROUND.load(data_dir).expect("the picture loads"))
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

        assert_eq!(BACKGROUND.store(&folder, Some(picked)), Ok(Picked::Stored));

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
        file(&folder, BACKGROUND.record_file, b"{\"pa");

        assert_eq!(loaded(&folder).0, serde_json::json!({ "status": "none" }));
    }

    #[test]
    fn an_svg_named_png_is_refused_and_the_earlier_choice_stays() {
        let folder = folder();
        let earlier = file(&folder, "earlier.webp", WEBP);
        BACKGROUND
            .store(&folder, Some(earlier))
            .expect("the first pick is stored");
        let svg = file(&folder, "drawing.png", b"<svg onload='x()'/>");

        assert_eq!(
            BACKGROUND.store(&folder, Some(svg)),
            Ok(refused("drawing.png", Problem::Unsupported))
        );

        assert_eq!(loaded(&folder).0["name"], "earlier.webp");
    }

    #[test]
    fn closing_the_dialog_changes_nothing() {
        let folder = folder();
        BACKGROUND
            .store(&folder, Some(file(&folder, "kept.jpg", JPEG)))
            .expect("stored");

        assert_eq!(BACKGROUND.store(&folder, None), Ok(Picked::Cancelled));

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
            BACKGROUND.store(&folder, Some(sized("big.png", MAX_BYTES + 1))),
            Ok(refused("big.png", Problem::TooLarge))
        );
        assert_eq!(
            BACKGROUND.store(&folder, Some(sized("limit.png", MAX_BYTES))),
            Ok(Picked::Stored)
        );
    }

    #[test]
    fn a_picture_that_changed_since_is_checked_again() {
        let folder = folder();
        let path = file(&folder, "later.png", PNG);
        BACKGROUND
            .store(&folder, Some(path.clone()))
            .expect("stored");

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

        assert_eq!(BACKGROUND.read(&folder), Err(Problem::Unreadable));
    }
}
