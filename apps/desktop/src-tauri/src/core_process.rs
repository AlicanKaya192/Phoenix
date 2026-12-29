//! The core process, `phoenixd`: where it is, how it starts, and the port and
//! token it reports once it is ready.

use serde::{Deserialize, Serialize};
use std::ffi::OsString;
use std::io::{self, BufRead, BufReader, Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::mpsc::{self, RecvTimeoutError};
use std::sync::{Condvar, Mutex, MutexGuard, PoisonError};
use std::thread;
use std::time::{Duration, Instant};
use tauri::Url;

/// Points at a `phoenixd` outside the app's own folder; during development
/// the core is built into the workspace's `target/debug`. Read by development
/// builds only.
pub const CORE_PATH_VARIABLE: &str = "PHOENIX_CORE_PATH";
/// How long the core may take to open its port before the window gives up.
pub const READY_TIMEOUT: Duration = Duration::from_secs(15);
/// How long a closing core may take to stop its agents before a restart.
pub const CLOSING_TIMEOUT: Duration = Duration::from_secs(10);
const CLOSING_PAUSE: Duration = Duration::from_millis(50);
/// How long what a core said before it ended may take to be read.
const LAST_WORDS: Duration = Duration::from_secs(1);
/// The longest reason the window shows, in letters.
const LONGEST_REASON: usize = 400;
const CORE_NAME: &str = "phoenixd";

/// What the window needs to open its connection to the core.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct CoreConnection {
    pub port: u16,
    pub token: String,
}

/// The core's ready line as `phoenixd` prints it.
#[derive(Deserialize)]
struct ReadyLine {
    port: u16,
    client_token: String,
}

/// The core binary: the variable's path if it is set, else `phoenixd` next to
/// the app's own executable.
pub fn core_program(override_path: Option<OsString>, app_executable: &Path) -> PathBuf {
    match override_path {
        Some(path) if !path.is_empty() => PathBuf::from(path),
        _ => app_executable.with_file_name(format!("{CORE_NAME}{}", std::env::consts::EXE_SUFFIX)),
    }
}

/// Another program of Phoenix's; it stands beside the core, also where that
/// was built apart from the app.
pub fn beside_core(name: &str) -> io::Result<PathBuf> {
    let override_path = cfg!(debug_assertions)
        .then(|| std::env::var_os(CORE_PATH_VARIABLE))
        .flatten();
    let core = core_program(override_path, &std::env::current_exe()?);
    Ok(core.with_file_name(format!("{name}{}", std::env::consts::EXE_SUFFIX)))
}

/// Command-line arguments for the core. In development the page comes from
/// the Vite server, so its origin is added to the ones the core accepts.
pub fn core_arguments(data_dir: &Path, dev_url: Option<&Url>) -> Vec<OsString> {
    let mut arguments = vec!["--data-dir".into(), data_dir.into()];
    if let Some(url) = dev_url {
        arguments.push("--origin".into());
        arguments.push(url.origin().ascii_serialization().into());
    }
    arguments
}

/// Reads the core's first line of output, `{"port": …, "client_token": …}`.
pub fn parse_ready_line(line: &str) -> Result<CoreConnection, String> {
    let ready: ReadyLine = serde_json::from_str(line.trim())
        .map_err(|error| format!("Çekirdeğin hazır satırı okunamadı: {error}"))?;
    if ready.port == 0 {
        return Err("Çekirdek geçerli bir port bildirmedi.".to_owned());
    }
    let token_is_hex = !ready.client_token.is_empty()
        && ready
            .client_token
            .bytes()
            .all(|byte| byte.is_ascii_hexdigit());
    if !token_is_hex {
        return Err("Çekirdek geçerli bir belirteç bildirmedi.".to_owned());
    }
    Ok(CoreConnection {
        port: ready.port,
        token: ready.client_token,
    })
}

/// Waits up to `timeout` for the ready line on `output`. The rest of the
/// output is drained in the background so the core never blocks on a full pipe.
pub fn read_ready(
    output: impl Read + Send + 'static,
    timeout: Duration,
) -> Result<CoreConnection, String> {
    let (sender, receiver) = mpsc::channel();
    thread::spawn(move || {
        let mut output = BufReader::new(output);
        let mut line = String::new();
        let ready = match output.read_line(&mut line) {
            Ok(0) => Err("Çekirdek hazır olmadan kapandı.".to_owned()),
            Ok(_) => parse_ready_line(&line),
            Err(error) => Err(format!("Çekirdeğin çıktısı okunamadı: {error}")),
        };
        // After a timeout nobody listens any more; the result no longer matters.
        let _ = sender.send(ready);
        // Ends when the core closes its output; a read error ends it as well.
        let _ = io::copy(&mut output, &mut io::sink());
    });
    match receiver.recv_timeout(timeout) {
        Ok(ready) => ready,
        Err(RecvTimeoutError::Timeout) => Err(format!(
            "Çekirdek zamanında hazır olmadı ({} saniye).",
            timeout.as_secs_f32()
        )),
        Err(RecvTimeoutError::Disconnected) => Err("Çekirdeğin çıktısı okunamadı.".to_owned()),
    }
}

