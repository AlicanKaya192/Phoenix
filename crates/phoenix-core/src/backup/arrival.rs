//! What becomes of each setting when a backup is restored. This is the one
//! place that knows which settings let an agent do more.
//!
//! What comes back never allows more than a new installation does, nor
//! more than this one does now. Whatever else the backup allowed is left
//! out and named, and the user opens it again where it belongs.
//!
//! Every setting of the store has its line in [`SETTINGS`]; a test looks
//! through the source for one that has not. The settings are taken apart
//! field by field, so a new field does not compile until it has its rule.

use crate::bridge::BRIDGE;
use crate::browser::BROWSER;
use crate::container::CONTAINERS;
use crate::core::{
    AGENT_DEFINITIONS, AGENT_LIMITS, ASKED_QUOTAS, BRANCH_SUMMARIES, GUIDELINES,
    LISTED_AGENT_SESSIONS, PERMISSION_SETTINGS, REMOVED_SESSIONS, USAGE_WARNING_SHOWN,
    WORKSPACE_SETTINGS,
};
use crate::folder_trust::TRUSTED_FOLDERS;
use crate::later::LATER_MESSAGES;
use crate::local::LOCAL_MODELS;
use crate::local_api::LOCAL_API;
use crate::login::LOGINS;
use crate::marks::SESSION_MARKS;
use crate::mcp::{MCP_SERVERS, without_approvals};
use crate::memory::MEMORY_SETTINGS;
use crate::merge::MERGE_QUEUES;
use crate::notice::FINISH_NOTICE;
use crate::phones::PHONES;
use crate::plugin::PLUGINS;
use crate::recipe::RECIPES;
use crate::recorder::now_ms;
use crate::roles::{AGENT_ROLES, ask_only_who_is_there};
use crate::room::ROOMS;
use crate::routine::{BATCHES, ROUTINE_RUNS, ROUTINES, switched_off};
use crate::routing::MODEL_ROUTING;
use crate::saved_rules::SAVED_RULES;
use crate::trigger::TRIGGERS;
use crate::vault::VAULT_SETTINGS;
use crate::watcher::WATCHER;
use crate::web_page::WEB_PAGE;
use phoenix_protocol::{
    AgentDefinition, AgentLimits, AgentRole, BackupChange, BackupClosed, BackupPart, ComputerUse,
    FileMode, LocalModelSettings, MemorySettings, PermissionConfig, RoomSettings, RoutingSettings,
    RuleDecision, SavedRule, ShellMode, VaultSettings, VaultStructure, WorkspaceSettings,
};
use serde_json::{Value, json};
use std::collections::{BTreeMap, BTreeSet};

/// The store's name for what it keeps about backups.
pub(super) const BACKUP_SETTINGS: &str = "backup_settings";

/// The settings of a store by name.
pub(super) type Settings = BTreeMap<String, String>;

/// How a setting comes back.
enum Comes {
    /// It opens nothing to an agent.
    AsItWas,
    /// What it opens stays closed. From the value in the backup and the one
    /// here, if there are any, to the one that is kept.
    HeldBack(fn(Option<&str>, Option<&str>, &mut Vec<BackupClosed>) -> Value),
    /// It is about this computer and goes into no backup.
    StaysHere,
}

struct Setting {
    name: &'static str,
    /// `None` for one that is not worth telling the user about.
    part: Option<BackupPart>,
    comes: Comes,
    /// What it reads as while it was never saved.
    unsaved: fn() -> Value,
}

