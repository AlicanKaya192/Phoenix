//! The weather of a place the user names aloud, from open-meteo.com: only the
//! name, the days and then where the place is go there. What comes back is
//! numbers and the place's own name.

use phoenix_platform::curl;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fmt::Write;
use std::process::Stdio;

const PLACES: &str = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST: &str = "https://api.open-meteo.com/v1/forecast";
const OF_A_DAY: &str =
    "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max";
/// Whoever asks aloud does not wait longer; an agent looks for it then.
const SECONDS: &str = "4";
const MOST_BYTES: &str = "65536";
const LONGEST_NAME: usize = 60;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Language {
    Tr,
    En,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Now {
    pub degrees: i16,
    pub code: u8,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Day {
    /// As in `2026-12-26`.
    pub date: String,
    pub low: i16,
    pub high: i16,
    /// What the World Meteorological Organization calls that weather.
    pub code: u8,
    /// How likely it rains or snows, in percent.
    pub rain: Option<u8>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Weather {
    pub place: String,
    /// Only where today was asked for.
    pub now: Option<Now>,
    /// Never empty.
    pub days: Vec<Day>,
}

/// `days` are the first and the last, each as in `2026-12-26`; today where
/// there are none. A place of another name than the one asked for is not taken
/// for it.
pub fn weather(place: &str, language: Language, days: Option<(&str, &str)>) -> Option<Weather> {
    let found = fetch(&place_address(place, language)?)?;
    let (name, latitude, longitude) = place_in(&found, place)?;
    let told = fetch(&forecast_address(latitude, longitude, days)?)?;
    weather_in(&told, name, days.is_none())
}

/// Such weather in a word or two.
pub fn in_words(code: u8) -> &'static str {
    match code {
        0 => "clear",
        1 => "mostly clear",
        2 => "partly cloudy",
        3 => "overcast",
        4..=48 => "fog",
        49..=57 => "drizzle",
        58..=67 => "rain",
        68..=77 => "snow",
        78..=82 => "showers",
        83..=86 => "snow showers",
        _ => "thunderstorms",
    }
}

fn fetch(address: &str) -> Option<Value> {
    let mut curl = curl()?;
    curl.args([
        "--fail",
        "--max-time",
        SECONDS,
        "--max-filesize",
        MOST_BYTES,
    ])
    .arg(address)
    .stdout(Stdio::piped());
    let answer = curl.output().ok().filter(|it| it.status.success())?;
    serde_json::from_slice(&answer.stdout).ok()
}

fn place_address(place: &str, language: Language) -> Option<String> {
    let length = place.chars().count();
    if !(2..=LONGEST_NAME).contains(&length) || place.chars().any(char::is_control) {
        return None;
    }
    let language = match language {
        Language::Tr => "tr",
        Language::En => "en",
    };
    let name = encoded(place);
    Some(format!(
        "{PLACES}?name={name}&count=10&language={language}&format=json"
    ))
}

fn forecast_address(latitude: f64, longitude: f64, days: Option<(&str, &str)>) -> Option<String> {
    let days = match days {
        None => "current=temperature_2m,weather_code&forecast_days=1".to_owned(),
        Some((first, last)) if is_a_date(first) && is_a_date(last) => {
            format!("start_date={first}&end_date={last}")
        }
        Some(_) => return None,
    };
    Some(format!(
        "{FORECAST}?latitude={latitude:.2}&longitude={longitude:.2}&timezone=auto&daily={OF_A_DAY}&{days}"
    ))
}

fn is_a_date(text: &str) -> bool {
    text.len() == 10
        && text.bytes().enumerate().all(|(at, it)| match at {
            4 | 7 => it == b'-',
            _ => it.is_ascii_digit(),
        })
}

/// Letter by letter: `curl` on Windows sends others than ASCII in the
/// system's own writing.
fn encoded(text: &str) -> String {
    let mut encoded = String::new();
    for byte in text.bytes() {
        if byte.is_ascii_alphanumeric() || b"-._~".contains(&byte) {
            encoded.push(char::from(byte));
        } else {
            write!(encoded, "%{byte:02X}").expect("a string takes everything");
        }
    }
    encoded
}

/// Of the places with just that name the one most people live in.
fn place_in(found: &Value, asked: &str) -> Option<(String, f64, f64)> {
    let people = |it: &Value| it["population"].as_u64().unwrap_or(0);
    let mut best: Option<&Value> = None;
    for place in found["results"].as_array()? {
        let is_it = place["name"]
            .as_str()
            .is_some_and(|name| plain(name) == plain(asked));
        if is_it && best.is_none_or(|best| people(place) > people(best)) {
            best = Some(place);
        }
    }
    let best = best?;
    Some((
        best["name"].as_str()?.to_owned(),
        best["latitude"].as_f64()?,
        best["longitude"].as_f64()?,
    ))
}

/// Who writes down an English sentence leaves out what Turkish puts on its
/// letters.
fn plain(name: &str) -> String {
    name.replace('İ', "i")
        .to_lowercase()
        .chars()
        .map(|it| match it {
            'ı' | 'î' => 'i',
            'ş' => 's',
            'ğ' => 'g',
            'ü' | 'û' => 'u',
            'ö' => 'o',
            'ç' => 'c',
            'â' => 'a',
            other => other,
        })
        .collect()
}

fn weather_in(told: &Value, place: String, is_today: bool) -> Option<Weather> {
    let now = || {
        let now = &told["current"];
        Some(Now {
            degrees: degrees(now["temperature_2m"].as_f64()?),
            code: code(now["weather_code"].as_f64()?)?,
        })
    };
    let dates = told["daily"]["time"].as_array()?;
    let days = (0..dates.len()).map(|at| day_in(&told["daily"], at));
    let days = days.collect::<Option<Vec<Day>>>()?;
    Some(Weather {
        place,
        now: if is_today { Some(now()?) } else { None },
        days: Some(days).filter(|days| !days.is_empty())?,
    })
}

fn day_in(daily: &Value, at: usize) -> Option<Day> {
    let number = |what: &str| daily[what].get(at).and_then(Value::as_f64);
    Some(Day {
        date: daily["time"][at]
            .as_str()
            .filter(|it| is_a_date(it))?
            .to_owned(),
        low: degrees(number("temperature_2m_min")?),
        high: degrees(number("temperature_2m_max")?),
        code: code(number("weather_code")?)?,
        rain: number("precipitation_probability_max").map(|it| it.clamp(0.0, 100.0) as u8),
    })
}

fn degrees(exact: f64) -> i16 {
    exact.round().clamp(-100.0, 100.0) as i16
}

fn code(number: f64) -> Option<u8> {
    (0.0..=99.0).contains(&number).then_some(number as u8)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn place_is_asked_for_in_letters_every_curl_sends_alike() {
        assert_eq!(
            place_address("İzmir", Language::Tr).as_deref(),
            Some(
                "https://geocoding-api.open-meteo.com/v1/search?name=%C4%B0zmir&count=10&language=tr&format=json"
            )
        );
        let other = place_address("New York&count=1#x", Language::En).expect("a name");
        assert!(
            other.contains("name=New%20York%26count%3D1%23x&"),
            "{other}"
        );
        for wrong in ["", "A", "a\nb", &"a".repeat(61)] {
            assert_eq!(place_address(wrong, Language::Tr), None, "{wrong:?}");
        }
    }

    #[test]
    fn day_is_a_date_and_nothing_else() {
        let address = |days| forecast_address(39.919_87, 32.854_27, days);
        let today = address(None).expect("today");
        assert!(today.contains("latitude=39.92&longitude=32.85&"), "{today}");
        assert!(today.ends_with("&forecast_days=1"), "{today}");
        let weekend = address(Some(("2026-12-26", "2026-12-27"))).expect("two days");
        assert!(weekend.ends_with("&start_date=2026-12-26&end_date=2026-12-27"));
        for wrong in ["2026-12-2", "2026-12-26&x", "2026/12/26", "yarin"] {
            assert_eq!(address(Some((wrong, "2026-12-27"))), None, "{wrong}");
            assert_eq!(address(Some(("2026-12-26", wrong))), None, "{wrong}");
        }
    }

    #[test]
    fn only_a_place_of_that_name_is_taken_the_largest_first() {
        let place = |name: &str, population: Option<u32>, latitude: f64| json!({"name": name, "population": population, "latitude": latitude, "longitude": 1.0});
        let found = json!({"results": [
            place("Maskat", Some(797_000), 1.0),
            place("Muş", None, 2.0),
            place("Muş", Some(82_536), 3.0),
            place("Muş", Some(10), 4.0),
        ]});
        let taken = |asked| place_in(&found, asked);
        assert_eq!(taken("Muş"), Some(("Muş".to_owned(), 3.0, 1.0)));
        assert_eq!(taken("mus"), Some(("Muş".to_owned(), 3.0, 1.0)));
        assert_eq!(taken("Musul"), None);
        assert_eq!(place_in(&json!({"generationtime_ms": 0.4}), "Muş"), None);
        assert_eq!(plain("IĞDIR"), plain("iğdır"));
        assert_eq!(plain("İzmir"), plain("Izmir"));
    }

    #[test]
    fn weather_is_read_and_what_is_missing_is_not_made_up() {
        let daily = json!({"time": ["2026-12-25", "2026-12-26"], "weather_code": [80, 3],
            "temperature_2m_max": [15.7, 11.2], "temperature_2m_min": [-0.4, 3.5],
            "precipitation_probability_max": [null, 45]});
        let told = json!({"current": {"temperature_2m": 11.7, "weather_code": 3}, "daily": daily});
        let ankara = || "Ankara".to_owned();
        let day = |date: &str, low, high, code, rain| Day {
            date: date.to_owned(),
            low,
            high,
            code,
            rain,
        };
        let expected = Weather {
            place: ankara(),
            now: Some(Now {
                degrees: 12,
                code: 3,
            }),
            days: vec![
                day("2026-12-25", 0, 16, 80, None),
                day("2026-12-26", 4, 11, 3, Some(45)),
            ],
        };
        assert_eq!(weather_in(&told, ankara(), true), Some(expected));
        let other_days = weather_in(&told, ankara(), false).expect("two days");
        assert_eq!(other_days.now, None);

        let without_now = json!({"daily": daily});
        assert_eq!(weather_in(&without_now, ankara(), true), None);
        let far = json!({"daily": {"time": ["2026-12-26"], "weather_code": [null]}});
        assert_eq!(weather_in(&far, ankara(), false), None);
        let none = json!({"daily": {"time": []}});
        assert_eq!(weather_in(&none, ankara(), false), None);
    }

    #[test]
    #[ignore = "asks open-meteo.com"]
    fn weather_comes_from_there() {
        for (place, language) in [("Muş", Language::Tr), ("New York", Language::En)] {
            let weather = weather(place, language, None).expect("it is there");
            println!("{weather:?}");
            assert_eq!(weather.place, place);
            assert!(weather.now.is_some());
        }
        assert_eq!(weather("Yokistan", Language::Tr, None), None);
    }
}
