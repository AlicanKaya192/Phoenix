//! Text into sound, by the models of Supertonic 3. How they are used follows
//! its own example (`rust/src/helper.rs`, MIT, see `THIRD_PARTY_NOTICES.md`).

use phoenix_onnx::{Card, Floats, Model, On, Runtime, Tensor};
use serde::Deserialize;
use serde::de::DeserializeOwned;
use std::fs::File;
use std::io::{self, BufReader};
use std::path::{Path, PathBuf};
use std::thread;
use windows_sys::Win32::Globalization::{NormalizationKD, NormalizeString};

/// Samples a second of what comes out.
pub const RATE: usize = 44_100;
/// The models work on so many samples at a time.
const STEP: usize = 512 * 6;
const DEPTH: usize = 24 * 6;
const MOST_THREADS: usize = 8;

#[derive(Deserialize)]
struct Style {
    style_ttl: Part,
    style_dp: Part,
}

#[derive(Deserialize)]
struct Part {
    data: Vec<Vec<Vec<f32>>>,
    dims: Vec<i64>,
}

impl Part {
    fn flat(self) -> Floats {
        Floats {
            data: self.data.into_iter().flatten().flatten().collect(),
            shape: self.dims,
        }
    }
}

pub struct Voice {
    runtime: Runtime,
    length: Model,
    reader: Model,
    sounds: Sounds,
    folder: PathBuf,
    letters: Vec<i64>,
    manner: Floats,
    pace: Floats,
    noise: Noise,
}

/// The part that takes long. On the graphics card it takes half as long; the
/// others do not run there.
struct Sounds {
    runtime: Runtime,
    painter: Model,
    speaker: Model,
    is_on_card: bool,
}

impl Sounds {
    fn open(folder: &Path, card: Option<Card>) -> io::Result<Self> {
        let runtime = Runtime::open(card.map_or_else(processor, On::Graphics))?;
        Ok(Self {
            painter: runtime.load(&folder.join("vector_estimator.onnx"))?,
            speaker: runtime.load(&folder.join("vocoder.onnx"))?,
            is_on_card: card.is_some(),
            runtime,
        })
    }
}

fn processor() -> On {
    let threads = thread::available_parallelism().map_or(4, |all| all.get() / 3);
    On::Processor(threads.clamp(2, MOST_THREADS))
}

impl Voice {
    /// `folder` holds the models, `style` is whose voice it is.
    pub fn open(folder: &Path, style: &Path) -> io::Result<Self> {
        let runtime = Runtime::open(processor())?;
        let sounds = Sounds::open(folder, Card::good()).or_else(|_| Sounds::open(folder, None))?;
        let style: Style = json(style)?;
        Ok(Self {
            length: runtime.load(&folder.join("duration_predictor.onnx"))?,
            reader: runtime.load(&folder.join("text_encoder.onnx"))?,
            sounds,
            folder: folder.to_owned(),
            letters: json(&folder.join("unicode_indexer.json"))?,
            manner: style.style_ttl.flat(),
            pace: style.style_dp.flat(),
            noise: Noise(0x9e37_79b9_7f4a_7c15),
            runtime,
        })
    }

    /// Gets everything ready for the first word.
    pub fn warm(&mut self) {
        // Without it, that one only takes longer.
        let _ = self.say("Phoenix", "en", 1, 1.0);
    }

    /// One piece of `pieces`. More `steps` sound better and take longer.
    pub fn say(
        &mut self,
        text: &str,
        language: &str,
        steps: usize,
        speed: f32,
    ) -> io::Result<Vec<f32>> {
        let ids = self.ids(&format!("<{language}>{}</{language}>", spoken(text)));
        let ids_shape = [1, ids.len() as i64];
        let ids_mask = vec![1.0; ids.len()];
        let mask_shape = [1, 1, ids.len() as i64];
        let seconds = self.runtime.run(
            &mut self.length,
            &[
                (c"text_ids", Tensor::Whole(&ids, &ids_shape)),
                (c"style_dp", floats(&self.pace)),
                (c"text_mask", Tensor::Floats(&ids_mask, &mask_shape)),
            ],
            c"duration",
        )?;
        let samples = (seconds.data.first().copied().unwrap_or(0.0) / speed * RATE as f32) as usize;
        if samples == 0 {
            return Ok(Vec::new());
        }
        let meant = self.runtime.run(
            &mut self.reader,
            &[
                (c"text_ids", Tensor::Whole(&ids, &ids_shape)),
                (c"style_ttl", floats(&self.manner)),
                (c"text_mask", Tensor::Floats(&ids_mask, &mask_shape)),
            ],
            c"text_emb",
        )?;
        let mut sound = match self.sound(&meant, ids.len(), samples.div_ceil(STEP), steps) {
            // Another program may have taken the card, or it was reset.
            Err(_) if self.sounds.is_on_card => {
                self.sounds = Sounds::open(&self.folder, None)?;
                self.sound(&meant, ids.len(), samples.div_ceil(STEP), steps)
            }
            sound => sound,
        }?;
        sound.truncate(samples);
        Ok(sound)
    }

