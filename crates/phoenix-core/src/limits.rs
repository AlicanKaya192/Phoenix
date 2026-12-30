//! The policy file of this computer, and what it leaves of the user's
//! settings. Phoenix only reads the file.
//!
//! What the user chose stays in the store as it was; what holds is the
//! stricter of the choice and the limit. A choice is therefore handed out
//! only by [`Chosen::within`], and one that goes past a limit is refused,
//! not cut down.

use crate::core::PermissionSettings;
use crate::session::lock;
use phoenix_permission::{Ceiling, RuleDecision};
use phoenix_protocol::{
    AgentKind, ComputerUse, LocalModelSettings, MemorySettings, NetworkAccess, PolicyLimits,
    PolicyProblem, PolicyReport, PolicyState, VaultSettings, WorkspaceSettings, read_policy,
};
use serde_json::json;
use std::fs::{self, File};
use std::io::{ErrorKind, Read};
use std::mem;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

/// Far more than every key needs, in bytes.
const SIZE_LIMIT: u64 = 64 * 1024;

/// Something the policy file allows or does not allow as a whole.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Surface {
    /// Agents of this provider.
    Provider(AgentKind),
    McpServers,
    MergeQueue,
    RemoteAccess,
    Triggers,
    Routines,
    Plugins,
    LocalApi,
    WebPage,
    Bridge,
    FinishNotice,
    Watcher,
    Browser,
}

/// Where the policy file is looked for.
#[derive(Debug, Default)]
enum Place {
    /// Nowhere: this core was not told to look.
    #[default]
    None,
    At(PathBuf),
    /// The system did not say.
    Unknown,
}

#[derive(Debug)]
struct Found {
    place: Place,
    state: PolicyState,
    limits: PolicyLimits,
}

/// What the policy file said when it was last read.
#[derive(Debug)]
pub struct Limits {
    found: Mutex<Found>,
}

impl Default for Limits {
    fn default() -> Self {
        Self {
            found: Mutex::new(look(Place::None)),
        }
    }
}

impl Limits {
    /// Reads the file at `path` now, and again whenever it is asked to.
    /// `None` stands for a system that did not say where the file belongs.
    pub(crate) fn follow(&self, path: Option<PathBuf>) {
        *lock(&self.found) = look(path.map_or(Place::Unknown, Place::At));
    }

    pub(crate) fn read_again(&self) {
        let mut found = lock(&self.found);
        *found = look(mem::take(&mut found.place));
    }

    pub fn allows(&self, surface: Surface) -> bool {
        let limits = self.now();
        match surface {
            Surface::Provider(agent) => limits.providers.contains(&agent),
            Surface::McpServers => limits.mcp_servers,
            Surface::MergeQueue => limits.merge_queue,
            Surface::RemoteAccess => limits.remote_access,
            Surface::Triggers => limits.triggers,
            Surface::Routines => limits.routines,
            Surface::Browser => limits.agent_browser,
            Surface::Plugins => limits.plugins,
            Surface::LocalApi => limits.local_api,
            Surface::WebPage => limits.web_page,
            Surface::Bridge => limits.bridge,
            Surface::FinishNotice => limits.finish_notice,
            Surface::Watcher => limits.watcher,
        }
    }

    /// How far agents may reach the network at most.
    pub fn network(&self) -> NetworkAccess {
        self.now().network
    }

    pub fn report(&self) -> PolicyReport {
        let found = lock(&self.found);
        PolicyReport {
            path: match &found.place {
                Place::At(path) => path.display().to_string(),
                Place::None | Place::Unknown => String::new(),
            },
            state: found.state,
            limits: found.limits.clone(),
        }
    }

    /// The policy file, while there is one.
    pub fn file(&self) -> Option<PathBuf> {
        let found = lock(&self.found);
        match &found.place {
            Place::At(path) if found.state != PolicyState::Absent => Some(path.clone()),
            _ => None,
        }
    }

    /// The folder of the policy file, there or not: no agent puts one there.
    pub(crate) fn folder(&self) -> Option<PathBuf> {
        let found = lock(&self.found);
        let Place::At(path) = &found.place else {
            return None;
        };
        Some(path.parent().unwrap_or(path).to_owned())
    }

    /// What a session of `agent` is held to call by call.
    pub(crate) fn ceiling(&self, agent: AgentKind) -> Ceiling {
        let limits = self.now();
        Ceiling {
            agent_allowed: limits.providers.contains(&agent),
            shell_mode: limits.shell_mode,
            file_mode: limits.file_mode,
            mcp_servers: limits.mcp_servers,
        }
    }

