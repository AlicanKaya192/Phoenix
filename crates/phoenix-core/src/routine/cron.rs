//! The five fields of a crontab: minute, hour, day of the month, month and
//! day of the week. Each is `*`, a number, a range, or a list of these, with
//! a step behind a slash if one is wanted.

use crate::routine::calendar::Date;
use phoenix_protocol::LONGEST_CRON;
use std::ops::RangeInclusive;

const MINUTES: RangeInclusive<u32> = 0..=59;
const HOURS: RangeInclusive<u32> = 0..=23;
const DAYS: RangeInclusive<u32> = 1..=31;
const MONTHS: RangeInclusive<u32> = 1..=12;
/// Sunday is 0, and 7 as well.
const WEEKDAYS: RangeInclusive<u32> = 0..=7;
const SUNDAY_TOO: u32 = 7;

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Cron {
    minutes: Vec<u32>,
    hours: Vec<u32>,
    days: Vec<u32>,
    months: Vec<u32>,
    weekdays: Vec<u32>,
    /// Whether the day of the month, and that of the week, was left open.
    any_day: bool,
    any_weekday: bool,
}

impl Cron {
    /// `None` for what is no such line, whatever is wrong with it.
    pub fn parse(expression: &str) -> Option<Self> {
        if expression.len() > LONGEST_CRON {
            return None;
        }
        let parts: Vec<&str> = expression.split_whitespace().collect();
        let [minutes, hours, days, months, weekdays] = parts[..] else {
            return None;
        };
        let mut on_weekdays = field(weekdays, &WEEKDAYS)?;
        if on_weekdays.last() == Some(&SUNDAY_TOO) {
            on_weekdays.pop();
            if on_weekdays.first() != Some(&0) {
                on_weekdays.insert(0, 0);
            }
        }
        Some(Self {
            minutes: field(minutes, &MINUTES)?,
            hours: field(hours, &HOURS)?,
            days: field(days, &DAYS)?,
            months: field(months, &MONTHS)?,
            weekdays: on_weekdays,
            any_day: days.starts_with('*'),
            any_weekday: weekdays.starts_with('*'),
        })
    }

    /// As every cron has it: with both days given, either is enough.
    pub fn is_on(&self, date: Date) -> bool {
        let is_day = self.days.contains(&date.day);
        // Monday is the first here.
        let is_weekday = self.weekdays.contains(&((date.weekday() + 1) % 7));
        let is_wanted = if self.any_day || self.any_weekday {
            is_day && is_weekday
        } else {
            is_day || is_weekday
        };
        self.months.contains(&date.month) && is_wanted
    }

    /// The minutes since midnight it names, in their order.
    pub fn times(&self) -> Vec<u16> {
        let of_hour = |hour: u32| self.minutes.iter().map(move |minute| hour * 60 + minute);
        self.hours
            .iter()
            .flat_map(|hour| of_hour(*hour))
            .filter_map(|minute| u16::try_from(minute).ok())
            .collect()
    }
}

/// The numbers a field names, in their order and each once.
fn field(text: &str, allowed: &RangeInclusive<u32>) -> Option<Vec<u32>> {
    let mut named = Vec::new();
    for part in text.split(',') {
        named.extend(range(part, allowed)?);
    }
    named.sort_unstable();
    named.dedup();
    Some(named)
}

fn range(part: &str, allowed: &RangeInclusive<u32>) -> Option<Vec<u32>> {
    let (numbers, step) = match part.split_once('/') {
        Some((numbers, step)) => (numbers, Some(number(step)?)),
        None => (part, None),
    };
    let (from, to) = match numbers.split_once('-') {
        _ if numbers == "*" => (*allowed.start(), *allowed.end()),
        Some((from, to)) => (number(from)?, number(to)?),
        // `5/10` goes on from 5 to the end.
        None if step.is_some() => (number(numbers)?, *allowed.end()),
        None => (number(numbers)?, number(numbers)?),
    };
    let step = step.unwrap_or(1);
    let is_sound = step > 0 && from <= to && allowed.contains(&from) && allowed.contains(&to);
    is_sound.then(|| {
        let step = usize::try_from(step).unwrap_or(usize::MAX);
        (from..=to).step_by(step).collect()
    })
}

/// Digits and nothing else; `parse` alone would take a sign.
fn number(text: &str) -> Option<u32> {
    let is_plain = !text.is_empty() && text.bytes().all(|byte| byte.is_ascii_digit());
    is_plain.then(|| text.parse().ok()).flatten()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn cron(expression: &str) -> Cron {
        Cron::parse(expression).unwrap_or_else(|| panic!("{expression} is read"))
    }

    fn date(year: i64, month: u32, day: u32) -> Date {
        Date { year, month, day }
    }

    #[test]
    fn fields_take_numbers_lists_ranges_and_steps() {
        assert_eq!(cron("0 18 * * 5").times(), [18 * 60]);
        assert_eq!(cron("5,35 9-10 * * *").times(), [545, 575, 605, 635]);
        assert_eq!(cron("*/20 0 * * *").times(), [0, 20, 40]);
        assert_eq!(cron("50/5 0 * * *").times(), [50, 55]);
        assert_eq!(cron("0 8-20/6 * * *").times(), [480, 840, 1200]);
        assert_eq!(cron("7,7 0 * * *").times(), [7]);
    }

    #[test]
    fn what_is_no_crontab_line_is_not_guessed_at() {
        for wrong in [
            "",
            "* * * *",
            "* * * * * *",
            "60 * * * *",
            "* 24 * * *",
            "* * 0 * *",
            "* * * 13 *",
            "* * * * 8",
            "5-1 * * * *",
            "*/0 * * * *",
            "+5 * * * *",
            "1- * * * *",
            ", * * * *",
            "@daily",
            "a * * * *",
            "0 0 * jan *",
        ] {
            assert_eq!(Cron::parse(wrong), None, "{wrong:?}");
        }
        assert_eq!(Cron::parse(&format!("{} * * * *", "0,".repeat(200))), None);
    }

    #[test]
    fn sunday_is_nought_and_seven() {
        // 27 December 2026.
        let sunday = date(2026, 12, 27);
        for expression in ["0 0 * * 0", "0 0 * * 7", "0 0 * * 6-7", "0 0 * * 0,7"] {
            assert!(cron(expression).is_on(sunday), "{expression}");
            assert!(!cron(expression).is_on(date(2026, 12, 28)), "{expression}");
        }
    }

    #[test]
    fn with_both_days_given_either_is_enough() {
        let both = cron("0 0 13 * 5");
        assert!(both.is_on(date(2026, 12, 13)), "the thirteenth, a Sunday");
        assert!(both.is_on(date(2026, 12, 25)), "a Friday");
        assert!(!both.is_on(date(2026, 12, 24)));
        assert!(!cron("0 0 13 * *").is_on(date(2026, 12, 25)));
        assert!(!cron("0 0 * 6 *").is_on(date(2026, 12, 25)));
    }
}
