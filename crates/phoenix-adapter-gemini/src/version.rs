//! Which `gemini` versions this adapter will drive.

use phoenix_protocol::AgentState;
use std::fmt;

/// The version whose gate was measured; an older one may know no
/// `--admin-policy` or order the policies differently.
pub const MINIMUM_SUPPORTED: CliVersion = CliVersion::new(0, 74, 1);
/// The newest version the adapter has been tested against.
pub const NEWEST_KNOWN: CliVersion = CliVersion::new(0, 74, 1);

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

    /// Reads the output of `gemini --version`, e.g. `0.74.1`. A preview or
    /// a nightly counts as the version it leads to.
    pub fn parse(output: &str) -> Option<Self> {
        let number = output.trim();
        let number = number.split_once('-').map_or(number, |(number, _)| number);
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
    fn version_of_the_cli_is_parsed() {
        for output in [
            "0.74.1\n",
            "0.74.1-preview.1",
            "0.74.1-nightly.20261218.gd2cc",
        ] {
            assert_eq!(CliVersion::parse(output), Some(MINIMUM_SUPPORTED));
        }
    }

    #[test]
    fn text_that_is_not_a_version_is_rejected() {
        for output in [
            "",
            "gemini 0.74.1",
            "0.74",
            "0.74.x",
            "0.74.1.2",
            "0.74.1 extra",
        ] {
            assert_eq!(CliVersion::parse(output), None, "{output:?}");
        }
    }

    #[test]
    fn older_is_refused_and_newer_is_warned_about() {
        assert_eq!(MINIMUM_SUPPORTED.gate(), AgentState::Ready);
        assert!(matches!(
            CliVersion::new(0, 74, 0).gate(),
            AgentState::VersionUnsupported { .. }
        ));
        assert!(matches!(
            CliVersion::new(0, 75, 0).gate(),
            AgentState::VersionUntested { .. }
        ));
    }
}