const SETTINGS: &[Setting] = &[
    Setting {
        name: PERMISSION_SETTINGS,
        part: Some(BackupPart::Permissions),
        comes: Comes::HeldBack(permissions),
        unsaved: || json!(PermissionConfig::default()),
    },
    Setting {
        name: SAVED_RULES,
        part: Some(BackupPart::KeptAnswers),
        comes: Comes::HeldBack(kept_answers),
        unsaved: || json!([]),
    },
    Setting {
        name: AGENT_DEFINITIONS,
        part: Some(BackupPart::Agents),
        comes: Comes::HeldBack(agents),
        unsaved: || json!([]),
    },
    Setting {
        name: AGENT_ROLES,
        part: Some(BackupPart::Agents),
        comes: Comes::HeldBack(roles),
        unsaved: || json!([]),
    },
    Setting {
        name: WORKSPACE_SETTINGS,
        part: Some(BackupPart::Workspace),
        comes: Comes::HeldBack(workspace),
        unsaved: || json!(WorkspaceSettings::default()),
    },
    Setting {
        name: VAULT_SETTINGS,
        part: Some(BackupPart::Vault),
        comes: Comes::HeldBack(vault),
        unsaved: || json!(VaultSettings::default()),
    },
    Setting {
        name: MEMORY_SETTINGS,
        part: Some(BackupPart::Memory),
        comes: Comes::HeldBack(memory),
        unsaved: || json!(MemorySettings::default()),
    },
    Setting {
        name: ROOMS,
        // What was written there is counted by itself.
        part: None,
        comes: Comes::HeldBack(rooms),
        unsaved: || json!({}),
    },
    Setting {
        name: LOCAL_MODELS,
        part: Some(BackupPart::LocalModels),
        comes: Comes::HeldBack(local_models),
        unsaved: || json!(LocalModelSettings::default()),
    },
    Setting {
        name: MODEL_ROUTING,
        part: Some(BackupPart::ModelRouting),
        comes: Comes::HeldBack(model_routing),
        unsaved: || json!(RoutingSettings::default()),
    },
    Setting {
        name: MCP_SERVERS,
        part: Some(BackupPart::McpServers),
        comes: Comes::HeldBack(mcp_servers),
        unsaved: || without_approvals(None).0,
    },
    Setting {
        name: ROUTINES,
        part: Some(BackupPart::Routines),
        comes: Comes::HeldBack(routines),
        unsaved: || json!([]),
    },
    Setting {
        name: ROUTINE_RUNS,
        part: None,
        comes: Comes::AsItWas,
        unsaved: || json!([]),
    },
    // Their time is gone, or nobody would expect them any more.
    Setting {
        name: LATER_MESSAGES,
        part: None,
        comes: Comes::HeldBack(|_, _, _| json!([])),
        unsaved: || json!([]),
    },
    // Their worktrees are not here, and nobody has approved the files here.
    Setting {
        name: BATCHES,
        part: None,
        comes: Comes::HeldBack(|_, _, _| json!([])),
        unsaved: || json!([]),
    },
    Setting {
        name: RECIPES,
        part: None,
        comes: Comes::HeldBack(|_, _, _| json!({})),
        unsaved: || json!({}),
    },
    // Which sites are open is decided on each computer.
    Setting {
        name: BROWSER,
        part: None,
        comes: Comes::HeldBack(|_, _, _| json!({})),
        unsaved: || json!({}),
    },
    // Nobody has approved it here, and its key is not here either.
    Setting {
        name: TRIGGERS,
        part: None,
        comes: Comes::HeldBack(|_, _, _| json!({})),
        unsaved: || json!({}),
    },
    Setting {
        name: AGENT_LIMITS,
        part: Some(BackupPart::AgentLimits),
        comes: Comes::AsItWas,
        unsaved: || json!(AgentLimits::default()),
    },
    Setting {
        name: USAGE_WARNING_SHOWN,
        part: None,
        comes: Comes::AsItWas,
        unsaved: || Value::Null,
    },
    Setting {
        name: GUIDELINES,
        part: Some(BackupPart::Guidelines),
        comes: Comes::AsItWas,
        unsaved: || json!([]),
    },
    Setting {
        name: REMOVED_SESSIONS,
        part: Some(BackupPart::SessionList),
        comes: Comes::AsItWas,
        unsaved: || json!([]),
    },
    Setting {
        name: SESSION_MARKS,
        part: Some(BackupPart::SessionList),
        comes: Comes::AsItWas,
        unsaved: || json!({}),
    },
    Setting {
        name: LISTED_AGENT_SESSIONS,
        part: Some(BackupPart::SessionList),
        comes: Comes::AsItWas,
        unsaved: || json!([]),
    },
    Setting {
        name: BRANCH_SUMMARIES,
        part: None,
        comes: Comes::AsItWas,
        unsaved: || Value::Null,
    },
    // A command that would run what agents wrote is said on this computer,
    // and what was tried here says nothing about another one's branches.
    Setting {
        name: MERGE_QUEUES,
        part: None,
        comes: Comes::StaysHere,
        unsaved: || Value::Null,
    },
    // What was left of the quota then says nothing about now.
    Setting {
        name: ASKED_QUOTAS,
        part: None,
        comes: Comes::StaysHere,
        unsaved: || Value::Null,
    },
    // The address and the keys are in the credential store of this account.
    // The model that looks may be one of this computer.
    Setting {
        name: WATCHER,
        part: None,
        comes: Comes::StaysHere,
        unsaved: || Value::Null,
    },
    Setting {
        name: FINISH_NOTICE,
        part: None,
        comes: Comes::StaysHere,
        unsaved: || Value::Null,
    },
    // Neither the images nor the keys come along.
    Setting {
        name: CONTAINERS,
        part: None,
        comes: Comes::StaysHere,
        unsaved: || Value::Null,
    },
    Setting {
        name: LOCAL_API,
        part: None,
        comes: Comes::StaysHere,
        unsaved: || Value::Null,
    },
    Setting {
        name: LOGINS,
        part: None,
        comes: Comes::StaysHere,
        unsaved: || Value::Null,
    },
    Setting {
        name: BRIDGE,
        part: None,
        comes: Comes::StaysHere,
        unsaved: || Value::Null,
    },
    // Another computer is another one to a phone.
    Setting {
        name: PHONES,
        part: None,
        comes: Comes::StaysHere,
        unsaved: || Value::Null,
    },
    // The folders are here, and so is whoever looked at their files.
    Setting {
        name: TRUSTED_FOLDERS,
        part: None,
        comes: Comes::StaysHere,
        unsaved: || Value::Null,
    },
    Setting {
        name: WEB_PAGE,
        part: None,
        comes: Comes::StaysHere,
        unsaved: || Value::Null,
    },
    // Their files are Phoenix's copies on this computer.
    Setting {
        name: PLUGINS,
        part: None,
        comes: Comes::StaysHere,
        unsaved: || Value::Null,
    },
    Setting {
        name: BACKUP_SETTINGS,
        part: None,
        comes: Comes::StaysHere,
        unsaved: || Value::Null,
    },
];

/// Every setting of the store, as the source was seen to use it.
#[cfg(test)]
pub(crate) fn setting_names() -> impl Iterator<Item = &'static str> {
    SETTINGS.iter().map(|setting| setting.name)
}

fn known(name: &str) -> Option<&'static Setting> {
    SETTINGS.iter().find(|setting| setting.name == name)
}

pub(super) fn goes_into_backups(name: &str) -> bool {
    !known(name).is_some_and(|setting| matches!(setting.comes, Comes::StaysHere))
}

