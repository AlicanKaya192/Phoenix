//! Reading the text files Linux keeps under `/proc`. Apart from the reading
//! of the files, so that it is tested on every system.

/// Where the fields after the process name stand in `/proc/<pid>/stat`.
const PARENT: usize = 1;
const USER_TIME: usize = 11;
const SYSTEM_TIME: usize = 12;
const START_TIME: usize = 19;

/// The first line of `/proc/stat`, in clock ticks.
#[derive(Debug, PartialEq)]
pub struct SystemTicks {
    pub busy: u64,
    pub total: u64,
}

/// What is used of `/proc/<pid>/stat`; the times are in clock ticks.
#[derive(Debug, PartialEq)]
pub struct ProcessStat {
    pub parent: u32,
    pub cpu: u64,
    pub started: u64,
}

pub fn system_ticks(stat: &str) -> Option<SystemTicks> {
    let line = stat.lines().next()?.strip_prefix("cpu ")?;
    let ticks: Vec<u64> = line
        .split_whitespace()
        .map_while(|field| field.parse().ok())
        .collect();
    // The guest times that follow are already counted as user time.
    let [
        user,
        nice,
        system,
        idle,
        disk_wait,
        irq,
        soft_irq,
        stolen,
        ..,
    ] = ticks[..]
    else {
        return None;
    };
    let busy = user + nice + system + irq + soft_irq + stolen;
    Some(SystemTicks {
        busy,
        total: busy + idle + disk_wait,
    })
}

/// `None` for a process that has ended and only waits to be collected.
pub fn process_stat(stat: &str) -> Option<ProcessStat> {
    // The name comes in brackets and may hold spaces and brackets itself.
    let (_, after_name) = stat.rsplit_once(')')?;
    let fields: Vec<&str> = after_name.split_whitespace().collect();
    let number = |index: usize| fields.get(index)?.parse::<u64>().ok();
    if matches!(*fields.first()?, "Z" | "X") {
        return None;
    }
    Some(ProcessStat {
        parent: fields.get(PARENT)?.parse().ok()?,
        cpu: number(USER_TIME)? + number(SYSTEM_TIME)?,
        started: number(START_TIME)?,
    })
}

/// Pages in memory that belong to the process alone, from
/// `/proc/<pid>/statm`.
pub fn own_pages(statm: &str) -> Option<u64> {
    let mut pages = statm.split_whitespace().skip(1);
    let resident: u64 = pages.next()?.parse().ok()?;
    let shared = pages.next()?.parse().ok()?;
    Some(resident.saturating_sub(shared))
}

/// The bytes `/proc/meminfo` gives for `field`.
pub fn memory_field(meminfo: &str, field: &str) -> Option<u64> {
    let line = meminfo
        .lines()
        .find_map(|line| line.strip_prefix(field)?.strip_prefix(':'))?;
    let kibibytes: u64 = line.trim().strip_suffix("kB")?.trim_end().parse().ok()?;
    Some(kibibytes * 1024)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn waiting_for_a_disk_is_not_work() {
        let stat = "cpu  100 20 30 400 50 6 7 8 90 10\ncpu0 1 2 3 4 5 6 7 8 9 10\n";

        // Guest time (the last two) is already in the first two.
        assert_eq!(
            system_ticks(stat),
            Some(SystemTicks {
                busy: 171,
                total: 621
            })
        );
    }

    #[test]
    fn a_process_name_with_spaces_and_brackets_does_not_shift_the_fields() {
        let stat =
            "42 (a) b (c d) S 7 42 42 0 -1 4194304 100 0 0 0 15 5 0 0 20 0 1 0 9876 1000 200 1";

        assert_eq!(
            process_stat(stat),
            Some(ProcessStat {
                parent: 7,
                cpu: 20,
                started: 9876
            })
        );
    }

    #[test]
    fn a_process_that_has_ended_is_not_read() {
        let stat = "42 (sh) Z 7 42 42 0 -1 4194304 100 0 0 0 15 5 0 0 20 0 1 0 9876 0 0 1";

        assert_eq!(process_stat(stat), None);
    }

    #[test]
    fn cut_off_text_is_not_read() {
        assert_eq!(process_stat("42 (sh) S 7 42"), None);
        assert_eq!(process_stat(""), None);
        assert_eq!(system_ticks("cpu 1 2"), None);
        assert_eq!(own_pages("12"), None);
    }

    #[test]
    fn shared_pages_are_not_the_process_own() {
        assert_eq!(own_pages("5000 300 120 10 0 200 0\n"), Some(180));
    }

    #[test]
    fn memory_is_given_in_bytes() {
        let meminfo =
            "MemTotal:       16000 kB\nMemFree:         1000 kB\nMemAvailable:    8000 kB\n";

        assert_eq!(memory_field(meminfo, "MemTotal"), Some(16_384_000));
        assert_eq!(memory_field(meminfo, "MemAvailable"), Some(8_192_000));
        assert_eq!(memory_field(meminfo, "Mem"), None);
    }
}
