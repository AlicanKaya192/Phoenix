//! Phoenix's ear and its voice: two programs that stand beside it, each
//! started only while it is wanted. What is heard goes to the island's page,
//! which also says what is spoken; what is dictated goes to the page that
//! asked for it, and to no other. See `phoenix-ear` and `phoenix-voice`.

use crate::core_process::{beside_core, hide_console};
use crate::speech_files::{Part, ear_models, throw_out_broken, voice_models};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::collections::HashMap;
use std::ffi::OsString;
use std::io::{self, BufRead, BufReader, Write};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::thread;
use std::time::{Duration, Instant};
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager, Webview};

const EAR: &str = "phoenix-ear";
const VOICE: &str = "phoenix-voice";
/// To the ear, in place of a language: it is to wait for no name.
const NO_NAME: &str = "-";
/// An ear that ended by itself is started again: nobody else would do it, and
/// Phoenix would not hear its name any more. One that ends as soon as it is
/// started only so often.
const STARTED_AGAIN: u32 = 3;
const STAYED_FOR: Duration = Duration::from_secs(30);
/// An answer longer than this is not for listening.
const LONGEST_TEXT: usize = 20_000;
/// All that is had ready together; these are words, not answers.
const LONGEST_LEARNED: usize = 1_000;

/// What the user may speak and dictate in, and is answered in: every language
/// of the interface.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Language {
    Tr,
    En,
    De,
    Fr,
    Id,
    Ja,
    Ko,
    #[serde(rename = "pt-BR")]
    Pt,
    Ru,
    Zh,
}

impl Language {
    /// As the ear and the voice know it.
    fn code(self) -> &'static str {
        match self {
            Self::Tr => "tr",
            Self::En => "en",
            Self::De => "de",
            Self::Fr => "fr",
            Self::Id => "id",
            Self::Ja => "ja",
            Self::Ko => "ko",
            Self::Pt => "pt",
            Self::Ru => "ru",
            Self::Zh => "zh",
        }
    }
}

/// What became of the wish to be heard.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum EarState {
    Off,
    /// It says itself, to those who hear it, once it listens.
    Started,
    /// The models have to be fetched first.
    NoFiles,
    /// It is not there, or not for this system.
    Unsupported,
}

/// A program that takes orders on its input. It ends when that is closed, so
/// it never outlives Phoenix.
struct Helper {
    input: ChildStdin,
    program: Child,
}

impl Helper {
    /// `tell` hears each line it says, and `None` once it is gone.
    fn start(
        name: &str,
        arguments: impl IntoIterator<Item = OsString>,
        tell: impl Fn(Option<Value>) + Send + 'static,
    ) -> io::Result<Self> {
        let mut command = Command::new(beside_core(name)?);
        command
            .args(arguments)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null());
        hide_console(&mut command);
        let mut program = command.spawn()?;
        let (Some(input), Some(output)) = (program.stdin.take(), program.stdout.take()) else {
            return Err(io::ErrorKind::BrokenPipe.into());
        };
        thread::spawn(move || {
            for line in BufReader::new(output).lines().map_while(Result::ok) {
                if let Ok(line) = serde_json::from_str(&line) {
                    tell(Some(line));
                }
            }
            tell(None);
        });
        Ok(Self { input, program })
    }

    fn order(&mut self, line: &str) -> io::Result<()> {
        writeln!(self.input, "{line}")?;
        self.input.flush()
    }

    fn is_gone(&mut self) -> bool {
        !matches!(self.program.try_wait(), Ok(None))
    }
}

/// Who wants to hear of a program, by the name of their page, and the last
/// it said of itself, for those who come later.
#[derive(Default)]
struct Listeners {
    pages: HashMap<String, Channel<Value>>,
    last: Option<Value>,
}

impl Listeners {
    fn tell(&mut self, line: &Value) {
        self.pages.retain(|_, page| page.send(line.clone()).is_ok());
    }
}

/// One program and those who hear of it. `turn` tells a program that was let
/// go from the one that took its place.
#[derive(Default)]
struct Post {
    helper: Mutex<Option<Helper>>,
    turn: Mutex<u64>,
    listeners: Mutex<Listeners>,
}

