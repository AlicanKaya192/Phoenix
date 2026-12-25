//! Moments and what the clock on the wall shows at them. Nothing here asks the
//! system: how far a place is from UTC is told by a [`Zone`].

use phoenix_protocol::MINUTES_A_DAY;

const SECS_A_DAY: i64 = 86_400;
const MS_A_SECOND: u64 = 1_000;
/// 1 January 1970 was a Thursday; Monday is the first day here.
const WEEKDAY_OF_DAY_ZERO: i64 = 3;

/// How many seconds local time is ahead of UTC at a moment, in milliseconds
/// since the Unix epoch.
pub(crate) type Zone<'a> = &'a dyn Fn(u64) -> i32;

/// A day by its number since 1 January 1970.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub(crate) struct Day(pub i64);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct Date {
    pub year: i64,
    /// From 1, like the day.
    pub month: u32,
    pub day: u32,
}

impl Day {
    pub fn next(self) -> Self {
        Self(self.0 + 1)
    }

    /// 0 is Monday.
    pub fn weekday(self) -> u32 {
        u32::try_from((self.0 + WEEKDAY_OF_DAY_ZERO).rem_euclid(7)).unwrap_or(0)
    }

    /// Counted in eras of 400 years that begin in March, so that the day a
    /// leap year has more is the last one of its year.
    pub fn date(self) -> Date {
        let days = self.0 + 719_468;
        let era = days.div_euclid(146_097);
        let of_era = days.rem_euclid(146_097);
        let year = (of_era - of_era / 1_460 + of_era / 36_524 - of_era / 146_096) / 365;
        let of_year = of_era - (365 * year + year / 4 - year / 100);
        let from_march = (5 * of_year + 2) / 153;
        let day = of_year - (153 * from_march + 2) / 5 + 1;
        let month = if from_march < 10 {
            from_march + 3
        } else {
            from_march - 9
        };
        Date {
            year: year + era * 400 + i64::from(month <= 2),
            month: u32::try_from(month).unwrap_or(1),
            day: u32::try_from(day).unwrap_or(1),
        }
    }
}

impl Date {
    /// The same count the other way round.
    pub fn number(self) -> Day {
        let year = self.year - i64::from(self.month <= 2);
        let era = year.div_euclid(400);
        let of_era = year.rem_euclid(400);
        let from_march = i64::from((self.month + 9) % 12);
        let of_year = (153 * from_march + 2) / 5 + i64::from(self.day) - 1;
        let days = of_era * 365 + of_era / 4 - of_era / 100 + of_year;
        Day(era * 146_097 + days - 719_468)
    }

    pub fn weekday(self) -> u32 {
        self.number().weekday()
    }
}

/// The day and the minute since midnight the clock shows.
pub(crate) fn shown_at(at_ms: u64, zone: Zone<'_>) -> (Day, u16) {
    let secs = signed(at_ms / MS_A_SECOND) + i64::from(zone(at_ms));
    let minute = secs.rem_euclid(SECS_A_DAY) / 60;
    let day = Day(secs.div_euclid(SECS_A_DAY));
    (day, u16::try_from(minute).unwrap_or(0))
}

/// The moment the clock first shows this. A time that is left out as summer
/// time begins comes as much later as the clock was put forward.
pub(crate) fn moment_of(day: Day, minute: u16, zone: Zone<'_>) -> u64 {
    let minute = minute.min(MINUTES_A_DAY - 1);
    let shown = day.0 * SECS_A_DAY + i64::from(minute) * 60;
    // The clock is never put forward or back twice in two days.
    let around = [shown - SECS_A_DAY, shown + SECS_A_DAY].map(|at| zone(in_ms(at)));
    let with = |offset: i32| in_ms(shown - i64::from(offset));
    let shows_it = |offset: &i32| zone(with(*offset)) == *offset;
    let holds = around.into_iter().filter(shows_it).map(with).min();
    holds.unwrap_or_else(|| with(around[0]))
}

fn in_ms(secs: i64) -> u64 {
    u64::try_from(secs).unwrap_or(0).saturating_mul(MS_A_SECOND)
}

fn signed(number: u64) -> i64 {
    i64::try_from(number).unwrap_or(i64::MAX)
}

#[cfg(test)]
pub(crate) mod zones {
    /// Istanbul, without summer time.
    pub fn istanbul(_: u64) -> i32 {
        3 * 3_600
    }

    /// Berlin in 2026: summer from 29 March to 25 October, 01:00 UTC.
    pub fn berlin(at_ms: u64) -> i32 {
        const SUMMER: std::ops::Range<u64> = 1_774_746_000_000..1_792_890_000_000;
        if SUMMER.contains(&at_ms) {
            7_200
        } else {
            3_600
        }
    }
}

#[cfg(test)]
mod tests {
    use super::zones::{berlin, istanbul};
    use super::*;

    fn day(year: i64, month: u32, day: u32) -> Day {
        Date { year, month, day }.number()
    }

    #[test]
    fn days_are_counted_through_leap_years_and_back() {
        assert_eq!(day(1970, 1, 1), Day(0));
        assert_eq!(day(2026, 12, 25), Day(20_812));
        assert_eq!(day(2026, 12, 25).weekday(), 4, "a Friday");
        assert_eq!(day(2028, 2, 29).next(), day(2028, 3, 1));
        assert_eq!(day(2027, 2, 28).next(), day(2027, 3, 1));
        for number in (0..80_000).step_by(13) {
            assert_eq!(Day(number).date().number(), Day(number));
        }
    }

    #[test]
    fn moment_is_the_one_the_local_clock_shows() {
        // 25 December 2026, 02:00 in Istanbul is 23:00 UTC the day before.
        let at = moment_of(day(2026, 12, 25), 120, &istanbul);
        assert_eq!(at, 1_798_153_200_000);
        assert_eq!(shown_at(at, &istanbul), (day(2026, 12, 25), 120));
        assert_eq!(shown_at(at + 59_999, &istanbul).1, 120);
    }

    #[test]
    fn time_that_is_left_out_comes_as_much_later() {
        let begins = day(2026, 3, 29);
        // At 02:00 the clock is put forward to 03:00.
        let at = moment_of(begins, 150, &berlin);
        assert_eq!(shown_at(at, &berlin), (begins, 210));
        let after = moment_of(begins, 180, &berlin);
        assert_eq!(after, 1_774_746_000_000);
    }

    #[test]
    fn time_that_comes_twice_is_the_first_one() {
        let ends = day(2026, 10, 25);
        // At 03:00 the clock is put back to 02:00.
        let at = moment_of(ends, 150, &berlin);
        assert_eq!(berlin(at), 7_200);
        assert_eq!(shown_at(at, &berlin), (ends, 150));
        assert_eq!(shown_at(at + 3_600_000, &berlin), (ends, 150));
    }
}
