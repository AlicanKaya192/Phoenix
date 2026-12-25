//! What becomes of the sound, block by block: waiting for the name, then for
//! what is wanted. It takes neither the microphone nor the models itself; it
//! says what to ask them.

use crate::name::{after_name, without_first};
use crate::speech::{BLOCK, Heard, Speech};

const fn blocks(milliseconds: usize) -> usize {
    milliseconds / 20
}

/// The name takes no longer than the first; the others are for those who
/// begin slowly or say it together with what follows.
const LOOKS_FOR_THE_NAME: [usize; 3] = [blocks(800), blocks(1_400), blocks(2_400)];
/// The text is asked for here already, to be there when the pause is over.
/// Whoever goes on speaking has it asked again.
const GUESS_AFTER: usize = blocks(240);
/// So long may one think in the middle of a sentence.
const ENDS_AFTER: usize = blocks(700);
/// Whoever only calls waits for an answer; with a wish, they go on at once.
const ONLY_CALLED_AFTER: usize = blocks(460);
/// Nothing is wanted when it is quiet for so long after the name.
const WAITS_FOR: usize = blocks(8_000);
/// Whoever spoke over Phoenix goes on at once; a noise does not.
const GOES_ON_WITHIN: usize = blocks(900);
/// The model hears no more than thirty seconds.
const LONGEST: usize = blocks(28_000);

