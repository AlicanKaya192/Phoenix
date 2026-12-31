//! What becomes of the sound, block by block: waiting for the name, then for
//! what is wanted. It takes neither the microphone nor the models itself; it
//! says what to ask them.

use crate::made_up::is_made_up;
use crate::name::{NAME, after_call, without_first};
use crate::speech::{BLOCK, Heard, Speech};
use std::cmp::Ordering;
use std::collections::VecDeque;

const fn blocks(milliseconds: usize) -> usize {
    milliseconds / 20
}

/// The name takes no longer than the first; the others are for those who
/// begin slowly or say it together with what follows.
const LOOKS_FOR_THE_NAME: [usize; 3] = [blocks(800), blocks(1_400), blocks(2_400)];
/// Where talk or a film goes on without a pause, the name may come at any
/// moment of it: so it is looked for again each time after so long, in no more
/// than what was heard last.
const LOOKS_AGAIN_AFTER: usize = blocks(800);
const LOOKS_AT_THE_LAST: usize = blocks(2_400);
/// So many looks may wait for the small model. On a slow computer talk that
/// goes on would ask for more than it can answer, and whoever calls then would
/// be heard once all of that is done.
const MOST_LOOKS_WAITING: usize = 4;
/// The text is asked for here already, to be there when the pause is over.
/// Whoever goes on speaking has it asked again.
const GUESS_AFTER: usize = blocks(240);
/// So long may one think in the middle of a sentence.
const ENDS_AFTER: usize = blocks(700);
/// Whoever only calls waits for an answer; with a wish, they go on at once.
const ONLY_CALLED_AFTER: usize = blocks(460);
/// The name takes no longer, with the quiet before and after it.
const NAME_TAKES: usize = blocks(1_900);
/// Nothing is wanted when it is quiet for so long after the name.
const WAITS_FOR: usize = blocks(8_000);
/// Whoever spoke over Phoenix goes on at once; a noise does not.
const GOES_ON_WITHIN: usize = blocks(900);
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
    /// This is wanted: one said the name before it, or was waited for.
    Wants(String),
    /// This was said without the name while a question of Phoenix's stands.
    /// It may be the answer; if it is none, it was said to somebody else.
    Answers(String),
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
    /// The name was said on its own, or the ear was told to listen: the next
    /// thing said is meant, and only that.
    Open { quiet_for: usize },
    /// A question of Phoenix's stands. Whatever is said may be the answer.
    Asked,
    /// The question went while somebody was saying something. It is heard to
    /// its end, for the name may be in it; without that it is nobody's.
    Unasked,
    /// Somebody seems to answer over Phoenix, which holds its tongue until it
    /// is known what they say.
    Over { quiet_for: usize },
}

/// What is taken without the name, as long as Phoenix does not say otherwise.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Without {
    Nothing,
    /// The next thing said.
    One,
    /// Any answer to the question that stands.
    Answers,
}

