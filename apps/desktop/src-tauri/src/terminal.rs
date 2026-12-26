//! The user's own shell in a panel of the main window. It lives here and not
//! in the core: the core has no request for it, so no agent, no other program
//! and no other computer can type into it or read what it shows. Only the
//! main window's page is given the commands.

use crate::folders;
use phoenix_platform::{Terminal, TerminalOutput, TerminalSize, users_shell};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::env;
use std::io::Read;
use std::path::Path;
use std::sync::mpsc::{self, Sender};
use std::sync::{Arc, Condvar, Mutex, MutexGuard};
use std::thread;
use std::time::Duration;
use tauri::State;
use tauri::ipc::{Channel, InvokeResponseBody};

const READ_AT_ONCE: usize = 32 * 1024;
/// How much may be on its way to the page. A program that writes without end
/// then waits for the page instead of filling the memory.
const MOST_ON_THE_WAY: usize = 512 * 1024;
/// Programs write line by line. What comes within this time goes to the page
/// together: telling it takes longer than drawing.
const TOGETHER: Duration = Duration::from_millis(8);
/// Where something keeps the terminal open after its shell, the page is told
/// of the end without the rest.
const REST_WITHIN: Duration = Duration::from_secs(2);
/// What the page hears after the last letters.
const ENDED: &str = "\"ended\"";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
pub struct Size {
    columns: u16,
    rows: u16,
}

impl From<Size> for TerminalSize {
    fn from(size: Size) -> Self {
        Self {
            columns: size.columns,
            rows: size.rows,
        }
    }
}

#[derive(Debug, Serialize)]
pub struct Opened {
    id: u32,
    /// The shell, as the user knows it.
    shell: String,
}

/// The terminals that are open, by the number the page was given.
#[derive(Default)]
pub struct Terminals {
    kept: Arc<Mutex<Kept>>,
}

#[derive(Default)]
struct Kept {
    last: u32,
    open: HashMap<u32, Session>,
}

#[derive(Clone)]
struct Session {
    terminal: Arc<Terminal>,
    typed: Sender<String>,
    flow: Arc<Flow>,
}

impl Session {
    /// Nobody draws the rest, and the system waits until it has been read.
    fn close(&self) {
        self.flow.let_everything_go();
        self.terminal.close();
    }
}

impl Terminals {
    fn open(
        &self,
        folder: &Path,
        size: TerminalSize,
        tell: impl Fn(InvokeResponseBody) -> bool + Send + 'static,
    ) -> Result<Opened, String> {
        let shell = users_shell();
        let (terminal, output) = Terminal::open(&shell, folder, size)
            .map_err(|error| format!("Terminal açılamadı: {error}"))?;
        let terminal = Arc::new(terminal);
        let flow = Arc::new(Flow::default());
        let session = Session {
            terminal: Arc::clone(&terminal),
            typed: pass_on_what_is_typed(&terminal),
            flow: Arc::clone(&flow),
        };
        let id = {
            let mut kept = lock(&self.kept);
            kept.last += 1;
            let id = kept.last;
            kept.open.insert(id, session);
            id
        };
        let kept = Arc::clone(&self.kept);
        show(terminal, output, flow, tell, move || {
            lock(&kept).open.remove(&id);
        });
        Ok(Opened {
            id,
            shell: shell.name,
        })
    }

    /// `None` for one that has ended.
    fn session(&self, id: u32) -> Option<Session> {
        lock(&self.kept).open.get(&id).cloned()
    }

    fn close(&self, id: u32) {
        let session = lock(&self.kept).open.remove(&id);
        if let Some(session) = session {
            session.close();
        }
    }

    pub fn close_all(&self) {
        let all: Vec<_> = lock(&self.kept).open.drain().collect();
        for (_, session) in all {
            thread::spawn(move || session.close());
        }
    }
}

