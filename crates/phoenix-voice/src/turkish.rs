//! Turkish into sound, by the models of EMA Lightning. It knows no other
//! language, and says this one sooner and more like a person than the other
//! voice does.

use crate::names::as_said_in_turkish;
use crate::noise::Noise;
use crate::said::Said;
use crate::timeline::Timeline;
use crate::voice::{apart, processor};
use phoenix_onnx::{Floats, Model, Runtime, Tensor};
use std::io;
use std::path::Path;

const RATE: usize = 48_000;
/// The letters the models know, in their order; two places before them stand
/// for none and for an unknown one.
const LETTERS: &str = " !\"%&'(),-./:;?abcdefghijklmnopqrstuvwxyzçöüğış";
const BEFORE_LETTERS: usize = 2;
/// Numbers for each moment, and samples of what is heard then.
const DEPTH: usize = 64;
const SAMPLES: usize = 1920;
/// Fixed when the models were made.
const STEPS: usize = 4;
/// Made at once, in moments, with so many more on both sides: a longer sound
/// takes more memory, and one cut bare is heard to be cut.
const WINDOW: usize = 100;
const AROUND: usize = 8;

pub struct Turkish {
    runtime: Runtime,
    reader: Model,
    painter: Model,
    speaker: Model,
    noise: Noise,
}

impl Turkish {
    pub fn open(folder: &Path) -> io::Result<Self> {
        // It is fast enough without the graphics card.
        let runtime = Runtime::open(processor())?;
        Ok(Self {
            reader: runtime.load(&folder.join("text.onnx"))?,
            painter: runtime.load(&folder.join("sound.onnx"))?,
            speaker: runtime.load(&folder.join("decoder.onnx"))?,
            noise: Noise::new(),
            runtime,
        })
    }

    /// One piece of `pieces`.
    pub fn say(&mut self, text: &str) -> io::Result<Said> {
        let text: Vec<char> = known(&as_said_in_turkish(text)).chars().collect();
        let mut samples = Vec::new();
        if text.iter().any(|it| it.is_alphabetic()) {
            let picture = self.picture(&text)?;
            let moments = picture.data.len() / DEPTH;
            for from in (0..moments).step_by(WINDOW) {
                let to = moments.min(from + WINDOW);
                samples.extend(self.sound(&picture.data, from, to)?);
            }
        }
        Ok(Said {
            samples,
            rate: RATE,
        })
    }

    fn picture(&mut self, text: &[char]) -> io::Result<Floats> {
        let place = |letter: &char| LETTERS.chars().position(|it| it == *letter);
        let ids: Vec<i64> = text
            .iter()
            .filter_map(place)
            .map(|at| (at + BEFORE_LETTERS) as i64)
            .collect();
        let letters = [1, ids.len() as i64];
        let read = self.runtime.run_for(
            &mut self.reader,
            &[(c"ids", Tensor::Whole(&ids, &letters))],
            &[c"h", c"dur"],
        )?;
        let lengths = self.runtime.floats(&read[1])?;
        let line = Timeline::of(text, &lengths.data);
        let count = line.words_of_moments.len();
        let moments = [1, count as i64];
        let noise = self.noise.take(STEPS * count * DEPTH);
        let noise_shape = [1, STEPS as i64, count as i64, DEPTH as i64];
        self.runtime.run(
            &mut self.painter,
            &[
                (c"h", Tensor::Given(&read[0])),
                (c"cg", Tensor::Floats(&line.places_of_letters, &letters)),
                (c"fg", Tensor::Floats(&line.places_of_moments, &moments)),
                (c"cw", Tensor::Whole(&line.words_of_letters, &letters)),
                (c"fw", Tensor::Whole(&line.words_of_moments, &moments)),
                (c"noise", Tensor::Floats(&noise, &noise_shape)),
            ],
            c"latents",
        )
    }

    /// What is heard between those two moments.
    fn sound(&mut self, picture: &[f32], from: usize, to: usize) -> io::Result<Vec<f32>> {
        let first = from.saturating_sub(AROUND);
        let last = (picture.len() / DEPTH).min(to + AROUND);
        let rows = &picture[first * DEPTH..last * DEPTH];
        let turned: Vec<f32> = (0..DEPTH)
            .flat_map(|row| rows.iter().skip(row).step_by(DEPTH).copied())
            .collect();
        let shape = [1, DEPTH as i64, (last - first) as i64];
        let input = [(c"z", Tensor::Floats(&turned, &shape))];
        let sound = self.runtime.run(&mut self.speaker, &input, c"audio")?.data;
        sound
            .get((from - first) * SAMPLES..(to - first) * SAMPLES)
            .map(<[f32]>::to_vec)
            .ok_or_else(|| io::ErrorKind::InvalidData.into())
    }
}

/// The text in letters the models know, with an end.
fn known(text: &str) -> String {
    let mut out = String::new();
    for letter in text.chars() {
        let letter = match letter {
            'I' => 'ı',
            'İ' => 'i',
            '’' | '‘' => '\'',
            '“' | '”' | '„' | '«' | '»' => '"',
            '–' | '—' => '-',
            '…' => '.',
            other => other.to_lowercase().next().unwrap_or(' '),
        };
        let letter = if LETTERS.contains(letter) {
            letter
        } else {
            // "â" without its mark.
            let bare = apart(&letter.to_string()).chars().next();
            bare.filter(|it| LETTERS.contains(*it)).unwrap_or(' ')
        };
        out.push(letter);
    }
    let mut out = out.split_whitespace().collect::<Vec<_>>().join(" ");
    if !out
        .trim_end_matches(['"', '\'', ')'])
        .ends_with(['.', '!', '?'])
    {
        out.truncate(out.trim_end_matches([',', ';', ':', '-', ' ']).len());
        out.push('.');
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn text_is_in_the_letters_the_models_know_and_ends() {
        for (text, letters) in [
            ("IŞIK İyi", "ışık iyi."),
            ("Kâğıt, “hâlâ” burada…", "kağıt, \"hala\" burada."),
            ("Oldu mu?", "oldu mu?"),
            ("Şöyle:", "şöyle."),
            ("(Bitti.)", "(bitti.)"),
            ("a 你 b", "a b."),
        ] {
            assert_eq!(known(text), letters);
        }
    }
}
