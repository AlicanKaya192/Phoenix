//! A terminal for the user's own shell: a pseudo console on Windows, a
//! pseudo terminal elsewhere. What is typed and what is shown pass through as
//! they are; nothing here reads or keeps them.

use crate::program::{OWN_VARIABLES, find};
use std::env;
use std::ffi::OsString;
use std::io::{self, Read};
use std::path::{Path, PathBuf};

/// How many letters fit in the terminal.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct TerminalSize {
    pub columns: u16,
    pub rows: u16,
}

impl TerminalSize {
    /// No terminal is without a letter, and the systems count no further.
    fn possible(self) -> Self {
        let within = |count: u16| count.clamp(1, i16::MAX as u16);
        Self {
            columns: within(self.columns),
            rows: within(self.rows),
        }
    }
}

/// The program a terminal runs.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Shell {
    /// As the user knows it.
    pub name: String,
    pub program: PathBuf,
    /// Plain words; none holds a space or a quote.
    arguments: &'static [&'static str],
}

/// The shell the user would get in a terminal of the system's.
pub fn users_shell() -> Shell {
    shell_in(|name| env::var_os(name))
}

#[cfg(windows)]
fn shell_in(variable: impl Fn(&str) -> Option<OsString>) -> Shell {
    const ARGUMENTS: &[&str] = &["-NoLogo"];
    let newer = find("pwsh", &variable("PATH").unwrap_or_default()).ok();
    let program = newer.unwrap_or_else(|| {
        let system = variable("SystemRoot").unwrap_or_else(|| r"C:\Windows".into());
        Path::new(&system).join(r"System32\WindowsPowerShell\v1.0\powershell.exe")
    });
    Shell {
        name: "PowerShell".to_owned(),
        program,
        arguments: ARGUMENTS,
    }
}

#[cfg(not(windows))]
fn shell_in(variable: impl Fn(&str) -> Option<OsString>) -> Shell {
    const EVERYWHERE: &str = "/bin/sh";
    let program = variable("SHELL")
        .and_then(|shell| find(shell.to_str()?, "".as_ref()).ok())
        .unwrap_or_else(|| EVERYWHERE.into());
    Shell {
        name: program
            .file_name()
            .map(|name| name.to_string_lossy().into_owned())
            .unwrap_or_default(),
        program,
        // The terminals of macOS start one that reads the user's profile.
        arguments: if cfg!(target_os = "macos") {
            &["-l"]
        } else {
            &[]
        },
    }
}

/// A shell in a terminal of its own. It can be used from any thread; what it
/// shows is read from the other half `open` gives.
pub struct Terminal {
    inner: platform::Terminal,
}

/// What the terminal shows, letters and the orders between them. It has to be
/// read for as long as the terminal is open, or what runs there waits.
pub struct TerminalOutput {
    inner: platform::Output,
}

impl Read for TerminalOutput {
    fn read(&mut self, buffer: &mut [u8]) -> io::Result<usize> {
        self.inner.read(buffer)
    }
}

impl Terminal {
    /// Starts `shell` in `folder`, with the variables the user has and none of
    /// Phoenix's own.
    pub fn open(
        shell: &Shell,
        folder: &Path,
        size: TerminalSize,
    ) -> io::Result<(Self, TerminalOutput)> {
        Self::open_among(env::vars_os(), shell, folder, size)
    }

    fn open_among(
        variables: impl Iterator<Item = (OsString, OsString)>,
        shell: &Shell,
        folder: &Path,
        size: TerminalSize,
    ) -> io::Result<(Self, TerminalOutput)> {
        let variables: Vec<_> = variables
            .filter(|(name, _)| !is_own(&name.to_string_lossy()))
            .collect();
        let (inner, output) = platform::Terminal::open(shell, &variables, folder, size.possible())?;
        Ok((Self { inner }, TerminalOutput { inner: output }))
    }

    /// Passes on what the user typed.
    pub fn write(&self, typed: &[u8]) -> io::Result<()> {
        self.inner.write(typed)
    }

    pub fn resize(&self, size: TerminalSize) -> io::Result<()> {
        self.inner.resize(size.possible())
    }

