//! The finish notice: after each turn one small message goes to the address
//! the user gave, and says that it ended, how, and how long it took. What
//! was said stays here.
//!
//! It is off in a new installation. The address is kept in the system's
//! credential store, as it often holds a key, and nobody is told it again.

mod address;
mod post;

pub use address::Address;
pub use post::NoticeNet;

use crate::limits::{Limits, Surface};
use crate::mcp::NoVault;
use crate::recorder::{Recorder, now_ms};
use crate::session::{lock, new_id};
use address::{is_public, parse};
use phoenix_protocol::{
    FinishNotice, FinishNoticeReply, FinishNoticeRequest, FinishNoticeState, FinishState,
    NoticeOutcome, NoticeRefusal, NoticeSent, SecretText,
};
use phoenix_store::{SecretVault, StoreError};
use post::Internet;
use serde_json::{Value, json};
use std::net::IpAddr;
use std::sync::{Arc, Mutex};

/// The store's name for the switch and where the address is kept.
pub(crate) const FINISH_NOTICE: &str = "finish_notice";

enum Fault {
    Refused(NoticeRefusal),
    Store(StoreError),
}

impl From<NoticeRefusal> for Fault {
    fn from(refusal: NoticeRefusal) -> Self {
        Self::Refused(refusal)
    }
}

impl From<StoreError> for Fault {
    fn from(error: StoreError) -> Self {
        Self::Store(error)
    }
}

#[derive(Clone, Default)]
struct Kept {
    on: bool,
    place: Option<Place>,
}

/// Where the address is, and whose it is.
#[derive(Clone)]
struct Place {
    entry: String,
    host: String,
}

impl Kept {
    fn load(recorder: &Recorder) -> Self {
        let saved = recorder.setting(FINISH_NOTICE).ok().flatten();
        let Some(saved) = saved.and_then(|saved| serde_json::from_str::<Value>(&saved).ok()) else {
            return Self::default();
        };
        let text = |name: &str| saved[name].as_str().map(str::to_owned);
        Self {
            on: saved["on"].as_bool().unwrap_or_default(),
            place: text("entry")
                .zip(text("host"))
                .map(|(entry, host)| Place { entry, host }),
        }
    }

    fn to_json(&self) -> Value {
        json!({
            "on": self.on,
            "entry": self.place.as_ref().map(|place| &place.entry),
            "host": self.place.as_ref().map(|place| &place.host),
        })
    }
}

pub struct FinishNotices {
    recorder: Arc<Recorder>,
    limits: Arc<Limits>,
    vault: Arc<dyn SecretVault>,
    net: Arc<dyn NoticeNet>,
    kept: Mutex<Kept>,
    last: Mutex<Option<NoticeSent>>,
}

impl FinishNotices {
    pub(crate) fn new(recorder: Arc<Recorder>, limits: Arc<Limits>) -> Self {
        Self {
            kept: Mutex::new(Kept::load(&recorder)),
            recorder,
            limits,
            vault: Arc::new(NoVault),
            net: Arc::new(Internet),
            last: Mutex::default(),
        }
    }

    pub(crate) fn set_vault(&mut self, vault: Arc<dyn SecretVault>) {
        self.vault = vault;
    }

    pub(crate) fn set_net(&mut self, net: Arc<dyn NoticeNet>) {
        self.net = net;
    }

    /// Whether a turn that ends now is told.
    pub fn is_on(&self) -> bool {
        lock(&self.kept).on && self.is_allowed()
    }

    fn is_allowed(&self) -> bool {
        self.limits.allows(Surface::FinishNotice)
    }

    /// Answers the window. Trying the address waits for the other end.
    pub fn answer(&self, request: FinishNoticeRequest) -> Result<FinishNoticeReply, StoreError> {
        let outcome = match request {
            FinishNoticeRequest::Look => Ok(()),
            FinishNoticeRequest::Save { address } => self.save_address(&address),
            FinishNoticeRequest::Switch { on } => self.switch(on),
            FinishNoticeRequest::Remove => self.remove(),
            FinishNoticeRequest::Try => self.try_once(),
        };
        match outcome {
            Ok(()) => Ok(FinishNoticeReply::State {
                state: self.state(),
            }),
            Err(Fault::Refused(refusal)) => Ok(FinishNoticeReply::Refused { refusal }),
            Err(Fault::Store(error)) => Err(error),
        }
    }

