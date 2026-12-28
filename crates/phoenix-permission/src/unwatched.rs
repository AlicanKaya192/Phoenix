//! What a run that nobody watches may do: what the rules of its routine name,
//! and nothing else.

use crate::rule::{CommandRule, RuleError};
use phoenix_protocol::{RoutineRule, RuleDecision};

/// The rules of one routine. Without any, every call waits for the user.
#[derive(Debug, Clone, Default)]
pub struct UnwatchedRules {
    pub(crate) commands: Vec<CommandRule>,
    pub(crate) any_command: bool,
    pub(crate) read_files: bool,
    pub(crate) change_files: bool,
    pub(crate) use_web: bool,
    pub(crate) refuses_unnamed: bool,
    pub(crate) beyond_rules: bool,
}

impl UnwatchedRules {
    /// One rule that is not valid refuses them all.
    pub fn new(rules: &[RoutineRule]) -> Result<Self, RuleError> {
        let mut read = Self::default();
        for rule in rules {
            match rule {
                RoutineRule::Command { pattern, decision } => {
                    read.commands.push(CommandRule::new(pattern, *decision)?);
                }
                RoutineRule::AnyCommand => read.any_command = true,
                RoutineRule::ReadFiles => read.read_files = true,
                RoutineRule::ChangeFiles => read.change_files = true,
                RoutineRule::UseWeb => read.use_web = true,
            }
        }
        Ok(read)
    }

    /// What they do not name is refused instead of asked about.
    #[must_use]
    pub fn refusing_the_unnamed(self, on: bool) -> Self {
        Self {
            refuses_unnamed: on,
            ..self
        }
    }

    /// What the user lets every agent do unasked goes through beside them.
    #[must_use]
    pub fn beside_the_usual(self, on: bool) -> Self {
        Self {
            beyond_rules: on,
            ..self
        }
    }

    /// Whether the user wrote that they want to be asked about the command.
    pub(crate) fn ask_about(&self, command: &str) -> bool {
        self.commands
            .iter()
            .any(|rule| rule.decision() == RuleDecision::Ask && rule.covers(command))
    }

    /// Whether they let nothing through.
    pub fn open_nothing(&self) -> bool {
        let opens_a_kind = self.any_command || self.read_files || self.change_files || self.use_web;
        !opens_a_kind && self.allowing().next().is_none()
    }

    pub(crate) fn allow(&self, command: &str) -> bool {
        self.any_command || self.allowing().any(|rule| rule.covers(command))
    }

    fn allowing(&self) -> impl Iterator<Item = &CommandRule> {
        self.commands
            .iter()
            .filter(|rule| rule.decision() == RuleDecision::Allow)
    }
}
