//! Takes out of the microphone what the computer plays itself: a film that
//! runs, or Phoenix's own voice. Else a sentence of the film is taken for
//! what the user wants.
//!
//! How the room changes the sound on its way is learned all the time, tone by
//! tone, and only as far as nobody else speaks: a Kalman filter for each
//! (Enzner and Vary, "Frequency-domain adaptive Kalman filter for acoustic
//! echo control", 2006).

use std::collections::VecDeque;
use std::f32::consts::TAU;
use std::ops::{Add, Mul, Sub};

/// Samples that are worked on together, and twice as many are looked at.
const STEP: usize = 256;
const WHOLE: usize = STEP * 2;
const TONES: usize = STEP + 1;
/// The sound is heard again for a quarter of a second at most.
const PARTS: usize = 16;
/// How much of what was learned still holds a step later.
const HOLDS: f32 = 0.999;
/// How fast it is noticed that somebody else speaks.
const NOTICES: f32 = 0.6;
const FULL: f32 = 32_768.0;
const TINY: f32 = 1e-10;
/// What is played more quietly is not heard again.
const PLAYED: f32 = 1e-9;

#[derive(Debug, Clone, Copy, Default, PartialEq)]
struct Wave {
    along: f32,
    across: f32,
}

impl Wave {
    fn mirrored(self) -> Self {
        Self {
            across: -self.across,
            ..self
        }
    }

    fn power(self) -> f32 {
        self.along * self.along + self.across * self.across
    }

    fn times(self, by: f32) -> Self {
        Self {
            along: self.along * by,
            across: self.across * by,
        }
    }
}

impl Add for Wave {
    type Output = Self;
    fn add(self, other: Self) -> Self {
        Self {
            along: self.along + other.along,
            across: self.across + other.across,
        }
    }
}

impl Sub for Wave {
    type Output = Self;
    fn sub(self, other: Self) -> Self {
        self + other.times(-1.0)
    }
}

impl Mul for Wave {
    type Output = Self;
    fn mul(self, other: Self) -> Self {
        Self {
            along: self.along * other.along - self.across * other.across,
            across: self.along * other.across + self.across * other.along,
        }
    }
}

type Tones = [Wave; TONES];

pub struct Echo {
    turns: Vec<Wave>,
    microphone: VecDeque<f32>,
    played: VecDeque<f32>,
    without: VecDeque<f32>,
    /// The last two steps of what was played.
    window: [f32; WHOLE],
    /// What was played, the newest first.
    before: VecDeque<Tones>,
    /// How each part of it is heard again.
    room: Vec<Tones>,
    /// How unsure that is.
    unsure: Vec<[f32; TONES]>,
    /// How loud everybody else is.
    others: [f32; TONES],
    /// Steps since something was played.
    quiet_for: usize,
}

impl Default for Echo {
    fn default() -> Self {
        Self {
            turns: (0..WHOLE / 2)
                .map(|at| {
                    let turn = TAU * at as f32 / WHOLE as f32;
                    Wave {
                        along: turn.cos(),
                        across: -turn.sin(),
                    }
                })
                .collect(),
            microphone: VecDeque::new(),
            played: VecDeque::new(),
            without: vec![0.0; STEP].into(),
            window: [0.0; WHOLE],
            before: vec![[Wave::default(); TONES]; PARTS].into(),
            room: vec![[Wave::default(); TONES]; PARTS],
            unsure: vec![[1.0; TONES]; PARTS],
            others: [TINY; TONES],
            quiet_for: PARTS,
        }
    }
}

