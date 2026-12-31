//! Speech into text on the graphics card: the large model whole, where the
//! processor has to make do with a coarser one, and many times as fast.

use crate::language::word_of;
use crate::made_up::is_noise;
use crate::picture::{HEIGHTS, MOMENTS, Pictures};
use crate::reader::once;
use phoenix_onnx::{Card, Model, On, Runtime, Tensor, Value};
use std::collections::HashMap;
use std::ffi::{CStr, CString};
use std::fs::File;
use std::io::{self, BufReader};
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};

// Words of the model that are no words. See its `generation_config.json`.
const END: i64 = 50_257;
const START: i64 = 50_258;

const WRITE: i64 = 50_360;
const WAS_SAID_BEFORE: i64 = 50_362;
const NO_SPEECH: usize = 50_363;
const WITHOUT_TIMES: i64 = 50_364;
/// It has no place for more, with those it is asked with.
const MOST: usize = 448;

/// What the model is told was said before. Commands are full of English names
/// between short words, and it takes the whole for English: "Paint aç, ev
/// çiz" became "Paint H&F Cheese". These set the language and how the names
/// are written: "Phoenix, saat kaç? Paint'i aç, ev çiz. Chrome'u aç.
/// Spotify'da müzik aç. Not defterini kapat."
const BEFORE_TURKISH: &[i64] = &[
    18383, 11, 23369, 23916, 30, 34865, 6, 72, 12930, 11, 1073, 1844, 590, 13, 15327, 6, 84, 12930,
    13, 29036, 1116, 64, 275, 10920, 12930, 13, 1726, 368, 828, 3812, 13816, 267, 13,
];
/// "Phoenix, what time is it? Open Paint and draw a house. Go to YouTube in
/// Chrome. Play music on Spotify."
const BEFORE_ENGLISH: &[i64] = &[
    18383, 11, 437, 565, 307, 309, 30, 7238, 34865, 293, 2642, 257, 1782, 13, 1037, 281, 3088, 294,
    15327, 13, 5506, 1318, 322, 29036, 13,
];
/// "Phoenix，播放音乐。打开计算器。现在几点？切换到 Opus。"
const BEFORE_CHINESE: &[i64] = &[
    18383, 171, 120, 234, 49993, 12744, 18034, 44365, 1543, 12467, 18937, 7422, 94, 19497, 34386,
    1543, 25040, 6336, 254, 12579, 171, 120, 253, 23632, 26075, 95, 4511, 12011, 301, 1543,
];
/// "Phoenix,": the name in its own letters, and no more of a language that is not spoken.
const BEFORE_OTHERS: &[i64] = &[18383, 11];
/// It learned from films, and writes these where nobody speaks.
const NOBODY_SAID: &[&str] = &[
    "altyazı m k",
    "çeviri ve altyazı m k",
    "altyazı",
    "izlediğiniz için teşekkürler",
    "izlediğiniz için teşekkür ederim",
    "thank you for watching",
    "thanks for watching",
];

/// What is taken for noise with more certainty than this is no speech.
const SURELY_NOISE: f32 = 0.7;
/// Signs and notes the model writes for sounds that are no speech; those it
/// was made with never to write.
const NEVER: &[usize] = &[
    1, 2, 7, 8, 9, 10, 14, 25, 26, 27, 28, 29, 31, 58, 59, 60, 61, 62, 63, 90, 91, 92, 93,
];
const LAYERS: usize = 4;

pub struct Scribe {
    runtime: Runtime,
    listens: Model,
    begins: Model,
    goes_on: Model,
    words: Vec<Vec<u8>>,
    pictures: Pictures,
    names: Names,
}

/// What the models call the things they hand on to themselves.
struct Names {
    all_given: Vec<CString>,
    all_taken: Vec<CString>,
    /// Of these, the ones that change with every word.
    changing: Vec<usize>,
}

impl Scribe {
    /// `Unsupported` without a graphics card that is up to it.
    /// `folder` is as the models are where they come from.
    pub fn open(folder: &Path) -> io::Result<Self> {
        let card = Card::good().ok_or(io::ErrorKind::Unsupported)?;
        let runtime = Runtime::open(On::Graphics(card))?;
        let words: HashMap<String, usize> =
            serde_json::from_reader(BufReader::new(File::open(folder.join("vocab.json"))?))?;
        Ok(Self {
            listens: runtime.load(&folder.join("onnx/encoder_model_fp16.onnx"))?,
            begins: runtime.load(&folder.join("onnx/decoder_model_fp16.onnx"))?,
            goes_on: runtime.load(&folder.join("onnx/decoder_with_past_model_fp16.onnx"))?,
            words: spelled(words),
            pictures: Pictures::new(),
            names: Names::new(),
            runtime,
        })
    }

