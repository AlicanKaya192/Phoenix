//! Whether Phoenix may be opened in the user's browser, and how much a tab
//! may do there. `phoenixd` listens and asks here.
//!
//! It is off in a new installation. A tab then reads and writes messages;
//! that it may decide, too, is a switch of its own.

use crate::limits::{Limits, Surface};
use crate::recorder::Recorder;
use crate::session::lock;
use phoenix_store::StoreError;
use serde::{Deserialize, Serialize};
use std::sync::{Arc, Mutex};

/// The store's name for the two switches.
pub(crate) const WEB_PAGE: &str = "web_page";

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
struct Kept {
    on: bool,
    decides: bool,
}

pub struct WebPage {
    recorder: Arc<Recorder>,
    limits: Arc<Limits>,
    kept: Mutex<Kept>,
}

impl WebPage {
    pub(crate) fn new(recorder: Arc<Recorder>, limits: Arc<Limits>) -> Self {
        // What cannot be read back is as in a new installation.
        let saved = recorder.setting(WEB_PAGE).ok().flatten();
        let kept = saved
            .and_then(|saved| serde_json::from_str(&saved).ok())
            .unwrap_or_default();
        Self {
            recorder,
            limits,
            kept: Mutex::new(kept),
        }
    }

    pub fn is_allowed(&self) -> bool {
        self.limits.allows(Surface::WebPage)
    }

    /// Whether it is to answer now.
    pub fn is_on(&self) -> bool {
        lock(&self.kept).on && self.is_allowed()
    }

    /// Whether a tab may do what the window may.
    pub fn decides(&self) -> bool {
        lock(&self.kept).decides && self.is_on()
    }

    /// Switched off it also forgets that a tab may decide: the next time it
    /// is on, that is asked anew.
    pub fn switch(&self, on: bool) -> Result<(), StoreError> {
        self.change(|kept| {
            kept.on = on;
            kept.decides &= on;
        })
    }

    pub fn let_decide(&self, on: bool) -> Result<(), StoreError> {
        self.change(|kept| kept.decides = on && kept.on)
    }

    fn change(&self, change: impl FnOnce(&mut Kept)) -> Result<(), StoreError> {
        let mut kept = lock(&self.kept);
        let mut now = *kept;
        change(&mut now);
        let saved = serde_json::to_string(&now).expect("two switches serialise");
        self.recorder.set_setting(WEB_PAGE, &saved)?;
        *kept = now;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_store::{DatabaseKey, KEY_LEN, Store};

    #[test]
    fn tab_decides_only_while_the_page_is_on_and_after_a_yes_of_its_own() {
        let root = std::env::temp_dir();
        let dir = phoenix_testkit::fresh_dir(&root.to_string_lossy(), "web-sayfasi");
        let opened = || {
            let key = DatabaseKey::from_bytes(&[6; KEY_LEN]).expect("valid length");
            let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
            let limits = Limits::default();
            limits.follow(Some(dir.join("ilke/policy.json")));
            WebPage::new(Arc::new(Recorder::new(store)), Arc::new(limits))
        };
        let page = opened();
        assert!(!page.is_on() && !page.decides());

        page.let_decide(true).unwrap();
        assert!(!page.decides(), "there is no page");
        page.switch(true).unwrap();
        assert!(page.is_on() && !page.decides());
        page.let_decide(true).unwrap();
        drop(page);

        let page = opened();
        assert!(page.is_on() && page.decides(), "it is kept");
        page.switch(false).unwrap();
        page.switch(true).unwrap();
        assert!(!page.decides(), "it is asked anew");

        page.let_decide(true).unwrap();
        std::fs::create_dir(dir.join("ilke")).expect("made");
        let policy = r#"{"version": 1, "web_page": false}"#;
        std::fs::write(dir.join("ilke/policy.json"), policy).expect("written");
        page.limits.read_again();
        assert!(!page.is_on() && !page.decides());
    }
}