    /// `length` steps of sound for a text of so many letters.
    fn sound(
        &mut self,
        meant: &Floats,
        letters: usize,
        length: usize,
        steps: usize,
    ) -> io::Result<Vec<f32>> {
        let ids_mask = vec![1.0; letters];
        let mask_shape = [1, 1, letters as i64];
        let mut picture = Floats {
            data: (0..DEPTH * length).map(|_| self.noise.next()).collect(),
            shape: vec![1, DEPTH as i64, length as i64],
        };
        let whole = vec![1.0; length];
        let whole_shape = [1, 1, length as i64];
        for step in 0..steps {
            picture = self.sounds.runtime.run(
                &mut self.sounds.painter,
                &[
                    (c"noisy_latent", floats(&picture)),
                    (c"text_emb", floats(meant)),
                    (c"style_ttl", floats(&self.manner)),
                    (c"latent_mask", Tensor::Floats(&whole, &whole_shape)),
                    (c"text_mask", Tensor::Floats(&ids_mask, &mask_shape)),
                    (c"current_step", Tensor::Floats(&[step as f32], &[1])),
                    (c"total_step", Tensor::Floats(&[steps as f32], &[1])),
                ],
                c"denoised_latent",
            )?;
        }
        let latent = [(c"latent", floats(&picture))];
        let sounds = &mut self.sounds;
        let sound = sounds
            .runtime
            .run(&mut sounds.speaker, &latent, c"wav_tts")?;
        Ok(sound.data)
    }

    fn ids(&self, text: &str) -> Vec<i64> {
        let known = |letter: char| self.letters.get(letter as usize).copied().unwrap_or(-1);
        text.chars().map(known).filter(|it| *it >= 0).collect()
    }
}

fn floats(it: &Floats) -> Tensor<'_> {
    Tensor::Floats(&it.data, &it.shape)
}

fn json<T: DeserializeOwned>(file: &Path) -> io::Result<T> {
    Ok(serde_json::from_reader(BufReader::new(File::open(file)?))?)
}

/// As the models know it: letters apart from their marks.
fn spoken(text: &str) -> String {
    let text = apart(text);
    let mut text = text.trim().to_owned();
    if !text.ends_with(|it: char| it.is_ascii_punctuation() || it == '…') {
        text.push('.');
    }
    text
}

fn apart(text: &str) -> String {
    let wide: Vec<u16> = text.encode_utf16().collect();
    let Ok(length) = i32::try_from(wide.len()) else {
        return text.to_owned();
    };
    // No letter comes apart into more than eighteen.
    let mut out = vec![0_u16; wide.len() * 18 + 1];
    // SAFETY: both places are ours and as long as is said.
    #[allow(unsafe_code)]
    let written = unsafe {
        NormalizeString(
            NormalizationKD,
            wide.as_ptr(),
            length,
            out.as_mut_ptr(),
            i32::try_from(out.len()).unwrap_or(i32::MAX),
        )
    };
    match usize::try_from(written) {
        Ok(written) if written > 0 => String::from_utf16_lossy(&out[..written]),
        _ => text.to_owned(),
    }
}

/// What the models paint over. It need not be secret, only even.
struct Noise(u64);

impl Noise {
    fn even(&mut self) -> f32 {
        self.0 = self.0.wrapping_add(0x9e37_79b9_7f4a_7c15);
        let mut it = self.0;
        it = (it ^ (it >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
        it = (it ^ (it >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
        it ^= it >> 31;
        ((it >> 40) as f32 + 0.5) / (1_u64 << 24) as f32
    }

    /// Of the bell curve around zero.
    fn next(&mut self) -> f32 {
        let (far, turn) = (self.even(), self.even());
        (-2.0 * far.ln()).sqrt() * (std::f32::consts::TAU * turn).cos()
    }
}
