//! The ear as a program of its own: Phoenix starts it while the user wants to
//! be heard, and it is gone with everything it heard once Phoenix is.
//!
//! `phoenix-ear <small model> <large model> <language> [<folder>]` tells one
//! line of JSON for each thing on its output, and takes one word for each on
//! its input: `open`, `ask`, `forget`, `take`, `pause`, `resume`. Between the
//! last two Phoenix speaks itself, and only who says its name over it is
//! heard, or who answers what it asks. `take` ends the pause after which a
//! wish is over. The folder holds the models of the graphics card; once they
//! are loaded, they do it all.
//!
//! From `write <language>` to `written` it only writes down what is said, and
//! nothing of that is a wish. With `-` for its own language it does nothing
//! else: it waits for no name, and has the microphone only in between.

use phoenix_ear::language::known;
use serde::Serialize;
use std::io::{self, BufRead, Write};

/// What Phoenix is told, one to a line.
#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "told", rename_all = "snake_case")]
enum Line {
    /// It listens now.
    Ready,
    Called,
    /// The name was all that was said.
    Waits,
    /// This was said so far; more may follow, and then this never was.
    SoFar {
        text: String,
        #[serde(skip_serializing_if = "is_false")]
        nameless: bool,
    },
    /// `nameless`: it was said while a question stands, without the name.
    /// Where it answers nothing, it was said to somebody else.
    Wants {
        text: String,
        #[serde(skip_serializing_if = "is_false")]
        nameless: bool,
    },
    Nothing,
    /// Somebody calls Phoenix while it speaks, or answers it. What they say
    /// follows, or `nobody`.
    Over,
    Nobody,
    /// Who was heard is not any more, and nothing came of it.
    Idle,
    /// From now on it writes down what is said.
    Writes,
    /// These words were dictated, after those before.
    Written {
        text: String,
    },
    /// These were all.
    Wrote,
    /// Why it hears nothing; it tries again by itself where that can help.
    Deaf {
        why: Why,
    },
}

#[allow(clippy::trivially_copy_pass_by_ref)]
fn is_false(it: &bool) -> bool {
    !*it
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(not(hears), allow(dead_code))]
enum Why {
    NoMicrophone,
    /// The user does not let programs have the microphone.
    NotAllowed,
    NoModel,
    /// The processor is too old, or the system is not one it works on yet.
    Unsupported,
}

