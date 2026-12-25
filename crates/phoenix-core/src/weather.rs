//! The weather, for an agent the user speaks with: what the user says of it
//! reaches the agent where the window did not understand it.

use phoenix_weather::{Day, Language, Weather, in_words};
use serde_json::Value;

/// From this number on it rains or snows.
const FIRST_WET: u8 = 51;
/// The two do not always agree; less likely than that, it is not called wet.
const LEAST_LIKELY: u8 = 20;

/// What an agent hears of its call.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct WeatherAnswer {
    pub done: bool,
    pub text: String,
}

impl WeatherAnswer {
    pub(crate) fn refused(why: &str) -> Self {
        Self {
            done: false,
            text: why.to_owned(),
        }
    }
}

pub(crate) fn serve(input: &Value) -> WeatherAnswer {
    let Some((place, days)) = asked(input) else {
        return WeatherAnswer::refused(
            "Give the town's name as `place`, and days as 2026-12-26: `from`, or `from` and `to`.",
        );
    };
    // The user names a town in the language they speak.
    let told = [Language::Tr, Language::En]
        .into_iter()
        .find_map(|language| phoenix_weather::weather(place, language, days));
    told.map_or_else(
        || {
            WeatherAnswer::refused(
                "Not known: there is no town of just that name, or a day is not within the next \
                 two weeks, or the service cannot be reached. Try once more with the town's usual \
                 name; do not search the web for it.",
            )
        },
        |weather| WeatherAnswer {
            done: true,
            text: written(&weather),
        },
    )
}

type Days<'a> = Option<(&'a str, &'a str)>;

fn asked(input: &Value) -> Option<(&str, Days<'_>)> {
    let place = input["place"].as_str().map(str::trim)?;
    let day = |name: &str| match &input[name] {
        Value::Null => Some(None),
        day => day.as_str().map(Some),
    };
    let days = match (day("from")?, day("to")?) {
        (None, None) => None,
        (Some(from), to) => Some((from, to.unwrap_or(from))),
        (None, Some(_)) => return None,
    };
    (!place.is_empty()).then_some((place, days))
}

fn written(weather: &Weather) -> String {
    let now = weather.now.as_ref().map_or_else(String::new, |now| {
        format!(", now {} °C and {}", now.degrees, in_words(now.code))
    });
    let mut text = format!("{}{now}.", weather.place);
    for day in &weather.days {
        text.push('\n');
        text.push_str(&of_a_day(day));
    }
    text
}

fn of_a_day(day: &Day) -> String {
    let is_doubtful = day.code >= FIRST_WET && day.rain.is_some_and(|rain| rain < LEAST_LIKELY);
    let sky = if is_doubtful {
        String::new()
    } else {
        format!(", {}", in_words(day.code))
    };
    let rain = day.rain.map_or_else(String::new, |rain| {
        format!(", {rain}% chance of rain or snow")
    });
    format!("{}: {} to {} °C{sky}{rain}.", day.date, day.low, day.high)
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_weather::Now;
    use serde_json::json;

    #[test]
    fn place_and_days_are_taken_and_nothing_is_guessed() {
        let one = Some(("Muş", Some(("2026-12-26", "2026-12-26"))));
        let two = Some(("Muş", Some(("2026-12-26", "2026-12-27"))));
        for (input, expected) in [
            (json!({ "place": " Muş " }), Some(("Muş", None))),
            (json!({ "place": "Muş", "from": "2026-12-26" }), one),
            (
                json!({ "place": "Muş", "from": "2026-12-26", "to": "2026-12-27" }),
                two,
            ),
            (json!({ "place": "Muş", "to": "2026-12-27" }), None),
            (json!({ "place": "Muş", "from": 26 }), None),
            (json!({ "place": "" }), None),
            (json!({}), None),
        ] {
            assert_eq!(asked(&input), expected, "{input}");
        }
        assert!(!serve(&json!({})).done);
    }

    #[test]
    fn weather_is_written_as_the_agent_can_tell_it() {
        let day = |date: &str, code, rain| Day {
            date: date.to_owned(),
            low: -3,
            high: 1,
            code,
            rain,
        };
        let weather = Weather {
            place: "Muş".to_owned(),
            now: Some(Now {
                degrees: 0,
                code: 3,
            }),
            days: vec![
                day("2026-12-25", 66, Some(0)),
                day("2026-12-26", 71, Some(70)),
                day("2026-12-27", 71, None),
            ],
        };
        assert_eq!(
            written(&weather),
            "Muş, now 0 °C and overcast.\n\
             2026-12-25: -3 to 1 °C, 0% chance of rain or snow.\n\
             2026-12-26: -3 to 1 °C, snow, 70% chance of rain or snow.\n\
             2026-12-27: -3 to 1 °C, snow."
        );
    }
}
