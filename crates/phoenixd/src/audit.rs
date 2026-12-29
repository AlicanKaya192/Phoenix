//! "Check now": what can be found out about this installation's security at
//! this moment. It only reads, and nothing of it is kept or sent.

use phoenix_core::{
    AgentLauncher, Backups, Bridge, Core, CoreError, LocalApi, Phones, WebPage, now_ms,
};
use phoenix_platform::may_be_changed;
use phoenix_protocol::{
    AgentKind, ApiKey, AskedModel, AuditCheck, AuditFinding, AuditState, BackupCare,
    BrowserListing, CodexAccess, FileMode, KeptClosed, MemorySettings, PermissionConfig,
    PolicyState, SecurityAudit, ShellMode, VaultSettings,
};
use std::fs::File;
use std::io::{self, Read};
use std::net::{Ipv4Addr, SocketAddr};
use std::path::{Path, PathBuf};

/// How an SQLite file that is not encrypted begins.
const PLAIN_HEADER: &[u8; 16] = b"SQLite format 3\0";

/// Where the audit looks beside the settings.
#[derive(Debug, Clone)]
pub struct AuditSources {
    /// The address the listener itself reports.
    pub address: SocketAddr,
    pub database: PathBuf,
}

/// Looks at everything it can. Without `sources` only the settings are
/// there to look at, and what was not looked at is not mentioned.
pub(crate) fn audit<L: AgentLauncher>(
    core: &Core<L>,
    sources: Option<&AuditSources>,
    backups: Option<&Backups>,
) -> Result<SecurityAudit, CoreError> {
    let mut findings = Vec::new();
    if let Some(sources) = sources {
        findings.push(AuditFinding {
            check: AuditCheck::LoopbackOnly,
            state: passed_if(sources.address.ip() == Ipv4Addr::LOCALHOST),
        });
        findings.push(AuditFinding {
            check: AuditCheck::StoreEncrypted,
            state: encryption(&sources.database),
        });
        if let Some(folder) = sources.database.parent() {
            findings.push(AuditFinding {
                check: AuditCheck::DataFolderClosed,
                state: if core
                    .permission_config()
                    .opened
                    .contains(&KeptClosed::Phoenix)
                {
                    AuditState::Loosened
                } else {
                    passed_if(core.is_closed_to_agents(folder))
                },
            });
        }
    }
    let count = u32::try_from(core.saved_rules()?.len()).unwrap_or(u32::MAX);
    findings.extend(settings(&core.permission_config(), count));
    findings.push(moving_chats(core.workspace_settings().moving_chats_on));
    findings.push(model_routing(core.routing().on));
    findings.push(vault_for_agents(&core.vault().settings()));
    findings.push(memory(&core.memory_settings()));
    let care = backups.map(Backups::care).unwrap_or_default();
    findings.push(secret_scans(
        &core.memory_settings(),
        &core.vault().settings(),
        care,
    ));
    findings.extend(backups.map(|_| backups_encrypted(!care.unencrypted)));
    findings.push(rooms(core.open_rooms()));
    findings.push(mcp_servers(core.mcp().switched_on()));
    findings.push(plugins(
        core.plugins().list().iter().filter(|it| it.enabled).count(),
    ));
    findings.push(local_api(core.local_api()));
    findings.push(web_page(core.web_page()));
    findings.push(phones(core.phones()));
    findings.push(bridge(core.bridge()));
    findings.push(agent_browser(&core.browsers().listing()));
    findings.push(finish_notice(core.finish_notices().is_on()));
    findings.push(watcher(core.watching().as_ref()));
    findings.push(merge_queues(core.merges().switched_on()));
    findings.push(policy_file(core.limits().report().state));
    findings.extend(core.limits().file().as_deref().map(policy_file_protected));
    findings.extend(backups.map(|backups| backup_key(backups.key_exported_at_ms())));
    Ok(SecurityAudit {
        at_ms: now_ms(),
        findings,
    })
}

fn passed_if(holds: bool) -> AuditState {
    if holds {
        AuditState::Passed
    } else {
        AuditState::Failed
    }
}

