//! The policy file: how far anyone on this computer may open Phoenix.
//!
//! Whoever looks after the computer writes the file; Phoenix only reads it.
//! It can hold a setting down and never opens one:
//!
//! ```json
//! {
//!   "version": 1,
//!   "max_shell_mode": "skip_safe_list",
//!   "providers": ["claude", "local"],
//!   "mcp_servers": false
//! }
//! ```
//!
//! Every key but the version may be left out and then limits nothing. A
//! file that is not understood in every part is not followed in part: the
//! strictest limits hold until it is.

use crate::event::AgentKind;
use crate::settings::{CodexAccess, CodexApproval, CodexWriteScope, FileMode, ShellMode};
use serde::{Deserialize, Deserializer, Serialize};
use serde_json::Value;
use ts_rs::TS;

const VERSION: u64 = 1;

/// How far agents may reach the network, from the strictest on.
#[derive(
    Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Default, Serialize, Deserialize, TS,
)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum NetworkAccess {
    #[default]
    Off,
    Ask,
    On,
}

/// The most each setting may allow, whatever the user has chosen.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct PolicyLimits {
    pub shell_mode: ShellMode,
    pub file_mode: FileMode,
    pub codex: CodexAccess,
    /// Whether a command rule may allow; those that ask or refuse always
    /// hold.
    pub allow_rules: bool,
    /// Whether a card's answer may be kept as a rule for its project.
    pub saved_rules: bool,
    /// The providers whose agents may work.
    pub providers: Vec<AgentKind>,
    /// Whether another provider's agent may go on with a chat, which gives it
    /// what was said there.
    pub moving_chats: bool,
    pub vault_for_agents: bool,
    pub memory_for_agents: bool,
    pub mcp_servers: bool,
    /// Whether a merge queue may run its command on what the agents wrote.
    pub merge_queue: bool,
    pub remote_access: bool,
    pub triggers: bool,
    pub routines: bool,
    pub plugins: bool,
    /// Whether agents may work in the windows of other programs.
    pub computer_use: bool,
    /// Whether agents may have a web browser of their own.
    pub agent_browser: bool,
    /// Whether scripts of this computer may ask Phoenix through its API.
    pub local_api: bool,
    /// Whether Phoenix may be opened in a tab of the user's browser.
    pub web_page: bool,
    /// Whether a chat app may bring messages to the agents.
    pub bridge: bool,
    /// Whether a message may go out after each turn.
    pub finish_notice: bool,
    /// Whether a second model may look at the agents' calls.
    pub watcher: bool,
    pub network: NetworkAccess,
}

impl PolicyLimits {
    /// What holds without a policy file: nothing is limited.
    pub fn widest() -> Self {
        Self {
            shell_mode: ShellMode::NeverAsk,
            file_mode: FileMode::FreeInProject,
            codex: CodexAccess {
                approval: CodexApproval::Never,
                write_scope: CodexWriteScope::Everywhere,
            },
            allow_rules: true,
            saved_rules: true,
            providers: vec![
                AgentKind::Claude,
                AgentKind::Codex,
                AgentKind::Gemini,
                AgentKind::Local,
                AgentKind::Plugin,
            ],
            moving_chats: true,
            vault_for_agents: true,
            memory_for_agents: true,
            mcp_servers: true,
            merge_queue: true,
            remote_access: true,
            triggers: true,
            routines: true,
            plugins: true,
            computer_use: true,
            agent_browser: true,
            local_api: true,
            web_page: true,
            bridge: true,
            finish_notice: true,
            watcher: true,
            network: NetworkAccess::On,
        }
    }