    /// What runs in the terminal beside the shell, by the names of the
    /// programs. One with a window of its own does not need the terminal and
    /// is not among them.
    pub fn running(&self) -> io::Result<Vec<String>> {
        self.inner.running()
    }

    /// Waits until the shell has ended.
    pub fn wait(&self) -> io::Result<()> {
        self.inner.wait()
    }

    /// Ends the shell and what runs in the terminal, as closing the window of
    /// a terminal does. The output has to be read meanwhile.
    pub fn close(&self) {
        self.inner.close();
    }
}

/// The names of variables are the same in either case on Windows.
fn is_own(name: &str) -> bool {
    name.to_ascii_uppercase().starts_with(OWN_VARIABLES)
}

#[cfg(windows)]
mod platform {
    use super::{Shell, TerminalSize};
    use crate::desktop::program_of_process;
    use crate::group::ProcessGroup;
    use std::ffi::{OsStr, OsString};
    use std::fs::File;
    use std::io::{self, Read, Write};
    use std::os::windows::ffi::OsStrExt;
    use std::os::windows::io::{AsRawHandle, FromRawHandle, OwnedHandle};
    use std::path::Path;
    use std::ptr;
    use std::sync::{Mutex, MutexGuard};
    use windows_sys::Win32::Foundation::{HANDLE, INVALID_HANDLE_VALUE, WAIT_OBJECT_0};
    use windows_sys::Win32::System::Console::{
        COORD, ClosePseudoConsole, CreatePseudoConsole, HPCON, ResizePseudoConsole,
        SetConsoleCtrlHandler,
    };
    use windows_sys::Win32::System::Pipes::CreatePipe;
    use windows_sys::Win32::System::Threading::{
        CREATE_SUSPENDED, CREATE_UNICODE_ENVIRONMENT, CreateProcessW,
        DeleteProcThreadAttributeList, EXTENDED_STARTUPINFO_PRESENT, INFINITE,
        InitializeProcThreadAttributeList, PROC_THREAD_ATTRIBUTE_PSEUDOCONSOLE,
        PROCESS_INFORMATION, STARTF_USESTDHANDLES, STARTUPINFOEXW, TerminateProcess,
        UpdateProcThreadAttribute, WaitForSingleObject,
    };
    use windows_sys::Win32::UI::Shell::{SHFILEINFOW, SHGFI_EXETYPE, SHGetFileInfoW};

    /// How the shell's file information names a program without a window:
    /// "PE", and no version of Windows behind it.
    const CONSOLE_PROGRAM: usize = 0x4550;
    /// The exit code of a shell that had to be ended.
    const ENDED_BY_US: u32 = 1;
    /// As long as the system gives a program whose window is closed. A shell
    /// that was only just starting would take far longer to notice.
    const CLOSES_WITHIN_MS: u32 = 5_000;

    pub struct Terminal {
        input: Mutex<File>,
        /// `None` once it is closed.
        console: Mutex<Option<HPCON>>,
        shell: OwnedHandle,
        shell_id: u32,
        /// Tells what the shell started. Ending is the console's part: a
        /// program with a window of its own outlives the terminal.
        group: Option<ProcessGroup>,
    }

    pub struct Output(File);

    impl Read for Output {
        /// The pipe breaks once the console is closed: that is the end.
        fn read(&mut self, buffer: &mut [u8]) -> io::Result<usize> {
            match self.0.read(buffer) {
                Err(failure) if failure.kind() == io::ErrorKind::BrokenPipe => Ok(0),
                outcome => outcome,
            }
        }
    }

