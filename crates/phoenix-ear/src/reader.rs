//! Speech into text, by whisper.cpp, on this computer.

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
/// It hears nothing in less than a second.
const LEAST_SAMPLES: usize = RATE + RATE / 10;
const LONGEST_TEXT: usize = 8 * 1024;
/// More hold each other up: measured best at 8 on 24.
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
        stop: *const bool,
        text: *mut u8,
        room: c_int,
    ) -> c_int;
}

pub struct Reader(NonNull<c_void>);

// SAFETY: what it points to belongs to no thread, and `&mut` keeps two from
// using it at once.
unsafe impl Send for Reader {}

impl Reader {
    pub fn open(model: &Path) -> io::Result<Self> {
        if !std::arch::is_x86_feature_detected!("avx2") {
            return Err(io::Error::new(
                io::ErrorKind::Unsupported,
                "this processor is too old",
            ));
        }
        let path = CString::new(model.to_str().ok_or(io::ErrorKind::InvalidInput)?)?;
        let threads = thread::available_parallelism().map_or(4, |all| all.get() / 3);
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
        let mut sound: Vec<f32> = sound.iter().map(|it| f32::from(*it) / 32_768.0).collect();
        sound.resize(sound.len().max(LEAST_SAMPLES), 0.0);
        let steps = sound.len() * STEPS_A_SECOND / RATE + STEPS_A_SECOND;
        let steps = steps.clamp(LEAST_STEPS, STEPS);
        let (language, hint) = (CString::new(language).ok()?, CString::new(hint).ok()?);
        let mut text = vec![0_u8; LONGEST_TEXT];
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
                stop.as_ptr(),
                text.as_mut_ptr(),
                LONGEST_TEXT as c_int,
            )
        };
        text.truncate(usize::try_from(length).ok()?);
        Some(once(&String::from_utf8_lossy(&text)))
    }
}

impl Drop for Reader {
    fn drop(&mut self) {
        // SAFETY: it was opened once and nobody uses it after this.
        unsafe { phoenix_ear_close(self.0.as_ptr()) };
    }
}

/// The model goes round in circles now and then: of the same words, two or
/// more, three times in a row, the first are what was said.
pub(crate) fn once(said: &str) -> String {
    let words: Vec<&str> = said.split_whitespace().collect();
    let circle = |from: usize| {
        (2..=(words.len() - from) / 3).find(|round| {
            let it = &words[from..from + round * 3];
            it[..*round] == it[*round..round * 2] && it[..*round] == it[round * 2..]
        })
    };
    let end = (0..words.len()).find_map(|from| Some(from + circle(from)?));
    words[..end.unwrap_or(words.len())].join(" ")
}

#[cfg(test)]
mod tests {
    use super::once;

    #[test]
    fn words_that_come_again_and_again_were_said_once() {
        assert_eq!(
            once(" Al: süt, bal. süt, bal. süt, bal. sü"),
            "Al: süt, bal."
        );
        let said = "Çok çok çok güzel, bir daha bir daha çal onu.";
        assert_eq!(once(said), said);
        assert_eq!(once(" "), "");
    }
}