/// Passes on what the core says of its failures; the last of it is told once
/// it has ended.
fn last_failure(errors: impl Read + Send + 'static) -> mpsc::Receiver<String> {
    let (sender, receiver) = mpsc::channel();
    thread::spawn(move || {
        let mut errors = BufReader::new(errors);
        let mut last = String::new();
        let mut line = Vec::new();
        while matches!(errors.read_until(b'\n', &mut line), Ok(read) if read > 0) {
            // Nobody may be there to read it.
            let _ = io::stderr().write_all(&line);
            let told = String::from_utf8_lossy(&line);
            if !told.trim().is_empty() {
                last = told.trim().chars().take(LONGEST_REASON).collect();
            }
            line.clear();
        }
        let _ = sender.send(last);
    });
    receiver
}

/// A core that reported ready.
pub struct RunningCore {
    pub connection: CoreConnection,
    /// Holds the core's standard input open. The core stops when it closes,
    /// so it cannot outlive the app, not even when the app is killed.
    process: Child,
}

/// Starts the core and waits for its ready line. A core that fails to get
/// ready is stopped, so no half-started process is left behind.
pub fn start(
    program: &Path,
    arguments: &[OsString],
    timeout: Duration,
) -> Result<RunningCore, String> {
    let mut command = Command::new(program);
    command
        .args(arguments)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    hide_console(&mut command);
    let mut process = command
        .spawn()
        .map_err(|error| format!("Çekirdek başlatılamadı ({}): {error}", program.display()))?;
    let output = process
        .stdout
        .take()
        .ok_or_else(|| "Çekirdeğin çıktısına bağlanılamadı.".to_owned())?;
    let failure = process.stderr.take().map(last_failure);
    match read_ready(output, timeout) {
        Ok(connection) => Ok(RunningCore {
            connection,
            process,
        }),
        Err(error) => {
            // It may have exited already, in which case there is nothing to stop.
            let _ = process.kill();
            let _ = process.wait();
            let reason = failure.and_then(|told| told.recv_timeout(LAST_WORDS).ok());
            Err(match reason.filter(|reason| !reason.is_empty()) {
                Some(reason) => format!("{error} Neden: {reason}"),
                None => error,
            })
        }
    }
}

#[cfg(windows)]
pub fn hide_console(command: &mut Command) {
    use std::os::windows::process::CommandExt;
    // The core is a console program; without this flag Windows opens an
    // empty console window next to the app's own.
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    command.creation_flags(CREATE_NO_WINDOW);
}

#[cfg(not(windows))]
pub fn hide_console(_command: &mut Command) {}

/// The core as the window sees it. The core starts off the main thread so the
/// window opens at once; `wait` blocks until that start has settled.
#[derive(Default)]
pub struct CoreLink {
    outcome: Mutex<Option<Result<CoreConnection, String>>>,
    settled: Condvar,
    process: Mutex<Option<Child>>,
}

impl CoreLink {
    pub fn settle(&self, started: Result<RunningCore, String>) {
        let outcome = started.map(|running| {
            *lock(&self.process) = Some(running.process);
            running.connection
        });
        *lock(&self.outcome) = Some(outcome);
        self.settled.notify_all();
    }

    /// Lets the core finish by itself, as it does when the app goes. The
    /// next core then has the record to itself. One that takes longer than
    /// `limit` is left to finish; it is never killed. Tells whether it is gone.
    pub fn close(&self, limit: Duration) -> bool {
        let mut held = lock(&self.process);
        let Some(process) = held.as_mut() else {
            return true;
        };
        drop(process.stdin.take());
        let began = Instant::now();
        while matches!(process.try_wait(), Ok(None)) {
            if began.elapsed() >= limit {
                return false;
            }
            thread::sleep(CLOSING_PAUSE);
        }
        *held = None;
        true
    }