    impl Terminal {
        pub fn open(
            shell: &Shell,
            variables: &[(OsString, OsString)],
            folder: &Path,
            size: TerminalSize,
        ) -> io::Result<(Self, Output)> {
            let (typed, input) = pipe()?;
            let (output, shown) = pipe()?;
            let mut console: HPCON = 0;
            #[allow(unsafe_code)]
            // SAFETY: both ends are open handles, which the console copies
            // for itself; the place written to is valid.
            let made = unsafe {
                CreatePseudoConsole(
                    room(size),
                    typed.as_raw_handle(),
                    shown.as_raw_handle(),
                    0,
                    &raw mut console,
                )
            };
            succeeded(made)?;
            // Its own copies are enough: were ours open too, the output would
            // never end.
            drop((typed, shown));
            let (process, shell_id) = match start(console, shell, variables, folder) {
                Ok(started) => started,
                Err(failure) => {
                    end(console);
                    return Err(failure);
                }
            };
            let group = match ProcessGroup::let_go(shell_id) {
                Ok(group) => group,
                Err(failure) => {
                    #[allow(unsafe_code)]
                    // SAFETY: the handle is the one of the process just made.
                    unsafe {
                        TerminateProcess(process.as_raw_handle(), ENDED_BY_US);
                    }
                    end(console);
                    return Err(failure);
                }
            };
            let terminal = Self {
                input: Mutex::new(input),
                console: Mutex::new(Some(console)),
                shell: process,
                shell_id,
                group,
            };
            Ok((terminal, Output(output)))
        }

        pub fn write(&self, typed: &[u8]) -> io::Result<()> {
            lock(&self.input).write_all(typed)
        }

        pub fn resize(&self, size: TerminalSize) -> io::Result<()> {
            match *lock(&self.console) {
                #[allow(unsafe_code)]
                // SAFETY: the console is open for as long as the lock holds it.
                Some(console) => succeeded(unsafe { ResizePseudoConsole(console, room(size)) }),
                None => Ok(()),
            }
        }

        pub fn running(&self) -> io::Result<Vec<String>> {
            let Some(group) = &self.group else {
                return Ok(Vec::new());
            };
            Ok(group
                .members()?
                .into_iter()
                .filter(|process| *process != self.shell_id)
                .filter_map(program_of_process)
                .filter(|program| needs_a_console(program))
                .filter_map(|program| Some(program.file_stem()?.to_string_lossy().into_owned()))
                .collect())
        }

        pub fn wait(&self) -> io::Result<()> {
            #[allow(unsafe_code)]
            // SAFETY: the handle is open for as long as the terminal is.
            let ended = unsafe { WaitForSingleObject(self.shell.as_raw_handle(), INFINITE) };
            if ended == WAIT_OBJECT_0 {
                Ok(())
            } else {
                Err(io::Error::last_os_error())
            }
        }

        pub fn close(&self) {
            let console = lock(&self.console).take();
            let Some(console) = console else {
                return;
            };
            end(console);
            let shell = self.shell.as_raw_handle();
            #[allow(unsafe_code)]
            // SAFETY: the handle is the shell's own and open for as long as
            // the terminal is, so its number cannot have gone to another.
            unsafe {
                if WaitForSingleObject(shell, CLOSES_WITHIN_MS) != WAIT_OBJECT_0 {
                    TerminateProcess(shell, ENDED_BY_US);
                }
            }
        }
    }

    impl Drop for Terminal {
        fn drop(&mut self) {
            self.close();
        }
    }

    /// The system tells every program of the console that its window closes,
    /// and ends those that stay.
    fn end(console: HPCON) {
        #[allow(unsafe_code)]
        // SAFETY: whoever calls this owned the console and lets go of it.
        unsafe {
            ClosePseudoConsole(console);
        }
    }

    fn lock<T>(guarded: &Mutex<T>) -> MutexGuard<'_, T> {
        guarded
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    fn succeeded(result: i32) -> io::Result<()> {
        if result < 0 {
            Err(io::Error::from_raw_os_error(result))
        } else {
            Ok(())
        }
    }

    /// `TerminalSize::possible` leaves nothing larger.
    fn room(size: TerminalSize) -> COORD {
        let count = |count: u16| i16::try_from(count).unwrap_or(i16::MAX);
        COORD {
            X: count(size.columns),
            Y: count(size.rows),
        }
    }

    /// The end that is read and the end that is written.
    fn pipe() -> io::Result<(File, File)> {
        let (mut read, mut written): (HANDLE, HANDLE) = (ptr::null_mut(), ptr::null_mut());
        #[allow(unsafe_code)]
        // SAFETY: both places are valid; the handles are new and taken over
        // once each. No process that is started inherits them.
        unsafe {
            if CreatePipe(&raw mut read, &raw mut written, ptr::null(), 0) == 0 {
                return Err(io::Error::last_os_error());
            }
            Ok((File::from_raw_handle(read), File::from_raw_handle(written)))
        }
    }

