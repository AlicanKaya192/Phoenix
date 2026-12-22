//! The arithmetic between two readings, apart from where they come from.

use std::collections::HashMap;
use std::time::Duration;

/// Counters of all processors together, since some fixed moment.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct CpuTimes {
    pub busy: Duration,
    pub total: Duration,
}

/// One process at one moment. `started` is on the clock of `Round::at`.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Reading {
    pub started: Duration,
    pub cpu: Duration,
    pub memory: u64,
}

/// One graphics adapter at one moment.
#[derive(Clone, Debug, PartialEq)]
pub struct GpuReading {
    /// Tells the adapter from others of the same name while the system runs.
    pub id: u64,
    pub name: String,
    /// How long each engine has worked since some fixed moment.
    pub engines: Vec<Duration>,
}

/// The processes read for one sample.
#[derive(Debug, Default)]
pub struct Round {
    pub at: Duration,
    pub readings: HashMap<u32, Reading>,
}

impl Round {
    /// The earlier reading of the same process, not of one that had the
    /// same id before it.
    fn same_process(&self, pid: u32, now: &Reading) -> Option<&Reading> {
        self.readings
            .get(&pid)
            .filter(|before| before.started == now.started)
    }
}

/// `None` when no time has passed.
pub fn percent(part: Duration, whole: Duration) -> Option<f64> {
    if whole.is_zero() {
        return None;
    }
    // The two are read one after the other, so the part can come out larger.
    Some((part.as_secs_f64() / whole.as_secs_f64() * 100.0).min(100.0))
}

impl CpuTimes {
    /// What was added since `earlier`; a counter that went back adds nothing.
    pub fn since(self, earlier: Self) -> Self {
        Self {
            busy: self.busy.saturating_sub(earlier.busy),
            total: self.total.saturating_sub(earlier.total),
        }
    }
}

/// The use of the busiest engine: a card that only plays video is as busy as
/// its video engine, though its other engines rest.
pub fn gpu_percent(now: &GpuReading, earlier: &[GpuReading], elapsed: Duration) -> Option<f64> {
    let before = earlier.iter().find(|before| before.id == now.id)?;
    let busiest = now
        .engines
        .iter()
        .zip(&before.engines)
        .map(|(now, before)| now.saturating_sub(*before))
        .max()?;
    percent(busiest, elapsed)
}

/// The processor time `family` used since the `earlier` round, or `None`
/// when its `root` was not read then and there is nothing to compare with.
pub fn cpu_spent(root: u32, family: &[(u32, Reading)], earlier: &Round) -> Option<Duration> {
    let is_known = family
        .iter()
        .any(|(pid, reading)| *pid == root && earlier.same_process(*pid, reading).is_some());
    is_known.then(|| {
        family
            .iter()
            .map(|(pid, reading)| added(*pid, reading, earlier))
            .sum()
    })
}