    /// What holds while the policy file is not understood. No agent works
    /// then: the file may have been written to keep one out.
    pub fn strictest() -> Self {
        Self {
            shell_mode: ShellMode::AskAlways,
            file_mode: FileMode::AskAlways,
            codex: CodexAccess {
                approval: CodexApproval::EveryAction,
                write_scope: CodexWriteScope::ReadOnly,
            },
            allow_rules: false,
            saved_rules: false,
            providers: Vec::new(),
            moving_chats: false,
            vault_for_agents: false,
            memory_for_agents: false,
            mcp_servers: false,
            merge_queue: false,
            remote_access: false,
            triggers: false,
            routines: false,
            plugins: false,
            computer_use: false,
            agent_browser: false,
            local_api: false,
            web_page: false,
            bridge: false,
            finish_notice: false,
            watcher: false,
            network: NetworkAccess::Off,
        }
    }
}

/// What Phoenix found where the policy file belongs, and what holds now.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct PolicyReport {
    pub path: String,
    pub state: PolicyState,
    pub limits: PolicyLimits,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[ts(export)]
pub enum PolicyState {
    /// There is no such file, so nothing is limited.
    Absent,
    Active,
    /// The strictest limits hold.
    Broken {
        problem: PolicyProblem,
        /// Where in the file, where a line can be named.
        line: Option<u32>,
    },
}

/// What is wrong with a policy file. Nothing the file says is repeated.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum PolicyProblem {
    /// The system did not say where the file belongs.
    PlaceUnknown,
    /// A folder or a link stands in its place.
    NotAFile,
    TooLarge,
    /// The system did not let Phoenix read it.
    Unreadable,
    /// It is not UTF-8 text.
    NotText,
    /// It is not JSON.
    Syntax,
    VersionUnknown,
    KeyUnknown,
    KeyRepeated,
    ValueUnknown,
}

/// The file as it is written. A key that is left out is `None`; one that is
/// there has a value.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct PolicyFile {
    /// Looked at before the rest.
    #[serde(rename = "version")]
    _version: u64,
    #[serde(default, deserialize_with = "written")]
    max_shell_mode: Option<ShellMode>,
    #[serde(default, deserialize_with = "written")]
    max_file_mode: Option<FileMode>,
    #[serde(default, deserialize_with = "written")]
    max_codex_approval: Option<CodexApproval>,
    #[serde(default, deserialize_with = "written")]
    max_codex_write_scope: Option<CodexWriteScope>,
    #[serde(default, deserialize_with = "written")]
    allow_rules: Option<bool>,
    #[serde(default, deserialize_with = "written")]
    saved_rules: Option<bool>,
    #[serde(default, deserialize_with = "written")]
    providers: Option<Vec<AgentKind>>,
    #[serde(default, deserialize_with = "written")]
    moving_chats: Option<bool>,
    #[serde(default, deserialize_with = "written")]
    vault_for_agents: Option<bool>,
    #[serde(default, deserialize_with = "written")]
    memory_for_agents: Option<bool>,
    #[serde(default, deserialize_with = "written")]
    mcp_servers: Option<bool>,
    #[serde(default, deserialize_with = "written")]
    merge_queue: Option<bool>,
    #[serde(default, deserialize_with = "written")]
    remote_access: Option<bool>,
    #[serde(default, deserialize_with = "written")]
    triggers: Option<bool>,
    #[serde(default, deserialize_with = "written")]
    routines: Option<bool>,
    #[serde(default, deserialize_with = "written")]
    plugins: Option<bool>,
    #[serde(default, deserialize_with = "written")]
    computer_use: Option<bool>,
    #[serde(default, deserialize_with = "written")]
    agent_browser: Option<bool>,
    #[serde(default, deserialize_with = "written")]
    local_api: Option<bool>,
    #[serde(default, deserialize_with = "written")]
    web_page: Option<bool>,
    #[serde(default, deserialize_with = "written")]
    bridge: Option<bool>,
    #[serde(default, deserialize_with = "written")]
    finish_notice: Option<bool>,
    #[serde(default, deserialize_with = "written")]
    watcher: Option<bool>,
    #[serde(default, deserialize_with = "written")]
    max_network_access: Option<NetworkAccess>,
}