    fn wide(text: &OsStr) -> Vec<u16> {
        text.encode_wide().chain([0]).collect()
    }

    /// Every `name=value` with its zero, and one more at the end.
    fn block(variables: &[(OsString, OsString)]) -> Vec<u16> {
        let mut block: Vec<u16> = variables
            .iter()
            .flat_map(|(name, value)| {
                name.encode_wide()
                    .chain([u16::from(b'=')])
                    .chain(value.encode_wide())
                    .chain([0])
            })
            .collect();
        if block.is_empty() {
            block.push(0);
        }
        block.push(0);
        block
    }

    fn command_line(shell: &Shell) -> Vec<u16> {
        // A path cannot hold a quote.
        let mut line = OsString::from("\"");
        line.push(&shell.program);
        line.push("\"");
        for argument in shell.arguments {
            line.push(" ");
            line.push(argument);
        }
        wide(&line)
    }

    /// Starts the shell held back, so that the group misses nothing it does.
    fn start(
        console: HPCON,
        shell: &Shell,
        variables: &[(OsString, OsString)],
        folder: &Path,
    ) -> io::Result<(OwnedHandle, u32)> {
        let program = wide(shell.program.as_os_str());
        let mut line = command_line(shell);
        let block = block(variables);
        let folder = wide(folder.as_os_str());
        heed_interrupts();
        let mut length = 0;
        #[allow(unsafe_code)]
        // SAFETY: the first call only tells how long the list is; the second
        // gets a place that long, aligned for pointers, which outlives the
        // process's start. The texts end in a zero and outlive the call. The
        // handles that come back are taken over once each.
        unsafe {
            InitializeProcThreadAttributeList(ptr::null_mut(), 1, 0, &raw mut length);
            let mut place = vec![0_usize; length.div_ceil(size_of::<usize>())];
            let list = place.as_mut_ptr().cast();
            if InitializeProcThreadAttributeList(list, 1, 0, &raw mut length) == 0 {
                return Err(io::Error::last_os_error());
            }
            let mut startup: STARTUPINFOEXW = std::mem::zeroed();
            startup.StartupInfo.cb =
                u32::try_from(size_of::<STARTUPINFOEXW>()).expect("the structure is small");
            // Without these the shell would take over where Phoenix itself
            // reads and writes, if that is anywhere.
            startup.StartupInfo.dwFlags = STARTF_USESTDHANDLES;
            startup.StartupInfo.hStdInput = INVALID_HANDLE_VALUE;
            startup.StartupInfo.hStdOutput = INVALID_HANDLE_VALUE;
            startup.StartupInfo.hStdError = INVALID_HANDLE_VALUE;
            startup.lpAttributeList = list;
            let mut process: PROCESS_INFORMATION = std::mem::zeroed();
            let started = UpdateProcThreadAttribute(
                list,
                0,
                PROC_THREAD_ATTRIBUTE_PSEUDOCONSOLE as usize,
                // The console itself stands where a pointer to it is awaited.
                console as *const _,
                size_of::<HPCON>(),
                ptr::null_mut(),
                ptr::null(),
            ) != 0
                && CreateProcessW(
                    program.as_ptr(),
                    line.as_mut_ptr(),
                    ptr::null(),
                    ptr::null(),
                    0,
                    CREATE_SUSPENDED | CREATE_UNICODE_ENVIRONMENT | EXTENDED_STARTUPINFO_PRESENT,
                    block.as_ptr().cast(),
                    folder.as_ptr(),
                    (&raw const startup).cast(),
                    &raw mut process,
                ) != 0;
            let failure = io::Error::last_os_error();
            DeleteProcThreadAttributeList(list);
            if !started {
                return Err(failure);
            }
            drop(OwnedHandle::from_raw_handle(process.hThread));
            Ok((
                OwnedHandle::from_raw_handle(process.hProcess),
                process.dwProcessId,
            ))
        }
    }