fn encryption(database: &Path) -> AuditState {
    match starts_plain(database) {
        Ok(is_plain) => passed_if(!is_plain),
        Err(_) => AuditState::Unchecked,
    }
}

/// An encrypted file begins with random bytes instead. One too short to
/// hold a header is an error, not an encrypted file.
fn starts_plain(database: &Path) -> io::Result<bool> {
    let mut header = [0u8; PLAIN_HEADER.len()];
    File::open(database)?.read_exact(&mut header)?;
    Ok(header == *PLAIN_HEADER)
}

fn moving_chats(on: bool) -> AuditFinding {
    AuditFinding {
        check: AuditCheck::MovingChats { on },
        state: if on {
            AuditState::Loosened
        } else {
            AuditState::Passed
        },
    }
}

fn model_routing(on: bool) -> AuditFinding {
    AuditFinding {
        check: AuditCheck::ModelRouting { on },
        state: if on {
            AuditState::Loosened
        } else {
            AuditState::Passed
        },
    }
}

/// A second key to the record is somewhere outside the system's own place
/// for keys.
fn backup_key(exported_at_ms: Option<u64>) -> AuditFinding {
    AuditFinding {
        check: AuditCheck::BackupKey { exported_at_ms },
        state: if exported_at_ms.is_some() {
            AuditState::Loosened
        } else {
            AuditState::Passed
        },
    }
}

fn vault_for_agents(settings: &VaultSettings) -> AuditFinding {
    // Neither writing nor reading by those that run commands goes without
    // the first switch.
    let read = settings.on && settings.agents_read;
    AuditFinding {
        check: AuditCheck::VaultForAgents {
            read,
            commands: read && settings.shell_agents_read,
            write: read && settings.agents_write,
        },
        state: if read {
            AuditState::Loosened
        } else {
            AuditState::Passed
        },
    }
}

/// What an agent wrote once is given to later ones, and to a model that
/// puts it together.
fn memory(settings: &MemorySettings) -> AuditFinding {
    AuditFinding {
        check: AuditCheck::Memory {
            on: settings.on,
            merging: settings.on && settings.merge_on,
            past_sessions: settings.on && settings.past_sessions,
            keeps_unasked: settings.on && settings.keeps_unasked,
            across_projects: settings.on && settings.across_projects,
        },
        state: if settings.on {
            AuditState::Loosened
        } else {
            AuditState::Passed
        },
    }
}

fn secret_scans(memory: &MemorySettings, vault: &VaultSettings, care: BackupCare) -> AuditFinding {
    let (memory, vault, backups) = (
        !memory.keeps_secrets,
        !vault.keeps_secrets,
        !care.keeps_secrets,
    );
    AuditFinding {
        check: AuditCheck::SecretScans {
            memory,
            vault,
            backups,
        },
        state: if memory && vault && backups {
            AuditState::Passed
        } else {
            AuditState::Loosened
        },
    }
}

/// Whoever has the file of one that is not can read all of the record.
fn backups_encrypted(on: bool) -> AuditFinding {
    AuditFinding {
        check: AuditCheck::BackupsEncrypted { on },
        state: if on {
            AuditState::Passed
        } else {
            AuditState::Loosened
        },
    }
}

/// There an agent may set another to work without the user.
fn rooms(open: usize) -> AuditFinding {
    AuditFinding {
        check: AuditCheck::Rooms {
            count: u32::try_from(open).unwrap_or(u32::MAX),
        },
        state: if open > 0 {
            AuditState::Loosened
        } else {
            AuditState::Passed
        },
    }
}

/// Each one is a program of somebody else's beside the agents.
fn mcp_servers(switched_on: usize) -> AuditFinding {
    AuditFinding {
        check: AuditCheck::McpServers {
            count: u32::try_from(switched_on).unwrap_or(u32::MAX),
        },
        state: if switched_on > 0 {
            AuditState::Loosened
        } else {
            AuditState::Passed
        },
    }
}