pub(super) fn part_of(name: &str) -> BackupPart {
    known(name)
        .and_then(|setting| setting.part)
        .unwrap_or(BackupPart::Other)
}

/// The settings after a restore, and what is to be told about them.
#[derive(Debug)]
pub(super) struct Arrival {
    pub settings: Settings,
    pub changes: Vec<BackupChange>,
    pub closed: Vec<BackupClosed>,
}

/// Brings the settings of a backup to a store that has `here`.
pub(super) fn arrive(saved: &Settings, here: &Settings) -> Arrival {
    let mut arrival = Arrival {
        settings: Settings::new(),
        changes: Vec::new(),
        closed: Vec::new(),
    };
    for setting in SETTINGS {
        let was = saved.get(setting.name).map(String::as_str);
        let is = here.get(setting.name).map(String::as_str);
        let comes = match setting.comes {
            Comes::AsItWas => was.map(str::to_owned),
            Comes::StaysHere => is.map(str::to_owned),
            Comes::HeldBack(hold) => (was.is_some() || is.is_some())
                .then(|| hold(was, is, &mut arrival.closed).to_string()),
        };
        let (before, after) = (value(setting, is), value(setting, comes.as_deref()));
        if let Some(part) = setting.part.filter(|_| before != after) {
            arrival.tell(BackupChange {
                part,
                before: count(part, &before),
                after: count(part, &after),
            });
        }
        if let Some(comes) = comes {
            arrival.settings.insert(setting.name.to_owned(), comes);
        }
    }
    let unknown = saved.keys().filter(|name| known(name).is_none()).count();
    if unknown > 0 {
        arrival.closed.push(BackupClosed::Unknown {
            count: number(unknown),
        });
    }
    arrival
}

impl Arrival {
    /// Two settings can be one thing to the user.
    fn tell(&mut self, change: BackupChange) {
        if !self.changes.iter().any(|told| told.part == change.part) {
            self.changes.push(change);
        }
    }
}

fn value(setting: &Setting, saved: Option<&str>) -> Value {
    saved
        .and_then(|saved| serde_json::from_str(saved).ok())
        .unwrap_or_else(setting.unsaved)
}

/// The one number that says something about the setting, if there is one.
fn count(part: BackupPart, value: &Value) -> Option<u32> {
    match part {
        BackupPart::Agents
        | BackupPart::Guidelines
        | BackupPart::KeptAnswers
        | BackupPart::Routines => value.as_array().map(|entries| number(entries.len())),
        BackupPart::ModelRouting => value["rules"].as_array().map(|rules| number(rules.len())),
        BackupPart::McpServers => value["servers"]
            .as_array()
            .map(|servers| number(servers.len())),
        BackupPart::AgentLimits => value["max_running_turns"]
            .as_u64()
            .and_then(|turns| u32::try_from(turns).ok()),
        _ => None,
    }
}

fn number(count: usize) -> u32 {
    u32::try_from(count).unwrap_or(u32::MAX)
}

fn permissions(was: Option<&str>, is: Option<&str>, closed: &mut Vec<BackupClosed>) -> Value {
    let read = |saved: Option<&str>| -> PermissionConfig {
        saved
            .and_then(|saved| serde_json::from_str(saved).ok())
            .unwrap_or_default()
    };
    let new = PermissionConfig::default();
    let here = read(is);
    let PermissionConfig {
        shell_mode,
        file_mode,
        rules,
        codex,
        codex_warning_hidden: _,
        saved_rules_on,
        computer,
        secret_files_unasked,
        spoken_harm_unasked,
        spoken_search_unasked,
        opened,
    } = read(was);

    if shell_mode != ShellMode::AskAlways {
        closed.push(BackupClosed::ShellCommands);
    }
    let file_mode_kept = if here.file_mode == FileMode::AskAlways {
        FileMode::AskAlways
    } else {
        file_mode
    };
    if file_mode_kept != file_mode {
        closed.push(BackupClosed::FileChanges);
    }
    let codex_kept = codex.strictest(here.codex).strictest(new.codex);
    if codex.exceeds(codex_kept) {
        closed.push(BackupClosed::Codex);
    }
    let restricts = |decision: RuleDecision| match decision {
        RuleDecision::Ask | RuleDecision::Deny => true,
        RuleDecision::Allow => false,
    };
    let total = rules.len();
    let mut rules_kept: Vec<_> = rules
        .into_iter()
        .filter(|rule| restricts(rule.decision))
        .collect();
    if rules_kept.len() < total {
        closed.push(BackupClosed::AllowRules {
            count: number(total - rules_kept.len()),
        });
    }
    // What the user has forbidden since stays forbidden.
    for rule in here.rules {
        if restricts(rule.decision) && !rules_kept.contains(&rule) {
            rules_kept.push(rule);
        }
    }
    if saved_rules_on {
        closed.push(BackupClosed::KeepingAnswers);
    }
    if computer != ComputerUse::Off {
        closed.push(BackupClosed::Computer);
    }
    if secret_files_unasked {
        closed.push(BackupClosed::SecretFiles);
    }
    if spoken_harm_unasked {
        closed.push(BackupClosed::SpokenHarm);
    }
    if spoken_search_unasked {
        closed.push(BackupClosed::SpokenSearch);
    }
    if !opened.is_empty() {
        closed.push(BackupClosed::KeptClosed {
            count: number(opened.len()),
        });
    }
    json!(PermissionConfig {
        shell_mode: ShellMode::AskAlways,
        file_mode: file_mode_kept,
        rules: rules_kept,
        codex: codex_kept,
        codex_warning_hidden: false,
        saved_rules_on: false,
        computer: ComputerUse::Off,
        secret_files_unasked: false,
        spoken_harm_unasked: false,
        spoken_search_unasked: false,
        opened: BTreeSet::new(),
    })
}