pub struct Ear {
    state: State,
    without: Without,
    /// The name was all that was said, and what is wanted is still to come.
    called: bool,
    /// Phoenix speaks itself.
    speaks: bool,
    /// This clip is what somebody says over it.
    is_over_phoenix: bool,
    /// The user sees that they are heard.
    is_shown: bool,
    speech: Speech,
    /// How often this clip was looked at for the name.
    looks: usize,
    /// How long it was then.
    looked_at: usize,
    /// Where in this clip each of those begins that the small model has not
    /// answered for yet.
    looking: VecDeque<usize>,
    /// The end of what was said is still to be looked at, once there is room.
    looks_later: bool,
    /// The small model heard the name alone in what is taken for a wish.
    is_only_the_name: bool,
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
            without: Without::Nothing,
            called: false,
            speaks: false,
            is_over_phoenix: false,
            is_shown: false,
            speech: Speech::default(),
            looks: 0,
            looked_at: 0,
            looking: VecDeque::new(),
            looks_later: false,
            is_only_the_name: false,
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
        self.speech.listen_to_the_user(self.state != State::Waiting);
        let heard = self.speech.push(block);
        let length = self.speech.clip().len() / BLOCK;
        match heard {
            Heard::Nothing => self.nothing(&mut asks),
            Heard::Speech => {
                self.looks_later = false;
                self.drop_text();
                if let State::Named { alone } = &mut self.state {
                    *alone = false;
                }
                if self.state == State::Waiting {
                    if self.speech.somebody_nearer_begins() {
                        self.looks = 0;
                        self.looking.iter_mut().for_each(|at| *at = 0);
                    } else if self.looking.len() < MOST_LOOKS_WAITING
                        && length >= self.looks_next_at()
                    {
                        self.look_for_name(&mut asks);
                    }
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
        let begins = self.looking.pop_front().unwrap_or_default();
        if matches!(self.state, State::Open { .. }) {
            self.is_only_the_name = after_call(said) == Some("");
            if let Some(text) = self.text.as_mut().filter(|_| self.is_only_the_name) {
                NAME.clone_into(text);
            }
            return Vec::new();
        }
        let Some(rest) = after_call(said).filter(|_| self.state == State::Waiting) else {
            if self.state == State::Waiting && self.looks_later {
                let mut asks = Vec::new();
                self.look_for_name(&mut asks);
                return asks;
            }
            // Over Phoenix there is no pause to wait for: its own voice may
            // fill it. Whoever still speaks is noticed again at once.
            let is_no_call = self.is_over_phoenix && self.looks >= LOOKS_FOR_THE_NAME.len();
            if self.state == State::Waiting && (self.speech.quiet() >= GUESS_AFTER || is_no_call) {
                self.leave_talk();
            }
            return Vec::new();
        };
        // What was said before the call is no part of the wish.
        self.speech.take_up_to(begins);
        if !self.speech.is_over_somebody() {
            self.speech.nothing_is_behind();
        }
        let quiet = self.speech.quiet();
        let alone = rest.is_empty() && quiet > 0;
        if !self.speech.is_speaking() || alone && quiet >= ENDS_AFTER {
            // The pause was over before the name was made out.
            self.wait_for_the_wish();
            return vec![Ask::Tell(Told::Called), Ask::Tell(Told::Waits)];
        }
        self.state = State::Named { alone };
        vec![Ask::Tell(Told::Called)]
    }

    /// What the large one made of the clip with that number.
    pub fn text_read(&mut self, number: u64, said: &str) -> Vec<Ask> {
        if self.asked != Some(number) {
            return Vec::new();
        }
        self.asked = None;
        let said = match said {
            // The large one is not told the name, and over music writes words
            // for it that nobody said.
            _ if self.is_only_the_name => NAME,
            _ if is_made_up(said) => "",
            _ => said,
        };
        self.text = Some(said.to_owned());
        if self.over { self.settle() } else { Vec::new() }
    }

    /// What the user means so far, while it is not sure yet that they are at
    /// the end: the pause may be one for a breath.
    pub fn meant_so_far(&self) -> Option<Told> {
        let said = self.text.as_deref()?;
        let wanted = self.wanted_in(said);
        if wanted.is_empty() {
            None
        } else if self.is_meant(said) {
            Some(Told::Wants(wanted.to_owned()))
        } else {
            self.may_answer().then(|| Told::Answers(wanted.to_owned()))
        }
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

    /// The next thing said is meant, without the name: the user was asked
    /// something, or pressed the button for it.
    pub fn open(&mut self) {
        self.without = Without::One;
        self.learn_what_is_behind();
        let has_just_begun = self.state == State::Waiting
            && !self.speaks
            && self.speech.is_speaking()
            && self.speech.clip().len() <= JUST_BEGUN * BLOCK;
        if has_just_begun {
            self.state = State::Open { quiet_for: 0 };
        } else {
            self.listen();
        }
    }

    /// Phoenix asked something that is answered with a yes or a no. Until it
    /// is told to forget, whatever is said without the name is told as what it
    /// may be: an answer. What was begun before it asked is none.
    pub fn ask(&mut self) {
        self.without = Without::Answers;
        self.learn_what_is_behind();
        self.listen();
    }

    /// Talk that went on for a while without the name is a film, or others in
    /// the room. Whoever began just now may be the user, and Phoenix's own
    /// voice is not there for long.
    fn learn_what_is_behind(&mut self) {
        if self.state != State::Waiting || self.speaks || self.may_be_called() {
            return;
        }
        if self.speech.is_speaking() {
            self.speech.learn_what_is_behind();
        } else {
            self.speech.nothing_is_behind();
        }
    }

    /// What has begun is heard to its end: from out there nobody knows that
    /// the user is just saying something. While Phoenix speaks, only who speaks
    /// over it is heard, and after that whoever is waited for.
    fn listen(&mut self) {
        if !self.hears_the_user() && !self.may_be_called() {
            self.rest();
        }
    }

    /// Something is being said that may be meant, or its words are not there
    /// yet.
    fn hears_the_user(&self) -> bool {
        match self.state {
            State::Waiting => false,
            State::Named { .. } | State::Over { .. } => true,
            State::Open { .. } | State::Asked | State::Unasked => {
                self.over || self.speech.is_speaking()
            }
        }
    }

    /// Whether the name may still be found in what is being said.
    fn may_be_called(&self) -> bool {
        self.state == State::Waiting
            && self.speech.is_speaking()
            && match self.looks.cmp(&LOOKS_FOR_THE_NAME.len()) {
                Ordering::Less => true,
                Ordering::Equal => !self.looking.is_empty(),
                // Of talk without an end nobody waits for the end.
                Ordering::Greater => false,
            }
    }

    /// Phoenix begins to speak. Whether it is to hold its tongue, for the user
    /// was sooner.
    pub fn phoenix_speaks(&mut self) -> bool {
        self.speaks = true;
        let is_late = self.hears_the_user();
        if is_late {
            self.state = State::Over { quiet_for: 0 };
        } else if self.may_be_called() {
            self.is_over_phoenix = true;
        } else {
            self.rest();
        }
        self.is_shown = is_late;
        is_late
    }

    /// Phoenix has said everything. Whoever it waits for is heard from now on.
    pub fn phoenix_is_done(&mut self) {
        self.speaks = false;
        self.is_over_phoenix = false;
        if self.state == State::Waiting && !self.may_be_called() {
            self.rest();
        }
        self.is_shown |= self.waits_for_somebody();
    }

    /// Whether nobody speaks to Phoenix: what is heard while it goes on is its
    /// own voice again.
    pub fn is_idle(&self) -> bool {
        match self.state {
            State::Waiting | State::Asked | State::Unasked => {
                !self.over && !self.speech.is_speaking()
            }
            State::Named { .. } | State::Open { .. } | State::Over { .. } => false,
        }
    }

    /// Something else takes what is said from now on. What was begun is not
    /// heard to its end; whoever was waited for still is, after that.
    pub fn turn_away(&mut self) {
        self.looking.clear();
        self.rest();
    }

    /// Whether the user, who sees that they are heard, is not any more, and
    /// nothing of what was `told` says so.
    pub fn gave_up(&mut self, told: &[Ask]) -> bool {
        let is_heard = matches!(
            self.state,
            State::Named { .. } | State::Open { .. } | State::Over { .. }
        ) || self.waits_for_somebody();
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

    /// Whoever speaks next is meant, once what is being said is over.
    fn waits_for_somebody(&self) -> bool {
        !self.speaks && (self.called || self.without == Without::One)
    }

    /// Whether whoever speaks over Phoenix now may be answering it, so that it
    /// holds its tongue at once. Anybody else has to say its name first.
    pub fn is_answered_over(&self) -> bool {
        self.called || self.without != Without::Nothing
    }

    /// Somebody began to speak over Phoenix with this.
    pub fn speaks_over(&mut self, begun: &[i16]) -> Vec<Ask> {
        self.begin_anew(if self.is_answered_over() {
            State::Over { quiet_for: 0 }
        } else {
            State::Waiting
        });
        self.is_over_phoenix = self.speaks;
        begun
            .chunks(BLOCK)
            .flat_map(|block| self.push(block))
            .collect()
    }

    /// Nothing more is meant without the name. What is being said is heard to
    /// its end, for the name may be in it.
    pub fn forget(&mut self) {
        self.without = Without::Nothing;
        self.called = false;
        match self.state {
            State::Named { .. } => {}
            _ if self.hears_the_user() => self.state = State::Unasked,
            _ if self.may_be_called() => {}
            _ => self.rest(),
        }
    }

    fn nothing(&mut self, asks: &mut Vec<Ask>) {
        let (quiet_for, waits_for, told) = match &mut self.state {
            State::Open { quiet_for } => (quiet_for, WAITS_FOR, Told::Nothing),
            State::Over { quiet_for } => (quiet_for, GOES_ON_WITHIN, Told::Nobody),
            _ => return,
        };
        *quiet_for += 1;
        if *quiet_for >= waits_for {
            if told == Told::Nothing {
                self.was_heard();
            }
            self.rest();
            asks.push(Ask::Tell(told));
        }
    }

    fn pause(&mut self, quiet: usize, asks: &mut Vec<Ask>) {
        if self.state == State::Waiting {
            // The last of it was not looked at yet.
            if quiet == GUESS_AFTER {
                self.look_for_name(asks);
            } else if quiet >= GUESS_AFTER {
                self.leave_talk();
            }
            // A short wish is over before the small model has found the name
            // in it: nothing of it is thrown away until then.
            if quiet >= ENDS_AFTER && self.looking.is_empty() {
                self.rest();
            }
            return;
        }
        if self.state == (State::Named { alone: true }) {
            if quiet >= ONLY_CALLED_AFTER {
                self.wait_for_the_wish();
                asks.push(Ask::Tell(Told::Waits));
            }
            return;
        }
        // The name may have been found in the middle of the pause.
        if quiet >= GUESS_AFTER && self.asked.is_none() && self.text.is_none() {
            self.ask_text(asks);
        }
        // Nobody who only called waits longer than it takes to know that.
        if quiet >= ENDS_AFTER || quiet >= ONLY_CALLED_AFTER && self.is_only_called() {
            self.end(asks);
        }
    }

    /// Whether the name is all there is, by the words of the large model.
    fn is_only_called(&self) -> bool {
        self.text
            .as_deref()
            .is_some_and(|said| after_call(said) == Some(""))
    }

    /// People talk on with short breaths in between. After each of them the
    /// name may come, and only at the start of a clip is it looked for.
    fn leave_talk(&mut self) {
        if self.looking.is_empty() {
            self.rest();
        }
    }

    fn end(&mut self, asks: &mut Vec<Ask>) {
        if self.state == State::Waiting {
            self.rest();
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
        let wanted = self.wanted_in(&said).to_owned();
        let is_called = after_call(&said).is_some();
        if !wanted.is_empty() {
            let told = if self.is_meant(&said) {
                self.was_heard();
                vec![Ask::Tell(Told::Wants(wanted))]
            } else if self.may_answer() {
                vec![Ask::Tell(Told::Answers(wanted))]
            } else {
                Vec::new()
            };
            self.rest();
            return told;
        }
        match self.state {
            // A noise: they may still be about to say it. Whoever says the name
            // once more does not know that they were heard, and is told so.
            state @ State::Open { .. } if !is_called => {
                self.begin_anew(state);
                Vec::new()
            }
            State::Over { .. } if !is_called => {
                self.rest();
                vec![Ask::Tell(Told::Nobody)]
            }
            State::Asked | State::Unasked if !is_called => {
                self.rest();
                Vec::new()
            }
            _ => {
                self.wait_for_the_wish();
                vec![Ask::Tell(Told::Waits)]
            }
        }
    }

    /// Whether that was said to Phoenix, and not only perhaps.
    fn is_meant(&self, said: &str) -> bool {
        match self.state {
            State::Named { .. } | State::Open { .. } => true,
            _ if after_call(said).is_some() => true,
            State::Over { .. } => self.called || self.without == Without::One,
            State::Waiting | State::Asked | State::Unasked => false,
        }
    }

    /// Whether it may be the answer to the question that stands: what was begun
    /// while another one stood is not.
    fn may_answer(&self) -> bool {
        self.without == Without::Answers && self.state != State::Unasked
    }

    /// The one thing that was waited for has come, or never will.
    fn was_heard(&mut self) {
        self.called = false;
        if self.without == Without::One {
            self.without = Without::Nothing;
        }
    }

    fn wait_for_the_wish(&mut self) {
        self.called = true;
        self.begin_anew(State::Open { quiet_for: 0 });
    }

    /// Back to whoever is waited for.
    fn rest(&mut self) {
        self.begin_anew(match self.without {
            // Phoenix hears itself now, and them once it is done.
            _ if self.speaks => State::Waiting,
            _ if self.called => State::Open { quiet_for: 0 },
            Without::One => State::Open { quiet_for: 0 },
            Without::Answers => State::Asked,
            Without::Nothing => State::Waiting,
        });
    }

    /// Without the name before it.
    fn wanted_in<'a>(&self, said: &'a str) -> &'a str {
        let wanted = match (after_call(said), self.state) {
            (Some(rest), _) => rest,
            // The small model heard the name; the large one wrote another
            // word for it.
            (None, State::Named { .. }) => without_first(said),
            (None, _) => said.trim(),
        };
        // Said again, or after a word nobody meant.
        after_call(wanted).unwrap_or(wanted)
    }

    fn look_for_name(&mut self, asks: &mut Vec<Ask>) {
        self.looks_later = self.looking.len() >= MOST_LOOKS_WAITING;
        if self.looks_later {
            return;
        }
        self.looks += 1;
        let clip = self.speech.clip();
        let begins = clip.len().saturating_sub(LOOKS_AT_THE_LAST * BLOCK);
        asks.push(Ask::Name(clip[begins..].to_vec()));
        self.looking.push_back(begins);
        self.looked_at = clip.len() / BLOCK;
    }

    /// How long the clip is when the name is looked for again.
    fn looks_next_at(&self) -> usize {
        match LOOKS_FOR_THE_NAME.get(self.looks) {
            Some(length) => *length,
            None => self.looked_at + LOOKS_AGAIN_AFTER,
        }
    }

    fn ask_text(&mut self, asks: &mut Vec<Ask>) {
        self.next += 1;
        self.asked = Some(self.next);
        let clip = self.speech.clip();
        // Whoever thinks they were not heard says the name once more.
        if matches!(self.state, State::Open { .. }) && clip.len() <= NAME_TAKES * BLOCK {
            asks.push(Ask::Name(clip.to_vec()));
            self.looking.push_back(0);
        }
        asks.push(Ask::Text(self.next, clip.to_vec()));
    }

    fn drop_text(&mut self) {
        self.asked = None;
        self.text = None;
        self.is_only_the_name = false;
    }

    fn begin_anew(&mut self, state: State) {
        self.state = state;
        self.speech.done();
        // What is read of the clip before has no place in the next.
        self.looking.iter_mut().for_each(|at| *at = 0);
        self.looks = 0;
        self.looks_later = false;
        self.looked_at = 0;
        self.over = false;
        self.is_over_phoenix = false;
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
    fn who_answers_over_phoenix_is_heard_from_their_first_word_on() {
        let mut ear = Ear::default();
        ear.open();
        ear.phoenix_speaks();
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
    fn slow_computer_is_not_asked_for_more_names_than_it_can_look_for() {
        let mut ear = Ear::default();
        let asked = speak(&mut ear, 10_000).len();
        assert_eq!(asked, MOST_LOOKS_WAITING);
        // As one is answered there is room for what was said last.
        assert_eq!(ear.name_read("bir film"), []);
        assert_eq!(speak(&mut ear, 1_000).len(), 1);
    }

    #[test]
    fn end_that_was_not_looked_at_yet_is_looked_at_once_there_is_room() {
        let mut ear = Ear::default();
        assert_eq!(speak(&mut ear, 3_300).len(), MOST_LOOKS_WAITING);
        assert_eq!(quiet(&mut ear, 2_000), [], "there is no room for it");
        let asks = ear.name_read("bir");
        assert!(matches!(asks.as_slice(), [Ask::Name(_)]), "{asks:?}");
        for _ in 1..MOST_LOOKS_WAITING {
            assert_eq!(ear.name_read("bir şey"), []);
        }
        // The call was at the end of it.
        let told = [Ask::Tell(Told::Called), Ask::Tell(Told::Waits)];
        assert_eq!(ear.name_read("Phoenix"), told);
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

        ear.ask();
        ear.speaks_over(&sound(3_000).repeat(10));
        ear.turn_away();
        assert_eq!(quiet(&mut ear, 2_000), []);
    }

    #[test]
    fn noise_over_its_question_lets_it_go_on() {
        let mut ear = Ear::default();
        ear.ask();
        assert!(!ear.phoenix_speaks());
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
        ear.phoenix_is_done();
        ear.open();
        assert!(!ear.is_idle(), "it waits for them");
    }

    fn is_name(asks: &[Ask]) -> bool {
        matches!(asks, [Ask::Name(_)])
    }

    fn number(asks: &[Ask]) -> u64 {
        match asks {
            [Ask::Text(number, _)] | [Ask::Name(_), Ask::Text(number, _)] => *number,
            other => panic!("one text is asked for, not {} things", other.len()),
        }
    }

    fn wants(text: &str) -> Vec<Ask> {
        vec![Ask::Tell(Told::Wants(text.to_owned()))]
    }

    fn answers(text: &str) -> Vec<Ask> {
        vec![Ask::Tell(Told::Answers(text.to_owned()))]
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
        ear.open();
        speak(&mut ear, 1_000);
        let asked = number(&quiet(&mut ear, 300));
        assert_eq!(ear.meant_so_far(), None);
        assert_eq!(ear.take(), []);
        ear.text_read(asked, "Phoenix, sesi kıs.");
        let meant = Told::Wants("sesi kıs.".to_owned());
        assert_eq!(ear.meant_so_far(), Some(meant));
        assert_eq!(ear.take(), wants("sesi kıs."));
        // It is told once.
        assert_eq!(ear.take(), []);
        assert_eq!(quiet(&mut ear, 1_000), []);
        ear.open();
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
        // For the next thing it has to be called again.
        speak(&mut ear, 1_000);
        assert!(
            quiet(&mut ear, 1_100)
                .iter()
                .all(|ask| matches!(ask, Ask::Name(_)))
        );
    }

    #[test]
    fn whoever_says_the_name_again_has_all_the_time_again() {
        let mut ear = Ear::default();
        ear.open();
        assert_eq!(quiet(&mut ear, 6_000), []);
        speak(&mut ear, 800);
        let asked = number(&quiet(&mut ear, 680));
        assert_eq!(ear.text_read(asked, "Phoenix."), []);
        assert_eq!(quiet(&mut ear, 20), [WAITS]);
        assert_eq!(quiet(&mut ear, 7_000), []);
        assert_eq!(quiet(&mut ear, 1_100), [Ask::Tell(Told::Nothing)]);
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

        // Whoever calls again does not know that they were heard.
        speak(&mut ear, 500);
        let asked = number(&quiet(&mut ear, 1_100));
        assert_eq!(ear.text_read(asked, "Phoenix."), [WAITS]);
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
        // The end of it may be the name.
        assert!(is_name(&quiet(&mut ear, 300)));
        assert_eq!(ear.name_read("boyuyorlar"), []);
        assert_eq!(quiet(&mut ear, 120), []);

        let asks = speak(&mut ear, 1_000);
        let [Ask::Name(clip)] = asks.as_slice() else {
            panic!("{asks:?}");
        };
        // Nothing of the talk before is in it.
        assert!(clip.len() / BLOCK <= blocks(1_000));
        assert_eq!(ear.name_read("Phoenix saat"), [Ask::Tell(Told::Called)]);
    }

    #[test]
    fn name_is_heard_in_talk_that_goes_on_without_a_breath() {
        let mut ear = Ear::default();
        let (mut looks, mut asks) = (0, Vec::new());
        for _ in 0..10 {
            asks = speak(&mut ear, 1_000);
            looks += asks.len();
            for _ in &asks {
                assert_eq!(ear.name_read("Duvarları boyuyorlar"), []);
            }
        }
        assert!((10..=14).contains(&looks), "{looks}");
        asks.clear();
        while asks.is_empty() {
            asks = speak(&mut ear, 20);
        }
        let [Ask::Name(clip)] = asks.as_slice() else {
            panic!("{} things", asks.len());
        };
        assert_eq!(clip.len(), LOOKS_AT_THE_LAST * BLOCK, "only the last of it");
        assert_eq!(ear.name_read("boyuyorlar. Phoenix"), [CALLED]);
        let asks = quiet(&mut ear, 300);
        let [Ask::Text(number, clip)] = asks.as_slice() else {
            panic!("the words are asked for");
        };
        assert!(
            clip.len() < 3 * 16_000,
            "nothing of the talk before is a wish"
        );
        ear.text_read(*number, "Boyuyorlar. Phoenix, saat kaç?");
        assert_eq!(quiet(&mut ear, 700), wants("saat kaç?"));
    }

    #[test]
    fn answer_is_told_from_the_talk_that_went_on_before_the_question() {
        let mut ear = Ear::default();
        let film = |ear: &mut Ear, milliseconds| feed(ear, 800, milliseconds);
        for ask in film(&mut ear, 6_000) {
            assert!(matches!(ask, Ask::Name(_)));
            assert_eq!(ear.name_read("Duvarları boyuyorlar"), []);
        }
        ear.ask();
        assert_eq!(film(&mut ear, 3_000), []);
        assert_eq!(speak(&mut ear, 600), []);
        let asked = number(&film(&mut ear, 400));
        ear.text_read(asked, "Evet.");
        assert_eq!(film(&mut ear, 500), answers("Evet."));
    }

    #[test]
    fn look_that_falls_into_a_gap_is_made_after_it() {
        let mut ear = Ear::default();
        // It begins to hear four blocks late, with some of the sound before.
        let asks = speak(&mut ear, 700);
        assert_eq!(asks, []);
        assert_eq!(quiet(&mut ear, 200), []);
        assert!(is_name(&speak(&mut ear, 100)));
    }

    #[test]
    fn name_said_once_more_is_no_wish_however_the_large_model_writes_it() {
        for is_first in [true, false] {
            let mut ear = Ear::default();
            ear.open();
            speak(&mut ear, 700);
            let asked = number(&quiet(&mut ear, 300));
            if is_first {
                assert_eq!(ear.name_read("Phoenix"), []);
                assert_eq!(ear.text_read(asked, "Föğün xin."), []);
            } else {
                assert_eq!(ear.text_read(asked, "Föğün xin."), []);
                assert_eq!(ear.name_read("Phoenix"), []);
            }
            assert_eq!(quiet(&mut ear, 180), [WAITS]);

            // What the small one hears of another word changes nothing of it.
            speak(&mut ear, 700);
            let asked = number(&quiet(&mut ear, 300));
            assert_eq!(ear.name_read("Saat katil."), []);
            ear.text_read(asked, "Saat kaç?");
            assert_eq!(quiet(&mut ear, 700), wants("Saat kaç?"));
        }
    }

    #[test]
    fn who_only_called_is_told_so_before_a_wish_would_be_over() {
        let mut ear = Ear::default();
        // The name was found while its last sound was still to come.
        speak(&mut ear, 900);
        assert_eq!(ear.name_read("Phoenix"), [CALLED]);
        speak(&mut ear, 100);
        let asked = number(&quiet(&mut ear, 300));
        assert_eq!(ear.text_read(asked, "Phoenix."), []);
        assert_eq!(quiet(&mut ear, 180), [WAITS]);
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
    fn while_its_question_stands_whatever_is_said_without_the_name_may_be_the_answer() {
        let mut ear = Ear::default();
        ear.ask();
        assert_eq!(quiet(&mut ear, 60_000), []);
        for (said, told) in [
            ("Geliyorum abi.", answers("Geliyorum abi.")),
            ("", vec![]),
            ("Evet.", answers("Evet.")),
            ("Phoenix, dur.", wants("dur.")),
            ("Phoenix.", vec![WAITS]),
            // It was called: this is no answer, but wanted.
            ("Saat kaç?", wants("Saat kaç?")),
            ("Tamam.", answers("Tamam.")),
        ] {
            assert_eq!(say(&mut ear, said), told, "{said}");
        }

        ear.forget();
        assert_eq!(say(&mut ear, "Evet."), []);
    }

    #[test]
    fn what_was_begun_before_it_asked_is_no_answer() {
        let mut ear = Ear::default();
        speak(&mut ear, 400);
        ear.ask();
        let asks = quiet(&mut ear, 1_100);
        assert_eq!(answer(&mut ear, asks, "Evet."), []);
        assert_eq!(say(&mut ear, "Evet."), answers("Evet."));
        // The name counts whenever it is said.
        ear.forget();
        speak(&mut ear, 400);
        ear.ask();
        assert_eq!(
            say(&mut ear, "Phoenix, dur."),
            [vec![CALLED], wants("dur.")].concat()
        );
    }

    #[test]
    fn answer_that_comes_after_the_question_went_is_nobodys_but_a_call_is_heard() {
        for (said, told) in [
            ("Evet.", vec![]),
            ("Phoenix, saat kaç?", wants("saat kaç?")),
        ] {
            let mut ear = Ear::default();
            ear.ask();
            speak(&mut ear, 600);
            ear.forget();
            assert_eq!(say(&mut ear, said), told, "{said}");
        }
    }

    #[test]
    fn yes_to_one_question_is_none_to_the_next() {
        for speaks in [false, true] {
            let mut ear = Ear::default();
            ear.ask();
            if speaks {
                ear.phoenix_speaks();
                ear.speaks_over(&sound(3_000).repeat(10));
            }
            speak(&mut ear, 400);
            // Another card takes the place of the one they answer.
            ear.forget();
            ear.ask();
            assert_eq!(say(&mut ear, "Evet."), [], "{speaks}");
            ear.phoenix_is_done();
            assert_eq!(say(&mut ear, "Evet."), answers("Evet."));
        }
    }

    /// Twenty sentences to somebody else, while Phoenix works and after it.
    #[test]
    fn talk_to_others_never_reaches_it() {
        let mut ear = Ear::default();
        assert_eq!(
            say(&mut ear, "Phoenix, ev çiz."),
            [vec![CALLED], wants("ev çiz.")].concat()
        );
        for _ in 0..20 {
            assert_eq!(say(&mut ear, "Geliyorum abi, iki dakika."), []);
        }
    }

    #[test]
    fn only_who_says_the_name_is_heard_over_phoenix() {
        let begun = sound(3_000).repeat(30);
        let mut ear = Ear::default();
        ear.phoenix_speaks();
        assert!(!ear.is_answered_over());
        for _ in 0..3 {
            let mut asks = ear.speaks_over(&begun);
            asks.extend(speak(&mut ear, 2_400));
            assert_eq!(answer(&mut ear, asks, "Yarın gelirim"), []);
            // Its own voice goes on behind it, and it listens over that again.
            assert!(ear.is_idle());
            quiet(&mut ear, 400);
        }
        let mut asks = ear.speaks_over(&begun);
        asks.extend(speak(&mut ear, 400));
        assert_eq!(answer(&mut ear, asks, "Phoenix, sesi"), [CALLED]);
        assert!(!ear.is_idle());
        assert_eq!(say(&mut ear, "Phoenix, sesi kıs."), wants("sesi kıs."));
        assert!(ear.is_idle());
    }

    #[test]
    fn who_is_waited_for_is_heard_from_the_moment_phoenix_is_done() {
        let mut ear = Ear::default();
        ear.ask();
        // What it is asked with comes a moment later.
        assert_eq!(quiet(&mut ear, 300), []);
        assert_eq!(say(&mut ear, "Evet."), answers("Evet."));
        ear.phoenix_speaks();
        assert!(ear.is_answered_over());
        ear.phoenix_is_done();
        assert_eq!(say(&mut ear, "Hayır."), answers("Hayır."));

        // The same where only the name was said, and Phoenix answered to that.
        ear.forget();
        assert_eq!(say(&mut ear, "Phoenix."), [CALLED, WAITS]);
        ear.phoenix_speaks();
        ear.phoenix_is_done();
        assert_eq!(say(&mut ear, "Ev çiz."), wants("Ev çiz."));
        assert_eq!(say(&mut ear, "Yarın gelirim."), []);
    }

    #[test]
    fn who_begins_to_call_as_phoenix_begins_to_speak_is_heard() {
        let mut ear = Ear::default();
        speak(&mut ear, 400);
        assert!(!ear.phoenix_speaks(), "it is not known yet whom they mean");
        assert!(!ear.is_idle());
        let asks = speak(&mut ear, 600);
        assert_eq!(answer(&mut ear, asks, "Phoenix, dur"), [CALLED]);
        assert_eq!(say(&mut ear, "Phoenix, dur."), wants("dur."));
    }

    #[test]
    fn short_wish_is_kept_until_the_name_is_made_out() {
        let mut ear = Ear::default();
        speak(&mut ear, 700);
        assert!(is_name(&quiet(&mut ear, 1_500)));
        assert_eq!(ear.name_read("Phoenix, dur"), [CALLED]);
        let asked = number(&quiet(&mut ear, 20));
        assert_eq!(ear.text_read(asked, "Phoenix, dur."), wants("dur."));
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
    /// Says it, and has each part read as soon as it is asked for.
    fn say(ear: &mut Ear, text: &str) -> Vec<Ask> {
        let (loud, silent) = (sound(3_000), sound(0));
        let mut told = Vec::new();
        for block in std::iter::repeat_n(loud, blocks(1_000))
            .chain(std::iter::repeat_n(silent, blocks(1_100)))
        {
            let asks = ear.push(&block);
            told.extend(answer(ear, asks, text));
        }
        told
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
        for goes_on in [Ear::open as fn(&mut Ear), Ear::ask] {
            let mut ear = Ear::default();
            ear.open();
            speak(&mut ear, 600);
            goes_on(&mut ear);
            assert_eq!(say(&mut ear, "Bir de ağaç çiz."), wants("Bir de ağaç çiz."));

            // Also when only the words are still to come.
            let mut ear = Ear::default();
            ear.open();
            speak(&mut ear, 600);
            let asked = number(&quiet(&mut ear, 1_100));
            goes_on(&mut ear);
            assert_eq!(ear.text_read(asked, "Dur."), wants("Dur."));
        }
    }

    #[test]
    fn who_calls_it_is_heard_also_when_it_was_just_told_to_forget() {
        for order in [Ear::forget as fn(&mut Ear), Ear::open, Ear::ask] {
            let mut ear = Ear::default();
            speak(&mut ear, 1_000);
            assert_eq!(ear.name_read("Phoenix, Paint'i"), [CALLED]);
            order(&mut ear);
            let told = say(&mut ear, "Phoenix, Paint'i aç.");
            assert_eq!(told, wants("Paint'i aç."));
        }
    }

    #[test]
    fn each_wish_needs_the_name() {
        let mut ear = Ear::default();
        ear.open();
        assert_eq!(say(&mut ear, "Sesi kıs."), wants("Sesi kıs."));
        assert_eq!(say(&mut ear, "Müziği durdur."), []);
        let told = [vec![CALLED], wants("müziği durdur.")].concat();
        assert_eq!(say(&mut ear, "Phoenix, müziği durdur."), told);
        assert_eq!(say(&mut ear, "Phoenix."), [CALLED, WAITS]);
        assert_eq!(say(&mut ear, "Saat kaç?"), wants("Saat kaç?"));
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
        for (begin, told) in [
            (Ear::open as fn(&mut Ear), wants("Hayır, mavi.")),
            (Ear::ask, answers("Hayır, mavi.")),
        ] {
            let mut ear = Ear::default();
            begin(&mut ear);
            assert!(!ear.phoenix_speaks(), "nobody says anything");
            ear.phoenix_is_done();
            speak(&mut ear, 400);
            assert!(ear.phoenix_speaks(), "it is to hold its tongue");
            assert!(ear.phoenix_speaks(), "also when it begins once more");
            assert_eq!(say(&mut ear, "Hayır, mavi."), told);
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
        ear.phoenix_is_done();
        assert!(!ear.gave_up(&[]));
        ear.forget();
        assert!(ear.gave_up(&[]));
        assert!(!ear.gave_up(&[]), "once is enough");
    }

    #[test]
    fn sentences_the_model_makes_up_of_a_noise_are_no_wish() {
        for made_up in [
            "İzlediğiniz için teşekkür ederim.",
            "Altyazı M.K.",
            "Thanks for watching!",
        ] {
            let mut ear = Ear::default();
            ear.open();
            assert_eq!(say(&mut ear, made_up), [], "{made_up}");
        }
        let mut ear = Ear::default();
        ear.open();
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
                        is_shown |= ear.waits_for_somebody();
                        Vec::new()
                    }
                    4 => {
                        ear.ask();
                        Vec::new()
                    }
                    5 => {
                        ear.forget();
                        Vec::new()
                    }
                    _ => {
                        // The page sees it speak, or that somebody speaks over it.
                        is_shown = ear.phoenix_speaks();
                        if any(2) == 0 {
                            ear.phoenix_is_done();
                            is_shown |= ear.waits_for_somebody();
                        }
                        Vec::new()
                    }
                };
                see(&mut ear, asks, &mut is_shown);
            }
            ear.phoenix_is_done();
            is_shown |= ear.waits_for_somebody();
            for _ in 0..12 {
                let asks = quiet(&mut ear, 1_000);
                let asks = answer(&mut ear, asks, "");
                see(&mut ear, asks, &mut is_shown);
            }
            assert!(!is_shown, "round {round}: {path:?}");
        }
    }
}