    /// What was said, in no more than `most` words of the model; what it had
    /// until then when `stop` says that nobody wants to know any more. An
    /// error is the card's, and it will not get better by asking again.
    pub fn read(
        &mut self,
        sound: &[i16],
        language: &str,
        most: usize,
        stop: &AtomicBool,
    ) -> io::Result<String> {
        let before = match language {
            "tr" => BEFORE_TURKISH,
            "en" => BEFORE_ENGLISH,
            "zh" => BEFORE_CHINESE,
            _ => BEFORE_OTHERS,
        };
        Ok(self.hear(sound, language, before, most, stop)?.0)
    }

    /// Every word of what was dictated.
    pub fn write_down(&mut self, sound: &[i16], language: &str) -> io::Result<String> {
        let never = AtomicBool::new(false);
        let (said, certainty) = self.hear(sound, language, &[], MOST, &never)?;
        Ok(if is_noise(&said, certainty) {
            String::new()
        } else {
            said
        })
    }

    /// Also how certain the model was: the mean logarithm of how likely each
    /// word was.
    fn hear(
        &mut self,
        sound: &[i16],
        language: &str,
        before: &[i64],
        most: usize,
        stop: &AtomicBool,
    ) -> io::Result<(String, f32)> {
        let sound: Vec<f32> = sound.iter().map(|it| f32::from(*it) / 32_768.0).collect();
        let picture = self.pictures.of(&sound);
        let shape = [1, HEIGHTS as i64, MOMENTS as i64];
        let heard = self.runtime.run_keeping(
            &mut self.listens,
            &[(c"input_features", Tensor::Floats(&picture, &shape))],
            &[c"last_hidden_state"],
            0,
        )?;
        let language = word_of(language).ok_or(io::ErrorKind::InvalidInput)?;
        let mut asked = Vec::new();
        if !before.is_empty() {
            asked.push(WAS_SAID_BEFORE);
            asked.extend_from_slice(before);
        }
        let start = asked.len();
        asked.extend([START, language, WRITE, WITHOUT_TIMES]);
        let most = most.min(MOST - asked.len());
        let outputs = with_logits(&self.names.all_given);
        let mut known = self.runtime.run_keeping(
            &mut self.begins,
            &[
                (
                    c"input_ids",
                    Tensor::Whole(&asked, &[1, asked.len() as i64]),
                ),
                (c"encoder_hidden_states", Tensor::Given(&heard[0])),
            ],
            &outputs,
            1,
        )?;
        let likely = self.runtime.floats(&known.remove(0))?.data;
        let rows: Vec<&[f32]> = likely.chunks(likely.len() / asked.len()).collect();
        if share(rows[start], NO_SPEECH) > SURELY_NOISE {
            return Ok((String::new(), 0.0));
        }
        let first = rows[asked.len() - 1];
        let mut next = best(first, true);
        let mut certainty = share(first, next as usize).ln();
        let mut said = Vec::new();
        while next != END && said.len() < most && !stop.load(Ordering::Relaxed) {
            said.push(next);
            let likely = self.next(next, &mut known)?;
            next = best(&likely, false);
            certainty += share(&likely, next as usize).ln();
        }
        certainty /= (said.len() + 1) as f32;
        let text: Vec<u8> = said
            .iter()
            .filter_map(|it| self.words.get(*it as usize))
            .flatten()
            .copied()
            .collect();
        let text = once(&String::from_utf8_lossy(&text));
        Ok(if is_made_up(&text) {
            (String::new(), 0.0)
        } else {
            (text, certainty)
        })
    }

    /// How likely each word is after that one.
    fn next(&mut self, word: i64, known: &mut [Value]) -> io::Result<Vec<f32>> {
        let word = [word];
        let mut inputs = vec![(c"input_ids", Tensor::Whole(&word, &[1, 1]))];
        for (name, value) in self.names.all_taken.iter().zip(&*known) {
            inputs.push((name.as_c_str(), Tensor::Given(value)));
        }
        let Names {
            all_given,
            changing,
            ..
        } = &self.names;
        let outputs = with_logits(changing.iter().map(|at| &all_given[*at]));
        let mut new = self
            .runtime
            .run_for(&mut self.goes_on, &inputs, &outputs)?
            .into_iter();
        let likely = new.next().ok_or(io::ErrorKind::InvalidData)?;
        for (at, value) in changing.iter().zip(new) {
            known[*at] = value;
        }
        Ok(self.runtime.floats(&likely)?.data)
    }
}

