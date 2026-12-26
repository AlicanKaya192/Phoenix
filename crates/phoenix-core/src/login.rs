//! The logins an agent may have filled in on a page without ever seeing them.
//!
//! Their values are in the system's credential store; Phoenix's own holds
//! only what they are called and where they belong. `browser` asks here for
//! the one of a page, after the user's yes to that one time.

use crate::browser::{is_local, place_of};
use crate::mcp::NoVault;
use crate::recorder::{Recorder, now_ms};
use crate::secret::hide;
use crate::session::{lock, new_id};
use phoenix_protocol::{
    FillOutcome, KeptLogin, LONGEST_LOGIN_NAME, LoginRefusal, MOST_LOGINS, NewLogin, PastFill,
    SecretText,
};
use phoenix_store::{MASK, SecretVault, StoreError, VALUE_LIMIT};
use serde::{Deserialize, Serialize};
use std::sync::{Arc, Mutex};

/// The store's name for the switch and what is known of each login.
pub(crate) const LOGINS: &str = "logins";
const MOST_FILLS: usize = 20;
/// A shorter value stands in ordinary text by chance once its characters may
/// lie apart.
const SHORTEST_APART: usize = 8;

/// Why a request of the window came to nothing.
#[derive(Debug, thiserror::Error)]
pub enum LoginFault {
    #[error("refused: {0:?}")]
    Refused(LoginRefusal),
    #[error(transparent)]
    Store(#[from] StoreError),
}

impl From<LoginRefusal> for LoginFault {
    fn from(refusal: LoginRefusal) -> Self {
        Self::Refused(refusal)
    }
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
struct Kept {
    on: bool,
    logins: Vec<KeptLogin>,
    /// The newest first.
    fills: Vec<PastFill>,
}

/// What a form is filled in with.
#[derive(Clone, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct Values {
    pub username: Option<String>,
    pub password: Option<String>,
}

pub struct Logins {
    recorder: Arc<Recorder>,
    vault: Arc<dyn SecretVault>,
    kept: Mutex<Kept>,
}

impl Logins {
    pub(crate) fn new(recorder: Arc<Recorder>) -> Self {
        let saved = recorder.setting(LOGINS).ok().flatten();
        let kept = saved
            .and_then(|saved| serde_json::from_str(&saved).ok())
            .unwrap_or_default();
        Self {
            recorder,
            vault: Arc::new(NoVault),
            kept: Mutex::new(kept),
        }
    }

    pub(crate) fn set_vault(&mut self, vault: Arc<dyn SecretVault>) {
        self.vault = vault;
    }

    pub fn is_on(&self) -> bool {
        lock(&self.kept).on
    }

    pub fn all(&self) -> Vec<KeptLogin> {
        lock(&self.kept).logins.clone()
    }

    pub fn fills(&self) -> Vec<PastFill> {
        lock(&self.kept).fills.clone()
    }

    pub fn switch(&self, on: bool) -> Result<(), LoginFault> {
        self.keep(|kept| kept.on = on)?;
        Ok(())
    }

    pub fn add(&self, login: NewLogin) -> Result<(), LoginFault> {
        let name = login.name.trim();
        let is_name = !name.is_empty()
            && name.chars().count() <= LONGEST_LOGIN_NAME
            && !name.chars().any(char::is_control);
        if !is_name {
            return Err(LoginRefusal::BadName.into());
        }
        let place = named_place(&login.place).ok_or(LoginRefusal::BadPlace)?;
        let values = Values {
            username: given(login.username),
            password: given(login.password),
        };
        let mut both = values.username.iter().chain(&values.password).peekable();
        if both.peek().is_none() {
            return Err(LoginRefusal::NoValue.into());
        }
        let written = serde_json::to_string(&values).expect("values serialise");
        if written.len() > VALUE_LIMIT || both.any(|value| value.chars().any(char::is_control)) {
            return Err(LoginRefusal::BadValue.into());
        }
        // Held to the end, so that two of one name cannot come in together.
        let mut kept = lock(&self.kept);
        if !kept.on {
            return Err(LoginRefusal::Off.into());
        }
        if kept.logins.len() >= MOST_LOGINS {
            return Err(LoginRefusal::TooMany.into());
        }
        let is_same = |it: &KeptLogin| it.place == place && is_called(it, name);
        if kept.logins.iter().any(is_same) {
            return Err(LoginRefusal::SameName.into());
        }
        let id = new_id();
        self.vault
            .save(&entry(&id), &SecretText(written))
            .map_err(|_| LoginRefusal::VaultFailed)?;
        let mut now = kept.clone();
        now.logins.push(KeptLogin {
            id: id.clone(),
            name: name.to_owned(),
            is_local: is_local(place.split(':').next().unwrap_or(&place)),
            place,
            has_username: values.username.is_some(),
            has_password: values.password.is_some(),
        });
        if let Err(failure) = self.save(&mut kept, now) {
            let _ = self.vault.remove(&entry(&id));
            return Err(failure.into());
        }
        Ok(())
    }

    /// Its values go first: one that stays in the credential store must not
    /// be out of the user's sight.
    pub fn remove(&self, id: &str) -> Result<(), LoginFault> {
        let mut kept = lock(&self.kept);
        if !kept.logins.iter().any(|login| login.id == id) {
            return Ok(());
        }
        self.vault
            .remove(&entry(id))
            .map_err(|_| LoginRefusal::VaultFailed)?;
        let mut now = kept.clone();
        now.logins.retain(|login| login.id != id);
        self.save(&mut kept, now)?;
        Ok(())
    }