fn added(pid: u32, reading: &Reading, earlier: &Round) -> Duration {
    match earlier.same_process(pid, reading) {
        Some(before) => reading.cpu.saturating_sub(before.cpu),
        None if reading.started >= earlier.at => reading.cpu,
        // It ran before the last sample but was not read then; how much of
        // its time is new is not known.
        None => Duration::ZERO,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const fn secs(secs: u64) -> Duration {
        Duration::from_secs(secs)
    }

    const fn reading(started: u64, cpu: u64) -> Reading {
        Reading {
            started: secs(started),
            cpu: secs(cpu),
            memory: 0,
        }
    }

    fn round(at: u64, readings: &[(u32, Reading)]) -> Round {
        Round {
            at: secs(at),
            readings: readings.iter().copied().collect(),
        }
    }

    #[test]
    fn a_quarter_of_the_time_is_25_percent() {
        assert_eq!(percent(secs(3), secs(12)), Some(25.0));
    }

    #[test]
    fn no_time_passed_gives_no_percentage() {
        assert_eq!(percent(secs(0), secs(0)), None);
    }

    /// The parts are read a moment after the whole.
    #[test]
    fn more_than_the_whole_is_still_100_percent() {
        assert_eq!(percent(secs(13), secs(12)), Some(100.0));
    }

    #[test]
    fn the_largest_counters_do_not_overflow() {
        assert_eq!(percent(Duration::MAX, Duration::MAX), Some(100.0));
    }

    #[test]
    fn times_since_are_the_difference() {
        let earlier = CpuTimes {
            busy: secs(10),
            total: secs(100),
        };
        let now = CpuTimes {
            busy: secs(14),
            total: secs(120),
        };

        assert_eq!(
            now.since(earlier),
            CpuTimes {
                busy: secs(4),
                total: secs(20)
            }
        );
    }

    #[test]
    fn counters_that_went_back_add_nothing() {
        let earlier = CpuTimes {
            busy: secs(10),
            total: secs(100),
        };
        let now = CpuTimes {
            busy: secs(9),
            total: secs(40),
        };

        assert_eq!(
            now.since(earlier),
            CpuTimes {
                busy: secs(0),
                total: secs(0)
            }
        );
    }

    #[test]
    fn a_family_spends_what_each_member_added() {
        let earlier = round(50, &[(1, reading(10, 5)), (2, reading(20, 7))]);
        let family = [(1, reading(10, 6)), (2, reading(20, 10))];

        assert_eq!(cpu_spent(1, &family, &earlier), Some(secs(4)));
    }

    #[test]
    fn a_family_seen_for_the_first_time_has_nothing_to_compare_with() {
        let earlier = round(50, &[(9, reading(10, 5))]);

        assert_eq!(cpu_spent(1, &[(1, reading(10, 6))], &earlier), None);
    }

    #[test]
    fn a_root_that_took_over_an_old_id_is_seen_for_the_first_time() {
        let earlier = round(50, &[(1, reading(10, 5))]);

        assert_eq!(cpu_spent(1, &[(1, reading(55, 6))], &earlier), None);
    }

    #[test]
    fn a_member_started_since_counts_in_full() {
        let earlier = round(50, &[(1, reading(10, 5))]);
        let family = [(1, reading(10, 5)), (2, reading(51, 3))];

        assert_eq!(cpu_spent(1, &family, &earlier), Some(secs(3)));
    }

    #[test]
    fn a_member_that_took_over_an_old_id_counts_in_full() {
        let earlier = round(50, &[(1, reading(10, 5)), (2, reading(20, 100))]);
        let family = [(1, reading(10, 5)), (2, reading(51, 3))];

        assert_eq!(cpu_spent(1, &family, &earlier), Some(secs(3)));
    }

    /// Its time since it started is not time since the last sample.
    #[test]
    fn an_old_member_that_could_not_be_read_before_adds_nothing() {
        let earlier = round(50, &[(1, reading(10, 5))]);
        let family = [(1, reading(10, 6)), (2, reading(20, 900))];

        assert_eq!(cpu_spent(1, &family, &earlier), Some(secs(1)));
    }

    #[test]
    fn a_member_whose_counter_went_back_adds_nothing() {
        let earlier = round(50, &[(1, reading(10, 5)), (2, reading(20, 7))]);
        let family = [(1, reading(10, 6)), (2, reading(20, 2))];

        assert_eq!(cpu_spent(1, &family, &earlier), Some(secs(1)));
    }

    fn gpu(id: u64, engines: &[u64]) -> GpuReading {
        GpuReading {
            id,
            name: "Card".to_owned(),
            engines: engines.iter().copied().map(secs).collect(),
        }
    }

    #[test]
    fn a_card_is_as_busy_as_its_busiest_engine() {
        let earlier = [gpu(7, &[100, 100]), gpu(8, &[10, 20, 30])];

        assert_eq!(
            gpu_percent(&gpu(8, &[11, 23, 30]), &earlier, secs(4)),
            Some(75.0)
        );
    }

    #[test]
    fn a_card_seen_for_the_first_time_has_nothing_to_compare_with() {
        assert_eq!(gpu_percent(&gpu(8, &[11]), &[gpu(7, &[10])], secs(4)), None);
    }

    /// The driver was restarted.
    #[test]
    fn a_card_whose_counters_went_back_is_idle() {
        assert_eq!(
            gpu_percent(&gpu(8, &[1]), &[gpu(8, &[10])], secs(4)),
            Some(0.0)
        );
    }
}
