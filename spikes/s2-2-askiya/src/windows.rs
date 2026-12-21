//! The Windows side: a job object holds `claude` and everything it starts;
//! suspending means suspending every thread of every process in the job.

use serde_json::Value;
use std::env;
use std::fs;
use std::io::{BufRead, BufReader};
use std::os::windows::io::AsRawHandle;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};
use windows_sys::Win32::Foundation::{CloseHandle, HANDLE, INVALID_HANDLE_VALUE};
use windows_sys::Win32::System::Diagnostics::ToolHelp::{
    CreateToolhelp32Snapshot, TH32CS_SNAPTHREAD, THREADENTRY32, Thread32First, Thread32Next,
};
use windows_sys::Win32::System::JobObjects::{
    AssignProcessToJobObject, CreateJobObjectW, JOBOBJECT_BASIC_PROCESS_ID_LIST,
    JobObjectBasicProcessIdList, QueryInformationJobObject, TerminateJobObject,
};
use windows_sys::Win32::System::Threading::{
    OpenThread, ResumeThread, SuspendThread, THREAD_SUSPEND_RESUME,
};

const COUNTER_FILE: &str = "sayac.txt";
const COUNTER_SCRIPT: &str = "sayac.sh";
const COUNTER_END: usize = 20;
const PROMPT: &str = "Use the Bash tool to run exactly this command: bash sayac.sh\n\
    When it has finished, write a paragraph of about 250 words on how rivers shape valleys. \
    Do not run any other command.";
/// Output already in the pipe when the processes stop may still be read.
const IN_FLIGHT: Duration = Duration::from_secs(2);
const WAIT_STEP: Duration = Duration::from_millis(200);
/// Processes the job may hold at once, with room to spare.
const MAX_PROCESSES: usize = 256;

#[derive(Debug, Clone, PartialEq)]
enum Seen {
    TextDelta,
    ToolResult,
    Result { is_error: bool, subtype: String },
    Other,
}

type Log = Arc<Mutex<Vec<(Instant, Seen)>>>;

pub fn main() {
    let mut arguments = env::args().skip(1);
    let work = PathBuf::from(
        arguments
            .next()
            .expect("usage: <work dir> [runs] [pause secs]"),
    );
    let runs: usize = arguments
        .next()
        .map_or(5, |value| value.parse().expect("runs"));
    let pause = Duration::from_secs(
        arguments
            .next()
            .map_or(120, |value| value.parse().expect("pause secs")),
    );
    let program = phoenix_adapter_claude::ClaudeCli::locate()
        .expect("claude is on PATH")
        .program()
        .to_path_buf();
    let mut passed = 0;
    for run in 1..=runs {
        let dir = work.join(format!("deneme-{run}"));
        fs::create_dir_all(&dir).expect("run folder is created");
        let verdict = one_run(&program, &dir, pause);
        println!("run {run}: {verdict}");
        if verdict.starts_with("PASS") {
            passed += 1;
        }
    }
    println!("passed {passed}/{runs}");
}

fn one_run(program: &Path, dir: &Path, pause: Duration) -> String {
    fs::write(
        dir.join(COUNTER_SCRIPT),
        format!("for i in $(seq 1 {COUNTER_END}); do echo $i >> {COUNTER_FILE}; sleep 1; done\n"),
    )
    .expect("script is written");
    let mut child = Command::new(program)
        .args(["-p", PROMPT, "--verbose", "--output-format", "stream-json"])
        .args(["--include-partial-messages", "--model", "haiku"])
        .args(["--setting-sources", "project"])
        .args(["--allowedTools", "Bash(bash sayac.sh)"])
        .current_dir(dir)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .expect("claude starts");
    let job = Job::holding(&child);
    let log: Log = Arc::default();
    let reader = read_stream(&mut child, dir, Arc::clone(&log));

    let outcome = drive(&job, dir, &log, pause);
    let ended = wait_for(Duration::from_secs(300), || result_of(&log).is_some());
    if !ended {
        job.terminate();
    }
    let _ = child.wait();
    let _ = reader.join();
    let counted = count(dir);
    match (outcome, result_of(&log)) {
        (Err(why), _) => format!("FAIL {why}"),
        (Ok(notes), Some((false, subtype))) if counted == COUNTER_END => {
            format!("PASS turn ended '{subtype}', counter {counted}; {notes}")
        }
        (Ok(notes), result) => format!("FAIL result {result:?}, counter {counted}; {notes}"),
    }
}

