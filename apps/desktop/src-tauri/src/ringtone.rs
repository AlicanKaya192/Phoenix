//! The sound file the user picks to be played instead of Phoenix's own sounds.
//! How the file is kept and handed to the page: see `kept_file`.

use crate::kept_file::Kind;
use serde::Serialize;

/// Unpacked in the window, a longer file could take gigabytes of memory.
const MAX_BYTES: u64 = 2 * 1024 * 1024;

/// What the dialog offers; what a file is, its first bytes decide.
///
/// Formats that can hold hours of silence in a few bytes (FLAC, Ogg) are left
/// out, as the size limit would not bound what they unpack to.
pub const EXTENSIONS: &[&str] = &["wav", "mp3"];

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
pub enum MediaType {
    #[serde(rename = "audio/wav")]
    Wav,
    #[serde(rename = "audio/mpeg")]
    Mp3,
}

pub const RINGTONE: Kind<MediaType> = Kind {
    record_file: "ringtone.json",
    max_bytes: MAX_BYTES,
    media_type,
};

fn media_type(bytes: &[u8]) -> Option<MediaType> {
    if bytes.starts_with(b"RIFF") && bytes.get(8..12) == Some(b"WAVE") {
        Some(MediaType::Wav)
    } else if bytes.starts_with(b"ID3") || is_mp3_frame(bytes) {
        Some(MediaType::Mp3)
    } else {
        None
    }
}

/// An MPEG audio frame starts with eleven set bits, then its version and
/// layer; layer III is the one called MP3.
fn is_mp3_frame(bytes: &[u8]) -> bool {
    let &[first, second, third, ..] = bytes else {
        return false;
    };
    let synchronized = first == 0xff && second & 0xe0 == 0xe0;
    let known_version = second & 0x18 != 0x08;
    let layer_three = second & 0x06 == 0x02;
    let bit_rate_and_sampling = third & 0xf0 != 0xf0 && third & 0x0c != 0x0c;
    synchronized && known_version && layer_three && bit_rate_and_sampling
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::kept_file::testing::{file, folder, refused, split};
    use crate::kept_file::{Picked, Problem};
    use std::fs::{self, File};
    use std::path::Path;

    const WAV: &[u8] = b"RIFF\x04\x00\x00\x00WAVEfmt rest\nof it";
    const MP3: &[u8] = b"\xff\xfb\x90\x64rest";

    fn loaded(data_dir: &Path) -> (serde_json::Value, Vec<u8>) {
        split(&RINGTONE.load(data_dir).expect("the sound loads"))
    }

    #[test]
    fn the_first_bytes_decide_what_a_file_is() {
        assert_eq!(media_type(WAV), Some(MediaType::Wav));
        assert_eq!(media_type(MP3), Some(MediaType::Mp3));
        assert_eq!(media_type(b"ID3\x04\x00rest"), Some(MediaType::Mp3));
        assert_eq!(media_type(b"RIFF\x04\x00\x00\x00WEBPVP8 "), None);
        assert_eq!(media_type(b"OggS\x00\x02"), None);
        assert_eq!(media_type(b"fLaC\x00\x00"), None);
        // A JPEG and an AAC stream begin with set bits too.
        assert_eq!(media_type(b"\xff\xd8\xff\xe0rest"), None);
        assert_eq!(media_type(b"\xff\xf1\x50\x80rest"), None);
        assert_eq!(media_type(b"\xff\xfb"), None);
        assert_eq!(media_type(b"MZ\x90\x00"), None);
        assert_eq!(media_type(b""), None);
    }

    #[test]
    fn a_picked_sound_comes_back_with_its_name_and_bytes_but_no_path() {
        let folder = folder();
        let picked = file(&folder, "zil.wav", WAV);

        assert_eq!(RINGTONE.store(&folder, Some(picked)), Ok(Picked::Stored));

        let (header, bytes) = loaded(&folder);
        assert_eq!(
            header,
            serde_json::json!({ "status": "ready", "name": "zil.wav", "media_type": "audio/wav" })
        );
        assert_eq!(bytes, WAV);
    }

    #[test]
    fn a_program_named_wav_is_refused_and_the_earlier_choice_stays() {
        let folder = folder();
        let earlier = file(&folder, "earlier.mp3", MP3);
        RINGTONE
            .store(&folder, Some(earlier))
            .expect("the first pick is stored");
        let program = file(&folder, "zil.wav", b"MZ\x90\x00");

        assert_eq!(
            RINGTONE.store(&folder, Some(program)),
            Ok(refused("zil.wav", Problem::Unsupported))
        );

        assert_eq!(loaded(&folder).0["name"], "earlier.mp3");
    }

    #[test]
    fn a_file_over_two_megabytes_is_refused_and_one_at_it_is_taken() {
        let folder = folder();
        let sized = |name: &str, length: u64| {
            let path = file(&folder, name, WAV);
            let grown = File::options().write(true).open(&path).expect("it opens");
            grown.set_len(length).expect("it grows");
            path
        };

        assert_eq!(
            RINGTONE.store(&folder, Some(sized("big.wav", 2 * 1024 * 1024 + 1))),
            Ok(refused("big.wav", Problem::TooLarge))
        );
        assert_eq!(
            RINGTONE.store(&folder, Some(sized("limit.wav", 2 * 1024 * 1024))),
            Ok(Picked::Stored)
        );
    }

    #[test]
    fn a_sound_that_broke_or_went_away_since_is_not_handed_over() {
        let folder = folder();
        let path = file(&folder, "later.wav", WAV);
        RINGTONE.store(&folder, Some(path.clone())).expect("stored");

        fs::write(&path, b"not a sound any more").expect("it changes");
        assert_eq!(
            loaded(&folder),
            (
                serde_json::json!({
                    "status": "unusable", "name": "later.wav", "problem": "unsupported"
                }),
                Vec::new()
            )
        );

        fs::rename(&path, folder.join("moved.wav")).expect("it moves away");
        assert_eq!(loaded(&folder).0["problem"], "missing");
    }

    #[test]
    fn it_is_kept_apart_from_the_picture_behind_the_window() {
        assert_ne!(
            RINGTONE.record_file,
            crate::background::BACKGROUND.record_file
        );
    }
}