#[derive(Default)]
pub struct Speech {
    ear: Post,
    voice: Post,
    /// Whose voice it is that stands ready.
    style: Mutex<String>,
    /// Who is told what is dictated, for as long as it is.
    writer: Mutex<Option<Channel<Value>>>,
}

fn lock<T>(held: &Mutex<T>) -> MutexGuard<'_, T> {
    held.lock().unwrap_or_else(PoisonError::into_inner)
}

/// Whom a line of the ear's is for.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct For {
    writer: bool,
    listeners: bool,
    /// Nothing is dictated any more after it.
    is_last: bool,
}

/// `hears_names` is false for an ear that is there for dictation alone: of
/// that one the island is to know nothing.
fn meant_for(line: &Value, hears_names: bool) -> For {
    let told = line["told"].as_str().unwrap_or_default();
    let is_dictation = matches!(told, "writes" | "written" | "wrote");
    For {
        writer: is_dictation || told == "deaf",
        listeners: hears_names && !is_dictation,
        is_last: told == "wrote" || line["why"] == "gone",
    }
}

/// Phoenix holds its tongue while the user dictates: its words would be
/// written down among theirs.
fn voice_orders(what: &str, is_dictated_to: bool) -> Vec<&str> {
    match what {
        _ if !is_dictated_to => vec![what],
        // It is told once the user is done.
        "go_on" => Vec::new(),
        // After a stop it would speak again.
        _ => vec![what, "hold"],
    }
}

impl Speech {
    fn is_dictated_to(&self) -> bool {
        lock(&self.writer).is_some()
    }

    fn tell_writer(&self, line: &Value) {
        if let Some(writer) = &*lock(&self.writer) {
            let _ = writer.send(line.clone());
        }
    }

    /// Phoenix may speak again. What it had to say meanwhile, it says now.
    fn end_dictation(&self) {
        if lock(&self.writer).take().is_some() {
            let _ = self.order_voice("go_on");
        }
    }

    fn let_voice(&self, what: &str) -> Result<(), String> {
        voice_orders(what, self.is_dictated_to())
            .into_iter()
            .try_for_each(|order| self.order_voice(order))
    }
    fn order_ear(&self, line: &str) -> Result<(), String> {
        if let Some(ear) = &mut *lock(&self.ear.helper) {
            ear.order(line).map_err(|error| error.to_string())?;
        }
        Ok(())
    }

    /// Nothing becomes of it when no voice stands there.
    fn order_voice(&self, what: &str) -> Result<(), String> {
        if let Some(voice) = &mut *lock(&self.voice.helper)
            && !voice.is_gone()
        {
            let order = json!({"do": what});
            voice
                .order(&order.to_string())
                .map_err(|error| error.to_string())?;
        }
        Ok(())
    }
}

impl Post {
    fn begin_turn(&self) -> u64 {
        let mut turn = lock(&self.turn);
        *turn += 1;
        lock(&self.listeners).last = None;
        *turn
    }

    fn is_turn(&self, turn: u64) -> bool {
        *lock(&self.turn) == turn
    }

    fn told(&self, turn: u64, line: &Value) {
        if !self.is_turn(turn) {
            return;
        }
        let mut listeners = lock(&self.listeners);
        if matches!(line["told"].as_str(), Some("ready" | "deaf")) {
            listeners.last = Some(line.clone());
        }
        listeners.tell(line);
    }

    fn hear(&self, page: &str, tell: Channel<Value>) {
        let mut listeners = lock(&self.listeners);
        if let Some(last) = &listeners.last {
            let _ = tell.send(last.clone());
        }
        listeners.pages.insert(page.to_owned(), tell);
    }
}

/// Listens for Phoenix's name, or stops; `None` stops. Called by the main
/// window at its start and whenever the settings change.
#[tauri::command]
pub async fn set_ear(app: AppHandle, language: Option<Language>) -> Result<EarState, String> {
    let speech = app.state::<Speech>();
    let mut held = lock(&speech.ear.helper);
    speech.ear.begin_turn();
    // Its microphone is free before another takes it.
    *held = None;
    speech.tell_writer(&gone());
    speech.end_dictation();
    let Some(language) = language else {
        // What it had ready to say is not wanted any more either.
        *lock(&speech.voice.helper) = None;
        return Ok(EarState::Off);
    };
    start_ear(&app, &mut held, Some(language), 0)
}

