//! Holding an agent process and everything it starts, so that they can be
//! suspended and resumed together ("pause all"). On Windows the processes
//! share a job object; on Unix they share a process group, which the agent
//! process must lead (`hold_back` makes it).

use std::io;
use std::process::Command;

/// A process and the processes it starts after joining.
pub struct ProcessGroup {
    inner: platform::Group,
}

impl ProcessGroup {
    /// A new, empty group; an error where suspension is not available.
    pub fn new() -> io::Result<Self> {
        Ok(Self {
            inner: platform::Group::new()?,
        })
    }

    /// A new group holding the running process `pid`. On Unix `pid` must be
    /// a child of this process that leads its own process group and is not
    /// waited for while the group is used, so the group id cannot be reused.
    pub fn holding(pid: u32) -> io::Result<Self> {
        let group = Self::new()?;
        group.add(pid)?;
        Ok(group)
    }

    /// Makes `command` start a process that `let_go` can take into a group
    /// before it runs, so that nothing it starts is left out.
    pub fn hold_back(command: &mut Command) {
        platform::hold_back(command);
    }

    /// Takes the child `pid`, started from a command `hold_back` prepared,
    /// into a new group and lets it run; `None` where no group can hold it.
    /// After an error it may still be held back and must be ended.
    pub fn let_go(pid: u32) -> io::Result<Option<Self>> {
        let group = Self::holding(pid).ok();
        platform::let_go(pid)?;
        Ok(group)
    }

    /// Puts the running process `pid`, and every process it starts from now
    /// on, in the group.
    pub fn add(&self, pid: u32) -> io::Result<()> {
        self.inner.add(pid)
    }

    /// Stops every thread of every process in the group until `resume`.
    pub fn suspend(&self) -> io::Result<()> {
        self.inner.suspend()
    }

    pub fn resume(&self) -> io::Result<()> {
        self.inner.resume()
    }

    /// Ends every process in the group, suspended or not, and only those.
    pub fn terminate(&self) -> io::Result<()> {
        self.inner.terminate()
    }

    /// Ends the group with this value, and so with Phoenix however Phoenix
    /// ends. Only Windows can promise this; elsewhere nothing changes and
    /// `terminate` is still to be called.
    pub fn end_with_us(&self) -> io::Result<()> {
        self.inner.end_with_us()
    }

    /// The processes of the group.
    #[cfg(windows)]
    pub fn members(&self) -> io::Result<Vec<u32>> {
        self.inner.processes()
    }

    /// Whether no process is left in the group.
    pub fn is_empty(&self) -> io::Result<bool> {
        self.inner.is_empty()
    }
}

#[cfg(windows)]
mod platform {
    use std::collections::HashSet;
    use std::io;
    use std::os::windows::process::CommandExt;
    use std::process::Command;
    use std::sync::Mutex;
    use windows_sys::Win32::Foundation::{CloseHandle, HANDLE, INVALID_HANDLE_VALUE};
    use windows_sys::Win32::System::Diagnostics::ToolHelp::{
        CreateToolhelp32Snapshot, TH32CS_SNAPTHREAD, THREADENTRY32, Thread32First, Thread32Next,
    };
    use windows_sys::Win32::System::JobObjects::{
        AssignProcessToJobObject, CreateJobObjectW, IsProcessInJob,
        JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE, JOBOBJECT_BASIC_PROCESS_ID_LIST,
        JOBOBJECT_EXTENDED_LIMIT_INFORMATION, JobObjectBasicProcessIdList,
        JobObjectExtendedLimitInformation, QueryInformationJobObject, SetInformationJobObject,
        TerminateJobObject,
    };
    use windows_sys::Win32::System::Threading::{
        CREATE_SUSPENDED, GetProcessIdOfThread, OpenProcess, OpenThread,
        PROCESS_QUERY_LIMITED_INFORMATION, PROCESS_SET_QUOTA, PROCESS_TERMINATE, ResumeThread,
        SuspendThread, THREAD_QUERY_LIMITED_INFORMATION, THREAD_SUSPEND_RESUME,
    };