/// Suspends once while the counter runs and once while the answer streams.
fn drive(job: &Job, dir: &Path, log: &Log, pause: Duration) -> Result<String, String> {
    if !wait_for(Duration::from_secs(180), || count(dir) >= 3) {
        return Err("the counter never started".to_owned());
    }
    let during_tool = hold(job, dir, log, pause)?;
    let streaming_after_tool = || {
        let log = log.lock().unwrap();
        let tool_done = log.iter().position(|(_, seen)| *seen == Seen::ToolResult);
        tool_done.is_some_and(|at| log[at..].iter().any(|(_, seen)| *seen == Seen::TextDelta))
    };
    if !wait_for(Duration::from_secs(180), streaming_after_tool) {
        return Err(format!("no answer streamed after the tool; {during_tool}"));
    }
    let during_answer = hold(job, dir, log, pause)?;
    Ok(format!("tool: {during_tool}; answer: {during_answer}"))
}

/// Suspends the job for `pause` and checks that nothing moved meanwhile.
fn hold(job: &Job, dir: &Path, log: &Log, pause: Duration) -> Result<String, String> {
    let suspended = job.set_suspended(true);
    let since = Instant::now();
    let counter_before = count(dir);
    thread::sleep(pause);
    let counter_after = count(dir);
    let output_while_held = log
        .lock()
        .unwrap()
        .iter()
        .filter(|(at, _)| *at > since + IN_FLIGHT)
        .count();
    let resumed = job.set_suspended(false);
    if counter_after != counter_before || output_while_held > 0 {
        return Err(format!(
            "still moving while suspended: counter {counter_before}->{counter_after}, \
             {output_while_held} lines"
        ));
    }
    Ok(format!(
        "{suspended} threads held {}s, {resumed} resumed",
        pause.as_secs()
    ))
}

fn read_stream(child: &mut Child, dir: &Path, log: Log) -> thread::JoinHandle<()> {
    let stdout = child.stdout.take().expect("stdout is piped");
    let raw = dir.join("akis.jsonl");
    thread::spawn(move || {
        let mut kept = String::new();
        for line in BufReader::new(stdout).lines().map_while(Result::ok) {
            let seen = classify(&line);
            log.lock().unwrap().push((Instant::now(), seen));
            kept.push_str(&line);
            kept.push('\n');
        }
        let _ = fs::write(raw, kept);
    })
}

fn classify(line: &str) -> Seen {
    let Ok(value) = serde_json::from_str::<Value>(line) else {
        return Seen::Other;
    };
    match value["type"].as_str() {
        Some("stream_event") if value["event"]["delta"]["type"] == "text_delta" => Seen::TextDelta,
        Some("user")
            if value["message"]["content"]
                .as_array()
                .is_some_and(|parts| parts.iter().any(|part| part["type"] == "tool_result")) =>
        {
            Seen::ToolResult
        }
        Some("result") => Seen::Result {
            is_error: value["is_error"] != Value::Bool(false),
            subtype: value["subtype"].as_str().unwrap_or_default().to_owned(),
        },
        _ => Seen::Other,
    }
}

fn result_of(log: &Log) -> Option<(bool, String)> {
    log.lock().unwrap().iter().find_map(|(_, seen)| match seen {
        Seen::Result { is_error, subtype } => Some((*is_error, subtype.clone())),
        _ => None,
    })
}

