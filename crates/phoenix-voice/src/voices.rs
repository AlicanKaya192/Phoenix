//! Who says what: Turkish may have a voice of its own, Chinese has to have
//! one, and the other one says the rest.

use crate::chinese::Chinese;
use crate::said::Said;
use crate::text::LONGEST;
use crate::turkish::Turkish;
use crate::voice::{RATE, Voice};
use std::io;
use std::path::{Path, PathBuf};

/// More sounds no clearer and takes longer.
const STEPS: usize = 8;
const SPEED: f32 = 1.05;
/// It was made with sentences of ten seconds.
const LONGEST_IN_TURKISH: usize = 180;

pub struct Voices {
    turkish: Option<Turkish>,
    /// Not there until it is asked for either.
    chinese: Option<Chinese>,
    /// Half a gigabyte, so it is there only once something is to be said
    /// that the Turkish one cannot.
    other: Option<Voice>,
    folder: PathBuf,
    style: PathBuf,
}

impl Voices {
    /// `folder` holds the models of the voice for every language, `style` is
    /// whose voice it is, and `turkish` holds those of the Turkish one.
    /// Without that the other says Turkish too.
    pub fn open(folder: &Path, style: &Path, turkish: Option<&Path>) -> io::Result<Self> {
        let mut voices = Self {
            turkish: turkish.map(Turkish::open).transpose()?,
            chinese: None,
            other: None,
            folder: folder.to_owned(),
            style: style.to_owned(),
        };
        if voices.turkish.is_none() {
            voices.other()?;
        }
        Ok(voices)
    }

    /// Gets everything ready for the first word.
    pub fn warm(&mut self) {
        // Without it, that one only takes longer.
        let _ = match &mut self.turkish {
            Some(turkish) => turkish.say("Phoenix").map(drop),
            None => self.other().map(Voice::warm),
        };
    }

    /// Whether that language can be said. It may take a moment to find out.
    pub fn knows(&mut self, language: &str) -> bool {
        match language {
            "zh" => self.chinese().is_ok(),
            _ => self.is_turkish(language) || self.other().is_ok(),
        }
    }

    /// So long a piece may be.
    pub fn longest(&self, language: &str) -> usize {
        if self.is_turkish(language) {
            LONGEST_IN_TURKISH
        } else {
            LONGEST
        }
    }

    /// One piece of `pieces`.
    pub fn say(&mut self, text: &str, language: &str) -> io::Result<Said> {
        if language == "tr"
            && let Some(turkish) = &mut self.turkish
        {
            return turkish.say(text);
        }
        if language == "zh" {
            return self.chinese()?.say(text);
        }
        Ok(Said {
            samples: self.other()?.say(text, language, STEPS, SPEED)?,
            rate: RATE,
        })
    }

    fn is_turkish(&self, language: &str) -> bool {
        language == "tr" && self.turkish.is_some()
    }

    /// Beside the folder of the others; the user has it fetched for itself.
    fn chinese(&mut self) -> io::Result<&mut Chinese> {
        let voice = match self.chinese.take() {
            Some(voice) => voice,
            None => Chinese::open(&self.folder.with_file_name("chinese"))?,
        };
        Ok(self.chinese.insert(voice))
    }

    fn other(&mut self) -> io::Result<&mut Voice> {
        let voice = match self.other.take() {
            Some(voice) => voice,
            None => Voice::open(&self.folder, &self.style)?,
        };
        Ok(self.other.insert(voice))
    }
}
