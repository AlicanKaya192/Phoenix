//! The plugins the user has taken in: which there are, what each may, and
//! whether its files are still those the user said yes to.
//!
//! A plugin is somebody else's program and runs with the user's own rights;
//! nothing here can hold it to what it says of itself. What Phoenix holds is
//! its own side: what it tells the program, what it takes from it, and that
//! every call of its tools goes through the broker like any other.

mod files;
mod listener;
mod manifest;

use crate::limits::{Limits, Surface};
use crate::mcp::{NoVault, plugin_server, value_name};
use crate::recorder::{Recorder, each_readable};
use crate::session::{lock, new_id};
use files::Listing;
pub(crate) use files::digest;
pub(crate) use listener::{Said, listen};
use manifest::{Manifest, ready};
use phoenix_adapter_acp::AcpProgram;
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, McpEndpoint, McpLaunch, McpServer,
    McpVariableState, PLUGIN_FILE, Plugin, PluginAbout, PluginCommand, PluginOffer, PluginRefusal,
    PluginReply, PluginRequest, PluginState, SecretText,
};
use phoenix_store::{SecretVault, StoreError, VALUE_LIMIT, mask_secrets};
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::borrow::Cow;
use std::collections::{BTreeMap, HashMap};
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use tokio::sync::watch;

/// The store's name for the plugins.
pub(crate) const PLUGINS: &str = "plugins";
/// More than any plugin's file needs, in bytes.
const LARGEST_FILE: u64 = 64 * 1024;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
struct Kept {
    about: PluginAbout,
    values: Vec<String>,
    /// Where it was taken in from.
    folder: String,
    /// The folder of Phoenix's copy, below that of all plugins. What is in it
    /// stands in a file beside it.
    copy: String,
    /// Of the copy as it was made.
    fingerprint: String,
    enabled: bool,
    may_read: bool,
    may_write: bool,
}

/// How a plugin has been doing since Phoenix was opened.
#[derive(Debug, Clone)]
struct Standing {
    state: PluginState,
    /// Grows whenever it is to start anew.
    start: u64,
    /// Its files were looked over and are those that were taken in.
    is_sound: bool,
}

/// A listener that is to run now.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PluginRun {
    pub id: String,
    pub about: PluginAbout,
    pub may_read: bool,
    pub may_write: bool,
    start: u64,
}

/// Why a request changed nothing.
enum Fault {
    Refused(PluginRefusal),
    Store(StoreError),
}

impl From<PluginRefusal> for Fault {
    fn from(refusal: PluginRefusal) -> Self {
        Self::Refused(refusal)
    }
}

impl From<StoreError> for Fault {
    fn from(error: StoreError) -> Self {
        Self::Store(error)
    }
}

pub struct Plugins {
    recorder: Arc<Recorder>,
    limits: Arc<Limits>,
    vault: Arc<dyn SecretVault>,
    /// Holds Phoenix's copies; without it none is taken in.
    place: Option<PathBuf>,
    kept: Mutex<Vec<Kept>>,
    /// Whether all of what is stored could be read: a copy nobody knows of
    /// may belong to what could not.
    is_whole: bool,
    /// Held while the plugins or their copies are changed.
    editing: Mutex<()>,
    standings: Mutex<HashMap<String, Standing>>,
    changed: watch::Sender<()>,
}

impl Plugins {
    pub(crate) fn new(recorder: Arc<Recorder>, limits: Arc<Limits>) -> Self {
        let (kept, is_unread) = recorder.setting_as(PLUGINS, |saved| {
            let (kept, is_whole) = each_readable(saved.get("plugins"));
            ((kept, !is_whole), is_whole)
        });
        Self {
            recorder,
            limits,
            vault: Arc::new(NoVault),
            place: None,
            kept: Mutex::new(kept),
            is_whole: !is_unread,
            editing: Mutex::default(),
            standings: Mutex::default(),
            changed: watch::Sender::new(()),
        }
    }

    pub(crate) fn set_vault(&mut self, vault: Arc<dyn SecretVault>) {
        self.vault = vault;
    }

    pub(crate) fn keep_in(&mut self, place: PathBuf) {
        self.place = Some(place);
    }