/// `null` is no value: it must not read like a key that was left out.
fn written<'de, D, T>(value: D) -> Result<Option<T>, D::Error>
where
    D: Deserializer<'de>,
    T: Deserialize<'de>,
{
    T::deserialize(value).map(Some)
}

impl PolicyFile {
    fn limits(self) -> PolicyLimits {
        let widest = PolicyLimits::widest();
        let shell_mode = self.max_shell_mode.unwrap_or(widest.shell_mode);
        let file_mode = self.max_file_mode.unwrap_or(widest.file_mode);
        // Phoenix sees only what Codex asks about, so neither limit would
        // hold for a Codex that does not ask.
        let must_ask = shell_mode < widest.shell_mode || file_mode < widest.file_mode;
        let approval = if must_ask {
            CodexApproval::EveryAction
        } else {
            self.max_codex_approval.unwrap_or(widest.codex.approval)
        };
        PolicyLimits {
            shell_mode,
            file_mode,
            codex: CodexAccess {
                approval,
                write_scope: self
                    .max_codex_write_scope
                    .unwrap_or(widest.codex.write_scope),
            },
            allow_rules: self.allow_rules.unwrap_or(widest.allow_rules),
            saved_rules: self.saved_rules.unwrap_or(widest.saved_rules),
            providers: match self.providers {
                Some(allowed) => widest
                    .providers
                    .into_iter()
                    .filter(|provider| allowed.contains(provider))
                    .collect(),
                None => widest.providers,
            },
            moving_chats: self.moving_chats.unwrap_or(widest.moving_chats),
            vault_for_agents: self.vault_for_agents.unwrap_or(widest.vault_for_agents),
            memory_for_agents: self.memory_for_agents.unwrap_or(widest.memory_for_agents),
            mcp_servers: self.mcp_servers.unwrap_or(widest.mcp_servers),
            merge_queue: self.merge_queue.unwrap_or(widest.merge_queue),
            remote_access: self.remote_access.unwrap_or(widest.remote_access),
            triggers: self.triggers.unwrap_or(widest.triggers),
            routines: self.routines.unwrap_or(widest.routines),
            plugins: self.plugins.unwrap_or(widest.plugins),
            computer_use: self.computer_use.unwrap_or(widest.computer_use),
            agent_browser: self.agent_browser.unwrap_or(widest.agent_browser),
            local_api: self.local_api.unwrap_or(widest.local_api),
            web_page: self.web_page.unwrap_or(widest.web_page),
            bridge: self.bridge.unwrap_or(widest.bridge),
            finish_notice: self.finish_notice.unwrap_or(widest.finish_notice),
            watcher: self.watcher.unwrap_or(widest.watcher),
            network: self.max_network_access.unwrap_or(widest.network),
        }
    }
}

/// The limits a policy file sets, or what is wrong with it and on which
/// line.
pub fn read_policy(text: &str) -> Result<PolicyLimits, (PolicyProblem, Option<u32>)> {
    // Some editors of Windows begin a file with this mark.
    let text = text.strip_prefix('\u{feff}').unwrap_or(text);
    let whole: Value =
        serde_json::from_str(text).map_err(|error| (PolicyProblem::Syntax, line(&error)))?;
    // A later version may have other keys; its number says more than they.
    if whole["version"].as_u64() != Some(VERSION) {
        return Err((PolicyProblem::VersionUnknown, None));
    }
    let file: PolicyFile =
        serde_json::from_str(text).map_err(|error| (misfit(&error), line(&error)))?;
    Ok(file.limits())
}

/// Why JSON without a fault is still no policy. The library tells these
/// apart in words only.
fn misfit(error: &serde_json::Error) -> PolicyProblem {
    match error.to_string() {
        text if text.starts_with("unknown field") => PolicyProblem::KeyUnknown,
        text if text.starts_with("duplicate field") => PolicyProblem::KeyRepeated,
        _ => PolicyProblem::ValueUnknown,
    }
}