    /// Processes a job may report at once, with room to spare.
    const MAX_PROCESSES: usize = 1024;
    /// A process may start threads while the others are being suspended;
    /// the threads are listed again until a pass finds no new one.
    const MAX_PASSES: usize = 10;
    /// What `SuspendThread` answers when it fails.
    const SUSPEND_FAILED: u32 = u32::MAX;
    /// The exit code of a process ended with its group.
    const TERMINATED_EXIT_CODE: u32 = 1;

    pub fn hold_back(command: &mut Command) {
        command.creation_flags(CREATE_SUSPENDED);
    }

    /// A new process has one thread, and that is the one held back.
    pub fn let_go(pid: u32) -> io::Result<()> {
        let mut let_go = false;
        for thread in threads_of(&[pid])? {
            #[allow(unsafe_code)]
            // SAFETY: the handle comes from OpenThread with resume rights.
            let resumed = with_thread(thread, |_| true, |thread| unsafe { ResumeThread(thread) })?;
            let_go |= resumed;
        }
        if let_go {
            Ok(())
        } else {
            Err(io::Error::other("the process has no thread to let go"))
        }
    }

    pub struct Group {
        job: HANDLE,
        /// The threads this group suspended, to resume exactly those.
        suspended: Mutex<HashSet<u32>>,
    }

    // The job handle may be used from any thread; the set is behind a lock.
    #[allow(unsafe_code)]
    // SAFETY: a job handle is a kernel object handle, valid on every thread.
    unsafe impl Send for Group {}
    #[allow(unsafe_code)]
    // SAFETY: as above; the only shared state is behind a mutex.
    unsafe impl Sync for Group {}

    impl Group {
        pub fn new() -> io::Result<Self> {
            #[allow(unsafe_code)]
            // SAFETY: null attributes and name are allowed.
            let job = unsafe { CreateJobObjectW(std::ptr::null(), std::ptr::null()) };
            if job.is_null() {
                return Err(io::Error::last_os_error());
            }
            Ok(Self {
                job,
                suspended: Mutex::new(HashSet::new()),
            })
        }

        pub fn add(&self, pid: u32) -> io::Result<()> {
            #[allow(unsafe_code)]
            // SAFETY: the process handle is checked and closed here.
            unsafe {
                let process = OpenProcess(PROCESS_SET_QUOTA | PROCESS_TERMINATE, 0, pid);
                if process.is_null() {
                    return Err(io::Error::last_os_error());
                }
                let assigned = AssignProcessToJobObject(self.job, process);
                let failure = io::Error::last_os_error();
                CloseHandle(process);
                if assigned == 0 {
                    return Err(failure);
                }
            }
            Ok(())
        }

        pub fn suspend(&self) -> io::Result<()> {
            let mut suspended = self.lock();
            for _ in 0..MAX_PASSES {
                let processes = self.processes()?;
                let mut found_new = false;
                for thread in threads_of(&processes)? {
                    if suspended.contains(&thread) {
                        continue;
                    }
                    if self.suspend_thread(thread)? {
                        suspended.insert(thread);
                        found_new = true;
                    }
                }
                if !found_new {
                    return Ok(());
                }
            }
            Err(io::Error::other("the processes kept starting threads"))
        }

        pub fn resume(&self) -> io::Result<()> {
            let mut suspended = self.lock();
            for thread in suspended.drain() {
                // A thread that has ended meanwhile has nothing to resume.
                self.resume_thread(thread)?;
            }
            Ok(())
        }

        pub fn terminate(&self) -> io::Result<()> {
            let mut suspended = self.lock();
            #[allow(unsafe_code)]
            // SAFETY: the job handle is ours and open.
            let ended = unsafe { TerminateJobObject(self.job, TERMINATED_EXIT_CODE) };
            if ended == 0 {
                return Err(io::Error::last_os_error());
            }
            suspended.clear();
            Ok(())
        }