/// A model on this computer sees nothing that leaves it.
fn watcher(model: Option<&AskedModel>) -> AuditFinding {
    let remote = model.is_some_and(|model| model.agent != AgentKind::Local);
    AuditFinding {
        check: AuditCheck::Watcher {
            on: model.is_some(),
            remote,
        },
        state: if remote {
            AuditState::Loosened
        } else {
            AuditState::Passed
        },
    }
}

/// Somebody else's server learns when the user's agents work.
fn finish_notice(on: bool) -> AuditFinding {
    AuditFinding {
        check: AuditCheck::FinishNotice { on },
        state: if on {
            AuditState::Loosened
        } else {
            AuditState::Passed
        },
    }
}

/// Whoever has one of its keys hears of the user's sessions.
fn local_api(api: &LocalApi) -> AuditFinding {
    let on = api.is_on();
    AuditFinding {
        check: AuditCheck::LocalApi {
            on,
            read: on && api.keys().contains(&ApiKey::Read),
        },
        state: if on {
            AuditState::Loosened
        } else {
            AuditState::Passed
        },
    }
}

/// Each one runs with the user's own rights.
fn plugins(switched_on: usize) -> AuditFinding {
    AuditFinding {
        check: AuditCheck::Plugins {
            count: u32::try_from(switched_on).unwrap_or(u32::MAX),
        },
        state: if switched_on > 0 {
            AuditState::Loosened
        } else {
            AuditState::Passed
        },
    }
}

/// Whoever sits at a tab that was let in reads and writes the chats.
fn web_page(page: &WebPage) -> AuditFinding {
    let on = page.is_on();
    AuditFinding {
        check: AuditCheck::WebPage {
            on,
            decides: page.decides(),
        },
        state: if on {
            AuditState::Loosened
        } else {
            AuditState::Passed
        },
    }
}

/// Whoever holds a paired phone reads the chats the user has picked for it.
fn phones(phones: &Phones) -> AuditFinding {
    let on = phones.is_on();
    let paired = phones.list(|_| false);
    AuditFinding {
        check: AuditCheck::Phones {
            on,
            phones: u32::try_from(paired.len()).unwrap_or(u32::MAX),
            answers: paired.iter().any(|phone| phone.rights.answers),
        },
        state: if on {
            AuditState::Loosened
        } else {
            AuditState::Passed
        },
    }
}

/// What is said goes over the servers of the chat app.
fn bridge(bridge: &Bridge) -> AuditFinding {
    let on = bridge.is_on();
    AuditFinding {
        check: AuditCheck::Bridge {
            on,
            keeps_permissions: bridge.keeps_permissions(),
            people: u32::try_from(bridge.people()).unwrap_or(u32::MAX),
        },
        state: if on {
            AuditState::Loosened
        } else {
            AuditState::Passed
        },
    }
}

/// What a page says can mislead an agent that acts on it.
fn agent_browser(browser: &BrowserListing) -> AuditFinding {
    let on = browser.on && browser.allowed;
    AuditFinding {
        check: AuditCheck::AgentBrowser {
            on,
            sites: u32::try_from(browser.sites.len()).unwrap_or(u32::MAX),
            asks: !browser.visits_unasked,
            writes_secrets: on && browser.writes_secrets,
        },
        state: if on {
            AuditState::Loosened
        } else {
            AuditState::Passed
        },
    }
}

/// Its command runs what the agents wrote, with the user's own rights.
fn merge_queues(switched_on: usize) -> AuditFinding {
    AuditFinding {
        check: AuditCheck::MergeQueues {
            count: u32::try_from(switched_on).unwrap_or(u32::MAX),
        },
        state: if switched_on > 0 {
            AuditState::Loosened
        } else {
            AuditState::Passed
        },
    }
}

fn policy_file(found: PolicyState) -> AuditFinding {
    AuditFinding {
        check: AuditCheck::PolicyFile { found },
        state: match found {
            PolicyState::Absent => AuditState::Passed,
            PolicyState::Active => AuditState::Stricter,
            PolicyState::Broken { .. } => AuditState::Failed,
        },
    }
}

