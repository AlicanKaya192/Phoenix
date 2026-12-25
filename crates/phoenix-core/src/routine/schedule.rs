//! When a routine is due, worked out from its schedule and the local clock.

use crate::routine::calendar::{Day, Zone, moment_of, shown_at};
use crate::routine::cron::Cron;
use phoenix_protocol::{
    LEAST_MINUTES_BETWEEN_RUNS, MINUTES_A_DAY, MOST_MINUTES_BETWEEN_RUNS, RoutineRefusal,
    RoutineSchedule, Weekday, WorkingHours,
};

const MS_A_MINUTE: u64 = 60_000;
/// Long enough for a 29 February, also around a year that has none.
const DAYS_AHEAD: usize = 9 * 366;

/// Why nothing could be due by this schedule as it should.
pub(crate) fn problem_of(schedule: &RoutineSchedule) -> Option<RoutineRefusal> {
    let is_time = |at: u16| at < MINUTES_A_DAY;
    let (is_sound, is_rare_enough) = match schedule {
        RoutineSchedule::Daily { at } => (is_time(*at), true),
        RoutineSchedule::Weekly { days, at } => (is_time(*at) && !days.is_empty(), true),
        RoutineSchedule::Every { minutes } => (
            *minutes <= MOST_MINUTES_BETWEEN_RUNS,
            *minutes >= LEAST_MINUTES_BETWEEN_RUNS,
        ),
        RoutineSchedule::Cron { expression } => match Cron::parse(expression) {
            None => (false, true),
            Some(cron) => (comes_up(&cron), least_between(&cron.times())),
        },
    };
    match (is_sound, is_rare_enough) {
        (false, _) => Some(RoutineRefusal::BadSchedule),
        (true, false) => Some(RoutineRefusal::TooOften),
        (true, true) => None,
    }
}

/// Whether there is a day it is on at all; 30 February is none.
fn comes_up(cron: &Cron) -> bool {
    days_from(Day(0)).any(|day| cron.is_on(day.date()))
}

/// Whether the times of a day, and the first one of the next, are far enough
/// apart.
fn least_between(times: &[u16]) -> bool {
    let next_day = times.first().map(|first| first + MINUTES_A_DAY);
    let all: Vec<u16> = times.iter().copied().chain(next_day).collect();
    all.windows(2)
        .all(|pair| u32::from(pair[1] - pair[0]) >= LEAST_MINUTES_BETWEEN_RUNS)
}

fn days_from(first: Day) -> impl Iterator<Item = Day> {
    std::iter::successors(Some(first), |day| Some(day.next())).take(DAYS_AHEAD)
}

/// The first moment after `after_ms` at which the routine is due. `since_ms`
/// is when it was turned on, from which an interval is counted.
pub(crate) fn next_after(
    schedule: &RoutineSchedule,
    since_ms: u64,
    after_ms: u64,
    zone: Zone<'_>,
) -> Option<u64> {
    let today = shown_at(after_ms, zone).0;
    let first_at = |is_on: &dyn Fn(Day) -> bool, times: &[u16]| {
        days_from(today).filter(|day| is_on(*day)).find_map(|day| {
            // Where summer time begins, a later time can come sooner.
            let moments = times.iter().map(|at| moment_of(day, *at, zone));
            moments.filter(|moment| *moment > after_ms).min()
        })
    };
    match schedule {
        RoutineSchedule::Daily { at } => first_at(&|_| true, &[*at]),
        RoutineSchedule::Weekly { days, at } => {
            let is_on = |day: Day| days.iter().any(|it| number_of(*it) == day.weekday());
            first_at(&is_on, &[*at])
        }
        RoutineSchedule::Every { minutes } => {
            let step = u64::from(*minutes).checked_mul(MS_A_MINUTE)?;
            let gone = after_ms.saturating_sub(since_ms).checked_div(step)?;
            Some(since_ms + (gone + 1) * step)
        }
        RoutineSchedule::Cron { expression } => {
            let cron = Cron::parse(expression)?;
            first_at(&|day| cron.is_on(day.date()), &cron.times())
        }
    }
}