impl Echo {
    /// Both began at the same moment. As much comes back, some milliseconds
    /// late.
    pub fn take_out(&mut self, microphone: &[i16], played: &[i16]) -> Vec<i16> {
        self.microphone
            .extend(microphone.iter().map(|it| f32::from(*it) / FULL));
        self.played
            .extend(played.iter().map(|it| f32::from(*it) / FULL));
        self.played.resize(self.microphone.len(), 0.0);
        while self.microphone.len() >= STEP {
            let heard = std::array::from_fn(|_| self.microphone.pop_front().unwrap_or(0.0));
            let played = std::array::from_fn(|_| self.played.pop_front().unwrap_or(0.0));
            let without = self.step(&heard, &played);
            self.without.extend(without);
        }
        self.without
            .drain(..microphone.len())
            .map(|it| (it * FULL) as i16)
            .collect()
    }

    fn step(&mut self, heard: &[f32; STEP], played: &[f32; STEP]) -> [f32; STEP] {
        self.window.copy_within(STEP.., 0);
        self.window[STEP..].copy_from_slice(played);
        let loud = played.iter().map(|it| it * it).sum::<f32>() / STEP as f32;
        self.quiet_for = if loud > PLAYED { 0 } else { self.quiet_for + 1 };
        let newest = self.tones(&self.window);
        self.before.pop_back();
        self.before.push_front(newest);
        if self.quiet_for >= PARTS {
            return *heard;
        }
        let mut again = [Wave::default(); TONES];
        for (before, room) in self.before.iter().zip(&self.room) {
            for ((again, before), room) in again.iter_mut().zip(before).zip(room) {
                *again = *again + *before * *room;
            }
        }
        let again = self.sound(&again);
        let without: [f32; STEP] = std::array::from_fn(|at| heard[at] - again[STEP + at]);
        self.learn(&without);
        // It cannot be louder than it was: then the room has changed.
        let power = |sound: &[f32; STEP]| sound.iter().map(|it| it * it).sum::<f32>();
        if power(&without) > power(heard) {
            *heard
        } else {
            without
        }
    }

    fn learn(&mut self, without: &[f32; STEP]) {
        let mut window = [0.0; WHOLE];
        window[STEP..].copy_from_slice(without);
        let left = self.tones(&window);
        for (others, left) in self.others.iter_mut().zip(&left) {
            *others = NOTICES * *others + (1.0 - NOTICES) * left.power();
        }
        let expected: [f32; TONES] = std::array::from_fn(|tone| {
            let parts = self.before.iter().zip(&self.unsure);
            let own: f32 = parts
                .map(|(before, unsure)| before[tone].power() * unsure[tone])
                .sum();
            0.5 * own + self.others[tone] + TINY
        });
        for part in 0..PARTS {
            let mut change = [Wave::default(); TONES];
            for tone in 0..TONES {
                let before = self.before[part][tone];
                let unsure = &mut self.unsure[part][tone];
                let trust = *unsure / expected[tone];
                change[tone] = before.mirrored().times(trust) * left[tone];
                let kept = (1.0 - 0.5 * trust * before.power()).max(0.0) * *unsure;
                *unsure = HOLDS * HOLDS * kept
                    + (1.0 - HOLDS * HOLDS) * self.room[part][tone].power()
                    + TINY;
            }
            // Only what comes after the sound can be an echo of it.
            let mut change = self.sound(&change);
            change[STEP..].fill(0.0);
            let change = self.tones(&change);
            for (room, change) in self.room[part].iter_mut().zip(change) {
                *room = *room + change;
            }
        }
    }

    fn tones(&self, sound: &[f32; WHOLE]) -> Tones {
        let mut waves = sound.map(|along| Wave { along, across: 0.0 });
        self.turn(&mut waves);
        std::array::from_fn(|tone| waves[tone])
    }

    /// The way back.
    fn sound(&self, tones: &Tones) -> [f32; WHOLE] {
        let mut waves: [Wave; WHOLE] = std::array::from_fn(|at| {
            if at < TONES {
                tones[at].mirrored()
            } else {
                tones[WHOLE - at]
            }
        });
        self.turn(&mut waves);
        waves.map(|it| it.along / WHOLE as f32)
    }

