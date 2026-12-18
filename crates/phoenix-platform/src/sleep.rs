//! Keeping the computer from going to sleep on its own while work runs.
//!
//! The display may still turn off, and the user can still put the computer
//! to sleep by hand.

use std::sync::mpsc;
use std::thread;

struct Request {
    active: bool,
    /// Receives whether inhibition was active before this request.
    report: Option<mpsc::Sender<bool>>,
}

/// Holds the operating system's sleep inhibition. Dropping it lifts the
/// inhibition.
pub struct SleepInhibitor {
    requests: mpsc::Sender<Request>,
}

impl SleepInhibitor {
    /// Starts the thread that owns the inhibition. On Windows the setting
    /// belongs to the thread that made it, so every change has to come from
    /// the same one.
    pub fn start() -> Self {
        let (requests, inbox) = mpsc::channel::<Request>();
        thread::spawn(move || {
            let mut state = platform::State::new();
            for request in inbox {
                let was_active = state.set(request.active);
                if let Some(report) = request.report {
                    // The asker may have stopped waiting.
                    let _ = report.send(was_active);
                }
            }
            state.set(false);
        });
        Self { requests }
    }

    pub fn set_active(&self, active: bool) {
        // The thread only ends when this handle is dropped.
        let _ = self.requests.send(Request {
            active,
            report: None,
        });
    }

    /// Like [`Self::set_active`], and reports whether inhibition was active
    /// before; `None` if the operating system thread is gone.
    pub fn replace_active(&self, active: bool) -> Option<bool> {
        let (report, answer) = mpsc::channel();
        self.requests
            .send(Request {
                active,
                report: Some(report),
            })
            .ok()?;
        answer.recv().ok()
    }
}

#[cfg(windows)]
mod platform {
    use windows_sys::Win32::System::Power::{
        ES_CONTINUOUS, ES_SYSTEM_REQUIRED, SetThreadExecutionState,
    };

    pub struct State;

    impl State {
        pub fn new() -> Self {
            Self
        }

        /// Returns whether inhibition was active before the call.
        pub fn set(&mut self, active: bool) -> bool {
            let flags = if active {
                ES_CONTINUOUS | ES_SYSTEM_REQUIRED
            } else {
                ES_CONTINUOUS
            };
            // SAFETY: the function takes a plain flag value, touches no
            // memory of ours and has no preconditions.
            #[allow(unsafe_code)]
            let previous = unsafe { SetThreadExecutionState(flags) };
            previous & ES_SYSTEM_REQUIRED != 0
        }
    }
}

#[cfg(not(windows))]
mod platform {
    use std::process::{Child, Command, Stdio};

    /// The system tool that holds the inhibition for as long as it runs.
    #[cfg(target_os = "macos")]
    const HOLDER: &[&str] = &["caffeinate", "-i"];
    #[cfg(not(target_os = "macos"))]
    const HOLDER: &[&str] = &[
        "systemd-inhibit",
        "--what=idle:sleep",
        "--who=Phoenix",
        "--why=An agent is working",
        "sleep",
        "infinity",
    ];

    pub struct State {
        holder: Option<Child>,
    }

    impl State {
        pub fn new() -> Self {
            Self { holder: None }
        }

        /// Returns whether inhibition was active before the call. A system
        /// without the tool simply gets no inhibition.
        pub fn set(&mut self, active: bool) -> bool {
            let was_active = self.holder.is_some();
            if active && !was_active {
                self.holder = Command::new(HOLDER[0])
                    .args(&HOLDER[1..])
                    .stdin(Stdio::null())
                    .stdout(Stdio::null())
                    .stderr(Stdio::null())
                    .spawn()
                    .ok();
            } else if !active && let Some(mut holder) = self.holder.take() {
                // Our own child; failure means it has already exited.
                let _ = holder.kill();
                let _ = holder.wait();
            }
            was_active
        }
    }
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;

    #[test]
    fn inhibition_follows_the_last_request() {
        let inhibitor = SleepInhibitor::start();

        assert_eq!(inhibitor.replace_active(true), Some(false));
        assert_eq!(inhibitor.replace_active(true), Some(true));
        assert_eq!(inhibitor.replace_active(false), Some(true));
        assert_eq!(inhibitor.replace_active(false), Some(false));
    }
}