/// The last moment up to `now_ms` at which it was due, of which `due_ms` is an
/// earlier one.
pub(crate) fn last_until(
    schedule: &RoutineSchedule,
    since_ms: u64,
    due_ms: u64,
    now_ms: u64,
    zone: Zone<'_>,
) -> u64 {
    std::iter::successors(Some(due_ms), |due| {
        next_after(schedule, since_ms, *due, zone).filter(|next| *next <= now_ms)
    })
    .last()
    .unwrap_or(due_ms)
}

/// Monday is 0.
fn number_of(day: Weekday) -> u32 {
    match day {
        Weekday::Monday => 0,
        Weekday::Tuesday => 1,
        Weekday::Wednesday => 2,
        Weekday::Thursday => 3,
        Weekday::Friday => 4,
        Weekday::Saturday => 5,
        Weekday::Sunday => 6,
    }
}

pub(crate) fn are_hours(hours: WorkingHours) -> bool {
    hours.from != hours.to && hours.from < MINUTES_A_DAY && hours.to < MINUTES_A_DAY
}

/// Whether a run may start now; at the end of the hours it may not.
pub(crate) fn is_within(hours: Option<WorkingHours>, now_ms: u64, zone: Zone<'_>) -> bool {
    let Some(WorkingHours { from, to }) = hours else {
        return true;
    };
    let (_, now) = shown_at(now_ms, zone);
    if from < to {
        (from..to).contains(&now)
    } else {
        now >= from || now < to
    }
}

