//! The bridge to a chat app: whose bot it is, who may write to it, and which
//! chat of Phoenix each of them is in.
//!
//! It is off in a new installation. The token is kept in the system's
//! credential store and told to nobody again. Whoever is not let in gets no
//! answer at all: nobody who tries learns that somebody is there.

mod telegram;
mod words;

pub use telegram::{BridgeNet, Incoming};

use crate::limits::{Limits, Surface};
use crate::mcp::NoVault;
use crate::recorder::{Recorder, now_ms};
use crate::session::{lock, new_id};
use phoenix_permission::can_confine;
use phoenix_protocol::{
    AgentKind, BridgeInvitation, BridgePerson, BridgeRefusal, BridgeReply, BridgeRequest,
    BridgeState, BridgeTrouble, LONGEST_BRIDGE_NAME, MOST_BRIDGE_PEOPLE, SecretText,
};
use phoenix_store::{SecretVault, StoreError};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, VecDeque};
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use telegram::{Internet, is_token};
use tokio::sync::watch;
pub(crate) use words::Words;

/// The store's name for what is kept beside the token.
pub(crate) const BRIDGE: &str = "bridge";

/// The person has to find the bot and write to it.
const INVITED_FOR_MS: u64 = 10 * 60 * 1000;
/// So many wrong codes by anybody end the invitation.
const MOST_GUESSES: u32 = 5;
/// Letters and digits nobody takes for one another.
const CODE_LETTERS: &[u8; 32] = b"ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LENGTH: usize = 8;
/// What was written while Phoenix was closed may not be wanted any more.
const FRESH_FOR_MS: u64 = 10 * 60 * 1000;
/// More than one person writes, and nothing that writes without end.
const MOST_MESSAGES: usize = 60;
const IN_SO_LONG_MS: u64 = 60 * 60 * 1000;
/// As many chats of their own as are remembered for one person.
const MOST_OWN_CHATS: usize = 50;

enum Fault {
    Refused(BridgeRefusal),
    Store(StoreError),
}

impl From<BridgeRefusal> for Fault {
    fn from(refusal: BridgeRefusal) -> Self {
        Self::Refused(refusal)
    }
}

impl From<StoreError> for Fault {
    fn from(error: StoreError) -> Self {
        Self::Store(error)
    }
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
struct Kept {
    on: bool,
    language: String,
    bot: Option<Bot>,
    agent: AgentKind,
    folder: Option<PathBuf>,
    keeps_permissions: bool,
    people: Vec<Person>,
    /// The last message Telegram has told.
    heard: i64,
}

/// Where the token is, and whose it is.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
struct Bot {
    entry: String,
    name: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct Person {
    pub id: String,
    pub chat: i64,
    pub name: String,
    pub is_user: bool,
    /// The chat of Phoenix they write in now.
    pub session: Option<String>,
    /// Those they have started from there; one who is not the user sees no
    /// others.
    pub own: Vec<String>,
}

struct Invited {
    code: String,
    name: String,
    is_user: bool,
    until_ms: u64,
    guesses: u32,
}

/// What becomes of a message.
#[derive(Debug, PartialEq, Eq)]
pub(crate) enum Taken {
    /// Nobody answers a stranger.
    Ignored,
    Answer(String),
    /// Words of a person who was let in.
    From {
        person: Person,
        text: String,
    },
}

pub struct Bridge {
    recorder: Arc<Recorder>,
    limits: Arc<Limits>,
    vault: Arc<dyn SecretVault>,
    net: Arc<dyn BridgeNet>,
    kept: Mutex<Kept>,
    invited: Mutex<Option<Invited>>,
    trouble: Mutex<Option<BridgeTrouble>>,
    /// The chats each person was last shown a list of.
    shown: Mutex<HashMap<String, Vec<String>>>,
    /// When each person's last messages came.
    pace: Mutex<HashMap<String, VecDeque<u64>>>,
    /// Told when it is switched, or its bot is another one.
    changed: watch::Sender<()>,
}

impl Bridge {
    pub(crate) fn new(recorder: Arc<Recorder>, limits: Arc<Limits>) -> Self {
        // What cannot be read back is as in a new installation.
        let kept = recorder
            .setting(BRIDGE)
            .ok()
            .flatten()
            .and_then(|saved| serde_json::from_str(&saved).ok())
            .unwrap_or_default();
        Self {
            recorder,
            limits,
            vault: Arc::new(NoVault),
            net: Arc::new(Internet),
            kept: Mutex::new(kept),
            invited: Mutex::default(),
            trouble: Mutex::default(),
            shown: Mutex::default(),
            pace: Mutex::default(),
            changed: watch::Sender::new(()),
        }
    }

    pub(crate) fn set_vault(&mut self, vault: Arc<dyn SecretVault>) {
        self.vault = vault;
    }

