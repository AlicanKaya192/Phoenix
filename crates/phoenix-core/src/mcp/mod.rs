//! The MCP servers the user gives to the agents: which there are, which the
//! user said yes to, and what a session's helper is told to start.
//!
//! A definition is kept in the encrypted store and a value in the system's
//! credential store. Neither the agent CLI's command line nor its
//! environment carries a value: the CLI starts Phoenix's helper, and the
//! helper asks here.

mod account;
mod check;
mod files;
mod net;
mod sign_in;
mod toml;
mod trial;

pub use files::CliFile;

use crate::limits::{Limits, Surface};
use crate::recorder::{Recorder, each_readable, now_ms};
use crate::session::{lock, new_id};
use check::check;
pub(crate) use check::{check_endpoint, check_name};
use files::Found;
use phoenix_adapter_claude::{ServerReach, ToolServer};
use phoenix_protocol::{
    AgentKind, McpAccount, McpApproval, McpCandidate, McpCandidateState, McpCliFile, McpEndpoint,
    McpImportPick, McpLaunch, McpRefusal, McpReply, McpRequest, McpServer, McpServerDraft,
    McpTrial, McpTrialMark, McpVariable, McpVariableState, SecretText,
};
use phoenix_store::{SecretVault, StoreError, mask_secrets};
use serde::Deserialize;
use serde_json::{Value, json};
use std::borrow::Cow;
use std::collections::{BTreeMap, HashMap};
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
pub(crate) use trial::start_program;

/// The store's name for the servers.
pub(crate) const MCP_SERVERS: &str = "mcp_servers";
/// How the helper is told to become a server, and to print its headers.
const SERVER_ARGUMENT: &str = "server";
const HEADERS_ARGUMENT: &str = "headers";
const ACCOUNT_ARGUMENT: &str = "account";

/// The servers of this installation. A new one has none, and looks for none.
pub struct McpServers {
    recorder: Arc<Recorder>,
    limits: Arc<Limits>,
    vault: Arc<dyn SecretVault>,
    /// The agent CLIs' settings files, read only when the user asks.
    cli_files: Vec<CliFile>,
    /// Kept as they are stored; the approval is worked out from the rest.
    servers: Mutex<Vec<McpServer>>,
    /// Held while the servers are read and written back.
    editing: Mutex<()>,
    /// What the user approved of each server, by its id.
    approved: Mutex<HashMap<String, String>>,
    /// The servers each running session was given, by session and name.
    given: Mutex<HashMap<String, HashMap<String, Given>>>,
    accounts: account::Accounts,
    of_plugins: Mutex<OfPlugins>,
}

/// What the plugins bring. They are the plugins' own and are not kept here.
#[derive(Default)]
struct OfPlugins {
    /// Of all of them, so that no server of the user's takes one.
    names: Vec<String>,
    /// Of those that are on.
    servers: Vec<McpServer>,
}

/// One server as a session was given it.
struct Given {
    id: String,
    fingerprint: String,
    /// The values were handed over. The agent's own commands reach the core
    /// the same way as the helper, so a program gets them once.
    spent: bool,
    /// With a server the user has an account at.
    talk: account::Talk,
}

/// Why a request changed nothing.
enum Fault {
    Refused(McpRefusal),
    Store(StoreError),
}

impl From<McpRefusal> for Fault {
    fn from(refusal: McpRefusal) -> Self {
        Self::Refused(refusal)
    }
}

impl From<StoreError> for Fault {
    fn from(error: StoreError) -> Self {
        Self::Store(error)
    }
}

/// The servers and the approvals as one stored setting.
#[derive(Default)]
struct Kept {
    servers: Vec<McpServer>,
    approved: HashMap<String, String>,
}

impl Kept {
    fn to_json(&self) -> serde_json::Value {
        json!({ "servers": self.servers, "approved": self.approved })
    }
}

/// Without a credential store no value can be kept, and nothing is lost.
pub(crate) struct NoVault;

impl SecretVault for NoVault {
    fn load(&self, _name: &str) -> Result<Option<SecretText>, StoreError> {
        Ok(None)
    }

    fn save(&self, _name: &str, _value: &SecretText) -> Result<(), StoreError> {
        Err(StoreError::KeyVault("there is no vault".to_owned()))
    }

    fn remove(&self, _name: &str) -> Result<(), StoreError> {
        Ok(())
    }
}

