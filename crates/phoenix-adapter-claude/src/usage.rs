//! Asking the CLI how much of the account's quota is used.
//!
//! The CLI answers its own `/usage` without a turn, so asking uses nothing
//! up. The answer is text for people: what is not understood is left out,
//! and an answer that ran a turn after all is not believed.

use crate::cli::ClaudeCli;
use phoenix_protocol::{AgentState, QuotaWindow};
use serde_json::Value;
use std::process::Stdio;
use std::time::Duration;
use tokio::process::Command;
use tokio::time::timeout;

const ANSWER_TIMEOUT: Duration = Duration::from_secs(30);
const MINUTE_MS: i64 = 60_000;
const DAY_MS: i64 = 24 * 60 * MINUTE_MS;
/// How each window begins in the answer, the name its events give it, and
/// how long it is in minutes. A week of one model alone is not shown.
const WINDOWS: &[(&str, &str, u64)] = &[
    ("Current session:", "five_hour", 300),
    ("Current week (all models):", "seven_day", 10_080),
];
const MONTHS: &[&str] = &[
    "jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec",
];

impl ClaudeCli {
    /// The account's windows now. `utc_offset_mins` is that of this
    /// computer's clock, in which the CLI writes the times. Empty when the
    /// CLI is not ready or does not say.
    pub async fn usage(&self, now_ms: u64, utc_offset_mins: i32) -> Vec<QuotaWindow> {
        // Another version may take the command for a message to the model.
        if !matches!(
            self.state().await,
            AgentState::Ready | AgentState::VersionUntested { .. }
        ) {
            return Vec::new();
        }
        let mut command = Command::new(self.program());
        command
            .args(["-p", "/usage", "--output-format", "json"])
            // Should it become a turn after all, it is the smallest there is.
            .args(["--model", "haiku", "--tools", ""])
            .args(["--setting-sources", "", "--strict-mcp-config"])
            .arg("--no-session-persistence")
            .stdin(Stdio::null())
            .stderr(Stdio::null())
            .kill_on_drop(true);
        if let Some(folder) = self.program().parent() {
            command.current_dir(folder);
        }
        let output = timeout(ANSWER_TIMEOUT, command.output()).await;
        let answer = output
            .ok()
            .and_then(Result::ok)
            .and_then(|output| serde_json::from_slice::<Value>(&output.stdout).ok())
            .filter(|answer| answer["num_turns"] == 0);
        let text = answer.as_ref().and_then(|answer| answer["result"].as_str());
        windows(text.unwrap_or_default(), now_ms, utc_offset_mins)
    }
}

fn windows(text: &str, now_ms: u64, utc_offset_mins: i32) -> Vec<QuotaWindow> {
    let now_ms = i64::try_from(now_ms).unwrap_or(i64::MAX);
    WINDOWS
        .iter()
        .filter_map(|(label, name, duration_mins)| {
            let said = text
                .lines()
                .find_map(|line| line.trim().strip_prefix(label))?;
            let (used, rest) = said.split_once('%')?;
            let resets = rest.split_once("resets ").map(|(_, when)| when);
            Some(QuotaWindow {
                name: (*name).to_owned(),
                utilization: Some(used.trim().parse().ok()?),
                resets_at_ms: resets.and_then(|when| moment(when, now_ms, utc_offset_mins)),
                duration_mins: Some(*duration_mins),
            })
        })
        .collect()
}

/// `Dec 23, 2:50am (Europe/Berlin)` or, without a day, the next `2:50am`.
fn moment(when: &str, now_ms: i64, utc_offset_mins: i32) -> Option<u64> {
    let when = when.split('(').next()?.trim();
    let mut words = when.split([' ', ',']).filter(|word| !word.is_empty());
    let time = minutes_of_the_day(words.next_back()?)? * MINUTE_MS;
    // Reckoned as if this computer's clock were UTC, and set right at the end.
    let offset = i64::from(utc_offset_mins) * MINUTE_MS;
    let today = (now_ms + offset).div_euclid(DAY_MS);
    let is_ahead = |day: i64| day * DAY_MS + time > now_ms + offset;
    let day = match (words.next(), words.next()) {
        (Some(month), Some(day)) => {
            let month = month.get(..3)?.to_ascii_lowercase();
            let month = MONTHS.iter().position(|name| *name == month)? + 1;
            let month = i64::try_from(month).ok()?;
            let day: i64 = day.parse().ok().filter(|day| (1..=31).contains(day))?;
            // The year is not said: it is this one, or the next in December.
            let year = 1970 + today * 400 / 146_097;
            (year - 1..=year + 1)
                .map(|year| days_since_1970(year, month, day))
                .find(|day| is_ahead(*day))?
        }
        (None, _) if is_ahead(today) => today,
        (None, _) => today + 1,
        _ => return None,
    };
    u64::try_from(day * DAY_MS + time - offset).ok()
}

