//! Shows on the user's Discord profile that Phoenix is running. The Discord
//! app on the same computer listens on a named pipe (a Unix socket elsewhere);
//! Phoenix writes only there and opens no network connection of its own.
//!
//! A frame is an opcode and a length, both little-endian `u32`, and JSON.
//! Discord answers every request, so each one is read back before the next.

use serde::Deserialize;
use serde_json::{Value, json};
use std::io::{self, Read, Write};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender};
use std::sync::{Mutex, PoisonError};
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

const HANDSHAKE: u32 = 0;
const FRAME: u32 = 1;
const CLOSE: u32 = 2;
const PING: u32 = 3;
const PONG: u32 = 4;
const HEADER_LEN: usize = 8;
/// Far more than any answer to what is asked here.
const FRAME_LIMIT: usize = 64 * 1024;
/// Discord listens on the first free one of these.
const PIPE_COUNT: u32 = 10;
/// The picture uploaded under this name with the Discord application.
const PICTURE: &str = "phoenix";
/// Discord's own limits on a line of the status, in characters.
const TEXT_LENGTH: std::ops::RangeInclusive<usize> = 2..=128;
const CLIENT_ID_LIMIT: usize = 20;

/// What the profile shows beside Phoenix's name and the time.
#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
pub struct Status {
    /// The public id of the application registered with Discord.
    client_id: String,
    text: String,
}

impl Status {
    fn is_valid(&self) -> bool {
        (1..=CLIENT_ID_LIMIT).contains(&self.client_id.len())
            && self.client_id.bytes().all(|byte| byte.is_ascii_digit())
            && TEXT_LENGTH.contains(&self.text.chars().count())
    }
}

/// How often Discord is spoken to.
#[derive(Clone, Copy)]
struct Pace {
    /// Discord drops changes that come faster than this.
    between_changes: Duration,
    /// An unchanged status is sent again, or Discord takes it for a stale one.
    refresh: Duration,
    /// Discord may be starting too, so the first attempts come quickly.
    first_retries: Duration,
    retry: Duration,
}

const PACE: Pace = Pace {
    between_changes: Duration::from_secs(15),
    refresh: Duration::from_secs(60),
    first_retries: Duration::from_secs(2),
    retry: Duration::from_secs(20),
};
const FIRST_RETRIES: u32 = 5;

/// Keeps the status on the profile from a thread of its own, so a Discord
/// that is closed, slow or missing never holds Phoenix up.
#[derive(Default)]
pub struct Presence(Mutex<Option<Sender<Option<Status>>>>);

impl Presence {
    /// Shows `status`; `None` takes it off the profile.
    pub fn show(&self, status: Option<Status>) -> Result<(), String> {
        if status.as_ref().is_some_and(|status| !status.is_valid()) {
            return Err("Discord durumu geçersiz.".to_owned());
        }
        let mut sender = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        if sender.is_none() && status.is_none() {
            return Ok(());
        }
        let sender = sender.get_or_insert_with(|| {
            let (sender, receiver) = mpsc::channel();
            thread::spawn(move || keep_shown(&receiver, open_pipe, PACE));
            sender
        });
        // The thread ends only with this sender.
        let _ = sender.send(status);
        Ok(())
    }
}

fn keep_shown<S: Read + Write>(
    wanted: &Receiver<Option<Status>>,
    mut open: impl FnMut() -> Option<S>,
    pace: Pace,
) {
    let started_at = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    let mut failures = 0;
    let mut current: Option<Status> = None;
    let mut discord: Option<Discord<S>> = None;
    let mut due = Instant::now();
    loop {
        let change = if current.is_some() {
            wanted.recv_timeout(due.saturating_duration_since(Instant::now()))
        } else {
            wanted.recv().map_err(|_| RecvTimeoutError::Disconnected)
        };
        match change {
            Ok(status) => {
                let sent_at = discord.as_ref().and_then(|discord| discord.sent_at);
                current = status;
                if current.is_none() {
                    // Closing the pipe takes the status off too.
                    if let Some(mut discord) = discord.take() {
                        let _ = discord.show(None, started_at);
                    }
                    failures = 0;
                    due = Instant::now();
                } else if let Some(sent_at) = sent_at {
                    due = due.min(sent_at + pace.between_changes);
                }
                continue;
            }
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => return,
        }
        let Some(status) = &current else { continue };
        let shown = match discord.take() {
            Some(discord) => Ok(discord),
            None => Discord::connect(&mut open, &status.client_id),
        }
        .and_then(|mut discord| {
            discord.show(Some(&status.text), started_at)?;
            Ok(discord)
        });
        match shown {
            Ok(connected) => {
                discord = Some(connected);
                failures = 0;
                due = Instant::now() + pace.refresh;
            }
            Err(_) => {
                failures += 1;
                due = Instant::now()
                    + if failures <= FIRST_RETRIES {
                        pace.first_retries
                    } else {
                        pace.retry
                    };
            }
        }
    }
}