impl McpServers {
    pub(crate) fn new(recorder: Arc<Recorder>, limits: Arc<Limits>) -> Self {
        let kept = load(&recorder);
        Self {
            recorder,
            limits,
            vault: Arc::new(NoVault),
            cli_files: Vec::new(),
            servers: Mutex::new(kept.servers),
            editing: Mutex::default(),
            approved: Mutex::new(kept.approved),
            given: Mutex::default(),
            accounts: account::Accounts::default(),
            of_plugins: Mutex::default(),
        }
    }

    pub(crate) fn set_vault(&mut self, vault: Arc<dyn SecretVault>) {
        self.vault = vault;
    }

    pub(crate) fn set_cli_files(&mut self, files: Vec<CliFile>) {
        self.cli_files = files;
    }

    /// Answers the window. Nothing here tells a value.
    pub async fn answer(&self, request: McpRequest) -> Result<McpReply, StoreError> {
        let outcome = match request {
            McpRequest::List => Ok(()),
            McpRequest::Save { id, draft } => self.save(id.as_deref(), draft),
            McpRequest::Remove { id } => self.remove(&id),
            McpRequest::SwitchOn { id, fingerprint } => self.switch_on(&id, &fingerprint),
            McpRequest::SwitchOff { id } => self.switch_off(&id),
            McpRequest::Import { picks } => self.import(&picks),
            McpRequest::Connect { id, fingerprint } => {
                match self.connect(&id, &fingerprint).await {
                    Ok(url) => return Ok(McpReply::SignIn { url }),
                    Err(fault) => Err(fault),
                }
            }
            McpRequest::AwaitAccount {
                id,
                fingerprint,
                said,
            } => self.await_account(&id, &fingerprint, &said).await,
            McpRequest::GiveUpAccount { id } => {
                self.give_up(&id);
                Ok(())
            }
            McpRequest::Disconnect { id } => self.disconnect(&id).await,
            McpRequest::ReadCliFiles => {
                return Ok(McpReply::CliFiles {
                    files: self.read_cli_files(),
                });
            }
            McpRequest::Try { id, fingerprint } => match self.try_once(&id, &fingerprint).await {
                Ok(trial) => return Ok(McpReply::Tried { trial }),
                Err(fault) => Err(fault),
            },
        };
        match outcome {
            Ok(()) => Ok(McpReply::Servers {
                servers: self.list(),
            }),
            Err(Fault::Refused(refusal)) => Ok(McpReply::Refused { refusal }),
            Err(Fault::Store(error)) => Err(error),
        }
    }

    /// The servers as they are now: while the policy file allows none, none
    /// is switched on.
    pub fn list(&self) -> Vec<McpServer> {
        let are_allowed = self.are_allowed();
        let mut servers = self.kept();
        for server in &mut servers {
            server.enabled &= are_allowed;
        }
        servers
    }

    fn are_allowed(&self) -> bool {
        self.limits.allows(Surface::McpServers)
    }

    /// The servers as the user left them, to be changed and saved again.
    fn kept(&self) -> Vec<McpServer> {
        lock(&self.servers).clone()
    }

    pub(crate) fn names(&self) -> Vec<String> {
        lock(&self.servers)
            .iter()
            .map(|it| it.name.clone())
            .collect()
    }

    pub(crate) fn take_of_plugins(&self, names: Vec<String>, servers: Vec<McpServer>) {
        *lock(&self.of_plugins) = OfPlugins { names, servers };
    }

    /// The servers the plugins bring, while the policy file allows both.
    fn of_plugins(&self) -> Vec<McpServer> {
        if self.are_allowed() && self.limits.allows(Surface::Plugins) {
            lock(&self.of_plugins).servers.clone()
        } else {
            Vec::new()
        }
    }

    /// How many servers a session started now would be given.
    pub fn switched_on(&self) -> usize {
        self.list().iter().filter(|it| is_on(it)).count()
    }

