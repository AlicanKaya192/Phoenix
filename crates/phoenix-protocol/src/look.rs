//! The settings an agent may propose to change, all of them about how the
//! window looks, and the draft it proposes them in.
//!
//! This is a list of what is open, not of what is closed: a setting that is
//! not here, a new one too, stays out of every draft until someone adds it.
//! The window keeps these settings itself and applies them; a value that
//! does not fit cannot even be read into these types.

use serde::de::Error;
use serde::{Deserialize, Deserializer, Serialize};
use serde_json::{Value, json};
use std::sync::LazyLock;
use ts_rs::TS;

/// The tool an agent proposes them with.
pub const PROPOSE_SETTINGS_TOOL: &str = "propose_settings";
/// A draft with more rows is refused, and the agent is told so.
pub const MOST_DRAFT_ROWS: usize = 12;

/// The text sizes the window's own slider offers, in percent of the design's.
pub const SMALLEST_TEXT: u8 = 80;
pub const LARGEST_TEXT: u8 = 130;
pub const TEXT_STEP: u8 = 5;

/// A setting of the look with a value it can have.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "setting", content = "value", rename_all = "snake_case")]
#[ts(export)]
pub enum LookChoice {
    Theme(LookTheme),
    TextSize(TextSize),
    Density(LookDensity),
    CodeFont(LookFont),
    SmoothTransitions(bool),
    EmberGlow(bool),
    ReducedMotion(bool),
    /// Whether a picture shows through the window. How much of it does is set
    /// on the page that measures how well the text over it reads.
    Glass(bool),
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum LookTheme {
    Phoenix,
    Dark,
    Light,
    /// Dark or light, as the computer is.
    System,
}

/// In percent of the design's size; always one the window offers.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct TextSize(u8);

impl<'de> Deserialize<'de> for TextSize {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let percent = u8::deserialize(deserializer)?;
        let is_offered =
            (SMALLEST_TEXT..=LARGEST_TEXT).contains(&percent) && percent.is_multiple_of(TEXT_STEP);
        if !is_offered {
            return Err(D::Error::custom("no text size the window offers"));
        }
        Ok(Self(percent))
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum LookDensity {
    Airy,
    Balanced,
    Compact,
}

/// The font for code.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum LookFont {
    JetbrainsMono,
    /// Whatever the computer uses.
    System,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum LookSetting {
    Theme,
    TextSize,
    Density,
    CodeFont,
    SmoothTransitions,
    EmberGlow,
    ReducedMotion,
    Glass,
}

impl LookSetting {
    pub const ALL: [Self; 8] = [
        Self::Theme,
        Self::TextSize,
        Self::Density,
        Self::CodeFont,
        Self::SmoothTransitions,
        Self::EmberGlow,
        Self::ReducedMotion,
        Self::Glass,
    ];

    /// The setting with exactly this name; one that only looks alike has none.
    pub fn named(name: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|setting| setting.name() == name)
    }

    pub fn name(self) -> &'static str {
        match self {
            Self::Theme => "theme",
            Self::TextSize => "text_size",
            Self::Density => "density",
            Self::CodeFont => "code_font",
            Self::SmoothTransitions => "smooth_transitions",
            Self::EmberGlow => "ember_glow",
            Self::ReducedMotion => "reduced_motion",
            Self::Glass => "glass",
        }
    }

    /// The values it can have, for the agent.
    pub fn values(self) -> String {
        match self {
            Self::Theme => "phoenix, dark, light or system".to_owned(),
            Self::TextSize => format!(
                "a percentage from {SMALLEST_TEXT} to {LARGEST_TEXT} in steps of {TEXT_STEP}, \
                 where 100 is the usual size"
            ),
            Self::Density => "airy, balanced or compact".to_owned(),
            Self::CodeFont => "jetbrains_mono or system".to_owned(),
            Self::SmoothTransitions | Self::EmberGlow | Self::ReducedMotion | Self::Glass => {
                "true or false".to_owned()
            }
        }
    }

    /// This setting with `value`, which an agent may also write as text;
    /// `None` when the setting cannot have it.
    pub fn with(self, value: &Value) -> Option<LookChoice> {
        let read =
            |value: &Value| serde_json::from_value(json!({ "setting": self, "value": value })).ok();
        read(value).or_else(|| read(&serde_json::from_str(value.as_str()?).ok()?))
    }
}

impl LookChoice {
    pub fn setting(self) -> LookSetting {
        match self {
            Self::Theme(_) => LookSetting::Theme,
            Self::TextSize(_) => LookSetting::TextSize,
            Self::Density(_) => LookSetting::Density,
            Self::CodeFont(_) => LookSetting::CodeFont,
            Self::SmoothTransitions(_) => LookSetting::SmoothTransitions,
            Self::EmberGlow(_) => LookSetting::EmberGlow,
            Self::ReducedMotion(_) => LookSetting::ReducedMotion,
            Self::Glass(_) => LookSetting::Glass,
        }
    }
}

/// Settings no draft can change that Phoenix knows by name, so that the card
/// can call them by theirs and lead to their page.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum LockedArea {
    PermissionCards,
    PolicyFile,
    Hooks,
    McpServers,
    Routines,
    Vault,
    Accounts,
    Sounds,
    Language,
}

impl LockedArea {
    pub const ALL: [Self; 9] = [
        Self::PermissionCards,
        Self::PolicyFile,
        Self::Hooks,
        Self::McpServers,
        Self::Routines,
        Self::Vault,
        Self::Accounts,
        Self::Sounds,
        Self::Language,
    ];