/// A connection Discord has answered.
struct Discord<S> {
    pipe: S,
    sent_at: Option<Instant>,
    requests: u64,
}

impl<S: Read + Write> Discord<S> {
    fn connect(open: &mut impl FnMut() -> Option<S>, client_id: &str) -> io::Result<Self> {
        let mut pipe = open().ok_or(io::ErrorKind::NotFound)?;
        write_frame(
            &mut pipe,
            HANDSHAKE,
            &json!({ "v": 1, "client_id": client_id }),
        )?;
        // A status sent before Discord is ready is dropped without a word.
        answer(&mut pipe, |message| message["evt"] == "READY")?;
        Ok(Self {
            pipe,
            sent_at: None,
            requests: 0,
        })
    }

    fn show(&mut self, text: Option<&str>, started_at: u64) -> io::Result<()> {
        self.requests += 1;
        let nonce = self.requests.to_string();
        let activity = text.map(|text| {
            json!({
                "details": text,
                "timestamps": { "start": started_at },
                "assets": { "large_image": PICTURE, "large_text": "Phoenix" },
            })
        });
        let request = json!({
            "cmd": "SET_ACTIVITY",
            "args": { "pid": std::process::id(), "activity": activity },
            "nonce": nonce,
        });
        write_frame(&mut self.pipe, FRAME, &request)?;
        answer(&mut self.pipe, |message| message["nonce"] == nonce)?;
        self.sent_at = Some(Instant::now());
        Ok(())
    }
}

/// Reads until the message `expected`, keeping the connection alive meanwhile.
fn answer(pipe: &mut (impl Read + Write), expected: impl Fn(&Value) -> bool) -> io::Result<()> {
    loop {
        let (opcode, message) = read_frame(pipe)?;
        match opcode {
            CLOSE => return Err(io::ErrorKind::ConnectionAborted.into()),
            PING => write_frame(pipe, PONG, &message)?,
            _ if expected(&message) => return Ok(()),
            _ => {}
        }
    }
}

/// In one write: Discord reads the header and the body together.
fn write_frame(pipe: &mut impl Write, opcode: u32, message: &Value) -> io::Result<()> {
    let body = message.to_string();
    let length = u32::try_from(body.len()).map_err(|_| io::ErrorKind::InvalidInput)?;
    let mut frame = Vec::with_capacity(HEADER_LEN + body.len());
    frame.extend(opcode.to_le_bytes());
    frame.extend(length.to_le_bytes());
    frame.extend(body.as_bytes());
    pipe.write_all(&frame)?;
    pipe.flush()
}

fn read_frame(pipe: &mut impl Read) -> io::Result<(u32, Value)> {
    let mut word = [0; HEADER_LEN / 2];
    pipe.read_exact(&mut word)?;
    let opcode = u32::from_le_bytes(word);
    pipe.read_exact(&mut word)?;
    let length = u32::from_le_bytes(word) as usize;
    if length > FRAME_LIMIT {
        return Err(io::ErrorKind::InvalidData.into());
    }
    let mut body = vec![0; length];
    pipe.read_exact(&mut body)?;
    Ok((opcode, serde_json::from_slice(&body)?))
}

#[cfg(windows)]
fn open_pipe() -> Option<std::fs::File> {
    (0..PIPE_COUNT).find_map(|index| open_named_pipe(&format!(r"\\.\pipe\discord-ipc-{index}")))
}

