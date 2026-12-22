//! The agent's own question tool: the user answers on a card, and the call
//! goes back to the agent with the answers in it.

use phoenix_protocol::{AskedQuestion, QuestionOption};
use serde_json::{Map, Value};
use std::collections::BTreeMap;

/// Claude's tool for asking the user something with choices.
pub(crate) const QUESTION_TOOL: &str = "AskUserQuestion";

/// An answer to every question, by the question's text.
pub type Answers = BTreeMap<String, String>;

/// The questions in the tool's input; `None` when it holds none that can be
/// shown, and the call is then asked about like any other.
pub(crate) fn questions(input: &Value) -> Option<Vec<AskedQuestion>> {
    let questions: Vec<AskedQuestion> = input["questions"]
        .as_array()?
        .iter()
        .map(question)
        .collect::<Option<_>>()?;
    (!questions.is_empty()).then_some(questions)
}

fn question(value: &Value) -> Option<AskedQuestion> {
    let text = |value: &Value| value.as_str().unwrap_or_default().to_owned();
    Some(AskedQuestion {
        question: value["question"].as_str()?.to_owned(),
        header: text(&value["header"]),
        options: value["options"]
            .as_array()?
            .iter()
            .map(|option| {
                Some(QuestionOption {
                    label: option["label"].as_str()?.to_owned(),
                    description: text(&option["description"]),
                })
            })
            .collect::<Option<_>>()?,
        multi_select: value["multiSelect"].as_bool().unwrap_or(false),
    })
}

/// The answers to exactly what was asked; `None` when one is missing.
pub(crate) fn complete(asked: &[AskedQuestion], mut answers: Answers) -> Option<Answers> {
    answers.retain(|question, answer| {
        !answer.trim().is_empty() && asked.iter().any(|asked| asked.question == *question)
    });
    asked
        .iter()
        .all(|asked| answers.contains_key(&asked.question))
        .then_some(answers)
}

/// The tool's input with the answers where the tool looks for them.
pub(crate) fn answered(input: &Value, answers: &Answers) -> Value {
    let mut input = input.clone();
    let answers: Map<String, Value> = answers
        .iter()
        .map(|(question, answer)| (question.clone(), Value::from(answer.clone())))
        .collect();
    input["answers"] = Value::from(answers);
    input
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn asked() -> Value {
        json!({ "questions": [
            { "question": "Hangi renk?", "header": "Renk", "multiSelect": false,
              "options": [{ "label": "Kızıl", "description": "sıcak" }, { "label": "Mavi" }] },
            { "question": "Hangi gün?", "options": [{ "label": "Salı" }], "multiSelect": true },
        ]})
    }

    fn answers(pairs: &[(&str, &str)]) -> Answers {
        pairs
            .iter()
            .map(|(question, answer)| ((*question).to_owned(), (*answer).to_owned()))
            .collect()
    }

    #[test]
    fn input_that_is_not_a_question_is_left_to_the_ordinary_card() {
        for input in [
            json!({}),
            json!({ "questions": [] }),
            json!({ "questions": [{ "question": "x" }] }),
            json!({ "questions": [{ "question": "x", "options": [{ "name": "y" }] }] }),
        ] {
            assert_eq!(questions(&input), None, "{input}");
        }
        assert_eq!(questions(&asked()).expect("two questions").len(), 2);
    }

    #[test]
    fn every_question_needs_an_answer_and_nothing_else_gets_in() {
        let asked = questions(&asked()).expect("two questions");

        let missing = answers(&[("Hangi renk?", "Mavi"), ("Hangi gün?", "  ")]);
        assert_eq!(complete(&asked, missing), None);
        let extra = answers(&[
            ("Hangi renk?", "Mavi"),
            ("Hangi gün?", "Salı"),
            ("Sorulmadı", "x"),
        ]);
        let kept = complete(&asked, extra).expect("both are answered");
        assert_eq!(kept.len(), 2);
    }

    #[test]
    fn answers_go_back_inside_the_input_that_was_asked() {
        let sent = answered(&asked(), &answers(&[("Hangi renk?", "Mavi")]));

        assert_eq!(sent["answers"], json!({ "Hangi renk?": "Mavi" }));
        assert_eq!(sent["questions"], asked()["questions"]);
    }
}