        /// The system ends the processes of such a job with its last handle,
        /// and this is the only one.
        pub fn end_with_us(&self) -> io::Result<()> {
            let size = u32::try_from(size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>())
                .expect("the limits are small");
            #[allow(unsafe_code)]
            // SAFETY: the structure is plain numbers, for which zero is no
            // limit; the call reads only as far as the size it is given.
            let set = unsafe {
                let mut limits: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
                limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
                SetInformationJobObject(
                    self.job,
                    JobObjectExtendedLimitInformation,
                    (&raw const limits).cast(),
                    size,
                )
            };
            if set == 0 {
                return Err(io::Error::last_os_error());
            }
            Ok(())
        }

        pub fn is_empty(&self) -> io::Result<bool> {
            Ok(self.processes()?.is_empty())
        }

        fn lock(&self) -> std::sync::MutexGuard<'_, HashSet<u32>> {
            self.suspended
                .lock()
                .unwrap_or_else(|poisoned| poisoned.into_inner())
        }

        /// Suspends one thread; `false` when it has already ended.
        fn suspend_thread(&self, thread_id: u32) -> io::Result<bool> {
            #[allow(unsafe_code)]
            // SAFETY: the handle comes from OpenThread with suspend rights.
            with_thread(
                thread_id,
                |thread| self.holds(thread),
                |thread| unsafe { SuspendThread(thread) },
            )
        }

        /// Resumes one thread; `false` when it has already ended.
        fn resume_thread(&self, thread_id: u32) -> io::Result<bool> {
            #[allow(unsafe_code)]
            // SAFETY: the handle comes from OpenThread with resume rights.
            with_thread(
                thread_id,
                |thread| self.holds(thread),
                |thread| unsafe { ResumeThread(thread) },
            )
        }

        /// Whether the thread's process is in the group. An id is given to
        /// another thread once its own has ended, but not while a handle to
        /// it is open, so the answer holds for what is done with the handle.
        fn holds(&self, thread: HANDLE) -> bool {
            #[allow(unsafe_code)]
            // SAFETY: the thread handle is open and may be queried; the
            // process handle is checked and closed here.
            unsafe {
                let pid = GetProcessIdOfThread(thread);
                let process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
                if process.is_null() {
                    return false;
                }
                let mut held = 0;
                let answered = IsProcessInJob(process, self.job, &raw mut held);
                CloseHandle(process);
                answered != 0 && held != 0
            }
        }

