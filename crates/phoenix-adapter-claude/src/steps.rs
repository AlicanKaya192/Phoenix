//! The list of steps Claude keeps of its work: one tool makes a step, another
//! says how far it is. What the user sees is the list, not the calls.

use crate::translate::result_text;
use phoenix_protocol::{EventKind, ProgressStep, StepState};
use serde_json::Value;
use std::collections::HashMap;

/// Without it the CLI gives these tools only to older models (2.1.332).
pub(crate) const ENABLED: (&str, &str) = ("CLAUDE_CODE_ENABLE_TODO_TOOLS", "1");
const CREATE: &str = "TaskCreate";
const UPDATE: &str = "TaskUpdate";
/// They only read the list.
const READS: &[&str] = &["TaskGet", "TaskList"];

#[derive(Debug, Default)]
pub(crate) struct Steps {
    /// With the number the CLI gave each.
    steps: Vec<(String, ProgressStep)>,
    /// By the call: the step it makes, or `None` when its answer tells
    /// nothing new.
    calls: HashMap<String, Option<String>>,
}

impl Steps {
    /// `None` when the block is about something else; else what became of the
    /// list, if anything did.
    pub fn take(&mut self, block: &Value) -> Option<Option<EventKind>> {
        match block["type"].as_str()? {
            "tool_use" => self.called(block),
            "tool_result" => self.answered(block),
            _ => None,
        }
    }

    fn called(&mut self, call: &Value) -> Option<Option<EventKind>> {
        let (id, input) = (call["id"].as_str()?, &call["input"]);
        let made = match call["name"].as_str()? {
            CREATE => Some(input["subject"].as_str()?.to_owned()),
            UPDATE => None,
            name if READS.contains(&name) => None,
            _ => return None,
        };
        let changed = call["name"] == UPDATE && self.change(input);
        self.calls.insert(id.to_owned(), made);
        Some(changed.then(|| self.told()).flatten())
    }

    fn answered(&mut self, answer: &Value) -> Option<Option<EventKind>> {
        let made = self.calls.remove(answer["tool_use_id"].as_str()?)?;
        // "Task #1 created successfully: …"
        let said = result_text(&answer["content"]);
        let number = said
            .strip_prefix("Task #")
            .and_then(|rest| rest.split_whitespace().next());
        let (Some(text), Some(number)) = (made, number) else {
            return Some(None);
        };
        // The list before this one is through.
        if self.steps.iter().all(|(_, it)| it.state == StepState::Done) {
            self.steps.clear();
        }
        let step = ProgressStep {
            text,
            state: StepState::Pending,
        };
        self.steps.push((number.to_owned(), step));
        Some(self.told())
    }

    /// Whether anything is another way now.
    fn change(&mut self, input: &Value) -> bool {
        let at = |(number, _): &(String, ProgressStep)| input["taskId"] == number.as_str();
        let Some(at) = self.steps.iter().position(at) else {
            return false;
        };
        let state = match input["status"].as_str() {
            Some("deleted") => {
                self.steps.remove(at);
                return true;
            }
            Some("pending") => Some(StepState::Pending),
            Some("in_progress") => Some(StepState::Running),
            Some("completed") => Some(StepState::Done),
            _ => None,
        };
        let step = &mut self.steps[at].1;
        let before = step.clone();
        step.state = state.unwrap_or(step.state);
        if let Some(text) = input["subject"].as_str() {
            text.clone_into(&mut step.text);
        }
        *step != before
    }

    fn told(&self) -> Option<EventKind> {
        EventKind::progress(self.steps.iter().map(|(_, step)| step.clone()).collect())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn call(id: &str, name: &str, input: Value) -> Value {
        json!({ "type": "tool_use", "id": id, "name": name, "input": input })
    }

    fn answer(id: &str, text: &str) -> Value {
        json!({ "type": "tool_result", "tool_use_id": id, "content": text })
    }

    fn make(steps: &mut Steps, number: u32, text: &str) -> Option<EventKind> {
        let id = format!("c{number}");
        let called = steps.take(&call(&id, CREATE, json!({ "subject": text })));
        assert_eq!(called, Some(None), "it is there only once the CLI says so");
        let said = format!("Task #{number} created successfully: {text}");
        steps.take(&answer(&id, &said)).expect("it is of the list")
    }

    fn update(steps: &mut Steps, input: Value) -> Option<EventKind> {
        let told = steps.take(&call("u", UPDATE, input));
        assert_eq!(
            steps.take(&answer("u", "Updated task #1 status")),
            Some(None)
        );
        told.expect("it is of the list")
    }

    fn list(told: Option<EventKind>) -> Vec<(String, StepState)> {
        let Some(EventKind::ProgressUpdated { steps, .. }) = told else {
            panic!("the list was to be told");
        };
        (steps.into_iter())
            .map(|step| (step.text, step.state))
            .collect()
    }

    /// As the CLI wrote them (2.1.332).
    #[test]
    fn steps_are_made_and_go_on_as_the_cli_says() {
        let (walls, roof) = ("Duvarlar".to_owned(), "Çatı".to_owned());
        let mut steps = Steps::default();
        make(&mut steps, 1, "Duvarlar");
        let told = make(&mut steps, 2, "Çatı");
        let both = [
            (walls.clone(), StepState::Pending),
            (roof.clone(), StepState::Pending),
        ];
        assert_eq!(list(told), both);

        let told = update(
            &mut steps,
            json!({ "taskId": "1", "status": "in_progress" }),
        );
        assert_eq!(list(told)[0], (walls, StepState::Running));
        let again = json!({ "taskId": "1", "status": "in_progress" });
        assert_eq!(update(&mut steps, again), None, "nothing changed");
        let told = update(&mut steps, json!({ "taskId": "1", "status": "deleted" }));
        assert_eq!(list(told), [(roof, StepState::Pending)]);

        update(&mut steps, json!({ "taskId": "2", "status": "completed" }));
        let told = make(&mut steps, 3, "Güneş");
        let sun = [("Güneş".to_owned(), StepState::Pending)];
        assert_eq!(list(told), sun, "the list before is through");
    }

    #[test]
    fn other_tools_and_what_is_not_understood_change_nothing() {
        let mut steps = Steps::default();
        assert_eq!(steps.take(&call("a", "Bash", json!({}))), None);
        assert_eq!(steps.take(&answer("a", "Task #9 created")), None);
        let unknown = json!({ "taskId": "7", "status": "completed" });
        assert_eq!(update(&mut steps, unknown), None);
        steps.take(&call("b", CREATE, json!({ "subject": "Kapı" })));
        assert_eq!(
            steps.take(&answer("b", "It could not be made.")),
            Some(None)
        );
        assert_eq!(steps.take(&call("c", "TaskList", json!({}))), Some(None));
    }
}