    /// Answers the window; `taken` are the names of the user's own servers.
    /// Reads and copies files, so it is not for a thread that must go on.
    pub(crate) fn answer(
        &self,
        request: PluginRequest,
        taken: &[String],
    ) -> Result<PluginReply, StoreError> {
        let outcome = match request {
            PluginRequest::List => Ok(()),
            PluginRequest::LookAt { folder } => match self.look_at(&folder, taken) {
                Ok((offer, _)) => {
                    let offer = Box::new(offer);
                    return Ok(PluginReply::Offer { offer });
                }
                Err(refusal) => Err(refusal.into()),
            },
            PluginRequest::Install {
                folder,
                fingerprint,
            } => self.install(&folder, &fingerprint, taken),
            PluginRequest::SetValue { id, name, value } => self.set_value(&id, &name, &value),
            PluginRequest::SwitchOn {
                id,
                fingerprint,
                may_read,
                may_write,
            } => self.switch_on(&id, &fingerprint, may_read, may_write),
            PluginRequest::SwitchOff { id } => self.change(&id, |kept| kept.enabled = false),
            PluginRequest::Remove { id } => self.remove(&id),
        };
        match outcome {
            Ok(()) => Ok(PluginReply::Plugins {
                plugins: self.list(),
            }),
            Err(Fault::Refused(refusal)) => Ok(PluginReply::Refused { refusal }),
            Err(Fault::Store(error)) => Err(error),
        }
    }

    pub fn list(&self) -> Vec<Plugin> {
        let is_allowed = self.is_allowed();
        lock(&self.kept)
            .iter()
            .map(|kept| {
                let enabled = kept.enabled && is_allowed;
                Plugin {
                    about: kept.about.clone(),
                    folder: kept.folder.clone(),
                    values: self.states_of(kept),
                    fingerprint: kept.fingerprint.clone(),
                    enabled,
                    may_read: kept.may_read,
                    may_write: kept.may_write,
                    state: self.state_of(kept, enabled),
                }
            })
            .collect()
    }

    fn state_of(&self, kept: &Kept, enabled: bool) -> PluginState {
        let standing = lock(&self.standings).get(&kept.about.id).cloned();
        match standing {
            // Also of one that could not be switched on for it.
            Some(Standing {
                state: state @ PluginState::Changed { .. },
                ..
            }) => state,
            Some(standing) if enabled => standing.state,
            // It is still being looked over.
            None if enabled => PluginState::Ready,
            _ => PluginState::Off,
        }
    }

    fn states_of(&self, kept: &Kept) -> Vec<McpVariableState> {
        kept.values
            .iter()
            .map(|name| McpVariableState {
                has_value: matches!(self.value_of(&kept.about.id, name), Ok(Some(_))),
                name: name.clone(),
            })
            .collect()
    }

    fn value_of(&self, id: &str, name: &str) -> Result<Option<SecretText>, StoreError> {
        self.vault.load(&value_name(&server_id(id), name))
    }

    fn is_allowed(&self) -> bool {
        self.limits.allows(Surface::Plugins)
    }

    fn check_allowed(&self) -> Result<(), PluginRefusal> {
        if self.is_allowed() {
            Ok(())
        } else {
            Err(PluginRefusal::LockedByPolicy)
        }
    }

    fn look_at(
        &self,
        folder: &str,
        taken: &[String],
    ) -> Result<(PluginOffer, Listing), PluginRefusal> {
        let path = Path::new(folder);
        if !path.is_absolute() || !path.is_dir() {
            return Err(PluginRefusal::FolderUnreadable);
        }
        let Manifest { about, values } = manifest::read(&text_of(&path.join(PLUGIN_FILE))?)?;
        if taken
            .iter()
            .any(|name| name.eq_ignore_ascii_case(&about.id))
        {
            return Err(PluginRefusal::NameTaken);
        }
        let listing = Listing::of(path)?;
        for run in commands_of(&about) {
            ready(run, path, |name| listing.0.contains_key(name))?;
        }
        let replaces = self.find(&about.id).ok().map(|kept| kept.about.version);
        let offer = PluginOffer {
            about,
            folder: folder.to_owned(),
            values,
            files: u32::try_from(listing.0.len()).unwrap_or(u32::MAX),
            fingerprint: listing.fingerprint(),
            replaces,
        };
        Ok((offer, listing))
    }