        pub fn processes(&self) -> io::Result<Vec<u32>> {
            let mut buffer = vec![0usize; MAX_PROCESSES + 2];
            let size =
                u32::try_from(buffer.len() * size_of::<usize>()).expect("the buffer is small");
            #[allow(unsafe_code)]
            // SAFETY: the buffer holds the list header and MAX_PROCESSES ids
            // and is aligned for it; the list is read only as far as the
            // count the call wrote.
            unsafe {
                let ok = QueryInformationJobObject(
                    self.job,
                    JobObjectBasicProcessIdList,
                    buffer.as_mut_ptr().cast(),
                    size,
                    std::ptr::null_mut(),
                );
                if ok == 0 {
                    return Err(io::Error::last_os_error());
                }
                let list = &*buffer.as_ptr().cast::<JOBOBJECT_BASIC_PROCESS_ID_LIST>();
                let ids = std::slice::from_raw_parts(
                    list.ProcessIdList.as_ptr(),
                    list.NumberOfProcessIdsInList as usize,
                );
                Ok(ids
                    .iter()
                    .filter_map(|id| u32::try_from(*id).ok())
                    .collect())
            }
        }
    }

    impl Drop for Group {
        fn drop(&mut self) {
            #[allow(unsafe_code)]
            // SAFETY: the handle is ours and closed once.
            unsafe {
                CloseHandle(self.job);
            }
        }
    }

    /// Every thread of the given processes.
    fn threads_of(processes: &[u32]) -> io::Result<Vec<u32>> {
        let mut threads = Vec::new();
        #[allow(unsafe_code)]
        // SAFETY: the snapshot is checked and closed; the entry carries its
        // size as the API requires.
        unsafe {
            let snapshot = CreateToolhelp32Snapshot(TH32CS_SNAPTHREAD, 0);
            if snapshot == INVALID_HANDLE_VALUE {
                return Err(io::Error::last_os_error());
            }
            let mut entry: THREADENTRY32 = std::mem::zeroed();
            entry.dwSize = u32::try_from(size_of::<THREADENTRY32>()).expect("the entry is small");
            let mut more = Thread32First(snapshot, &raw mut entry) != 0;
            while more {
                if processes.contains(&entry.th32OwnerProcessID) {
                    threads.push(entry.th32ThreadID);
                }
                more = Thread32Next(snapshot, &raw mut entry) != 0;
            }
            CloseHandle(snapshot);
        }
        Ok(threads)
    }

    /// Runs `change` on the thread's handle; `false` when it has already
    /// ended or is not a `wanted` one. `change` answers the previous suspend
    /// count or the failure.
    fn with_thread(
        thread_id: u32,
        wanted: impl FnOnce(HANDLE) -> bool,
        change: impl FnOnce(HANDLE) -> u32,
    ) -> io::Result<bool> {
        #[allow(unsafe_code)]
        // SAFETY: the handle is checked and closed here.
        let thread = unsafe {
            OpenThread(
                THREAD_SUSPEND_RESUME | THREAD_QUERY_LIMITED_INFORMATION,
                0,
                thread_id,
            )
        };
        if thread.is_null() {
            return Ok(false);
        }
        let is_wanted = wanted(thread);
        let previous = if is_wanted { change(thread) } else { 0 };
        let failure = io::Error::last_os_error();
        #[allow(unsafe_code)]
        // SAFETY: the handle is ours and closed once.
        unsafe {
            CloseHandle(thread);
        }
        if previous == SUSPEND_FAILED {
            return Err(failure);
        }
        Ok(is_wanted)
    }

    #[cfg(test)]
    mod tests {
        use super::*;
        use std::process::Stdio;

        #[test]
        fn a_thread_of_a_process_outside_the_group_is_left_alone() {
            let mut child = Command::new("ping")
                .args(["-n", "30", "127.0.0.1"])
                .stdout(Stdio::null())
                .spawn()
                .expect("ping starts");
            let group = Group::new().expect("a job is made");
            let threads = threads_of(&[child.id()]).expect("the threads are listed");

            let outside: Vec<bool> = threads
                .iter()
                .map(|thread| group.suspend_thread(*thread).expect("the thread is there"))
                .collect();
            group.add(child.id()).expect("ping joins");
            let inside: Vec<bool> = threads
                .iter()
                .map(|thread| group.suspend_thread(*thread).expect("the thread is there"))
                .collect();
            let _ = child.kill();
            let _ = child.wait();

            assert!(!threads.is_empty());
            assert!(outside.iter().all(|suspended| !suspended));
            assert!(inside.iter().any(|suspended| *suspended));
        }
    }
}

#[cfg(unix)]
mod platform {
    use std::io;
    use std::os::unix::process::CommandExt;
    use std::process::Command;
    use std::sync::Mutex;

    /// Signal 0 checks that the group exists and sends nothing.
    const PROBE: libc::c_int = 0;

    /// The process leads a group of its own from its first instruction on,
    /// so it need not wait.
    pub fn hold_back(command: &mut Command) {
        command.process_group(0);
    }

    pub fn let_go(pid: u32) -> io::Result<()> {
        let pid = process_id(pid)?;
        #[allow(unsafe_code)]
        // SAFETY: getpgid only reads the process table.
        let group = unsafe { libc::getpgid(pid) };
        if group == -1 {
            return Err(io::Error::last_os_error());
        }
        Ok(())
    }

    fn process_id(pid: u32) -> io::Result<libc::pid_t> {
        libc::pid_t::try_from(pid)
            .map_err(|_| io::Error::new(io::ErrorKind::InvalidInput, "not a process id"))
    }

