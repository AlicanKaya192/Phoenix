//! What the previewed page says of the element the user picked. The page may
//! say anything, so only what has the form of an element is taken, and it
//! goes to an agent as data.

use serde::{Deserialize, Serialize};

const LONGEST_ANSWER: usize = 8_192;
const LONGEST_NAME: usize = 100;
const LONGEST_TEXT: usize = 400;
const MOST_CLASSES: usize = 8;
const LARGEST_SIDE: u32 = 100_000;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Picked {
    #[serde(skip_serializing)]
    turn: u64,
    tag: String,
    id: String,
    classes: Vec<String>,
    /// What a person sees of it, cut.
    text: String,
    width: u32,
    height: u32,
}

impl Picked {
    /// The element in what the web view gave back for the question of `turn`.
    pub fn read(answer: &str, turn: u64) -> Option<Self> {
        if answer.len() > LONGEST_ANSWER {
            return None;
        }
        // The web view writes the page's text as JSON once more.
        let told: String = serde_json::from_str(answer).ok()?;
        let picked: Self = serde_json::from_str(&told).ok()?;
        picked.has_form(turn).then_some(picked)
    }

    fn has_form(&self, turn: u64) -> bool {
        let is_name = |text: &str| {
            text.chars().count() <= LONGEST_NAME && !text.chars().any(|sign| sign.is_control())
        };
        let is_tag =
            self.tag
                .starts_with(|sign: char| sign.is_ascii_alphabetic())
                && self.tag.chars().all(|sign| {
                    sign.is_ascii_alphanumeric() || matches!(sign, '-' | '_' | '.' | ':')
                });
        self.turn == turn
            && is_tag
            && is_name(&self.tag)
            && is_name(&self.id)
            && self.classes.len() <= MOST_CLASSES
            && self.classes.iter().all(|class| is_name(class))
            && self.text.chars().count() <= LONGEST_TEXT
            && self.width <= LARGEST_SIDE
            && self.height <= LARGEST_SIDE
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{Value, json};

    fn element() -> Value {
        json!({
            "turn": 3, "tag": "button", "id": "", "classes": ["devam-et"],
            "text": "Kaldığın yerden\ndevam et", "width": 220, "height": 40,
        })
    }

    /// As the web view passes on what the page left.
    fn answer(element: &Value) -> String {
        json!(element.to_string()).to_string()
    }

    #[test]
    fn element_is_read_as_the_page_told_it() {
        let picked = Picked::read(&answer(&element()), 3).expect("an element");

        let mut told = element();
        told.as_object_mut().expect("fields").remove("turn");
        assert_eq!(json!(picked), told);
    }

    #[test]
    fn answer_without_the_form_of_an_element_is_none() {
        let with = |name: &str, value: Value| {
            let mut element = element();
            element[name] = value;
            answer(&element)
        };
        for (name, refused) in [
            ("nothing yet", "null".to_owned()),
            ("no JSON", "{".to_owned()),
            ("an object in place of the text", element().to_string()),
            ("of another question", with("turn", json!(2))),
            ("a field nobody asked for", with("onclick", json!("x"))),
            ("no tag", with("tag", json!(""))),
            ("markup in the tag", with("tag", json!("b><script"))),
            ("a long id", with("id", json!("a".repeat(101)))),
            ("a line break in a class", with("classes", json!(["a\nb"]))),
            ("too many classes", with("classes", json!(vec!["a"; 9]))),
            ("too much text", with("text", json!("a".repeat(401)))),
            ("no size", with("width", json!(-1))),
            ("a size no page has", with("height", json!(100_001))),
            (
                "an element with far too much around it",
                json!(format!("{}{}", element(), " ".repeat(9_000))).to_string(),
            ),
        ] {
            assert_eq!(Picked::read(&refused, 3), None, "{name}");
        }
    }
}