    fn install(&self, folder: &str, seen: &str, taken: &[String]) -> Result<(), Fault> {
        self.check_allowed()?;
        let place = self.place.as_deref().ok_or(PluginRefusal::CopyFailed)?;
        let _editing = lock(&self.editing);
        let (offer, listing) = self.look_at(folder, taken)?;
        if offer.fingerprint != seen {
            return Err(PluginRefusal::NotWhatWasSeen.into());
        }
        let copy = format!("{}-{}", offer.about.id, new_id());
        let to = place.join(&copy);
        listing
            .copy(Path::new(folder), &to)
            .and_then(|()| fs::write(listing_of(&to), json!(listing.0).to_string()))
            .map_err(|_| PluginRefusal::CopyFailed)?;
        // The folder may have changed while it was copied.
        if Listing::of(&to)? != listing {
            return Err(PluginRefusal::NotWhatWasSeen.into());
        }
        let mut all = lock(&self.kept).clone();
        let id = offer.about.id.clone();
        let before = all.iter().position(|kept| kept.about.id == id);
        let values = offer.values;
        let dropped: Vec<String> = before
            .iter()
            .flat_map(|at| &all[*at].values)
            .filter(|old| !values.contains(old))
            .cloned()
            .collect();
        let new = Kept {
            about: offer.about,
            values,
            folder: folder.to_owned(),
            copy,
            fingerprint: offer.fingerprint,
            enabled: false,
            may_read: false,
            may_write: false,
        };
        match before {
            Some(at) => all[at] = new,
            None => all.push(new),
        }
        self.store(all)?;
        self.forget_values(&id, &dropped);
        lock(&self.standings).remove(&id);
        self.tell_changed();
        Ok(())
    }

    fn set_value(&self, id: &str, name: &str, value: &SecretText) -> Result<(), Fault> {
        let kept = self.find(id)?;
        let is_fit = value.0.len() <= VALUE_LIMIT && !value.0.contains('\0');
        if !kept.values.iter().any(|it| it == name) || !is_fit {
            let name = name.to_owned();
            return Err(PluginRefusal::ValueNameInvalid { name }.into());
        }
        self.vault
            .save(&value_name(&server_id(id), name), value)
            .map_err(|_| PluginRefusal::VaultFailed)?;
        // One that runs has the old value.
        if let Some(standing) = lock(&self.standings).get_mut(id) {
            standing.start += 1;
        }
        self.tell_changed();
        Ok(())
    }

    fn switch_on(&self, id: &str, seen: &str, read: bool, write: bool) -> Result<(), Fault> {
        self.check_allowed()?;
        let kept = self.find(id)?;
        if kept.fingerprint != seen {
            return Err(PluginRefusal::NotWhatWasSeen.into());
        }
        self.environment(&kept)?;
        if !self.look_over(&kept) {
            return match self.state_of(&kept, false) {
                PluginState::Changed { file } => Err(PluginRefusal::Changed { file }.into()),
                _ => Err(PluginRefusal::Unknown.into()),
            };
        }
        self.change(id, |kept| {
            let asks = kept.about.listener.as_ref();
            kept.enabled = true;
            kept.may_read = read && asks.is_some_and(|it| it.reads);
            kept.may_write = write && asks.is_some_and(|it| it.writes);
        })
    }

    /// Looks whether the copy still is what the user said yes to, and notes
    /// it. One that is can start.
    fn look_over(&self, kept: &Kept) -> bool {
        let Some(place) = &self.place else {
            return false;
        };
        let copy = place.join(&kept.copy);
        let listing = fs::read_to_string(listing_of(&copy))
            .ok()
            .and_then(|text| serde_json::from_str::<BTreeMap<String, String>>(&text).ok())
            .map(Listing)
            .filter(|listing| listing.fingerprint() == kept.fingerprint);
        let changed = match &listing {
            Some(listing) => listing.first_changed(&copy).map(str::to_owned),
            None => Some(PLUGIN_FILE.to_owned()),
        };
        let is_sound = changed.is_none();
        let state = match changed {
            Some(file) => PluginState::Changed { file },
            None if kept.about.listener.is_some() => PluginState::Running,
            None => PluginState::Ready,
        };
        let mut standings = lock(&self.standings);
        let start = standings.get(&kept.about.id).map_or(0, |it| it.start + 1);
        let standing = Standing {
            state,
            start,
            is_sound,
        };
        standings.insert(kept.about.id.clone(), standing);
        is_sound
    }

    /// Looks over every plugin that is on, after Phoenix was opened.
    pub(crate) fn look_over_all(&self) {
        let all = lock(&self.kept).clone();
        for kept in all.iter().filter(|kept| kept.enabled) {
            // The user may have switched it on again meanwhile.
            if !lock(&self.standings).contains_key(&kept.about.id) {
                self.look_over(kept);
            }
        }
        self.tell_changed();
    }

    fn remove(&self, id: &str) -> Result<(), Fault> {
        let _editing = lock(&self.editing);
        let gone = self.find(id)?;
        let mut all = lock(&self.kept).clone();
        all.retain(|kept| kept.about.id != id);
        self.store(all)?;
        self.forget_values(id, &gone.values);
        lock(&self.standings).remove(id);
        self.tell_changed();
        Ok(())
    }

