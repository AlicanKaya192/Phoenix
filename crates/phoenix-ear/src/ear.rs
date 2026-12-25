//! What becomes of the sound, block by block: waiting for the name, then for
//! what is wanted. It takes neither the microphone nor the models itself; it
//! says what to ask them.

use crate::made_up::is_made_up;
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
/// One wish follows the other; for so long after one nobody has to say the
/// name again.
const FOLLOWS_WITHIN: usize = blocks(3_000);
/// Whoever began to speak so shortly before it was to listen, meant it.
const JUST_BEGUN: usize = blocks(2_000);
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
    /// They have just said what they want, and may go on with something else.
    After { quiet_for: usize },
}

pub struct Ear {
    state: State,
    /// Everything is meant again, once this is heard to its end.
    attends: bool,
    /// The user sees that they are heard.
    is_shown: bool,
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
            attends: false,
            is_shown: false,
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
            self.begin_anew(State::Open { quiet_for: 0 });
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
        let said = if is_made_up(said) { "" } else { said };
        self.text = Some(said.to_owned());
        if self.over { self.settle() } else { Vec::new() }
    }

    /// What the user means so far, while it is not sure yet that they are at
    /// the end: the pause may be one for a breath.
    pub fn meant_so_far(&self) -> Option<&str> {
        let wanted = self.wanted_in(self.text.as_deref()?);
        (!wanted.is_empty()).then_some(wanted)
    }

    /// Phoenix knows that nothing can follow what is meant so far: nobody
    /// waits for the end of the pause. Whoever went on meanwhile is heard to
    /// the end as ever.
    pub fn take(&mut self) -> Vec<Ask> {
        let mut asks = Vec::new();
        if self.meant_so_far().is_some() {
            self.end(&mut asks);
        }
        asks
    }

    /// Whatever comes next is meant, without the name: the user pressed the
    /// button for it, or was asked something.
    pub fn open(&mut self) {
        self.attends = false;
        self.listen(State::Open { quiet_for: 0 });
    }

    /// Whatever is said from now on is meant, one thing after another.
    pub fn attend(&mut self) {
        self.attends = true;
        self.listen(State::Attending);
    }

    /// What has begun is heard to its end: from out there nobody knows that
    /// the user is just saying something.
    fn listen(&mut self, state: State) {
        let has_just_begun = self.state == State::Waiting
            && self.speech.is_speaking()
            && self.speech.clip().len() <= JUST_BEGUN * BLOCK;
        match self.state {
            State::Named { .. } | State::Over { .. } => {}
            _ if self.hears_the_user() || has_just_begun => self.state = state,
            _ => self.begin_anew(state),
        }
    }

    /// Something is being said that is meant, or its words are not there yet.
    fn hears_the_user(&self) -> bool {
        match self.state {
            State::Waiting => false,
            State::Named { .. } | State::Over { .. } => true,
            State::Open { .. } | State::Attending | State::After { .. } => {
                self.over || self.speech.is_speaking()
            }
        }
    }

    /// Phoenix begins to speak. Whether it is to hold its tongue, for the user
    /// was sooner.
    pub fn phoenix_speaks(&mut self) -> bool {
        let is_late = self.hears_the_user();
        if is_late {
            self.state = State::Over { quiet_for: 0 };
        } else {
            self.begin_anew(State::Waiting);
        }
        self.is_shown = is_late;
        is_late
    }

    /// Whether nobody speaks to Phoenix: what is heard while it goes on is its
    /// own voice again.
    pub fn is_idle(&self) -> bool {
        match self.state {
            State::Waiting | State::Attending | State::After { .. } => {
                !self.over && !self.speech.is_speaking()
            }
            State::Named { .. } | State::Open { .. } | State::Over { .. } => false,
        }
    }

    /// Something else takes what is said from now on. What was begun is not
    /// heard to its end; whoever was waited for still is, after that.
    pub fn turn_away(&mut self) {
        self.looking = 0;
        self.begin_anew(match self.state {
            State::Named { .. } | State::Over { .. } if self.attends => State::Attending,
            State::Named { .. } | State::Over { .. } => State::Waiting,
            other => other,
        });
    }

    /// Whether the user, who sees that they are heard, is not any more, and
    /// nothing of what was `told` says so.
    pub fn gave_up(&mut self, told: &[Ask]) -> bool {
        let is_heard = matches!(
            self.state,
            State::Named { .. } | State::Open { .. } | State::Over { .. }
        );
        let last = told.iter().rev().find_map(|ask| match ask {
            Ask::Tell(told) => Some(matches!(told, Told::Called | Told::Waits)),
            _ => None,
        });
        let was_shown = self.is_shown;
        self.is_shown = last.unwrap_or(was_shown) || is_heard;
        if last.is_none() && was_shown && !is_heard {
            self.is_shown = false;
            return true;
        }
        false
    }

    /// Somebody began to speak over Phoenix with this.
    pub fn speaks_over(&mut self, begun: &[i16]) -> Vec<Ask> {
        self.begin_anew(State::Over { quiet_for: 0 });
        begun
            .chunks(BLOCK)
            .flat_map(|block| self.push(block))
            .collect()
    }

    /// Nothing more is meant without the name. Whoever called it, speaks over
    /// it or adds something to the work that just ended is heard to the end.
    pub fn forget(&mut self) {
        self.attends = false;
        match self.state {
            State::Named { .. } | State::Over { .. } => {}
            State::Attending if self.hears_the_user() => {
                self.state = State::After { quiet_for: 0 };
            }
            _ => self.begin_anew(State::Waiting),
        }
    }

    fn nothing(&mut self, asks: &mut Vec<Ask>) {
        let (quiet_for, waits_for, told) = match &mut self.state {
            State::Open { quiet_for } => (quiet_for, WAITS_FOR, Some(Told::Nothing)),
            State::Over { quiet_for } => (quiet_for, GOES_ON_WITHIN, Some(Told::Nobody)),
            State::After { quiet_for } => (quiet_for, FOLLOWS_WITHIN, None),
            _ => return,
        };
        *quiet_for += 1;
        if *quiet_for >= waits_for {
            self.begin_anew(State::Waiting);
            asks.extend(told.map(Ask::Tell));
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
                self.begin_anew(State::Open { quiet_for: 0 });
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
        let wanted = self.wanted_in(&said);
        let is_called = after_name(&said).is_some();
        if self.state == State::Attending {
            let told = match wanted {
                "" if is_called => vec![Ask::Tell(Told::Waits)],
                "" => Vec::new(),
                wanted => vec![Ask::Tell(Told::Wants(wanted.to_owned()))],
            };
            self.begin_anew(State::Attending);
            return told;
        }
        if wanted.is_empty() && matches!(self.state, State::Over { .. }) && !is_called {
            self.begin_anew(State::Waiting);
            return vec![Ask::Tell(Told::Nobody)];
        }
        if wanted.is_empty() {
            // The name again, or a noise: they may still be about to say it.
            let state = match self.state {
                State::Open { .. } if is_called => State::Open { quiet_for: 0 },
                State::Open { .. } => self.state,
                State::After { .. } if !is_called => self.state,
                _ => {
                    self.begin_anew(State::Open { quiet_for: 0 });
                    return vec![Ask::Tell(Told::Waits)];
                }
            };
            self.begin_anew(state);
            return Vec::new();
        }
        let wants = Told::Wants(wanted.to_owned());
        self.begin_anew(if self.attends {
            State::Attending
        } else {
            State::After { quiet_for: 0 }
        });
        vec![Ask::Tell(wants)]
    }

    /// Without the name before it.
    fn wanted_in<'a>(&self, said: &'a str) -> &'a str {
        let wanted = match (after_name(said), self.state) {
            (Some(rest), _) => rest,
            // The small model heard the name; the large one wrote another
            // word for it.
            (None, State::Named { .. }) => without_first(said),
            (None, _) => said.trim(),
        };
        // Said again, or after a word nobody meant.
        after_name(wanted).unwrap_or(wanted)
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
    fn who_turns_to_dictation_has_nothing_of_it_taken_for_a_wish() {
        let mut ear = Ear::default();
        speak(&mut ear, 1_000);
        assert_eq!(ear.name_read("Phoenix, bana"), [CALLED]);
        assert!(!ear.gave_up(&[CALLED]));
        ear.turn_away();
        assert!(ear.gave_up(&[]), "the island is told that nobody is heard");
        // What was said before it is not joined to what comes after.
        assert_eq!(quiet(&mut ear, 2_000), []);

        // Whoever was waited for still is.
        ear.open();
        speak(&mut ear, 500);
        ear.turn_away();
        speak(&mut ear, 1_000);
        let asked = number(&quiet(&mut ear, 300));
        ear.text_read(asked, "Evet, olur.");
        assert_eq!(quiet(&mut ear, 700), wants("Evet, olur."));

        ear.attend();
        ear.speaks_over(&sound(3_000).repeat(10));
        ear.turn_away();
        assert_eq!(quiet(&mut ear, 2_000), []);
    }

    #[test]
    fn noise_over_phoenix_lets_it_go_on() {
        let mut ear = Ear::default();
        assert_eq!(ear.speaks_over(&sound(0)), []);
        assert!(!ear.is_idle(), "somebody may be about to speak");
        assert_eq!(quiet(&mut ear, 1_000), [Ask::Tell(Told::Nobody)]);
        assert!(ear.is_idle());
        // It was loud, but there are no words in it.
        ear.speaks_over(&sound(3_000).repeat(10));
        let number = number(&quiet(&mut ear, 300));
        ear.text_read(number, "");
        assert!(!ear.is_idle(), "they may go on");
        assert_eq!(quiet(&mut ear, 500), [Ask::Tell(Told::Nobody)]);
        assert!(ear.is_idle());
        ear.open();
        assert!(!ear.is_idle(), "it waits for them");
        ear.attend();
        assert!(ear.is_idle());
        ear.push(&sound(3_000).repeat(10));
        speak(&mut ear, 200);
        assert!(!ear.is_idle());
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
    fn wish_is_taken_before_the_pause_is_over_when_nothing_can_follow_it() {
        let mut ear = Ear::default();
        assert_eq!(ear.meant_so_far(), None);
        ear.attend();
        speak(&mut ear, 1_000);
        let asked = number(&quiet(&mut ear, 300));
        assert_eq!(ear.meant_so_far(), None);
        assert_eq!(ear.take(), []);
        ear.text_read(asked, "Phoenix, sesi kıs.");
        assert_eq!(ear.meant_so_far(), Some("sesi kıs."));
        assert_eq!(ear.take(), wants("sesi kıs."));
        // It is told once, and the next wish is heard.
        assert_eq!(ear.take(), []);
        assert_eq!(quiet(&mut ear, 1_000), []);
        speak(&mut ear, 1_000);
        let asked = number(&quiet(&mut ear, 300));
        ear.text_read(asked, "Saat");
        speak(&mut ear, 500);
        // They went on: what was meant so far is only the half of it.
        assert_eq!(ear.meant_so_far(), None);
        assert_eq!(ear.take(), []);
        let asked = number(&quiet(&mut ear, 300));
        ear.text_read(asked, "Saat kaçta toplantım var?");
        assert_eq!(quiet(&mut ear, 700), wants("Saat kaçta toplantım var?"));
    }

    #[test]
    fn nothing_is_meant_by_talk_without_the_name() {
        let mut ear = Ear::default();
        speak(&mut ear, 1_000);
        assert_eq!(ear.meant_so_far(), None);
        assert_eq!(ear.take(), []);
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
        // After a while it has to be called again.
        assert_eq!(quiet(&mut ear, 4_000), []);
        speak(&mut ear, 1_000);
        assert!(
            quiet(&mut ear, 1_100)
                .iter()
                .all(|ask| matches!(ask, Ask::Name(_)))
        );
    }

    #[test]
    fn whoever_says_the_name_again_has_all_the_time_again() {
        for (said, is_heard) in [("Phoenix.", true), ("Hım.", false)] {
            let mut ear = Ear::default();
            ear.open();
            assert_eq!(quiet(&mut ear, 6_000), []);
            speak(&mut ear, 800);
            let asks = quiet(&mut ear, 700);
            assert_eq!(ear.text_read(number(&asks), said), [], "{said}");
            let closed = quiet(&mut ear, 4_000);
            assert_eq!(closed.is_empty(), is_heard, "{said}: {closed:?}");
        }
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
    /// Says it, and has it read at once.
    fn say(ear: &mut Ear, text: &str) -> Vec<Ask> {
        let mut told = speak(ear, 800);
        told.extend(quiet(ear, 1_100));
        answer(ear, told, text)
    }

    /// The texts and names that were asked for are read as that.
    fn answer(ear: &mut Ear, asks: Vec<Ask>, text: &str) -> Vec<Ask> {
        let read = |ask| match ask {
            Ask::Text(number, _) => ear.text_read(number, text),
            Ask::Name(_) => ear.name_read(text),
            told => vec![told],
        };
        asks.into_iter().flat_map(read).collect()
    }

    #[test]
    fn what_the_user_has_begun_to_say_is_heard_whatever_phoenix_does_meanwhile() {
        for (began, goes_on) in [
            // The work ends as they add something to it.
            (Ear::attend as fn(&mut Ear), Ear::forget as fn(&mut Ear)),
            (Ear::attend, Ear::open),
            (Ear::attend, Ear::attend),
            // They answer before Phoenix has settled to listen.
            (Ear::open, Ear::open),
            (Ear::open, Ear::attend),
        ] {
            let mut ear = Ear::default();
            began(&mut ear);
            speak(&mut ear, 600);
            goes_on(&mut ear);
            assert_eq!(say(&mut ear, "Bir de ağaç çiz."), wants("Bir de ağaç çiz."));

            // Also when only the words are still to come.
            let mut ear = Ear::default();
            began(&mut ear);
            speak(&mut ear, 600);
            let asked = number(&quiet(&mut ear, 1_100));
            goes_on(&mut ear);
            assert_eq!(ear.text_read(asked, "Dur."), wants("Dur."));
        }
    }

    #[test]
    fn who_calls_it_is_heard_also_when_it_was_just_told_to_forget() {
        for order in [Ear::forget as fn(&mut Ear), Ear::open, Ear::attend] {
            let mut ear = Ear::default();
            speak(&mut ear, 1_000);
            assert_eq!(ear.name_read("Phoenix, Paint'i"), [CALLED]);
            order(&mut ear);
            let told = say(&mut ear, "Phoenix, Paint'i aç.");
            assert_eq!(told, wants("Paint'i aç."));
        }
    }

    #[test]
    fn one_wish_follows_the_other_without_the_name() {
        let mut ear = Ear::default();
        ear.open();
        assert_eq!(say(&mut ear, "Sesi kıs."), wants("Sesi kıs."));
        assert_eq!(say(&mut ear, "Müziği durdur."), wants("Müziği durdur."));
        assert_eq!(say(&mut ear, ""), []);
        assert_eq!(say(&mut ear, "Phoenix."), [WAITS]);
        assert_eq!(say(&mut ear, "Saat kaç?"), wants("Saat kaç?"));
        // Not for long, and nobody is told that it is over.
        assert_eq!(quiet(&mut ear, 4_000), []);
        assert_eq!(say(&mut ear, "Yarın gelirim."), []);
    }

    #[test]
    fn who_was_sent_away_hears_nothing_more_without_the_name() {
        let mut ear = Ear::default();
        ear.open();
        say(&mut ear, "Geri çekil.");
        ear.forget();
        assert_eq!(say(&mut ear, "Yarın gelirim."), []);
    }

    #[test]
    fn what_was_said_as_it_began_to_listen_belongs_to_it_unless_it_is_old() {
        for (before, is_meant) in [(600, true), (6_000, false)] {
            let mut ear = Ear::default();
            let asks = speak(&mut ear, before);
            answer(&mut ear, asks, "bir şeyler");
            ear.open();
            let asks = quiet(&mut ear, 1_100);
            let told = answer(&mut ear, asks, "Evet.");
            assert_eq!(told, if is_meant { wants("Evet.") } else { vec![] });
        }
    }

    #[test]
    fn phoenix_that_begins_to_speak_takes_no_word_from_the_user() {
        for begin in [Ear::open as fn(&mut Ear), Ear::attend] {
            let mut ear = Ear::default();
            begin(&mut ear);
            assert!(!ear.phoenix_speaks(), "nobody says anything");
            begin(&mut ear);
            speak(&mut ear, 400);
            assert!(ear.phoenix_speaks(), "it is to hold its tongue");
            assert!(ear.phoenix_speaks(), "also when it begins once more");
            assert_eq!(say(&mut ear, "Hayır, mavi."), wants("Hayır, mavi."));
        }
        let mut ear = Ear::default();
        ear.open();
        speak(&mut ear, 200);
        assert!(ear.phoenix_speaks());
        let asks = quiet(&mut ear, 1_100);
        assert_eq!(answer(&mut ear, asks, ""), [Ask::Tell(Told::Nobody)]);
    }

    #[test]
    fn phoenix_that_speaks_itself_is_not_told_as_the_end_of_listening() {
        let mut ear = Ear::default();
        ear.open();
        assert!(!ear.gave_up(&[]));
        ear.phoenix_speaks();
        assert!(!ear.gave_up(&[]));
        ear.open();
        assert!(!ear.gave_up(&[]));
        ear.forget();
        assert!(ear.gave_up(&[]));
        assert!(!ear.gave_up(&[]), "once is enough");
    }

    #[test]
    fn it_goes_on_attending_after_somebody_spoke_over_phoenix() {
        let mut ear = Ear::default();
        ear.attend();
        speak(&mut ear, 400);
        assert!(ear.phoenix_speaks());
        assert_eq!(say(&mut ear, "Hayır, mavi."), wants("Hayır, mavi."));
        assert_eq!(quiet(&mut ear, 20_000), []);
        assert_eq!(say(&mut ear, "Bir de ağaç."), wants("Bir de ağaç."));
    }

    #[test]
    fn sentences_the_model_makes_up_of_a_noise_are_no_wish() {
        for made_up in [
            "İzlediğiniz için teşekkür ederim.",
            "Altyazı M.K.",
            "Thanks for watching!",
        ] {
            let mut ear = Ear::default();
            ear.attend();
            assert_eq!(say(&mut ear, made_up), [], "{made_up}");
        }
        let mut ear = Ear::default();
        ear.attend();
        assert_eq!(say(&mut ear, "Teşekkür ederim."), wants("Teşekkür ederim."));
    }

    /// Whatever happens in whatever order: whoever sees that they are heard
    /// gets to know when they are not any more.
    #[test]
    fn nobody_is_left_waiting_for_an_ear_that_hears_no_more() {
        let mut seed = 7_u32;
        let mut any = move |of: u32| {
            seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            (seed >> 16) % of
        };
        for round in 0..400 {
            let mut ear = Ear::default();
            let mut is_shown = false;
            let mut path = Vec::new();
            let see = |ear: &mut Ear, asks: Vec<Ask>, is_shown: &mut bool| {
                let gave_up = ear.gave_up(&asks);
                for ask in asks {
                    *is_shown = matches!(ask, Ask::Tell(Told::Called | Told::Waits));
                }
                *is_shown &= !gave_up;
            };
            for _ in 0..12 {
                let step = any(7);
                path.push(step);
                let asks = match step {
                    0 | 1 => {
                        let asks = speak(&mut ear, 200 + any(1_500) as usize);
                        answer(&mut ear, asks, ["Phoenix", "Sesi kıs", ""][any(3) as usize])
                    }
                    2 => {
                        let asks = quiet(&mut ear, 100 + any(1_500) as usize);
                        answer(&mut ear, asks, ["Phoenix", "Sesi kıs", ""][any(3) as usize])
                    }
                    3 => {
                        ear.open();
                        is_shown = true;
                        Vec::new()
                    }
                    4 => {
                        ear.attend();
                        Vec::new()
                    }
                    5 => {
                        ear.forget();
                        Vec::new()
                    }
                    _ => {
                        // The page sees it speak, or that somebody speaks over it.
                        is_shown = ear.phoenix_speaks();
                        Vec::new()
                    }
                };
                see(&mut ear, asks, &mut is_shown);
            }
            for _ in 0..12 {
                let asks = quiet(&mut ear, 1_000);
                let asks = answer(&mut ear, asks, "");
                see(&mut ear, asks, &mut is_shown);
            }
            assert!(!is_shown, "round {round}: {path:?}");
        }
    }
}