/// `2:50am`, `10am` or `14:05`.
fn minutes_of_the_day(time: &str) -> Option<i64> {
    let time = time.to_ascii_lowercase();
    let (clock, half) = match (time.strip_suffix("am"), time.strip_suffix("pm")) {
        (Some(clock), _) => (clock, Some(0)),
        (_, Some(clock)) => (clock, Some(12)),
        _ => (time.as_str(), None),
    };
    let (hour, minute) = clock.split_once(':').unwrap_or((clock, "0"));
    let hour: i64 = hour.parse().ok()?;
    let minute: i64 = minute.parse().ok()?;
    let hour = match half {
        Some(later) if (1..=12).contains(&hour) => hour % 12 + later,
        None if (0..24).contains(&hour) => hour,
        _ => return None,
    };
    (0..60).contains(&minute).then_some(hour * 60 + minute)
}

/// Days from 1 January 1970 to a day of the Gregorian calendar, whose years
/// are reckoned from March so that the leap day comes last.
fn days_since_1970(year: i64, month: i64, day: i64) -> i64 {
    let year = if month <= 2 { year - 1 } else { year };
    let era = year.div_euclid(400);
    let year_of_era = year.rem_euclid(400);
    let day_of_year = (153 * ((month + 9) % 12) + 2) / 5 + day - 1;
    let day_of_era = year_of_era * 365 + year_of_era / 4 - year_of_era / 100 + day_of_year;
    era * 146_097 + day_of_era - 719_468
}

#[cfg(test)]
mod tests {
    use super::*;

    /// 23 December 2026, 00:38 in Berlin.
    const NOW: u64 = 1_797_982_729_640;
    const BERLIN: i32 = 60;

    /// As `claude` 2.1.332 answered.
    const ANSWER: &str = "You are currently using your subscription\n\n\
        Current session: 40% used · resets Dec 23, 2:50am (Europe/Berlin)\n\
        Current week (all models): 32% used · resets Dec 29, 10am (Europe/Berlin)\n\
        Current week (Fable): 20% used · resets Dec 29, 10am (Europe/Berlin)\n";

    #[test]
    fn answer_is_read_as_the_windows_the_events_name() {
        let window = |name: &str, used, resets_at_ms, duration_mins| QuotaWindow {
            name: name.to_owned(),
            utilization: Some(used),
            resets_at_ms: Some(resets_at_ms),
            duration_mins: Some(duration_mins),
        };
        // Both moments are the ones an event of the same day carried.
        assert_eq!(
            windows(ANSWER, NOW, BERLIN),
            [
                window("five_hour", 40.0, 1_797_990_600_000, 300),
                window("seven_day", 32.0, 1_798_534_800_000, 10_080),
            ]
        );
    }

    #[test]
    fn window_without_a_readable_time_still_tells_what_is_used() {
        for line in [
            "Current session: 0% used",
            "Current session: 0% used · resets soon",
            "Current session: 0% used · resets Dec 45, 2:50am",
            "Current session: 0% used · resets Dec 23, 25:00",
        ] {
            let read = windows(line, NOW, BERLIN);
            assert_eq!(read.len(), 1, "{line}");
            assert_eq!(
                (read[0].utilization, read[0].resets_at_ms),
                (Some(0.0), None)
            );
        }
    }

    #[test]
    fn answer_of_another_shape_tells_nothing() {
        for text in ["", "Unknown command: /usage", "Current session: many% used"] {
            assert_eq!(windows(text, NOW, BERLIN), [], "{text}");
        }
    }

    #[test]
    fn time_is_the_next_one_there_is() {
        let hour = 60 * 60 * 1000;
        let berlin = |when: &str| moment(when, 1_797_982_729_640, BERLIN);
        let reset = 1_797_990_600_000;
        assert_eq!(berlin("2:50am"), Some(reset));
        // Past already today, so it is tomorrow's.
        assert_eq!(berlin("12:10am"), Some(reset + 21 * hour + 20 * 60_000));
        assert_eq!(berlin("02:50"), Some(reset));
        assert_eq!(berlin("2:50pm"), Some(reset + 12 * hour));
        // Nine days later, in the new year.
        assert_eq!(berlin("Jan 1, 2:50am"), Some(reset + 9 * 24 * hour));
        assert_eq!(moment("Dec 23, 1:50am", 1_797_982_729_640, 0), Some(reset));
    }
}