    pub fn named(name: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|area| area.name() == name)
    }

    pub fn name(self) -> &'static str {
        match self {
            Self::PermissionCards => "permission_cards",
            Self::PolicyFile => "policy_file",
            Self::Hooks => "hooks",
            Self::McpServers => "mcp_servers",
            Self::Routines => "routines",
            Self::Vault => "vault",
            Self::Accounts => "accounts",
            Self::Sounds => "sounds",
            Self::Language => "language",
        }
    }
}

/// One row of a draft, as its card shows it. What the setting is now is not
/// in it: only the window knows, and it changes while the card is open.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum DraftRow {
    /// Saved with the draft; no other row is.
    Change { to: LookChoice },
    /// No draft can change it.
    Locked {
        /// `None` for a name Phoenix does not know.
        area: Option<LockedArea>,
        /// The agent's words, on one line and cut short.
        name: String,
        value: String,
    },
    /// The setting cannot have the value.
    Unfit { setting: LookSetting, value: String },
}

/// What the user does with a draft.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum DraftAnswer {
    /// Take its changes over. `before` is what each of them is now.
    Save {
        before: Vec<LookChoice>,
    },
    Dismiss,
    /// Bring back what there was before a saved draft.
    Undo,
}

/// What became of a draft.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum DraftOutcome {
    Saved { before: Vec<LookChoice> },
    Dismissed,
    Undone,
}

/// What the tool is for, as the agent reads it.
pub fn propose_settings_description() -> &'static str {
    static DESCRIPTION: LazyLock<String> = LazyLock::new(|| {
        let settings: Vec<String> = LookSetting::ALL
            .iter()
            .map(|setting| format!("{} ({})", setting.name(), setting.values()))
            .collect();
        let locked: Vec<&str> = LockedArea::ALL.iter().map(|area| area.name()).collect();
        format!(
            "Shows the user a draft of changes to how Phoenix's own window looks, such as when \
             they want larger text. It changes nothing: they see each change beside what is set \
             now and save the draft or not, and you do not hear which. A new draft takes the \
             place of one that is still open. These settings can be changed: {}. No other setting \
             can: a row with one is shown as locked, so that the user sees they have to change it \
             themselves. Name those {} where one fits.",
            settings.join("; "),
            locked.join(", "),
        )
    });
    &DESCRIPTION
}

/// Only the plainest words of JSON Schema: a CLI that does not know one may
/// refuse the tool. The core holds to the limits.
pub fn propose_settings_schema() -> Value {
    json!({
        "type": "object",
        "properties": {
            "settings": {
                "type": "array",
                "description": format!(
                    "Every change of the draft, {MOST_DRAFT_ROWS} at most and each setting once."
                ),
                "items": {
                    "type": "object",
                    "properties": {
                        "setting": { "type": "string", "description": "The setting's name." },
                        "value": {
                            "type": "string",
                            "description": "What to set it to, such as dark, 110 or true.",
                        },
                    },
                    "required": ["setting", "value"],
                },
            },
        },
        "required": ["settings"],
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Written out: whoever opens another setting to agents has to say so
    /// here too.
    #[test]
    fn open_settings_are_these_and_no_others() {
        let names = LookSetting::ALL.map(LookSetting::name);

        assert_eq!(
            names,
            [
                "theme",
                "text_size",
                "density",
                "code_font",
                "smooth_transitions",
                "ember_glow",
                "reduced_motion",
                "glass",
            ]
        );
    }

    #[test]
    fn name_reads_the_same_everywhere() {
        for setting in LookSetting::ALL {
            assert_eq!(json!(setting), setting.name());
            assert_eq!(LookSetting::named(setting.name()), Some(setting));
            assert_eq!(LockedArea::named(setting.name()), None);
        }
        for area in LockedArea::ALL {
            assert_eq!(json!(area), area.name());
        }
    }

    #[test]
    fn text_size_is_one_the_window_offers() {
        let sizes: Vec<u8> = (0..=u8::MAX)
            .filter(|percent| LookSetting::TextSize.with(&json!(percent)).is_some())
            .collect();

        assert_eq!(sizes, [80, 85, 90, 95, 100, 105, 110, 115, 120, 125, 130]);
        for value in [
            json!(-100),
            json!(356),
            json!(110.5),
            json!("110%"),
            json!("büyük"),
            json!(null),
            json!([110]),
            json!({ "percent": 110 }),
        ] {
            assert_eq!(LookSetting::TextSize.with(&value), None, "{value}");
        }
    }

    #[test]
    fn value_may_be_written_as_text() {
        assert_eq!(
            LookSetting::TextSize.with(&json!("110")),
            LookSetting::TextSize.with(&json!(110))
        );
        assert_eq!(
            LookSetting::Glass.with(&json!("true")),
            Some(LookChoice::Glass(true))
        );
        assert_eq!(
            LookSetting::Theme.with(&json!("dark")),
            Some(LookChoice::Theme(LookTheme::Dark))
        );
        assert_eq!(LookSetting::Glass.with(&json!("yes")), None);
        assert_eq!(LookSetting::Theme.with(&json!("Dark")), None);
        assert_eq!(LookSetting::Theme.with(&json!("")), None);
    }

    #[test]
    fn choice_belongs_to_the_setting_it_was_read_for() {
        for setting in LookSetting::ALL {
            let values = [json!("system"), json!("compact"), json!(110), json!(true)];
            let choices: Vec<LookChoice> = values
                .iter()
                .filter_map(|value| setting.with(value))
                .collect();
            assert!(!choices.is_empty(), "{setting:?}");
            assert!(choices.iter().all(|choice| choice.setting() == setting));
        }
    }

    #[test]
    fn description_names_every_setting_with_its_values() {
        let description = propose_settings_description();
        for setting in LookSetting::ALL {
            assert!(description.contains(&format!("{} ({})", setting.name(), setting.values())));
        }
    }
}