    /// A program that ignores Ctrl+C passes that on to what it starts, and
    /// whoever started Phoenix may have been one.
    fn heed_interrupts() {
        const HEED: i32 = 0;
        #[allow(unsafe_code)]
        // SAFETY: without a handler the call only takes a mark off this
        // process. Where it fails the terminal works but for that key.
        unsafe {
            SetConsoleCtrlHandler(None, HEED);
        }
    }

    fn needs_a_console(program: &Path) -> bool {
        let path = wide(program.as_os_str());
        #[allow(unsafe_code)]
        // SAFETY: the path ends in a zero; for this question the call takes
        // no other place and answers with a number.
        let kind = unsafe {
            SHGetFileInfoW(
                path.as_ptr(),
                0,
                ptr::null_mut::<SHFILEINFOW>(),
                0,
                SHGFI_EXETYPE,
            )
        };
        kind == CONSOLE_PROGRAM
    }
}

#[cfg(unix)]
mod platform {
    use super::{Shell, TerminalSize};
    use std::ffi::OsString;
    use std::fs::File;
    use std::io::{self, Read, Write};
    use std::os::fd::{AsRawFd, FromRawFd, OwnedFd, RawFd};
    use std::os::unix::process::CommandExt;
    use std::path::Path;
    use std::process::{Child, Command};
    use std::ptr;
    use std::sync::{Mutex, MutexGuard};

    /// What the terminal the page draws can do.
    const KIND: (&str, &str) = ("TERM", "xterm-256color");
    const COLOURS: (&str, &str) = ("COLORTERM", "truecolor");

    pub struct Terminal {
        ours: File,
        shell: Mutex<Child>,
        /// The process of the shell; `None` once it was waited for, when the
        /// system may give the number to another.
        shell_id: Mutex<Option<libc::pid_t>>,
    }

    pub struct Output(File);

    impl Read for Output {
        /// Some systems answer with an error once nobody has the other end.
        fn read(&mut self, buffer: &mut [u8]) -> io::Result<usize> {
            match self.0.read(buffer) {
                Err(failure) if failure.raw_os_error() == Some(libc::EIO) => Ok(0),
                outcome => outcome,
            }
        }
    }

    impl Terminal {
        pub fn open(
            shell: &Shell,
            variables: &[(OsString, OsString)],
            folder: &Path,
            size: TerminalSize,
        ) -> io::Result<(Self, Output)> {
            let (ours, theirs) = pair(size)?;
            let mut command = Command::new(&shell.program);
            command
                .args(shell.arguments)
                .env_clear()
                .envs(variables.iter().map(|(name, value)| (name, value)))
                .envs([KIND, COLOURS])
                .current_dir(folder)
                .stdin(theirs.try_clone()?)
                .stdout(theirs.try_clone()?)
                .stderr(theirs);
            #[allow(unsafe_code)]
            // SAFETY: both calls may be made between the fork and the start
            // of the program, and touch only the new process.
            unsafe {
                command.pre_exec(|| {
                    if libc::setsid() == -1
                        || libc::ioctl(libc::STDIN_FILENO, libc::TIOCSCTTY as _, 0) == -1
                    {
                        return Err(io::Error::last_os_error());
                    }
                    Ok(())
                });
            }
            let child = command.spawn()?;
            let shell_id = libc::pid_t::try_from(child.id()).ok();
            let output = Output(File::from(ours.try_clone()?));
            let terminal = Self {
                ours: File::from(ours),
                shell: Mutex::new(child),
                shell_id: Mutex::new(shell_id),
            };
            Ok((terminal, output))
        }

        pub fn write(&self, typed: &[u8]) -> io::Result<()> {
            (&self.ours).write_all(typed)
        }

        pub fn resize(&self, size: TerminalSize) -> io::Result<()> {
            let room = room(size);
            #[allow(unsafe_code)]
            // SAFETY: the terminal is open and the call only reads the size.
            let resized = unsafe {
                libc::ioctl(
                    self.ours.as_raw_fd(),
                    libc::TIOCSWINSZ as _,
                    &raw const room,
                )
            };
            answered(resized).map(drop)
        }

