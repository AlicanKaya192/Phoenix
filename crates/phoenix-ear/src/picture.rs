//! What the large model sees of the sound: how loud each height of it is, a
//! hundred times a second. Whisper was taught with exactly this, so every
//! number here is its own.

use crate::reader::RATE;
use std::f64::consts::TAU;

/// The model always looks at thirty seconds.
pub const MOMENTS: usize = 3_000;
pub const HEIGHTS: usize = 128;
const WINDOW: usize = 400;
const HOP: usize = 160;
const TONES: usize = WINDOW / 2 + 1;
/// Quieter than the loudest by more than this is silence.
const DEPTH: f32 = 8.0;

pub struct Pictures {
    window: Vec<f32>,
    /// One turn of a wave, in steps of the window.
    wave: Vec<(f32, f32)>,
    /// For each height, the first tone it hears and how much of each.
    ears: Vec<(usize, Vec<f32>)>,
}

impl Pictures {
    pub fn new() -> Self {
        let turn = |at: usize| TAU * at as f64 / WINDOW as f64;
        Self {
            window: (0..WINDOW)
                .map(|at| (0.5 - 0.5 * turn(at).cos()) as f32)
                .collect(),
            wave: (0..WINDOW)
                .map(|at| (turn(at).cos() as f32, turn(at).sin() as f32))
                .collect(),
            ears: ears(),
        }
    }

    /// `HEIGHTS` rows of `MOMENTS`; what is longer is cut.
    pub fn of(&self, sound: &[f32]) -> Vec<f32> {
        let sound = &sound[..sound.len().min(MOMENTS * HOP)];
        let mut picture = vec![-10.0_f32; HEIGHTS * MOMENTS];
        // Later than this there is only silence.
        let moments = (sound.len() + WINDOW / 2).div_ceil(HOP).min(MOMENTS);
        let mut heard = [0.0; WINDOW];
        for moment in 0..moments {
            for (at, (heard, window)) in heard.iter_mut().zip(&self.window).enumerate() {
                // Before the start it is as after it, seen in a mirror.
                let at = (moment * HOP + at).abs_diff(WINDOW / 2);
                *heard = sound.get(at).copied().unwrap_or(0.0) * window;
            }
            let tones = self.tones(&heard);
            for (height, (first, ear)) in self.ears.iter().enumerate() {
                let loud: f32 = ear.iter().zip(&tones[*first..]).map(|(a, b)| a * b).sum();
                picture[height * MOMENTS + moment] = loud.max(1e-10).log10();
            }
        }
        let loudest = picture.iter().copied().fold(f32::NEG_INFINITY, f32::max);
        for it in &mut picture {
            *it = (it.max(loudest - DEPTH) + 4.0) / 4.0;
        }
        picture
    }

    /// How strong each tone is. The window is short enough to do it plainly.
    fn tones(&self, heard: &[f32; WINDOW]) -> [f32; TONES] {
        // Both halves of a wave see the same, but for the sign.
        let mut same = [0.0; TONES];
        let mut other = [0.0; TONES];
        (same[0], same[TONES - 1]) = (heard[0], heard[TONES - 1]);
        for at in 1..TONES - 1 {
            same[at] = heard[at] + heard[WINDOW - at];
            other[at] = heard[at] - heard[WINDOW - at];
        }
        std::array::from_fn(|tone| {
            let (mut along, mut across, mut turn) = (0.0, 0.0, 0);
            for at in 0..TONES {
                let (cos, sin) = self.wave[turn];
                along += same[at] * cos;
                across += other[at] * sin;
                turn += tone;
                if turn >= WINDOW {
                    turn -= WINDOW;
                }
            }
            along * along + across * across
        })
    }
}

/// People tell low tones apart better than high ones, and so do these.
fn ears() -> Vec<(usize, Vec<f32>)> {
    const STRAIGHT_TO: f64 = 1_000.0;
    const STEP: f64 = 200.0 / 3.0;
    let bend = 6.4_f64.ln() / 27.0;
    let height = |hertz: f64| {
        if hertz < STRAIGHT_TO {
            hertz / STEP
        } else {
            STRAIGHT_TO / STEP + (hertz / STRAIGHT_TO).ln() / bend
        }
    };
    let hertz = |height: f64| {
        if height < STRAIGHT_TO / STEP {
            height * STEP
        } else {
            STRAIGHT_TO * ((height - STRAIGHT_TO / STEP) * bend).exp()
        }
    };
    let highest = height(RATE as f64 / 2.0);
    let edge = |at: usize| hertz(highest * at as f64 / (HEIGHTS + 1) as f64);
    let tone = |at: usize| (at * RATE) as f64 / WINDOW as f64;
    (0..HEIGHTS)
        .map(|at| {
            let (low, middle, high) = (edge(at), edge(at + 1), edge(at + 2));
            let hears = |at: usize| {
                let up = (tone(at) - low) / (middle - low);
                let down = (high - tone(at)) / (high - middle);
                (up.min(down) * 2.0 / (high - low)) as f32
            };
            let first = (0..TONES).find(|at| hears(*at) > 0.0).unwrap_or(0);
            let ear = (first..TONES).map(hears).take_while(|it| *it > 0.0);
            (first, ear.collect())
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn loudest_height(hertz: f32) -> usize {
        let sound: Vec<f32> = (0..RATE)
            .map(|at| (std::f32::consts::TAU * hertz * at as f32 / RATE as f32).sin())
            .collect();
        let picture = Pictures::new().of(&sound);
        let at = |height: usize| picture[height * MOMENTS + 50];
        (0..HEIGHTS)
            .max_by(|a, b| at(*a).total_cmp(&at(*b)))
            .expect("there are some")
    }

    #[test]
    fn higher_tones_stand_higher_and_every_second_has_its_place() {
        // Worked out by hand: 45.245 mel over 129 steps, 1 000 Hz is the
        // fifteenth of them.
        assert!((41..=42).contains(&loudest_height(1_000.0)));
        assert!(loudest_height(300.0) < loudest_height(600.0));
        assert!(loudest_height(2_000.0) < loudest_height(4_000.0));

        let mut sound = vec![0.0; RATE * 2];
        sound[RATE] = 1.0;
        let picture = Pictures::new().of(&sound);
        let loud = |moment: usize| picture[60 * MOMENTS + moment];
        assert!(loud(100) > loud(97) && loud(100) > loud(103));
        assert_eq!(loud(2_500), loud(20));
    }

    #[test]
    fn silence_and_sound_without_an_end_are_pictures_too() {
        let pictures = Pictures::new();
        for sound in [vec![], vec![0.0; 10], vec![0.5; RATE * 40]] {
            let picture = pictures.of(&sound);
            assert_eq!(picture.len(), HEIGHTS * MOMENTS);
            assert!(picture.iter().all(|it| it.is_finite()));
        }
    }
}
