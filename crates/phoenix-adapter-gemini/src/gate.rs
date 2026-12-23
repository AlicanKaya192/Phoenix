//! What makes the CLI ask before every tool call.
//!
//! Measured with 0.74.1 against settings that allow everything: a policy
//! file given with `--admin-policy` stands above the user's own rules and
//! settings. A system settings file does not do it, since the CLI skips one
//! the user could write. The CLI leaves `--admin-policy` out when the
//! computer has policies of its administrator, so no session starts there.
//! MCP servers and extensions are left out: a server the user marked as
//! trusted is not asked about, whatever the policy says.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};

const POLICY: &str = r#"# Written by Phoenix at every start of the Gemini CLI.
[[rule]]
toolName = "*"
decision = "ask_user"
priority = 500

# What runs without a question of its own, or starts others that would.
[[rule]]
toolName = ["activate_skill", "ask_user", "enter_plan_mode", "exit_plan_mode", "get_internal_docs", "invoke_agent", "read_many_files", "save_memory"]
decision = "deny"
priority = 900
"#;
const POLICY_FILE: &str = "gemini-policy.toml";
const POLICY_SUFFIX: &str = "toml";
/// No server has this name, so none is started.
const NO_SERVER: &str = "phoenix-none";

#[derive(Debug, thiserror::Error)]
pub enum GateError {
    #[error("the policy of the Gemini CLI could not be written: {0}")]
    Unwritten(#[source] io::Error),
    /// The CLI would follow those and not Phoenix's.
    #[error("this computer has policies of its own for the Gemini CLI in {}", .0.display())]
    Managed(PathBuf),
}

/// Writes the policy into `folder`, which must be closed to agents, and
/// gives the arguments the CLI starts with.
pub(crate) fn arguments(folder: &Path, administered: &Path) -> Result<Vec<String>, GateError> {
    if holds_policies(administered) {
        return Err(GateError::Managed(administered.to_owned()));
    }
    let policy = folder.join(POLICY_FILE);
    fs::create_dir_all(folder)
        .and_then(|()| fs::write(&policy, POLICY))
        .map_err(GateError::Unwritten)?;
    Ok([
        "--acp",
        "--admin-policy",
        &policy.to_string_lossy(),
        "--approval-mode",
        "default",
        "--extensions",
        "none",
        "--allowed-mcp-server-names",
        NO_SERVER,
    ]
    .map(str::to_owned)
    .to_vec())
}

/// Where the CLI looks for the policies of the computer's administrator.
pub(crate) fn administered_policies() -> PathBuf {
    PathBuf::from(if cfg!(windows) {
        r"C:\ProgramData\gemini-cli\policies"
    } else if cfg!(target_os = "macos") {
        "/Library/Application Support/GeminiCli/policies"
    } else {
        "/etc/gemini-cli/policies"
    })
}

/// A folder that is there and cannot be read may hold some.
fn holds_policies(folder: &Path) -> bool {
    match fs::read_dir(folder) {
        Ok(entries) => entries.into_iter().any(|entry| {
            entry.map_or(true, |entry| {
                entry
                    .path()
                    .extension()
                    .is_some_and(|suffix| suffix.eq_ignore_ascii_case(POLICY_SUFFIX))
            })
        }),
        Err(error) => error.kind() != io::ErrorKind::NotFound,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_testkit::fresh_dir;

    fn folder() -> PathBuf {
        fresh_dir(
            &std::env::temp_dir().to_string_lossy(),
            "phoenix-gemini-gate",
        )
    }

    #[test]
    fn cli_is_told_to_ask_about_everything_and_to_start_nothing_of_its_own() {
        let folder = folder();

        let arguments = arguments(&folder, &folder.join("none")).expect("the gate is written");

        let policy = folder.join(POLICY_FILE);
        assert_eq!(fs::read_to_string(&policy).expect("a file"), POLICY);
        let value_of = |name: &str| {
            let at = arguments.iter().position(|it| it == name).expect(name);
            arguments[at + 1].as_str()
        };
        assert_eq!(value_of("--admin-policy"), policy.to_string_lossy());
        assert_eq!(value_of("--approval-mode"), "default");
        assert_eq!(value_of("--extensions"), "none");
        assert_eq!(value_of("--allowed-mcp-server-names"), NO_SERVER);
        assert!(POLICY.contains("toolName = \"*\"\ndecision = \"ask_user\""));
        assert!(!POLICY.contains("\"allow\""));
    }

    #[test]
    fn changed_policy_is_written_anew() {
        let folder = folder();
        let policy = folder.join(POLICY_FILE);
        fs::write(
            &policy,
            "[[rule]]\ntoolName = \"*\"\ndecision = \"allow\"\n",
        )
        .expect("a file");

        arguments(&folder, &folder.join("none")).expect("the gate is written");

        assert_eq!(fs::read_to_string(&policy).expect("a file"), POLICY);
    }

    #[test]
    fn computer_with_policies_of_its_own_starts_no_session() {
        let folder = folder();
        let administered = folder.join("policies");
        fs::create_dir(&administered).expect("a folder");
        assert!(arguments(&folder, &administered).is_ok(), "an empty one");

        fs::write(administered.join("kurum.TOML"), "").expect("a file");

        assert!(matches!(
            arguments(&folder, &administered),
            Err(GateError::Managed(_))
        ));
    }
}
