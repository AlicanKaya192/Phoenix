//! Chinese into sound, by a model of MeloTTS: the voice for the other
//! languages does not know it. It reads sounds, and a list of its own says
//! which a word has.

use crate::said::Said;
use crate::voice::processor;
use phoenix_onnx::{Model, Runtime, Tensor};
use std::collections::HashMap;
use std::fs;
use std::io;
use std::path::Path;

const RATE: usize = 44_100;
/// The place of its voice for Chinese.
const SPEAKER: i64 = 1;
/// No word of the list is longer than so many letters of its own.
const LONGEST_WORD: usize = 8;
/// Fast talk is 0.9, and this is how it was made.
const SLOWNESS: f32 = 1.0;
const LIVELINESS: f32 = 0.6;
const LIVELINESS_OF_PACE: f32 = 0.8;

/// The numbers of the sounds of a word, and of their tones.
type Sounds = (Vec<i64>, Vec<i64>);

pub struct Chinese {
    runtime: Runtime,
    model: Model,
    words: HashMap<String, Sounds>,
    signs: HashMap<char, i64>,
}

impl Chinese {
    pub fn open(folder: &Path) -> io::Result<Self> {
        let runtime = Runtime::open(processor())?;
        let names: HashMap<String, i64> = fs::read_to_string(folder.join("tokens.txt"))?
            .lines()
            .filter_map(|line| line.rsplit_once(' '))
            .filter_map(|(name, at)| Some((name.to_owned(), at.trim().parse().ok()?)))
            .collect();
        let words = fs::read_to_string(folder.join("lexicon.txt"))?
            .lines()
            .filter_map(|line| word_of(line, &names))
            .collect();
        let signs = [',', '.', '!', '?']
            .into_iter()
            .filter_map(|sign| Some((sign, *names.get(&sign.to_string())?)))
            .collect();
        Ok(Self {
            model: runtime.load(&folder.join("model.onnx"))?,
            words,
            signs,
            runtime,
        })
    }

    /// One piece of `pieces`.
    pub fn say(&mut self, text: &str) -> io::Result<Said> {
        let (sounds, tones) = self.sounds(text);
        let mut samples = Vec::new();
        if !tones.iter().all(|it| *it == 0) {
            let (sounds, tones) = (between_blanks(&sounds), between_blanks(&tones));
            let count = [sounds.len() as i64];
            let shape = [1, count[0]];
            samples = self
                .runtime
                .run(
                    &mut self.model,
                    &[
                        (c"x", Tensor::Whole(&sounds, &shape)),
                        (c"x_lengths", Tensor::Whole(&count, &[1])),
                        (c"tones", Tensor::Whole(&tones, &shape)),
                        (c"sid", Tensor::Whole(&[SPEAKER], &[1])),
                        (c"noise_scale", Tensor::Floats(&[LIVELINESS], &[1])),
                        (c"length_scale", Tensor::Floats(&[SLOWNESS], &[1])),
                        (
                            c"noise_scale_w",
                            Tensor::Floats(&[LIVELINESS_OF_PACE], &[1]),
                        ),
                    ],
                    c"y",
                )?
                .data;
        }
        Ok(Said {
            samples,
            rate: RATE,
        })
    }

    /// The longest word that fits is the one that is meant most often.
    fn sounds(&self, text: &str) -> Sounds {
        let mut found: Sounds = Default::default();
        let mut add = |(sounds, tones): &Sounds| {
            found.0.extend(sounds);
            found.1.extend(tones);
        };
        for part in parts(text) {
            match part {
                Part::Sign(sign) => {
                    if let Some(at) = self.signs.get(&sign) {
                        add(&(vec![*at], vec![0]));
                    }
                }
                Part::Latin(word) => match self.words.get(&word) {
                    Some(sounds) => add(sounds),
                    // Said letter by letter.
                    None => word
                        .chars()
                        .filter_map(|it| self.words.get(&it.to_string()))
                        .for_each(&mut add),
                },
                Part::Own(letters) => {
                    let mut at = 0;
                    while at < letters.len() {
                        let word =
                            (1..=LONGEST_WORD.min(letters.len() - at))
                                .rev()
                                .find_map(|length| {
                                    let word: String = letters[at..at + length].iter().collect();
                                    Some((length, self.words.get(&word)?))
                                });
                        if let Some((_, sounds)) = word {
                            add(sounds);
                        }
                        at += word.map_or(1, |(length, _)| length);
                    }
                }
            }
        }
        found
    }
}