fn gone() -> Value {
    json!({"told": "deaf", "why": "gone"})
}

/// Without a language it hears no name, and only takes dictation.
fn start_ear(
    app: &AppHandle,
    held: &mut Option<Helper>,
    language: Option<Language>,
    failed: u32,
) -> Result<EarState, String> {
    let speech = app.state::<Speech>();
    let turn = speech.ear.begin_turn();
    let Some(models) = ear_models(&crate::data_dir(app)?, crate::speech_files::has_card()) else {
        return Ok(EarState::NoFiles);
    };
    let mut arguments: Vec<OsString> = vec![models.small.into(), models.large.into()];
    arguments.push(language.map_or(NO_NAME, Language::code).into());
    arguments.extend(models.card.map(OsString::from));
    let handle = app.clone();
    let since = Instant::now();
    let started = Helper::start(EAR, arguments, move |line| {
        let is_gone = line.is_none();
        let line = line.unwrap_or_else(gone);
        let speech = handle.state::<Speech>();
        if !speech.ear.is_turn(turn) {
            return;
        }
        // The page looks for the files once it hears of it.
        if line["why"] == "no_model"
            && let Ok(data_dir) = crate::data_dir(&handle)
        {
            throw_out_broken(Part::Hearing, &data_dir);
            throw_out_broken(Part::OnCard, &data_dir);
        }
        // Whoever speaks over Phoenix is not kept waiting for the page.
        if line["told"] == "over" {
            let _ = speech.order_voice("hold");
        }
        let meant = meant_for(&line, language.is_some());
        if meant.writer {
            speech.tell_writer(&line);
        }
        if meant.is_last {
            speech.end_dictation();
        }
        if meant.listeners {
            speech.ear.told(turn, &line);
        }
        if let Some(failed) = again_after(is_gone, since.elapsed(), failed)
            && language.is_some()
        {
            let mut held = lock(&speech.ear.helper);
            // The user may have changed the settings meanwhile.
            if speech.ear.is_turn(turn) {
                *held = None;
                let _ = start_ear(&handle, &mut held, language, failed);
            }
        }
    });
    Ok(match started {
        Ok(helper) => {
            *held = Some(helper);
            EarState::Started
        }
        Err(_) => EarState::Unsupported,
    })
}

/// How often it failed in a row, where it is to be started once more.
fn again_after(is_gone: bool, stayed: Duration, failed: u32) -> Option<u32> {
    let failed = if stayed > STAYED_FOR { 1 } else { failed + 1 };
    (is_gone && failed <= STARTED_AGAIN).then_some(failed)
}

/// Writes down what the user says from now on, in that language, and tells
/// it to the page on `tell`. Nothing of it is a wish to Phoenix.
#[tauri::command]
pub async fn start_dictation(
    app: AppHandle,
    language: Language,
    tell: Channel<Value>,
) -> Result<EarState, String> {
    let speech = app.state::<Speech>();
    let mut held = lock(&speech.ear.helper);
    if held.as_mut().is_none_or(Helper::is_gone) {
        let state = start_ear(&app, &mut held, None, 0)?;
        if state != EarState::Started {
            return Ok(state);
        }
    }
    *lock(&speech.writer) = Some(tell);
    let _ = speech.order_voice("hold");
    let written = held
        .as_mut()
        .map(|ear| ear.order(&format!("write {}", language.code())));
    if let Some(Err(error)) = written {
        speech.end_dictation();
        return Err(error.to_string());
    }
    Ok(EarState::Started)
}

/// The microphone is let go, or waits for the name again. The last words are
/// still told, and then that these were all.
#[tauri::command]
pub async fn stop_dictation(app: AppHandle) -> Result<(), String> {
    end_writing(&app)
}

/// Also when the window is closed: nobody sees there that they are heard.
pub fn end_writing(app: &AppHandle) -> Result<(), String> {
    let speech = app.state::<Speech>();
    if speech.is_dictated_to() {
        speech.order_ear("written")?;
    }
    Ok(())
}

/// The page is told on `tell` what the ear hears, and why it hears nothing.
#[tauri::command]
pub fn hear_ear(page: Webview, speech: tauri::State<'_, Speech>, tell: Channel<Value>) {
    speech.ear.hear(page.label(), tell);
}

