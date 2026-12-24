//! The ear as a program of its own: Phoenix starts it while the user wants to
//! be heard, and it is gone with everything it heard once Phoenix is.
//!
//! `phoenix-ear <small model> <large model> <language>` tells one line of
//! JSON for each thing on its output, and takes one word for each on its
//! input: `open`, `forget`, `pause`, `resume`.

use serde::Serialize;
use std::io::{self, BufRead, Write};

/// What Phoenix is told, one to a line.
#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "told", rename_all = "snake_case")]
enum Line {
    /// It listens now.
    Ready,
    Called,
    Wants {
        text: String,
    },
    Nothing,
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
    Forget,
    Pause,
    Resume,
}

impl Order {
    fn read(line: &str) -> Option<Self> {
        match line.trim() {
            "open" => Some(Self::Open),
            "forget" => Some(Self::Forget),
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
    let [small, large, language] = arguments.as_slice() else {
        eprintln!("phoenix-ear <small model> <large model> <language>");
        std::process::exit(2);
    };
    hearing::run(small.into(), large.into(), language.clone());
}

#[cfg(hears)]
mod hearing {
    use super::{Line, Order, Why, orders, tell};
    use phoenix_ear::ear::{Ask, Ear, Told};
    use phoenix_ear::reader::Reader;
    use phoenix_ear::speech::BLOCK;
    use phoenix_platform::Microphone;
    use std::io;
    use std::path::{Path, PathBuf};
    use std::sync::Arc;
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender};
    use std::thread;
    use std::time::Duration;

    /// The name is said to the models as well: without it they take it for
    /// words they know better. No more than that, or they find the rest too.
    const HINT: &str = "Phoenix";
    const BETWEEN_READS: Duration = Duration::from_millis(20);
    const CHANGES_WITHIN: Duration = Duration::from_millis(500);
    const TRIES_AGAIN_AFTER: Duration = Duration::from_secs(3);
    /// The large model fills most of a gigabyte; it goes when nobody called
    /// for so long.
    const KEEPS_LARGE_FOR: Duration = Duration::from_secs(300);

    enum News {
        Block(Vec<i16>),
        Listens,
        Deaf(Why),
        Name(String),
        Text(u64, String),
        Order(Order),
        Over,
    }

    enum Job {
        /// It will be needed in a moment.
        Load,
        Read(u64, Vec<i16>, Arc<AtomicBool>),
    }

    pub fn run(small: PathBuf, large: PathBuf, language: String) {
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
        let (told, speaks) = (tell_news.clone(), language.clone());
        thread::spawn(move || read_names(small, &speaks, &name_jobs, &told));
        let told = tell_news.clone();
        thread::spawn(move || read_texts(&large, &language, &text_jobs, &told));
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

    /// Nothing can be heard until the user has changed something; Phoenix
    /// starts another ear then.
    fn stay_deaf(why: Why) {
        tell(&Line::Deaf { why });
        orders(|_| ());
    }

    /// Everything comes together here, one after the other.
    fn attend(news: &Receiver<News>, names: &Sender<Vec<i16>>, texts: &Sender<Job>) {
        let mut ear = Ear::default();
        let mut is_paused = false;
        // Set once nobody wants the text that is being read any more.
        let mut given_up = Arc::new(AtomicBool::new(false));
        while let Ok(news) = news.recv() {
            let asks = match news {
                News::Block(_) if is_paused => Vec::new(),
                News::Block(block) => ear.push(&block),
                News::Name(said) => ear.name_read(&said),
                News::Text(number, said) => ear.text_read(number, &said),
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
                        Order::Forget => ear.forget(),
                        Order::Pause => {
                            is_paused = true;
                            ear.forget();
                        }
                        Order::Resume => is_paused = false,
                    }
                    Vec::new()
                }
                News::Over => return,
            };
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
                    Ask::Tell(Told::Wants(text)) => tell(&Line::Wants { text }),
                    Ask::Tell(Told::Nothing) => tell(&Line::Nothing),
                }
            }
        }
    }

    fn read_names(
        mut small: Reader,
        language: &str,
        clips: &Receiver<Vec<i16>>,
        news: &Sender<News>,
    ) {
        let never = AtomicBool::new(false);
        for clip in clips {
            let said = small.read(&clip, language, HINT, &never);
            let _ = news.send(News::Name(said.unwrap_or_default()));
        }
    }

    fn read_texts(large: &Path, language: &str, jobs: &Receiver<Job>, news: &Sender<News>) {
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
            if reader.is_none() {
                reader = Reader::open(large).ok();
            }
            let Job::Read(number, clip, given_up) = job else {
                continue;
            };
            let said = reader
                .as_mut()
                .and_then(|reader| reader.read(&clip, language, HINT, &given_up));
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
        let mut heard = Vec::new();
        while microphone.read(&mut heard).is_ok() {
            let whole = heard.len() / BLOCK * BLOCK;
            for block in heard.drain(..whole).collect::<Vec<_>>().chunks(BLOCK) {
                news.send(News::Block(block.to_vec())).ok()?;
            }
            thread::sleep(BETWEEN_READS);
        }
        Some(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lines_and_orders_are_those_phoenix_knows() {
        let line = |line| serde_json::to_string(&line).expect("text");
        assert_eq!(line(Line::Ready), r#"{"told":"ready"}"#);
        let wants = Line::Wants {
            text: "saat \"kaç\"?".to_owned(),
        };
        assert_eq!(line(wants), r#"{"told":"wants","text":"saat \"kaç\"?"}"#);
        let deaf = Line::Deaf {
            why: Why::NotAllowed,
        };
        assert_eq!(line(deaf), r#"{"told":"deaf","why":"not_allowed"}"#);
        assert_eq!(Order::read("open\r\n"), Some(Order::Open));
        assert_eq!(Order::read("rm -rf"), None);
    }
}