    fn save(&self, id: Option<&str>, draft: McpServerDraft) -> Result<(), Fault> {
        let _editing = lock(&self.editing);
        let mut servers = self.kept();
        let others = servers
            .iter()
            .filter(|server| Some(server.id.as_str()) != id)
            .map(|server| server.name.as_str());
        let plugins = lock(&self.of_plugins).names.clone();
        check(&draft, others.chain(plugins.iter().map(String::as_str)))?;
        let known = match id {
            Some(id) => Some(
                servers
                    .iter()
                    .position(|server| server.id == id)
                    .ok_or(McpRefusal::Unknown)?,
            ),
            None => None,
        };
        let before = known.map(|at| servers[at].clone());
        let server = self.keep_values(before.as_ref(), draft)?;
        let dropped: Vec<String> = before
            .iter()
            .flat_map(|before| &before.variables)
            .filter(|old| !server.variables.iter().any(|new| new.name == old.name))
            .map(|old| value_name(&server.id, &old.name))
            .collect();
        let (server_id, server_account) = (server.id.clone(), server.account);
        match known {
            Some(at) => servers[at] = server,
            None => servers.push(server),
        }
        let id = server_id;
        let is_connected = server_account != McpAccount::None;
        self.store(servers, None)?;
        self.forget_values(&dropped);
        if !is_connected {
            account::forget(&*self.vault, &id);
        }
        Ok(())
    }

    /// The server the draft makes, its values stored. A value the draft does
    /// not give stays what it was.
    fn keep_values(
        &self,
        before: Option<&McpServer>,
        draft: McpServerDraft,
    ) -> Result<McpServer, Fault> {
        let id = before.map_or_else(new_id, |server| server.id.clone());
        let had_value = |name: &str| {
            before.is_some_and(|server| {
                server
                    .variables
                    .iter()
                    .any(|variable| variable.name == name && variable.has_value)
            })
        };
        let mut variables = Vec::new();
        for McpVariable { name, value } in draft.variables {
            if let Some(value) = &value {
                self.vault
                    .save(&value_name(&id, &name), value)
                    .map_err(|_| McpRefusal::VaultFailed)?;
            }
            variables.push(McpVariableState {
                has_value: value.is_some() || had_value(&name),
                name,
            });
        }
        let fingerprint = fingerprint(
            &draft.endpoint,
            variables.iter().map(|variable| variable.name.as_str()),
        );
        let unchanged = before.filter(|server| server.fingerprint == fingerprint);
        Ok(McpServer {
            approval: McpApproval::Never,
            enabled: unchanged.is_some_and(|server| server.enabled)
                && variables.iter().all(|variable| variable.has_value),
            last_trial: unchanged.and_then(|server| server.last_trial),
            // A token is for the one address.
            account: before
                .filter(|server| server.endpoint == draft.endpoint)
                .map_or(McpAccount::None, |server| server.account),
            id,
            name: draft.name,
            endpoint: draft.endpoint,
            variables,
            fingerprint,
        })
    }

    fn remove(&self, id: &str) -> Result<(), Fault> {
        let _editing = lock(&self.editing);
        let server = self.find(id)?;
        let mut servers = self.kept();
        servers.retain(|server| server.id != id);
        self.store(servers, None)?;
        self.give_up(id);
        account::forget(&*self.vault, id);
        let values: Vec<String> = server
            .variables
            .iter()
            .map(|variable| value_name(id, &variable.name))
            .collect();
        self.forget_values(&values);
        Ok(())
    }

    /// The server is gone or no longer asks for them; what the credential
    /// store would not give up is of no more use to anyone.
    fn forget_values(&self, names: &[String]) {
        for name in names {
            let _ = self.vault.remove(name);
        }
    }

    fn check_allowed(&self) -> Result<(), McpRefusal> {
        if self.are_allowed() {
            Ok(())
        } else {
            Err(McpRefusal::LockedByPolicy)
        }
    }

    fn switch_on(&self, id: &str, seen: &str) -> Result<(), Fault> {
        self.check_allowed()?;
        let server = self.as_seen(id, seen)?;
        if let Some(missing) = server.variables.iter().find(|it| !it.has_value) {
            let name = missing.name.clone();
            return Err(McpRefusal::ValueMissing { name }.into());
        }
        self.change(id, |server| server.enabled = true, Some(seen))
    }

    fn switch_off(&self, id: &str) -> Result<(), Fault> {
        self.find(id)?;
        self.change(id, |server| server.enabled = false, None)
    }

    async fn try_once(&self, id: &str, seen: &str) -> Result<McpTrial, Fault> {
        // To try one is to run it.
        self.check_allowed()?;
        let server = self.as_seen(id, seen)?;
        let McpEndpoint::Command { command, args } = &server.endpoint else {
            return Ok(McpTrial::AddressNotTried);
        };
        let launch = McpLaunch {
            command: command.clone(),
            args: args.clone(),
            environment: self.values_of(&server)?,
        };
        let folder = std::env::home_dir().unwrap_or_else(std::env::temp_dir);
        let trial = trial::run(&launch, &folder).await;
        let mark = McpTrialMark {
            at_ms: now_ms(),
            tools: match &trial {
                McpTrial::Answered { tools, .. } => u32::try_from(tools.len()).ok(),
                _ => None,
            },
        };
        // Changed or removed meanwhile: the trial was of something else.
        if self.as_seen(id, seen).is_ok() {
            self.change(id, |server| server.last_trial = Some(mark), None)?;
        }
        Ok(trial)
    }

