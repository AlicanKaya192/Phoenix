//! Whether the user speaks while Phoenix does. Not all of its own voice can
//! be taken out of the microphone; how much stays is learned from what is
//! played, and whoever speaks is louder than that.

use crate::rumble::Rumble;
use crate::speech::{BLOCK, power};
use std::collections::VecDeque;

const fn blocks(milliseconds: usize) -> usize {
    milliseconds / 20
}

/// Its own voice is known by the loudest shares of the last two seconds.
const REMEMBERED: usize = blocks(2_000);
/// So much has to be known of it before anybody is heard over it.
const LEARNS_FOR: usize = blocks(400);
/// A room gives a sound back for so long.
const LINGERS: usize = blocks(240);
/// Twice as loud as what stays of its own voice, measured in a room that gives
/// some vowels back for long; and as anything has to be to be somebody near.
const LOUDER: f32 = 4.0;
const NEAR: f32 = 120.0 * 120.0;
/// Out of the last fifth of a second so much has to be loud: a click or a
/// cough is over before that.
const LOOKS_AT: usize = blocks(200);
const LOUD_FOR: usize = blocks(120);
/// Somebody may just have begun when so much of it was.
const BEGINS_AFTER: usize = blocks(60);
/// The word they began with belongs to it.
const BEFORE: usize = blocks(700);
/// Only from this on is it known what comes back: at the end of a sentence it
/// is the room that is heard, and no share of it.
const PLAYED: f32 = 300.0 * 300.0;

/// Until it is known what stays of its own voice: a twelfth, more than any
/// room gave back.
const GIVEN_BACK: f32 = 1.0 / 144.0;
/// Whoever speaks from its first word to its last is learned as its own voice;
/// a room stays the same, and the least of so many times is that.
const TIMES: usize = 3;
/// How often it is taken for more after it was wrong at once.
const MOST_DOUBT: f32 = LOUDER * LOUDER;

pub struct Over {
    rumble: Rumble,
    /// How loud it was played, the newest last.
    played: VecDeque<f32>,
    /// Which share of that came back.
    shares: VecDeque<f32>,
    /// The share of the last times it spoke to the end.
    known: VecDeque<f32>,
    /// How much more it is taken for, as somebody was heard at once.
    doubt: f32,
    loud: VecDeque<bool>,
    before: VecDeque<i16>,
    /// Something was played since Phoenix began.
    has_begun: bool,
}

impl Default for Over {
    fn default() -> Self {
        Self {
            rumble: Rumble::default(),
            played: VecDeque::new(),
            shares: VecDeque::new(),
            known: VecDeque::new(),
            doubt: 1.0,
            loud: VecDeque::new(),
            before: VecDeque::new(),
            has_begun: false,
        }
    }
}

impl Over {
    /// Phoenix begins to speak. How the room sounds stays known.
    pub fn begin(&mut self) {
        self.loud.clear();
        self.before.clear();
        self.played.clear();
        self.has_begun = false;
    }

    /// A block of the microphone without what was played then, and that;
    /// whether somebody speaks over it by now.
    pub fn push(&mut self, left: &[i16], played: &[i16]) -> bool {
        self.before.extend(left);
        let too_old = self.before.len().saturating_sub(BEFORE * BLOCK);
        self.before.drain(..too_old);
        push(&mut self.played, power(played), LINGERS);
        let loudest = self.played.iter().copied().fold(0.0, f32::max);
        let level = power(&self.rumble.without(left));
        let is_played = loudest >= PLAYED;
        let expected = self.usual_share() * loudest;
        // The loudspeaker is heard to wake up a moment before the first word.
        // Where nobody can say what is played, its own voice would be taken
        // for the user's, and so nobody is ever heard there.
        self.has_begun |= is_played;
        let is_loud = self.has_begun && level > NEAR.max(expected * LOUDER);
        if is_played && !is_loud {
            push(&mut self.shares, level / loudest, REMEMBERED);
        }
        push(&mut self.loud, is_loud, LOOKS_AT);
        self.loud.iter().filter(|it| **it).count() >= LOUD_FOR
    }

    /// Phoenix is done. The sound since a moment before somebody began, where
    /// they are just doing so.
    pub fn end(&mut self) -> Option<Vec<i16>> {
        let (loud, blocks) = (&self.loud, self.loud.len());
        let is_speaking = loud
            .range(blocks.saturating_sub(BEGINS_AFTER)..)
            .any(|it| *it);
        let is_enough = loud.iter().filter(|it| **it).count() >= BEGINS_AFTER;
        if self.shares.len() >= LEARNS_FOR {
            let share = self.usual_share();
            push(&mut self.known, share, TIMES);
        }
        self.loud.clear();
        (is_speaking && is_enough).then(|| self.before.drain(..).collect())
    }