        pub fn running(&self) -> io::Result<Vec<String>> {
            let shell = *lock(&self.shell_id);
            #[allow(unsafe_code)]
            // SAFETY: the call only asks which group has the terminal.
            let in_front = answered(unsafe { libc::tcgetpgrp(self.ours.as_raw_fd()) })?;
            Ok(if shell.is_none_or(|shell| shell == in_front) {
                Vec::new()
            } else {
                vec![name_of(in_front)]
            })
        }

        pub fn wait(&self) -> io::Result<()> {
            let ended = lock(&self.shell).wait();
            *lock(&self.shell_id) = None;
            ended.map(drop)
        }

        pub fn close(&self) {
            let shell = lock(&self.shell_id);
            let Some(shell) = *shell else {
                return;
            };
            #[allow(unsafe_code)]
            // SAFETY: the calls take plain numbers. The shell leads a session
            // of its own and was not waited for, so its number is still its.
            unsafe {
                let in_front = libc::tcgetpgrp(self.ours.as_raw_fd());
                if in_front > 0 && in_front != shell {
                    libc::killpg(in_front, libc::SIGHUP);
                }
                libc::killpg(shell, libc::SIGHUP);
                libc::killpg(shell, libc::SIGCONT);
            }
        }
    }

    impl Drop for Terminal {
        fn drop(&mut self) {
            self.close();
        }
    }

    fn lock<T>(guarded: &Mutex<T>) -> MutexGuard<'_, T> {
        guarded
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    fn answered(result: libc::c_int) -> io::Result<libc::c_int> {
        if result == -1 {
            Err(io::Error::last_os_error())
        } else {
            Ok(result)
        }
    }

    fn room(size: TerminalSize) -> libc::winsize {
        libc::winsize {
            ws_row: size.rows,
            ws_col: size.columns,
            ws_xpixel: 0,
            ws_ypixel: 0,
        }
    }

    /// Our end of a new terminal and the end of what runs in it. Neither is
    /// passed on to a program by itself.
    fn pair(size: TerminalSize) -> io::Result<(OwnedFd, OwnedFd)> {
        let (mut ours, mut theirs): (RawFd, RawFd) = (-1, -1);
        let mut room = room(size);
        #[allow(unsafe_code)]
        // SAFETY: every place is valid; the two ends are new and taken over
        // once each.
        unsafe {
            answered(libc::openpty(
                &raw mut ours,
                &raw mut theirs,
                ptr::null_mut(),
                ptr::null_mut(),
                &raw mut room,
            ))?;
            let ends = (OwnedFd::from_raw_fd(ours), OwnedFd::from_raw_fd(theirs));
            answered(libc::fcntl(ours, libc::F_SETFD, libc::FD_CLOEXEC))?;
            answered(libc::fcntl(theirs, libc::F_SETFD, libc::FD_CLOEXEC))?;
            Ok(ends)
        }
    }

