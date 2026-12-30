//! The phones the user has paired: what each may do, and which chats they see.
//! `phoenixd` listens to them and asks here.
//!
//! It is off in a new installation. A phone that was just paired only reads,
//! and only the chats the user has picked for it.

use crate::limits::{Limits, Surface};
use crate::mcp::NoVault;
use crate::recorder::{Recorder, now_ms};
use crate::session::{lock, new_id};
use phoenix_protocol::{MOST_PHONES, PairedPhone, PhoneRefusal, PhoneRights, SecretText};
use phoenix_store::{SecretVault, StoreError};
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;
use std::sync::{Arc, Mutex};
use tokio::sync::watch;

/// The store's name for what is kept beside the computer's key.
pub(crate) const PHONES: &str = "phones";
const KEY_BYTES: usize = 32;

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
struct Kept {
    on: bool,
    /// Where the system keeps the key phones know this computer by.
    key: Option<String>,
    shows_all: bool,
    shown: BTreeSet<String>,
    phones: Vec<Phone>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
struct Phone {
    id: String,
    name: String,
    rights: PhoneRights,
    last_seen_at_ms: u64,
    #[serde(default)]
    has_hands: bool,
}

pub enum PhoneFault {
    Refused(PhoneRefusal),
    Store(StoreError),
}

impl From<PhoneRefusal> for PhoneFault {
    fn from(refusal: PhoneRefusal) -> Self {
        Self::Refused(refusal)
    }
}

impl From<StoreError> for PhoneFault {
    fn from(error: StoreError) -> Self {
        Self::Store(error)
    }
}

pub struct Phones {
    recorder: Arc<Recorder>,
    limits: Arc<Limits>,
    vault: Arc<dyn SecretVault>,
    kept: Mutex<Kept>,
    /// Told when a phone may do more or less than before, or see other chats.
    changed: watch::Sender<()>,
}

impl Phones {
    pub(crate) fn new(recorder: Arc<Recorder>, limits: Arc<Limits>) -> Self {
        // What cannot be read back is as in a new installation.
        let kept = recorder
            .setting(PHONES)
            .ok()
            .flatten()
            .and_then(|saved| serde_json::from_str(&saved).ok())
            .unwrap_or_default();
        Self {
            recorder,
            limits,
            vault: Arc::new(NoVault),
            kept: Mutex::new(kept),
            changed: watch::Sender::new(()),
        }
    }

    pub(crate) fn set_vault(&mut self, vault: Arc<dyn SecretVault>) {
        self.vault = vault;
    }

    pub fn is_allowed(&self) -> bool {
        self.limits.allows(Surface::RemoteAccess)
    }

    /// Whether a phone is to be heard now.
    pub fn is_on(&self) -> bool {
        lock(&self.kept).on && self.is_allowed()
    }

    pub fn changes(&self) -> watch::Receiver<()> {
        self.changed.subscribe()
    }

    /// For the policy file, which may have been read again.
    pub fn look_again(&self) {
        self.changed.send_replace(());
    }

    pub fn switch(&self, on: bool) -> Result<(), PhoneFault> {
        if on && !self.is_allowed() {
            return Err(PhoneRefusal::LockedByPolicy.into());
        }
        self.change(|kept| kept.on = on)
    }

    /// The key phones know this computer by; it is made when it is first
    /// asked for. Without it no phone would find the computer again.
    pub fn key(&self) -> Result<[u8; KEY_BYTES], PhoneFault> {
        let entry = lock(&self.kept).key.clone();
        let lost = |_| PhoneFault::from(PhoneRefusal::VaultFailed);
        if let Some(entry) = entry
            && let Some(SecretText(saved)) = self.vault.load(&entry).map_err(lost)?
            && let Some(key) = read_key(&saved)
        {
            return Ok(key);
        }
        let mut key = [0; KEY_BYTES];
        getrandom::fill(&mut key).map_err(|_| PhoneRefusal::VaultFailed)?;
        let entry = format!("phones-{}", new_id());
        self.vault
            .save(&entry, &SecretText(write_key(&key)))
            .map_err(lost)?;
        let kept = self.change(|kept| kept.key = Some(entry.clone()));
        if kept.is_err() {
            let _ = self.vault.remove(&entry);
        }
        kept.map(|()| key)
    }