    fn find(&self, id: &str) -> Result<McpServer, Fault> {
        lock(&self.servers)
            .iter()
            .find(|server| server.id == id)
            .cloned()
            .ok_or_else(|| McpRefusal::Unknown.into())
    }

    /// The server, if it still is what the user was shown.
    fn as_seen(&self, id: &str, fingerprint: &str) -> Result<McpServer, Fault> {
        let server = self.find(id)?;
        if server.fingerprint != fingerprint {
            return Err(McpRefusal::NotWhatWasSeen.into());
        }
        Ok(server)
    }

    fn change(
        &self,
        id: &str,
        change: impl FnOnce(&mut McpServer),
        approve: Option<&str>,
    ) -> Result<(), Fault> {
        let _editing = lock(&self.editing);
        let mut servers = self.kept();
        if let Some(server) = servers.iter_mut().find(|server| server.id == id) {
            change(server);
        }
        self.store(servers, approve.map(|fingerprint| (id, fingerprint)))
    }

    /// Saves the servers with one more approval, then uses them.
    fn store(&self, servers: Vec<McpServer>, approve: Option<(&str, &str)>) -> Result<(), Fault> {
        let mut approved = lock(&self.approved);
        let mut now_approved = approved.clone();
        now_approved.retain(|id, _| servers.iter().any(|server| server.id == *id));
        if let Some((id, fingerprint)) = approve {
            now_approved.insert(id.to_owned(), fingerprint.to_owned());
        }
        let kept = settled(Kept {
            servers,
            approved: now_approved,
        });
        let saved = kept.to_json().to_string();
        // The store would hide it, and another command would then stand there.
        if matches!(mask_secrets(&saved), Cow::Owned(_)) {
            return Err(McpRefusal::SecretInText.into());
        }
        self.recorder.set_setting(MCP_SERVERS, &saved)?;
        *lock(&self.servers) = kept.servers;
        *approved = kept.approved;
        Ok(())
    }

    fn values_of(&self, server: &McpServer) -> Result<BTreeMap<String, SecretText>, McpRefusal> {
        server
            .variables
            .iter()
            .map(|variable| {
                let name = variable.name.clone();
                match self.vault.load(&value_name(&server.id, &name)) {
                    Ok(Some(value)) => Ok((name, value)),
                    Ok(None) => Err(McpRefusal::ValueMissing { name }),
                    Err(_) => Err(McpRefusal::VaultFailed),
                }
            })
            .collect()
    }

    fn read_cli_files(&self) -> Vec<McpCliFile> {
        self.cli_files
            .iter()
            .map(|file| {
                let (state, found) = files::read(file);
                McpCliFile {
                    agent: file.agent,
                    path: file.path.display().to_string(),
                    state,
                    servers: found.iter().map(|found| self.candidate(found)).collect(),
                }
            })
            .collect()
    }

    fn candidate(&self, found: &Found) -> McpCandidate {
        let Some(draft) = &found.draft else {
            return McpCandidate {
                name: found.name.clone(),
                endpoint: None,
                variables: Vec::new(),
                fingerprint: String::new(),
                state: McpCandidateState::NotUnderstood,
            };
        };
        let servers = lock(&self.servers);
        let state = match check(draft, servers.iter().map(|server| server.name.as_str())) {
            Ok(()) => McpCandidateState::Offered,
            Err(McpRefusal::NameTaken) => McpCandidateState::AlreadyAdded,
            Err(refusal) => McpCandidateState::Refused { refusal },
        };
        let names: Vec<String> = draft.variables.iter().map(|it| it.name.clone()).collect();
        // A command with a secret in it is not shown either.
        let is_presentable = check_endpoint(&draft.endpoint).is_ok();
        McpCandidate {
            name: found.name.clone(),
            fingerprint: if is_presentable {
                fingerprint(&draft.endpoint, names.iter().map(String::as_str))
            } else {
                String::new()
            },
            endpoint: is_presentable.then(|| draft.endpoint.clone()),
            variables: names,
            state,
        }
    }