/// What the ear asks for. A `Text` that is asked anew takes the place of the
/// one before.
#[derive(Debug, Clone, PartialEq)]
pub enum Ask {
    /// The small model: is that the name?
    Name(Vec<i16>),
    /// The large one: what was said? Known by its number.
    Text(u64, Vec<i16>),
    Tell(Told),
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Told {
    /// Somebody said the name; what they want is still to come.
    Called,
    /// The name was all that was said. Whoever says it likes to hear that
    /// they were heard.
    Waits,
    /// This is wanted.
    Wants(String),
    /// Nothing came after the name, or nothing that could be understood.
    Nothing,
    /// Nobody spoke over Phoenix after all; it can go on.
    Nobody,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum State {
    /// Nobody was called.
    Waiting,
    /// The name was said, in what is being said now. `alone` while nothing
    /// follows it.
    Named { alone: bool },
    /// The name was said on its own, or the ear was told to listen: whatever
    /// comes next is meant.
    Open { quiet_for: usize },
    /// Everything is meant, until it is told to forget: Phoenix is at work
    /// for the user, who may want it another way.
    Attending,
    /// Somebody seems to speak over Phoenix, which holds its tongue until it
    /// is known what they say.
    Over { quiet_for: usize },
}

pub struct Ear {
    state: State,
    speech: Speech,
    /// How often this clip was looked at for the name.
    looks: usize,
    /// Clips the small model has not answered for yet.
    looking: usize,
    /// The number of the text that is on its way, for the clip as it is.
    asked: Option<u64>,
    /// What it said, when that came before the pause was over.
    text: Option<String>,
    over: bool,
    next: u64,
}

impl Default for Ear {
    fn default() -> Self {
        Self {
            state: State::Waiting,
            speech: Speech::default(),
            looks: 0,
            looking: 0,
            asked: None,
            text: None,
            over: false,
            next: 0,
        }
    }
}

impl Ear {
    pub fn push(&mut self, block: &[i16]) -> Vec<Ask> {
        let mut asks = Vec::new();
        // It is known what was wanted; only the words are not there yet.
        if self.over {
            return asks;
        }
        let heard = self.speech.push(block);
        let length = self.speech.clip().len() / BLOCK;
        match heard {
            Heard::Nothing => self.nothing(&mut asks),
            Heard::Speech => {
                self.drop_text();
                if let State::Named { alone } = &mut self.state {
                    *alone = false;
                }
                if self.state == State::Waiting
                    && LOOKS_FOR_THE_NAME.get(self.looks) == Some(&length)
                {
                    self.look_for_name(&mut asks);
                }
            }
            Heard::Pause(quiet) => self.pause(quiet, &mut asks),
        }
        if length >= LONGEST && !self.over {
            self.end(&mut asks);
        }
        asks
    }

    /// What the small model made of a clip.
    pub fn name_read(&mut self, said: &str) -> Vec<Ask> {
        self.looking = self.looking.saturating_sub(1);
        let Some(rest) = after_name(said).filter(|_| self.state == State::Waiting) else {
            if self.state == State::Waiting && self.speech.quiet() >= GUESS_AFTER {
                self.leave_talk();
            }
            return Vec::new();
        };
        let is_quiet = self.speech.quiet() > 0;
        if self.speech.is_speaking() {
            let alone = rest.is_empty() && is_quiet;
            self.state = State::Named { alone };
        } else {
            // The pause was over before the name was made out.
            self.open();
            return vec![Ask::Tell(Told::Called), Ask::Tell(Told::Waits)];
        }
        vec![Ask::Tell(Told::Called)]
    }

    /// What the large one made of the clip with that number.
    pub fn text_read(&mut self, number: u64, said: &str) -> Vec<Ask> {
        if self.asked != Some(number) {
            return Vec::new();
        }
        self.asked = None;
        self.text = Some(said.to_owned());
        if self.over { self.settle() } else { Vec::new() }
    }

    /// Whatever comes next is meant, without the name: the user pressed the
    /// button for it, or was asked something.
    pub fn open(&mut self) {
        self.begin_anew(State::Open { quiet_for: 0 });
    }

    /// Whatever is said from now on is meant, one thing after another.
    pub fn attend(&mut self) {
        self.begin_anew(State::Attending);
    }

    /// Somebody began to speak over Phoenix with this.
    pub fn speaks_over(&mut self, begun: &[i16]) -> Vec<Ask> {
        self.begin_anew(State::Over { quiet_for: 0 });
        begun
            .chunks(BLOCK)
            .flat_map(|block| self.push(block))
            .collect()
    }

    /// Nothing of what was heard so far is meant any more.
    pub fn forget(&mut self) {
        self.begin_anew(State::Waiting);
    }

    fn nothing(&mut self, asks: &mut Vec<Ask>) {
        let (quiet_for, waits_for, told) = match &mut self.state {
            State::Open { quiet_for } => (quiet_for, WAITS_FOR, Told::Nothing),
            State::Over { quiet_for } => (quiet_for, GOES_ON_WITHIN, Told::Nobody),
            _ => return,
        };
        *quiet_for += 1;
        if *quiet_for >= waits_for {
            self.forget();
            asks.push(Ask::Tell(told));
        }
    }

    fn pause(&mut self, quiet: usize, asks: &mut Vec<Ask>) {
        if self.state == State::Waiting {
            // A short clip was not looked at yet.
            if quiet == GUESS_AFTER && self.looks < LOOKS_FOR_THE_NAME.len() {
                self.look_for_name(asks);
            } else if quiet >= GUESS_AFTER {
                self.leave_talk();
            }
            if quiet >= ENDS_AFTER {
                self.begin_anew(State::Waiting);
            }
            return;
        }
        if self.state == (State::Named { alone: true }) {
            if quiet >= ONLY_CALLED_AFTER {
                self.open();
                asks.push(Ask::Tell(Told::Waits));
            }
            return;
        }
        // The name may have been found in the middle of the pause.
        if quiet >= GUESS_AFTER && self.asked.is_none() && self.text.is_none() {
            self.ask_text(asks);
        }
        if quiet >= ENDS_AFTER {
            self.end(asks);
        }
    }

    /// People talk on with short breaths in between. After each of them the
    /// name may come, and only at the start of a clip is it looked for.
    fn leave_talk(&mut self) {
        if self.looking == 0 {
            self.begin_anew(State::Waiting);
        }
    }

    fn end(&mut self, asks: &mut Vec<Ask>) {
        if self.state == State::Waiting {
            self.begin_anew(State::Waiting);
            return;
        }
        self.over = true;
        if self.asked.is_none() && self.text.is_none() {
            self.ask_text(asks);
        }
        if self.text.is_some() {
            asks.extend(self.settle());
        }
    }

    /// The speech is over and its words are there.
    fn settle(&mut self) -> Vec<Ask> {
        let said = self.text.take().unwrap_or_default();
        let wanted = match (after_name(&said), self.state) {
            (Some(rest), _) => rest,
            // The small model heard the name; the large one wrote another
            // word for it.
            (None, State::Named { .. }) => without_first(&said),
            (None, _) => said.trim(),
        };
        // Said again, or after a word nobody meant.
        let wanted = after_name(wanted).unwrap_or(wanted);
        let is_called = after_name(&said).is_some();
        if self.state == State::Attending {
            let told = match wanted {
                "" if is_called => vec![Ask::Tell(Told::Waits)],
                "" => Vec::new(),
                wanted => vec![Ask::Tell(Told::Wants(wanted.to_owned()))],
            };
            self.attend();
            return told;
        }
        if wanted.is_empty() && matches!(self.state, State::Over { .. }) && !is_called {
            self.forget();
            return vec![Ask::Tell(Told::Nobody)];
        }
        if wanted.is_empty() {
            // The name again, or a noise: they may still be about to say it.
            let State::Open { quiet_for } = self.state else {
                self.open();
                return vec![Ask::Tell(Told::Waits)];
            };
            self.begin_anew(State::Open { quiet_for });
            return Vec::new();
        }
        let wants = Told::Wants(wanted.to_owned());
        self.forget();
        vec![Ask::Tell(wants)]
    }

    fn look_for_name(&mut self, asks: &mut Vec<Ask>) {
        self.looks += 1;
        self.looking += 1;
        asks.push(Ask::Name(self.speech.clip().to_vec()));
    }

    fn ask_text(&mut self, asks: &mut Vec<Ask>) {
        self.next += 1;
        self.asked = Some(self.next);
        asks.push(Ask::Text(self.next, self.speech.clip().to_vec()));
    }

    fn drop_text(&mut self) {
        self.asked = None;
        self.text = None;
    }

    fn begin_anew(&mut self, state: State) {
        self.state = state;
        self.speech.done();
        self.looks = 0;
        self.over = false;
        self.drop_text();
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

    /// So many milliseconds of speech, or of quiet; what was asked for.
    fn speak(ear: &mut Ear, milliseconds: usize) -> Vec<Ask> {
        feed(ear, 3_000, milliseconds)
    }

    fn quiet(ear: &mut Ear, milliseconds: usize) -> Vec<Ask> {
        feed(ear, 0, milliseconds)
    }

    fn feed(ear: &mut Ear, height: i16, milliseconds: usize) -> Vec<Ask> {
        let block = sound(height);
        (0..blocks(milliseconds))
            .flat_map(|_| ear.push(&block))
            .collect()
    }

    #[test]
    fn who_speaks_over_phoenix_is_heard_from_their_first_word_on() {
        let mut ear = Ear::default();
        let begun: Vec<i16> = [sound(0).repeat(10), sound(3_000).repeat(10)].concat();
        assert_eq!(ear.speaks_over(&begun), []);
        let asks = quiet(&mut ear, 300);
        let [Ask::Text(number, clip)] = asks.as_slice() else {
            panic!("the words are asked for");
        };
        assert!(clip.len() > 15 * BLOCK, "with what they began with");
        assert_eq!(ear.text_read(*number, "Tamam, sus."), []);
        let told = Ask::Tell(Told::Wants("Tamam, sus.".to_owned()));
        assert_eq!(quiet(&mut ear, 500), [told]);
    }

    #[test]
    fn noise_over_phoenix_lets_it_go_on() {
        let mut ear = Ear::default();
        assert_eq!(ear.speaks_over(&sound(0)), []);
        assert_eq!(quiet(&mut ear, 1_000), [Ask::Tell(Told::Nobody)]);
        // It was loud, but there are no words in it.
        ear.speaks_over(&sound(3_000).repeat(10));
        let number = number(&quiet(&mut ear, 300));
        ear.text_read(number, "");
        assert_eq!(quiet(&mut ear, 500), [Ask::Tell(Told::Nobody)]);
    }

    fn is_name(asks: &[Ask]) -> bool {
        matches!(asks, [Ask::Name(_)])
    }

    fn number(asks: &[Ask]) -> u64 {
        match asks {
            [Ask::Text(number, _)] => *number,
            other => panic!("one text is asked for, not {} things", other.len()),
        }
    }

    fn wants(text: &str) -> Vec<Ask> {
        vec![Ask::Tell(Told::Wants(text.to_owned()))]
    }

    const CALLED: Ask = Ask::Tell(Told::Called);
    const WAITS: Ask = Ask::Tell(Told::Waits);

    #[test]
    fn it_answers_to_its_name_while_the_wish_is_still_being_said() {
        let mut ear = Ear::default();
        assert!(is_name(&speak(&mut ear, 1_000)));
        assert_eq!(ear.name_read("Finix, Paint'i"), [CALLED]);
        assert_eq!(speak(&mut ear, 1_500), []);

        // The words are asked for before the pause is over, and told once it is.
        let asked = number(&quiet(&mut ear, 400));
        assert_eq!(ear.text_read(asked, "Phoenix, Paint'i aç ve ev çiz."), []);
        assert_eq!(quiet(&mut ear, 700), wants("Paint'i aç ve ev çiz."));
        assert_eq!(quiet(&mut ear, 2_000), []);
    }

    #[test]
    fn words_that_come_late_are_told_as_soon_as_they_are_there() {
        let mut ear = Ear::default();
        speak(&mut ear, 1_000);
        ear.name_read("Phoenix saat");
        let asked = number(&quiet(&mut ear, 1_500));

        assert_eq!(
            ear.text_read(asked, "Phoenix, saat kaç?"),
            wants("saat kaç?")
        );
    }

    #[test]
    fn whoever_goes_on_after_a_short_pause_is_heard_to_the_end() {
        let mut ear = Ear::default();
        speak(&mut ear, 1_000);
        ear.name_read("Phoenix, bana");
        let first = number(&quiet(&mut ear, 500));
        assert_eq!(speak(&mut ear, 800), []);

        let second = number(&quiet(&mut ear, 500));
        // The words from before they went on come late, and are no answer.
        assert_eq!(ear.text_read(first, "Phoenix, bana"), []);
        assert_eq!(quiet(&mut ear, 700), []);
        assert_eq!(
            ear.text_read(second, "Phoenix, bana bir şiir yaz."),
            wants("bana bir şiir yaz.")
        );
    }

    #[test]
    fn name_alone_opens_the_ear_for_what_comes_next_without_the_name() {
        let mut ear = Ear::default();
        speak(&mut ear, 500);
        assert!(is_name(&quiet(&mut ear, 400)));
        assert_eq!(ear.name_read("Phoenix."), [CALLED]);
        // Sooner than any wish is over: they wait for the answer.
        assert_eq!(quiet(&mut ear, 160), [WAITS]);
        assert_eq!(quiet(&mut ear, 3_000), []);

        assert_eq!(speak(&mut ear, 1_000), []);
        let asked = number(&quiet(&mut ear, 1_100));
        assert_eq!(ear.text_read(asked, "Hava nasıl?"), wants("Hava nasıl?"));
        // It has to be called again.
        speak(&mut ear, 1_000);
        assert!(
            quiet(&mut ear, 1_100)
                .iter()
                .all(|ask| matches!(ask, Ask::Name(_)))
        );
    }

    #[test]
    fn whoever_takes_a_breath_after_the_name_is_not_answered_in_between() {
        let mut ear = Ear::default();
        speak(&mut ear, 500);
        assert!(is_name(&quiet(&mut ear, 400)));
        assert_eq!(ear.name_read("Phoenix."), [CALLED]);

        assert_eq!(speak(&mut ear, 1_000), []);
        let asked = number(&quiet(&mut ear, 1_100));
        assert_eq!(ear.text_read(asked, "Phoenix, dur."), wants("dur."));
    }

    #[test]
    fn name_the_large_model_finds_nothing_after_was_said_alone() {
        let mut ear = Ear::default();
        speak(&mut ear, 1_000);
        // The small one took the end of the name for the start of a word.
        assert_eq!(ear.name_read("Phoenix si"), [CALLED]);
        let asked = number(&quiet(&mut ear, 1_100));
        assert_eq!(ear.text_read(asked, "Phoenix."), [WAITS]);

        // Asked again, it does not ask back again.
        speak(&mut ear, 500);
        let asked = number(&quiet(&mut ear, 1_100));
        assert_eq!(ear.text_read(asked, "Phoenix."), []);
    }

    #[test]
    fn it_waits_no_longer_than_some_seconds_and_a_noise_does_not_prolong_it() {
        let mut ear = Ear::default();
        ear.open();
        assert_eq!(quiet(&mut ear, 6_000), []);
        speak(&mut ear, 200);
        let asked = number(&quiet(&mut ear, 1_100));
        assert_eq!(ear.text_read(asked, ""), []);

        assert_eq!(quiet(&mut ear, 2_500), [Ask::Tell(Told::Nothing)]);
        assert_eq!(quiet(&mut ear, 9_000), []);
    }

    #[test]
    fn talk_that_is_not_meant_for_it_never_reaches_the_large_model() {
        let mut ear = Ear::default();
        let mut asks = speak(&mut ear, 6_000);
        assert_eq!(asks.len(), LOOKS_FOR_THE_NAME.len());
        assert_eq!(ear.name_read("Yarın akşam yemekte"), []);
        asks.extend(quiet(&mut ear, 3_000));

        assert!(asks.iter().all(|ask| matches!(ask, Ask::Name(_))));
    }

    #[test]
    fn name_is_heard_also_after_a_breath_in_the_middle_of_talk() {
        let mut ear = Ear::default();
        let looks = speak(&mut ear, 2_600);
        assert_eq!(looks.len(), LOOKS_FOR_THE_NAME.len());
        for _ in looks {
            assert_eq!(ear.name_read("Duvarları boyuyorlar"), []);
        }
        assert_eq!(quiet(&mut ear, 420), []);

        let asks = speak(&mut ear, 1_000);
        let [Ask::Name(clip)] = asks.as_slice() else {
            panic!("{asks:?}");
        };
        // Nothing of the talk before is in it.
        assert!(clip.len() / BLOCK <= blocks(1_000));
        assert_eq!(ear.name_read("Phoenix saat"), [Ask::Tell(Told::Called)]);
    }

    #[test]
    fn breath_waits_for_what_the_small_model_still_reads() {
        let mut ear = Ear::default();
        let asks = speak(&mut ear, 3_000);
        assert_eq!(asks.len(), LOOKS_FOR_THE_NAME.len());
        assert_eq!(ear.name_read("Ne"), []);
        assert_eq!(ear.name_read("Ne iz"), []);
        quiet(&mut ear, 500);

        assert_eq!(ear.name_read("Phoenix ışığı aç"), [Ask::Tell(Told::Called)]);
        let asks = quiet(&mut ear, 700);
        assert!(matches!(asks.first(), Some(Ask::Text(_, clip)) if clip.len() > 2 * 16_000));
    }

    #[test]
    fn name_that_is_made_out_late_still_counts() {
        let mut ear = Ear::default();
        speak(&mut ear, 500);
        assert!(is_name(&quiet(&mut ear, 1_500)));

        assert_eq!(ear.name_read("Phoenix"), [CALLED, WAITS]);
        speak(&mut ear, 600);
        let asked = number(&quiet(&mut ear, 1_100));
        assert_eq!(ear.text_read(asked, "Dur."), wants("Dur."));
    }

    #[test]
    fn name_the_large_model_wrote_wrong_is_no_part_of_the_wish() {
        for (said, wanted) in [
            ("Oini, paint aç.", "paint aç."),
            ("Not defterini aç.", "Not defterini aç."),
            ("Evet, Phoenix, paint aç.", "paint aç."),
            ("Phoenix, Phoenix saat kaç?", "saat kaç?"),
        ] {
            let mut ear = Ear::default();
            speak(&mut ear, 1_000);
            ear.name_read("Finix, paint aç");
            let asked = number(&quiet(&mut ear, 1_100));
            assert_eq!(ear.text_read(asked, said), wants(wanted));
        }
    }

    #[test]
    fn while_it_attends_everything_is_meant_until_it_is_told_to_forget() {
        let mut ear = Ear::default();
        ear.attend();
        assert_eq!(quiet(&mut ear, 60_000), []);
        for (said, told) in [
            ("Çatısı kırmızı olsun.", wants("Çatısı kırmızı olsun.")),
            ("", vec![]),
            ("Phoenix, dur.", wants("dur.")),
            ("Phoenix.", vec![WAITS]),
        ] {
            assert_eq!(speak(&mut ear, 1_000), [], "it needs no name");
            let asked = number(&quiet(&mut ear, 1_100));
            assert_eq!(ear.text_read(asked, said), told, "{said}");
        }

        ear.forget();
        speak(&mut ear, 1_000);
        assert!(
            quiet(&mut ear, 1_100)
                .iter()
                .all(|ask| matches!(ask, Ask::Name(_)))
        );
    }

    #[test]
    fn nobody_is_listened_to_without_an_end() {
        let mut ear = Ear::default();
        ear.open();
        let asked = number(&speak(&mut ear, 40_000));
        assert_eq!(ear.text_read(asked, "uzun söz"), wants("uzun söz"));
    }

    #[test]
    fn what_was_said_before_it_was_told_to_forget_is_not_told() {
        let mut ear = Ear::default();
        ear.open();
        speak(&mut ear, 1_000);
        let asked = number(&quiet(&mut ear, 500));
        ear.forget();
        assert_eq!(ear.text_read(asked, "gizli"), []);
    }
}