/// `打开 d a k ai 3 3 1 1`: the word, its sounds and as many tones.
fn word_of(line: &str, names: &HashMap<String, i64>) -> Option<(String, Sounds)> {
    let mut parts = line.split_whitespace();
    let word = parts.next()?.to_owned();
    let rest: Vec<&str> = parts.collect();
    let (sounds, tones) = rest.split_at(rest.len() / 2);
    let sounds: Option<Vec<i64>> = sounds.iter().map(|it| names.get(*it).copied()).collect();
    let tones: Option<Vec<i64>> = tones.iter().map(|it| it.parse().ok()).collect();
    Some((word, (sounds?, tones?)))
}

fn between_blanks(numbers: &[i64]) -> Vec<i64> {
    let mut out = vec![0; numbers.len() * 2 + 1];
    for (at, number) in numbers.iter().enumerate() {
        out[at * 2 + 1] = *number;
    }
    out
}

#[derive(Debug, PartialEq)]
enum Part {
    Own(Vec<char>),
    Latin(String),
    Sign(char),
}

fn parts(text: &str) -> Vec<Part> {
    let mut parts: Vec<Part> = Vec::new();
    let mut is_apart = true;
    for letter in text.chars() {
        let sign = match letter {
            '，' | '、' | ',' | '；' | ';' | '：' | ':' | '—' => Some(','),
            '。' | '.' | '…' | '\n' => Some('.'),
            '！' | '!' => Some('!'),
            '？' | '?' => Some('?'),
            _ => None,
        };
        if let Some(sign) = sign {
            if !matches!(parts.last(), None | Some(Part::Sign(_))) {
                parts.push(Part::Sign(sign));
            }
        } else if letter.is_ascii_alphabetic() {
            let letter = letter.to_ascii_lowercase();
            match parts.last_mut() {
                Some(Part::Latin(word)) if !is_apart => word.push(letter),
                _ => parts.push(Part::Latin(letter.to_string())),
            }
        } else if letter.is_alphabetic() {
            match parts.last_mut() {
                Some(Part::Own(word)) => word.push(letter),
                _ => parts.push(Part::Own(vec![letter])),
            }
        }
        is_apart = !letter.is_alphabetic();
    }
    if !matches!(parts.last(), None | Some(Part::Sign(_))) {
        parts.push(Part::Sign('.'));
    }
    parts
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn text_is_taken_apart_into_its_own_words_those_of_others_and_signs() {
        assert_eq!(
            parts("好的，用 Paint App 打开。！"),
            [
                Part::Own(vec!['好', '的']),
                Part::Sign(','),
                Part::Own(vec!['用']),
                Part::Latin("paint".to_owned()),
                Part::Latin("app".to_owned()),
                Part::Own(vec!['打', '开']),
                Part::Sign('.'),
            ]
        );
        assert_eq!(parts(" ，"), []);
    }

    #[test]
    fn line_of_the_list_is_a_word_its_sounds_and_their_tones() {
        let names = HashMap::from([("d", 23), ("a", 8)].map(|(name, at)| (name.to_owned(), at)));
        assert_eq!(
            word_of("大 d a 4 4", &names),
            Some(("大".to_owned(), (vec![23, 8], vec![4, 4])))
        );
        assert_eq!(word_of("大 zz a 4 4", &names), None);
        assert_eq!(between_blanks(&[1, 2]), [0, 1, 0, 2, 0]);
    }
}