fn tell(line: &Line) {
    let mut out = io::stdout().lock();
    let text = serde_json::to_string(line).expect("a line is text");
    // With nobody to tell it to, the input ends as well.
    let _ = writeln!(out, "{text}").and_then(|()| out.flush());
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Order {
    Open,
    Ask,
    Forget,
    Take,
    Pause,
    Resume,
    Write(&'static str),
    Written,
}

impl Order {
    fn read(line: &str) -> Option<Self> {
        let line = line.trim();
        if let Some(language) = line.strip_prefix("write ") {
            return known(language).map(Self::Write);
        }
        match line {
            "open" => Some(Self::Open),
            "ask" => Some(Self::Ask),
            "forget" => Some(Self::Forget),
            "take" => Some(Self::Take),
            "pause" => Some(Self::Pause),
            "resume" => Some(Self::Resume),
            "written" => Some(Self::Written),
            _ => None,
        }
    }
}

/// Hands on each order, until Phoenix is gone.
fn orders(mut take: impl FnMut(Order)) {
    for line in io::stdin().lock().lines() {
        let Ok(line) = line else { return };
        if let Some(order) = Order::read(&line) {
            take(order);
        }
    }
}

#[cfg(not(hears))]
fn main() {
    tell(&Line::Deaf {
        why: Why::Unsupported,
    });
    orders(|_| ());
}

#[cfg(hears)]
fn main() {
    let arguments: Vec<String> = std::env::args().skip(1).collect();
    let [small, large, language, card @ ..] = arguments.as_slice() else {
        eprintln!("phoenix-ear <small model> <large model> <language> [<folder>]");
        std::process::exit(2);
    };
    let card = card.first().map(Into::into);
    hearing::run(small.into(), large.into(), language.clone(), card);
}

#[cfg(hears)]
mod hearing {
    use super::{Line, Order, Why, orders, tell};
    use phoenix_ear::dictation::{Dictation, Piece};
    use phoenix_ear::ear::{Ask, Ear, Told};
    use phoenix_ear::echo::Echo;
    use phoenix_ear::name::after_call;
    use phoenix_ear::over::Over;
    use phoenix_ear::played::{Loudness, Part, Played};
    use phoenix_ear::reader::{RATE, Reader};
    use phoenix_ear::scribe::Scribe;
    use phoenix_ear::speech::BLOCK;
    use phoenix_platform::{Loudspeaker, Microphone, amplification};
    use std::collections::VecDeque;
    use std::io;
    use std::path::{Path, PathBuf};
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender};
    use std::sync::{Arc, Mutex, PoisonError};
    use std::thread::{self, Thread};
    use std::time::{Duration, Instant};

    /// The name is said to the small model as well: without it, it takes it
    /// for words it knows better. The large one is only confused by it.
    const HINT: &str = "Phoenix";
    const BETWEEN_READS: Duration = Duration::from_millis(20);
    const CHANGES_WITHIN: Duration = Duration::from_millis(500);
    /// The user may have chosen another loudspeaker when this one plays
    /// nothing for so long.
    const LOOKS_AGAIN_AFTER: Duration = Duration::from_secs(5);
    /// Whoever turns it up hears it at once.
    const LOOKS_HOW_LOUD_AFTER: Duration = Duration::from_millis(100);
    const TRIES_AGAIN_AFTER: Duration = Duration::from_secs(3);
    /// A microphone gives sound also where it is quiet. One that gives none
    /// was lost without a word, as when a headset changes how it plays.
    const GIVES_WITHIN: Duration = Duration::from_secs(5);
    /// The user may set another microphone while this one is there still.
    const COMPARES_AFTER: Duration = Duration::from_secs(1);
    /// The large model fills most of a gigabyte; it goes when nobody called
    /// for so long.
    const KEEPS_LARGE_FOR: Duration = Duration::from_secs(300);

    /// The user ends the dictation with the last word still on its way from
    /// the microphone, or on their lips.
    const LAST_WORD: Duration = Duration::from_millis(300);
    /// Whoever dictated once does it again; then the models are there.
    const STAYS_FOR: Duration = Duration::from_secs(300);
    /// In place of a language: nobody is to be heard without a dictation.
    const NO_NAME: &str = "-";

    /// Enough to find the name, also after a word before it.
    const WORDS_FOR_A_NAME: usize = 8;

    /// The models of the graphics card, once they are there and as long as
    /// the card does what it is asked.
    type Card = Arc<Mutex<Option<Scribe>>>;

    enum News {
        Block(Block),
        Listens,
        Deaf(Why),
        Name(String),
        Text(u64, String),
        /// The words of the next piece that was dictated.
        Dictated(String),
        /// The last word of that dictation was heard.
        LastWord(u64),
        /// The microphone was let go, for nobody wants it now.
        LetGo,
        Order(Order),
        Over,
    }

    struct Block {
        heard: Vec<i16>,
        /// What this computer played then.
        played: Vec<i16>,
    }

    enum Job {
        /// It will be needed in a moment.
        Load,
        Read(u64, Vec<i16>, Arc<AtomicBool>),
        Write(Piece),
    }

    /// Whether the microphone is wanted, and who takes it.
    struct Wanted {
        is_wanted: Arc<AtomicBool>,
        listener: Thread,
    }

    impl Wanted {
        fn set(&self, is_wanted: bool) {
            self.is_wanted.store(is_wanted, Ordering::Relaxed);
            self.listener.unpark();
        }
    }

    pub fn run(small: PathBuf, large: PathBuf, language: String, folder: Option<PathBuf>) {
        let (tell_news, news) = mpsc::channel();
        let (names, name_jobs) = mpsc::channel();
        let (texts, text_jobs) = mpsc::channel();
        let hears_names = language != NO_NAME;
        if !Reader::is_supported() {
            return stay_deaf(Why::Unsupported);
        }
        if !large.is_file() {
            return stay_deaf(Why::NoModel);
        }
        // Whoever dictates waits for the microphone, and not for this as well.
        let small = if hears_names {
            match Reader::open(&small) {
                Ok(small) => Some(small),
                Err(_) => return stay_deaf(Why::NoModel),
            }
        } else {
            None
        };
        let card = Card::default();
        // Is over as soon as it is known whether there is a card.
        let (opens, opened) = mpsc::channel::<()>();
        if let Some(folder) = folder {
            let card = Arc::clone(&card);
            // This takes some seconds, and it listens meanwhile.
            thread::spawn(move || {
                let scribe = open_warm(&folder).ok();
                *card.lock().unwrap_or_else(PoisonError::into_inner) = scribe;
                drop(opens);
            });
        } else {
            drop(opens);
        }
        if let Some(small) = small {
            let (told, speaks, scribe) = (tell_news.clone(), language.clone(), Arc::clone(&card));
            thread::spawn(move || read_names(small, &scribe, &speaks, &name_jobs, &told));
        }
        let told = tell_news.clone();
        thread::spawn(move || read_texts(&large, &card, &opened, &language, &text_jobs, &told));
        let told = tell_news.clone();
        let is_wanted = Arc::new(AtomicBool::new(hears_names));
        let wanted = Arc::clone(&is_wanted);
        let listener = thread::spawn(move || listen(&told, &wanted));
        let microphone = Wanted {
            is_wanted,
            listener: listener.thread().clone(),
        };
        let later = tell_news.clone();
        thread::spawn(move || {
            orders(|order| {
                let _ = tell_news.send(News::Order(order));
            });
            let _ = tell_news.send(News::Over);
        });
        attend(
            &news,
            &names,
            &texts,
            &Desk {
                hears_names,
                microphone,
                later,
            },
        );
    }

    /// The card gets ready for each model as it is first used.
    fn open_warm(folder: &Path) -> io::Result<Scribe> {
        let mut scribe = Scribe::open(folder)?;
        let never = AtomicBool::new(false);
        scribe.read(&[0; RATE], "en", WORDS_FOR_A_NAME, &never)?;
        Ok(scribe)
    }

    /// `None` when there is no card, or it failed: then it is done without
    /// it from there on.
    fn read_on_card(
        card: &Card,
        clip: &[i16],
        language: &str,
        most: usize,
        stop: &AtomicBool,
    ) -> Option<String> {
        on_card(card, |it| it.read(clip, language, most, stop))
    }

    fn on_card(
        card: &Card,
        read: impl FnOnce(&mut Scribe) -> io::Result<String>,
    ) -> Option<String> {
        let mut held = card.lock().unwrap_or_else(PoisonError::into_inner);
        let said = read(held.as_mut()?);
        if said.is_err() {
            *held = None;
        }
        said.ok()
    }

    /// Nothing can be heard until the user has changed something; Phoenix
    /// starts another ear then.
    fn stay_deaf(why: Why) {
        tell(&Line::Deaf { why });
        orders(|order| match order {
            Order::Write(_) => tell(&Line::Deaf { why }),
            Order::Written => tell(&Line::Wrote),
            _ => {}
        });
    }

    /// The part of `attend` that is for dictation.
    struct Desk {
        hears_names: bool,
        microphone: Wanted,
        /// Where news come to a little later.
        later: Sender<News>,
    }

    #[derive(Default)]
    struct Writing {
        dictation: Option<Dictation>,
        /// Which one it is.
        number: u64,
        /// Whether the microphone is there, and why not.
        listens: Option<Result<(), Why>>,
    }

    impl Writing {
        fn is_listening(&self) -> bool {
            self.dictation.as_ref().is_some_and(Dictation::is_listening)
        }

        fn microphone_is(&mut self, now: Result<(), Why>) {
            self.listens = Some(now);
            if self.is_listening() && now.is_ok() {
                tell(&Line::Writes);
            }
        }

        fn begin(&mut self, language: &'static str, desk: &Desk) -> Option<Piece> {
            self.number += 1;
            desk.microphone.set(true);
            match self.listens {
                Some(Ok(())) => tell(&Line::Writes),
                Some(Err(why)) => tell(&Line::Deaf { why }),
                // It tells once it is known.
                None => {}
            }
            match &mut self.dictation {
                Some(dictation) => dictation.go_on_in(language),
                None => {
                    self.dictation = Some(Dictation::new(language));
                    None
                }
            }
        }

        /// The user has said all of it, but for the last word.
        fn end_soon(&self, desk: &Desk) {
            let (number, later) = (self.number, desk.later.clone());
            thread::spawn(move || {
                thread::sleep(LAST_WORD);
                let _ = later.send(News::LastWord(number));
            });
        }

        fn end(&mut self, number: u64, desk: &Desk) -> Option<Piece> {
            let dictation = self.dictation.as_mut().filter(|_| number == self.number)?;
            if !desk.hears_names {
                desk.microphone.set(false);
            }
            dictation.end()
        }

        fn read(&mut self, said: &str) {
            let text = self.dictation.as_mut().and_then(|it| it.read(said));
            if let Some(text) = text {
                tell(&Line::Written { text });
            }
        }

        fn close_when_done(&mut self) {
            if self.dictation.as_ref().is_some_and(Dictation::is_done) {
                self.dictation = None;
                tell(&Line::Wrote);
            }
        }
    }

    /// Everything comes together here, one after the other.
    fn attend(news: &Receiver<News>, names: &Sender<Vec<i16>>, texts: &Sender<Job>, desk: &Desk) {
        let mut writing = Writing::default();
        let mut ear = Ear::default();
        // As the voice tells it. Where it goes on after nobody spoke over it
        // after all, it may not tell so again.
        let mut is_speaking = false;
        // The voice holds its tongue for somebody.
        let mut is_held = false;
        let mut is_paused = false;
        let mut over = Over::default();
        // Set once nobody wants the text that is being read any more.
        let mut given_up = Arc::new(AtomicBool::new(false));
        loop {
            let news = match news.recv_timeout(STAYS_FOR) {
                Ok(news) => news,
                Err(RecvTimeoutError::Timeout) if desk.hears_names || writing.is_listening() => {
                    continue;
                }
                Err(_) => return,
            };
            let mut piece = None;
            let asks = match news {
                News::Block(block) if writing.is_listening() => {
                    let dictation = writing.dictation.as_mut();
                    piece = dictation.and_then(|it| it.push(&block.heard));
                    Vec::new()
                }
                News::Block(_) if !desk.hears_names => Vec::new(),
                // It was asked before the dictation began, and is no call now.
                News::Name(_) if writing.is_listening() => Vec::new(),
                News::Dictated(said) => {
                    writing.read(&said);
                    Vec::new()
                }
                News::LetGo => {
                    writing.listens = None;
                    Vec::new()
                }
                News::LastWord(number) => {
                    piece = writing.end(number, desk);
                    Vec::new()
                }
                News::Order(Order::Write(language)) => {
                    piece = writing.begin(language, desk);
                    ear.turn_away();
                    Vec::new()
                }
                News::Order(Order::Written) => {
                    writing.end_soon(desk);
                    Vec::new()
                }
                News::Block(block) if is_paused => {
                    if over.push(&block.heard, &block.played) {
                        is_paused = false;
                        // Anybody else has to say the name first.
                        if ear.is_answered_over() {
                            is_held = true;
                            tell(&Line::Over);
                            let _ = texts.send(Job::Load);
                        }
                        ear.speaks_over(&over.take_before())
                    } else {
                        Vec::new()
                    }
                }
                News::Block(block) => ear.push(&block.heard),
                News::Name(said) => ear.name_read(&said),
                News::Text(number, said) => {
                    let asks = ear.text_read(number, &said);
                    match ear.meant_so_far() {
                        Some(Told::Wants(text)) => {
                            let nameless = false;
                            tell(&Line::SoFar { text, nameless });
                        }
                        Some(Told::Answers(text)) => {
                            let nameless = true;
                            tell(&Line::SoFar { text, nameless });
                        }
                        _ => {}
                    }
                    asks
                }
                News::Order(Order::Take) => ear.take(),
                News::Order(Order::Resume) => {
                    let begun = if is_paused { over.end() } else { None };
                    is_speaking = false;
                    is_paused = false;
                    is_held = false;
                    ear.phoenix_is_done();
                    begun.map_or_else(Vec::new, |begun| {
                        if ear.is_answered_over() {
                            tell(&Line::Over);
                            let _ = texts.send(Job::Load);
                        }
                        ear.speaks_over(&begun)
                    })
                }
                News::Listens => {
                    tell(&Line::Ready);
                    writing.microphone_is(Ok(()));
                    Vec::new()
                }
                News::Deaf(why) => {
                    ear.forget();
                    tell(&Line::Deaf { why });
                    writing.microphone_is(Err(why));
                    Vec::new()
                }
                News::Order(order) => {
                    match order {
                        Order::Open => {
                            let _ = texts.send(Job::Load);
                            ear.open();
                        }
                        Order::Ask => {
                            let _ = texts.send(Job::Load);
                            ear.ask();
                        }
                        Order::Forget => ear.forget(),
                        Order::Take | Order::Resume | Order::Write(_) | Order::Written => {}
                        Order::Pause => {
                            is_speaking = true;
                            is_held = ear.phoenix_speaks();
                            is_paused = ear.is_idle();
                            over.begin();
                            if is_held {
                                tell(&Line::Over);
                            }
                        }
                    }
                    Vec::new()
                }
                News::Over => return,
            };
            if is_speaking && !is_paused && ear.is_idle() {
                is_paused = true;
                is_held = false;
                over.begin();
            }
            if let Some(piece) = piece {
                let _ = texts.send(Job::Write(piece));
            }
            writing.close_when_done();
            if ear.gave_up(&asks) {
                tell(&Line::Idle);
            }
            for ask in asks {
                match ask {
                    Ask::Name(clip) => {
                        let _ = names.send(clip);
                    }
                    Ask::Text(number, clip) => {
                        given_up.store(true, Ordering::Relaxed);
                        given_up = Arc::new(AtomicBool::new(false));
                        let _ = texts.send(Job::Read(number, clip, Arc::clone(&given_up)));
                    }
                    Ask::Tell(Told::Called) => {
                        let _ = texts.send(Job::Load);
                        if is_speaking && !is_held {
                            is_held = true;
                            tell(&Line::Over);
                        }
                        tell(&Line::Called);
                    }
                    Ask::Tell(Told::Waits) => tell(&Line::Waits),
                    Ask::Tell(Told::Wants(text)) => {
                        let nameless = false;
                        tell(&Line::Wants { text, nameless });
                    }
                    Ask::Tell(Told::Answers(text)) => {
                        let nameless = true;
                        tell(&Line::Wants { text, nameless });
                    }
                    Ask::Tell(Told::Nothing) => tell(&Line::Nothing),
                    Ask::Tell(Told::Nobody) => tell(&Line::Nobody),
                }
            }
        }
    }

    fn read_names(
        mut small: Reader,
        card: &Card,
        language: &str,
        clips: &Receiver<Vec<i16>>,
        news: &Sender<News>,
    ) {
        let never = AtomicBool::new(false);
        for clip in clips {
            // It is told the name, and so finds it over music and other voices
            // where the better one does not. That one has the second word.
            let mut said = small
                .read(&clip, language, HINT, &never)
                .unwrap_or_default();
            if after_call(&said).is_none() {
                said =
                    read_on_card(card, &clip, language, WORDS_FOR_A_NAME, &never).unwrap_or(said);
            }
            let _ = news.send(News::Name(said));
        }
    }

    fn read_texts(
        large: &Path,
        card: &Card,
        opened: &Receiver<()>,
        language: &str,
        jobs: &Receiver<Job>,
        news: &Sender<News>,
    ) {
        let mut reader = None;
        loop {
            let job = match jobs.recv_timeout(KEEPS_LARGE_FOR) {
                Ok(job) => job,
                Err(RecvTimeoutError::Timeout) => {
                    reader = None;
                    continue;
                }
                Err(RecvTimeoutError::Disconnected) => return,
            };
            let read = match &job {
                Job::Read(_, clip, given_up) => {
                    // Nobody says more than some words a second; the model
                    // may go round in circles, up to the end.
                    let most = 12 + clip.len() / RATE * 8;
                    on_card(card, |it| it.read_well(clip, language, most, given_up))
                }
                Job::Write(piece) => {
                    // Its words come one after the other, and the card is
                    // there sooner than the processor has read some.
                    let _ = opened.recv();
                    on_card(card, |it| it.write_down(&piece.sound, piece.language))
                }
                Job::Load => None,
            };
            let is_card_there = card
                .lock()
                .unwrap_or_else(PoisonError::into_inner)
                .is_some();
            if reader.is_none() && !is_card_there {
                reader = Reader::open(large).ok();
            }
            let _ = news.send(match job {
                Job::Load => continue,
                Job::Read(number, clip, given_up) => {
                    let said =
                        read.or_else(|| reader.as_mut()?.read_well(&clip, language, &given_up));
                    News::Text(number, said.unwrap_or_default())
                }
                Job::Write(Piece { language, sound }) => {
                    let said = read.or_else(|| reader.as_mut()?.write_down(&sound, language));
                    News::Dictated(said.unwrap_or_default())
                }
            });
        }
    }

    /// Hands on the sound while it is wanted, and takes the microphone again
    /// when it was lost.
    fn listen(news: &Sender<News>, is_wanted: &AtomicBool) {
        let mut told = None;
        loop {
            while !is_wanted.load(Ordering::Relaxed) {
                told = None;
                if news.send(News::LetGo).is_err() {
                    return;
                }
                thread::park();
            }
            let why = match Microphone::open() {
                Ok(microphone) => {
                    told = None;
                    if news.send(News::Listens).is_err() {
                        return;
                    }
                    if hand_on(microphone, news, is_wanted).is_none() {
                        return;
                    }
                    if !is_wanted.load(Ordering::Relaxed) {
                        continue;
                    }
                    // Another one may just be taking its place.
                    thread::sleep(CHANGES_WITHIN);
                    continue;
                }
                Err(error) if error.kind() == io::ErrorKind::PermissionDenied => Why::NotAllowed,
                Err(_) => Why::NoMicrophone,
            };
            if told != Some(why) {
                told = Some(why);
                let _ = news.send(News::Deaf(why));
            }
            thread::park_timeout(TRIES_AGAIN_AFTER);
        }
    }

    /// Until the microphone is lost, not the user's or not wanted any more; `None` when
    /// nobody listens to what comes of it.
    fn hand_on(
        mut microphone: Microphone,
        news: &Sender<News>,
        is_wanted: &AtomicBool,
    ) -> Option<()> {
        let (mut both, mut echo) = (Played::default(), Echo::default());
        let mut own = Own::default();
        let mut tried = Tried::default();
        let mut compared = Instant::now();
        let mut gave = Instant::now();
        while is_wanted.load(Ordering::Relaxed)
            && microphone
                .read(|at, sound| {
                    gave = Instant::now();
                    let sound = &tried.along_with(sound);
                    both.hear(&Part { at, sound });
                })
                .is_ok()
        {
            own.read(|at, sound| both.play(&Part { at, sound }));
            while let Some((heard, played)) = both.ready() {
                let heard = echo.take_out(&heard, &played);
                for (heard, played) in heard.chunks(BLOCK).zip(played.chunks(BLOCK)) {
                    let (heard, played) = (heard.to_vec(), played.to_vec());
                    news.send(News::Block(Block { heard, played })).ok()?;
                }
            }
            if gave.elapsed() > GIVES_WITHIN {
                break;
            }
            if compared.elapsed() > COMPARES_AFTER {
                if microphone.is_another_set() {
                    break;
                }
                compared = Instant::now();
            }
            thread::sleep(BETWEEN_READS);
        }
        Some(())
    }

    /// To try the ear without anybody there: in a build for that, sentences
    /// from a file are heard as if somebody said them.
    #[derive(Default)]
    struct Tried(VecDeque<i16>);

    impl Tried {
        fn along_with(&mut self, sound: &[i16]) -> Vec<i16> {
            if cfg!(debug_assertions)
                && self.0.is_empty()
                && let Some(file) = std::env::var_os("PHOENIX_EAR_HEARS_FILE")
                && let Ok(said) = std::fs::read(&file)
            {
                // Once each; the next takes its place.
                let _ = std::fs::remove_file(&file);
                let (samples, _) = said.as_chunks::<2>();
                self.0
                    .extend(samples.iter().copied().map(i16::from_le_bytes));
            }
            // Where others speak in the room, nothing could be measured.
            let is_room_heard =
                !cfg!(debug_assertions) || std::env::var_os("PHOENIX_EAR_HEARS_NO_ROOM").is_none();
            let said = |it: &i16| {
                let room = if is_room_heard { *it } else { 0 };
                room.saturating_add(self.0.pop_front().unwrap_or(0))
            };
            sound.iter().map(said).collect()
        }
    }

    /// What this computer plays itself. Without it, that is heard as well.
    #[derive(Default)]
    struct Own {
        loudspeaker: Option<Loudspeaker>,
        /// When it was opened, or played something.
        since: Option<Instant>,
        loudness: Loudness,
        looked: Option<Instant>,
    }

    impl Own {
        fn read(&mut self, mut take: impl FnMut(u64, &[i16])) {
            if self.since.is_none_or(|it| it.elapsed() > LOOKS_AGAIN_AFTER) {
                self.loudspeaker = Loudspeaker::open().ok();
                self.since = Some(Instant::now());
            }
            if self
                .looked
                .is_none_or(|it| it.elapsed() > LOOKS_HOW_LOUD_AFTER)
            {
                self.loudness.is_now(amplification().ok().flatten());
                self.looked = Some(Instant::now());
            }
            let Some(loudspeaker) = &mut self.loudspeaker else {
                return;
            };
            let loudness = &self.loudness;
            let since = &mut self.since;
            let read = loudspeaker.read(|at, sound| {
                *since = Some(Instant::now());
                take(at, &loudness.of(sound));
            });
            if read.is_err() {
                *self = Self::default();
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lines_and_orders_are_those_phoenix_knows() {
        let line = |line| serde_json::to_string(&line).expect("text");
        assert_eq!(line(Line::Ready), r#"{"told":"ready"}"#);
        assert_eq!(line(Line::Waits), r#"{"told":"waits"}"#);
        assert_eq!(line(Line::Over), r#"{"told":"over"}"#);
        assert_eq!(line(Line::Idle), r#"{"told":"idle"}"#);
        assert_eq!(line(Line::Nobody), r#"{"told":"nobody"}"#);
        let wants = Line::Wants {
            text: "saat \"kaç\"?".to_owned(),
            nameless: false,
        };
        assert_eq!(line(wants), r#"{"told":"wants","text":"saat \"kaç\"?"}"#);
        let answer = Line::Wants {
            text: "evet".to_owned(),
            nameless: true,
        };
        assert_eq!(
            line(answer),
            r#"{"told":"wants","text":"evet","nameless":true}"#
        );
        let deaf = Line::Deaf {
            why: Why::NotAllowed,
        };
        assert_eq!(line(deaf), r#"{"told":"deaf","why":"not_allowed"}"#);
        assert_eq!(Order::read("open\r\n"), Some(Order::Open));
        assert_eq!(Order::read("ask"), Some(Order::Ask));
        assert_eq!(Order::read("rm -rf"), None);
        assert_eq!(Order::read("write pt\r\n"), Some(Order::Write("pt")));
        assert_eq!(Order::read("write xx"), None);
        assert_eq!(Order::read("written"), Some(Order::Written));
        assert_eq!(line(Line::Writes), r#"{"told":"writes"}"#);
        assert_eq!(line(Line::Wrote), r#"{"told":"wrote"}"#);
        let written = Line::Written {
            text: "Olur.".to_owned(),
        };
        assert_eq!(line(written), r#"{"told":"written","text":"Olur."}"#);
    }
}
