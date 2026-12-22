//! Asking macOS.

pub use crate::no_gpus::Gpus;

use crate::Usage;
use crate::lineage::Process;
use crate::usage::{CpuTimes, Reading};
use std::ffi::{CStr, CString};
use std::os::unix::ffi::OsStrExt;
use std::path::Path;
use std::sync::OnceLock;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

/// Processes that may start between counting and listing them.
const ROOM_FOR_MORE: usize = 64;

/// The time on the clock that process starts are given in.
pub fn now() -> Option<Duration> {
    SystemTime::now().duration_since(UNIX_EPOCH).ok()
}

pub fn cpu_times() -> Option<CpuTimes> {
    let mut count = libc::HOST_CPU_LOAD_INFO_COUNT;
    #[allow(unsafe_code)]
    // SAFETY: all zeroes is a valid answer, and the call writes no more
    // than the count it is given.
    let (status, load) = unsafe {
        let mut load: libc::host_cpu_load_info = std::mem::zeroed();
        let status = libc::host_statistics(
            host(),
            libc::HOST_CPU_LOAD_INFO,
            (&raw mut load).cast(),
            &raw mut count,
        );
        (status, load)
    };
    if status != libc::KERN_SUCCESS {
        return None;
    }
    #[allow(unsafe_code)]
    // SAFETY: the call takes and answers plain numbers.
    let ticks_per_second = u32::try_from(unsafe { libc::sysconf(libc::_SC_CLK_TCK) }).ok()?;
    let tick = Duration::from_secs(1).checked_div(ticks_per_second)?;
    let total: Duration = load.cpu_ticks.iter().map(|ticks| tick * *ticks).sum();
    let idle = tick * load.cpu_ticks[libc::CPU_STATE_IDLE as usize];
    Some(CpuTimes {
        busy: total.saturating_sub(idle),
        total,
    })
}

pub fn cores() -> Option<u32> {
    system_value(c"hw.physicalcpu")
}

/// Used memory as the Activity Monitor counts it: what programs hold and
/// cannot be thrown away, what the system holds, and what is compressed.
pub fn memory() -> Option<Usage> {
    let mut count = libc::HOST_VM_INFO64_COUNT;
    #[allow(unsafe_code)]
    // SAFETY: as in `cpu_times`; the page size is set before the program
    // starts and never changes.
    let (status, pages, page_size) = unsafe {
        let mut pages: libc::vm_statistics64 = std::mem::zeroed();
        let status = libc::host_statistics64(
            host(),
            libc::HOST_VM_INFO64,
            (&raw mut pages).cast(),
            &raw mut count,
        );
        (status, pages, libc::vm_page_size as u64)
    };
    if status != libc::KERN_SUCCESS {
        return None;
    }
    let held = pages
        .internal_page_count
        .saturating_sub(pages.purgeable_count);
    let used =
        u64::from(held) + u64::from(pages.wire_count) + u64::from(pages.compressor_page_count);
    let total = system_value(c"hw.memsize")?;
    Some(Usage {
        used: (used * page_size).min(total),
        total,
    })
}

pub fn disk(folder: &Path) -> Option<Usage> {
    let folder = CString::new(folder.as_os_str().as_bytes()).ok()?;
    #[allow(unsafe_code)]
    // SAFETY: the path ends in a zero; all zeroes is a valid answer, and
    // the call only writes it.
    let (answered, disk) = unsafe {
        let mut disk: libc::statfs = std::mem::zeroed();
        let answered = libc::statfs(folder.as_ptr(), &raw mut disk);
        (answered, disk)
    };
    let block = u64::from(disk.f_bsize);
    (answered == 0).then(|| Usage {
        used: disk.f_blocks.saturating_sub(disk.f_bfree) * block,
        total: disk.f_blocks * block,
    })
}