fn count(dir: &Path) -> usize {
    fs::read_to_string(dir.join(COUNTER_FILE)).map_or(0, |text| text.lines().count())
}

fn wait_for(limit: Duration, mut done: impl FnMut() -> bool) -> bool {
    let until = Instant::now() + limit;
    while Instant::now() < until {
        if done() {
            return true;
        }
        thread::sleep(WAIT_STEP);
    }
    done()
}

/// A job object that `claude` and everything it starts belong to.
struct Job(HANDLE);

impl Job {
    /// Puts a just-started process in a new job. Its children are started
    /// in the job from then on.
    fn holding(child: &Child) -> Self {
        #[allow(unsafe_code)]
        // SAFETY: null attributes and name are allowed; the process handle
        // stays valid while `child` lives.
        let job = unsafe {
            let job = CreateJobObjectW(std::ptr::null(), std::ptr::null());
            assert!(!job.is_null(), "job object is created");
            let assigned = AssignProcessToJobObject(job, child.as_raw_handle());
            assert!(assigned != 0, "claude joins the job");
            job
        };
        Self(job)
    }

    fn processes(&self) -> Vec<u32> {
        let mut buffer = vec![0usize; MAX_PROCESSES + 2];
        let size = u32::try_from(buffer.len() * size_of::<usize>()).expect("small buffer");
        #[allow(unsafe_code)]
        // SAFETY: the buffer is large enough for the list header and
        // MAX_PROCESSES ids and suitably aligned for it.
        unsafe {
            let ok = QueryInformationJobObject(
                self.0,
                JobObjectBasicProcessIdList,
                buffer.as_mut_ptr().cast(),
                size,
                std::ptr::null_mut(),
            );
            if ok == 0 {
                return Vec::new();
            }
            let list = &*buffer.as_ptr().cast::<JOBOBJECT_BASIC_PROCESS_ID_LIST>();
            let ids = std::slice::from_raw_parts(
                list.ProcessIdList.as_ptr(),
                list.NumberOfProcessIdsInList as usize,
            );
            ids.iter()
                .filter_map(|id| u32::try_from(*id).ok())
                .collect()
        }
    }

    /// Suspends or resumes every thread of every process in the job, and
    /// answers how many threads it reached.
    fn set_suspended(&self, suspend: bool) -> usize {
        let processes = self.processes();
        let mut reached = 0;
        #[allow(unsafe_code)]
        // SAFETY: every handle opened here is checked and closed; the entry
        // is initialised with its size as the API requires.
        unsafe {
            let snapshot = CreateToolhelp32Snapshot(TH32CS_SNAPTHREAD, 0);
            if snapshot == INVALID_HANDLE_VALUE {
                return 0;
            }
            let mut entry: THREADENTRY32 = std::mem::zeroed();
            entry.dwSize = u32::try_from(size_of::<THREADENTRY32>()).expect("small struct");
            let mut more = Thread32First(snapshot, &raw mut entry) != 0;
            while more {
                if processes.contains(&entry.th32OwnerProcessID) {
                    let thread = OpenThread(THREAD_SUSPEND_RESUME, 0, entry.th32ThreadID);
                    if !thread.is_null() {
                        if suspend {
                            SuspendThread(thread);
                        } else {
                            ResumeThread(thread);
                        }
                        CloseHandle(thread);
                        reached += 1;
                    }
                }
                more = Thread32Next(snapshot, &raw mut entry) != 0;
            }
            CloseHandle(snapshot);
        }
        reached
    }

    /// Ends only the processes in this job.
    fn terminate(&self) {
        #[allow(unsafe_code)]
        // SAFETY: the job handle is ours and open.
        unsafe {
            TerminateJobObject(self.0, 1);
        }
    }
}

impl Drop for Job {
    fn drop(&mut self) {
        #[allow(unsafe_code)]
        // SAFETY: the handle is ours and closed once.
        unsafe {
            CloseHandle(self.0);
        }
    }
}