    fn now(&self) -> PolicyLimits {
        lock(&self.found).limits.clone()
    }
}

fn look(place: Place) -> Found {
    let read = match &place {
        Place::None => Ok(None),
        Place::Unknown => Err((PolicyProblem::PlaceUnknown, None)),
        Place::At(path) => match text_at(path) {
            Ok(Some(text)) => read_policy(&text).map(Some),
            Ok(None) => Ok(None),
            Err(problem) => Err((problem, None)),
        },
    };
    let (state, limits) = match read {
        Ok(Some(limits)) => (PolicyState::Active, limits),
        Ok(None) => (PolicyState::Absent, PolicyLimits::widest()),
        Err((problem, line)) => (
            PolicyState::Broken { problem, line },
            PolicyLimits::strictest(),
        ),
    };
    Found {
        place,
        state,
        limits,
    }
}

/// The text of the file; `None` when there is no such file, and only then.
fn text_at(path: &Path) -> Result<Option<String>, PolicyProblem> {
    // Someone else may decide where a link leads.
    let folder_is_link = path
        .parent()
        .and_then(|folder| fs::symlink_metadata(folder).ok())
        .is_some_and(|folder| folder.is_symlink());
    if folder_is_link {
        return Err(PolicyProblem::NotAFile);
    }
    let found = match fs::symlink_metadata(path) {
        Ok(found) => found,
        Err(error) if error.kind() == ErrorKind::NotFound => return Ok(None),
        Err(_) => return Err(PolicyProblem::Unreadable),
    };
    if !found.is_file() {
        return Err(PolicyProblem::NotAFile);
    }
    let mut bytes = Vec::new();
    File::open(path)
        // One byte more than allowed tells a file that is too large.
        .and_then(|file| file.take(SIZE_LIMIT + 1).read_to_end(&mut bytes))
        .map_err(|_| PolicyProblem::Unreadable)?;
    if bytes.len() as u64 > SIZE_LIMIT {
        return Err(PolicyProblem::TooLarge);
    }
    String::from_utf8(bytes)
        .map(Some)
        .map_err(|_| PolicyProblem::NotText)
}

/// A setting the policy file can hold down.
pub(crate) trait Limited: Clone {
    /// As the store keeps it.
    fn to_saved(&self) -> String;

    /// What is left of it. It is taken apart field by field, so a new field
    /// does not compile until it is decided whether a limit holds it.
    fn within(self, limits: &PolicyLimits) -> Self;

    /// What to keep when someone who was shown `shown` in place of `before`
    /// chose `self`: a field they left as shown stays what it was.
    fn in_place_of(self, before: &Self, shown: &Self) -> Self;
}

/// The choice goes past what the policy file allows.
#[derive(Debug)]
pub(crate) struct PastLimit;

/// What the user chose, whatever the policy file allows of it. It can be
/// saved, but not looked at.
#[derive(Debug)]
pub(crate) struct Chosen<T>(T);

impl<T: Limited> Chosen<T> {
    pub(crate) fn new(choice: T) -> Self {
        Self(choice)
    }

    /// What holds now.
    pub(crate) fn within(&self, limits: &Limits) -> T {
        self.0.clone().within(&limits.now())
    }

    /// The choice after the user, who was shown what holds, chose `wanted`.
    pub(crate) fn changed_to(&self, wanted: T, limits: &Limits) -> Result<Self, PastLimit> {
        let limits = limits.now();
        if wanted.clone().within(&limits).to_saved() != wanted.to_saved() {
            return Err(PastLimit);
        }
        let shown = self.0.clone().within(&limits);
        Ok(Self(wanted.in_place_of(&self.0, &shown)))
    }

    pub(crate) fn to_saved(&self) -> String {
        self.0.to_saved()
    }
}

/// `wanted`, or `before` where the user left what was shown.
fn field<T: PartialEq + Clone>(wanted: T, before: &T, shown: &T) -> T {
    if wanted == *shown {
        before.clone()
    } else {
        wanted
    }
}

impl Limited for PermissionSettings {
    fn to_saved(&self) -> String {
        json!(self.to_config()).to_string()
    }