/// What a program does not take at once waits here, in its order, and not in
/// the window.
fn pass_on_what_is_typed(terminal: &Arc<Terminal>) -> Sender<String> {
    let (typed, waiting) = mpsc::channel::<String>();
    let terminal = Arc::downgrade(terminal);
    thread::spawn(move || {
        for text in waiting {
            let Some(terminal) = terminal.upgrade() else {
                return;
            };
            if terminal.write(text.as_bytes()).is_err() {
                return;
            }
        }
    });
    typed
}

/// Tells the page what the terminal shows, and once that the shell has ended.
fn show(
    terminal: Arc<Terminal>,
    mut output: TerminalOutput,
    flow: Arc<Flow>,
    tell: impl Fn(InvokeResponseBody) -> bool + Send + 'static,
    forget: impl FnOnce() + Send + 'static,
) {
    let (finished, all_shown) = mpsc::channel();
    let tell = Arc::new(Mutex::new(tell));
    let tell_more = Arc::clone(&tell);
    let read = Arc::clone(&flow);
    thread::spawn(move || {
        let mut buffer = vec![0; READ_AT_ONCE];
        while let Ok(count @ 1..) = output.read(&mut buffer) {
            read.add(&buffer[..count]);
        }
        read.end();
    });
    thread::spawn(move || {
        while let Some(shown) = flow.next() {
            lock(&tell_more)(InvokeResponseBody::Raw(shown));
            thread::sleep(TOGETHER);
        }
        // Nobody listens any more where the end was told already.
        let _ = finished.send(());
    });
    thread::spawn(move || {
        // Whatever went wrong, the shell cannot be followed any longer.
        let _ = terminal.wait();
        terminal.close();
        let _ = all_shown.recv_timeout(REST_WITHIN);
        forget();
        lock(&tell)(InvokeResponseBody::Json(ENDED.to_owned()));
    });
}

/// What was read and is not drawn yet.
#[derive(Default)]
struct Flow {
    state: Mutex<OnTheWay>,
    changed: Condvar,
}

#[derive(Default)]
struct OnTheWay {
    /// Read, and not told to the page yet.
    waiting: Vec<u8>,
    /// Told, and not drawn yet, in bytes.
    told: usize,
    /// Nothing more comes.
    has_ended: bool,
    /// The terminal closes: what comes is read and dropped.
    is_over: bool,
}

impl Flow {
    /// Takes what was read, once there is room for it.
    fn add(&self, shown: &[u8]) {
        let mut state = self.wait_while(|state| {
            !state.is_over && state.waiting.len() + state.told >= MOST_ON_THE_WAY
        });
        if !state.is_over {
            state.waiting.extend_from_slice(shown);
            self.changed.notify_all();
        }
    }

    /// Waits for something to tell; `None` when nothing more comes.
    fn next(&self) -> Option<Vec<u8>> {
        let mut state =
            self.wait_while(|state| state.waiting.is_empty() && !state.has_ended && !state.is_over);
        if state.is_over || state.waiting.is_empty() {
            return None;
        }
        state.told += state.waiting.len();
        Some(std::mem::take(&mut state.waiting))
    }

    fn drew(&self, count: usize) {
        let mut state = lock(&self.state);
        state.told = state.told.saturating_sub(count);
        self.changed.notify_all();
    }

    fn end(&self) {
        lock(&self.state).has_ended = true;
        self.changed.notify_all();
    }

    fn let_everything_go(&self) {
        lock(&self.state).is_over = true;
        self.changed.notify_all();
    }

    fn wait_while(&self, not_yet: impl Fn(&OnTheWay) -> bool) -> MutexGuard<'_, OnTheWay> {
        self.changed
            .wait_while(lock(&self.state), |state| not_yet(state))
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }
}

fn lock<T: ?Sized>(guarded: &Mutex<T>) -> MutexGuard<'_, T> {
    guarded
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