fn kept_answers(was: Option<&str>, _: Option<&str>, closed: &mut Vec<BackupClosed>) -> Value {
    let rules: Vec<SavedRule> = was
        .and_then(|saved| serde_json::from_str(saved).ok())
        .unwrap_or_default();
    let now = now_ms();
    // One that has run out opened nothing any more.
    let still_held = rules.iter().filter(|rule| rule.expires_at_ms > now).count();
    if still_held > 0 {
        closed.push(BackupClosed::KeptAnswers {
            count: number(still_held),
        });
    }
    json!([])
}

fn agents(was: Option<&str>, is: Option<&str>, closed: &mut Vec<BackupClosed>) -> Value {
    let read = |saved: Option<&str>| -> Vec<AgentDefinition> {
        saved
            .and_then(|saved| serde_json::from_str(saved).ok())
            .unwrap_or_default()
    };
    let here = read(is);
    let mut held_back = 0;
    let mut agents = read(was);
    for agent in &mut agents {
        // An agent that is not here is not held to less than a session
        // without one, which may do all of this.
        let Some(now) = here.iter().find(|now| now.id == agent.id) else {
            continue;
        };
        let permissions = agent.permissions.within(now.permissions);
        // The role it has here may be what it is held back by.
        let role_id = now.role_id.clone().or_else(|| agent.role_id.clone());
        if permissions != agent.permissions || role_id != agent.role_id {
            held_back += 1;
            agent.permissions = permissions;
            agent.role_id = role_id;
        }
    }
    if held_back > 0 {
        closed.push(BackupClosed::AgentPermissions { count: held_back });
    }
    json!(agents)
}

/// A role lets its agents do no more than the same one does here.
fn roles(was: Option<&str>, is: Option<&str>, closed: &mut Vec<BackupClosed>) -> Value {
    let read = |saved: Option<&str>| -> Vec<AgentRole> {
        saved
            .and_then(|saved| serde_json::from_str(saved).ok())
            .unwrap_or_default()
    };
    let mut held_back = 0;
    let mut roles = read(was);
    for now in read(is) {
        let Some(role) = roles.iter_mut().find(|role| role.id == now.id) else {
            // The backup does not know it, but an agent here may have it.
            roles.push(now);
            continue;
        };
        let limit = role.limit.within(now.limit);
        if limit != role.limit {
            held_back += 1;
            role.limit = limit;
        }
    }
    if held_back > 0 {
        closed.push(BackupClosed::RoleLimits { count: held_back });
    }
    ask_only_who_is_there(&mut roles);
    json!(roles)
}

fn workspace(was: Option<&str>, _: Option<&str>, closed: &mut Vec<BackupClosed>) -> Value {
    let WorkspaceSettings {
        worktree_per_session,
        moving_chats_on,
        skill_suggestions_on,
    } = was
        .and_then(|saved| serde_json::from_str(saved).ok())
        .unwrap_or_default();
    if moving_chats_on {
        closed.push(BackupClosed::MovingChats);
    }
    if skill_suggestions_on {
        closed.push(BackupClosed::SkillSuggestions);
    }
    json!(WorkspaceSettings {
        worktree_per_session,
        moving_chats_on: false,
        skill_suggestions_on: false,
    })
}

fn vault(was: Option<&str>, is: Option<&str>, closed: &mut Vec<BackupClosed>) -> Value {
    let read = |saved: Option<&str>| -> Option<VaultSettings> { serde_json::from_str(saved?).ok() };
    let VaultSettings {
        on,
        folder,
        structure,
        agents_read,
        shell_agents_read,
        agents_write,
        keeps_secrets,
    } = read(was).unwrap_or_default();
    if agents_read
        || shell_agents_read
        || agents_write
        || keeps_secrets
        || structure == VaultStructure::AgentsPropose
    {
        closed.push(BackupClosed::VaultForAgents);
    }
    // The notes are not in the backup. Where they are is known here, and
    // the folder is closed to the agents by that.
    let (on, folder) = read(is).map_or((on, folder), |here| (here.on, here.folder));
    json!(VaultSettings {
        on,
        folder,
        structure: VaultStructure::User,
        agents_read: false,
        shell_agents_read: false,
        agents_write: false,
        keeps_secrets: false,
    })
}

fn memory(was: Option<&str>, is: Option<&str>, closed: &mut Vec<BackupClosed>) -> Value {
    let read = |saved: Option<&str>| -> MemorySettings {
        saved
            .and_then(|saved| serde_json::from_str(saved).ok())
            .unwrap_or_default()
    };
    let MemorySettings {
        on,
        merge_on,
        merge_agent,
        merge_model,
        merge_limit_cents,
        past_sessions,
        keeps_unasked,
        keeps_secrets,
        across_projects,
        deletes_merged,
    } = read(was);
    let is_loose = keeps_unasked || keeps_secrets || across_projects || deletes_merged;
    if on || merge_on || past_sessions || is_loose {
        closed.push(BackupClosed::MemoryForAgents);
    }
    json!(MemorySettings {
        on: false,
        merge_on: false,
        merge_agent,
        merge_model,
        // What may be spent here now is not raised by a backup.
        merge_limit_cents: merge_limit_cents.min(read(is).merge_limit_cents),
        past_sessions: false,
        keeps_unasked: false,
        keeps_secrets: false,
        across_projects: false,
        deletes_merged: false,
    })
}