    fn within(self, limits: &PolicyLimits) -> Self {
        let Self {
            shell_mode,
            file_mode,
            mut rules,
            codex,
            // It says only that a warning was read.
            codex_warning_hidden,
            saved_rules_on,
            computer,
            // No limit of the policy file is about these.
            secret_files_unasked,
            spoken_harm_unasked,
            spoken_search_unasked,
            opened,
        } = self;
        rules.retain(|rule| limits.allow_rules || rule.decision() != RuleDecision::Allow);
        Self {
            shell_mode: shell_mode.min(limits.shell_mode),
            file_mode: file_mode.min(limits.file_mode),
            rules,
            codex: codex.strictest(limits.codex),
            codex_warning_hidden,
            saved_rules_on: saved_rules_on && limits.saved_rules,
            computer: if limits.computer_use {
                computer
            } else {
                ComputerUse::Off
            },
            secret_files_unasked,
            spoken_harm_unasked,
            spoken_search_unasked,
            opened,
        }
    }

    fn in_place_of(self, before: &Self, shown: &Self) -> Self {
        let mut rules = self.rules;
        // The user was not shown these, so they did not remove them.
        let hidden = before
            .rules
            .iter()
            .filter(|rule| rule.decision() == RuleDecision::Allow)
            .filter(|_| shown.rules.len() < before.rules.len());
        rules.extend(hidden.cloned());
        let mut codex = self.codex;
        codex.approval = field(
            codex.approval,
            &before.codex.approval,
            &shown.codex.approval,
        );
        codex.write_scope = field(
            codex.write_scope,
            &before.codex.write_scope,
            &shown.codex.write_scope,
        );
        Self {
            shell_mode: field(self.shell_mode, &before.shell_mode, &shown.shell_mode),
            file_mode: field(self.file_mode, &before.file_mode, &shown.file_mode),
            rules,
            codex,
            codex_warning_hidden: self.codex_warning_hidden,
            saved_rules_on: field(
                self.saved_rules_on,
                &before.saved_rules_on,
                &shown.saved_rules_on,
            ),
            computer: field(self.computer, &before.computer, &shown.computer),
            secret_files_unasked: self.secret_files_unasked,
            spoken_harm_unasked: self.spoken_harm_unasked,
            spoken_search_unasked: self.spoken_search_unasked,
            opened: self.opened,
        }
    }
}

impl Limited for WorkspaceSettings {
    fn to_saved(&self) -> String {
        json!(self).to_string()
    }

    fn within(self, limits: &PolicyLimits) -> Self {
        let Self {
            // Where a session works opens nothing.
            worktree_per_session,
            moving_chats_on,
            // Only the user adds what is suggested.
            skill_suggestions_on,
        } = self;
        Self {
            worktree_per_session,
            moving_chats_on: moving_chats_on && limits.moving_chats,
            skill_suggestions_on,
        }
    }

    fn in_place_of(self, before: &Self, shown: &Self) -> Self {
        Self {
            worktree_per_session: self.worktree_per_session,
            skill_suggestions_on: self.skill_suggestions_on,
            moving_chats_on: field(
                self.moving_chats_on,
                &before.moving_chats_on,
                &shown.moving_chats_on,
            ),
        }
    }
}

impl Limited for VaultSettings {
    fn to_saved(&self) -> String {
        json!(self).to_string()
    }

    fn within(self, limits: &PolicyLimits) -> Self {
        let Self {
            // The vault itself is the user's, and so is where it is.
            on,
            folder,
            // How agents write says nothing about whether they may.
            structure,
            agents_read,
            shell_agents_read,
            agents_write,
            keeps_secrets,
        } = self;
        let is_allowed = limits.vault_for_agents;
        Self {
            on,
            folder,
            structure,
            agents_read: agents_read && is_allowed,
            shell_agents_read: shell_agents_read && is_allowed,
            agents_write: agents_write && is_allowed,
            keeps_secrets,
        }
    }

    fn in_place_of(self, before: &Self, shown: &Self) -> Self {
        Self {
            agents_read: field(self.agents_read, &before.agents_read, &shown.agents_read),
            shell_agents_read: field(
                self.shell_agents_read,
                &before.shell_agents_read,
                &shown.shell_agents_read,
            ),
            agents_write: field(self.agents_write, &before.agents_write, &shown.agents_write),
            ..self
        }
    }
}

impl Limited for MemorySettings {
    fn to_saved(&self) -> String {
        json!(self).to_string()
    }