/// When the hours begin again.
pub(crate) fn opening_after(hours: WorkingHours, now_ms: u64, zone: Zone<'_>) -> u64 {
    let (today, _) = shown_at(now_ms, zone);
    [today, today.next(), today.next().next()]
        .map(|day| moment_of(day, hours.from, zone))
        .into_iter()
        .find(|moment| *moment > now_ms)
        .unwrap_or(now_ms)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::routine::calendar::Date;
    use crate::routine::calendar::zones::{berlin, istanbul};

    fn at(date: (i64, u32, u32), hour: u16, minute: u16, zone: Zone<'_>) -> u64 {
        let (year, month, day) = date;
        let day = Date { year, month, day }.number();
        moment_of(day, hour * 60 + minute, zone)
    }

    fn cron(expression: &str) -> RoutineSchedule {
        RoutineSchedule::Cron {
            expression: expression.to_owned(),
        }
    }

    const FRIDAY: (i64, u32, u32) = (2026, 12, 25);
    const SATURDAY: (i64, u32, u32) = (2026, 12, 26);

    #[test]
    fn daily_routine_is_due_today_and_then_tomorrow() {
        let daily = RoutineSchedule::Daily { at: 120 };
        let next = |after| next_after(&daily, 0, after, &istanbul);
        let today = at(FRIDAY, 2, 0, &istanbul);

        assert_eq!(next(at(FRIDAY, 1, 59, &istanbul)), Some(today));
        assert_eq!(next(today), Some(at(SATURDAY, 2, 0, &istanbul)));
    }

    #[test]
    fn weekly_routine_is_due_on_its_days_only() {
        let weekly = RoutineSchedule::Weekly {
            days: vec![Weekday::Monday, Weekday::Friday],
            at: 540,
        };
        let next = |after| next_after(&weekly, 0, after, &istanbul);
        let monday = at((2026, 12, 28), 9, 0, &istanbul);

        assert_eq!(next(at(FRIDAY, 9, 0, &istanbul)), Some(monday));
        assert_eq!(next(monday), Some(at((2027, 1, 1), 9, 0, &istanbul)));
    }

    #[test]
    fn interval_is_counted_from_when_it_was_turned_on() {
        let every = RoutineSchedule::Every { minutes: 360 };
        let since = at(FRIDAY, 7, 13, &istanbul);
        let next = |after| next_after(&every, since, after, &istanbul);
        let first = at(FRIDAY, 13, 13, &istanbul);

        assert_eq!(next(since), Some(first));
        assert_eq!(next(first - 1), Some(first));
        assert_eq!(next(first), Some(at(FRIDAY, 19, 13, &istanbul)));
        // A clock that was set back.
        assert_eq!(next(since - 1_000), Some(first));
    }

    #[test]
    fn cron_is_due_on_the_day_and_minute_it_names() {
        let release = cron("0 18 * * 5");
        let after = at(FRIDAY, 18, 0, &istanbul);
        assert_eq!(
            next_after(&release, 0, after, &istanbul),
            Some(at((2027, 1, 1), 18, 0, &istanbul))
        );
        let leap = cron("30 6 29 2 *");
        assert_eq!(
            next_after(&leap, 0, after, &istanbul),
            Some(at((2028, 2, 29), 6, 30, &istanbul))
        );
    }

    #[test]
    fn no_day_is_left_out_or_doubled_where_the_clock_is_put_on_or_back() {
        for (daily, first) in [
            (RoutineSchedule::Daily { at: 150 }, (2026, 3, 27)),
            (RoutineSchedule::Daily { at: 150 }, (2026, 10, 23)),
            (cron("30 2 * * *"), (2026, 3, 27)),
            (cron("30 2 * * *"), (2026, 10, 23)),
        ] {
            let mut moment = at(first, 0, 0, &berlin);
            let mut days = Vec::new();
            for _ in 0..5 {
                moment = next_after(&daily, 0, moment, &berlin).expect("it is due");
                days.push(shown_at(moment, &berlin).0.0);
            }
            let from = days[0];
            assert_eq!(days, [from, from + 1, from + 2, from + 3, from + 4]);
        }
    }

    #[test]
    fn schedule_that_never_comes_or_comes_too_often_is_refused() {
        use RoutineRefusal::{BadSchedule, TooOften};
        let every = |minutes| RoutineSchedule::Every { minutes };
        let weekly = |days| RoutineSchedule::Weekly { days, at: 0 };
        for (schedule, expected) in [
            (RoutineSchedule::Daily { at: 1_439 }, None),
            (RoutineSchedule::Daily { at: 1_440 }, Some(BadSchedule)),
            (weekly(vec![Weekday::Sunday]), None),
            (weekly(Vec::new()), Some(BadSchedule)),
            (every(15), None),
            (every(14), Some(TooOften)),
            (every(0), Some(TooOften)),
            (every(10_081), Some(BadSchedule)),
            (cron("*/15 * * * *"), None),
            (cron("* * * * *"), Some(TooOften)),
            (cron("0,50 * * * *"), Some(TooOften)),
            (cron("0,50 3 * * *"), None),
            (cron("55 23 * * *"), None),
            (cron("0 0,23 * * *"), None),
            (cron("0 0 30 2 *"), Some(BadSchedule)),
            (cron("0 0 29 2 *"), None),
            (cron("yarın"), Some(BadSchedule)),
        ] {
            assert_eq!(problem_of(&schedule), expected, "{schedule:?}");
        }
    }

    #[test]
    fn of_many_that_were_due_only_the_last_one_is_told() {
        let daily = RoutineSchedule::Daily { at: 120 };
        let due = at((2026, 12, 20), 2, 0, &istanbul);
        let now = at(FRIDAY, 9, 40, &istanbul);
        let last = at(FRIDAY, 2, 0, &istanbul);

        assert_eq!(last_until(&daily, 0, due, now, &istanbul), last);
        assert_eq!(last_until(&daily, 0, last, now, &istanbul), last);
    }

    #[test]
    fn working_hours_hold_until_their_end_and_through_the_night() {
        let day = Some(WorkingHours {
            from: 540,
            to: 1_140,
        });
        let night = Some(WorkingHours {
            from: 1_320,
            to: 360,
        });
        let within =
            |hours, hour, minute| is_within(hours, at(FRIDAY, hour, minute, &istanbul), &istanbul);

        assert!(within(None, 3, 0));
        assert!(within(day, 9, 0) && within(day, 18, 59));
        assert!(!within(day, 8, 59) && !within(day, 19, 0));
        assert!(within(night, 22, 0) && within(night, 5, 59));
        assert!(!within(night, 6, 0) && !within(night, 21, 59));
    }

    #[test]
    fn hours_begin_later_today_or_tomorrow() {
        let hours = WorkingHours {
            from: 540,
            to: 1_140,
        };
        let opening = |hour| opening_after(hours, at(FRIDAY, hour, 0, &istanbul), &istanbul);

        assert_eq!(opening(2), at(FRIDAY, 9, 0, &istanbul));
        assert_eq!(opening(20), at(SATURDAY, 9, 0, &istanbul));
    }
}
