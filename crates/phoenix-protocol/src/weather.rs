//! The weather, for an agent the user speaks with.

use serde_json::{Value, json};

pub const WEATHER_TOOL: &str = "weather";

/// What the tool is for, as the agent reads it.
pub fn weather_description() -> &'static str {
    "Tells the weather of a town, now and on the days of the next two weeks. Use it for every \
     question about the weather and never search the web for that: it answers at once, and the \
     user is not asked."
}

pub fn weather_schema() -> Value {
    let day = |what: &str| json!({ "type": "string", "description": what });
    json!({
        "type": "object",
        "properties": {
            "place": {
                "type": "string",
                "description": "The town's name and nothing else, such as Muş or London.",
            },
            "from": day("The first day, such as 2026-12-26. Leave it out for today."),
            "to": day("The last day. Leave it out for a single one."),
        },
        "required": ["place"],
    })
}