/// Opens a terminal in the folder of a chat, or in the user's own where there
/// is none. `tell` gets what it shows as bytes and `ended` when it is over.
#[tauri::command]
pub async fn open_terminal(
    terminals: State<'_, Terminals>,
    folder: Option<String>,
    size: Size,
    tell: Channel<InvokeResponseBody>,
) -> Result<Opened, String> {
    let home = || env::home_dir().ok_or("Kullanıcı klasörü bulunamadı.");
    let folder = match &folder {
        Some(folder) => folders::local_folder(folder)?.to_owned(),
        None => home()?,
    };
    terminals.open(&folder, size.into(), move |what| tell.send(what).is_ok())
}

/// What the user typed or pasted; nothing for one that has ended.
#[tauri::command]
pub fn write_to_terminal(terminals: State<'_, Terminals>, id: u32, text: String) {
    if let Some(session) = terminals.session(id) {
        // It ends just now; there is nothing left to type into.
        let _ = session.typed.send(text);
    }
}

#[tauri::command]
pub fn resize_terminal(terminals: State<'_, Terminals>, id: u32, size: Size) -> Result<(), String> {
    match terminals.session(id) {
        Some(session) => session
            .terminal
            .resize(size.into())
            .map_err(|error| format!("Terminalin boyutu değişmedi: {error}")),
        None => Ok(()),
    }
}

/// The page has drawn so many of the bytes it was told.
#[tauri::command]
pub fn terminal_took(terminals: State<'_, Terminals>, id: u32, bytes: usize) {
    if let Some(session) = terminals.session(id) {
        session.flow.drew(bytes);
    }
}

/// The programs that would end with the terminal, beside its shell.
#[tauri::command]
pub async fn running_in_terminal(
    terminals: State<'_, Terminals>,
    id: u32,
) -> Result<Vec<String>, String> {
    match terminals.session(id) {
        Some(session) => session
            .terminal
            .running()
            .map_err(|error| format!("Terminalde ne çalıştığı öğrenilemedi: {error}")),
        None => Ok(Vec::new()),
    }
}

