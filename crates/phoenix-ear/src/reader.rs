//! Speech into text, by whisper.cpp, on this computer.

use crate::slower::hear_well;
use std::ffi::{CString, c_char, c_int, c_void};
use std::io;
use std::path::Path;
use std::ptr::NonNull;
use std::sync::atomic::AtomicBool;
use std::thread;

/// Samples of one second, which is also what the model was made for.
pub const RATE: usize = 16_000;
/// The model looks at 30 seconds in this many steps.
const STEPS: usize = 1_500;
const STEPS_A_SECOND: usize = 50;
/// With less the model makes words up.
const LEAST_STEPS: usize = 384;
/// With less it now and then writes a sentence twice: of 15 short clips it did
/// so with seven, and with none from here on. It takes twice as long.
const LEAST_STEPS_TO_WRITE_DOWN: usize = 768;
/// Nobody says more than some words a second; a model that repeats itself
/// would go on to the end.
const WORDS_A_SECOND: usize = 8;
/// Half of what the model has room for. Fast Japanese is more than eight of
/// its words a second.
const MOST_WORDS: usize = 224;
/// It hears nothing in less than a second.
const LEAST_SAMPLES: usize = RATE + RATE / 10;
const LONGEST_TEXT: usize = 8 * 1024;
/// More hold each other up: measured best at 8 on 24. Two of those the system
/// counts are one core, and a second on the same core does not help.
const MOST_THREADS: usize = 8;

unsafe extern "C" {
    fn phoenix_ear_open(model: *const c_char, threads: c_int) -> *mut c_void;
    fn phoenix_ear_close(ear: *mut c_void);
    fn phoenix_ear_read(
        ear: *mut c_void,
        sound: *const f32,
        count: c_int,
        language: *const c_char,
        hint: *const c_char,
        span: c_int,
        most: c_int,
        stop: *const bool,
        text: *mut u8,
        room: c_int,
        certainty: *mut f32,
    ) -> c_int;
}

pub struct Reader(NonNull<c_void>);

// SAFETY: what it points to belongs to no thread, and `&mut` keeps two from
// using it at once.
unsafe impl Send for Reader {}

impl Reader {
    /// Not so when the processor is too old.
    pub fn is_supported() -> bool {
        std::arch::is_x86_feature_detected!("avx2")
    }

    pub fn open(model: &Path) -> io::Result<Self> {
        if !Self::is_supported() {
            return Err(io::Error::new(
                io::ErrorKind::Unsupported,
                "this processor is too old",
            ));
        }
        let path = CString::new(model.to_str().ok_or(io::ErrorKind::InvalidInput)?)?;
        let threads = thread::available_parallelism().map_or(4, |all| all.get() / 2);
        // SAFETY: the text ends with a zero and lives through the call.
        let ear =
            unsafe { phoenix_ear_open(path.as_ptr(), threads.clamp(2, MOST_THREADS) as c_int) };
        NonNull::new(ear).map(Self).ok_or_else(|| {
            io::Error::new(io::ErrorKind::InvalidData, "that file is no speech model")
        })
    }

    /// What was said. `language` is two letters or `auto`; `hint` holds words
    /// that may come up. `None` when nothing could be told, or `stop` said
    /// that nobody wants to know any more.
    pub fn read(
        &mut self,
        sound: &[i16],
        language: &str,
        hint: &str,
        stop: &AtomicBool,
    ) -> Option<String> {
        Some(self.hear_clip(sound, language, hint, stop)?.0)
    }

    /// The same with a second look at what was not clear.
    pub fn read_well(
        &mut self,
        sound: &[i16],
        language: &str,
        stop: &AtomicBool,
    ) -> Option<String> {
        hear_well(sound, "", stop, |it| {
            self.hear_clip(it, language, "", stop).ok_or(())
        })
        .ok()
    }

    fn hear_clip(
        &mut self,
        sound: &[i16],
        language: &str,
        hint: &str,
        stop: &AtomicBool,
    ) -> Option<(String, f32)> {
        let most = 12 + sound.len().max(LEAST_SAMPLES) / RATE * WORDS_A_SECOND;
        let (said, certainty) = self.hear(sound, language, hint, (LEAST_STEPS, most), stop)?;
        Some((not_twice(&said).to_owned(), certainty))
    }

    /// Every word of what was dictated, and none twice.
    pub fn write_down(&mut self, sound: &[i16], language: &str) -> Option<String> {
        let looks = (LEAST_STEPS_TO_WRITE_DOWN, MOST_WORDS);
        let never = AtomicBool::new(false);
        Some(self.hear(sound, language, "", looks, &never)?.0)
    }

