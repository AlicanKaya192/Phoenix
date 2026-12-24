//! Phoenix's ear and its voice: two programs that stand beside it, each
//! started only while it is wanted. What is heard goes to the island's page,
//! which also says what is spoken. See `phoenix-ear` and `phoenix-voice`.

use crate::core_process::hide_console;
use crate::speech_files::{ear_models, voice_models};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::collections::HashMap;
use std::ffi::OsString;
use std::io::{self, BufRead, BufReader, Write};
use std::path::PathBuf;
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::thread;
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager, Webview};

const EAR: &str = "phoenix-ear";
const VOICE: &str = "phoenix-voice";
/// An answer longer than this is not for listening.
const LONGEST_TEXT: usize = 20_000;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Language {
    Tr,
    En,
}

impl Language {
    fn code(self) -> &'static str {
        match self {
            Self::Tr => "tr",
            Self::En => "en",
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
        let file = format!("{name}{}", std::env::consts::EXE_SUFFIX);
        let place: PathBuf = std::env::current_exe()?.with_file_name(file);
        let mut command = Command::new(place);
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
}

fn lock<T>(held: &Mutex<T>) -> MutexGuard<'_, T> {
    held.lock().unwrap_or_else(PoisonError::into_inner)
}

impl Post {
    fn begin_turn(&self) -> u64 {
        let mut turn = lock(&self.turn);
        *turn += 1;
        lock(&self.listeners).last = None;
        *turn
    }

    fn told(&self, turn: u64, line: &Value) {
        if *lock(&self.turn) != turn {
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
    let turn = speech.ear.begin_turn();
    // Its microphone is free before another takes it.
    *held = None;
    let Some(language) = language else {
        return Ok(EarState::Off);
    };
    let Some(models) = ear_models(&crate::data_dir(&app)?) else {
        return Ok(EarState::NoFiles);
    };
    let [small, large] = models.map(OsString::from);
    let handle = app.clone();
    let started = Helper::start(EAR, [small, large, language.code().into()], move |line| {
        let gone = || json!({"told": "deaf", "why": "gone"});
        let ear = &handle.state::<Speech>().ear;
        ear.told(turn, &line.unwrap_or_else(gone));
    });
    Ok(match started {
        Ok(helper) => {
            *held = Some(helper);
            EarState::Started
        }
        Err(_) => EarState::Unsupported,
    })
}

/// The page is told on `tell` what the ear hears, and why it hears nothing.
#[tauri::command]
pub fn hear_ear(page: Webview, speech: tauri::State<'_, Speech>, tell: Channel<Value>) {
    speech.ear.hear(page.label(), tell);
}

#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum EarOrder {
    /// Whatever comes next is meant, without the name.
    Open,
    Forget,
    /// Phoenix speaks itself, and is not to hear that.
    Pause,
    Resume,
}

#[tauri::command]
pub async fn order_ear(speech: tauri::State<'_, Speech>, order: EarOrder) -> Result<(), String> {
    let line = match order {
        EarOrder::Open => "open",
        EarOrder::Forget => "forget",
        EarOrder::Pause => "pause",
        EarOrder::Resume => "resume",
    };
    if let Some(ear) = &mut *lock(&speech.ear.helper) {
        ear.order(line).map_err(|error| error.to_string())?;
    }
    Ok(())
}

/// The page is told on `tell` when it is spoken and when it is quiet again.
#[tauri::command]
pub fn hear_voice(page: Webview, speech: tauri::State<'_, Speech>, tell: Channel<Value>) {
    speech.voice.hear(page.label(), tell);
}

/// Says a text after those before it. Without one, the voice only gets
/// ready. `false` when it cannot: its files or a loudspeaker are missing.
#[tauri::command]
pub async fn say(
    app: AppHandle,
    text: Option<String>,
    style: String,
    language: Language,
) -> Result<bool, String> {
    if text.as_ref().is_some_and(|text| text.len() > LONGEST_TEXT) {
        return Err("that is too long to be said".to_owned());
    }
    let speech = app.state::<Speech>();
    let mut held = lock(&speech.voice.helper);
    let is_another = *lock(&speech.style) != style;
    if held.as_mut().is_none_or(Helper::is_gone) || is_another {
        let Some(models) = voice_models(&crate::data_dir(&app)?, &style) else {
            return Ok(false);
        };
        let turn = speech.voice.begin_turn();
        *held = None;
        let handle = app.clone();
        let started = Helper::start(VOICE, models.map(OsString::from), move |line| {
            // Gone, it is quiet as well.
            let line = line.unwrap_or_else(|| json!({"told": "quiet"}));
            handle.state::<Speech>().voice.told(turn, &line);
        });
        let Ok(helper) = started else {
            return Ok(false);
        };
        *held = Some(helper);
        *lock(&speech.style) = style;
    }
    if let (Some(voice), Some(text)) = (&mut *held, text) {
        let order = json!({"do": "say", "text": text, "language": language.code()});
        voice
            .order(&order.to_string())
            .map_err(|error| error.to_string())?;
    }
    Ok(true)
}

#[tauri::command]
pub async fn be_quiet(speech: tauri::State<'_, Speech>) -> Result<(), String> {
    if let Some(voice) = &mut *lock(&speech.voice.helper)
        && !voice.is_gone()
    {
        let order = json!({"do": "stop"});
        voice
            .order(&order.to_string())
            .map_err(|error| error.to_string())?;
    }
    Ok(())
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
    fn missing_program_is_an_error_and_not_a_silence() {
        let gone = Arc::new(Mutex::new(false));
        let told = Arc::clone(&gone);
        let started = Helper::start("phoenix-nobody", [], move |_| *lock(&told) = true);
        assert!(started.is_err());
        assert!(!*lock(&gone));
    }
}
