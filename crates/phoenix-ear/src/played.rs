//! What the computer played, put beside what the microphone heard at the same
//! moment. The system hands on nothing while nothing is played, so each part
//! is put where its time says.

use crate::speech::BLOCK;
use std::collections::VecDeque;

/// The system's clock runs in steps of 100 nanoseconds.
const STEPS_A_SAMPLE: u64 = 625;
/// Clocks differ a little from one device to the next; that is no gap.
const DIFFERS: u64 = 160;
/// So long after the microphone what was played may still be told.
const LATE: usize = 2 * BLOCK;

/// Sound and the moment it began.
pub struct Part<'a> {
    pub at: u64,
    pub sound: &'a [i16],
}

/// What is played as loud as the room gets it. The user may turn the
/// loudspeaker up at any moment, and what comes back of it grows with that.
#[derive(Default)]
pub struct Loudness {
    /// As it was at first, and by how much it is louder now.
    first: Option<f32>,
    times: Option<f32>,
}

impl Loudness {
    /// `None`: it is muted, or nobody knows; then it stays as it was.
    pub fn is_now(&mut self, amplification: Option<f32>) {
        if let Some(now) = amplification.filter(|it| *it > 0.0) {
            self.times = Some(now / *self.first.get_or_insert(now));
        }
    }

    pub fn of(&self, sound: &[i16]) -> Vec<i16> {
        let times = self.times.unwrap_or(1.0);
        // Too loud for the numbers, it is as loud as they go.
        let louder = |it: &i16| (f32::from(*it) * times) as i16;
        sound.iter().map(louder).collect()
    }
}

#[derive(Default)]
pub struct Played {
    /// When the microphone began.
    began: Option<u64>,
    /// How many samples of the microphone's were handed on.
    done: u64,
    heard: VecDeque<i16>,
    /// From `done` on.
    played: VecDeque<i16>,
}

impl Played {
    pub fn hear(&mut self, part: &Part<'_>) {
        self.began.get_or_insert(part.at);
        self.heard.extend(part.sound);
    }

    pub fn play(&mut self, part: &Part<'_>) {
        let Some(began) = self.began else { return };
        let end = self.done + self.played.len() as u64;
        // What is of before the microphone began has no place.
        let Some(since) = part.at.checked_sub(began) else {
            return;
        };
        let place = since / STEPS_A_SAMPLE;
        let mut sound = part.sound;
        if place > end + DIFFERS {
            let gap = usize::try_from(place - end).unwrap_or(0);
            // Nobody leaves so long a gap; a clock went wrong.
            if gap > self.heard.len() + 16_000 {
                return;
            }
            self.played.resize(self.played.len() + gap, 0);
        } else if place + DIFFERS < end {
            let known = usize::try_from(end - place).unwrap_or(usize::MAX);
            sound = sound.get(known..).unwrap_or_default();
        }
        self.played.extend(sound);
    }

    /// The next whole blocks of the microphone's, and what was played then.
    pub fn ready(&mut self) -> Option<(Vec<i16>, Vec<i16>)> {
        let ready = self.heard.len().saturating_sub(LATE) / BLOCK * BLOCK;
        if ready == 0 {
            return None;
        }
        let heard = self.heard.drain(..ready).collect();
        let known = ready.min(self.played.len());
        let mut played: Vec<i16> = self.played.drain(..known).collect();
        played.resize(ready, 0);
        self.done += ready as u64;
        Some((heard, played))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const fn at(sample: u64) -> u64 {
        5_000_000 + sample * STEPS_A_SAMPLE
    }

    #[test]
    fn what_was_played_stands_beside_what_was_heard_then() {
        let mut both = Played::default();
        let play = |both: &mut Played, sample: u64, height: i16| {
            both.play(&Part {
                at: at(sample),
                sound: &[height; 320],
            });
        };
        play(&mut both, 0, 9);
        both.hear(&Part {
            at: at(0),
            sound: &[1; 3_200],
        });
        // Nothing is played at first; then one part, and one whose clock is
        // a little off.
        play(&mut both, 640, 5);
        play(&mut both, 965, 6);

        let (heard, played) = both.ready().expect("there is some");
        assert_eq!((heard.len(), played.len()), (2_560, 2_560));
        assert!(played[..640].iter().all(|it| *it == 0));
        assert!(played[640..960].iter().all(|it| *it == 5));
        assert!(played[960..1_280].iter().all(|it| *it == 6));
        assert!(played[1_280..].iter().all(|it| *it == 0));
        assert!(both.ready().is_none());

        // One that comes too late has lost its beginning.
        both.hear(&Part {
            at: 0,
            sound: &[1; 320],
        });
        play(&mut both, 2_300, 7);
        let (_, played) = both.ready().expect("there is more");
        assert!(played[..60].iter().all(|it| *it == 7));
        assert!(played[60..].iter().all(|it| *it == 0));
    }
    #[test]
    fn what_is_played_is_as_loud_as_the_user_has_set_it_since() {
        let mut loudness = Loudness::default();
        assert_eq!(loudness.of(&[1_000, -1_000]), [1_000, -1_000]);
        loudness.is_now(Some(0.1));
        assert_eq!(
            loudness.of(&[1_000]),
            [1_000],
            "that is what it is measured by"
        );
        loudness.is_now(Some(0.3));
        assert_eq!(loudness.of(&[1_000, 20_000]), [3_000, i16::MAX]);
        // Muted, nothing comes back; what was known of the room still holds.
        loudness.is_now(None);
        assert_eq!(loudness.of(&[1_000]), [3_000]);
        loudness.is_now(Some(0.05));
        assert_eq!(loudness.of(&[1_000]), [500]);
    }
}