    /// The user has compared the codes. The phone reads, and does no more
    /// until they let it.
    pub fn add(&self, id: &str, name: &str) -> Result<(), PhoneFault> {
        let known = lock(&self.kept).phones.iter().any(|phone| phone.id == id);
        if !known && lock(&self.kept).phones.len() >= MOST_PHONES {
            return Err(PhoneRefusal::TooManyPhones.into());
        }
        let phone = Phone {
            id: id.to_owned(),
            name: name.to_owned(),
            rights: PhoneRights::default(),
            last_seen_at_ms: now_ms(),
            has_hands: false,
        };
        self.change(|kept| {
            kept.phones.retain(|phone| phone.id != id);
            kept.phones.push(phone);
        })
    }

    pub fn remove(&self, id: &str) -> Result<(), PhoneFault> {
        self.change(|kept| kept.phones.retain(|phone| phone.id != id))
    }

    pub fn set_rights(&self, id: &str, rights: PhoneRights) -> Result<(), PhoneFault> {
        self.change(|kept| {
            for phone in &mut kept.phones {
                if phone.id == id {
                    phone.rights = rights;
                }
            }
        })
    }

    /// What the phone says of itself: how it is called, and whether agents can
    /// work on it. An empty name tells nothing.
    pub fn introduce(
        &self,
        id: &str,
        name: Option<&str>,
        has_hands: Option<bool>,
    ) -> Result<(), PhoneFault> {
        self.change(|kept| {
            for phone in kept.phones.iter_mut().filter(|phone| phone.id == id) {
                if let Some(name) = name.filter(|name| !name.is_empty()) {
                    name.clone_into(&mut phone.name);
                }
                phone.has_hands = has_hands.unwrap_or(phone.has_hands);
            }
        })
    }

    /// What the phone may do now; `None` for one that was never paired, was
    /// removed, or may not be heard. No agent works on one that has no hands
    /// for it, whatever the user has allowed.
    pub fn rights_of(&self, id: &str) -> Option<PhoneRights> {
        if !self.is_on() {
            return None;
        }
        let kept = lock(&self.kept);
        let phone = kept.phones.iter().find(|phone| phone.id == id)?;
        Some(PhoneRights {
            used: phone.rights.used && phone.has_hands,
            ..phone.rights
        })
    }

    pub(crate) fn name_of(&self, id: &str) -> Option<String> {
        let kept = lock(&self.kept);
        let phone = kept.phones.iter().find(|phone| phone.id == id)?;
        Some(phone.name.clone())
    }

    /// The phone has come or gone just now. What is missed of it is told
    /// wrong once.
    pub fn saw(&self, id: &str) {
        let mut kept = lock(&self.kept);
        let mut now = kept.clone();
        for phone in &mut now.phones {
            if phone.id == id {
                phone.last_seen_at_ms = now_ms();
            }
        }
        if self.save(&now).is_ok() {
            *kept = now;
        }
    }

    pub fn show_all(&self, on: bool) -> Result<(), PhoneFault> {
        self.change(|kept| kept.shows_all = on)
    }

    pub fn show(&self, session_id: &str, on: bool) -> Result<(), PhoneFault> {
        self.change(|kept| {
            if on {
                kept.shown.insert(session_id.to_owned());
            } else {
                kept.shown.remove(session_id);
            }
        })
    }

    pub fn shows(&self, session_id: &str) -> bool {
        let kept = lock(&self.kept);
        kept.shows_all || kept.shown.contains(session_id)
    }

    pub fn shows_all(&self) -> bool {
        lock(&self.kept).shows_all
    }

    pub fn shown(&self) -> Vec<String> {
        lock(&self.kept).shown.iter().cloned().collect()
    }

