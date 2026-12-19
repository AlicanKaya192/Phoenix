//! Which `codex` versions this adapter will drive.

use phoenix_protocol::AgentState;
use std::fmt;

/// The version whose app-server conversation was recorded for the cassettes.
pub const MINIMUM_SUPPORTED: CliVersion = CliVersion::new(0, 179, 0);
/// The newest version the adapter has been tested against.
pub const NEWEST_KNOWN: CliVersion = CliVersion::new(0, 179, 0);
/// The first word of `codex --version`.
const PROGRAM_LABEL: &str = "codex-cli";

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

    /// Reads the output of `codex --version`, e.g. `codex-cli 0.179.0`.
    pub fn parse(output: &str) -> Option<Self> {
        let mut words = output.split_whitespace();
        if words.next()? != PROGRAM_LABEL {
            return None;
        }
        let number = words.next()?;
        if words.next().is_some() {
            return None;
        }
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
            CliVersion::parse("codex-cli 0.179.0\n"),
            Some(MINIMUM_SUPPORTED)
        );
        assert_eq!(
            CliVersion::parse("codex-cli 1.0.2"),
            Some(CliVersion::new(1, 0, 2))
        );
    }

    #[test]
    fn text_that_is_not_a_version_is_rejected() {
        for output in [
            "",
            "codex-cli",
            "0.179.0",
            "codex 0.179.0",
            "codex-cli 0.179",
            "codex-cli 0.179.x",
            "codex-cli 0.179.0.1",
            "codex-cli 0.179.0 extra",
        ] {
            assert_eq!(CliVersion::parse(output), None, "{output:?}");
        }
    }

    #[test]
    fn older_than_the_first_supported_version_is_refused() {
        assert_eq!(
            CliVersion::new(0, 178, 9).gate(),
            AgentState::VersionUnsupported {
                installed: "0.178.9".to_owned(),
                minimum: "0.179.0".to_owned(),
            }
        );
    }

    #[test]
    fn newer_than_the_tested_version_is_allowed_with_a_warning() {
        assert_eq!(
            CliVersion::new(0, 180, 0).gate(),
            AgentState::VersionUntested {
                installed: "0.180.0".to_owned(),
                newest_known: "0.179.0".to_owned(),
            }
        );
    }

    #[test]
    fn tested_version_is_ready() {
        assert_eq!(MINIMUM_SUPPORTED.gate(), AgentState::Ready);
    }
}