    /// Adds what the user picked, switched off. The files are read again:
    /// only what the user saw may come in.
    fn import(&self, picks: &[McpImportPick]) -> Result<(), Fault> {
        let mut drafts = Vec::new();
        for file in &self.cli_files {
            let wanted: Vec<&McpImportPick> = picks
                .iter()
                .filter(|pick| pick.agent == file.agent)
                .collect();
            if wanted.is_empty() {
                continue;
            }
            let (_, found) = files::read(file);
            for pick in wanted {
                let draft = found
                    .iter()
                    .filter(|found| found.name == pick.name)
                    .filter(|found| self.candidate(found).fingerprint == pick.fingerprint)
                    .find_map(|found| found.draft.clone())
                    .ok_or(McpRefusal::NotWhatWasSeen)?;
                drafts.push(draft);
            }
        }
        if drafts.len() != picks.len() {
            return Err(McpRefusal::NotWhatWasSeen.into());
        }
        drafts
            .into_iter()
            .try_for_each(|draft| self.save(None, draft))
    }

    /// The servers a session of `agent` that starts now is given. Only
    /// Claude's CLI is known to ask Phoenix before each call of an MCP tool.
    pub(crate) fn give_to(&self, session_id: &str, agent: AgentKind) -> Vec<ToolServer> {
        let mut given = HashMap::new();
        let mut servers = Vec::new();
        let is_given = |server: &McpServer| is_on(server) && can_be_given(server, agent);
        let all = self.list().into_iter().chain(self.of_plugins());
        for server in all.filter(is_given) {
            servers.push(ToolServer {
                name: server.name.clone(),
                reach: reach(&server),
            });
            let ticket = Given {
                id: server.id,
                fingerprint: server.fingerprint,
                spent: false,
                talk: account::Talk::default(),
            };
            given.insert(server.name, ticket);
        }
        lock(&self.given).insert(session_id.to_owned(), given);
        servers
    }

    pub(crate) fn forget_session(&self, session_id: &str) {
        lock(&self.given).remove(session_id);
        self.recorder.stop_hiding(session_id);
    }

    /// What the helper is to start for a session; `None` when the session
    /// was not given such a server, it has changed since, or a server with
    /// values was started already.
    pub fn launch_for(&self, session_id: &str, name: &str) -> Option<McpLaunch> {
        let server = self.given_server(session_id, name)?;
        let McpEndpoint::Command { command, args } = &server.endpoint else {
            return None;
        };
        let environment = self.values_of(&server).ok()?;
        if !environment.is_empty() {
            let mut given = lock(&self.given);
            let ticket = given.get_mut(session_id)?.get_mut(name)?;
            if std::mem::replace(&mut ticket.spent, true) {
                return None;
            }
        }
        self.recorder.hide(session_id, environment.values());
        Some(McpLaunch {
            command: command.clone(),
            args: args.clone(),
            environment,
        })
    }

    /// The headers the CLI is to send to a server at an address. It asks
    /// again whenever it connects again.
    pub fn headers_for(
        &self,
        session_id: &str,
        name: &str,
    ) -> Option<BTreeMap<String, SecretText>> {
        let server = self.given_server(session_id, name)?;
        if !matches!(server.endpoint, McpEndpoint::Address { .. }) {
            return None;
        }
        let headers = self.values_of(&server).ok()?;
        self.recorder.hide(session_id, headers.values());
        Some(headers)
    }

    /// The server as the session was given it, if the user still lets it run.
    fn given_server(&self, session_id: &str, name: &str) -> Option<McpServer> {
        let (id, fingerprint) = {
            let given = lock(&self.given);
            let ticket = given.get(session_id)?.get(name)?;
            (ticket.id.clone(), ticket.fingerprint.clone())
        };
        let is_it = |server: &McpServer| server.id == id && server.fingerprint == fingerprint;
        self.as_seen(&id, &fingerprint)
            .ok()
            .filter(|server| self.are_allowed() && is_on(server))
            .or_else(|| self.of_plugins().into_iter().find(is_it))
    }
}

fn is_on(server: &McpServer) -> bool {
    server.enabled && server.approval == McpApproval::Approved
}