#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum EarOrder {
    /// The next thing said is meant, without the name.
    Open,
    /// A question stands: what is said may be its answer, until it is told to
    /// forget.
    Ask,
    Forget,
    /// Nothing can follow what was said so far.
    Take,
}

#[tauri::command]
pub async fn order_ear(speech: tauri::State<'_, Speech>, order: EarOrder) -> Result<(), String> {
    speech.order_ear(match order {
        EarOrder::Open => "open",
        EarOrder::Ask => "ask",
        EarOrder::Forget => "forget",
        EarOrder::Take => "take",
    })
}

/// The page is told on `tell` when it is spoken and when it is quiet again.
#[tauri::command]
pub fn hear_voice(page: Webview, speech: tauri::State<'_, Speech>, tell: Channel<Value>) {
    speech.voice.hear(page.label(), tell);
}

/// Says a text after those before it. `false` when it cannot: its files or
/// a loudspeaker are missing.
#[tauri::command]
pub async fn say(
    app: AppHandle,
    text: String,
    style: String,
    language: Language,
) -> Result<bool, String> {
    if text.len() > LONGEST_TEXT {
        return Err("that is too long to be said".to_owned());
    }
    let order = json!({"do": "say", "text": text, "language": language.code()});
    order_voice(&app, style, &order)
}

/// Has the voice stand ready with these, to be said at once when `say` is
/// asked for one of them.
#[tauri::command]
pub async fn learn_to_say(
    app: AppHandle,
    texts: Vec<String>,
    style: String,
    language: Language,
) -> Result<bool, String> {
    if texts.iter().map(String::len).sum::<usize>() > LONGEST_LEARNED {
        return Err("that is too much to have ready".to_owned());
    }
    let order = json!({"do": "learn", "texts": texts, "language": language.code()});
    order_voice(&app, style, &order)
}

/// Starts the voice when it does not stand there, or it is another's.
fn order_voice(app: &AppHandle, style: String, order: &Value) -> Result<bool, String> {
    let speech = app.state::<Speech>();
    let mut held = lock(&speech.voice.helper);
    let is_another = *lock(&speech.style) != style;
    if held.as_mut().is_none_or(Helper::is_gone) || is_another {
        let Some(models) = voice_models(&crate::data_dir(app)?, &style) else {
            return Ok(false);
        };
        let turn = speech.voice.begin_turn();
        *held = None;
        let handle = app.clone();
        let started = Helper::start(VOICE, models.into_iter().map(OsString::from), move |line| {
            // Gone, it is quiet as well.
            let line = line.unwrap_or_else(|| json!({"told": "quiet"}));
            let speech = handle.state::<Speech>();
            // Phoenix would take its own words for the user's; the ear hears
            // only who speaks over them. Here, for the page would tell it too
            // late.
            if speech.voice.is_turn(turn) {
                if line["told"] == "mute"
                    && let Ok(data_dir) = crate::data_dir(&handle)
                {
                    throw_out_broken(Part::Speaking, &data_dir);
                    throw_out_broken(Part::Chinese, &data_dir);
                }
                let is_speaking = line["told"] == "speaking";
                let _ = speech.order_ear(if is_speaking { "pause" } else { "resume" });
            }
            speech.voice.told(turn, &line);
        });
        let Ok(helper) = started else {
            return Ok(false);
        };
        *held = Some(helper);
        *lock(&speech.style) = style;
    }
    if let Some(voice) = &mut *held {
        if speech.is_dictated_to() {
            // It has just been started, or a stop let it speak again.
            let hold = json!({"do": "hold"}).to_string();
            voice.order(&hold).map_err(|error| error.to_string())?;
        }
        voice
            .order(&order.to_string())
            .map_err(|error| error.to_string())?;
    }
    Ok(true)
}

#[tauri::command]
pub async fn be_quiet(speech: tauri::State<'_, Speech>) -> Result<(), String> {
    speech.let_voice("stop")
}

