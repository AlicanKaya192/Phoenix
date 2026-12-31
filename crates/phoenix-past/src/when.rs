//! Times as the files write them.

const DAY_MS: i64 = 86_400_000;

/// `2026-12-18T20:11:02.123Z` in milliseconds since 1970; `None` for
/// anything of another shape. A time zone other than UTC is counted in.
pub fn millis_of(text: &str) -> Option<u64> {
    let (date, rest) = text.trim().split_at_checked(10)?;
    let mut date = date.split('-').map(|part| part.parse::<i64>().ok());
    let (year, month, day) = (date.next()??, date.next()??, date.next()??);
    if !(1..=12).contains(&month) || !(1..=31).contains(&day) {
        return None;
    }
    let rest = rest.strip_prefix(['T', ' '])?;
    let end = rest.find(['Z', '+', '-', ' ']).unwrap_or(rest.len());
    let (time, zone) = rest.split_at(end);
    let mut time = time.split(':');
    let hours: i64 = time.next()?.parse().ok()?;
    let minutes: i64 = time.next()?.parse().ok()?;
    let (seconds, part) = time.next().unwrap_or("0").split_once('.').map_or_else(
        || (rest_of_seconds(rest), ""),
        |(seconds, part)| (seconds, part),
    );
    let seconds: i64 = seconds.parse().ok()?;
    let digits: String = part.chars().chain("000".chars()).take(3).collect();
    let part: i64 = digits.parse().ok()?;
    let at = days_since_1970(year, month, day) * DAY_MS
        + ((hours * 60 + minutes - offset(zone)?) * 60 + seconds) * 1000
        + part;
    u64::try_from(at).ok()
}

/// The seconds of a time without a fraction.
fn rest_of_seconds(rest: &str) -> &str {
    rest.get(6..8).unwrap_or("0")
}

/// In minutes; `+03:00` is 180.
fn offset(zone: &str) -> Option<i64> {
    let zone = zone.trim();
    let sign = match zone.chars().next() {
        None | Some('Z') => return Some(0),
        Some('+') => 1,
        Some('-') => -1,
        Some(_) => return None,
    };
    let digits: String = zone.chars().filter(char::is_ascii_digit).take(4).collect();
    let (hours, minutes) = digits.split_at_checked(2)?;
    let minutes = if minutes.is_empty() { "0" } else { minutes };
    Some(sign * (hours.parse::<i64>().ok()? * 60 + minutes.parse::<i64>().ok()?))
}

/// The proleptic Gregorian calendar, with the year beginning in March so that
/// the leap day is its last.
fn days_since_1970(year: i64, month: i64, day: i64) -> i64 {
    let year = if month <= 2 { year - 1 } else { year };
    let era = year.div_euclid(400);
    let of_era = year.rem_euclid(400);
    let of_year = (153 * ((month + 9) % 12) + 2) / 5 + day - 1;
    let days = of_era * 365 + of_era / 4 - of_era / 100 + of_year;
    era * 146_097 + days - 719_468
}

#[cfg(test)]
mod tests {
    use super::millis_of;

    #[test]
    fn a_time_is_read_in_every_shape_the_files_have() {
        for (text, at) in [
            ("1970-01-01T00:00:00Z", 0),
            ("2026-12-18T20:11:02.123Z", 1_797_624_662_123),
            ("2026-12-18T23:11:02.123+03:00", 1_797_624_662_123),
            ("2026-12-18 20:11:03", 1_797_624_663_000),
            ("2026-12-18 20:11:02.1234567+00:00", 1_797_624_662_123),
            ("2024-02-29T00:00:00Z", 1_709_164_800_000),
        ] {
            assert_eq!(millis_of(text), Some(at), "{text}");
        }
        for text in ["", "dün", "2026-13-01T00:00:00Z", "2026-12-18"] {
            assert_eq!(millis_of(text), None, "{text}");
        }
    }
}