    fn forget_values(&self, id: &str, names: &[String]) {
        for name in names {
            // What the credential store would not give up is of no use.
            let _ = self.vault.remove(&value_name(&server_id(id), name));
        }
    }

    fn change(&self, id: &str, change: impl FnOnce(&mut Kept)) -> Result<(), Fault> {
        let _editing = lock(&self.editing);
        let mut all = lock(&self.kept).clone();
        let kept = all
            .iter_mut()
            .find(|kept| kept.about.id == id)
            .ok_or(PluginRefusal::Unknown)?;
        change(kept);
        self.store(all)?;
        self.tell_changed();
        Ok(())
    }

    fn find(&self, id: &str) -> Result<Kept, PluginRefusal> {
        let kept = lock(&self.kept);
        let found = kept.iter().find(|kept| kept.about.id == id);
        found.cloned().ok_or(PluginRefusal::Unknown)
    }

    fn store(&self, all: Vec<Kept>) -> Result<(), Fault> {
        let saved = json!({ "plugins": all }).to_string();
        // The store would hide it, and another command would then stand there.
        if matches!(mask_secrets(&saved), Cow::Owned(_)) {
            return Err(PluginRefusal::SecretInText.into());
        }
        self.recorder.set_setting(PLUGINS, &saved)?;
        *lock(&self.kept) = all;
        Ok(())
    }

    /// Told whenever another plugin may be to run than before.
    pub fn changes(&self) -> watch::Receiver<()> {
        self.changed.subscribe()
    }

    pub(crate) fn tell_changed(&self) {
        self.changed.send_replace(());
    }

    fn standing_now(&self) -> Vec<(Kept, Standing)> {
        if !self.is_allowed() {
            return Vec::new();
        }
        let standings = lock(&self.standings).clone();
        lock(&self.kept)
            .iter()
            .filter(|kept| kept.enabled)
            .filter_map(|kept| Some((kept.clone(), standings.get(&kept.about.id)?.clone())))
            .filter(|(_, standing)| standing.is_sound)
            .collect()
    }

    /// The listeners that are to run now.
    pub fn to_run(&self) -> Vec<PluginRun> {
        self.standing_now()
            .into_iter()
            .filter(|(kept, standing)| {
                kept.about.listener.is_some() && standing.state == PluginState::Running
            })
            .map(|(kept, standing)| PluginRun {
                id: kept.about.id.clone(),
                about: kept.about,
                may_read: kept.may_read,
                may_write: kept.may_write,
                start: standing.start,
            })
            .collect()
    }

    /// What the listener starts with and where; `None` once it is not to run.
    pub(crate) fn launch_of(&self, run: &PluginRun) -> Option<(McpLaunch, PathBuf)> {
        let kept = self.find(&run.id).ok().filter(|kept| kept.enabled)?;
        let folder = self.place.as_ref()?.join(&kept.copy);
        let listener = kept.about.listener.as_ref()?;
        let endpoint = ready(&listener.run, &folder, |name| folder.join(name).is_file()).ok()?;
        let McpEndpoint::Command { command, args } = endpoint else {
            return None;
        };
        let environment = self.environment(&kept).ok()?;
        let launch = McpLaunch {
            command,
            args,
            environment,
        };
        Some((launch, folder))
    }

    fn environment(&self, kept: &Kept) -> Result<BTreeMap<String, SecretText>, PluginRefusal> {
        kept.values
            .iter()
            .map(|name| match self.value_of(&kept.about.id, name) {
                Ok(Some(value)) => Ok((name.clone(), value)),
                Ok(None) => Err(PluginRefusal::ValueMissing { name: name.clone() }),
                Err(_) => Err(PluginRefusal::VaultFailed),
            })
            .collect()
    }

    /// Notes how a listener ended, unless it was started anew meanwhile.
    pub(crate) fn note(&self, run: &PluginRun, state: PluginState) {
        if let Some(standing) = lock(&self.standings)
            .get_mut(&run.id)
            .filter(|standing| standing.start == run.start)
        {
            standing.state = state;
        }
        self.tell_changed();
    }