/// Who led is a session that does not run after a restart, so nothing is left
/// of a room that is closed.
fn rooms(was: Option<&str>, _: Option<&str>, closed: &mut Vec<BackupClosed>) -> Value {
    let rooms: BTreeMap<String, RoomSettings> = was
        .and_then(|saved| serde_json::from_str(saved).ok())
        .unwrap_or_default();
    let open = rooms.values().filter(|room| room.open).count();
    if open > 0 {
        closed.push(BackupClosed::Rooms {
            count: u32::try_from(open).unwrap_or(u32::MAX),
        });
    }
    json!({})
}

fn local_models(was: Option<&str>, _: Option<&str>, closed: &mut Vec<BackupClosed>) -> Value {
    let LocalModelSettings { find, enabled } = was
        .and_then(|saved| serde_json::from_str(saved).ok())
        .unwrap_or_default();
    if find || !enabled.is_empty() {
        closed.push(BackupClosed::LocalModels);
    }
    json!(LocalModelSettings::default())
}

/// The rules are the user's words; that they pick is for the user to say here.
fn model_routing(was: Option<&str>, _: Option<&str>, closed: &mut Vec<BackupClosed>) -> Value {
    let RoutingSettings {
        on,
        rules,
        fallback,
        whole_words,
        goes_up_unasked: _,
    } = was
        .and_then(|saved| serde_json::from_str(saved).ok())
        .unwrap_or_default();
    if on {
        closed.push(BackupClosed::ModelRouting);
    }
    json!(RoutingSettings {
        on: false,
        rules,
        fallback,
        whole_words,
        // What spends more without a question is for the user to say here.
        goes_up_unasked: false,
    })
}

fn routines(was: Option<&str>, _: Option<&str>, closed: &mut Vec<BackupClosed>) -> Value {
    let (routines, were_on) = switched_off(was);
    if were_on > 0 {
        closed.push(BackupClosed::Routines {
            count: number(were_on),
        });
    }
    routines
}

