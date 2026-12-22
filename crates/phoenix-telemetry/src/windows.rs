//! Asking Windows.

mod gpu;

pub use gpu::Gpus;

use crate::Usage;
use crate::lineage::Process;
use crate::usage::{CpuTimes, Reading};
use std::os::windows::ffi::OsStrExt;
use std::path::Path;
use std::time::Duration;
use windows_sys::Win32::Foundation::{CloseHandle, FILETIME, HANDLE, INVALID_HANDLE_VALUE};
use windows_sys::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;
use windows_sys::Win32::System::Diagnostics::ToolHelp::{
    CreateToolhelp32Snapshot, PROCESSENTRY32W, Process32FirstW, Process32NextW, TH32CS_SNAPPROCESS,
};
use windows_sys::Win32::System::ProcessStatus::{
    K32GetProcessMemoryInfo, PROCESS_MEMORY_COUNTERS, PROCESS_MEMORY_COUNTERS_EX2,
};
use windows_sys::Win32::System::SystemInformation::{
    GetLogicalProcessorInformationEx, GetSystemTimeAsFileTime, GlobalMemoryStatusEx,
    MEMORYSTATUSEX, RelationProcessorCore, SYSTEM_LOGICAL_PROCESSOR_INFORMATION_EX,
};
use windows_sys::Win32::System::Threading::{
    GetProcessTimes, GetSystemTimes, OpenProcess, PROCESS_QUERY_LIMITED_INFORMATION,
};

/// Windows counts time in steps of 100 nanoseconds.
const TICKS_PER_SECOND: u64 = 10_000_000;
const NANOS_PER_TICK: u32 = 100;

const NO_TIME: FILETIME = FILETIME {
    dwLowDateTime: 0,
    dwHighDateTime: 0,
};

/// A handle that is closed when it is no longer used.
struct Owned(HANDLE);

impl Drop for Owned {
    fn drop(&mut self) {
        #[allow(unsafe_code)]
        // SAFETY: the handle is ours, open, and closed once.
        unsafe {
            CloseHandle(self.0);
        }
    }
}

fn from_ticks(ticks: u64) -> Duration {
    let rest = u32::try_from(ticks % TICKS_PER_SECOND).expect("less than a second fits");
    Duration::new(ticks / TICKS_PER_SECOND, rest * NANOS_PER_TICK)
}

fn duration(time: FILETIME) -> Duration {
    from_ticks(u64::from(time.dwHighDateTime) << 32 | u64::from(time.dwLowDateTime))
}

/// The size a structure tells Windows it has.
fn size_for_windows<T>() -> u32 {
    u32::try_from(size_of::<T>()).expect("the structure is small")
}

/// The time on the clock that process starts are given in.
pub fn now() -> Option<Duration> {
    let mut now = NO_TIME;
    #[allow(unsafe_code)]
    // SAFETY: the call only writes the time.
    unsafe {
        GetSystemTimeAsFileTime(&raw mut now);
    }
    Some(duration(now))
}

pub fn cpu_times() -> Option<CpuTimes> {
    let (mut idle, mut kernel, mut user) = (NO_TIME, NO_TIME, NO_TIME);
    #[allow(unsafe_code)]
    // SAFETY: the call only writes the three times.
    let answered = unsafe { GetSystemTimes(&raw mut idle, &raw mut kernel, &raw mut user) };
    if answered == 0 {
        return None;
    }
    // The kernel's time includes the idle time.
    let total = duration(kernel) + duration(user);
    Some(CpuTimes {
        busy: total.saturating_sub(duration(idle)),
        total,
    })
}

pub fn cores() -> Option<u32> {
    let mut size = 0;
    #[allow(unsafe_code)]
    // SAFETY: without a buffer the call only writes the size it needs.
    unsafe {
        GetLogicalProcessorInformationEx(
            RelationProcessorCore,
            std::ptr::null_mut(),
            &raw mut size,
        );
    }
    // Whole words, because the records must be aligned.
    let mut buffer = vec![0u64; (size as usize).div_ceil(size_of::<u64>())];
    #[allow(unsafe_code)]
    // SAFETY: the buffer is at least as long as the size passed along.
    let answered = unsafe {
        GetLogicalProcessorInformationEx(
            RelationProcessorCore,
            buffer.as_mut_ptr().cast(),
            &raw mut size,
        )
    };
    if answered == 0 {
        return None;
    }
    let mut cores = 0;
    let mut offset = 0;
    while offset < size as usize {
        #[allow(unsafe_code)]
        // SAFETY: a record starts here, as the call filled `size` bytes with
        // records that follow each other; only its size is read, and the
        // record may be shorter than the structure.
        let record = unsafe {
            let record = buffer.as_ptr().byte_add(offset);
            let record = record.cast::<SYSTEM_LOGICAL_PROCESSOR_INFORMATION_EX>();
            (&raw const (*record).Size).read()
        };
        if record == 0 {
            return None;
        }
        cores += 1;
        offset += record as usize;
    }
    Some(cores)
}

