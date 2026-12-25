//! What the user dictates, cut into pieces the model can take in: where they
//! pause, and where it is quietest when they do not. Each moment of what they
//! say is in one piece and in no other.

use crate::made_up::is_made_up;
use crate::speech::{BLOCK, Heard, Speech, power};

const fn blocks(milliseconds: usize) -> usize {
    milliseconds / 20
}

/// A sentence is over then, and its words are written.
const ENDS_AFTER: usize = blocks(700);
/// Whoever talks on with short breaths sees what they say from time to time.
const LONG: usize = blocks(12_000);
const LONG_ENDS_AFTER: usize = blocks(360);
/// The model hears no more than thirty seconds.
const LONGEST: usize = blocks(28_000);
/// Two words are as far apart as this, or a word holds its breath.
const GAP: usize = blocks(160);

/// What the model is to write down, and in which language.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Piece {
    pub language: &'static str,
    pub sound: Vec<i16>,
}

pub struct Dictation {
    speech: Speech,
    language: &'static str,
    /// The last block of the clip that was speech.
    last: Option<usize>,
    /// Pieces whose words are not there yet.
    unread: usize,
    is_over: bool,
}

impl Dictation {
    pub fn new(language: &'static str) -> Self {
        Self {
            speech: Speech::default(),
            language,
            last: None,
            unread: 0,
            is_over: false,
        }
    }

    /// The next piece, once it is over.
    pub fn push(&mut self, block: &[i16]) -> Option<Piece> {
        let sound = self.piece_after(block)?;
        Some(self.hand_on(sound))
    }

    /// What was said since the last piece; nothing more follows it.
    pub fn end(&mut self) -> Option<Piece> {
        self.is_over = true;
        self.rest()
    }

    /// It goes on in this language; what was said until now was in the other.
    pub fn go_on_in(&mut self, language: &'static str) -> Option<Piece> {
        self.is_over = false;
        let rest = self.rest();
        self.language = language;
        rest
    }

    /// Whether what is said now is still dictated.
    pub fn is_listening(&self) -> bool {
        !self.is_over
    }

    /// What the model made of the next piece; `None` when there are no words
    /// in it.
    pub fn read(&mut self, said: &str) -> Option<String> {
        self.unread = self.unread.saturating_sub(1);
        let said = said.trim();
        (!said.is_empty() && !is_made_up(said)).then(|| said.to_owned())
    }

    /// The user has ended it and all of its words are there.
    pub fn is_done(&self) -> bool {
        self.is_over && self.unread == 0
    }

    fn hand_on(&mut self, sound: Vec<i16>) -> Piece {
        self.unread += 1;
        let language = self.language;
        Piece { language, sound }
    }

    fn rest(&mut self) -> Option<Piece> {
        let has_words = self.last.take().is_some();
        let sound = self.speech.clip().to_vec();
        self.speech.done();
        has_words.then(|| self.hand_on(sound))
    }

    fn piece_after(&mut self, block: &[i16]) -> Option<Vec<i16>> {
        let heard = self.speech.push(block);
        let length = self.speech.clip().len() / BLOCK;
        if heard == Heard::Speech {
            self.last = Some(length - 1);
        }
        let ends_after = if length >= LONG {
            LONG_ENDS_AFTER
        } else {
            ENDS_AFTER
        };
        match heard {
            Heard::Nothing => None,
            Heard::Pause(quiet) if quiet >= ends_after => {
                let has_words = self.last.take().is_some();
                let said = self.speech.take_said();
                has_words.then_some(said)
            }
            _ if length >= LONGEST => self.cut(),
            _ => None,
        }
    }