/// Every running process this user may ask about.
pub fn processes() -> Vec<Process> {
    #[allow(unsafe_code)]
    // SAFETY: without a buffer the call only answers how many there are.
    let count = unsafe { libc::proc_listallpids(std::ptr::null_mut(), 0) };
    let mut pids: Vec<libc::pid_t> = vec![0; usize::try_from(count).unwrap_or(0) + ROOM_FOR_MORE];
    let Ok(size) = libc::c_int::try_from(size_of_val(&pids[..])) else {
        return Vec::new();
    };
    #[allow(unsafe_code)]
    // SAFETY: the buffer is as long as the size passed along.
    let listed = unsafe { libc::proc_listallpids(pids.as_mut_ptr().cast(), size) };
    pids.iter()
        .take(usize::try_from(listed).unwrap_or(0))
        .filter_map(|pid| {
            let parent = process_info(*pid)?.pbi_ppid;
            Some(Process {
                pid: u32::try_from(*pid).ok()?,
                parent,
            })
        })
        .collect()
}

/// `None` for a process that has ended or that this user may not ask about.
pub fn read(pid: u32) -> Option<Reading> {
    let pid = libc::pid_t::try_from(pid).ok()?;
    let info = process_info(pid)?;
    #[allow(unsafe_code)]
    // SAFETY: all zeroes is a valid answer, and it is the structure that
    // this version of the question fills.
    let (answered, usage) = unsafe {
        let mut usage: libc::rusage_info_v0 = std::mem::zeroed();
        let answered = libc::proc_pid_rusage(pid, libc::RUSAGE_INFO_V0, (&raw mut usage).cast());
        (answered, usage)
    };
    if answered != 0 {
        return None;
    }
    Some(Reading {
        started: Duration::from_secs(info.pbi_start_tvsec)
            + Duration::from_micros(info.pbi_start_tvusec),
        cpu: from_ticks(usage.ri_user_time.checked_add(usage.ri_system_time)?)?,
        memory: usage.ri_phys_footprint,
    })
}

fn process_info(pid: libc::pid_t) -> Option<libc::proc_bsdinfo> {
    let size = libc::c_int::try_from(size_of::<libc::proc_bsdinfo>()).ok()?;
    #[allow(unsafe_code)]
    // SAFETY: all zeroes is a valid answer, and the call writes no more
    // than the size it is given.
    let (written, info) = unsafe {
        let mut info: libc::proc_bsdinfo = std::mem::zeroed();
        let info_out = (&raw mut info).cast();
        let written = libc::proc_pidinfo(pid, libc::PROC_PIDTBSDINFO, 0, info_out, size);
        (written, info)
    };
    // One that has ended waits to be collected.
    (written == size && info.pbi_status != libc::SZOMB).then_some(info)
}

/// Process times come in ticks whose length depends on the processor.
fn from_ticks(ticks: u64) -> Option<Duration> {
    #[allow(unsafe_code, deprecated)]
    // SAFETY: the call only writes the fraction.
    let (status, numer, denom) = unsafe {
        let mut fraction: libc::mach_timebase_info = std::mem::zeroed();
        let status = libc::mach_timebase_info(&raw mut fraction);
        (status, fraction.numer, fraction.denom)
    };
    if status != libc::KERN_SUCCESS {
        return None;
    }
    let nanos = (u128::from(ticks) * u128::from(numer)).checked_div(u128::from(denom))?;
    Some(Duration::from_nanos(u64::try_from(nanos).ok()?))
}

/// Asked for once: every answer counts as one more use to give back.
fn host() -> libc::mach_port_t {
    static HOST: OnceLock<libc::mach_port_t> = OnceLock::new();
    *HOST.get_or_init(|| {
        #[allow(unsafe_code, deprecated)]
        // SAFETY: the call takes nothing and answers a plain number.
        unsafe {
            libc::mach_host_self()
        }
    })
}

/// A number the system keeps under `name`; `Value` must have its size.
fn system_value<Value: Copy + Default>(name: &CStr) -> Option<Value> {
    let mut value = Value::default();
    let mut size = size_of::<Value>();
    #[allow(unsafe_code)]
    // SAFETY: the name ends in a zero, and the call writes no more than the
    // size it is given; both names used here hold plain numbers.
    let answered = unsafe {
        libc::sysctlbyname(
            name.as_ptr(),
            (&raw mut value).cast(),
            &raw mut size,
            std::ptr::null_mut(),
            0,
        )
    };
    (answered == 0 && size == size_of::<Value>()).then_some(value)
}
