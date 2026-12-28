//! The voice as a program of its own: Phoenix starts it when there is
//! something to say, and it goes by itself when there was nothing for long,
//! unless it was given words to have ready.
//!
//! `phoenix-voice <folder of the models> <file of the voice>` takes one line
//! of JSON for each thing on its input and tells one for each on its output.
//! The folder of the models for Turkish may follow.

use serde::{Deserialize, Serialize};
use std::io::{self, BufRead, Write};

#[derive(Debug, PartialEq, Deserialize)]
#[serde(tag = "do", rename_all = "snake_case")]
#[cfg_attr(not(windows), allow(dead_code))]
enum Order {
    /// After what is being said already. `language` is meant where the text
    /// does not show another.
    Say {
        text: String,
        language: String,
    },
    /// To be said at once when they are asked for.
    Learn {
        texts: Vec<String>,
        language: String,
    },
    /// Not another word of it.
    Stop,
    /// Quiet where it is, for somebody speaks; `go_on` when they do not.
    Hold,
    GoOn,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "told", rename_all = "snake_case")]
#[cfg_attr(not(windows), allow(dead_code))]
enum Line {
    Speaking,
    /// Everything was said.
    Quiet,
    /// Nothing can be said: models or a loudspeaker are missing.
    Mute,
}

fn tell(line: &Line) {
    let mut out = io::stdout().lock();
    let text = serde_json::to_string(line).expect("a line is text");
    // With nobody to tell it to, the input ends as well.
    let _ = writeln!(out, "{text}").and_then(|()| out.flush());
}

/// Hands on each order, until Phoenix is gone.
fn orders(mut take: impl FnMut(Order)) {
    for line in io::stdin().lock().lines() {
        let Ok(line) = line else { return };
        if let Ok(order) = serde_json::from_str(&line) {
            take(order);
        }
    }
}

#[cfg(not(windows))]
fn main() {
    tell(&Line::Mute);
    orders(|_| ());
}

#[cfg(windows)]
fn main() {
    let arguments: Vec<String> = std::env::args().skip(1).collect();
    let (folder, style, turkish) = match arguments.as_slice() {
        [folder, style] => (folder, style, None),
        [folder, style, turkish] => (folder, style, Some(turkish.as_ref())),
        _ => {
            eprintln!(
                "phoenix-voice <folder of the models> <file of the voice> [folder for Turkish]"
            );
            std::process::exit(2);
        }
    };
    saying::run(folder.as_ref(), style.as_ref(), turkish);
}

/// Whether it was told that Phoenix speaks, by the turn it was told for. What
/// is said right after a stop is told anew: the ear took the stop for its end.
#[derive(Default)]
#[cfg_attr(not(windows), allow(dead_code))]
struct Told(Option<u64>);

#[cfg_attr(not(windows), allow(dead_code))]
impl Told {
    fn is_news(&mut self, turn: u64) -> bool {
        self.0.replace(turn) != Some(turn)
    }

    fn is_over(&mut self) {
        self.0 = None;
    }
}