    /// Where it is quietest in the second half; what comes after that begins
    /// the next piece.
    fn cut(&mut self) -> Option<Vec<i16>> {
        let levels: Vec<f32> = self.speech.clip().chunks(BLOCK).map(power).collect();
        let level_from = |at: usize| levels[at..at + GAP].iter().sum::<f32>();
        let quietest = (levels.len() / 2..=levels.len() - GAP)
            .min_by(|a, b| level_from(*a).total_cmp(&level_from(*b)))?;
        let end = quietest + GAP / 2;
        // The words may all lie before it, and then only quiet is left.
        self.last = self.last.and_then(|last| last.checked_sub(end));
        Some(self.speech.take_up_to(end * BLOCK))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Somebody who dictates, and the pieces that came of it.
    struct Talk {
        dictation: Dictation,
        pieces: Vec<Vec<i16>>,
        /// How many blocks were spoken.
        spoken: usize,
    }

    impl Default for Talk {
        fn default() -> Self {
            Self {
                dictation: Dictation::new("tr"),
                pieces: Vec::new(),
                spoken: 0,
            }
        }
    }

    /// Each block of speech is a little louder than the one before; some are
    /// soft, as speech is.
    fn word(at: usize) -> Vec<i16> {
        let height = 3_000 + i16::try_from(at / 4).expect("a short talk");
        let height = if at % 10 == 9 { height / 4 } else { height };
        (0..BLOCK)
            .map(|it| if it % 20 < 10 { height } else { -height })
            .collect()
    }

    fn is_loud(block: &[i16]) -> bool {
        power(block) > 500.0 * 500.0
    }

    fn milliseconds(piece: &[i16]) -> usize {
        piece.len() / BLOCK * 20
    }

    impl Talk {
        fn speak(&mut self, milliseconds: usize) -> &mut Self {
            for _ in 0..blocks(milliseconds) {
                let block = word(self.spoken);
                self.spoken += 1;
                self.take(|dictation| dictation.push(&block));
            }
            self
        }

        fn quiet(&mut self, milliseconds: usize) -> &mut Self {
            for _ in 0..blocks(milliseconds) {
                self.take(|dictation| dictation.push(&[0; BLOCK]));
            }
            self
        }

        fn end(&mut self) -> &mut Self {
            self.take(Dictation::end);
            self
        }

        fn take(&mut self, of: impl FnOnce(&mut Dictation) -> Option<Piece>) {
            let piece = of(&mut self.dictation);
            self.pieces.extend(piece.map(|it| it.sound));
        }

        /// How many blocks of speech there are in all pieces together.
        fn heard(&self) -> usize {
            let loud = |piece: &Vec<i16>| piece.chunks(BLOCK).filter(|it| is_loud(it)).count();
            self.pieces.iter().map(loud).sum()
        }
    }

    #[test]
    fn each_sentence_is_handed_on_at_the_pause_after_it() {
        let mut talk = Talk::default();
        talk.quiet(1_000).speak(2_000).quiet(600);
        assert_eq!(talk.pieces.len(), 0, "they may only draw breath");
        talk.quiet(200);
        assert_eq!(talk.pieces.len(), 1);
        talk.quiet(3_000).speak(1_000).quiet(800);
        assert_eq!(talk.pieces.len(), 2);
        assert_eq!(talk.heard(), talk.spoken);
    }

    #[test]
    fn what_was_begun_is_not_lost_when_the_user_ends_it() {
        let mut talk = Talk::default();
        talk.speak(700).end();
        assert_eq!(talk.pieces.len(), 1);
        assert_eq!(talk.heard(), talk.spoken);
        assert_eq!(talk.dictation.end(), None, "it is handed on once");
        assert_eq!(Talk::default().quiet(5_000).end().pieces.len(), 0);
    }

    #[test]
    fn dictation_is_done_once_the_words_of_every_piece_are_there() {
        let mut talk = Talk::default();
        talk.speak(1_000).quiet(800).speak(500);
        assert!(talk.dictation.is_listening());
        talk.end();
        assert!(!talk.dictation.is_listening());
        assert_eq!(talk.pieces.len(), 2);
        assert_eq!(
            talk.dictation.read(" Merhaba."),
            Some("Merhaba.".to_owned())
        );
        assert!(!talk.dictation.is_done());
        // Films end so, and no message.
        assert_eq!(talk.dictation.read("Altyazı M.K."), None);
        assert!(talk.dictation.is_done());
        assert!(!Dictation::new("tr").is_done(), "it was not ended");
    }

    #[test]
    fn another_language_is_for_what_is_said_from_then_on() {
        let mut talk = Talk::default();
        talk.speak(1_000);
        let first = talk.dictation.go_on_in("de").expect("it was begun");
        assert_eq!(first.language, "tr");
        talk.speak(1_000);
        let second = talk.dictation.end().expect("and went on");
        assert_eq!(second.language, "de");
    }

    #[test]
    fn word_that_begins_as_the_pause_ends_stays_whole() {
        let mut talk = Talk::default();
        // It is known for speech only after some blocks of it.
        talk.speak(1_000).quiet(660).speak(600).quiet(1_000);
        assert_eq!(talk.pieces.len(), 2);
        let first = &talk.pieces[0];
        assert!(!is_loud(&first[first.len() - BLOCK..]));
        assert_eq!(talk.heard(), talk.spoken);
    }

    #[test]
    fn long_talk_without_a_pause_is_cut_between_two_words_and_nothing_is_lost() {
        let mut talk = Talk::default();
        for at in 0..150 {
            // Words close together, now and then a little further apart.
            let gap = if at % 9 == 0 { 200 } else { 60 };
            talk.speak(500).quiet(gap);
        }
        talk.end();
        assert!(talk.pieces.len() >= 3);
        for (at, piece) in talk.pieces.iter().enumerate() {
            assert!(milliseconds(piece) <= 28_000);
            if at + 1 < talk.pieces.len() {
                assert!(milliseconds(piece) >= 14_000, "no crumbs");
                let end = &piece[piece.len() - 3 * BLOCK..];
                assert!(!is_loud(end), "it ends between two words");
            }
        }
        assert_eq!(talk.heard(), talk.spoken);
    }

    #[test]
    fn talk_without_any_gap_loses_nothing_and_says_nothing_twice() {
        let mut talk = Talk::default();
        talk.speak(70_000).end();
        assert!(talk.pieces.len() >= 3);
        assert_eq!(talk.heard(), talk.spoken);
        let loudness: Vec<f32> = talk
            .pieces
            .iter()
            .flat_map(|piece| piece.chunks(BLOCK))
            .map(power)
            .filter(|it| *it > 2_000.0 * 2_000.0)
            .collect();
        // Nine of them lie between two soft ones.
        assert!(loudness.windows(10).all(|it| it[0] < it[9]));
    }

    #[test]
    fn whoever_talks_for_long_is_written_at_a_shorter_pause() {
        let mut talk = Talk::default();
        talk.speak(5_000).quiet(400).speak(5_000).quiet(400);
        assert_eq!(talk.pieces.len(), 0);
        talk.speak(3_000).quiet(400);
        assert_eq!(talk.pieces.len(), 1);
    }

    #[test]
    fn quiet_that_is_left_after_a_cut_is_no_piece() {
        let mut talk = Talk::default();
        // The end of the clip falls into a pause.
        talk.speak(4_000);
        for _ in 0..46 {
            talk.quiet(20).speak(500);
        }
        talk.quiet(5_000).end();
        assert_eq!(talk.heard(), talk.spoken);
        assert!(
            talk.pieces
                .iter()
                .all(|piece| piece.chunks(BLOCK).any(is_loud))
        );
    }
}