#[tauri::command]
pub async fn close_terminal(terminals: State<'_, Terminals>, id: u32) -> Result<(), String> {
    terminals.close(id);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Instant;

    const SIZE: TerminalSize = TerminalSize {
        columns: 100,
        rows: 30,
    };
    /// The shell reads the user's own profile first.
    const PATIENCE: Duration = Duration::from_secs(60);

    enum Told {
        Shown(String),
        Ended,
    }

    fn opened(terminals: &Terminals) -> (u32, mpsc::Receiver<Told>) {
        let (tell, told) = mpsc::channel();
        let opened = terminals
            .open(&env::temp_dir(), SIZE, move |what| {
                tell.send(match what {
                    InvokeResponseBody::Raw(bytes) => {
                        Told::Shown(String::from_utf8_lossy(&bytes).into_owned())
                    }
                    InvokeResponseBody::Json(text) => {
                        assert_eq!(text, ENDED);
                        Told::Ended
                    }
                })
                .is_ok()
            })
            .expect("a terminal opens");
        assert!(!opened.shell.is_empty());
        (opened.id, told)
    }

    fn wait_for(told: &mpsc::Receiver<Told>, text: &str) {
        let until = Instant::now() + PATIENCE;
        let mut so_far = String::new();
        while !so_far.contains(text) {
            match told.recv_timeout(until.saturating_duration_since(Instant::now())) {
                Ok(Told::Shown(more)) => so_far.push_str(&more),
                Ok(Told::Ended) => panic!("it ended after {so_far:?}"),
                Err(_) => panic!("no {text:?} in {so_far:?}"),
            }
        }
    }

    fn ends(told: &mpsc::Receiver<Told>) -> bool {
        let until = Instant::now() + PATIENCE;
        loop {
            match told.recv_timeout(until.saturating_duration_since(Instant::now())) {
                Ok(Told::Shown(_)) => {}
                Ok(Told::Ended) => return true,
                Err(_) => return false,
            }
        }
    }

    fn enter(terminals: &Terminals, id: u32, line: &str) {
        let session = terminals.session(id).expect("it is open");
        session
            .typed
            .send(format!("{line}\r"))
            .expect("it takes what is typed");
    }

    #[test]
    fn terminal_shows_what_was_typed_in_it_and_is_forgotten_with_its_shell() {
        let terminals = Terminals::default();
        let (first, told) = opened(&terminals);
        let (second, _other) = opened(&terminals);
        assert_ne!(first, second);

        // The answer does not stand in the question.
        enter(&terminals, first, "echo $(40+2)$(40+3)");
        wait_for(&told, if cfg!(windows) { "42" } else { "+" });
        enter(&terminals, first, "exit");

        assert!(ends(&told));
        assert!(terminals.session(first).is_none());
        assert!(terminals.session(second).is_some());
        terminals.close_all();
    }

    #[test]
    fn closed_terminal_ends_although_its_page_draws_nothing_any_more() {
        let terminals = Terminals::default();
        let (id, told) = opened(&terminals);
        let session = terminals.session(id).expect("it is open");
        // As a page that stopped drawing leaves it.
        lock(&session.flow.state).told = MOST_ON_THE_WAY;

        terminals.close(id);

        assert!(terminals.session(id).is_none());
        assert!(ends(&told));
        terminals.close(id);
    }

    #[test]
    fn page_that_loads_anew_leaves_no_terminal_behind() {
        let terminals = Terminals::default();
        let all = [opened(&terminals), opened(&terminals)];

        terminals.close_all();

        for (id, told) in &all {
            assert!(terminals.session(*id).is_none());
            assert!(ends(told));
        }
    }

    #[test]
    fn lines_that_come_together_are_told_together() {
        let flow = Flow::default();
        flow.add(b"bir\n");
        flow.add(b"iki\n");
        flow.end();

        assert_eq!(flow.next().as_deref(), Some(&b"bir\niki\n"[..]));
        assert_eq!(flow.next(), None);
    }

    #[test]
    fn what_the_page_has_not_drawn_holds_the_rest_back() {
        let flow = Arc::new(Flow::default());
        flow.add(&vec![0; MOST_ON_THE_WAY]);
        assert_eq!(flow.next().map(|told| told.len()), Some(MOST_ON_THE_WAY));
        let (tell, passed) = mpsc::channel();
        let waiting = Arc::clone(&flow);
        thread::spawn(move || {
            waiting.add(b"a");
            let _ = tell.send(());
        });
        assert!(passed.recv_timeout(Duration::from_millis(100)).is_err());

        flow.drew(1);

        assert_eq!(passed.recv_timeout(PATIENCE), Ok(()));
        assert_eq!(flow.next().as_deref(), Some(&b"a"[..]));
        flow.let_everything_go();
        flow.add(b"b");
        assert_eq!(flow.next(), None);
    }

    /// The other windows and the page in the browser are not given one of the
    /// commands, and the preview's page none at all.
    #[test]
    fn only_the_main_window_may_open_a_terminal() {
        const FILES: [(&str, &str); 4] = [
            ("main", include_str!("../capabilities/main.json")),
            ("ada", include_str!("../capabilities/ada.json")),
            ("cevap", include_str!("../capabilities/cevap.json")),
            ("isaret", include_str!("../capabilities/isaret.json")),
        ];
        for (window, text) in FILES {
            let file: serde_json::Value = serde_json::from_str(text).expect("it is JSON");
            assert_eq!(file["webviews"], serde_json::json!([window]));
            let has_one = file["permissions"]
                .as_array()
                .expect("a list")
                .iter()
                .filter_map(serde_json::Value::as_str)
                .any(|permission| {
                    permission.contains("terminal") && !permission.contains("sign-in")
                });
            assert_eq!(has_one, window == "main", "{window}");
        }
    }
}