/// Phoenix refuses the calls that name the file, but a command can reach it
/// without naming it. Only the system's own permissions stop that, and an
/// agent has those of the account Phoenix runs as.
fn policy_file_protected(file: &Path) -> AuditFinding {
    AuditFinding {
        check: AuditCheck::PolicyFileProtected,
        state: match may_be_changed(file) {
            Some(false) => AuditState::Passed,
            Some(true) => AuditState::Loosened,
            None => AuditState::Unchecked,
        },
    }
}

/// Each permission setting beside what a new installation has.
fn settings(config: &PermissionConfig, saved_rules: u32) -> [AuditFinding; 4] {
    [
        AuditFinding {
            check: AuditCheck::ShellCommands {
                mode: config.shell_mode,
            },
            state: match config.shell_mode {
                ShellMode::AskAlways => AuditState::Passed,
                ShellMode::SkipSafeList | ShellMode::NeverAsk => AuditState::Loosened,
            },
        },
        AuditFinding {
            check: AuditCheck::FileChanges {
                mode: config.file_mode,
            },
            state: match config.file_mode {
                FileMode::FreeInProject => AuditState::Passed,
                FileMode::AskAlways => AuditState::Stricter,
            },
        },
        AuditFinding {
            check: AuditCheck::Codex {
                access: config.codex,
            },
            state: if config.codex.exceeds(CodexAccess::default()) {
                AuditState::Loosened
            } else if config.codex == CodexAccess::default() {
                AuditState::Passed
            } else {
                AuditState::Stricter
            },
        },
        AuditFinding {
            check: AuditCheck::SavedRules {
                on: config.saved_rules_on,
                count: saved_rules,
            },
            state: if config.saved_rules_on {
                AuditState::Loosened
            } else {
                AuditState::Passed
            },
        },
    ]
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_protocol::{CodexApproval, CodexWriteScope};

    fn states(config: &PermissionConfig) -> [AuditState; 4] {
        settings(config, 0).map(|finding| finding.state)
    }

    #[test]
    fn new_installation_has_nothing_loosened() {
        assert_eq!(
            states(&PermissionConfig::default()),
            [AuditState::Passed; 4]
        );
    }

    #[test]
    fn memory_is_loosened_once_it_is_on() {
        let finding = |on, merge_on| {
            memory(&MemorySettings {
                on,
                merge_on,
                past_sessions: true,
                ..MemorySettings::default()
            })
        };

        assert_eq!(finding(false, true).state, AuditState::Passed);
        let on = finding(true, true);
        assert_eq!(on.state, AuditState::Loosened);
        assert_eq!(
            on.check,
            AuditCheck::Memory {
                on: true,
                merging: true,
                past_sessions: true,
                keeps_unasked: false,
                across_projects: false,
            }
        );
    }

    #[test]
    fn rooms_are_loosened_once_one_is_open() {
        assert_eq!(rooms(0).state, AuditState::Passed);
        let open = rooms(2);
        assert_eq!(open.state, AuditState::Loosened);
        assert_eq!(open.check, AuditCheck::Rooms { count: 2 });
    }

    #[test]
    fn setting_is_loosened_only_when_it_asks_less_than_a_new_installation() {
        let loosened = PermissionConfig {
            shell_mode: ShellMode::SkipSafeList,
            codex: CodexAccess {
                approval: CodexApproval::EveryAction,
                write_scope: CodexWriteScope::Everywhere,
            },
            saved_rules_on: true,
            ..PermissionConfig::default()
        };
        let stricter = PermissionConfig {
            file_mode: FileMode::AskAlways,
            codex: CodexAccess {
                approval: CodexApproval::EveryAction,
                write_scope: CodexWriteScope::ReadOnly,
            },
            ..PermissionConfig::default()
        };

        assert_eq!(
            states(&loosened),
            [
                AuditState::Loosened,
                AuditState::Passed,
                AuditState::Loosened,
                AuditState::Loosened
            ]
        );
        assert_eq!(
            states(&stricter),
            [
                AuditState::Passed,
                AuditState::Stricter,
                AuditState::Stricter,
                AuditState::Passed
            ]
        );
    }
}
