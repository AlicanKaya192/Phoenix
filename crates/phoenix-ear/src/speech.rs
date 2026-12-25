//! Where in the sound of the microphone somebody speaks.
//!
//! How a room is told from speech is taken from OpenSky (`app/speech.js`,
//! MIT, see `THIRD_PARTY_NOTICES.md`).

use crate::rumble::Rumble;
use std::collections::VecDeque;

/// Twenty milliseconds at 16 000 samples a second.
pub const BLOCK: usize = 320;
/// Louder than this may be speech, in the quietest of rooms. Some microphones
/// give clear speech no louder than two hundred.
const AUDIBLE: f32 = 45.0 * 45.0;
/// Nobody has to be louder than this, in the loudest.
const CLEAR: f32 = 4_096.0 * 4_096.0;
/// What has begun goes on down to this share of it: the soft syllables of a
/// sentence are half as loud as the one it began with.
const GOES_ON: f32 = 0.3;
/// Speech has gaps, so the quietest moments of three seconds are the room.
const REMEMBERED: usize = 150;
const QUIETEST: usize = 7;
/// So much of the sound before speech was noticed belongs to it.
const BEFORE: usize = 14;
/// A click is shorter than this.
const BEGINS_AFTER: usize = 4;

/// What one more block says.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Heard {
    Nothing,
    /// Speech goes on, or began just now.
    Speech,
    /// So many blocks of quiet since the last of it.
    Pause(usize),
}

pub struct Speech {
    rumble: Rumble,
    levels: VecDeque<f32>,
    limit: f32,
    loud: usize,
    quiet: usize,
    speaking: bool,
    clip: Vec<i16>,
}

impl Default for Speech {
    fn default() -> Self {
        Self {
            rumble: Rumble::default(),
            levels: VecDeque::new(),
            limit: AUDIBLE,
            loud: 0,
            quiet: 0,
            speaking: false,
            clip: Vec::new(),
        }
    }
}

impl Speech {
    pub fn push(&mut self, block: &[i16]) -> Heard {
        let block = self.rumble.without(block);
        self.clip.extend_from_slice(&block);
        let is_loud = self.is_loud(&block);
        self.loud = if is_loud { self.loud + 1 } else { 0 };
        if !self.speaking {
            if self.loud < BEGINS_AFTER {
                let too_old = self.clip.len().saturating_sub(BEFORE * BLOCK);
                self.clip.drain(..too_old);
                return Heard::Nothing;
            }
            self.speaking = true;
            self.quiet = 0;
            return Heard::Speech;
        }
        // One loud moment in a pause is a noise, not the next word.
        if is_loud && (self.quiet == 0 || self.loud >= BEGINS_AFTER) {
            self.quiet = 0;
            Heard::Speech
        } else {
            self.quiet += 1;
            Heard::Pause(self.quiet)
        }
    }

    pub fn is_speaking(&self) -> bool {
        self.speaking
    }

    /// For how many blocks nothing was said, within what is being said.
    pub fn quiet(&self) -> usize {
        self.quiet
    }

    /// The sound since a moment before the speech began.
    pub fn clip(&self) -> &[i16] {
        &self.clip
    }

    /// What was said up to this pause. The end of the pause stays, for the
    /// next word may have begun in it.
    pub fn take_said(&mut self) -> Vec<i16> {
        self.speaking = false;
        self.quiet = 0;
        self.take_up_to(self.clip.len().saturating_sub(BEFORE * BLOCK))
    }

    /// The first so many samples of the clip; it goes on without them.
    pub fn take_up_to(&mut self, samples: usize) -> Vec<i16> {
        let rest = self.clip.split_off(samples);
        std::mem::replace(&mut self.clip, rest)
    }

    /// What was said is dealt with; the next begins anew. The room stays
    /// known.
    pub fn done(&mut self) {
        self.speaking = false;
        self.loud = 0;
        self.quiet = 0;
        self.clip.clear();
    }

    fn is_loud(&mut self, block: &[i16]) -> bool {
        let level = power(block);
        self.levels.push_back(level);
        if self.levels.len() > REMEMBERED {
            self.levels.pop_front();
            let mut sorted: Vec<f32> = self.levels.iter().copied().collect();
            sorted.sort_by(f32::total_cmp);
            let room = sorted[QUIETEST];
            // Three times as loud as the room, but no more than clear speech;
            // where the room is as loud as that, a little more than it.
            let wanted = (room * 9.0).min(CLEAR.max(room * 2.9));
            self.limit = wanted.max(AUDIBLE);
        }
        level
            > if self.speaking {
                self.limit * GOES_ON
            } else {
                self.limit
            }
    }
}