/// Nobody spoke over Phoenix after all: it goes on where it stopped.
#[tauri::command]
pub async fn speak_on(speech: tauri::State<'_, Speech>) -> Result<(), String> {
    speech.let_voice("go_on")
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::{Arc, mpsc};
    use tauri::ipc::InvokeResponseBody;

    fn listener() -> (Channel<Value>, mpsc::Receiver<Value>) {
        let (sender, heard) = mpsc::channel();
        let page = Channel::new(move |body| {
            if let InvokeResponseBody::Json(line) = body {
                let _ = sender.send(serde_json::from_str(&line).expect("it is JSON"));
            }
            Ok(())
        });
        (page, heard)
    }

    #[test]
    fn program_that_was_let_go_is_not_heard_and_who_comes_later_knows_the_last() {
        let post = Post::default();
        let old = post.begin_turn();
        let new = post.begin_turn();
        let (page, heard) = listener();
        let ready = json!({"told": "ready"});
        post.told(new, &ready);
        post.told(new, &json!({"told": "called"}));

        post.hear("ada", page);
        post.told(old, &json!({"told": "deaf", "why": "gone"}));
        post.told(new, &json!({"told": "nothing"}));

        let told: Vec<Value> = heard.try_iter().collect();
        assert_eq!(told, [ready, json!({"told": "nothing"})]);
    }

    #[test]
    fn what_is_dictated_is_told_to_nobody_but_the_page_that_asked() {
        let to = |line: Value, hears_names| {
            let it = meant_for(&line, hears_names);
            (it.writer, it.listeners, it.is_last)
        };
        let written = json!({"told": "written", "text": "Phoenix, sus."});
        assert_eq!(to(written, true), (true, false, false));
        assert_eq!(to(json!({"told": "writes"}), true), (true, false, false));
        assert_eq!(to(json!({"told": "wrote"}), true), (true, false, true));
        let wants = json!({"told": "wants", "text": "saat kaç?"});
        assert_eq!(to(wants, true), (false, true, false));
        assert_eq!(to(gone(), true), (true, true, true));
        let deaf = json!({"told": "deaf", "why": "no_microphone"});
        assert_eq!(to(deaf.clone(), true), (true, true, false));
        // The island does not listen: it is not to think that it does.
        assert_eq!(to(json!({"told": "ready"}), false), (false, false, false));
        assert_eq!(to(deaf, false), (true, false, false));
    }

    #[test]
    fn phoenix_says_nothing_while_the_user_dictates() {
        assert_eq!(voice_orders("go_on", true), Vec::<&str>::new());
        assert_eq!(voice_orders("stop", true), ["stop", "hold"]);
        assert_eq!(voice_orders("go_on", false), ["go_on"]);
        assert_eq!(voice_orders("stop", false), ["stop"]);
    }

    #[test]
    fn dictation_ends_once_and_tells_only_who_asked_for_it() {
        let speech = Speech::default();
        let (page, heard) = listener();
        assert!(!speech.is_dictated_to());
        *lock(&speech.writer) = Some(page);
        assert!(speech.is_dictated_to());
        speech.tell_writer(&json!({"told": "wrote"}));
        speech.end_dictation();
        assert!(!speech.is_dictated_to());
        speech.tell_writer(&json!({"told": "written", "text": "a"}));
        assert_eq!(heard.try_iter().count(), 1);
    }

    #[test]
    fn every_language_of_the_interface_can_be_dictated_in() {
        let page = [
            "tr", "en", "zh", "ko", "ja", "de", "pt-BR", "id", "ru", "fr",
        ];
        let codes = page.map(|it| {
            serde_json::from_value::<Language>(json!(it))
                .expect("it is known")
                .code()
        });
        let ear = ["tr", "en", "zh", "ko", "ja", "de", "pt", "id", "ru", "fr"];
        assert_eq!(codes, ear);
    }

    #[test]
    fn ear_that_ended_is_started_again_but_not_forever() {
        let (long, short) = (STAYED_FOR * 2, Duration::from_millis(10));
        // Every line it says comes by here as well.
        assert_eq!(again_after(false, long, 0), None);
        assert_eq!(again_after(true, long, 0), Some(1));
        assert_eq!(again_after(true, long, 3), Some(1));
        assert_eq!(again_after(true, short, 2), Some(3));
        assert_eq!(again_after(true, short, 3), None);
    }

    #[test]
    fn missing_program_is_an_error_and_not_a_silence() {
        let gone = Arc::new(Mutex::new(false));
        let told = Arc::clone(&gone);
        let started = Helper::start("phoenix-nobody", [], move |_| *lock(&told) = true);
        assert!(started.is_err());
        assert!(!*lock(&gone));
    }
}