    pub(crate) fn set_net(&mut self, net: Arc<dyn BridgeNet>) {
        self.net = net;
    }

    fn is_allowed(&self) -> bool {
        self.limits.allows(Surface::Bridge)
    }

    /// Whether it is to listen now.
    pub fn is_on(&self) -> bool {
        let kept = lock(&self.kept);
        kept.on && kept.bot.is_some() && self.is_allowed()
    }

    pub fn people(&self) -> usize {
        lock(&self.kept).people.len()
    }

    pub fn changes(&self) -> watch::Receiver<()> {
        self.changed.subscribe()
    }

    /// For the policy file, which may have been read again.
    pub fn look_again(&self) {
        self.changed.send_replace(());
    }

    /// Answers the window. Saving a token asks Telegram.
    pub fn answer(&self, request: BridgeRequest) -> Result<BridgeReply, StoreError> {
        let outcome = match request {
            BridgeRequest::Look => Ok(()),
            BridgeRequest::SaveToken { token } => self.save_token(&token),
            BridgeRequest::Switch { on, language } => self.switch(on, language),
            BridgeRequest::SetStart { agent, folder } => self.set_start(agent, folder),
            BridgeRequest::KeepPermissions { on } => self.keep_permissions(on),
            BridgeRequest::LetIn { name, is_user } => self.let_in(&name, is_user),
            BridgeRequest::CancelLetIn => {
                *lock(&self.invited) = None;
                Ok(())
            }
            BridgeRequest::SendOut { id } => self.send_out(&id),
            BridgeRequest::Remove => self.remove(),
        };
        match outcome {
            Ok(()) => Ok(BridgeReply::State {
                state: self.state(now_ms()),
            }),
            Err(Fault::Refused(refusal)) => Ok(BridgeReply::Refused { refusal }),
            Err(Fault::Store(error)) => Err(error),
        }
    }

    fn state(&self, now_ms: u64) -> BridgeState {
        let on = self.is_on();
        let kept = lock(&self.kept);
        BridgeState {
            on,
            bot: kept.bot.as_ref().map(|bot| bot.name.clone()),
            agent: kept.agent,
            folder: kept
                .folder
                .as_ref()
                .map(|folder| folder.to_string_lossy().into_owned()),
            keeps_permissions: kept.keeps_permissions,
            people: kept
                .people
                .iter()
                .map(|person| BridgePerson {
                    id: person.id.clone(),
                    name: person.name.clone(),
                    is_user: person.is_user,
                })
                .collect(),
            invitation: lock(&self.invited)
                .as_ref()
                .filter(|invited| now_ms <= invited.until_ms)
                .map(|invited| BridgeInvitation {
                    code: invited.code.clone(),
                    name: invited.name.clone(),
                    is_user: invited.is_user,
                    until_ms: invited.until_ms,
                }),
            trouble: lock(&self.trouble).filter(|_| on),
        }
    }

    fn check_allowed(&self) -> Result<(), BridgeRefusal> {
        if self.is_allowed() {
            Ok(())
        } else {
            Err(BridgeRefusal::LockedByPolicy)
        }
    }

    fn save_token(&self, token: &SecretText) -> Result<(), Fault> {
        self.check_allowed()?;
        let token = token.0.trim();
        if !is_token(token) {
            return Err(BridgeRefusal::NotAToken.into());
        }
        let name = telegram::who_is(&*self.net, token).map_err(|trouble| match trouble {
            BridgeTrouble::TokenRefused => BridgeRefusal::TokenRefused,
            _ => BridgeRefusal::Unreachable,
        })?;
        let entry = format!("bridge-{}", new_id());
        self.vault
            .save(&entry, &SecretText(token.to_owned()))
            .map_err(|_| BridgeRefusal::VaultFailed)?;
        let bot = Bot {
            entry: entry.clone(),
            name,
        };
        let changed = self.change(|kept| {
            kept.bot = Some(bot);
            // Another bot counts its messages anew.
            kept.heard = 0;
        });
        if changed.is_err() {
            let _ = self.vault.remove(&entry);
        }
        changed
    }

    fn switch(&self, on: bool, language: String) -> Result<(), Fault> {
        if on {
            self.check_allowed()?;
            if lock(&self.kept).bot.is_none() {
                return Err(BridgeRefusal::NoToken.into());
            }
        }
        self.change(|kept| {
            kept.on = on;
            kept.language = language;
        })
    }

    fn set_start(&self, agent: AgentKind, folder: Option<String>) -> Result<(), Fault> {
        let folder = folder.map(PathBuf::from);
        match &folder {
            None if !can_confine(agent) => return Err(BridgeRefusal::FolderNeeded.into()),
            Some(folder) if !folder.is_absolute() || !folder.is_dir() => {
                return Err(BridgeRefusal::NoSuchFolder.into());
            }
            _ => {}
        }
        self.change(|kept| (kept.agent, kept.folder) = (agent, folder))
    }