fn line(error: &serde_json::Error) -> Option<u32> {
    u32::try_from(error.line()).ok().filter(|line| *line > 0)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn read(keys: &str) -> Result<PolicyLimits, (PolicyProblem, Option<u32>)> {
        read_policy(&format!("{{\n\"version\": 1,\n{keys}\n}}"))
    }

    #[test]
    fn every_provider_may_work_without_a_file() {
        // A new one does not compile until it has its place here.
        let next = |agent: &AgentKind| match agent {
            AgentKind::Claude => Some(AgentKind::Codex),
            AgentKind::Codex => Some(AgentKind::Gemini),
            AgentKind::Gemini => Some(AgentKind::Local),
            AgentKind::Local => Some(AgentKind::Plugin),
            AgentKind::Plugin => None,
        };
        let all: Vec<AgentKind> = std::iter::successors(Some(AgentKind::Claude), next).collect();

        assert_eq!(PolicyLimits::widest().providers, all);
    }

    #[test]
    fn key_that_is_left_out_limits_nothing() {
        assert_eq!(read_policy(r#"{"version": 1}"#), Ok(PolicyLimits::widest()));
        assert_eq!(
            read_policy("\u{feff}{\"version\": 1}"),
            Ok(PolicyLimits::widest())
        );
    }

    #[test]
    fn every_key_limits_what_it_names_and_nothing_else() {
        let widest = PolicyLimits::widest;
        let asking = CodexAccess {
            approval: CodexApproval::EveryAction,
            ..widest().codex
        };
        for (key, limits) in [
            (
                r#""max_shell_mode": "skip_safe_list""#,
                PolicyLimits {
                    shell_mode: ShellMode::SkipSafeList,
                    codex: asking,
                    ..widest()
                },
            ),
            (
                r#""max_file_mode": "ask_always""#,
                PolicyLimits {
                    file_mode: FileMode::AskAlways,
                    codex: asking,
                    ..widest()
                },
            ),
            (
                r#""max_codex_approval": "when_needed""#,
                PolicyLimits {
                    codex: CodexAccess {
                        approval: CodexApproval::WhenNeeded,
                        ..widest().codex
                    },
                    ..widest()
                },
            ),
            (
                r#""max_codex_write_scope": "read_only""#,
                PolicyLimits {
                    codex: CodexAccess {
                        write_scope: CodexWriteScope::ReadOnly,
                        ..widest().codex
                    },
                    ..widest()
                },
            ),
            (
                r#""allow_rules": false"#,
                PolicyLimits {
                    allow_rules: false,
                    ..widest()
                },
            ),
            (
                r#""saved_rules": false"#,
                PolicyLimits {
                    saved_rules: false,
                    ..widest()
                },
            ),
            (
                r#""providers": ["local", "claude", "claude"]"#,
                PolicyLimits {
                    providers: vec![AgentKind::Claude, AgentKind::Local],
                    ..widest()
                },
            ),
            (
                r#""providers": []"#,
                PolicyLimits {
                    providers: Vec::new(),
                    ..widest()
                },
            ),
            (
                r#""moving_chats": false"#,
                PolicyLimits {
                    moving_chats: false,
                    ..widest()
                },
            ),
            (
                r#""vault_for_agents": false"#,
                PolicyLimits {
                    vault_for_agents: false,
                    ..widest()
                },
            ),
            (
                r#""memory_for_agents": false"#,
                PolicyLimits {
                    memory_for_agents: false,
                    ..widest()
                },
            ),
            (
                r#""mcp_servers": false"#,
                PolicyLimits {
                    mcp_servers: false,
                    ..widest()
                },
            ),
            (
                r#""merge_queue": false"#,
                PolicyLimits {
                    merge_queue: false,
                    ..widest()
                },
            ),
            (
                r#""remote_access": false"#,
                PolicyLimits {
                    remote_access: false,
                    ..widest()
                },
            ),
            (
                r#""triggers": false"#,
                PolicyLimits {
                    triggers: false,
                    ..widest()
                },
            ),
            (
                r#""routines": false"#,
                PolicyLimits {
                    routines: false,
                    ..widest()
                },
            ),
            (
                r#""computer_use": false"#,
                PolicyLimits {
                    computer_use: false,
                    ..widest()
                },
            ),
            (
                r#""agent_browser": false"#,
                PolicyLimits {
                    agent_browser: false,
                    ..widest()
                },
            ),
            (
                r#""local_api": false"#,
                PolicyLimits {
                    local_api: false,
                    ..widest()
                },
            ),
            (
                r#""bridge": false"#,
                PolicyLimits {
                    bridge: false,
                    ..widest()
                },
            ),
            (
                r#""web_page": false"#,
                PolicyLimits {
                    web_page: false,
                    ..widest()
                },
            ),
            (
                r#""watcher": false"#,
                PolicyLimits {
                    watcher: false,
                    ..widest()
                },
            ),
            (
                r#""finish_notice": false"#,
                PolicyLimits {
                    finish_notice: false,
                    ..widest()
                },
            ),
            (
                r#""plugins": false"#,
                PolicyLimits {
                    plugins: false,
                    ..widest()
                },
            ),
            (
                r#""max_network_access": "ask""#,
                PolicyLimits {
                    network: NetworkAccess::Ask,
                    ..widest()
                },
            ),
        ] {
            assert_eq!(read(key), Ok(limits), "{key}");
        }
    }

    #[test]
    fn key_or_value_nobody_knows_is_a_fault_with_its_line() {
        use PolicyProblem::{KeyRepeated, KeyUnknown, ValueUnknown};
        for (keys, problem, line) in [
            (r#""max_shel_mode": "ask_always""#, KeyUnknown, 3),
            (r#""max_shell_mode": "ask_allways""#, ValueUnknown, 3),
            (r#""max_shell_mode": null"#, ValueUnknown, 3),
            (r#""triggers": "false""#, ValueUnknown, 3),
            (
                "\"triggers\": false,\n\"providers\": [\"baska\"]",
                ValueUnknown,
                4,
            ),
            ("\"triggers\": true,\n\"triggers\": false", KeyRepeated, 4),
        ] {
            assert_eq!(read(keys), Err((problem, Some(line))), "{keys}");
        }
    }

    #[test]
    fn text_that_is_no_json_is_a_fault_with_its_line() {
        for (text, line) in [
            ("{\n\"version\": 1,,\n}", 2),
            ("{\n\"version\": 1", 2),
            ("politika yok", 1),
        ] {
            let read = read_policy(text);
            assert_eq!(read, Err((PolicyProblem::Syntax, Some(line))), "{text}");
        }
        assert!(matches!(read_policy(""), Err((PolicyProblem::Syntax, _))));
    }

    #[test]
    fn version_nobody_knows_is_told_before_the_keys_it_may_have() {
        for text in [
            r#"{"version": 2, "max_everything": 1}"#,
            r#"{"version": "1"}"#,
            r#"{"version": 1.0}"#,
            r#"{"max_shell_mode": "ask_always"}"#,
            "[1]",
            "1",
            "null",
        ] {
            let read = read_policy(text);
            assert_eq!(read, Err((PolicyProblem::VersionUnknown, None)), "{text}");
        }
    }

    #[test]
    fn strictest_limits_leave_no_setting_as_wide_as_it_could_be() {
        let as_fields = |limits: PolicyLimits| match serde_json::to_value(limits) {
            Ok(Value::Object(fields)) => fields,
            other => panic!("limits are an object, not {other:?}"),
        };
        let widest = as_fields(PolicyLimits::widest());
        for (name, strict) in as_fields(PolicyLimits::strictest()) {
            assert_ne!(strict, widest[&name], "{name}");
        }
    }
}