    pub fn wait(&self, limit: Duration) -> Result<CoreConnection, String> {
        let (outcome, _) = self
            .settled
            .wait_timeout_while(lock(&self.outcome), limit, |outcome| outcome.is_none())
            .unwrap_or_else(PoisonError::into_inner);
        outcome
            .clone()
            .unwrap_or_else(|| Err("Çekirdek henüz hazır değil.".to_owned()))
    }
}

/// A panic elsewhere must not leave the window without an answer, so a
/// poisoned lock is used as it is.
fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;

    const TOKEN: &str = "0a1b2c3d";

    #[test]
    fn variable_path_wins_over_the_app_folder() {
        let program = core_program(
            Some("/opt/phoenix/phoenixd".into()),
            Path::new("/apps/Phoenix"),
        );
        assert_eq!(program, PathBuf::from("/opt/phoenix/phoenixd"));
    }

    #[test]
    fn empty_variable_is_ignored() {
        let program = core_program(Some(OsString::new()), Path::new("/apps/Phoenix"));
        assert_eq!(
            program,
            PathBuf::from(format!("/apps/phoenixd{}", std::env::consts::EXE_SUFFIX))
        );
    }

    #[test]
    fn core_sits_next_to_the_app_by_default() {
        let program = core_program(None, Path::new("/apps/Phoenix"));
        assert_eq!(
            program,
            PathBuf::from(format!("/apps/phoenixd{}", std::env::consts::EXE_SUFFIX))
        );
    }

    #[test]
    fn packaged_app_passes_only_the_data_folder() {
        let arguments = core_arguments(Path::new("/data/phoenix"), None);
        assert_eq!(arguments, ["--data-dir", "/data/phoenix"]);
    }

    #[test]
    fn development_adds_the_vite_origin_without_a_path() {
        let dev_url = Url::parse("http://127.0.0.1:1420/").unwrap();
        let arguments = core_arguments(Path::new("/data/phoenix"), Some(&dev_url));
        assert_eq!(
            arguments,
            [
                "--data-dir",
                "/data/phoenix",
                "--origin",
                "http://127.0.0.1:1420"
            ]
        );
    }

    #[test]
    fn ready_line_gives_port_and_token() {
        let connection =
            parse_ready_line(r#"{"port": 50123, "client_token": "0a1b2c3d"}"#).unwrap();
        assert_eq!(
            connection,
            CoreConnection {
                port: 50123,
                token: TOKEN.to_owned()
            }
        );
    }

    #[test]
    fn ready_line_with_line_break_is_read() {
        let connection = parse_ready_line("{\"port\":1,\"client_token\":\"ab\"}\r\n").unwrap();
        assert_eq!(connection.port, 1);
    }

    #[test]
    fn ready_line_that_is_not_json_is_refused() {
        assert!(parse_ready_line("listening on 50123").is_err());
    }

    #[test]
    fn ready_line_without_a_valid_port_is_refused() {
        assert!(parse_ready_line(r#"{"client_token": "ab"}"#).is_err());
        assert!(parse_ready_line(r#"{"port": 0, "client_token": "ab"}"#).is_err());
        assert!(parse_ready_line(r#"{"port": 70000, "client_token": "ab"}"#).is_err());
    }

    #[test]
    fn ready_line_without_a_hex_token_is_refused() {
        assert!(parse_ready_line(r#"{"port": 1}"#).is_err());
        assert!(parse_ready_line(r#"{"port": 1, "client_token": ""}"#).is_err());
        assert!(parse_ready_line(r#"{"port": 1, "client_token": "ab;cd"}"#).is_err());
    }

    #[test]
    fn ready_output_is_read_from_the_first_line() {
        let output = Cursor::new("{\"port\":50123,\"client_token\":\"0a1b2c3d\"}\nlater output\n");
        let connection = read_ready(output, Duration::from_secs(5)).unwrap();
        assert_eq!(connection.port, 50123);
    }

    #[test]
    fn core_that_exits_before_it_is_ready_is_an_error() {
        let error = read_ready(Cursor::new(""), Duration::from_secs(5)).unwrap_err();
        assert!(error.contains("kapandı"), "{error}");
    }

    #[test]
    fn core_that_stays_silent_times_out() {
        let (reader, mut writer) = std::io::pipe().unwrap();
        writer.write_all(b"{\"port\":").unwrap();
        let error = read_ready(reader, Duration::from_millis(100)).unwrap_err();
        assert!(error.contains("zamanında"), "{error}");
        drop(writer);
    }

    #[test]
    fn missing_core_is_reported_to_the_window() {
        let link = CoreLink::default();
        let missing = Path::new("no-such-folder").join("phoenixd");
        link.settle(start(&missing, &[], Duration::from_secs(1)));
        let error = link.wait(Duration::from_secs(1)).unwrap_err();
        assert!(error.contains("başlatılamadı"), "{error}");
    }

    #[test]
    fn window_hears_why_the_core_could_not_start() {
        let said = "phoenixd: the folder is taken";
        let (program, arguments) = if cfg!(windows) {
            let script = format!("[Console]::Error.WriteLine('{said}'); exit 1");
            let arguments = ["-NoProfile", "-NonInteractive", "-Command", &script];
            ("powershell.exe", arguments.map(OsString::from).to_vec())
        } else {
            let script = format!("echo '{said}' >&2; exit 1");
            ("sh", vec!["-c".into(), OsString::from(script)])
        };
        let started = start(Path::new(program), &arguments, READY_TIMEOUT);
        let error = started.map(|_| ()).unwrap_err();
        assert!(
            error.contains("kapandı") && error.ends_with(&format!("Neden: {said}")),
            "{error}"
        );
    }

    #[test]
    fn window_asking_before_the_core_settles_gets_an_error() {
        let link = CoreLink::default();
        let error = link.wait(Duration::from_millis(50)).unwrap_err();
        assert!(error.contains("hazır değil"), "{error}");
    }

    #[test]
    fn window_waiting_for_the_core_gets_the_answer_once_it_settles() {
        let link = std::sync::Arc::new(CoreLink::default());
        let waiting = {
            let link = std::sync::Arc::clone(&link);
            thread::spawn(move || link.wait(Duration::from_secs(5)))
        };
        thread::sleep(Duration::from_millis(50));
        link.settle(Err("Çekirdek başlatılamadı.".to_owned()));
        let error = waiting.join().unwrap().unwrap_err();
        assert_eq!(error, "Çekirdek başlatılamadı.");
    }

    /// Stands in for the core: it answers, and ends when its input closes.
    fn stand_in() -> (PathBuf, Vec<OsString>) {
        let ready = r#"{"port": 7, "client_token": "ab"}"#;
        if cfg!(windows) {
            let script = format!("Write-Output '{ready}'; [Console]::In.ReadToEnd() | Out-Null");
            let arguments = ["-NoProfile", "-NonInteractive", "-Command", &script];
            (
                PathBuf::from("powershell.exe"),
                arguments.map(OsString::from).to_vec(),
            )
        } else {
            let script = format!("echo '{ready}'; cat > /dev/null");
            (
                PathBuf::from("sh"),
                vec!["-c".into(), OsString::from(script)],
            )
        }
    }

    #[test]
    fn closing_waits_until_the_core_is_gone_and_does_nothing_the_second_time() {
        let (program, arguments) = stand_in();
        let link = CoreLink::default();
        link.settle(start(&program, &arguments, READY_TIMEOUT));
        assert!(link.wait(Duration::ZERO).is_ok());
        let id = lock(&link.process).as_ref().expect("it runs").id();

        link.close(CLOSING_TIMEOUT);

        assert!(lock(&link.process).is_none());
        assert!(!is_running(id), "the core is gone when closing is over");
        link.close(CLOSING_TIMEOUT);
    }

    fn is_running(id: u32) -> bool {
        let (program, arguments) = if cfg!(windows) {
            (
                "tasklist",
                vec!["/NH".into(), "/FI".into(), format!("PID eq {id}")],
            )
        } else {
            ("ps", vec!["-p".into(), id.to_string()])
        };
        let output = Command::new(program)
            .args(arguments)
            .output()
            .expect("the processes are listed");
        String::from_utf8_lossy(&output.stdout).contains(&id.to_string())
    }

    #[test]
    #[ignore = "needs a built phoenixd with phoenix-broker beside it; set PHOENIX_CORE_PATH"]
    fn real_core_reports_port_and_token_and_stops_when_its_input_closes() {
        let program = std::env::var_os(CORE_PATH_VARIABLE).expect("PHOENIX_CORE_PATH is set");
        let data_dir =
            std::env::temp_dir().join(format!("phoenix-shell-test-{}", std::process::id()));
        let running = start(
            Path::new(&program),
            &core_arguments(&data_dir, None),
            READY_TIMEOUT,
        )
        .unwrap();
        assert!(running.connection.port > 0);
        assert_eq!(running.connection.token.len(), 64);

        let mut process = running.process;
        drop(process.stdin.take());
        let stopped = (0..100).find_map(|_| {
            thread::sleep(Duration::from_millis(100));
            process.try_wait().unwrap()
        });
        assert!(
            stopped.is_some_and(|status| status.success()),
            "{stopped:?}"
        );
    }
}