    /// Empty where the system keeps no such file.
    fn name_of(process: libc::pid_t) -> String {
        std::fs::read_to_string(format!("/proc/{process}/comm"))
            .unwrap_or_default()
            .trim()
            .to_owned()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::{Arc, mpsc};
    use std::thread;
    use std::time::{Duration, Instant};

    const SIZE: TerminalSize = TerminalSize {
        columns: 100,
        rows: 30,
    };
    /// A shell reads the user's own profile first, which may take its time.
    const PATIENCE: Duration = Duration::from_secs(30);

    #[cfg(windows)]
    fn plain_shell() -> Shell {
        let system = env::var_os("SystemRoot").expect("Windows has a folder");
        Shell {
            name: "cmd".to_owned(),
            program: Path::new(&system).join(r"System32\cmd.exe"),
            arguments: &["/d"],
        }
    }

    #[cfg(unix)]
    fn plain_shell() -> Shell {
        Shell {
            name: "sh".to_owned(),
            program: "/bin/sh".into(),
            arguments: &[],
        }
    }

    /// An open terminal and everything it has shown.
    struct Opened {
        terminal: Arc<Terminal>,
        shown: mpsc::Receiver<Vec<u8>>,
        so_far: String,
    }

    impl Opened {
        fn new(variables: Vec<(OsString, OsString)>) -> Self {
            let (terminal, mut output) = Terminal::open_among(
                env::vars_os().chain(variables),
                &plain_shell(),
                &env::temp_dir(),
                SIZE,
            )
            .expect("a terminal opens");
            let (tell, shown) = mpsc::channel();
            thread::spawn(move || {
                let mut buffer = [0; 4096];
                while let Ok(count @ 1..) = output.read(&mut buffer) {
                    let _ = tell.send(buffer[..count].to_vec());
                }
            });
            Self {
                terminal: Arc::new(terminal),
                shown,
                so_far: String::new(),
            }
        }

        fn enter(&self, line: &str) {
            self.terminal
                .write(format!("{line}\r").as_bytes())
                .expect("the terminal takes what is typed");
        }

        fn wait_for(&mut self, text: &str) {
            let until = Instant::now() + PATIENCE;
            while !self.so_far.contains(text) {
                let left = until.saturating_duration_since(Instant::now());
                let more = self
                    .shown
                    .recv_timeout(left)
                    .unwrap_or_else(|_| panic!("no {text:?} in {:?}", self.so_far));
                self.so_far.push_str(&String::from_utf8_lossy(&more));
            }
        }

        /// Whether nothing more comes, and so the output has ended.
        fn ends(&self) -> bool {
            let until = Instant::now() + PATIENCE;
            loop {
                let left = until.saturating_duration_since(Instant::now());
                match self.shown.recv_timeout(left) {
                    Ok(_) => {}
                    Err(mpsc::RecvTimeoutError::Disconnected) => return true,
                    Err(mpsc::RecvTimeoutError::Timeout) => return false,
                }
            }
        }
    }

    #[cfg(windows)]
    const GREET: (&str, &str) = ("set /a 40+2", "42");
    #[cfg(unix)]
    const GREET: (&str, &str) = ("echo $((40+2))", "42");

    #[test]
    fn what_is_typed_runs_and_its_answer_is_shown() {
        let mut opened = Opened::new(Vec::new());

        opened.enter(GREET.0);

        opened.wait_for(GREET.1);
        opened.terminal.close();
    }

    #[test]
    fn the_shell_gets_the_users_variables_and_none_of_phoenixs_own() {
        let given = |name: &str, value: &str| (OsString::from(name), OsString::from(value));
        let mut opened = Opened::new(vec![
            given("PHOENIX_BROKER_TOKEN", "gizli-deger"),
            given("Phoenix_Anahtar", "gizli-deger"),
            given("KULLANICININ", "kendi-degeri"),
        ]);

        opened.enter(if cfg!(windows) { "set" } else { "env" });
        opened.wait_for("kendi-degeri");
        // Whatever else stands in the list has come before this.
        opened.enter(GREET.0);
        opened.wait_for(GREET.1);
        opened.terminal.close();

        assert!(!opened.so_far.contains("gizli-deger"), "{}", opened.so_far);
    }

    #[test]
    fn shell_that_ends_is_told_and_its_output_ends_with_the_terminal() {
        let opened = Opened::new(Vec::new());
        let terminal = Arc::clone(&opened.terminal);
        let (tell, ended) = mpsc::channel();
        thread::spawn(move || {
            terminal.wait().expect("the shell is waited for");
            terminal.close();
            let _ = tell.send(());
        });

        opened.enter("exit");

        assert_eq!(ended.recv_timeout(PATIENCE), Ok(()));
        assert!(opened.ends());
    }

    #[test]
    fn what_runs_beside_the_shell_is_named_and_ends_with_the_terminal() {
        let mut opened = Opened::new(Vec::new());
        opened.enter(GREET.0);
        opened.wait_for(GREET.1);
        assert_eq!(opened.terminal.running().expect("it tells"), [""; 0]);

        opened.enter(if cfg!(windows) {
            "ping -n 60 127.0.0.1"
        } else {
            "sleep 60"
        });
        let until = Instant::now() + PATIENCE;
        let running = loop {
            let running = opened.terminal.running().expect("it tells");
            if !running.is_empty() || Instant::now() > until {
                break running;
            }
            thread::sleep(Duration::from_millis(50));
        };
        assert_eq!(running.len(), 1, "{running:?}");
        #[cfg(windows)]
        assert!(running[0].eq_ignore_ascii_case("ping"), "{running:?}");

        opened.terminal.close();
        assert!(opened.ends());
        #[cfg(windows)]
        assert_eq!(opened.terminal.running().expect("it tells"), [""; 0]);
    }

    /// Whoever starts Phoenix may leave it with the interrupt switched off, and
    /// a program takes that over from the one that starts it.
    #[cfg(windows)]
    #[test]
    fn interrupt_ends_what_runs_even_where_phoenix_was_told_to_ignore_it() {
        use windows_sys::Win32::System::Console::SetConsoleCtrlHandler;
        const IGNORE: i32 = 1;
        #[allow(unsafe_code)]
        // SAFETY: without a handler the call only sets a mark of this process.
        unsafe {
            SetConsoleCtrlHandler(None, IGNORE);
        }
        let mut opened = Opened::new(Vec::new());
        opened.enter("ping -n 60 127.0.0.1");
        opened.wait_for("TTL");

        opened.terminal.write(b"\x03").expect("it takes the key");

        // The shell answers again long before the minute is over.
        opened.enter(GREET.0);
        opened.wait_for(GREET.1);
        opened.terminal.close();
    }

    #[test]
    fn terminal_is_resized_and_takes_no_impossible_size() {
        let mut opened = Opened::new(Vec::new());
        for size in [(120, 40), (0, 0), (u16::MAX, u16::MAX), (80, 24)] {
            opened
                .terminal
                .resize(TerminalSize {
                    columns: size.0,
                    rows: size.1,
                })
                .expect("any size is made possible");
        }

        opened.enter(if cfg!(windows) {
            "mode con"
        } else {
            "stty size"
        });
        opened.wait_for("80");
        opened.terminal.close();
        opened
            .terminal
            .resize(SIZE)
            .expect("a closed one has nothing to resize");
    }

    #[cfg(windows)]
    #[test]
    fn newer_powershell_is_taken_where_it_is_found_and_the_systems_own_elsewhere() {
        let folder =
            phoenix_testkit::fresh_dir(&env::temp_dir().to_string_lossy(), "terminal-pwsh");
        let given = |path: OsString| {
            move |name: &str| match name {
                "PATH" => Some(path.clone()),
                "SystemRoot" => Some(r"D:\Windows".into()),
                _ => None,
            }
        };

        assert_eq!(
            shell_in(given(folder.clone().into())).program,
            Path::new(r"D:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe")
        );

        std::fs::write(folder.join("pwsh.exe"), "").expect("the program is written");
        assert_eq!(
            shell_in(given(folder.clone().into())).program,
            folder.join("pwsh.exe")
        );
    }

    #[cfg(unix)]
    #[test]
    fn users_own_shell_is_taken_and_the_systems_where_it_is_not_a_program() {
        let with = |shell: &'static str| shell_in(move |_| Some(shell.into()));
        assert_eq!(with("/bin/sh").program, Path::new("/bin/sh"));
        assert_eq!(with("sh").program, Path::new("/bin/sh"));
        assert_eq!(with("/yok/kabuk").program, Path::new("/bin/sh"));
    }

    /// The user's own shell takes its time to start, and may miss that its
    /// window is gone again.
    #[test]
    fn shell_that_is_only_starting_ends_with_its_terminal_all_the_same() {
        const SOON: Duration = Duration::from_secs(10);
        let closing: Vec<_> = (0..4)
            .map(|step| {
                thread::spawn(move || {
                    let (terminal, mut output) =
                        Terminal::open(&users_shell(), &env::temp_dir(), SIZE)
                            .expect("a terminal opens");
                    thread::spawn(move || io::copy(&mut output, &mut io::sink()));
                    thread::sleep(Duration::from_millis(step * 40));
                    let since = Instant::now();
                    terminal.close();
                    terminal.wait().expect("the shell is waited for");
                    since.elapsed()
                })
            })
            .collect();

        for closed in closing {
            let took = closed.join().expect("it closes");
            assert!(took < SOON, "{took:?}");
        }
    }

    #[test]
    fn folder_that_is_gone_opens_no_terminal() {
        let missing = env::temp_dir().join("phoenix-terminal-yok");
        assert!(Terminal::open(&plain_shell(), &missing, SIZE).is_err());
    }
}