    /// Those of a place, while the vault is on.
    pub(crate) fn of(&self, place: &str) -> Vec<KeptLogin> {
        let kept = lock(&self.kept);
        let logins = kept.logins.iter().filter(|_| kept.on);
        logins.filter(|it| it.place == place).cloned().collect()
    }

    pub(crate) fn values(&self, login: &KeptLogin) -> Option<Values> {
        let written = self.vault.load(&entry(&login.id)).ok()??;
        serde_json::from_str(&written.0).ok()
    }

    /// For the user's list; a fill does not wait on it.
    pub(crate) fn note(&self, place: &str, outcome: FillOutcome) {
        let fill = PastFill {
            at_ms: now_ms(),
            place: place.to_owned(),
            outcome,
        };
        let noted = self.keep(|kept| {
            kept.fills.insert(0, fill);
            kept.fills.truncate(MOST_FILLS);
        });
        if let Err(failure) = noted {
            eprintln!("phoenixd: a fill was not noted: {failure}");
        }
    }

    fn keep(&self, change: impl FnOnce(&mut Kept)) -> Result<(), StoreError> {
        let mut kept = lock(&self.kept);
        let mut now = kept.clone();
        change(&mut now);
        self.save(&mut kept, now)
    }

    fn save(&self, kept: &mut Kept, now: Kept) -> Result<(), StoreError> {
        let saved = serde_json::to_string(&now).expect("settings serialise");
        self.recorder.set_setting(LOGINS, &saved)?;
        *kept = now;
        Ok(())
    }
}

fn entry(id: &str) -> String {
    format!("login-{id}")
}

pub(crate) fn is_called(login: &KeptLogin, name: &str) -> bool {
    login.name.to_lowercase() == name.trim().to_lowercase()
}

/// From a name or a whole address, as the user has it at hand.
fn named_place(place: &str) -> Option<String> {
    let place = place.trim();
    let rest = place.split_once("://").map_or(place, |(_, rest)| rest);
    place_of(&format!("https://{rest}"))
}

fn given(value: Option<SecretText>) -> Option<String> {
    value.map(|value| value.0).filter(|value| !value.is_empty())
}

/// What was filled in on the pages of one chat. No page may tell it to the
/// agent.
#[derive(Clone, Default)]
pub(crate) struct Filled {
    usernames: Vec<String>,
    passwords: Vec<String>,
}

impl Filled {
    pub(crate) fn add(&mut self, values: &Values) {
        for (all, value) in [
            (&mut self.usernames, &values.username),
            (&mut self.passwords, &values.password),
        ] {
            all.extend(
                value
                    .iter()
                    .filter(|value| !all.contains(value))
                    .cloned()
                    .collect::<Vec<_>>(),
            );
        }
    }

    /// For the page to cover before a picture is taken of it.
    pub(crate) fn all(&self) -> Vec<String> {
        [self.passwords.as_slice(), &self.usernames].concat()
    }

    /// `text` without them, also as an address or a header would write them.
    /// A user name is a word like others, so it is hidden where it stands by
    /// itself.
    pub(crate) fn masked(&self, text: &str) -> String {
        let mut masked = text.to_owned();
        for password in &self.passwords {
            masked = hide(&masked, password);
            if password.chars().count() >= SHORTEST_APART {
                masked = replaced(&masked, |rest, _| length_apart(rest, password));
            }
        }
        for username in &self.usernames {
            if username.contains('@') {
                masked = hide(&masked, username);
            }
            masked = replaced(&masked, |rest, before| {
                let is_start = !before.is_some_and(char::is_alphanumeric);
                is_start.then(|| length_as_word(rest, username)).flatten()
            });
        }
        masked
    }
}

/// `text` with the mask wherever `found` says how many bytes it takes there,
/// from the rest of the text and the character before it.
fn replaced(text: &str, found: impl Fn(&str, Option<char>) -> Option<usize>) -> String {
    let mut shown = String::with_capacity(text.len());
    let (mut rest, mut before) = (text, None);
    while let Some(first) = rest.chars().next() {
        if let Some(length) = found(rest, before) {
            shown.push_str(MASK);
            before = rest[..length].chars().next_back();
            rest = &rest[length..];
        } else {
            shown.push(first);
            before = Some(first);
            rest = &rest[first.len_utf8()..];
        }
    }
    shown
}

/// How far `value` reaches when a page has put each of its characters in a
/// place of its own.
fn length_apart(text: &str, value: &str) -> Option<usize> {
    let mut wanted = value
        .chars()
        .filter(|char| !char.is_whitespace())
        .peekable();
    let is_first = |text: &str, wanted: Option<&char>| text.chars().next().as_ref() == wanted;
    if !is_first(text, wanted.peek()) {
        return None;
    }
    for (at, char) in text.char_indices() {
        if char.is_whitespace() {
            continue;
        }
        if wanted.next() != Some(char) {
            return None;
        }
        if wanted.peek().is_none() {
            return Some(at + char.len_utf8());
        }
    }
    None
}

fn length_as_word(text: &str, word: &str) -> Option<usize> {
    let mut length = 0;
    let mut there = text.chars();
    for wanted in word.chars() {
        let char = there.next()?;
        if !char.to_lowercase().eq(wanted.to_lowercase()) {
            return None;
        }
        length += char.len_utf8();
    }
    (!there.next().is_some_and(char::is_alphanumeric)).then_some(length)
}

#[cfg(test)]
pub(crate) mod tests;
