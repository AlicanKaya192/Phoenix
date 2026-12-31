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

/// Whoever speaks to the microphone is so much louder than a film, music or
/// others in the room, as they were for the last second: twice as loud.
const NEARER: f32 = 4.0;
const NOW: usize = 5;
const JUST_BEFORE: usize = 50;
/// What is behind the user is known anew after a second or so.
const LEARNS: f32 = 0.03;

/// A fan, music or keys that go on once the user is silent are no part of what
/// they say: whatever is less than a third as loud as they are.
const FAR_SOFTER: f32 = 12.0;
/// They may say a few words so softly themselves: of 76 sentences none had more
/// than a second of that. So the pause begins later there than in a quiet room.
const SOFT_WORDS: usize = 25;
/// How soon it is known how loud the user is, and forgotten again.
const LOUDER_BY: f32 = 0.2;
const SOFTER_BY: f32 = 0.005;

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
    /// When the last one nearer was noticed, in blocks of this clip.
    nearer_at: usize,
    /// How loud it is behind the user: a film, music, others in the room.
    /// Zero where nothing is known of that.
    behind: f32,
    /// How loud whoever speaks in this clip is.
    speaker: f32,
    /// For how many blocks there was only what is far softer, and since when not.
    soft: usize,
    near: usize,
    /// It is the user who is waited for now, and nobody behind them.
    is_for_the_user: bool,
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
            nearer_at: 0,
            behind: 0.0,
            speaker: 0.0,
            soft: 0,
            near: 0,
            is_for_the_user: false,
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
            self.soft = 0;
            return Heard::Speech;
        }
        self.listen_for_the_speaker(power(&block));
        // One loud moment in a pause is a noise, not the next word.
        if is_loud && (self.quiet == 0 || self.loud >= BEGINS_AFTER) {
            self.quiet = 0;
        } else {
            self.quiet += 1;
        }
        match self.quiet() {
            0 => Heard::Speech,
            quiet => Heard::Pause(quiet),
        }
    }

    fn listen_for_the_speaker(&mut self, level: f32) {
        let is_near = !self.is_for_the_user || level * FAR_SOFTER > self.speaker;
        self.near = if is_near { self.near + 1 } else { 0 };
        if is_near && (self.soft == 0 || self.near >= BEGINS_AFTER) {
            self.soft = 0;
        } else {
            self.soft += 1;
        }
    }

    /// Whether somebody begins to speak right now over what goes on, plainly
    /// louder than that. The clip begins with them then.
    pub fn somebody_nearer_begins(&mut self) -> bool {
        let length = self.clip.len() / BLOCK;
        let known = self.levels.len();
        if length < self.nearer_at + JUST_BEFORE + NOW || known < JUST_BEFORE + NOW {
            return false;
        }
        let mean = |levels: std::ops::Range<usize>| {
            let blocks = levels.len() as f32;
            self.levels.range(levels).sum::<f32>() / blocks
        };
        let now = mean(known - NOW..known);
        let before = mean(known - NOW - JUST_BEFORE..known - NOW);
        if now < before * NEARER {
            return false;
        }
        self.behind = before;
        self.speaker = now;
        self.take_up_to(self.clip.len() - (BEFORE + NOW) * BLOCK);
        self.nearer_at = BEFORE;
        true
    }

    /// From now on only the user is meant, or anybody again. What goes on
    /// behind them is then neither the start of what they say nor holds up its
    /// end.
    pub fn listen_to_the_user(&mut self, is_for_the_user: bool) {
        self.is_for_the_user = is_for_the_user;
    }

    /// What was heard for the last seconds is not the user, but behind them.
    pub fn learn_what_is_behind(&mut self) {
        let mut sorted: Vec<f32> = self.levels.iter().copied().collect();
        sorted.sort_by(f32::total_cmp);
        self.behind = sorted.get(sorted.len() / 2).copied().unwrap_or_default();
    }

    pub fn nothing_is_behind(&mut self) {
        self.behind = 0.0;
    }

    /// Whether the user was told from somebody behind them in this clip.
    pub fn is_over_somebody(&self) -> bool {
        self.nearer_at > 0
    }

    pub fn is_speaking(&self) -> bool {
        self.speaking
    }

    /// For how many blocks nothing was said, within what is being said.
    pub fn quiet(&self) -> usize {
        self.quiet.max(self.soft.saturating_sub(SOFT_WORDS))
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
        self.soft = 0;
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
        self.nearer_at = 0;
        self.speaker = 0.0;
        self.soft = 0;
        self.clip.clear();
    }

    fn is_loud(&mut self, block: &[i16]) -> bool {
        let level = power(block);
        self.levels.push_back(level);
        let share = if level > self.speaker {
            LOUDER_BY
        } else {
            SOFTER_BY
        };
        self.speaker += (level - self.speaker) * share;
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
        let limit = if self.speaking {
            self.limit * GOES_ON
        } else {
            self.limit
        };
        level > limit && self.is_over_what_is_behind()
    }

    fn is_over_what_is_behind(&mut self) -> bool {
        if !self.is_for_the_user || self.behind == 0.0 {
            return true;
        }
        let first = self.levels.len().saturating_sub(NOW);
        let blocks = self.levels.len() - first;
        let now = self.levels.range(first..).sum::<f32>() / blocks as f32;
        let is_over = now > self.behind * NEARER;
        if !is_over {
            // It grows louder and softer, and may end.
            self.behind += (now - self.behind) * LEARNS;
        }
        is_over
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
    fn user_is_told_from_the_film_behind_them() {
        let mut speech = Speech::default();
        feed(&mut speech, 0, 50);
        assert_eq!(feed(&mut speech, 800, 100).pop(), Some(Heard::Speech));
        assert!(!speech.somebody_nearer_begins());
        feed(&mut speech, 2_600, NOW);
        assert!(speech.somebody_nearer_begins());
        assert_eq!(speech.clip().len(), (BEFORE + NOW) * BLOCK);
        assert!(!speech.somebody_nearer_begins(), "once is enough");

        // The end of what they say is heard over it, and they are heard again.
        speech.listen_to_the_user(true);
        feed(&mut speech, 2_600, 20);
        assert!(matches!(
            feed(&mut speech, 800, 40).pop(),
            Some(Heard::Pause(36..))
        ));
        speech.done();
        for _ in 0..15 {
            assert_eq!(feed(&mut speech, 800, 9), [Heard::Nothing; 9]);
            assert_eq!(feed(&mut speech, 100, 1), [Heard::Nothing]);
        }
        assert_eq!(feed(&mut speech, 2_600, 10).pop(), Some(Heard::Speech));

        // Nobody is waited for: the name may come from anybody.
        speech.done();
        speech.listen_to_the_user(false);
        assert_eq!(feed(&mut speech, 800, 10).pop(), Some(Heard::Speech));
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
    fn end_of_what_the_user_says_is_heard_over_noise_that_comes_and_goes() {
        // Keys, a game or music far softer than they are, and quiet between.
        let noise = |speech: &mut Speech| {
            (0..12).fold(Heard::Nothing, |_, _| {
                feed(speech, 60, 2);
                feed(speech, 400, 6).pop().expect("a block")
            })
        };
        let mut speech = Speech::default();
        noise(&mut speech);
        speech.done();
        speech.listen_to_the_user(true);
        assert_eq!(feed(&mut speech, 4_000, 60).pop(), Some(Heard::Speech));

        let Heard::Pause(quiet) = noise(&mut speech) else {
            panic!("they are silent");
        };
        assert!(quiet > 60, "{quiet}");
        // Softer words of theirs still belong to it.
        assert_eq!(feed(&mut speech, 1_000, 5).pop(), Some(Heard::Speech));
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
