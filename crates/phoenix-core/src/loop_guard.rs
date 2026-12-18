//! Notices an agent calling the same tool with the same input over and over.

use serde_json::Value;
use std::collections::HashMap;

/// The repetition that earns a warning.
pub const WARN_AT: u32 = 3;
/// The repetition at which the user is asked whether to stop.
pub const SUGGEST_STOP_AT: u32 = 20;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Repetition {
    pub count: u32,
    pub stop_suggested: bool,
}

#[derive(Default)]
pub struct LoopGuard {
    calls: HashMap<(String, String), u32>,
}

impl LoopGuard {
    /// Counts one tool call; reports it when it reaches a threshold.
    pub fn observe(&mut self, tool: &str, input: &Value) -> Option<Repetition> {
        let count = self
            .calls
            .entry((tool.to_owned(), input.to_string()))
            .or_insert(0);
        *count += 1;
        matches!(*count, WARN_AT | SUGGEST_STOP_AT).then_some(Repetition {
            count: *count,
            stop_suggested: *count == SUGGEST_STOP_AT,
        })
    }

    /// A new user message starts a new count.
    pub fn reset(&mut self) {
        self.calls.clear();
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn third_and_twentieth_identical_call_are_reported() {
        let mut guard = LoopGuard::default();
        let input = json!({ "command": "cargo test" });

        let reports: Vec<(u32, Option<Repetition>)> = (1..=21)
            .map(|call| (call, guard.observe("Bash", &input)))
            .collect();

        for (call, report) in reports {
            let expected = match call {
                3 => Some(Repetition {
                    count: 3,
                    stop_suggested: false,
                }),
                20 => Some(Repetition {
                    count: 20,
                    stop_suggested: true,
                }),
                _ => None,
            };
            assert_eq!(report, expected, "call {call}");
        }
    }

    #[test]
    fn different_input_or_tool_is_counted_separately() {
        let mut guard = LoopGuard::default();
        for _ in 0..2 {
            assert_eq!(guard.observe("Bash", &json!({ "command": "ls" })), None);
            assert_eq!(guard.observe("Bash", &json!({ "command": "pwd" })), None);
            assert_eq!(guard.observe("Read", &json!({ "command": "ls" })), None);
        }
    }

    #[test]
    fn reset_starts_the_count_again() {
        let mut guard = LoopGuard::default();
        let input = json!({ "command": "cargo test" });
        guard.observe("Bash", &input);
        guard.observe("Bash", &input);
        guard.reset();
        assert_eq!(guard.observe("Bash", &input), None);
    }
}