#[cfg(windows)]
mod saying {
    use super::{Line, Order, Told, orders, tell};
    use phoenix_voice::quiet::without_quiet_edges;
    use phoenix_voice::reading::read_out;
    use phoenix_voice::text::{language_of, pieces, plain};
    use phoenix_voice::{Said, Speaker, Voices, Wish};
    use std::collections::{HashMap, VecDeque};
    use std::io;
    use std::path::Path;
    use std::process;
    use std::sync::Arc;
    use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
    use std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender, TryRecvError};
    use std::thread;
    use std::time::Duration;

    /// The models fill half a gigabyte.
    const GOES_AFTER: Duration = Duration::from_secs(300);
    /// In hundredths of a second, as those below.
    const BREATH: usize = 18;
    /// What stays of the model's own quiet before a sentence and after it.
    const BEFORE: usize = 3;
    const AFTER: usize = 6;

    /// The loudspeaker gives back a sound before the last of it was heard.
    const LINGERS: Duration = Duration::from_millis(200);

    struct Text {
        turn: u64,
        text: String,
        language: String,
        /// Not to be heard yet.
        is_learned: bool,
    }

    enum Sound {
        Piece(u64, Said),
        /// So many of the texts are through.
        End(u64),
    }

    pub fn run(folder: &Path, style: &Path, turkish: Option<&Path>) {
        let Ok(voice) = Voices::open(folder, style, turkish) else {
            tell(&Line::Mute);
            return orders(|_| ());
        };
        // Whatever belongs to an earlier turn was stopped.
        let turn = Arc::new(AtomicU64::new(0));
        let asked = Arc::new(AtomicU64::new(0));
        let (texts, to_make) = mpsc::channel();
        let (sounds, to_play) = mpsc::channel();
        let now = Arc::clone(&turn);
        thread::spawn(move || make(voice, &to_make, &sounds, &now));
        let is_held = Arc::new(AtomicBool::new(false));
        let wanted = Wanted {
            turn: Arc::clone(&turn),
            asked: Arc::clone(&asked),
            is_held: Arc::clone(&is_held),
        };
        thread::spawn(move || play(&to_play, &wanted));
        orders(|order| match order {
            Order::Say { text, language } => {
                asked.fetch_add(1, Ordering::SeqCst);
                let turn = turn.load(Ordering::SeqCst);
                let _ = texts.send(Text {
                    turn,
                    text,
                    language,
                    is_learned: false,
                });
            }
            Order::Learn {
                texts: all,
                language,
            } => {
                for text in all {
                    let _ = texts.send(Text {
                        turn: 0,
                        text,
                        language: language.clone(),
                        is_learned: true,
                    });
                }
            }
            Order::Stop => {
                turn.fetch_add(1, Ordering::SeqCst);
                is_held.store(false, Ordering::SeqCst);
            }
            Order::Hold => is_held.store(true, Ordering::SeqCst),
            Order::GoOn => is_held.store(false, Ordering::SeqCst),
        });
    }

    fn make(mut voice: Voices, texts: &Receiver<Text>, sounds: &Sender<Sound>, now: &AtomicU64) {
        let mut made = 0;
        let mut learned: HashMap<String, Said> = HashMap::new();
        let mut later = VecDeque::new();
        voice.warm();
        loop {
            let text = match next(texts, &mut later) {
                Ok(text) => text,
                Err(RecvTimeoutError::Timeout) if learned.is_empty() => process::exit(0),
                Err(RecvTimeoutError::Timeout) => continue,
                Err(RecvTimeoutError::Disconnected) => return,
            };
            if text.is_learned {
                if !learned.contains_key(&text.text)
                    && let Ok(sound) = said(&mut voice, &text.text, &text.language)
                {
                    learned.insert(text.text, sound);
                }
                continue;
            }
            if let Some(sound) = learned.get(&text.text) {
                let _ = sounds.send(Sound::Piece(text.turn, sound.clone()));
                made += 1;
                let _ = sounds.send(Sound::End(made));
                continue;
            }
            let language = language_of(&text.text, &text.language).to_owned();
            if !voice.knows(&language) {
                tell(&Line::Mute);
            }
            let longest = voice.longest(&language);
            for piece in pieces(&read_out(&plain(&text.text), &language), longest) {
                if now.load(Ordering::SeqCst) != text.turn {
                    break;
                }
                // The card may have been taken for a moment; a sentence that is
                // missing without a word is worse than one that comes late.
                let made = said(&mut voice, &piece, &language)
                    .or_else(|_| said(&mut voice, &piece, &language));
                let Ok(mut sound) = made else {
                    continue;
                };
                let breath = sound.rate * BREATH / 100;
                sound.samples.extend(vec![0.0; breath]);
                let _ = sounds.send(Sound::Piece(text.turn, sound));
            }
            made += 1;
            let _ = sounds.send(Sound::End(made));
        }
    }

    /// What is to be heard goes ahead of what is only learned for later: the
    /// user may call while Phoenix still starts.
    fn next(texts: &Receiver<Text>, later: &mut VecDeque<Text>) -> Result<Text, RecvTimeoutError> {
        loop {
            let text = match texts.try_recv() {
                Ok(text) => text,
                Err(TryRecvError::Disconnected) => return Err(RecvTimeoutError::Disconnected),
                Err(TryRecvError::Empty) => match later.pop_front() {
                    Some(text) => return Ok(text),
                    None => texts.recv_timeout(GOES_AFTER)?,
                },
            };
            if !text.is_learned {
                return Ok(text);
            }
            later.push_back(text);
        }
    }

    fn said(voice: &mut Voices, text: &str, language: &str) -> io::Result<Said> {
        let Said { samples, rate } = voice.say(text, language)?;
        let (before, after) = (rate * BEFORE / 100, rate * AFTER / 100);
        let samples = without_quiet_edges(&samples, before, after).to_vec();
        Ok(Said { samples, rate })
    }

    /// What Phoenix wants of the voice by now.
    struct Wanted {
        turn: Arc<AtomicU64>,
        /// How many texts it was to say.
        asked: Arc<AtomicU64>,
        is_held: Arc<AtomicBool>,
    }

    impl Wanted {
        /// For a sound of that turn.
        fn wish(&self, turn: u64) -> Wish {
            if self.turn.load(Ordering::SeqCst) != turn {
                Wish::End
            } else if self.is_held.load(Ordering::SeqCst) {
                Wish::Hold
            } else {
                Wish::GoOn
            }
        }
    }

    fn play(sounds: &Receiver<Sound>, wanted: &Wanted) {
        // Opened anew each time, for the user may have chosen another since.
        let mut speaker: Option<Speaker> = None;
        let mut told = Told::default();
        for sound in sounds {
            match sound {
                Sound::Piece(turn, sound) => {
                    if wanted.wish(turn) == Wish::End {
                        continue;
                    }
                    // The next text may be in another language, and so in
                    // another voice.
                    if speaker.as_ref().is_some_and(|it| it.rate() != sound.rate) {
                        speaker = None;
                    }
                    if speaker.is_none() {
                        speaker = Speaker::open(sound.rate).ok();
                        told.is_over();
                    }
                    if told.is_news(turn) {
                        tell(if speaker.is_some() {
                            &Line::Speaking
                        } else {
                            &Line::Mute
                        });
                    }
                    let mut last = Wish::GoOn;
                    let wish = || {
                        let wish = wanted.wish(turn);
                        if (last, wish) == (Wish::Hold, Wish::GoOn) {
                            // Whoever listens is told as when it began.
                            tell(&Line::Speaking);
                        }
                        last = wish;
                        wish
                    };
                    if let Some(open) = &mut speaker
                        && open.play(&sound.samples, wish).is_err()
                    {
                        speaker = None;
                    }
                }
                Sound::End(said) => {
                    // Asked only now: more may have come while this was heard.
                    let is_last = || said == wanted.asked.load(Ordering::SeqCst);
                    if is_last() && speaker.is_some() {
                        thread::sleep(LINGERS);
                    }
                    if is_last() {
                        speaker = None;
                        told.is_over();
                        tell(&Line::Quiet);
                    }
                }
            }
        }
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        #[test]
        fn what_is_to_be_heard_goes_ahead_of_what_is_only_learned() {
            let (give, texts) = mpsc::channel();
            let hand = |text: &str, is_learned| {
                let text = Text {
                    turn: 0,
                    text: text.to_owned(),
                    language: "tr".to_owned(),
                    is_learned,
                };
                give.send(text).expect("it is taken");
            };
            hand("Efendim?", true);
            hand("Tamam.", true);
            hand("Buyurun?", false);

            let mut later = VecDeque::new();
            let mut next = || next(&texts, &mut later).map(|text| text.text).ok();
            assert_eq!(next().as_deref(), Some("Buyurun?"));
            assert_eq!(next().as_deref(), Some("Efendim?"));
            hand("Saat üç.", false);
            assert_eq!(next().as_deref(), Some("Saat üç."));
            assert_eq!(next().as_deref(), Some("Tamam."));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn what_is_said_after_a_stop_is_told_as_a_new_beginning() {
        let mut told = Told::default();
        assert!(told.is_news(0));
        assert!(!told.is_news(0), "the next sentence of the same");
        assert!(told.is_news(1), "it was stopped in between");
        told.is_over();
        assert!(told.is_news(1));
    }

    #[test]
    fn orders_and_lines_are_those_phoenix_knows() {
        let order = |line| serde_json::from_str::<Order>(line).ok();
        let say = Order::Say {
            text: "Oldu.".to_owned(),
            language: "tr".to_owned(),
        };
        assert_eq!(
            order(r#"{"do":"say","text":"Oldu.","language":"tr"}"#),
            Some(say)
        );
        let learn = Order::Learn {
            texts: vec!["Buyurun?".to_owned()],
            language: "tr".to_owned(),
        };
        assert_eq!(
            order(r#"{"do":"learn","texts":["Buyurun?"],"language":"tr"}"#),
            Some(learn)
        );
        assert_eq!(order(r#"{"do":"stop"}"#), Some(Order::Stop));
        assert_eq!(order(r#"{"do":"hold"}"#), Some(Order::Hold));
        assert_eq!(order(r#"{"do":"go_on"}"#), Some(Order::GoOn));
        assert_eq!(order("stop"), None);
        let line = |line| serde_json::to_string(&line).expect("text");
        assert_eq!(line(Line::Speaking), r#"{"told":"speaking"}"#);
        assert_eq!(line(Line::Quiet), r#"{"told":"quiet"}"#);
        assert_eq!(line(Line::Mute), r#"{"told":"mute"}"#);
    }
}