    /// The tools of every plugin that is on, as servers the agents are given.
    pub(crate) fn servers(&self) -> Vec<McpServer> {
        let Some(place) = &self.place else {
            return Vec::new();
        };
        self.standing_now()
            .into_iter()
            .filter_map(|(kept, _)| {
                let folder = place.join(&kept.copy);
                let run = kept.about.tools.as_ref()?;
                let endpoint = ready(run, &folder, |name| folder.join(name).is_file()).ok()?;
                let values = self.states_of(&kept);
                Some(plugin_server(
                    server_id(&kept.about.id),
                    kept.about.id,
                    endpoint,
                    values,
                ))
            })
            .collect()
    }

    /// The agents of the plugins that are on, as the models of
    /// `AgentKind::Plugin`.
    pub(crate) fn agents(&self) -> Vec<AgentModel> {
        self.standing_now()
            .into_iter()
            .filter(|(kept, _)| kept.about.agent.is_some())
            .map(|(kept, _)| AgentModel {
                id: kept.about.id,
                name: kept.about.name,
                description: kept.about.description,
                is_default: false,
                efforts: None,
            })
            .collect()
    }

    /// `None` while no plugin that is on brings an agent.
    pub(crate) fn agents_report(&self) -> Option<AgentReport> {
        (!self.agents().is_empty()).then_some(AgentReport {
            agent: AgentKind::Plugin,
            state: AgentState::Ready,
            version: None,
            pays_by_use: None,
        })
    }

    /// The agent of the plugin `id`; `None` while the plugin is off or its
    /// files are not those that were taken in.
    pub(crate) fn agent_of(&self, id: &str) -> Option<AcpProgram> {
        let (kept, _) = self
            .standing_now()
            .into_iter()
            .find(|(kept, _)| kept.about.id == id)?;
        let folder = self.place.as_ref()?.join(&kept.copy);
        let run = kept.about.agent.as_ref()?;
        let endpoint = ready(run, &folder, |name| folder.join(name).is_file()).ok()?;
        let McpEndpoint::Command { command, args } = endpoint else {
            return None;
        };
        Some(AcpProgram {
            environment: self.environment(&kept).ok()?,
            plugin: kept.about.id,
            command,
            args,
        })
    }

    /// The names of the plugins, which no server of the user's can have.
    pub(crate) fn names(&self) -> Vec<String> {
        let kept = lock(&self.kept);
        kept.iter().map(|kept| kept.about.id.clone()).collect()
    }

    /// Removes the copies no plugin has any more. One a program still works
    /// in stays until Phoenix is opened again.
    pub(crate) fn tidy(&self) {
        let _editing = lock(&self.editing);
        let Some(place) = self.place.as_ref().filter(|_| self.is_whole) else {
            return;
        };
        let used: Vec<String> = lock(&self.kept).iter().map(|it| it.copy.clone()).collect();
        let Ok(entries) = fs::read_dir(place) else {
            return;
        };
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().into_owned();
            let copy = name.strip_suffix(LISTING_ENDING).unwrap_or(&name);
            if used.iter().any(|it| it == copy) {
                continue;
            }
            let removed = match entry.file_type() {
                Ok(kind) if kind.is_dir() => fs::remove_dir_all(entry.path()),
                Ok(_) => fs::remove_file(entry.path()),
                Err(error) => Err(error),
            };
            if let Err(failure) = removed {
                eprintln!("phoenix: a plugin's old files stay for now: {failure}");
            }
        }
    }
}

const LISTING_ENDING: &str = ".files.json";

/// Where it stands what a copy held when it was made.
fn listing_of(copy: &Path) -> PathBuf {
    let mut name = copy.file_name().unwrap_or_default().to_owned();
    name.push(LISTING_ENDING);
    copy.with_file_name(name)
}

/// No id of a server of the user's looks like this.
fn server_id(plugin: &str) -> String {
    format!("plugin-{plugin}")
}

fn commands_of(about: &PluginAbout) -> impl Iterator<Item = &PluginCommand> {
    let listener = about.listener.as_ref().map(|listener| &listener.run);
    listener.into_iter().chain(&about.tools).chain(&about.agent)
}

fn text_of(file: &Path) -> Result<String, PluginRefusal> {
    let not_understood = |why: &str| PluginRefusal::FileNotUnderstood {
        why: why.to_owned(),
    };
    let metadata = fs::metadata(file).map_err(|_| PluginRefusal::NoPluginFile)?;
    if metadata.len() > LARGEST_FILE {
        return Err(not_understood("the file is too large"));
    }
    fs::read_to_string(file).map_err(|error| match error.kind() {
        io::ErrorKind::InvalidData => not_understood("the file is not UTF-8"),
        _ => PluginRefusal::NoPluginFile,
    })
}

#[cfg(test)]
mod tests;