pub(crate) fn power(block: &[i16]) -> f32 {
    let sum: f32 = block.iter().map(|it| f32::from(*it).powi(2)).sum();
    sum / block.len().max(1) as f32
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tone(height: i16) -> Vec<i16> {
        (0..BLOCK)
            .map(|at| if at % 20 < 10 { height } else { -height })
            .collect()
    }

    fn feed(speech: &mut Speech, height: i16, blocks: usize) -> Vec<Heard> {
        let block = tone(height);
        (0..blocks).map(|_| speech.push(&block)).collect()
    }

    #[test]
    fn speech_begins_after_a_moment_and_keeps_what_came_before_it() {
        let mut speech = Speech::default();
        feed(&mut speech, 0, 50);

        let heard = feed(&mut speech, 3_000, 5);

        let nothing = [Heard::Nothing; 3];
        assert_eq!(heard[..3], nothing);
        assert_eq!(heard[3..], [Heard::Speech; 2]);
        assert_eq!(speech.clip().len(), (BEFORE + 2) * BLOCK);
        assert_eq!(speech.clip()[0], 0);
    }

    #[test]
    fn soft_syllables_belong_to_what_was_begun_louder_and_the_room_does_not() {
        let mut speech = Speech::default();
        // Measured in a quiet room, with the speaker an arm's length away.
        assert_eq!(feed(&mut speech, 14, 200), [Heard::Nothing; 200]);
        assert_eq!(feed(&mut speech, 32, 20), [Heard::Nothing; 20]);
        feed(&mut speech, 70, 10);
        assert_eq!(feed(&mut speech, 32, 40), [Heard::Speech; 40]);
        assert_eq!(feed(&mut speech, 14, 40).pop(), Some(Heard::Pause(40)));
        // Whoever goes on softly was not done.
        assert_eq!(feed(&mut speech, 32, 5).pop(), Some(Heard::Speech));
    }

    #[test]
    fn click_begins_nothing_and_does_not_end_a_pause() {
        let mut speech = Speech::default();
        assert_eq!(feed(&mut speech, 9_000, 3), [Heard::Nothing; 3]);
        feed(&mut speech, 0, 1);
        feed(&mut speech, 3_000, 10);

        let Some(Heard::Pause(quiet)) = feed(&mut speech, 0, 10).pop() else {
            panic!("it is quiet");
        };
        assert_eq!(speech.push(&tone(9_000)), Heard::Pause(quiet + 1));
        feed(&mut speech, 0, 3);
        let again = feed(&mut speech, 3_000, 4);
        assert_eq!(again[2..], [Heard::Pause(quiet + 7), Heard::Speech]);
    }

    #[test]
    fn faint_microphone_is_heard_but_not_its_hiss() {
        let mut speech = Speech::default();
        assert_eq!(feed(&mut speech, 25, 200), [Heard::Nothing; 200]);

        assert_eq!(feed(&mut speech, 160, 10)[9], Heard::Speech);
    }

    #[test]
    fn rumble_nobody_hears_is_no_speech() {
        let mut speech = Speech::default();
        let hum: Vec<i16> = (0..BLOCK * 100)
            .map(|at| {
                ((at as f32 / 16_000.0 * 30.0 * std::f32::consts::TAU).sin() * 1_500.0) as i16
            })
            .collect();
        // It comes and goes, as a desk that somebody bumps into.
        feed(&mut speech, 0, 200);
        let heard: Vec<Heard> = hum.chunks(BLOCK).map(|block| speech.push(block)).collect();
        assert!(heard[10..].iter().all(|it| *it == Heard::Nothing));
    }

    #[test]
    fn steady_fan_is_the_room_and_speech_over_it_still_ends() {
        let mut speech = Speech::default();
        feed(&mut speech, 700, 200);
        speech.done();
        assert_eq!(feed(&mut speech, 700, 20), [Heard::Nothing; 20]);

        feed(&mut speech, 5_000, 30);
        let after = feed(&mut speech, 700, 30);
        assert_eq!(after.last(), Some(&Heard::Pause(30)));
    }
}