    /// The paired phones; `is_connected` tells which are on the line.
    pub fn list(&self, is_connected: impl Fn(&str) -> bool) -> Vec<PairedPhone> {
        let kept = lock(&self.kept);
        let told = |phone: &Phone| PairedPhone {
            id: phone.id.clone(),
            name: phone.name.clone(),
            rights: phone.rights,
            connected: is_connected(&phone.id),
            last_seen_at_ms: phone.last_seen_at_ms,
            has_hands: phone.has_hands,
        };
        kept.phones.iter().map(told).collect()
    }

    fn change(&self, change: impl FnOnce(&mut Kept)) -> Result<(), PhoneFault> {
        let mut kept = lock(&self.kept);
        let mut now = kept.clone();
        change(&mut now);
        if now != *kept {
            self.save(&now)?;
            *kept = now;
            drop(kept);
            self.changed.send_replace(());
        }
        Ok(())
    }

    fn save(&self, kept: &Kept) -> Result<(), StoreError> {
        let saved = serde_json::to_string(kept).expect("names and switches serialise");
        self.recorder.set_setting(PHONES, &saved)
    }
}

fn write_key(key: &[u8]) -> String {
    key.iter().map(|byte| format!("{byte:02x}")).collect()
}

fn read_key(text: &str) -> Option<[u8; KEY_BYTES]> {
    if text.len() != KEY_BYTES * 2 || !text.is_ascii() {
        return None;
    }
    let mut key = [0; KEY_BYTES];
    for (byte, at) in key.iter_mut().zip((0..).step_by(2)) {
        *byte = u8::from_str_radix(&text[at..at + 2], 16).ok()?;
    }
    Some(key)
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_store::{DatabaseKey, KEY_LEN, Store};
    use std::collections::HashMap;
    use std::path::{Path, PathBuf};

    #[derive(Default)]
    struct TestVault(Mutex<HashMap<String, String>>);

    impl SecretVault for TestVault {
        fn load(&self, name: &str) -> Result<Option<SecretText>, StoreError> {
            Ok(lock(&self.0).get(name).cloned().map(SecretText))
        }
        fn save(&self, name: &str, value: &SecretText) -> Result<(), StoreError> {
            lock(&self.0).insert(name.to_owned(), value.0.clone());
            Ok(())
        }
        fn remove(&self, name: &str) -> Result<(), StoreError> {
            lock(&self.0).remove(name);
            Ok(())
        }
    }

    fn folder(name: &str) -> PathBuf {
        phoenix_testkit::fresh_dir(&std::env::temp_dir().to_string_lossy(), name)
    }

    fn opened(dir: &Path, vault: &Arc<TestVault>) -> Phones {
        let key = DatabaseKey::from_bytes(&[6; KEY_LEN]).expect("valid length");
        let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
        let limits = Limits::default();
        limits.follow(Some(dir.join("ilke/policy.json")));
        let mut phones = Phones::new(Arc::new(Recorder::new(store)), Arc::new(limits));
        phones.set_vault(Arc::clone(vault) as Arc<dyn SecretVault>);
        phones
    }

    fn done(outcome: Result<(), PhoneFault>) {
        assert!(outcome.is_ok(), "it is changed");
    }

    #[test]
    fn new_installation_hears_no_phone_and_shows_no_chat() {
        let phones = opened(&folder("telefon-yeni"), &Arc::default());
        done(phones.add("a", "Telefon"));
        assert!(!phones.is_on());
        assert_eq!(phones.rights_of("a"), None, "it is off");
        assert!(!phones.shows("s"));
    }

    #[test]
    fn paired_phone_reads_until_the_user_lets_it_do_more_and_nothing_once_removed() {
        let dir = folder("telefon-yetki");
        let vault = Arc::default();
        let phones = opened(&dir, &vault);
        done(phones.switch(true));
        done(phones.add("a", "Telefon"));
        assert_eq!(phones.rights_of("a"), Some(PhoneRights::default()));
        assert_eq!(phones.rights_of("b"), None);

        let all = PhoneRights {
            writes: true,
            answers: true,
            ..PhoneRights::default()
        };
        done(phones.set_rights("a", all));
        drop(phones);
        let phones = opened(&dir, &vault);
        assert_eq!(phones.rights_of("a"), Some(all), "it is kept");

        done(phones.add("a", "Telefon"));
        assert_eq!(
            phones.rights_of("a"),
            Some(PhoneRights::default()),
            "paired anew it begins anew"
        );
        done(phones.remove("a"));
        assert_eq!(phones.rights_of("a"), None);
    }

    #[test]
    fn phone_that_has_another_name_now_keeps_its_rights() {
        let phones = opened(&folder("telefon-ad"), &Arc::default());
        done(phones.add("a", "Android"));
        let writes = PhoneRights {
            writes: true,
            ..PhoneRights::default()
        };
        done(phones.set_rights("a", writes));
        for (told, kept) in [("Galaxy S24", "Galaxy S24"), ("", "Galaxy S24")] {
            done(phones.introduce("a", Some(told), None));
            let known = phones.list(|_| true).remove(0);
            assert_eq!((known.name.as_str(), known.rights), (kept, writes));
        }
    }

    #[test]
    fn agents_work_on_no_phone_that_has_no_hands_for_it() {
        let phones = opened(&folder("telefon-el"), &Arc::default());
        done(phones.switch(true));
        done(phones.add("a", "Telefon"));
        let used = PhoneRights {
            used: true,
            ..PhoneRights::default()
        };
        done(phones.set_rights("a", used));
        assert_eq!(phones.rights_of("a"), Some(PhoneRights::default()));
        for (told, has) in [(Some(true), true), (None, true), (Some(false), false)] {
            done(phones.introduce("a", None, told));
            assert_eq!(phones.rights_of("a").map(|it| it.used), Some(has));
            let known = phones.list(|_| true).remove(0);
            assert_eq!((known.has_hands, known.rights), (has, used));
        }
    }

    #[test]
    fn chat_is_seen_only_if_the_user_picked_it_or_all() {
        let phones = opened(&folder("telefon-sohbet"), &Arc::default());
        done(phones.show("s", true));
        assert!(phones.shows("s") && !phones.shows("t"));
        done(phones.show_all(true));
        assert!(phones.shows("t"));
        done(phones.show_all(false));
        done(phones.show("s", false));
        assert!(!phones.shows("s"));
    }

    #[test]
    fn key_stays_the_same_and_is_not_in_the_settings() {
        let dir = folder("telefon-anahtar");
        let vault = Arc::default();
        let phones = opened(&dir, &vault);
        let key = phones.key().ok().expect("it is made");
        let again = opened(&dir, &vault).key().ok().expect("it is found");
        assert_eq!(key, again);
        let saved = phones.recorder.setting(PHONES).unwrap().expect("saved");
        assert!(!saved.contains(&write_key(&key)));
    }

    #[test]
    fn policy_file_keeps_every_phone_out() {
        let dir = folder("telefon-ilke");
        std::fs::create_dir_all(dir.join("ilke")).expect("made");
        let vault = Arc::default();
        let phones = opened(&dir, &vault);
        done(phones.switch(true));
        done(phones.add("a", "Telefon"));
        let policy = r#"{"version": 1, "remote_access": false}"#;
        std::fs::write(dir.join("ilke/policy.json"), policy).expect("written");
        phones.limits.read_again();
        assert!(!phones.is_on());
        assert_eq!(phones.rights_of("a"), None);
        assert!(matches!(
            phones.switch(true),
            Err(PhoneFault::Refused(PhoneRefusal::LockedByPolicy))
        ));
    }

    #[test]
    fn no_more_phones_than_a_person_has() {
        let phones = opened(&folder("telefon-cok"), &Arc::default());
        for number in 0..MOST_PHONES {
            done(phones.add(&number.to_string(), "Telefon"));
        }
        assert!(phones.add("fazla", "Telefon").is_err());
        done(phones.add("0", "Telefon"));
    }
}