    /// The sound since a moment before they began. Its own voice is learned
    /// anew after that: where nobody spoke, it was louder than it was known.
    pub fn take_before(&mut self) -> Vec<i16> {
        // Not even that was enough, or it was somebody who began at once.
        self.doubt = if self.shares.len() < LEARNS_FOR {
            (self.doubt * LOUDER).min(MOST_DOUBT)
        } else {
            1.0
        };
        self.loud.clear();
        self.shares.clear();
        self.before.drain(..).collect()
    }

    /// Louder than all but the very loudest of them, as far as a room can be.
    fn usual_share(&self) -> f32 {
        let supposed = self.supposed_share();
        if self.shares.len() < LEARNS_FOR {
            return supposed;
        }
        let mut sorted: Vec<f32> = self.shares.iter().copied().collect();
        sorted.sort_by(f32::total_cmp);
        sorted[sorted.len() * 97 / 100].min(supposed * LOUDER)
    }

    fn supposed_share(&self) -> f32 {
        let least = self.known.iter().copied().reduce(f32::min);
        least.unwrap_or(GIVEN_BACK).max(GIVEN_BACK) * self.doubt
    }
}

fn push<T>(kept: &mut VecDeque<T>, newest: T, most: usize) {
    kept.push_back(newest);
    if kept.len() > most {
        kept.pop_front();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sound(height: i16) -> Vec<i16> {
        (0..BLOCK)
            .map(|at| if at % 20 < 10 { height } else { -height })
            .collect()
    }

    /// The first block at which somebody was heard.
    fn feed(over: &mut Over, left: i16, played: i16, milliseconds: usize) -> Option<usize> {
        (0..blocks(milliseconds)).find(|_| over.push(&sound(left), &sound(played)))
    }

    #[test]
    fn whoever_speaks_over_it_is_heard_at_once_with_the_word_they_began_with() {
        let mut over = Over::default();
        over.begin();
        // What stays of its own voice, as it was measured.
        assert_eq!(feed(&mut over, 110, 1_800, 3_000), None);
        assert_eq!(feed(&mut over, 600, 1_800, 1_000), Some(LOUD_FOR - 1));
        let before = over.take_before();
        assert_eq!(before.len(), BEFORE * BLOCK);
        assert_eq!(before[before.len() - 1].abs(), 600);
        assert_eq!(before[0].abs(), 110);
    }

    #[test]
    fn its_own_voice_a_click_and_a_quiet_room_are_nobody() {
        let mut over = Over::default();
        // A loud room gives back more, from the first word on.
        assert_eq!(feed(&mut over, 500, 6_000, 3_000), None);
        for _ in 0..10 {
            assert_eq!(feed(&mut over, 9_000, 6_000, 100), None);
            assert_eq!(feed(&mut over, 500, 6_000, 400), None);
        }
        // It is louder now, and so is what comes back.
        assert_eq!(feed(&mut over, 1_000, 12_000, 1_000), None);
        assert_eq!(feed(&mut over, 60, 0, 1_000), None);
    }

    #[test]
    fn where_it_is_played_loud_only_who_is_louder_still_is_heard() {
        for (left, is_heard) in [(900, false), (1_500, true)] {
            let mut over = Over::default();
            assert_eq!(feed(&mut over, 500, 6_000, 1_000), None);
            assert_eq!(feed(&mut over, left, 6_000, 1_000).is_some(), is_heard);
        }
    }

    #[test]
    fn it_is_wrong_only_once_about_a_room_that_gives_back_more() {
        let mut over = Over::default();
        assert_eq!(feed(&mut over, 100, 6_000, 1_000), None);
        assert!(feed(&mut over, 500, 6_000, 1_000).is_some());
        over.take_before();
        over.begin();
        assert_eq!(feed(&mut over, 500, 6_000, 3_000), None);
        assert!(feed(&mut over, 2_500, 6_000, 1_000).is_some());
    }

    #[test]
    fn soft_end_of_a_sentence_teaches_nothing() {
        let mut over = Over::default();
        assert_eq!(feed(&mut over, 110, 1_800, 1_000), None);
        assert_eq!(feed(&mut over, 60, 40, 700), None);
        assert_eq!(feed(&mut over, 110, 1_800, 300), None);
        assert!(feed(&mut over, 600, 1_800, 400).is_some());
    }

    #[test]
    fn nobody_is_heard_where_it_is_not_known_what_is_played() {
        let mut over = Over::default();
        assert_eq!(feed(&mut over, 2_000, 0, 3_000), None);
    }

    #[test]
    fn what_is_heard_before_its_first_word_is_nobody() {
        let mut over = Over::default();
        assert_eq!(feed(&mut over, 110, 1_800, 3_000), None);
        over.begin();
        // As the loudspeaker was measured, only longer.
        assert_eq!(feed(&mut over, 500, 0, 300), None);
        assert_eq!(feed(&mut over, 110, 1_800, 1_000), None);
        assert!(feed(&mut over, 600, 1_800, 400).is_some());
    }

    #[test]
    fn whoever_begins_with_its_first_word_is_heard_as_well() {
        let mut over = Over::default();
        over.begin();
        assert_eq!(feed(&mut over, 110, 1_800, 100), None);
        assert!(feed(&mut over, 700, 1_800, 400).is_some());
        // So it is right after somebody spoke over it.
        over.take_before();
        over.begin();
        assert!(feed(&mut over, 700, 1_800, 400).is_some());
    }

    #[test]
    fn room_that_gives_back_very_much_is_taken_for_somebody_only_twice() {
        let mut over = Over::default();
        let mut wrong = 0;
        for _ in 0..5 {
            over.begin();
            if feed(&mut over, 800, 1_800, 3_000).is_some() {
                over.take_before();
                wrong += 1;
            } else {
                assert_eq!(over.end(), None);
            }
        }
        assert_eq!(wrong, 2);
        // That is known of the room, also after somebody did speak.
        assert!(feed(&mut over, 3_000, 1_800, 400).is_some());
        over.take_before();
        over.begin();
        assert_eq!(feed(&mut over, 800, 1_800, 3_000), None);
    }

    #[test]
    fn who_was_not_heard_once_is_heard_the_next_time() {
        let mut over = Over::default();
        over.begin();
        assert_eq!(feed(&mut over, 280, 1_800, 2_000), None);
        assert_eq!(over.end(), None);
        over.begin();
        assert_eq!(feed(&mut over, 110, 1_800, 2_000), None);
        assert_eq!(over.end(), None);
        over.begin();
        assert!(feed(&mut over, 330, 1_800, 400).is_some());
        // The room is known from the time nobody spoke.
        over.take_before();
        over.begin();
        assert!(feed(&mut over, 330, 1_800, 400).is_some());
    }

    #[test]
    fn who_gets_louder_little_by_little_is_heard() {
        let mut over = Over::default();
        assert_eq!(feed(&mut over, 280, 1_800, 600), None);
        assert_eq!(feed(&mut over, 550, 1_800, 1_000), None);
        assert!(feed(&mut over, 1_000, 1_800, 400).is_some());
    }

    #[test]
    fn who_always_speaks_at_once_is_heard_every_time() {
        let mut over = Over::default();
        for _ in 0..8 {
            over.begin();
            assert!(feed(&mut over, 1_500, 1_800, 400).is_some());
            over.take_before();
        }
    }

    #[test]
    fn quiet_room_is_not_taken_for_one_that_stays_quiet() {
        let mut over = Over::default();
        assert_eq!(feed(&mut over, 20, 1_800, 1_000), None);
        assert_eq!(over.end(), None);
        assert!(feed(&mut over, 1_500, 1_800, 400).is_some());
        over.take_before();
        over.begin();
        assert_eq!(feed(&mut over, 250, 1_800, 1_000), None);
    }

    #[test]
    fn word_begun_as_it_ends_is_not_cut() {
        let mut over = Over::default();
        assert_eq!(feed(&mut over, 110, 1_800, 1_000), None);
        assert_eq!(over.end(), None);
        assert_eq!(feed(&mut over, 600, 1_800, 80), None);
        let begun = over.end().expect("somebody just began");
        assert_eq!(begun[begun.len() - 1].abs(), 600);
        // A click before the end is nobody.
        assert_eq!(feed(&mut over, 600, 1_800, 40), None);
        assert_eq!(over.end(), None);
        assert_eq!(feed(&mut over, 600, 1_800, 80), None);
        assert_eq!(feed(&mut over, 60, 1_800, 100), None);
        assert_eq!(over.end(), None);
    }

    #[test]
    fn between_two_sentences_a_word_is_heard_as_well() {
        let mut over = Over::default();
        assert_eq!(feed(&mut over, 110, 1_800, 1_000), None);
        assert_eq!(feed(&mut over, 20, 0, 400), None);
        assert!(feed(&mut over, 400, 0, 1_000).is_some());
    }
}