    /// The fast Fourier transform.
    fn turn(&self, waves: &mut [Wave; WHOLE]) {
        let bits = WHOLE.trailing_zeros();
        for at in 0..WHOLE {
            let to = at.reverse_bits() >> (usize::BITS - bits);
            if at < to {
                waves.swap(at, to);
            }
        }
        let mut half = 1;
        while half < WHOLE {
            for start in (0..WHOLE).step_by(half * 2) {
                for at in 0..half {
                    let turned = waves[start + half + at] * self.turns[at * (WHOLE / 2 / half)];
                    let first = waves[start + at];
                    waves[start + at] = first + turned;
                    waves[start + half + at] = first - turned;
                }
            }
            half *= 2;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const SECOND: usize = 16_000;

    /// Sounds a little like speech: noise that comes and goes.
    fn talk(seed: u32, seconds: usize, height: f32) -> Vec<f32> {
        let mut state = seed;
        let mut last = 0.0;
        (0..seconds * SECOND)
            .map(|at| {
                state = state.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
                let noise = (state >> 16) as f32 / 32_768.0 - 1.0;
                last = 0.8 * last + 0.6 * noise;
                let word = (at as f32 / 2_900.0 + seed as f32).sin().max(0.0);
                last * word * height
            })
            .collect()
    }

    /// As the room gives it back: late, and from several walls.
    fn heard_again(played: &[f32]) -> Vec<f32> {
        const WALLS: [(usize, f32); 4] = [(480, 0.5), (700, -0.3), (1_300, 0.15), (2_400, 0.06)];
        (0..played.len())
            .map(|at| {
                WALLS
                    .iter()
                    .filter(|(late, _)| at >= *late)
                    .map(|(late, part)| played[at - late] * part)
                    .sum()
            })
            .collect()
    }

    fn whole(sound: &[f32]) -> Vec<i16> {
        sound.iter().map(|it| *it as i16).collect()
    }

    fn power(sound: &[i16]) -> f32 {
        sound.iter().map(|it| f32::from(*it).powi(2)).sum::<f32>() / sound.len() as f32
    }

    fn take_out(microphone: &[f32], played: &[f32]) -> Vec<i16> {
        let mut echo = Echo::default();
        let (microphone, played) = (whole(microphone), whole(played));
        microphone
            .chunks(320)
            .zip(played.chunks(320))
            .flat_map(|(microphone, played)| echo.take_out(microphone, played))
            .collect()
    }

    #[test]
    fn film_is_gone_after_a_moment_and_the_user_over_it_stays() {
        let film = talk(7, 8, 9_000.0);
        let again = heard_again(&film);
        let user = talk(3, 8, 3_000.0);
        let both: Vec<f32> = (0..again.len())
            .map(|at| again[at] + if at > 5 * SECOND { user[at] } else { 0.0 })
            .collect();
        let left = take_out(&both, &film);

        let film_alone = 3 * SECOND..5 * SECOND;
        let before = power(&whole(&again[film_alone.clone()]));
        assert!(power(&left[film_alone]) < before / 100.0);

        // What is left of both is the user, some milliseconds late.
        let wrong: Vec<i16> = (6 * SECOND..8 * SECOND)
            .map(|at| left[at] - user[at - STEP] as i16)
            .collect();
        assert!(power(&wrong) < power(&whole(&user[6 * SECOND..])) / 10.0);
    }

    #[test]
    fn what_nobody_played_is_left_as_it_is() {
        let user = talk(3, 1, 3_000.0);
        let left = take_out(&user, &vec![0.0; user.len()]);
        assert_eq!(left[STEP..], whole(&user)[..user.len() - STEP]);
    }

    #[test]
    fn way_there_and_back_changes_nothing() {
        let echo = Echo::default();
        let sound: [f32; WHOLE] = std::array::from_fn(|at| (at as f32 * 0.37).sin());
        let back = echo.sound(&echo.tones(&sound));
        assert!(sound.iter().zip(back).all(|(a, b)| (a - b).abs() < 1e-4));
    }
}
