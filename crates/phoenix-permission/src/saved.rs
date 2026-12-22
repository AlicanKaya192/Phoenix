//! What "yes, and don't ask in this project for 24 hours" keeps.

use crate::grants::SessionGrant;
use crate::policy::SHELL_TOOLS;
use crate::rule::RuleError;

/// Ends a pattern that stands for every command of one program.
const ANY_ARGUMENTS: &str = " *";

/// A kept answer: the commands of one shell tool that match its pattern.
/// It opens no more than the same answer for the session would.
#[derive(Debug, Clone)]
pub struct SavedGrant {
    tool: String,
    grant: SessionGrant,
}

impl SavedGrant {
    /// Reads a pattern back. One that would stand for every command, or for
    /// a program that runs whatever it is handed, is refused.
    pub fn new(tool: &str, pattern: &str) -> Result<Self, RuleError> {
        if !SHELL_TOOLS.contains(&tool) {
            return Err(RuleError::NotAShellCommand);
        }
        let pattern = pattern.trim();
        if pattern.is_empty() {
            return Err(RuleError::Empty);
        }
        let grant = match pattern.strip_suffix(ANY_ARGUMENTS) {
            Some(program) => SessionGrant::program(program).ok_or(RuleError::AllowsEverything)?,
            None if pattern.contains('*') => return Err(RuleError::AllowsEverything),
            None => SessionGrant::exact(pattern).ok_or(RuleError::NotOneCommand)?,
        };
        Ok(Self {
            tool: tool.to_owned(),
            grant,
        })
    }

    /// The pattern that keeps `grant`. A command with a `*` of its own has
    /// none: written down, it could not be told from a wider pattern.
    pub(crate) fn pattern_of(grant: &SessionGrant) -> Option<String> {
        match grant {
            SessionGrant::Program { name, .. } => Some(format!("{name}{ANY_ARGUMENTS}")),
            SessionGrant::Command(command) if !command.contains('*') => Some(command.clone()),
            _ => None,
        }
    }

    pub(crate) fn covers(&self, tool: &str, command: &str) -> bool {
        self.tool == tool && self.grant.covers_command(command)
    }
}
