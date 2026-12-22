//! Asking Linux, mostly through the text files under `/proc`.

pub use crate::no_gpus::Gpus;

use crate::Usage;
use crate::lineage::Process;
use crate::proc_text::{ProcessStat, memory_field, own_pages, process_stat, system_ticks};
use crate::usage::{CpuTimes, Reading};
use std::collections::HashSet;
use std::ffi::CString;
use std::fs;
use std::os::unix::ffi::OsStrExt;
use std::path::Path;
use std::time::Duration;

const NANOS_PER_SECOND: u64 = 1_000_000_000;

/// The time since the system started, in which process starts are given.
pub fn now() -> Option<Duration> {
    #[allow(unsafe_code)]
    // SAFETY: all zeroes is a valid time, and the call only writes it.
    let (answered, now) = unsafe {
        let mut now: libc::timespec = std::mem::zeroed();
        let answered = libc::clock_gettime(libc::CLOCK_BOOTTIME, &raw mut now);
        (answered, now)
    };
    if answered != 0 {
        return None;
    }
    let secs = u64::try_from(now.tv_sec).ok()?;
    Some(Duration::new(secs, u32::try_from(now.tv_nsec).ok()?))
}

pub fn cpu_times() -> Option<CpuTimes> {
    let ticks = system_ticks(&fs::read_to_string("/proc/stat").ok()?)?;
    Some(CpuTimes {
        busy: from_ticks(ticks.busy)?,
        total: from_ticks(ticks.total)?,
    })
}

/// Threads of one core name the same set of siblings.
pub fn cores() -> Option<u32> {
    let siblings: HashSet<String> = fs::read_dir("/sys/devices/system/cpu")
        .ok()?
        .flatten()
        .filter_map(|entry| {
            fs::read_to_string(entry.path().join("topology/thread_siblings_list")).ok()
        })
        .collect();
    u32::try_from(siblings.len())
        .ok()
        .filter(|cores| *cores > 0)
}

pub fn memory() -> Option<Usage> {
    let meminfo = fs::read_to_string("/proc/meminfo").ok()?;
    let total = memory_field(&meminfo, "MemTotal")?;
    let available = memory_field(&meminfo, "MemAvailable")?;
    Some(Usage {
        used: total.saturating_sub(available),
        total,
    })
}

pub fn disk(folder: &Path) -> Option<Usage> {
    let folder = CString::new(folder.as_os_str().as_bytes()).ok()?;
    #[allow(unsafe_code)]
    // SAFETY: the path ends in a zero; all zeroes is a valid answer, and
    // the call only writes it.
    let (answered, disk) = unsafe {
        let mut disk: libc::statvfs = std::mem::zeroed();
        let answered = libc::statvfs(folder.as_ptr(), &raw mut disk);
        (answered, disk)
    };
    if answered != 0 {
        return None;
    }
    // The fields are narrower on 32-bit systems.
    #[allow(clippy::unnecessary_cast)]
    let (block, blocks, free) = (
        disk.f_frsize as u64,
        disk.f_blocks as u64,
        disk.f_bfree as u64,
    );
    Some(Usage {
        used: blocks.saturating_sub(free) * block,
        total: blocks * block,
    })
}

/// Every running process this user may see.
pub fn processes() -> Vec<Process> {
    let Ok(entries) = fs::read_dir("/proc") else {
        return Vec::new();
    };
    entries
        .flatten()
        .filter_map(|entry| {
            let pid = entry.file_name().to_str()?.parse().ok()?;
            let parent = stat(pid)?.parent;
            Some(Process { pid, parent })
        })
        .collect()
}

/// `None` for a process that has ended or that this user may not see.
pub fn read(pid: u32) -> Option<Reading> {
    let stat = stat(pid)?;
    let pages = own_pages(&fs::read_to_string(format!("/proc/{pid}/statm")).ok()?)?;
    Some(Reading {
        started: from_ticks(stat.started)?,
        cpu: from_ticks(stat.cpu)?,
        memory: pages * system_value(libc::_SC_PAGESIZE)?,
    })
}

fn stat(pid: u32) -> Option<ProcessStat> {
    // The process name in it need not be valid text.
    let stat = fs::read(format!("/proc/{pid}/stat")).ok()?;
    process_stat(&String::from_utf8_lossy(&stat))
}

fn from_ticks(ticks: u64) -> Option<Duration> {
    let per_second = system_value(libc::_SC_CLK_TCK)?;
    let nanos = ticks % per_second * NANOS_PER_SECOND / per_second;
    Some(Duration::from_secs(ticks / per_second) + Duration::from_nanos(nanos))
}

fn system_value(name: libc::c_int) -> Option<u64> {
    #[allow(unsafe_code)]
    // SAFETY: the call takes and answers plain numbers.
    let value = unsafe { libc::sysconf(name) };
    u64::try_from(value).ok().filter(|value| *value > 0)
}