    fn keep_permissions(&self, on: bool) -> Result<(), Fault> {
        if on {
            self.check_allowed()?;
        }
        self.change(|kept| kept.keeps_permissions = on)
    }

    /// Whether nothing the user has allowed for longer than one call holds for
    /// what this person writes.
    pub(crate) fn holds(&self, person: &Person) -> bool {
        !(person.is_user && self.keeps_permissions())
    }

    pub fn keeps_permissions(&self) -> bool {
        lock(&self.kept).keeps_permissions
    }

    fn let_in(&self, name: &str, is_user: bool) -> Result<(), Fault> {
        self.check_allowed()?;
        let name = name.trim();
        if name.is_empty()
            || name.chars().count() > LONGEST_BRIDGE_NAME
            || name.chars().any(char::is_control)
        {
            return Err(BridgeRefusal::NameNeeded.into());
        }
        {
            let kept = lock(&self.kept);
            if kept.bot.is_none() {
                return Err(BridgeRefusal::NoToken.into());
            }
            if kept.people.len() >= MOST_BRIDGE_PEOPLE {
                return Err(BridgeRefusal::TooManyPeople.into());
            }
        }
        *lock(&self.invited) = Some(Invited {
            code: new_code(),
            name: name.to_owned(),
            is_user,
            until_ms: now_ms() + INVITED_FOR_MS,
            guesses: 0,
        });
        Ok(())
    }

    fn send_out(&self, id: &str) -> Result<(), Fault> {
        self.change(|kept| kept.people.retain(|person| person.id != id))
    }

    fn remove(&self) -> Result<(), Fault> {
        *lock(&self.invited) = None;
        self.change(|kept| {
            *kept = Kept {
                language: std::mem::take(&mut kept.language),
                agent: kept.agent,
                folder: kept.folder.take(),
                ..Kept::default()
            }
        })
    }

    /// Saves the change, then forgets a token nothing leads to any more.
    fn change(&self, change: impl FnOnce(&mut Kept)) -> Result<(), Fault> {
        let mut kept = lock(&self.kept);
        let mut now = kept.clone();
        change(&mut now);
        let saved = serde_json::to_string(&now).expect("names and numbers serialise");
        self.recorder.set_setting(BRIDGE, &saved)?;
        let entry = |kept: &Kept| kept.bot.as_ref().map(|bot| bot.entry.clone());
        let before = entry(&kept).filter(|before| Some(before) != entry(&now).as_ref());
        let is_other = (kept.on, entry(&kept)) != (now.on, entry(&now));
        *kept = now;
        drop(kept);
        if let Some(before) = before {
            let _ = self.vault.remove(&before);
        }
        if is_other {
            *lock(&self.trouble) = None;
            self.changed.send_replace(());
        }
        Ok(())
    }

    pub(crate) fn words(&self) -> &'static Words {
        words::of(&lock(&self.kept).language)
    }

    /// What a chat that is begun from there starts with.
    pub(crate) fn start(&self) -> (AgentKind, Option<PathBuf>) {
        let kept = lock(&self.kept);
        (kept.agent, kept.folder.clone())
    }

    fn token(&self) -> Result<String, BridgeTrouble> {
        let entry = lock(&self.kept).bot.as_ref().map(|bot| bot.entry.clone());
        match entry.map(|entry| self.vault.load(&entry)) {
            Some(Ok(Some(SecretText(token)))) if is_token(&token) => Ok(token),
            _ => Err(BridgeTrouble::TokenLost),
        }
    }

    /// Waits until somebody writes to the bot, but not for long. Each message
    /// is given out once: what Phoenix did not get to is not done later.
    pub fn listen(&self) -> Result<Vec<Incoming>, BridgeTrouble> {
        let after = lock(&self.kept).heard;
        let heard = self
            .token()
            .and_then(|token| telegram::listen(&*self.net, &token, after));
        *lock(&self.trouble) = heard.as_ref().err().copied();
        let heard = heard?;
        if let Some(last) = heard.last
            && self
                .change(|kept| kept.heard = last.max(kept.heard))
                .is_err()
        {
            return Err(BridgeTrouble::Unreachable);
        }
        Ok(heard.messages)
    }

    /// Writes to a person, if they are still let in.
    pub fn say(&self, person_id: &str, text: &str) {
        let chat = lock(&self.kept)
            .people
            .iter()
            .find(|person| person.id == person_id)
            .map(|person| person.chat);
        if let Some(chat) = chat {
            self.write(chat, text);
        }
    }

    /// Answers what somebody wrote.
    pub fn reply(&self, to: &Incoming, text: &str) {
        self.write(to.chat, text);
    }