impl Names {
    fn new() -> Self {
        let mut names = Self {
            all_given: Vec::new(),
            all_taken: Vec::new(),
            changing: Vec::new(),
        };
        for layer in 0..LAYERS {
            for of in ["decoder", "encoder"] {
                for what in ["key", "value"] {
                    if of == "decoder" {
                        names.changing.push(names.all_given.len());
                    }
                    let name = |list| {
                        CString::new(format!("{list}.{layer}.{of}.{what}")).unwrap_or_default()
                    };
                    names.all_given.push(name("present"));
                    names.all_taken.push(name("past_key_values"));
                }
            }
        }
        names
    }
}

fn with_logits<'a>(names: impl IntoIterator<Item = &'a CString>) -> Vec<&'a CStr> {
    let names = names.into_iter().map(CString::as_c_str);
    [c"logits"].into_iter().chain(names).collect()
}

fn is_made_up(text: &str) -> bool {
    let words = text
        .split(|it: char| !it.is_alphanumeric())
        .filter(|word| !word.is_empty());
    let text = words.collect::<Vec<_>>().join(" ").to_lowercase();
    NOBODY_SAID.contains(&text.as_str())
}

/// The likeliest word, of those that are any. The first is neither nothing
/// nor a space.
fn best(likely: &[f32], is_first: bool) -> i64 {
    const SPACE: usize = 220;
    let end = END as usize;
    let allowed =
        |at: usize| !NEVER.contains(&at) && at <= end && !(is_first && (at == SPACE || at == end));
    likely
        .iter()
        .enumerate()
        .filter(|(at, _)| allowed(*at))
        .max_by(|(_, a), (_, b)| a.total_cmp(b))
        .map_or(END, |(at, _)| at as i64)
}

/// How likely that one is, of a whole.
fn share(likely: &[f32], of: usize) -> f32 {
    let highest = likely.iter().copied().fold(f32::NEG_INFINITY, f32::max);
    let all: f32 = likely.iter().map(|it| (it - highest).exp()).sum();
    likely.get(of).map_or(0.0, |it| (it - highest).exp() / all)
}

/// What each word is written with. The file shows every byte as a letter one
/// can see, so those that have none stand for another there.
fn spelled(words: HashMap<String, usize>) -> Vec<Vec<u8>> {
    let is_seen = |byte: &u8| matches!(byte, b'!'..=b'~' | 0xa1..=0xac | 0xae..=0xff);
    let mut letters: HashMap<char, u8> = (0..=255_u8)
        .filter(is_seen)
        .map(|it| (char::from(it), it))
        .collect();
    let others = (0..=255_u8).filter(|it| !is_seen(it));
    letters.extend(others.zip('\u{100}'..).map(|(byte, letter)| (letter, byte)));
    let mut spelled = vec![Vec::new(); words.values().max().map_or(0, |last| last + 1)];
    for (word, at) in words {
        spelled[at] = word
            .chars()
            .filter_map(|it| letters.get(&it).copied())
            .collect();
    }
    spelled
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn words_of_the_file_are_read_as_they_are_written() {
        let words = [("\u{120}ev", 1), ("\u{c4}\u{b1}", 0), ("a", 2)];
        let words = words.map(|(word, at)| (word.to_owned(), at)).into();
        assert_eq!(
            spelled(words),
            ["ı".as_bytes(), b" ev".as_slice(), b"a".as_slice()]
        );
    }

    #[test]
    fn what_the_model_writes_into_silence_was_not_said() {
        for made_up in [
            "Çeviri ve Altyazı M.K.",
            " Altyazı M.K.",
            "Thank you for watching!",
        ] {
            assert!(is_made_up(made_up), "{made_up}");
        }
        for said in ["Altyazı M.K. ne demek?", "Teşekkürler.", ""] {
            assert!(!is_made_up(said), "{said}");
        }
    }

    #[test]
    fn best_word_is_one_that_may_be_written() {
        let mut likely = vec![0.0; 51_866];
        (likely[7], likely[400], likely[50_300]) = (9.0, 5.0, 8.0);
        assert_eq!(best(&likely, false), 400);
        likely[END as usize] = 6.0;
        assert_eq!(best(&likely, false), END);
        assert_eq!(best(&likely, true), 400);
        assert!(share(&[0.0, 0.0], 1) > 0.49);
    }
}