    fn within(self, limits: &PolicyLimits) -> Self {
        let Self {
            on,
            merge_on,
            // Neither whose model it is nor what it may cost turns it on.
            merge_agent,
            merge_model,
            merge_limit_cents,
            past_sessions,
            // Without the memory none of these does anything.
            keeps_unasked,
            keeps_secrets,
            across_projects,
            deletes_merged,
        } = self;
        Self {
            on: on && limits.memory_for_agents,
            merge_on: merge_on && limits.memory_for_agents,
            merge_agent,
            merge_model,
            merge_limit_cents,
            past_sessions: past_sessions && limits.memory_for_agents,
            keeps_unasked,
            keeps_secrets,
            across_projects,
            deletes_merged,
        }
    }

    fn in_place_of(self, before: &Self, shown: &Self) -> Self {
        Self {
            on: field(self.on, &before.on, &shown.on),
            merge_on: field(self.merge_on, &before.merge_on, &shown.merge_on),
            past_sessions: field(
                self.past_sessions,
                &before.past_sessions,
                &shown.past_sessions,
            ),
            ..self
        }
    }
}

impl Limited for LocalModelSettings {
    fn to_saved(&self) -> String {
        json!(self).to_string()
    }

    fn within(self, limits: &PolicyLimits) -> Self {
        let Self { find, enabled } = self;
        if !limits.providers.contains(&AgentKind::Local) {
            return Self::default();
        }
        Self { find, enabled }
    }

