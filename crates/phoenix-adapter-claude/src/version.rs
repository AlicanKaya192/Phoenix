//! Which `claude` versions this adapter will drive.

use phoenix_protocol::AgentState;
use std::fmt;

/// The version whose stream was recorded for the cassettes.
pub const MINIMUM_SUPPORTED: CliVersion = CliVersion::new(2, 1, 332);
/// The newest version the adapter has been tested against.
pub const NEWEST_KNOWN: CliVersion = CliVersion::new(2, 1, 332);

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub struct CliVersion {
    major: u32,
    minor: u32,
    patch: u32,
}

impl CliVersion {
    pub const fn new(major: u32, minor: u32, patch: u32) -> Self {
        Self {
            major,
            minor,
            patch,
        }
    }

    /// Reads the output of `claude --version`, e.g. `2.1.332 (Claude Code)`.
    pub fn parse(output: &str) -> Option<Self> {
        let number = output.split_whitespace().next()?;
        let mut parts = number.split('.').map(str::parse::<u32>);
        let version = Self::new(
            parts.next()?.ok()?,
            parts.next()?.ok()?,
            parts.next()?.ok()?,
        );
        parts.next().is_none().then_some(version)
    }

    /// Whether a session may start on this version, as an agent state:
    /// too old is refused, newer than tested is driven with a warning.
    pub fn gate(self) -> AgentState {
        if self < MINIMUM_SUPPORTED {
            AgentState::VersionUnsupported {
                installed: self.to_string(),
                minimum: MINIMUM_SUPPORTED.to_string(),
            }
        } else if self > NEWEST_KNOWN {
            AgentState::VersionUntested {
                installed: self.to_string(),
                newest_known: NEWEST_KNOWN.to_string(),
            }
        } else {
            AgentState::Ready
        }
    }
}

impl fmt::Display for CliVersion {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(formatter, "{}.{}.{}", self.major, self.minor, self.patch)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn version_line_of_the_cli_is_parsed() {
        assert_eq!(
            CliVersion::parse("2.1.332 (Claude Code)\n"),
            Some(MINIMUM_SUPPORTED)
        );
        assert_eq!(CliVersion::parse("10.0.1"), Some(CliVersion::new(10, 0, 1)));
    }

    #[test]
    fn text_that_is_not_a_version_is_rejected() {
        for output in ["", "claude", "2.1", "2.1.x", "2.1.3.4", "v2.1.3"] {
            assert_eq!(CliVersion::parse(output), None, "{output:?}");
        }
    }

    #[test]
    fn older_than_the_first_supported_version_is_refused() {
        let state = CliVersion::new(2, 0, 9).gate();
        assert_eq!(
            state,
            AgentState::VersionUnsupported {
                installed: "2.0.9".to_owned(),
                minimum: "2.1.332".to_owned(),
            }
        );
    }

    #[test]
    fn newer_than_the_tested_version_is_allowed_with_a_warning() {
        let state = CliVersion::new(2, 2, 0).gate();
        assert_eq!(
            state,
            AgentState::VersionUntested {
                installed: "2.2.0".to_owned(),
                newest_known: "2.1.332".to_owned(),
            }
        );
    }

    #[test]
    fn tested_version_is_ready() {
        assert_eq!(MINIMUM_SUPPORTED.gate(), AgentState::Ready);
    }
}