/// Whoever serves the pipe may learn which user this is, but not act as them.
#[cfg(windows)]
fn open_named_pipe(path: &str) -> Option<std::fs::File> {
    use std::os::windows::fs::OpenOptionsExt;

    const SECURITY_IDENTIFICATION: u32 = 0x0001_0000;
    std::fs::OpenOptions::new()
        .read(true)
        .write(true)
        .security_qos_flags(SECURITY_IDENTIFICATION)
        .open(path)
        .ok()
}

#[cfg(unix)]
fn open_pipe() -> Option<std::os::unix::net::UnixStream> {
    use std::os::unix::net::UnixStream;

    /// Where Discord puts its socket, in the order it looks.
    const FOLDER_VARIABLES: &[&str] = &["XDG_RUNTIME_DIR", "TMPDIR", "TMP", "TEMP"];
    const ANSWER_WAIT: Duration = Duration::from_secs(5);
    let folders: Vec<std::path::PathBuf> = FOLDER_VARIABLES
        .iter()
        .filter_map(std::env::var_os)
        .chain(["/tmp".into()])
        .map(Into::into)
        .collect();
    let pipe = (0..PIPE_COUNT).find_map(|index| {
        folders.iter().find_map(|folder| {
            UnixStream::connect(folder.join(format!("discord-ipc-{index}"))).ok()
        })
    })?;
    pipe.set_read_timeout(Some(ANSWER_WAIT)).ok()?;
    pipe.set_write_timeout(Some(ANSWER_WAIT)).ok()?;
    Some(pipe)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::VecDeque;
    use std::sync::Arc;

    const STEP: Duration = Duration::from_secs(10);
    const NEVER: Duration = Duration::from_secs(3600);
    /// Quick enough for a test, except where a test is about waiting.
    const QUICK: Pace = Pace {
        between_changes: Duration::ZERO,
        refresh: NEVER,
        first_retries: Duration::from_millis(5),
        retry: Duration::from_millis(5),
    };

    /// Discord's side of a pipe: hands what it is sent to the test and
    /// answers as Discord does.
    struct FakeDiscord {
        heard: Sender<(u32, Value)>,
        answers: VecDeque<u8>,
        /// Sent before every answer.
        first: Vec<(u32, Value)>,
        gone: Arc<Mutex<bool>>,
    }

    impl FakeDiscord {
        fn say(&mut self, opcode: u32, message: &Value) {
            let mut frame = Vec::new();
            write_frame(&mut frame, opcode, message).unwrap();
            self.answers.extend(frame);
        }
    }

    impl Write for FakeDiscord {
        fn write(&mut self, mut frame: &[u8]) -> io::Result<usize> {
            if *self.gone.lock().unwrap() {
                return Err(io::ErrorKind::BrokenPipe.into());
            }
            let length = frame.len();
            let (opcode, message) = read_frame(&mut frame).expect("one whole frame per write");
            assert!(frame.is_empty());
            for (opcode, message) in self.first.clone() {
                self.say(opcode, &message);
            }
            match opcode {
                HANDSHAKE => self.say(FRAME, &json!({ "cmd": "DISPATCH", "evt": "READY" })),
                FRAME => {
                    let answer = json!({ "cmd": "SET_ACTIVITY", "nonce": message["nonce"] });
                    self.say(FRAME, &answer);
                }
                _ => {}
            }
            self.heard.send((opcode, message)).unwrap();
            Ok(length)
        }

        fn flush(&mut self) -> io::Result<()> {
            Ok(())
        }
    }

    impl Read for FakeDiscord {
        fn read(&mut self, buffer: &mut [u8]) -> io::Result<usize> {
            self.answers.read(buffer)
        }
    }

    struct Rig {
        wanted: Sender<Option<Status>>,
        heard: Receiver<(u32, Value)>,
        gone: Arc<Mutex<bool>>,
    }

    /// Discord that is not running for the first `missing` attempts and says
    /// `first` before every answer.
    fn rig(pace: Pace, mut missing: u32, first: Vec<(u32, Value)>) -> Rig {
        let (wanted, receiver) = mpsc::channel();
        let (heard, listener) = mpsc::channel();
        let gone = Arc::new(Mutex::new(false));
        let is_gone = Arc::clone(&gone);
        let open = move || {
            if missing > 0 {
                missing -= 1;
                return None;
            }
            Some(FakeDiscord {
                heard: heard.clone(),
                answers: VecDeque::new(),
                first: first.clone(),
                gone: Arc::clone(&is_gone),
            })
        };
        thread::spawn(move || keep_shown(&receiver, open, pace));
        Rig {
            wanted,
            heard: listener,
            gone,
        }
    }

    impl Rig {
        fn show(&self, text: Option<&str>) {
            self.wanted.send(text.map(status)).unwrap();
        }

        fn next(&self) -> (u32, Value) {
            self.heard.recv_timeout(STEP).expect("Discord hears more")
        }

        fn next_details(&self) -> Value {
            let (opcode, message) = self.next();
            assert_eq!((opcode, &message["cmd"]), (FRAME, &json!("SET_ACTIVITY")));
            message["args"]["activity"]["details"].clone()
        }

        fn is_silent(&self) -> bool {
            self.heard.recv_timeout(Duration::from_millis(100)).is_err()
        }
    }

    fn status(text: &str) -> Status {
        Status {
            client_id: "123456789".to_owned(),
            text: text.to_owned(),
        }
    }

    #[test]
    fn profile_shows_the_status_once_discord_is_ready() {
        let rig = rig(QUICK, 0, Vec::new());

        rig.show(Some("2 ajan çalışıyor"));

        assert_eq!(
            rig.next(),
            (HANDSHAKE, json!({ "v": 1, "client_id": "123456789" }))
        );
        let (_, message) = rig.next();
        let activity = &message["args"]["activity"];
        assert_eq!(message["args"]["pid"], std::process::id());
        assert_eq!(activity["details"], "2 ajan çalışıyor");
        assert_eq!(activity["assets"]["large_image"], "phoenix");
        assert!(activity["timestamps"]["start"].as_u64() > Some(1_700_000_000));
    }

    #[test]
    fn switching_it_off_takes_the_status_off_the_profile() {
        let rig = rig(QUICK, 0, Vec::new());
        rig.show(Some("Boşta"));
        rig.next();
        rig.next();

        rig.show(None);

        let (opcode, message) = rig.next();
        assert_eq!(opcode, FRAME);
        assert_eq!(message["args"]["activity"], Value::Null);
        assert!(rig.is_silent());
    }

    #[test]
    fn discord_opened_later_is_found() {
        let rig = rig(QUICK, FIRST_RETRIES + 2, Vec::new());

        rig.show(Some("Boşta"));

        assert_eq!(rig.next().0, HANDSHAKE);
        assert_eq!(rig.next_details(), "Boşta");
    }

    #[test]
    fn discord_closed_and_opened_again_shows_the_status_again() {
        let pace = Pace {
            refresh: Duration::from_millis(20),
            ..QUICK
        };
        let rig = rig(pace, 0, Vec::new());
        rig.show(Some("Boşta"));
        rig.next();
        rig.next();

        *rig.gone.lock().unwrap() = true;
        while !rig.is_silent() {}
        *rig.gone.lock().unwrap() = false;

        assert_eq!(rig.next().0, HANDSHAKE);
        assert_eq!(rig.next_details(), "Boşta");
    }

    #[test]
    fn quick_changes_reach_discord_as_the_last_one() {
        let pace = Pace {
            between_changes: Duration::from_millis(200),
            ..QUICK
        };
        let rig = rig(pace, 0, Vec::new());
        rig.show(Some("Boşta"));
        rig.next();
        rig.next();

        rig.show(Some("1 ajan çalışıyor"));
        rig.show(Some("2 ajan çalışıyor"));

        assert!(rig.is_silent());
        assert_eq!(rig.next_details(), "2 ajan çalışıyor");
        assert!(rig.is_silent());
    }

    #[test]
    fn ping_is_answered_and_other_messages_are_passed_over() {
        let chatter = vec![
            (PING, json!({ "n": 1 })),
            (FRAME, json!({ "evt": "OTHER", "nonce": "x" })),
        ];
        let rig = rig(QUICK, 0, chatter);

        rig.show(Some("Boşta"));

        let heard: Vec<u32> = (0..4).map(|_| rig.next().0).collect();
        assert_eq!(heard, [HANDSHAKE, PONG, FRAME, PONG]);
    }

    #[test]
    fn refused_connection_and_broken_answers_are_errors() {
        let refused = |answer: Vec<u8>| {
            let mut pipe = io::Cursor::new(answer);
            answer_of(&mut pipe).expect_err("refused").kind()
        };
        let mut close = Vec::new();
        write_frame(&mut close, CLOSE, &json!({ "code": 4000 })).unwrap();
        let mut too_long = FRAME.to_le_bytes().to_vec();
        too_long.extend(u32::MAX.to_le_bytes());
        let mut no_json = FRAME.to_le_bytes().to_vec();
        no_json.extend(2_u32.to_le_bytes());
        no_json.extend(b"??");

        assert_eq!(refused(close), io::ErrorKind::ConnectionAborted);
        assert_eq!(refused(too_long), io::ErrorKind::InvalidData);
        assert_eq!(refused(no_json), io::ErrorKind::InvalidData);
        assert_eq!(refused(Vec::new()), io::ErrorKind::UnexpectedEof);
    }

    fn answer_of(pipe: &mut io::Cursor<Vec<u8>>) -> io::Result<()> {
        answer(pipe, |_| true)
    }

    #[test]
    fn connection_waits_until_discord_says_it_is_ready() {
        /// Says what it was given, whatever it hears.
        struct Deaf(io::Cursor<Vec<u8>>);
        impl Read for Deaf {
            fn read(&mut self, buffer: &mut [u8]) -> io::Result<usize> {
                self.0.read(buffer)
            }
        }
        impl Write for Deaf {
            fn write(&mut self, frame: &[u8]) -> io::Result<usize> {
                Ok(frame.len())
            }
            fn flush(&mut self) -> io::Result<()> {
                Ok(())
            }
        }
        let connected = |events: &[&str]| {
            let mut said = Vec::new();
            for event in events {
                write_frame(&mut said, FRAME, &json!({ "evt": event })).unwrap();
            }
            let mut pipe = Some(Deaf(io::Cursor::new(said)));
            Discord::connect(&mut || pipe.take(), "123").is_ok()
        };

        assert!(connected(&["OTHER", "READY"]));
        assert!(!connected(&["OTHER"]));
    }

    #[test]
    fn only_a_plain_id_and_a_line_discord_takes_are_accepted() {
        let with = |client_id: &str, text: &str| {
            Status {
                client_id: client_id.to_owned(),
                text: text.to_owned(),
            }
            .is_valid()
        };

        assert!(with("1545108575196684428", "Boşta"));
        assert!(!with("", "Boşta"));
        assert!(!with("12a", "Boşta"));
        assert!(!with("123456789012345678901", "Boşta"));
        assert!(!with("123", "x"));
        assert!(!with("123", &"ş".repeat(129)));
        assert!(with("123", &"ş".repeat(128)));
        assert!(
            Presence::default()
                .show(Some(Status {
                    client_id: "x".to_owned(),
                    text: "Boşta".to_owned(),
                }))
                .is_err()
        );
    }

    /// A real named pipe, served by PowerShell under a name of its own.
    #[cfg(windows)]
    #[test]
    fn frames_go_through_a_real_named_pipe() {
        use std::process::{Command, Stdio};

        const SERVER: &str = "$p = New-Object IO.Pipes.NamedPipeServerStream $env:PHOENIX_TEST_PIPE; \
            [Console]::Out.WriteLine('ready'); $p.WaitForConnection(); \
            $b = New-Object byte[] 4096; $n = $p.Read($b, 0, 4096); \
            $p.Write($b, 0, $n); $p.WaitForPipeDrain()";
        let name = format!("phoenix-test-{}", std::process::id());
        let mut server = Command::new("powershell.exe")
            .args(["-NoProfile", "-NonInteractive", "-Command", SERVER])
            .env("PHOENIX_TEST_PIPE", &name)
            .stdout(Stdio::piped())
            .spawn()
            .unwrap();
        let mut ready = [0; 5];
        server
            .stdout
            .as_mut()
            .unwrap()
            .read_exact(&mut ready)
            .unwrap();
        let mut pipe = open_named_pipe(&format!(r"\\.\pipe\{name}")).expect("the pipe opens");
        let message = json!({ "text": "ığüşöç" });

        write_frame(&mut pipe, PING, &message).unwrap();

        assert_eq!(read_frame(&mut pipe).unwrap(), (PING, message));
        drop(pipe);
        server.wait().unwrap();
    }
}