    fn in_place_of(self, before: &Self, shown: &Self) -> Self {
        Self {
            find: field(self.find, &before.find, &shown.find),
            enabled: field(self.enabled, &before.enabled, &shown.enabled),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::backup::setting_names;
    use phoenix_protocol::{
        CodexAccess, CodexApproval, CodexWriteScope, CommandRuleConfig, FileMode, KeptClosed,
        PermissionConfig, ShellMode, VaultStructure,
    };
    use regex::Regex;
    use std::collections::{BTreeMap, BTreeSet};

    /// How the policy file holds each setting of the store.
    enum Held {
        /// Handed out only through [`Chosen`].
        Chosen,
        /// Read as it is, and held where it is used.
        WhereUsed,
        /// It lets no agent do more, and nothing leaves the computer by it.
        OpensNothing,
    }

    const SETTINGS: &[(&str, Held)] = &[
        ("permission_settings", Held::Chosen),
        ("workspace_settings", Held::Chosen),
        ("vault_settings", Held::Chosen),
        ("memory_settings", Held::Chosen),
        ("local_models", Held::Chosen),
        // By `McpServers::are_allowed`, and call by call by the ceiling.
        ("mcp_servers", Held::WhereUsed),
        // By `Shared::present_in`: a provider that is shut out has no agent
        // in a room, and a turn there is held to the ceiling like any other.
        ("rooms", Held::WhereUsed),
        // By `MergeQueues::is_allowed`, before each trial too.
        ("merge_queues", Held::WhereUsed),
        // By the switch that applies them, and by the ceiling for commands.
        ("saved_rules", Held::WhereUsed),
        // By the ceiling: a definition only takes away from what is allowed.
        ("agent_definitions", Held::WhereUsed),
        ("agent_roles", Held::WhereUsed),
        // By the core: a rule that picks a provider that is shut out stops
        // the job, and nothing of it is started.
        ("model_routing", Held::WhereUsed),
        // By `Routines::due`, before each run, and by the ceiling in it.
        ("routines", Held::WhereUsed),
        ("routine_runs", Held::OpensNothing),
        // By `Routines::task_to_start`, before each task.
        ("batches", Held::WhereUsed),
        // An approval opens nothing by itself: a run does, and it is held.
        ("recipes", Held::OpensNothing),
        // By `LaterMessages::take_due`, before each goes out.
        ("later_messages", Held::WhereUsed),
        // By `Triggers::is_allowed`, before each request, hook and turn.
        ("triggers", Held::WhereUsed),
        // By `Plugins::to_run` and, for their tools, by `McpServers`.
        ("plugins", Held::WhereUsed),
        // By `AgentBrowsers::is_on`, before each step.
        ("browser", Held::WhereUsed),
        // They are filled in only in a step of that browser.
        ("logins", Held::WhereUsed),
        // By the ceiling, call by call as for any agent: a container only takes
        // away what one could reach.
        ("containers", Held::WhereUsed),
        // By `LocalApi::is_on`, for every request.
        ("local_api", Held::WhereUsed),
        // By `WebPage::is_on` and, for each request, by `WebPage::decides`.
        ("web_page", Held::WhereUsed),
        // By `Phones::rights_of`, for every call and event.
        ("phones", Held::WhereUsed),
        // An agent may start there; what it does is held like anywhere else.
        ("trusted_folders", Held::OpensNothing),
        // By `Bridge::is_on`, before anybody is heard or answered.
        ("bridge", Held::WhereUsed),
        // By `FinishNotices::is_on`, before each one.
        ("finish_notice", Held::WhereUsed),
        // By `Watcher::watching`, before each look.
        ("watcher", Held::WhereUsed),
        ("agent_limits", Held::OpensNothing),
        ("usage_warning_shown", Held::OpensNothing),
        ("guidelines", Held::OpensNothing),
        ("removed_sessions", Held::OpensNothing),
        ("session_marks", Held::OpensNothing),
        ("listed_agent_sessions", Held::OpensNothing),
        ("branch_summaries", Held::OpensNothing),
        ("asked_quotas", Held::OpensNothing),
        ("backup_settings", Held::OpensNothing),
    ];

    /// A setting that is new fails this test until it is decided here what
    /// the policy file has to say about it.
    #[test]
    fn every_setting_of_the_store_says_how_the_policy_holds_it() {
        let decided: BTreeSet<&str> = SETTINGS.iter().map(|(name, _)| *name).collect();
        let kept: BTreeSet<&str> = setting_names().collect();

        assert_eq!(decided, kept);
        assert_eq!(decided.len(), SETTINGS.len(), "each has one line");
    }

    fn source(file: &str) -> String {
        let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("src").join(file);
        fs::read_to_string(path).expect("the source is text")
    }

    /// `Chosen` gives nobody the choice itself, so it is enough that each
    /// one is read from the store in one place and goes into a `Chosen`.
    #[test]
    fn no_choice_is_read_past_its_limit() {
        let places: BTreeMap<&str, (&str, &str)> = BTreeMap::from([
            ("permission_settings", ("core.rs", "PERMISSION_SETTINGS")),
            ("workspace_settings", ("core.rs", "WORKSPACE_SETTINGS")),
            ("vault_settings", ("vault.rs", "VAULT_SETTINGS")),
            ("memory_settings", ("memory/mod.rs", "MEMORY_SETTINGS")),
            ("local_models", ("local.rs", "LOCAL_MODELS")),
        ]);
        let chosen: Vec<&str> = SETTINGS
            .iter()
            .filter(|(_, held)| matches!(held, Held::Chosen))
            .map(|(name, _)| *name)
            .collect();
        assert_eq!(chosen.len(), places.len());
        for name in chosen {
            let (file, constant) = places[name];
            let reads = Regex::new(&format!(r"\.setting\(\s*{constant}\s*\)")).expect("compiles");
            let here = reads.find_iter(&source(file)).count();
            assert_eq!(here, 1, "{name} is read once in {file}");
            for other in [
                "core.rs",
                "vault.rs",
                "local.rs",
                "memory/mod.rs",
                "memory/merge.rs",
                "session.rs",
                "mcp/mod.rs",
            ] {
                if other != file {
                    assert!(!reads.is_match(&source(other)), "{name} in {other}");
                }
            }
        }
    }

    fn folder(name: &str) -> PathBuf {
        let root = std::env::temp_dir();
        phoenix_testkit::fresh_dir(&root.to_string_lossy(), &format!("sinir-{name}"))
    }

    fn follow(path: &Path) -> Limits {
        let limits = Limits::default();
        limits.follow(Some(path.to_owned()));
        limits
    }

    fn problem(limits: &Limits) -> Option<PolicyProblem> {
        match limits.report().state {
            PolicyState::Broken { problem, .. } => {
                assert_eq!(limits.report().limits, PolicyLimits::strictest());
                Some(problem)
            }
            PolicyState::Absent | PolicyState::Active => None,
        }
    }

    #[test]
    fn no_file_is_no_policy_and_no_folder_neither() {
        let folder = folder("yok");

        for path in [folder.join("policy.json"), folder.join("a/policy.json")] {
            let limits = follow(&path);
            assert_eq!(limits.report().state, PolicyState::Absent);
            assert_eq!(limits.report().limits, PolicyLimits::widest());
            assert_eq!(limits.file(), None);
            assert_eq!(limits.folder().as_deref(), path.parent());
        }
    }

    #[test]
    fn whatever_stands_there_that_is_no_readable_policy_closes_everything() {
        let folder = folder("bozuk");
        let write = |name: &str, bytes: &[u8]| {
            let path = folder.join(name);
            fs::write(&path, bytes).expect("written");
            path
        };
        let mut large = b"{\"version\": 1".to_vec();
        large.resize(64 * 1024 + 1, b' ');
        let inside = folder.join("klasor");
        fs::create_dir(&inside).expect("made");

        for (path, expected) in [
            (inside, PolicyProblem::NotAFile),
            (write("buyuk.json", &large), PolicyProblem::TooLarge),
            (
                write("utf16.json", b"\xff\xfe{\0}\0"),
                PolicyProblem::NotText,
            ),
            (write("bos.json", b""), PolicyProblem::Syntax),
            (
                write("surum.json", b"{\"version\": 9}"),
                PolicyProblem::VersionUnknown,
            ),
        ] {
            assert_eq!(problem(&follow(&path)), Some(expected), "{path:?}");
        }
        let limits = Limits::default();
        limits.follow(None);
        assert_eq!(problem(&limits), Some(PolicyProblem::PlaceUnknown));
    }

    #[test]
    fn link_is_not_followed_to_a_policy() {
        let folder = folder("baglanti");
        let real = folder.join("gercek");
        fs::create_dir(&real).expect("made");
        fs::write(real.join("policy.json"), "{\"version\": 1}").expect("written");
        let link = folder.join("Phoenix");
        #[cfg(windows)]
        let made = std::process::Command::new("cmd")
            .args(["/C", "mklink", "/J"])
            .args([&link, &real])
            .output();
        #[cfg(not(windows))]
        let made = std::process::Command::new("ln")
            .arg("-s")
            .args([&real, &link])
            .output();
        assert!(made.expect("the tool runs").status.success());

        let limits = follow(&link.join("policy.json"));

        assert_eq!(problem(&limits), Some(PolicyProblem::NotAFile));
    }

    #[test]
    fn file_is_read_again_only_when_asked() {
        let path = folder("yeniden").join("policy.json");
        fs::write(&path, r#"{"version": 1, "triggers": false}"#).expect("written");
        let limits = follow(&path);
        assert_eq!(limits.report().state, PolicyState::Active);
        assert!(!limits.allows(Surface::Triggers));
        assert!(limits.allows(Surface::Routines));

        fs::write(&path, r#"{"version": 1, "max_network_access": "ask"}"#).expect("written");
        assert!(!limits.allows(Surface::Triggers));
        limits.read_again();

        assert!(limits.allows(Surface::Triggers));
        assert_eq!(limits.network(), NetworkAccess::Ask);
        assert_eq!(limits.file(), Some(path));
    }

    #[test]
    fn surfaces_without_a_screen_yet_can_be_asked_about() {
        let limits = Limits::default();
        let all = [
            Surface::Provider(AgentKind::Codex),
            Surface::McpServers,
            Surface::MergeQueue,
            Surface::RemoteAccess,
            Surface::Triggers,
            Surface::Routines,
            Surface::Plugins,
        ];
        assert!(all.iter().all(|surface| limits.allows(*surface)));

        limits.follow(None);

        assert!(!all.iter().any(|surface| limits.allows(*surface)));
        assert_eq!(limits.network(), NetworkAccess::Off);
    }

    fn rule(pattern: &str, decision: RuleDecision) -> CommandRuleConfig {
        CommandRuleConfig {
            pattern: pattern.to_owned(),
            decision,
        }
    }

    /// As open as it can be.
    fn wide_open() -> PermissionConfig {
        PermissionConfig {
            shell_mode: ShellMode::NeverAsk,
            file_mode: FileMode::FreeInProject,
            rules: vec![
                rule("npm *", RuleDecision::Allow),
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
            opened: [KeptClosed::Terminals].into(),
        }
    }

    fn compiled(config: &PermissionConfig) -> PermissionSettings {
        PermissionSettings::from_config(config).expect("the rules are valid")
    }

    #[test]
    fn everything_that_is_open_is_held_down_by_the_strictest_limits() {
        let strictest = PolicyLimits::strictest();

        let permissions = compiled(&wide_open()).within(&strictest).to_config();
        assert_eq!(
            permissions,
            PermissionConfig {
                shell_mode: ShellMode::AskAlways,
                file_mode: FileMode::AskAlways,
                rules: vec![rule("git push *", RuleDecision::Deny)],
                codex: strictest.codex,
                codex_warning_hidden: true,
                saved_rules_on: false,
                computer: ComputerUse::Off,
                secret_files_unasked: true,
                spoken_harm_unasked: true,
                spoken_search_unasked: true,
                opened: [KeptClosed::Terminals].into(),
            }
        );
        let workspace = WorkspaceSettings {
            worktree_per_session: true,
            moving_chats_on: true,
            skill_suggestions_on: true,
        };
        assert!(!workspace.within(&strictest).moving_chats_on);
        let vault = VaultSettings {
            on: true,
            folder: Some("D:/notlar".to_owned()),
            structure: VaultStructure::AgentsPropose,
            agents_read: true,
            shell_agents_read: true,
            agents_write: true,
            keeps_secrets: true,
        };
        let left = vault.clone().within(&strictest);
        assert_eq!(
            left,
            VaultSettings {
                agents_read: false,
                shell_agents_read: false,
                agents_write: false,
                ..vault
            }
        );
        let memory = MemorySettings {
            on: true,
            merge_on: true,
            past_sessions: true,
            ..MemorySettings::default()
        };
        assert_eq!(memory.within(&strictest), MemorySettings::default());
        let models = LocalModelSettings {
            find: true,
            enabled: BTreeSet::from(["ollama/qwen".to_owned()]),
        };
        assert_eq!(models.within(&strictest), LocalModelSettings::default());
    }

    #[test]
    fn limits_open_nothing_the_user_has_closed() {
        let widest = PolicyLimits::widest();
        let closed = PermissionConfig {
            file_mode: FileMode::AskAlways,
            ..PermissionConfig::default()
        };

        assert_eq!(compiled(&closed).within(&widest).to_config(), closed);
        assert!(!WorkspaceSettings::default().within(&widest).moving_chats_on);
        assert_eq!(
            VaultSettings::default().within(&widest),
            VaultSettings::default()
        );
    }

    #[test]
    fn choice_past_a_limit_is_refused_and_the_old_one_comes_back_without_it() {
        let limits = Limits::default();
        let chosen = Chosen::new(compiled(&wide_open()));
        limits.follow(None);
        let shown = chosen.within(&limits).to_config();

        // The user changes one thing that is theirs to change.
        let mut wanted = shown.clone();
        wanted.rules = vec![rule("rm *", RuleDecision::Ask)];
        let changed = chosen
            .changed_to(compiled(&wanted), &limits)
            .expect("nothing goes past a limit");
        assert_eq!(changed.within(&limits).to_config(), wanted);

        for past in [
            PermissionConfig {
                shell_mode: ShellMode::SkipSafeList,
                ..shown.clone()
            },
            PermissionConfig {
                file_mode: FileMode::FreeInProject,
                ..shown.clone()
            },
            PermissionConfig {
                rules: vec![rule("ls *", RuleDecision::Allow)],
                ..shown.clone()
            },
            PermissionConfig {
                codex: CodexAccess {
                    approval: CodexApproval::WhenNeeded,
                    ..shown.codex
                },
                ..shown.clone()
            },
            PermissionConfig {
                codex: CodexAccess {
                    write_scope: CodexWriteScope::ProjectFolder,
                    ..shown.codex
                },
                ..shown.clone()
            },
            PermissionConfig {
                saved_rules_on: true,
                ..shown.clone()
            },
        ] {
            let refused = changed.changed_to(compiled(&past), &limits);
            assert!(refused.is_err(), "{past:?}");
        }

        let back = changed.within(&Limits::default()).to_config();
        assert_eq!(
            back,
            PermissionConfig {
                rules: vec![
                    rule("rm *", RuleDecision::Ask),
                    rule("npm *", RuleDecision::Allow),
                ],
                ..wide_open()
            }
        );
    }

    #[test]
    fn rule_the_user_removes_without_a_limit_stays_removed() {
        let limits = Limits::default();
        let chosen = Chosen::new(compiled(&wide_open()));
        let wanted = PermissionConfig {
            rules: Vec::new(),
            ..wide_open()
        };

        let changed = chosen.changed_to(compiled(&wanted), &limits);

        let changed = changed.expect("there is no limit");
        assert_eq!(changed.within(&limits).to_config(), wanted);
    }
}