pub fn memory() -> Option<Usage> {
    let mut status = MEMORYSTATUSEX {
        dwLength: size_for_windows::<MEMORYSTATUSEX>(),
        ..Default::default()
    };
    #[allow(unsafe_code)]
    // SAFETY: the structure carries its size as the call requires.
    let answered = unsafe { GlobalMemoryStatusEx(&raw mut status) };
    (answered != 0).then(|| Usage {
        used: status.ullTotalPhys.saturating_sub(status.ullAvailPhys),
        total: status.ullTotalPhys,
    })
}

pub fn disk(folder: &Path) -> Option<Usage> {
    // The call wants a closing separator on network folders.
    let mut wide: Vec<u16> = folder.join("").as_os_str().encode_wide().collect();
    if wide.contains(&0) {
        return None;
    }
    wide.push(0);
    let (mut total, mut free) = (0, 0);
    #[allow(unsafe_code)]
    // SAFETY: the path ends in a zero; the quota answer is not wanted, for
    // which null is allowed.
    let answered = unsafe {
        GetDiskFreeSpaceExW(
            wide.as_ptr(),
            std::ptr::null_mut(),
            &raw mut total,
            &raw mut free,
        )
    };
    (answered != 0).then(|| Usage {
        used: total.saturating_sub(free),
        total,
    })
}

/// Every running process; empty when Windows does not list them.
pub fn processes() -> Vec<Process> {
    let mut processes = Vec::new();
    #[allow(unsafe_code)]
    // SAFETY: the call takes plain values; the handle is checked below.
    let snapshot = unsafe { CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) };
    if snapshot == INVALID_HANDLE_VALUE {
        return processes;
    }
    let snapshot = Owned(snapshot);
    let mut entry = PROCESSENTRY32W {
        dwSize: size_for_windows::<PROCESSENTRY32W>(),
        ..Default::default()
    };
    #[allow(unsafe_code)]
    // SAFETY: the snapshot is open; the entry carries its size.
    let mut more = unsafe { Process32FirstW(snapshot.0, &raw mut entry) };
    while more != 0 {
        processes.push(Process {
            pid: entry.th32ProcessID,
            parent: entry.th32ParentProcessID,
        });
        #[allow(unsafe_code)]
        // SAFETY: as above.
        let next = unsafe { Process32NextW(snapshot.0, &raw mut entry) };
        more = next;
    }
    processes
}

/// `None` for a process that has ended or that this user may not ask about.
pub fn read(pid: u32) -> Option<Reading> {
    #[allow(unsafe_code)]
    // SAFETY: the call takes plain values; the handle is checked below.
    let process = unsafe { OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid) };
    if process.is_null() {
        return None;
    }
    let process = Owned(process);
    let (mut started, mut ended, mut kernel, mut user) = (NO_TIME, NO_TIME, NO_TIME, NO_TIME);
    #[allow(unsafe_code)]
    // SAFETY: the handle is open with query rights; the call only writes
    // the four times.
    let answered = unsafe {
        GetProcessTimes(
            process.0,
            &raw mut started,
            &raw mut ended,
            &raw mut kernel,
            &raw mut user,
        )
    };
    if answered == 0 {
        return None;
    }
    Some(Reading {
        started: duration(started),
        cpu: duration(kernel) + duration(user),
        memory: own_memory(&process)?,
    })
}

/// Memory only this process holds, as the Task Manager shows it. Windows
/// versions that do not tell give all it holds, shared parts included.
fn own_memory(process: &Owned) -> Option<u64> {
    let mut counters = PROCESS_MEMORY_COUNTERS_EX2::default();
    if ask_memory(process, &mut counters) {
        return Some(counters.PrivateWorkingSetSize as u64);
    }
    let mut counters = PROCESS_MEMORY_COUNTERS::default();
    ask_memory(process, &mut counters).then_some(counters.WorkingSetSize as u64)
}

/// `Counters` is one of the structures the call knows by their size.
fn ask_memory<Counters>(process: &Owned, counters: &mut Counters) -> bool {
    #[allow(unsafe_code)]
    // SAFETY: the handle is open with query rights; the call writes no more
    // than the size it is given.
    let answered = unsafe {
        K32GetProcessMemoryInfo(
            process.0,
            std::ptr::from_mut(counters).cast(),
            size_for_windows::<Counters>(),
        )
    };
    answered != 0
}