    fn state(&self) -> FinishNoticeState {
        FinishNoticeState {
            on: self.is_on(),
            host: lock(&self.kept)
                .place
                .as_ref()
                .map(|place| place.host.clone()),
            last: *lock(&self.last),
        }
    }

    fn check_allowed(&self) -> Result<(), NoticeRefusal> {
        if self.is_allowed() {
            Ok(())
        } else {
            Err(NoticeRefusal::LockedByPolicy)
        }
    }

    fn save_address(&self, text: &SecretText) -> Result<(), Fault> {
        self.check_allowed()?;
        let address = parse(&text.0)?;
        let entry = format!("finish-notice-{}", new_id());
        self.vault
            .save(&entry, &SecretText(address.whole))
            .map_err(|_| NoticeRefusal::VaultFailed)?;
        let place = Place {
            entry: entry.clone(),
            host: address.host,
        };
        let changed = self.change(|kept| kept.place = Some(place));
        if changed.is_err() {
            let _ = self.vault.remove(&entry);
        }
        // What was heard was about the other address.
        *lock(&self.last) = None;
        changed
    }

    fn switch(&self, on: bool) -> Result<(), Fault> {
        if on {
            self.check_allowed()?;
            if lock(&self.kept).place.is_none() {
                return Err(NoticeRefusal::NoAddress.into());
            }
        }
        self.change(|kept| kept.on = on)
    }

    fn remove(&self) -> Result<(), Fault> {
        *lock(&self.last) = None;
        self.change(|kept| *kept = Kept::default())
    }

    /// Saves the change, then forgets an address nothing leads to any more.
    fn change(&self, change: impl FnOnce(&mut Kept)) -> Result<(), Fault> {
        let mut kept = lock(&self.kept);
        let mut now = kept.clone();
        change(&mut now);
        self.recorder
            .set_setting(FINISH_NOTICE, &now.to_json().to_string())?;
        let entry = |kept: &Kept| kept.place.as_ref().map(|place| place.entry.clone());
        let before = entry(&kept).filter(|before| Some(before) != entry(&now).as_ref());
        *kept = now;
        if let Some(before) = before {
            let _ = self.vault.remove(&before);
        }
        Ok(())
    }

    fn try_once(&self) -> Result<(), Fault> {
        self.check_allowed()?;
        if lock(&self.kept).place.is_none() {
            return Err(NoticeRefusal::NoAddress.into());
        }
        self.send(&FinishNotice {
            state: FinishState::Test,
            session: "test".to_owned(),
            seconds: Some(0),
        });
        Ok(())
    }

    /// Tells that a turn has ended, if that is still wanted. Waits for the
    /// other end, but not for long.
    pub fn tell(&self, notice: &FinishNotice) {
        if self.is_on() {
            self.send(notice);
        }
    }

    fn send(&self, notice: &FinishNotice) {
        let Some(place) = lock(&self.kept).place.clone() else {
            return;
        };
        let outcome = match self.vault.load(&place.entry) {
            Ok(Some(SecretText(whole))) => match parse(&whole) {
                Ok(address) => self.deliver(&address, notice),
                Err(_) => NoticeOutcome::AddressLost,
            },
            Ok(None) | Err(_) => NoticeOutcome::AddressLost,
        };
        *lock(&self.last) = Some(NoticeSent {
            at_ms: now_ms(),
            outcome,
        });
    }

    /// The name is looked up each time: it may lead somewhere else today.
    fn deliver(&self, address: &Address, notice: &FinishNotice) -> NoticeOutcome {
        let places = self.net.lookup(&address.host, address.port);
        if !places.iter().all(|place| is_public(*place)) {
            return NoticeOutcome::InnerNetwork;
        }
        let Some(place) = places
            .iter()
            .find(|place| matches!(place, IpAddr::V4(_)))
            .or(places.first())
        else {
            return NoticeOutcome::NotFound;
        };
        let body = serde_json::to_string(notice).expect("a notice serialises");
        match self.net.post(address, *place, &body) {
            Some(200..=299) => NoticeOutcome::Delivered,
            Some(300..=399) => NoticeOutcome::Redirected,
            Some(status) => NoticeOutcome::Refused { status },
            None => NoticeOutcome::Unreachable,
        }
    }
}
