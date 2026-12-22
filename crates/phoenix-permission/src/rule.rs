//! User-written command rules: a pattern with `*` wildcards and a decision.

use crate::command::{nests_commands, redirects, segments};
use phoenix_protocol::RuleDecision;
use regex::Regex;

#[derive(Debug, thiserror::Error, PartialEq, Eq)]
pub enum RuleError {
    #[error("a rule that allows every command cannot be saved")]
    AllowsEverything,
    #[error("a rule needs a command to match")]
    Empty,
    #[error("only an answer about a shell command can be kept")]
    NotAShellCommand,
    #[error("a kept rule names one program or one short command")]
    NotOneCommand,
}

/// One row of the command rule table, e.g. `git push *` → ask.
#[derive(Debug, Clone)]
pub struct CommandRule {
    pattern: String,
    decision: RuleDecision,
    anchored: Regex,
    anywhere: Regex,
}

impl CommandRule {
    pub fn new(pattern: &str, decision: RuleDecision) -> Result<Self, RuleError> {
        let pattern = pattern.split_whitespace().collect::<Vec<_>>().join(" ");
        if pattern.is_empty() {
            return Err(RuleError::Empty);
        }
        if decision == RuleDecision::Allow && pattern.chars().all(|c| c == '*' || c == ' ') {
            return Err(RuleError::AllowsEverything);
        }
        let body = pattern
            .split('*')
            .map(|literal| regex::escape(literal).replace(' ', r"\s+"))
            .collect::<Vec<_>>()
            .join(".*");
        Ok(Self {
            anchored: Regex::new(&format!("(?is)^{body}$")).expect("escaped pattern compiles"),
            anywhere: Regex::new(&format!(r"(?is)(^|\W){body}")).expect("escaped pattern compiles"),
            pattern,
            decision,
        })
    }

    pub fn pattern(&self) -> &str {
        &self.pattern
    }

    pub fn decision(&self) -> RuleDecision {
        self.decision
    }

    /// Whether the rule's pattern occurs anywhere in the command, even
    /// wrapped in another shell. Used for rules that restrict.
    pub(crate) fn appears_in(&self, command: &str) -> bool {
        self.anywhere.is_match(command)
    }

    /// Whether the rule covers the whole command: every chained part must
    /// match, and nothing may be nested where it cannot be seen or
    /// redirected into a file. Used for rules that allow.
    pub(crate) fn covers(&self, command: &str) -> bool {
        !nests_commands(command)
            && !redirects(command)
            && segments(command).all(|segment| self.anchored.is_match(segment))
            && segments(command).next().is_some()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rule(pattern: &str, decision: RuleDecision) -> CommandRule {
        CommandRule::new(pattern, decision).expect("rule is valid")
    }

    #[test]
    fn wildcard_matches_the_rest_of_the_command() {
        let push = rule("git push *", RuleDecision::Ask);
        assert!(push.covers("git push origin main"));
        assert!(push.covers("git  push   --tags"));
        assert!(!push.covers("git pull"));
        assert!(!push.covers("git push"));
    }

    #[test]
    fn allowing_rule_must_cover_every_chained_part() {
        let tests = rule("pytest *", RuleDecision::Allow);
        assert!(tests.covers("pytest tests/a.py && pytest tests/b.py"));
        assert!(!tests.covers("pytest tests/a.py && curl example.com"));
        assert!(!tests.covers("pytest $(cat hedef.txt)"));
        assert!(!tests.covers("pytest `cat hedef.txt`"));
    }

    #[test]
    fn restricting_rule_is_found_inside_wrappers_and_chains() {
        let push = rule("git push *", RuleDecision::Deny);
        assert!(push.appears_in("echo tamam && git push origin main"));
        assert!(push.appears_in("bash -c \"git push origin main\""));
        assert!(push.appears_in("GIT PUSH origin main"));
        assert!(!push.appears_in("git pull origin main"));
        assert!(!push.appears_in("legit pushing"));
    }

    #[test]
    fn rule_that_allows_everything_is_rejected() {
        for pattern in ["*", " * ", "* *"] {
            assert_eq!(
                CommandRule::new(pattern, RuleDecision::Allow).err(),
                Some(RuleError::AllowsEverything),
                "{pattern:?}"
            );
        }
        assert!(CommandRule::new("*", RuleDecision::Deny).is_ok());
        assert_eq!(
            CommandRule::new("  ", RuleDecision::Ask).err(),
            Some(RuleError::Empty)
        );
    }
}
