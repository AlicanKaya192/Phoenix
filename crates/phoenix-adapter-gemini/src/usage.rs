//! What the account has left, asked without a turn.

use crate::cli::GeminiCli;
use phoenix_protocol::QuotaWindow;
use serde_json::Value;
use std::time::Duration;
use tokio::time::timeout;

const ANSWER_TIMEOUT: Duration = Duration::from_secs(30);
const PERCENT: f64 = 100.0;
const WEEK_MINS: u64 = 7 * 24 * 60;

impl GeminiCli {
    /// The usage windows of the account; empty when the CLI tells none in
    /// time.
    pub async fn usage(&self) -> Vec<QuotaWindow> {
        let answer = timeout(ANSWER_TIMEOUT, self.run(&["usage", "--json"])).await;
        let Ok(Some(output)) = answer else {
            return Vec::new();
        };
        serde_json::from_slice(&output.stdout)
            .map(|told| windows(&told))
            .unwrap_or_default()
    }
}

/// The CLI groups its models, and each group has windows of its own.
fn windows(told: &Value) -> Vec<QuotaWindow> {
    let list = |value: &Value| value.as_array().cloned().unwrap_or_default();
    list(&told["command"]["data"]["groups"])
        .iter()
        .flat_map(|group| list(&group["buckets"]))
        .filter_map(|bucket| {
            let left = bucket["remaining_fraction"].as_f64();
            Some(QuotaWindow {
                name: bucket["id"].as_str()?.to_owned(),
                utilization: left.map(|left| ((1.0 - left) * PERCENT).clamp(0.0, PERCENT)),
                resets_at_ms: bucket["reset_time"].as_str().and_then(moment),
                duration_mins: (bucket["window"] == "weekly").then_some(WEEK_MINS),
            })
        })
        .collect()
}

/// A moment such as `2026-12-30T10:17:38Z`, in milliseconds since 1970.
fn moment(text: &str) -> Option<u64> {
    let (date, time) = text.strip_suffix('Z')?.split_once('T')?;
    let numbers = |text: &str, between: char| -> Option<[i64; 3]> {
        let all: Option<Vec<i64>> = text
            .split(between)
            .map(|number| number.parse().ok())
            .collect();
        all?.try_into().ok()
    };
    let [year, month, day] = numbers(date, '-')?;
    // A part of a second makes no difference to anybody.
    let whole = time.split_once('.').map_or(time, |(whole, _)| whole);
    let [hour, minute, second] = numbers(whole, ':')?;
    if !(1..=12).contains(&month) || !(1..=31).contains(&day) {
        return None;
    }
    let seconds = ((days_since_1970(year, month, day) * 24 + hour) * 60 + minute) * 60 + second;
    u64::try_from(seconds * 1000).ok()
}

/// Days from 1 January 1970 to a day of the Gregorian calendar, whose years
/// are reckoned from March so that the leap day comes last.
fn days_since_1970(year: i64, month: i64, day: i64) -> i64 {
    let year = if month <= 2 { year - 1 } else { year };
    let day_of_year = (153 * ((month + 9) % 12) + 2) / 5 + day - 1;
    let leap_days = year.div_euclid(4) - year.div_euclid(100) + year.div_euclid(400);
    year * 365 + leap_days + day_of_year - 719_468
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    /// What 1.6.3 said, without what is not read.
    fn told(bucket: Value) -> Value {
        json!({ "status": "SUCCESS", "command": { "name": "usage", "data": { "groups": [
            { "name": "Gemini Models", "buckets": [bucket] },
        ] } } })
    }

    #[test]
    fn what_is_left_of_the_week_is_told_as_what_is_used() {
        let bucket = json!({
            "id": "gemini-weekly", "name": "Weekly Limit Remaining", "window": "weekly",
            "remaining_fraction": 0.75, "reset_time": "2026-12-30T10:17:38Z",
        });

        assert_eq!(
            windows(&told(bucket)),
            [QuotaWindow {
                name: "gemini-weekly".to_owned(),
                utilization: Some(25.0),
                resets_at_ms: Some(1_798_625_858_000),
                duration_mins: Some(10_080),
            }]
        );
    }

    #[test]
    fn what_the_cli_does_not_say_stays_unknown() {
        let bucket = json!({ "id": "gemini-5h", "window": "5h", "reset_time": "soon" });

        assert_eq!(
            windows(&told(bucket)),
            [QuotaWindow {
                name: "gemini-5h".to_owned(),
                utilization: None,
                resets_at_ms: None,
                duration_mins: None,
            }]
        );
        assert_eq!(windows(&told(json!({ "window": "weekly" }))), []);
        assert_eq!(windows(&json!({ "status": "ERROR" })), []);
    }

    #[test]
    fn moments_are_read_across_leap_days_and_years() {
        assert_eq!(moment("1970-01-01T00:00:00Z"), Some(0));
        assert_eq!(moment("2000-02-29T00:00:01.5Z"), Some(951_782_401_000));
        assert_eq!(moment("2028-03-01T00:00:00Z"), Some(1_835_481_600_000));
        for wrong in [
            "",
            "2026-12-30",
            "2026-13-01T00:00:00Z",
            "2026-12-30T10:17Z",
        ] {
            assert_eq!(moment(wrong), None, "{wrong:?}");
        }
    }
}
