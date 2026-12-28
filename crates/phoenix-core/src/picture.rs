//! Pictures of windows on their way to an agent. The user takes one, looks at
//! it and sends it with a message. It lives in memory until then, and neither
//! the record nor any file holds it.

use crate::computer::{Computers, base64};
use crate::session::{lock, new_id};
use phoenix_protocol::{MOST_PICTURES, PictureWindow, SentPicture, TakenPicture};
use std::collections::VecDeque;
use std::path::Path;
use std::sync::{Arc, Mutex};

/// The longest side; the agents' models see no more of a larger one.
const LONGEST_SIDE: u32 = 1_568;
/// Taken and not sent: the oldest is let go of first.
const MOST_KEPT: usize = 12;
/// In letters of base64; far more than a picture of that size takes.
const LONGEST_PNG: usize = 16 * 1024 * 1024;
const LONGEST_NAME: usize = 80;

#[derive(Debug)]
pub(crate) struct Picture {
    pub sent: SentPicture,
    /// A PNG, as base64.
    pub png: String,
}

#[derive(Default)]
pub(crate) struct Pictures {
    taken: Mutex<VecDeque<(String, Arc<Picture>)>>,
}

impl Pictures {
    /// The windows that can be pictured, front to back; `None` on a system
    /// where Phoenix cannot.
    pub fn windows(computers: &Computers) -> Option<Vec<PictureWindow>> {
        let desktop = computers.desktop()?;
        let windows = desktop.windows().into_iter();
        Some(
            windows
                .filter(|window| desktop.place_of(window.handle).is_some())
                .map(|window| PictureWindow {
                    id: window.handle.to_string(),
                    program: called(&window.program),
                    title: window.title,
                })
                .collect(),
        )
    }

    /// `None` when the window is gone or cannot be drawn.
    pub fn take(&self, computers: &Computers, window: &str) -> Option<TakenPicture> {
        let desktop = computers.desktop()?;
        // Only one of the windows that are there, never any other handle.
        let window = desktop
            .windows()
            .into_iter()
            .find(|open| open.handle.to_string() == window)?;
        let picture = desktop.picture(window.handle, LONGEST_SIDE).ok()?;
        let (program, png) = (called(&window.program), base64(&picture.png));
        let sent = SentPicture {
            program,
            width: picture.width,
            height: picture.height,
        };
        Some(self.kept(sent, window.title, png))
    }

    /// One the window made; `None` when `png` is no picture an agent takes.
    pub fn keep(&self, name: &str, png: String) -> Option<TakenPicture> {
        let (width, height) = size_of_png(&png).filter(|_| png.len() <= LONGEST_PNG)?;
        let name: String = name.chars().filter(|char| !char.is_control()).collect();
        let sent = SentPicture {
            program: name.chars().take(LONGEST_NAME).collect(),
            width,
            height,
        };
        Some(self.kept(sent, String::new(), png))
    }

    fn kept(&self, sent: SentPicture, title: String, png: String) -> TakenPicture {
        let id = new_id();
        let told = TakenPicture {
            id: id.clone(),
            program: sent.program.clone(),
            title,
            width: sent.width,
            height: sent.height,
            png: png.clone(),
        };
        let mut taken = lock(&self.taken);
        taken.push_back((id, Arc::new(Picture { sent, png })));
        while taken.len() > MOST_KEPT {
            taken.pop_front();
        }
        told
    }

    /// The pictures by their ids; `None` when one of them is not there or
    /// they are too many. They stay until [`Self::forget`].
    pub fn named(&self, ids: &[String]) -> Option<Vec<Arc<Picture>>> {
        if ids.len() > MOST_PICTURES {
            return None;
        }
        let taken = lock(&self.taken);
        ids.iter()
            .map(|id| {
                let (_, picture) = taken.iter().find(|(taken, _)| taken == id)?;
                Some(Arc::clone(picture))
            })
            .collect()
    }

    /// Lets go of what was sent, or what the user took out of the message.
    pub fn forget(&self, ids: &[String]) {
        lock(&self.taken).retain(|(id, _)| !ids.contains(id));
    }
}

fn called(program: &Path) -> String {
    let name = program.file_stem().unwrap_or_default();
    name.to_string_lossy().into_owned()
}

/// How large the PNG says it is; `None` for anything else.
fn size_of_png(png: &str) -> Option<(u32, u32)> {
    /// The mark of a PNG, then the length and the name of its first chunk.
    const START: &[u8] = b"\x89PNG\r\n\x1a\n\0\0\0\x0dIHDR";
    let value = |letter: u8| match letter {
        b'A'..=b'Z' => Some(letter - b'A'),
        b'a'..=b'z' => Some(letter - b'a' + 26),
        b'0'..=b'9' => Some(letter - b'0' + 52),
        b'+' => Some(62),
        b'/' => Some(63),
        _ => None,
    };
    if !png
        .bytes()
        .all(|byte| byte == b'=' || value(byte).is_some())
    {
        return None;
    }
    // 32 letters are the 24 bytes that end with the two sides.
    let mut bytes = Vec::with_capacity(24);
    for part in png.as_bytes().get(..32)?.chunks(4) {
        let bits = part.iter().try_fold(0_u32, |bits, letter| {
            Some(bits << 6 | u32::from(value(*letter)?))
        })?;
        bytes.extend_from_slice(&bits.to_be_bytes()[1..]);
    }
    let sides = bytes.strip_prefix(START)?;
    let side = |from: usize| {
        Some(u32::from_be_bytes(
            sides.get(from..from + 4)?.try_into().ok()?,
        ))
    };
    Some((side(0)?, side(4)?)).filter(|(width, height)| *width > 0 && *height > 0)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// One dot.
    const DOT: &str = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

    #[test]
    fn picture_the_window_made_is_kept_under_a_name_until_it_is_sent() {
        let pictures = Pictures::default();
        let kept = pictures
            .keep("localhost:5173\n", DOT.to_owned())
            .expect("it is one");

        assert_eq!((kept.width, kept.height), (1, 1));
        assert_eq!(kept.program, "localhost:5173");
        let ids = [kept.id];
        assert_eq!(pictures.named(&ids).expect("there")[0].png, DOT);
        pictures.forget(&ids);
        assert!(pictures.named(&ids).is_none());
    }

    #[test]
    fn what_is_no_png_is_not_kept() {
        let pictures = Pictures::default();
        let too_long = DOT.to_owned() + &"A".repeat(LONGEST_PNG);
        for other in [
            "",
            "iVBORw0KGgo=",
            "R0lGODlhAQABAAAAACwAAAAAAQABAAACAkQBADs=",
            &too_long,
        ] {
            assert!(pictures.keep("a", other.to_owned()).is_none());
        }
        assert!(pictures.keep("a", DOT.replace('+', "<")).is_none());
    }
}