    /// Looks at no fewer than so many steps, and writes no more than so many
    /// words of the model. Also how certain it was, as in `scribe.rs`.
    fn hear(
        &mut self,
        sound: &[i16],
        language: &str,
        hint: &str,
        (least_steps, most): (usize, usize),
        stop: &AtomicBool,
    ) -> Option<(String, f32)> {
        let mut sound: Vec<f32> = sound.iter().map(|it| f32::from(*it) / 32_768.0).collect();
        sound.resize(sound.len().max(LEAST_SAMPLES), 0.0);
        let steps = sound.len() * STEPS_A_SECOND / RATE + STEPS_A_SECOND;
        let steps = steps.clamp(least_steps, STEPS);
        let (language, hint) = (CString::new(language).ok()?, CString::new(hint).ok()?);
        let mut text = vec![0_u8; LONGEST_TEXT];
        let mut certainty = 0.0;
        // SAFETY: each pointer is that of a value here which outlives the
        // call, and the counts are theirs.
        let length = unsafe {
            phoenix_ear_read(
                self.0.as_ptr(),
                sound.as_ptr(),
                c_int::try_from(sound.len()).ok()?,
                language.as_ptr(),
                hint.as_ptr(),
                steps as c_int,
                most as c_int,
                stop.as_ptr(),
                text.as_mut_ptr(),
                LONGEST_TEXT as c_int,
                &raw mut certainty,
            )
        };
        text.truncate(usize::try_from(length).ok()?);
        Some((once(&String::from_utf8_lossy(&text)), certainty))
    }
}

impl Drop for Reader {
    fn drop(&mut self) {
        // SAFETY: it was opened once and nobody uses it after this.
        unsafe { phoenix_ear_close(self.0.as_ptr()) };
    }
}

/// So many words nobody says twice in a row.
const LEAST_TWICE: usize = 3;

/// It writes a short sentence a second time now and then, the last word of
/// it cut off where it had no more room.
fn not_twice(said: &str) -> &str {
    let bare = |word: &str| -> String {
        let letters = word.chars().filter(|it| it.is_alphanumeric());
        letters.flat_map(char::to_lowercase).collect()
    };
    let words: Vec<&str> = said.split_whitespace().collect();
    let again = (LEAST_TWICE..words.len()).find(|half| {
        let (first, second) = words.split_at(*half);
        let (last, whole) = second.split_last().unwrap_or((&"", &[]));
        // Most of it, or it is how a sentence goes on.
        second.len() <= first.len()
            && second.len() * 3 >= first.len() * 2
            && whole.iter().zip(first).all(|(a, b)| bare(a) == bare(b))
            && bare(first[whole.len()]).starts_with(&bare(last))
    });
    let Some(half) = again else { return said };
    let end = words[half].as_ptr() as usize - said.as_ptr() as usize;
    said[..end].trim_end()
}

/// The model goes round in circles now and then, and never comes out again:
/// of the same words, two or more, three times or more up to the end, the
/// first are what was said. The last may be half a word.
pub(crate) fn once(said: &str) -> String {
    let words: Vec<&str> = said.split_whitespace().collect();
    let circle = |from: usize| {
        let rest = &words[from..];
        (2..=rest.len() / 3).find(|round| {
            let (last, whole) = rest[*round..].split_last().unwrap_or((&"", &[]));
            whole.iter().zip(rest).all(|(it, before)| it == before)
                && rest[whole.len()].starts_with(last)
        })
    };
    let end = (0..words.len()).find_map(|from| Some(from + circle(from)?));
    once_without_spaces(&words[..end.unwrap_or(words.len())].join(" "))
}

/// So many times nobody says the same letters.
const ROUNDS: usize = 6;
const LONGEST_ROUND: usize = 20;

/// The same for a language that has no spaces between its words. The last
/// letter may have been cut in two.
fn once_without_spaces(said: &str) -> String {
    let letters: Vec<char> = said.trim_end_matches('\u{fffd}').chars().collect();
    let circle = |from: usize| {
        let rest = &letters[from..];
        (2..=LONGEST_ROUND.min(rest.len() / ROUNDS)).find(|round| {
            rest[*round..]
                .iter()
                .zip(rest)
                .all(|(it, before)| it == before)
        })
    };
    let end = (0..letters.len()).find_map(|from| Some(from + circle(from)?));
    letters[..end.unwrap_or(letters.len())].iter().collect()
}

#[cfg(test)]
mod tests {
    use super::{not_twice, once};

    #[test]
    fn a_sentence_written_twice_was_said_once() {
        for (twice, once) in [
            (
                "What's up? How you doing? What's up, how you doing?",
                "What's up? How you doing?",
            ),
            (
                "Kannst du die Aufgaben von gestern prüfen? Kannst du die Aufgaben von gestern pr",
                "Kannst du die Aufgaben von gestern prüfen?",
            ),
        ] {
            assert_eq!(not_twice(twice), once);
        }
        for said in [
            "",
            "Hayır, hayır!",
            "Dur bir dur bir",
            "Yarın hava nasıl, yarın hava güzel mi?",
            "Müziği aç, sonra müziği kapat.",
        ] {
            assert_eq!(not_twice(said), said);
        }
    }

    #[test]
    fn words_that_come_again_and_again_were_said_once() {
        assert_eq!(
            once(" Al: süt, bal. süt, bal. süt, bal. sü"),
            "Al: süt, bal."
        );
        let said = "Çok çok çok güzel, bir daha bir daha çal onu.";
        assert_eq!(once(said), said);
        // The model never comes out of its circle; whoever goes on said it.
        for said in [
            "bir iki bir iki bir iki deneme",
            "bir iki bir iki bir iki sonra dur sonra",
        ] {
            assert_eq!(once(said), said);
        }
        assert_eq!(once(" "), "");
        // Some languages have no spaces between their words.
        let circle = format!("二つ目は{}\u{fffd}", "遭遇の".repeat(40));
        assert_eq!(once(&circle), "二つ目は遭遇の");
        for said in ["ハハハハハハ、面白い", "そうそうそう", "No, no, no, no!"] {
            assert_eq!(once(said), said);
        }
    }
}