    fn write(&self, chat: i64, text: &str) {
        if !self.is_on() {
            return;
        }
        if let Ok(token) = self.token() {
            telegram::say(&*self.net, &token, chat, text, self.words().cut);
        }
    }

    /// Who wrote it, and whether they may.
    pub(crate) fn take(&self, incoming: &Incoming, now_ms: u64) -> Taken {
        let words = self.words();
        let person = {
            let kept = lock(&self.kept);
            let found = kept.people.iter().find(|it| it.chat == incoming.chat);
            found.cloned()
        };
        let is_old = now_ms.saturating_sub(incoming.sent_at_ms) > FRESH_FOR_MS;
        let Some(person) = person else {
            return match incoming.text.as_deref() {
                Some(text) if !is_old => self.come_in(incoming.chat, text, now_ms),
                _ => Taken::Ignored,
            };
        };
        if is_old {
            return Taken::Answer(words.too_old.to_owned());
        }
        if !self.keeps_pace(&person.id, now_ms) {
            return Taken::Answer(words.too_many.to_owned());
        }
        match incoming.text.as_deref().map(str::trim) {
            Some(text) if !text.is_empty() => Taken::From {
                person,
                text: text.to_owned(),
            },
            _ => Taken::Answer(words.only_text.to_owned()),
        }
    }

    fn keeps_pace(&self, person_id: &str, now_ms: u64) -> bool {
        let mut pace = lock(&self.pace);
        let last = pace.entry(person_id.to_owned()).or_default();
        while last
            .front()
            .is_some_and(|at| now_ms.saturating_sub(*at) >= IN_SO_LONG_MS)
        {
            last.pop_front();
        }
        if last.len() >= MOST_MESSAGES {
            return false;
        }
        last.push_back(now_ms);
        true
    }

    /// Lets a person in who has the code. Everybody else hears nothing.
    fn come_in(&self, chat: i64, text: &str, now_ms: u64) -> Taken {
        let mut invited = lock(&self.invited);
        let Some(open) = invited.as_mut().filter(|it| now_ms <= it.until_ms) else {
            return Taken::Ignored;
        };
        // The first word to a bot is one Telegram writes.
        let offered = text.trim().trim_start_matches("/start").trim();
        // Other words are no guess, and end no invitation.
        if offered.chars().count() != CODE_LENGTH {
            return Taken::Ignored;
        }
        let offered = offered.to_ascii_uppercase();
        if offered != open.code {
            open.guesses += 1;
            if open.guesses >= MOST_GUESSES {
                *invited = None;
            }
            return Taken::Ignored;
        }
        let (name, is_user) = (open.name.clone(), open.is_user);
        *invited = None;
        drop(invited);
        let person = Person {
            id: new_id(),
            chat,
            name,
            is_user,
            session: None,
            own: Vec::new(),
        };
        match self.change(|kept| kept.people.push(person)) {
            Ok(()) => {
                let words = self.words();
                Taken::Answer(format!("{}\n\n{}", words.welcome, words.help))
            }
            Err(_) => Taken::Ignored,
        }
    }

    /// Remembers which chats stand behind the numbers a person sees.
    pub(crate) fn show(&self, person_id: &str, sessions: Vec<String>) {
        lock(&self.shown).insert(person_id.to_owned(), sessions);
    }

    /// The one with this number, counted from one.
    pub(crate) fn shown(&self, person_id: &str, number: usize) -> Option<String> {
        let shown = lock(&self.shown);
        shown.get(person_id)?.get(number.checked_sub(1)?).cloned()
    }

    pub fn waits_for_a_yes(&self) -> &'static str {
        self.words().wants_permission
    }

    pub fn asks(&self, question: &str) -> String {
        format!("{}\n\n{question}", self.words().asks)
    }

    pub fn failed(&self) -> &'static str {
        self.words().failed
    }

    pub fn said_nothing(&self) -> &'static str {
        self.words().nothing_said
    }

    /// The person is in this chat from now on; in none, the next words begin
    /// one.
    pub(crate) fn move_to(&self, person_id: &str, session: Option<&str>, is_own: bool) {
        // Without a store nothing is on record anywhere.
        let _ = self.change(|kept| {
            let found = kept.people.iter_mut().find(|it| it.id == person_id);
            if let Some(person) = found {
                person.session = session.map(str::to_owned);
                if let Some(session) = session.filter(|_| is_own) {
                    person.own.insert(0, session.to_owned());
                    person.own.truncate(MOST_OWN_CHATS);
                }
            }
        });
    }
}

fn new_code() -> String {
    let mut random = [0; CODE_LENGTH];
    getrandom::fill(&mut random).expect("the system has random numbers");
    random
        .iter()
        .map(|byte| char::from(CODE_LETTERS[usize::from(byte % 32)]))
        .collect()
}

#[cfg(test)]
mod tests;
