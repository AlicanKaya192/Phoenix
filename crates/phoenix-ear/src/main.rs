//! The ear as a program of its own: Phoenix starts it while the user wants to
//! be heard, and it is gone with everything it heard once Phoenix is.
//!
//! `phoenix-ear <small model> <large model> <language> [<folder>]` tells one
//! line of JSON for each thing on its output, and takes one word for each on
//! its input: `open`, `attend`, `forget`, `take`, `pause`, `resume`. Between the
//! last two Phoenix speaks itself, and only who speaks over it is heard. `take`
//! ends the pause after which a wish is over. The folder holds the models of
//! the graphics card; once they are loaded, they do it all.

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
    },
    Wants {
        text: String,
    },
    Nothing,
    /// Somebody speaks over Phoenix. What they say follows, or `nobody`.
    Over,
    Nobody,
    /// Who was heard is not any more, and nothing came of it.
    Idle,
    /// Why it hears nothing; it tries again by itself where that can help.
    Deaf {
        why: Why,
    },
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
    Attend,
    Forget,
    Take,
    Pause,
    Resume,
}

impl Order {
    fn read(line: &str) -> Option<Self> {
        match line.trim() {
            "open" => Some(Self::Open),
            "attend" => Some(Self::Attend),
            "forget" => Some(Self::Forget),
            "take" => Some(Self::Take),
            "pause" => Some(Self::Pause),
            "resume" => Some(Self::Resume),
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
    use phoenix_ear::ear::{Ask, Ear, Told};
    use phoenix_ear::echo::Echo;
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
    use std::thread;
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
    /// The large model fills most of a gigabyte; it goes when nobody called
    /// for so long.
    const KEEPS_LARGE_FOR: Duration = Duration::from_secs(300);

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
    }

    pub fn run(small: PathBuf, large: PathBuf, language: String, folder: Option<PathBuf>) {
        let (tell_news, news) = mpsc::channel();
        let (names, name_jobs) = mpsc::channel();
        let (texts, text_jobs) = mpsc::channel();
        let small = match Reader::open(&small) {
            Ok(small) if large.is_file() => small,
            Ok(_) => return stay_deaf(Why::NoModel),
            Err(error) if error.kind() == io::ErrorKind::Unsupported => {
                return stay_deaf(Why::Unsupported);
            }
            Err(_) => return stay_deaf(Why::NoModel),
        };
        let card = Card::default();
        if let Some(folder) = folder {
            let card = Arc::clone(&card);
            // This takes some seconds, and it listens meanwhile.
            thread::spawn(move || {
                let scribe = open_warm(&folder).ok();
                *card.lock().unwrap_or_else(PoisonError::into_inner) = scribe;
            });
        }
        let (told, speaks, scribe) = (tell_news.clone(), language.clone(), Arc::clone(&card));
        thread::spawn(move || read_names(small, &scribe, &speaks, &name_jobs, &told));
        let told = tell_news.clone();
        thread::spawn(move || read_texts(&large, &card, &language, &text_jobs, &told));
        let told = tell_news.clone();
        thread::spawn(move || listen(&told));
        thread::spawn(move || {
            orders(|order| {
                let _ = tell_news.send(News::Order(order));
            });
            let _ = tell_news.send(News::Over);
        });
        attend(&news, &names, &texts);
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
        let mut held = card.lock().unwrap_or_else(PoisonError::into_inner);
        let said = held.as_mut()?.read(clip, language, most, stop);
        if said.is_err() {
            *held = None;
        }
        said.ok()
    }

    /// Nothing can be heard until the user has changed something; Phoenix
    /// starts another ear then.
    fn stay_deaf(why: Why) {
        tell(&Line::Deaf { why });
        orders(|_| ());
    }

    /// Everything comes together here, one after the other.
    fn attend(news: &Receiver<News>, names: &Sender<Vec<i16>>, texts: &Sender<Job>) {
        let mut ear = Ear::default();
        // As the voice tells it. Where it goes on after nobody spoke over it
        // after all, it may not tell so again.
        let mut is_speaking = false;
        let mut is_paused = false;
        let mut over = Over::default();
        // Set once nobody wants the text that is being read any more.
        let mut given_up = Arc::new(AtomicBool::new(false));
        while let Ok(news) = news.recv() {
            let asks = match news {
                News::Block(block) if is_paused => {
                    if over.push(&block.heard, &block.played) {
                        is_paused = false;
                        tell(&Line::Over);
                        let _ = texts.send(Job::Load);
                        ear.speaks_over(&over.take_before())
                    } else {
                        Vec::new()
                    }
                }
                News::Block(block) => ear.push(&block.heard),
                News::Name(said) => ear.name_read(&said),
                News::Text(number, said) => {
                    let asks = ear.text_read(number, &said);
                    if let Some(text) = ear.meant_so_far() {
                        let text = text.to_owned();
                        tell(&Line::SoFar { text });
                    }
                    asks
                }
                News::Order(Order::Take) => ear.take(),
                News::Order(Order::Resume) => {
                    let begun = if is_paused { over.end() } else { None };
                    is_speaking = false;
                    is_paused = false;
                    begun.map_or_else(Vec::new, |begun| {
                        tell(&Line::Over);
                        let _ = texts.send(Job::Load);
                        ear.speaks_over(&begun)
                    })
                }
                News::Listens => {
                    tell(&Line::Ready);
                    Vec::new()
                }
                News::Deaf(why) => {
                    ear.forget();
                    tell(&Line::Deaf { why });
                    Vec::new()
                }
                News::Order(order) => {
                    match order {
                        Order::Open => {
                            let _ = texts.send(Job::Load);
                            ear.open();
                        }
                        Order::Attend => {
                            let _ = texts.send(Job::Load);
                            ear.attend();
                        }
                        Order::Forget => ear.forget(),
                        Order::Take | Order::Resume => {}
                        Order::Pause => {
                            is_speaking = true;
                            is_paused = !ear.phoenix_speaks();
                            over.begin();
                            if !is_paused {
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
                over.begin();
            }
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
                        tell(&Line::Called);
                    }
                    Ask::Tell(Told::Waits) => tell(&Line::Waits),
                    Ask::Tell(Told::Wants(text)) => tell(&Line::Wants { text }),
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
            let said = read_on_card(card, &clip, language, WORDS_FOR_A_NAME, &never)
                .or_else(|| small.read(&clip, language, HINT, &never));
            let _ = news.send(News::Name(said.unwrap_or_default()));
        }
    }

    fn read_texts(
        large: &Path,
        card: &Card,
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
            let on_card = match &job {
                Job::Read(_, clip, given_up) => {
                    // Nobody says more than some words a second; the model
                    // may go round in circles, up to the end.
                    let most = 12 + clip.len() / RATE * 8;
                    read_on_card(card, clip, language, most, given_up)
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
            let Job::Read(number, clip, given_up) = job else {
                continue;
            };
            let said = on_card.or_else(|| reader.as_mut()?.read(&clip, language, "", &given_up));
            let _ = news.send(News::Text(number, said.unwrap_or_default()));
        }
    }

    /// Hands on the sound, and takes the microphone again when it was lost.
    fn listen(news: &Sender<News>) {
        let mut told = None;
        loop {
            let why = match Microphone::open() {
                Ok(microphone) => {
                    told = None;
                    if news.send(News::Listens).is_err() {
                        return;
                    }
                    if hand_on(microphone, news).is_none() {
                        return;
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
            thread::sleep(TRIES_AGAIN_AFTER);
        }
    }

    /// Until the microphone is lost; `None` when nobody listens any more.
    fn hand_on(mut microphone: Microphone, news: &Sender<News>) -> Option<()> {
        let (mut both, mut echo) = (Played::default(), Echo::default());
        let mut own = Own::default();
        let mut tried = Tried::default();
        while microphone
            .read(|at, sound| {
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
        };
        assert_eq!(line(wants), r#"{"told":"wants","text":"saat \"kaç\"?"}"#);
        let deaf = Line::Deaf {
            why: Why::NotAllowed,
        };
        assert_eq!(line(deaf), r#"{"told":"deaf","why":"not_allowed"}"#);
        assert_eq!(Order::read("open\r\n"), Some(Order::Open));
        assert_eq!(Order::read("attend"), Some(Order::Attend));
        assert_eq!(Order::read("rm -rf"), None);
    }
}