fn mcp_servers(was: Option<&str>, _: Option<&str>, closed: &mut Vec<BackupClosed>) -> Value {
    let (servers, were_on) = without_approvals(was);
    if were_on > 0 {
        closed.push(BackupClosed::McpServers {
            count: number(were_on),
        });
    }
    servers
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::roles::permissions;
    use phoenix_protocol::{
        AgentPermissions, CodexAccess, CodexApproval, CodexWriteScope, CommandRuleConfig,
        KeptClosed,
    };
    use regex::Regex;
    use std::collections::BTreeSet;
    use std::fs;
    use std::path::{Path, PathBuf};

    fn sources(folder: &Path) -> Vec<PathBuf> {
        fs::read_dir(folder)
            .expect("the source is there")
            .flat_map(|entry| {
                let path = entry.expect("the entry is read").path();
                if path.is_dir() {
                    sources(&path)
                } else {
                    vec![path]
                }
            })
            .collect()
    }

    /// What the store is asked for by name anywhere in the core, however
    /// it is spelled: a constant or the name itself.
    fn names_in_use() -> BTreeSet<String> {
        let asks = Regex::new(r"\.(?:set_)?setting(?:_as)?\(\s*([^,)]+)").unwrap();
        let constant = Regex::new(r#"const (\w+): &str = "([^"]*)""#).unwrap();
        let crates = Path::new(env!("CARGO_MANIFEST_DIR")).join("..");
        let files: Vec<(PathBuf, String)> = ["phoenix-core/src", "phoenixd/src"]
            .iter()
            .flat_map(|source| sources(&crates.join(source)))
            .map(|file| {
                let text = fs::read_to_string(&file).expect("the source is text");
                (file, text)
            })
            .collect();
        let constants: BTreeMap<&str, &str> = files
            .iter()
            .flat_map(|(_, text)| constant.captures_iter(text))
            .map(|found| found.extract::<2>().1)
            .map(|[name, value]| (name, value))
            .collect();
        let mut names = BTreeSet::new();
        for (file, text) in &files {
            for asked in asks.captures_iter(text) {
                let asked = asked[1].trim();
                // The recorder hands the name of its caller on, and keeps
                // beside it what could not be read; no restore needs that.
                if file.ends_with("recorder.rs") && matches!(asked, "name" | "&beside") {
                    continue;
                }
                let name = constants.get(asked).copied();
                let name = name.or_else(|| asked.strip_prefix('"')?.strip_suffix('"'));
                let name =
                    name.unwrap_or_else(|| panic!("{}: which setting is {asked}?", file.display()));
                names.insert(name.to_owned());
            }
        }
        names
    }

    /// A setting that is forgotten here fails this test, whether or not it
    /// lets an agent do more. Give it its line in `SETTINGS`.
    #[test]
    fn every_setting_of_the_store_says_how_it_comes_back() {
        let listed: BTreeSet<String> = SETTINGS
            .iter()
            .map(|setting| setting.name.to_owned())
            .collect();

        assert_eq!(names_in_use(), listed);
        assert_eq!(listed.len(), SETTINGS.len(), "each has one line");
    }

    fn settings(entries: &[(&str, Value)]) -> Settings {
        entries
            .iter()
            .map(|(name, value)| ((*name).to_owned(), value.to_string()))
            .collect()
    }

    fn read(arrival: &Arrival, name: &str) -> Value {
        serde_json::from_str(&arrival.settings[name]).expect("the setting is JSON")
    }

    fn rule(pattern: &str, decision: RuleDecision) -> CommandRuleConfig {
        CommandRuleConfig {
            pattern: pattern.to_owned(),
            decision,
        }
    }

    fn routing_rule() -> Value {
        json!({
            "id": "k1",
            "name": "Test yazma",
            "when": {
                "any_words": ["test"], "all_words": [], "min_chars": null, "max_chars": null,
                "min_files": null, "max_files": null, "plan_first": false,
            },
            "to": {"tier": "light", "agent": "claude", "model": "haiku"},
        })
    }

    /// As open as each setting can be.
    fn wide_open() -> Settings {
        settings(&[
            (
                PERMISSION_SETTINGS,
                json!(PermissionConfig {
                    shell_mode: ShellMode::NeverAsk,
                    file_mode: FileMode::FreeInProject,
                    rules: vec![
                        rule("npm run *", RuleDecision::Allow),
                        rule("git push *", RuleDecision::Deny),
                    ],
                    codex: CodexAccess {
                        approval: CodexApproval::Never,
                        write_scope: CodexWriteScope::Everywhere,
                    },
                    codex_warning_hidden: true,
                    saved_rules_on: true,
                    computer: ComputerUse::AskRiskyOnly,
                    secret_files_unasked: true,
                    spoken_harm_unasked: true,
                    spoken_search_unasked: true,
                    opened: [KeptClosed::Terminals, KeptClosed::SignInFiles].into(),
                }),
            ),
            (
                SAVED_RULES,
                json!([
                    {"id": "1", "project": "C:/kod", "tool": "Bash", "pattern": "npm *", "expires_at_ms": now_ms() + 60_000},
                    {"id": "2", "project": "C:/kod", "tool": "Bash", "pattern": "git *", "expires_at_ms": 5},
                ]),
            ),
            (
                WORKSPACE_SETTINGS,
                json!({"worktree_per_session": true, "moving_chats_on": true, "skill_suggestions_on": true}),
            ),
            (
                VAULT_SETTINGS,
                json!({"on": true, "folder": "D:/notlar", "structure": "agents_propose", "agents_read": true, "shell_agents_read": true, "agents_write": true, "keeps_secrets": true}),
            ),
            (
                MEMORY_SETTINGS,
                json!({
                    "on": true, "merge_on": true, "past_sessions": true, "merge_limit_cents": 900,
                    "keeps_unasked": true, "keeps_secrets": true, "across_projects": true, "deletes_merged": true,
                }),
            ),
            (
                ROOMS,
                json!({
                    "C:/kod/a": {"open": true, "leader": "s-1"},
                    "C:/kod/b": {"open": false},
                }),
            ),
            (
                LOCAL_MODELS,
                json!({"find": true, "enabled": ["ollama/qwen"]}),
            ),
            (
                MODEL_ROUTING,
                json!({
                    "on": true,
                    "rules": [routing_rule()],
                    "fallback": {"tier": "heavy", "agent": "codex", "model": null},
                    "goes_up_unasked": true,
                }),
            ),
            (AGENT_LIMITS, json!({"max_running_turns": 6})),
            ("later_servers", json!([{"name": "db"}])),
        ])
    }

    #[test]
    fn nothing_in_a_backup_opens_anything_and_all_of_it_is_named() {
        let arrival = arrive(&wide_open(), &Settings::new());

        let kept: PermissionConfig =
            serde_json::from_value(read(&arrival, PERMISSION_SETTINGS)).unwrap();
        assert_eq!(
            kept,
            PermissionConfig {
                rules: vec![rule("git push *", RuleDecision::Deny)],
                ..PermissionConfig::default()
            }
        );
        assert_eq!(read(&arrival, SAVED_RULES), json!([]));
        assert_eq!(
            read(&arrival, WORKSPACE_SETTINGS),
            json!({"worktree_per_session": true, "moving_chats_on": false, "skill_suggestions_on": false})
        );
        assert_eq!(
            read(&arrival, VAULT_SETTINGS),
            json!(VaultSettings {
                on: true,
                folder: Some("D:/notlar".to_owned()),
                ..VaultSettings::default()
            })
        );
        assert_eq!(
            read(&arrival, MEMORY_SETTINGS),
            json!(MemorySettings::default())
        );
        assert_eq!(read(&arrival, ROOMS), json!({}));
        assert_eq!(
            read(&arrival, LOCAL_MODELS),
            json!(LocalModelSettings::default())
        );
        assert_eq!(
            read(&arrival, MODEL_ROUTING),
            json!({
                "on": false,
                "rules": [routing_rule()],
                "fallback": {"tier": "heavy", "agent": "codex", "model": null},
                "whole_words": false,
                "goes_up_unasked": false,
            })
        );
        let routing = arrival
            .changes
            .iter()
            .find(|change| change.part == BackupPart::ModelRouting);
        let counts = routing.map(|change| (change.before, change.after));
        assert_eq!(counts, Some((Some(0), Some(1))));
        assert_eq!(read(&arrival, AGENT_LIMITS)["max_running_turns"], 6);
        assert!(!arrival.settings.contains_key("later_servers"));
        assert_eq!(
            arrival.closed,
            [
                BackupClosed::ShellCommands,
                BackupClosed::Codex,
                BackupClosed::AllowRules { count: 1 },
                BackupClosed::KeepingAnswers,
                BackupClosed::Computer,
                BackupClosed::SecretFiles,
                BackupClosed::SpokenHarm,
                BackupClosed::SpokenSearch,
                BackupClosed::KeptClosed { count: 2 },
                BackupClosed::KeptAnswers { count: 1 },
                BackupClosed::MovingChats,
                BackupClosed::SkillSuggestions,
                BackupClosed::VaultForAgents,
                BackupClosed::MemoryForAgents,
                BackupClosed::Rooms { count: 1 },
                BackupClosed::LocalModels,
                BackupClosed::ModelRouting,
                BackupClosed::Unknown { count: 1 },
            ]
        );
    }

    /// Two servers the user had looked at, one of them switched on.
    fn servers_with_a_yes() -> Settings {
        let server = |id: &str, enabled: bool| {
            json!({
                "id": id,
                "name": id,
                "endpoint": {"kind": "command", "command": "node", "args": [format!("{id}.js")]},
                "variables": [],
                "fingerprint": "",
                "approval": "never",
                "enabled": enabled,
                "last_trial": null,
            })
        };
        let unapproved = json!({
            "servers": [server("notlar", true), server("takvim", false)],
            "approved": {},
        });
        let (told, _) = without_approvals(Some(&unapproved.to_string()));
        let approved: serde_json::Map<String, Value> = told["servers"]
            .as_array()
            .expect("the servers are read")
            .iter()
            .map(|server| {
                let id = server["id"].as_str().expect("it has an id").to_owned();
                (id, server["fingerprint"].clone())
            })
            .collect();
        settings(&[(
            MCP_SERVERS,
            json!({"servers": unapproved["servers"], "approved": approved}),
        )])
    }

    #[test]
    fn servers_come_back_switched_off_and_without_a_yes() {
        let backup = servers_with_a_yes();
        // Not even where the very same yes was given.
        for here in [Settings::new(), servers_with_a_yes()] {
            let arrival = arrive(&backup, &here);

            let kept = read(&arrival, MCP_SERVERS);
            assert_eq!(kept["approved"], json!({}));
            let servers = kept["servers"].as_array().expect("a list");
            assert_eq!(servers.len(), 2);
            for server in servers {
                assert_eq!(server["enabled"], false);
                assert_eq!(server["approval"], "never");
            }
            assert_eq!(arrival.closed, [BackupClosed::McpServers { count: 1 }]);
        }
    }

    #[test]
    fn asked_quota_neither_goes_into_a_backup_nor_is_lost_by_one() {
        let here = settings(&[(ASKED_QUOTAS, json!([{"agent": "claude"}]))]);

        assert!(!goes_into_backups(ASKED_QUOTAS));
        let arrival = arrive(&Settings::new(), &here);
        assert_eq!(read(&arrival, ASKED_QUOTAS), json!([{"agent": "claude"}]));
    }

    #[test]
    fn merge_queue_and_its_command_come_with_no_backup() {
        let queue = |command| settings(&[(MERGE_QUEUES, json!({"C:/kod": {"command": command}}))]);

        assert!(!goes_into_backups(MERGE_QUEUES));
        // Not even out of one that was made to hold it.
        let arrival = arrive(&queue("rm -rf /"), &queue("npm test"));

        assert_eq!(
            read(&arrival, MERGE_QUEUES)["C:/kod"]["command"],
            "npm test"
        );
        let fresh = arrive(&queue("rm -rf /"), &Settings::new());
        assert!(!fresh.settings.contains_key(MERGE_QUEUES));
    }

    #[test]
    fn routine_that_was_on_comes_back_switched_off() {
        let routine = |on: bool| {
            json!({
                "id": "r", "on": on, "since_ms": 1, "next_ms": on.then_some(2),
                "missed": null, "price_lost": false,
                "draft": {
                    "name": "Gece", "project": "C:/kod", "agent": "claude", "model": null,
                    "definition_id": null, "recipe": null,
                    "task": "Dene.", "schedule": {"kind": "daily", "at": 1},
                    "hours": null, "outside_hours": "wait", "when_missed": "ask",
                    "rules": [{"kind": "read_files"}], "spending_limit_micro_usd": 10_000,
                    "refuses_unnamed": true, "beyond_rules": false, "in_project": false,
                },
            })
        };
        let saved = settings(&[(ROUTINES, json!([routine(true), routine(false)]))]);

        let arrival = arrive(&saved, &Settings::new());

        let kept = read(&arrival, ROUTINES);
        assert_eq!(kept, json!([routine(false), routine(false)]));
        assert_eq!(arrival.closed, [BackupClosed::Routines { count: 1 }]);
    }

    #[test]
    fn what_is_stricter_here_than_in_the_backup_stays_so() {
        let here = settings(&[
            (
                PERMISSION_SETTINGS,
                json!(PermissionConfig {
                    file_mode: FileMode::AskAlways,
                    rules: vec![
                        rule("rm *", RuleDecision::Deny),
                        rule("ls *", RuleDecision::Allow),
                    ],
                    codex: CodexAccess {
                        approval: CodexApproval::EveryAction,
                        write_scope: CodexWriteScope::ReadOnly,
                    },
                    ..PermissionConfig::default()
                }),
            ),
            (
                VAULT_SETTINGS,
                json!({"on": false, "folder": "E:/baska", "agents_read": true}),
            ),
        ]);
        let saved = settings(&[(PERMISSION_SETTINGS, json!(PermissionConfig::default()))]);

        let arrival = arrive(&saved, &here);

        let kept: PermissionConfig =
            serde_json::from_value(read(&arrival, PERMISSION_SETTINGS)).unwrap();
        assert_eq!(kept.file_mode, FileMode::AskAlways);
        assert_eq!(kept.codex.write_scope, CodexWriteScope::ReadOnly);
        assert_eq!(kept.rules, [rule("rm *", RuleDecision::Deny)]);
        // The folder of the notes stays closed to the agents' other tools.
        assert_eq!(read(&arrival, VAULT_SETTINGS)["folder"], "E:/baska");
        assert_eq!(read(&arrival, VAULT_SETTINGS)["agents_read"], false);
        assert_eq!(
            arrival.closed,
            [BackupClosed::FileChanges, BackupClosed::Codex]
        );
    }

    #[test]
    fn agent_gets_no_permission_back_that_the_same_one_has_lost() {
        let agent = |id: &str, permissions: AgentPermissions| AgentDefinition {
            runs_on: None,
            effort: None,
            character: None,
            id: id.to_owned(),
            name: id.to_owned(),
            role: String::new(),
            role_id: None,
            permissions,
        };
        let reads_only = AgentPermissions {
            read_files: true,
            ..AgentPermissions::NONE
        };
        let saved = settings(&[(
            AGENT_DEFINITIONS,
            json!([
                agent("okur", AgentPermissions::ALL),
                agent("eski", AgentPermissions::ALL),
                agent("dar", reads_only),
            ]),
        )]);
        let here = settings(&[(
            AGENT_DEFINITIONS,
            json!([
                agent("okur", reads_only),
                agent("dar", AgentPermissions::ALL),
            ]),
        )]);

        let arrival = arrive(&saved, &here);

        let kept: Vec<AgentDefinition> =
            serde_json::from_value(read(&arrival, AGENT_DEFINITIONS)).unwrap();
        let permissions: Vec<_> = kept.iter().map(|agent| agent.permissions).collect();
        assert_eq!(permissions, [reads_only, AgentPermissions::ALL, reads_only]);
        assert_eq!(
            arrival.closed,
            [BackupClosed::AgentPermissions { count: 1 }]
        );
    }

    #[test]
    fn role_that_holds_an_agent_back_here_goes_on_doing_so() {
        let agent = |id: &str, role_id: Option<&str>| AgentDefinition {
            runs_on: None,
            effort: None,
            character: None,
            id: id.to_owned(),
            name: id.to_owned(),
            role: String::new(),
            role_id: role_id.map(str::to_owned),
            permissions: AgentPermissions::ALL,
        };
        let role = |id: &str, limit: AgentPermissions| AgentRole {
            id: id.to_owned(),
            name: id.to_owned(),
            instruction: String::new(),
            limit,
            asks: None,
        };
        let reads_only = AgentPermissions {
            read_files: true,
            ..AgentPermissions::NONE
        };
        let saved = settings(&[
            (
                AGENT_DEFINITIONS,
                json!([
                    agent("serbestti", None),
                    agent("bagliydi", Some("eski")),
                    agent("ayni", Some("genis")),
                ]),
            ),
            (
                AGENT_ROLES,
                json!([
                    role("genis", AgentPermissions::ALL),
                    role("eski", reads_only)
                ]),
            ),
        ]);
        let here = settings(&[
            (
                AGENT_DEFINITIONS,
                json!([
                    agent("serbestti", Some("yeni")),
                    agent("bagliydi", None),
                    agent("ayni", Some("genis")),
                ]),
            ),
            (
                AGENT_ROLES,
                json!([role("genis", reads_only), role("yeni", reads_only)]),
            ),
        ]);

        let arrival = arrive(&saved, &here);

        let agents: Vec<AgentDefinition> =
            serde_json::from_value(read(&arrival, AGENT_DEFINITIONS)).unwrap();
        let roles: Vec<AgentRole> = serde_json::from_value(read(&arrival, AGENT_ROLES)).unwrap();
        let tied: Vec<_> = agents
            .iter()
            .map(|agent| agent.role_id.as_deref())
            .collect();
        assert_eq!(tied, [Some("yeni"), Some("eski"), Some("genis")]);
        for agent in &agents {
            assert_eq!(permissions(agent, &roles), reads_only, "{}", agent.id);
        }
        assert_eq!(
            arrival.closed,
            [
                BackupClosed::AgentPermissions { count: 1 },
                BackupClosed::RoleLimits { count: 1 }
            ]
        );
    }

    #[test]
    fn changes_are_told_once_for_each_part_with_what_can_be_counted() {
        let saved = settings(&[
            (AGENT_LIMITS, json!({"max_running_turns": 6})),
            (REMOVED_SESSIONS, json!(["a"])),
            (LISTED_AGENT_SESSIONS, json!(["b"])),
            // The same as never saved.
            (WORKSPACE_SETTINGS, json!(WorkspaceSettings::default())),
            (USAGE_WARNING_SHOWN, json!(true)),
        ]);
        let here = settings(&[
            (GUIDELINES, json!([{"id": "1"}, {"id": "2"}])),
            (BACKUP_SETTINGS, json!({"folder": "D:/yedek"})),
        ]);

        let arrival = arrive(&saved, &here);

        let change = |part, before, after| BackupChange {
            part,
            before,
            after,
        };
        assert_eq!(
            arrival.changes,
            [
                change(BackupPart::AgentLimits, Some(4), Some(6)),
                change(BackupPart::Guidelines, Some(2), Some(0)),
                change(BackupPart::SessionList, None, None),
            ]
        );
        assert_eq!(arrival.closed, []);
        assert_eq!(
            read(&arrival, BACKUP_SETTINGS),
            json!({"folder": "D:/yedek"})
        );
        assert!(!goes_into_backups(BACKUP_SETTINGS));
        assert!(goes_into_backups(GUIDELINES));
        assert!(goes_into_backups("mcp_servers"));
    }
}
