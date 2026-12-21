//! Holding an agent process and everything it starts, so that they can be
//! suspended and resumed together ("pause all"). On Windows the processes
//! share a job object; on Unix they share a process group, which the agent
//! process must lead (start it with `process_group(0)`).

use std::io;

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

    /// Whether no process is left in the group.
    pub fn is_empty(&self) -> io::Result<bool> {
        self.inner.is_empty()
    }
}

#[cfg(windows)]
mod platform {
    use std::collections::HashSet;
    use std::io;
    use std::sync::Mutex;
    use windows_sys::Win32::Foundation::{CloseHandle, HANDLE, INVALID_HANDLE_VALUE};
    use windows_sys::Win32::System::Diagnostics::ToolHelp::{
        CreateToolhelp32Snapshot, TH32CS_SNAPTHREAD, THREADENTRY32, Thread32First, Thread32Next,
    };
    use windows_sys::Win32::System::JobObjects::{
        AssignProcessToJobObject, CreateJobObjectW, JOBOBJECT_BASIC_PROCESS_ID_LIST,
        JobObjectBasicProcessIdList, QueryInformationJobObject, TerminateJobObject,
    };
    use windows_sys::Win32::System::Threading::{
        OpenProcess, OpenThread, PROCESS_SET_QUOTA, PROCESS_TERMINATE, ResumeThread, SuspendThread,
        THREAD_SUSPEND_RESUME,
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
                    if suspend_thread(thread)? {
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
                resume_thread(thread)?;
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

        pub fn is_empty(&self) -> io::Result<bool> {
            Ok(self.processes()?.is_empty())
        }

        fn lock(&self) -> std::sync::MutexGuard<'_, HashSet<u32>> {
            self.suspended
                .lock()
                .unwrap_or_else(|poisoned| poisoned.into_inner())
        }

        fn processes(&self) -> io::Result<Vec<u32>> {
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

    /// Suspends one thread; `false` when it has already ended.
    fn suspend_thread(thread_id: u32) -> io::Result<bool> {
        #[allow(unsafe_code)]
        // SAFETY: the handle comes from OpenThread with suspend rights.
        with_thread(thread_id, |thread| unsafe { SuspendThread(thread) })
    }

    /// Resumes one thread; `false` when it has already ended.
    fn resume_thread(thread_id: u32) -> io::Result<bool> {
        #[allow(unsafe_code)]
        // SAFETY: the handle comes from OpenThread with resume rights.
        with_thread(thread_id, |thread| unsafe { ResumeThread(thread) })
    }

    /// Runs `change` on the thread's handle; `false` when it has already
    /// ended. `change` answers the previous suspend count or the failure.
    fn with_thread(thread_id: u32, change: impl FnOnce(HANDLE) -> u32) -> io::Result<bool> {
        #[allow(unsafe_code)]
        // SAFETY: the handle is checked and closed here.
        let thread = unsafe { OpenThread(THREAD_SUSPEND_RESUME, 0, thread_id) };
        if thread.is_null() {
            return Ok(false);
        }
        let previous = change(thread);
        let failure = io::Error::last_os_error();
        #[allow(unsafe_code)]
        // SAFETY: the handle is ours and closed once.
        unsafe {
            CloseHandle(thread);
        }
        if previous == SUSPEND_FAILED {
            return Err(failure);
        }
        Ok(true)
    }
}

#[cfg(unix)]
mod platform {
    use std::io;
    use std::sync::Mutex;

    /// Signal 0 checks that the group exists and sends nothing.
    const PROBE: libc::c_int = 0;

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
            let pid = libc::pid_t::try_from(pid)
                .map_err(|_| io::Error::new(io::ErrorKind::InvalidInput, "not a process id"))?;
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

    pub struct Group;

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

        pub fn is_empty(&self) -> io::Result<bool> {
            unreachable!("no group exists here")
        }
    }
}