/// Claude asks the helper for a header's value; the others would have to be
/// told it, and no CLI is told a value.
fn can_be_given(server: &McpServer, agent: AgentKind) -> bool {
    match agent {
        AgentKind::Claude => true,
        AgentKind::Codex | AgentKind::Gemini => {
            server.variables.is_empty()
                || server.account != McpAccount::None
                || matches!(server.endpoint, McpEndpoint::Command { .. })
        }
        AgentKind::Local | AgentKind::Plugin => false,
    }
}

fn reach(server: &McpServer) -> ServerReach {
    let ask = |what: &str| vec![what.to_owned(), server.name.clone()];
    match &server.endpoint {
        McpEndpoint::Command { .. } => ServerReach::Helper {
            arguments: ask(SERVER_ARGUMENT),
        },
        McpEndpoint::Address { .. } if server.account != McpAccount::None => ServerReach::Helper {
            arguments: ask(ACCOUNT_ARGUMENT),
        },
        McpEndpoint::Address { url } => ServerReach::Address {
            url: url.clone(),
            headers_from: (!server.variables.is_empty()).then(|| ask(HEADERS_ARGUMENT)),
        },
    }
}

/// The tools of a plugin as a server the user has said yes to with it.
pub(crate) fn plugin_server(
    id: String,
    name: String,
    endpoint: McpEndpoint,
    variables: Vec<McpVariableState>,
) -> McpServer {
    let fingerprint = fingerprint(&endpoint, variables.iter().map(|it| it.name.as_str()));
    McpServer {
        id,
        name,
        endpoint,
        variables,
        fingerprint,
        approval: McpApproval::Approved,
        enabled: true,
        last_trial: None,
        account: McpAccount::None,
    }
}

pub(crate) fn value_name(server_id: &str, variable: &str) -> String {
    format!("mcp/{server_id}/{variable}")
}

/// Which agents a yes is for. It was for Claude alone once; a yes to that
/// is none to the others.
const FOR_WHOM: &str = "every agent";

/// Everything the user says yes to, written out: nothing else can have the
/// same fingerprint.
fn fingerprint<'a>(endpoint: &McpEndpoint, variables: impl Iterator<Item = &'a str>) -> String {
    let mut names: Vec<&str> = variables.collect();
    names.sort_unstable();
    json!([FOR_WHOM, endpoint, names]).to_string()
}

/// Works out each approval and switches off what has none.
fn settled(mut kept: Kept) -> Kept {
    for server in &mut kept.servers {
        let names = server.variables.iter().map(|it| it.name.as_str());
        server.fingerprint = fingerprint(&server.endpoint, names);
        server.approval = match kept.approved.get(&server.id) {
            None => McpApproval::Never,
            Some(approved) if *approved == server.fingerprint => McpApproval::Approved,
            Some(_) => McpApproval::Changed,
        };
        server.enabled &= server.approval == McpApproval::Approved;
    }
    kept
}

fn load(recorder: &Recorder) -> Kept {
    settled(recorder.setting_as(MCP_SERVERS, read))
}

/// A server that cannot be read is none: it does not run. Without its approval
/// one waits for the user again.
fn read(saved: &Value) -> (Kept, bool) {
    let (servers, all_servers) = each_readable(saved.get("servers"));
    let approved = saved.get("approved").map(HashMap::deserialize);
    let (approved, all_approved) = match approved {
        Some(Ok(approved)) => (approved, true),
        _ => (HashMap::new(), false),
    };
    (Kept { servers, approved }, all_servers && all_approved)
}

/// The servers as they come out of a backup, and how many of them were on:
/// each waits for the user to look at it again.
pub(crate) fn without_approvals(saved: Option<&str>) -> (serde_json::Value, usize) {
    let saved = saved.and_then(|saved| serde_json::from_str(saved).ok());
    let mut kept = settled(saved.map_or_else(Kept::default, |saved| read(&saved).0));
    // The token is not in the backup.
    for server in &mut kept.servers {
        if server.account != McpAccount::None {
            server.account = McpAccount::Ended;
        }
    }
    let were_on = kept.servers.iter().filter(|server| server.enabled).count();
    let closed = settled(Kept {
        servers: kept.servers,
        approved: HashMap::new(),
    });
    (closed.to_json(), were_on)
}

/// The files of the agent CLIs in the user's home folder.
pub fn cli_files_in(home: &std::path::Path) -> Vec<CliFile> {
    let file = |agent, path: PathBuf| CliFile { agent, path };
    vec![
        file(AgentKind::Claude, home.join(".claude.json")),
        file(AgentKind::Codex, home.join(".codex").join("config.toml")),
    ]
}
