//! The local API's switch and its keys.
//! `phoenixd` listens and asks here for everything.
//!
//! It is off in a new installation, and has no key even once it is on: the
//! user makes each one. A key is kept in the system's credential store, and
//! only the name of its entry in Phoenix's own.

use crate::limits::{Limits, Surface};
use crate::mcp::NoVault;
use crate::recorder::Recorder;
use crate::session::{lock, new_id};
use phoenix_protocol::{ApiKey, LocalApiRefusal, SecretText};
use phoenix_store::{SecretVault, StoreError};
use serde_json::{Value, json};
use std::collections::BTreeMap;
use std::sync::{Arc, Mutex};

/// The store's name for the switch and the entries of the keys.
pub(crate) const LOCAL_API: &str = "local_api";

/// Why a request changed nothing.
#[derive(Debug)]
pub enum LocalApiFault {
    Refused(LocalApiRefusal),
    Store(StoreError),
}

impl From<LocalApiRefusal> for LocalApiFault {
    fn from(refusal: LocalApiRefusal) -> Self {
        Self::Refused(refusal)
    }
}

impl From<StoreError> for LocalApiFault {
    fn from(error: StoreError) -> Self {
        Self::Store(error)
    }
}

#[derive(Debug, Clone, Default, PartialEq, Eq)]
struct Kept {
    on: bool,
    /// The credential store's entry of each key. Another installation of
    /// this account has entries of its own.
    entries: BTreeMap<ApiKey, String>,
}

impl Kept {
    fn load(recorder: &Recorder) -> Self {
        let saved = recorder.setting(LOCAL_API).ok().flatten();
        let Some(saved) = saved.and_then(|saved| serde_json::from_str::<Value>(&saved).ok()) else {
            return Self::default();
        };
        Self {
            on: saved["on"].as_bool().unwrap_or_default(),
            entries: serde_json::from_value(saved["entries"].clone()).unwrap_or_default(),
        }
    }

    fn to_json(&self) -> Value {
        json!({ "on": self.on, "entries": self.entries })
    }
}

pub struct LocalApi {
    recorder: Arc<Recorder>,
    limits: Arc<Limits>,
    vault: Arc<dyn SecretVault>,
    kept: Mutex<Kept>,
    /// The keys that were read already, so that not every request goes to
    /// the credential store.
    known: Mutex<BTreeMap<ApiKey, SecretText>>,
}

impl LocalApi {
    pub(crate) fn new(recorder: Arc<Recorder>, limits: Arc<Limits>) -> Self {
        Self {
            kept: Mutex::new(Kept::load(&recorder)),
            recorder,
            limits,
            vault: Arc::new(NoVault),
            known: Mutex::default(),
        }
    }

    pub(crate) fn set_vault(&mut self, vault: Arc<dyn SecretVault>) {
        self.vault = vault;
    }

    /// Whether it is to answer now: the user wants it and the policy file
    /// does not forbid it.
    pub fn is_on(&self) -> bool {
        lock(&self.kept).on && self.is_allowed()
    }

    fn is_allowed(&self) -> bool {
        self.limits.allows(Surface::LocalApi)
    }

    pub fn switch(&self, on: bool) -> Result<(), LocalApiFault> {
        if on && !self.is_allowed() {
            return Err(LocalApiRefusal::LockedByPolicy.into());
        }
        let mut kept = lock(&self.kept);
        let now = Kept { on, ..kept.clone() };
        self.save(&mut kept, now)
    }

    /// The keys there are, in one order.
    pub fn keys(&self) -> Vec<ApiKey> {
        lock(&self.kept).entries.keys().copied().collect()
    }

    /// Makes a new key; the one there was opens nothing any more.
    pub fn make_key(&self, key: ApiKey) -> Result<(), LocalApiFault> {
        if !self.is_allowed() {
            return Err(LocalApiRefusal::LockedByPolicy.into());
        }
        let text = SecretText(format!("{}{}{}", key.prefix(), new_id(), new_id()));
        let entry = format!("local-api-{}", new_id());
        self.vault
            .save(&entry, &text)
            .map_err(|_| LocalApiRefusal::VaultFailed)?;
        let mut kept = lock(&self.kept);
        let mut now = kept.clone();
        let before = now.entries.insert(key, entry.clone());
        if let Err(fault) = self.save(&mut kept, now) {
            let _ = self.vault.remove(&entry);
            return Err(fault);
        }
        lock(&self.known).insert(key, text);
        self.forget(before);
        Ok(())
    }

    pub fn remove_key(&self, key: ApiKey) -> Result<(), LocalApiFault> {
        let mut kept = lock(&self.kept);
        let mut now = kept.clone();
        let before = now.entries.remove(&key);
        self.save(&mut kept, now)?;
        lock(&self.known).remove(&key);
        self.forget(before);
        Ok(())
    }

    /// Nothing asks for the entry any more; what the credential store would
    /// not give up is of no use to anyone.
    fn forget(&self, entry: Option<String>) {
        if let Some(entry) = entry {
            let _ = self.vault.remove(&entry);
        }
    }

    /// The key itself.
    pub fn key(&self, key: ApiKey) -> Result<SecretText, LocalApiRefusal> {
        let kept = lock(&self.kept);
        let entry = kept.entries.get(&key).ok_or(LocalApiRefusal::KeyMissing)?;
        let mut known = lock(&self.known);
        if let Some(text) = known.get(&key) {
            return Ok(text.clone());
        }
        let text = self
            .vault
            .load(entry)
            .map_err(|_| LocalApiRefusal::VaultFailed)?
            .ok_or(LocalApiRefusal::KeyMissing)?;
        known.insert(key, text.clone());
        Ok(text)
    }

    fn save(&self, kept: &mut Kept, now: Kept) -> Result<(), LocalApiFault> {
        self.recorder
            .set_setting(LOCAL_API, &now.to_json().to_string())?;
        *kept = now;
        Ok(())
    }
}