    pub struct Group {
        /// The process that leads the group; its id is the group's id.
        leader: Mutex<Option<libc::pid_t>>,
    }

    impl Group {
        pub fn new() -> io::Result<Self> {
            Ok(Self {
                leader: Mutex::new(None),
            })
        }

        /// The first process must lead its own group, so that Phoenix never
        /// signals the group it runs in itself; later ones must already be
        /// in that group.
        pub fn add(&self, pid: u32) -> io::Result<()> {
            let pid = process_id(pid)?;
            #[allow(unsafe_code)]
            // SAFETY: getpgid only reads the process table.
            let group = unsafe { libc::getpgid(pid) };
            if group == -1 {
                return Err(io::Error::last_os_error());
            }
            let mut leader = self.lock();
            match *leader {
                None if group == pid => {
                    *leader = Some(pid);
                    Ok(())
                }
                Some(leader) if group == leader => Ok(()),
                _ => Err(io::Error::new(
                    io::ErrorKind::InvalidInput,
                    "the process does not lead its own process group",
                )),
            }
        }

        pub fn suspend(&self) -> io::Result<()> {
            self.signal(libc::SIGSTOP)
        }

        pub fn resume(&self) -> io::Result<()> {
            self.signal(libc::SIGCONT)
        }

        pub fn terminate(&self) -> io::Result<()> {
            self.signal(libc::SIGKILL)
        }

        #[allow(clippy::unnecessary_wraps)]
        pub fn end_with_us(&self) -> io::Result<()> {
            Ok(())
        }

        pub fn is_empty(&self) -> io::Result<bool> {
            let Some(leader) = *self.lock() else {
                return Ok(true);
            };
            match signal_group(leader, PROBE) {
                Ok(()) => Ok(false),
                Err(failure) if failure.raw_os_error() == Some(libc::ESRCH) => Ok(true),
                Err(failure) => Err(failure),
            }
        }

        /// A group whose processes have all ended has nothing to signal.
        fn signal(&self, signal: libc::c_int) -> io::Result<()> {
            let Some(leader) = *self.lock() else {
                return Ok(());
            };
            match signal_group(leader, signal) {
                Err(failure) if failure.raw_os_error() == Some(libc::ESRCH) => Ok(()),
                outcome => outcome,
            }
        }

        fn lock(&self) -> std::sync::MutexGuard<'_, Option<libc::pid_t>> {
            self.leader
                .lock()
                .unwrap_or_else(|poisoned| poisoned.into_inner())
        }
    }

    fn signal_group(group: libc::pid_t, signal: libc::c_int) -> io::Result<()> {
        #[allow(unsafe_code)]
        // SAFETY: killpg takes plain integers; the group is one this process
        // made and still holds the leader of.
        let sent = unsafe { libc::killpg(group, signal) };
        if sent == -1 {
            return Err(io::Error::last_os_error());
        }
        Ok(())
    }
}

#[cfg(not(any(windows, unix)))]
mod platform {
    use std::io;
    use std::process::Command;

    pub struct Group;

    pub fn hold_back(_command: &mut Command) {}

    pub fn let_go(_pid: u32) -> io::Result<()> {
        Ok(())
    }

    impl Group {
        pub fn new() -> io::Result<Self> {
            Err(io::Error::new(
                io::ErrorKind::Unsupported,
                "suspending agent processes is not available here",
            ))
        }

        pub fn add(&self, _pid: u32) -> io::Result<()> {
            unreachable!("no group exists here")
        }

        pub fn suspend(&self) -> io::Result<()> {
            unreachable!("no group exists here")
        }

        pub fn resume(&self) -> io::Result<()> {
            unreachable!("no group exists here")
        }

        pub fn terminate(&self) -> io::Result<()> {
            unreachable!("no group exists here")
        }

        pub fn end_with_us(&self) -> io::Result<()> {
            unreachable!("no group exists here")
        }

        pub fn is_empty(&self) -> io::Result<bool> {
            unreachable!("no group exists here")
        }
    }
}
