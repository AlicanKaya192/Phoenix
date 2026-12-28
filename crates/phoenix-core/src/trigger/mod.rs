//! What sets work off beside the clock. This keeps what the user has set up
//! and says what holds; `phoenixd` listens and looks, and `core/hooks.rs` runs the
//! user's commands.
//!
//! Nothing here gives a permission. A signed request only starts a routine,
//! under that routine's rules; a hook runs only what the user has approved
//! word for word; a standing order is words to the agent.

mod github;
mod signature;

use crate::guidelines::single_spaced;
use crate::limits::{Limits, Surface};
use crate::mcp::NoVault;
use crate::recorder::{Recorder, now_ms};
use crate::session::{lock, new_id};
use github::KeptWatch;
pub use github::{Opened, opened_on_github};
use phoenix_permission::is_inside;
use phoenix_protocol::{
    Hook, HookDraft, HookEvent, HookRun, LONGEST_HOOK_COMMAND, LONGEST_STANDING_ORDER, MOST_HOOKS,
    MOST_STANDING_HOURS, MOST_STANDING_ORDERS, SecretText, StandingOrder, TriggerListing,
    TriggerRefusal, USUAL_STANDING_HOURS, WebhookState,
};
use phoenix_store::{SecretVault, StoreError, mask_secrets};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
pub(crate) use signature::hex;
use signature::{is_same, sign};
use std::collections::HashMap;
use std::path::Path;
use std::sync::{Arc, Mutex};
use tokio::sync::Notify;

/// The store's name for all of it.
pub(crate) const TRIGGERS: &str = "triggers";
const KEY_PREFIX: &str = "phx_hook_";
const HOUR_MS: u64 = 60 * 60 * 1000;
const SECOND_MS: u64 = 1000;
/// A signed request holds for so long before and after its time.
pub const SIGNED_FOR_SECS: u64 = 5 * 60;
const SHORTEST_NONCE: usize = 16;
const LONGEST_NONCE: usize = 100;

/// Why a request came to nothing.
#[derive(Debug, thiserror::Error)]
pub enum TriggerFault {
    #[error("refused: {0:?}")]
    Refused(TriggerRefusal),
    #[error(transparent)]
    Store(#[from] StoreError),
}

impl From<TriggerRefusal> for TriggerFault {
    fn from(refusal: TriggerRefusal) -> Self {
        Self::Refused(refusal)
    }
}

/// What a request to the webhook says of itself.
#[derive(Debug, Clone, Copy)]
pub struct Signed<'a> {
    /// Seconds since the Unix epoch, as it was sent.
    pub time: &'a str,
    /// A word no other request has used.
    pub nonce: &'a str,
    pub signature: &'a str,
    pub body: &'a [u8],
}

/// What the holder of `key` signs such a request with.
pub fn signature(key: &SecretText, time: &str, nonce: &str, body: &[u8]) -> String {
    let parts = [time.as_bytes(), b".", nonce.as_bytes(), b".", body];
    sign(key.0.as_bytes(), &parts)
}

/// Why a request to the webhook is not taken.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum BadSignature {
    /// It is not signed with the key, or not in full.
    Unsigned,
    /// Its time is too far from now, or before the door was opened.
    Stale,
    /// It has come before.
    Repeated,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
struct KeptHook {
    id: String,
    draft: HookDraft,
    /// The fingerprint of what the user has approved last.
    approved: Option<String>,
    last: Option<HookRun>,
}

impl KeptHook {
    fn is_approved(&self) -> bool {
        self.approved.as_deref() == Some(&fingerprint(&self.draft))
    }

    fn shown(&self) -> Hook {
        Hook {
            id: self.id.clone(),
            fingerprint: fingerprint(&self.draft),
            approved: self.is_approved(),
            draft: self.draft.clone(),
            last: self.last.clone(),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
struct Kept {
    webhook_on: bool,
    routine_id: Option<String>,
    /// The credential store's entry of the key.
    key_entry: Option<String>,
    github_on: bool,
    github: Vec<KeptWatch>,
    hooks_on: bool,
    hooks: Vec<KeptHook>,
    standing_on: bool,
    standing_hours: u32,
    standing: Vec<StandingOrder>,
}

impl Default for Kept {
    fn default() -> Self {
        Self {
            webhook_on: false,
            routine_id: None,
            key_entry: None,
            github_on: false,
            github: Vec::new(),
            hooks_on: false,
            hooks: Vec::new(),
            standing_on: false,
            standing_hours: USUAL_STANDING_HOURS,
            standing: Vec::new(),
        }
    }
}

impl Kept {
    /// What cannot be read back is as in a new installation: nothing is on.
    fn load(recorder: &Recorder) -> Self {
        let saved = recorder.setting(TRIGGERS).ok().flatten();
        saved
            .and_then(|saved| serde_json::from_str(&saved).ok())
            .unwrap_or_default()
    }

    fn hook(&mut self, id: &str) -> Result<&mut KeptHook, TriggerRefusal> {
        let found = self.hooks.iter_mut().find(|hook| hook.id == id);
        found.ok_or(TriggerRefusal::NoSuchHook)
    }
}

pub struct Triggers {
    recorder: Arc<Recorder>,
    limits: Arc<Limits>,
    vault: Arc<dyn SecretVault>,
    kept: Mutex<Kept>,
    /// The key once it was read, so that not every request goes to the
    /// credential store.
    known_key: Mutex<Option<SecretText>>,
    /// The words that were used, with the time of their request in seconds.
    used: Mutex<HashMap<String, u64>>,
    opened_ms: u64,
    github_changed: Notify,
}

impl Triggers {
    pub(crate) fn new(recorder: Arc<Recorder>, limits: Arc<Limits>) -> Self {
        Self {
            kept: Mutex::new(Kept::load(&recorder)),
            recorder,
            limits,
            vault: Arc::new(NoVault),
            known_key: Mutex::default(),
            used: Mutex::default(),
            opened_ms: now_ms(),
            github_changed: Notify::new(),
        }
    }

    pub(crate) fn set_vault(&mut self, vault: Arc<dyn SecretVault>) {
        self.vault = vault;
    }

    fn is_allowed(&self) -> bool {
        self.limits.allows(Surface::Triggers)
    }

    fn check_allowed(&self) -> Result<(), TriggerRefusal> {
        if self.is_allowed() {
            Ok(())
        } else {
            Err(TriggerRefusal::LockedByPolicy)
        }
    }

    /// All there is; where the webhook listens is for the caller to say.
    pub fn listing(&self) -> TriggerListing {
        self.listing_at(now_ms())
    }

    fn listing_at(&self, now_ms: u64) -> TriggerListing {
        let kept = lock(&self.kept);
        let mut standing: Vec<StandingOrder> = kept
            .standing
            .iter()
            .filter(|order| now_ms < order.until_ms)
            .cloned()
            .collect();
        standing.sort_by_key(|order| order.until_ms);
        TriggerListing {
            webhook: WebhookState {
                on: kept.webhook_on,
                address: None,
                routine_id: kept.routine_id.clone(),
                has_key: kept.key_entry.is_some(),
            },
            github_on: kept.github_on,
            github: kept.github.iter().map(KeptWatch::shown).collect(),
            hooks_on: kept.hooks_on,
            hooks: kept.hooks.iter().map(KeptHook::shown).collect(),
            standing_on: kept.standing_on,
            standing_hours: kept.standing_hours,
            standing,
            allowed: self.is_allowed(),
        }
    }

    // The webhook.

    /// Whether it is to listen now.
    pub fn is_webhook_on(&self) -> bool {
        lock(&self.kept).webhook_on && self.is_allowed()
    }

    pub fn routine_to_start(&self) -> Option<String> {
        lock(&self.kept).routine_id.clone()
    }

    pub fn switch_webhook(&self, on: bool) -> Result<(), TriggerFault> {
        if on {
            self.check_allowed()?;
            let (has_routine, has_key) = {
                let kept = lock(&self.kept);
                (kept.routine_id.is_some(), kept.key_entry.is_some())
            };
            if !has_routine {
                return Err(TriggerRefusal::NoRoutine.into());
            }
            if !has_key {
                self.make_key()?;
            }
        }
        self.change(|kept| {
            kept.webhook_on = on;
            Ok(())
        })
    }

    pub fn pick_routine(&self, routine_id: &str) -> Result<(), TriggerFault> {
        self.change(|kept| {
            kept.routine_id = Some(routine_id.to_owned());
            Ok(())
        })
    }

    /// Without it nothing is started any more, so nothing listens either.
    pub fn forget_routine(&self, routine_id: &str) -> Result<(), StoreError> {
        self.keep(|kept| {
            if kept.routine_id.as_deref() == Some(routine_id) {
                kept.routine_id = None;
                kept.webhook_on = false;
            }
            kept.github.retain(|watch| watch.routine_id != routine_id);
        })
    }

    pub fn make_key(&self) -> Result<(), TriggerFault> {
        self.check_allowed()?;
        let text = SecretText(format!("{KEY_PREFIX}{}{}", new_id(), new_id()));
        let entry = format!("webhook-{}", new_id());
        self.vault
            .save(&entry, &text)
            .map_err(|_| TriggerRefusal::VaultFailed)?;
        let mut before = None;
        let done = self.change(|kept| {
            before = kept.key_entry.replace(entry.clone());
            Ok(())
        });
        if let Err(fault) = done {
            let _ = self.vault.remove(&entry);
            return Err(fault);
        }
        *lock(&self.known_key) = Some(text);
        if let Some(before) = before {
            // What the credential store would not give up signs nothing.
            let _ = self.vault.remove(&before);
        }
        Ok(())
    }

    pub fn key(&self) -> Result<SecretText, TriggerRefusal> {
        let entry = lock(&self.kept).key_entry.clone();
        let entry = entry.ok_or(TriggerRefusal::KeyMissing)?;
        let mut known = lock(&self.known_key);
        if let Some(key) = &*known {
            return Ok(key.clone());
        }
        let key = self
            .vault
            .load(&entry)
            .map_err(|_| TriggerRefusal::VaultFailed)?
            .ok_or(TriggerRefusal::KeyMissing)?;
        *known = Some(key.clone());
        Ok(key)
    }

    /// Whether the request is the key holder's, of now, and new. It counts as
    /// used from here on.
    pub fn check_signature(&self, request: Signed<'_>) -> Result<(), BadSignature> {
        self.check_signature_at(request, now_ms())
    }

    fn check_signature_at(&self, request: Signed<'_>, now_ms: u64) -> Result<(), BadSignature> {
        let Signed { time, nonce, .. } = request;
        let key = self.key().map_err(|_| BadSignature::Unsigned)?;
        let expected = signature(&key, time, nonce, request.body);
        // Before anything else is told of the request.
        if !is_same(&expected, request.signature) || !is_nonce(nonce) {
            return Err(BadSignature::Unsigned);
        }
        let sent: u64 = time.parse().map_err(|_| BadSignature::Unsigned)?;
        let now = now_ms / SECOND_MS;
        // The words used before Phoenix was opened are not known any more.
        if sent.abs_diff(now) > SIGNED_FOR_SECS || sent < self.opened_ms.div_ceil(SECOND_MS) {
            return Err(BadSignature::Stale);
        }
        let mut used = lock(&self.used);
        used.retain(|_, sent| *sent + SIGNED_FOR_SECS >= now);
        if used.insert(nonce.to_owned(), sent).is_some() {
            return Err(BadSignature::Repeated);
        }
        Ok(())
    }

    // The hooks.

    pub fn switch_hooks(&self, on: bool) -> Result<(), TriggerFault> {
        if on {
            self.check_allowed()?;
        }
        self.change(|kept| {
            kept.hooks_on = on;
            Ok(())
        })
    }

    pub fn add_hook(&self, draft: HookDraft) -> Result<(), TriggerFault> {
        let draft = checked(draft)?;
        self.change(|kept| {
            if kept.hooks.len() >= MOST_HOOKS {
                return Err(TriggerRefusal::TooMany);
            }
            kept.hooks.push(KeptHook {
                id: new_id(),
                approved: Some(fingerprint(&draft)),
                draft,
                last: None,
            });
            Ok(())
        })
    }

    pub fn edit_hook(&self, id: &str, draft: HookDraft) -> Result<(), TriggerFault> {
        let draft = checked(draft)?;
        self.change(|kept| {
            let hook = kept.hook(id)?;
            hook.draft = draft;
            // Also when it is changed back: the user approves what they see.
            hook.approved = None;
            Ok(())
        })
    }

    pub fn approve_hook(&self, id: &str, shown: &str) -> Result<(), TriggerFault> {
        self.change(|kept| {
            let hook = kept.hook(id)?;
            if fingerprint(&hook.draft) != shown {
                return Err(TriggerRefusal::HasChanged);
            }
            hook.approved = Some(shown.to_owned());
            Ok(())
        })
    }

    pub fn remove_hook(&self, id: &str) -> Result<(), TriggerFault> {
        self.change(|kept| {
            kept.hook(id)?;
            kept.hooks.retain(|hook| hook.id != id);
            Ok(())
        })
    }

    /// The hooks `event` sets off in a chat that works in `cwd`.
    pub(crate) fn set_off(&self, event: HookEvent, cwd: &Path) -> Vec<String> {
        let kept = lock(&self.kept);
        if !kept.hooks_on || !self.is_allowed() {
            return Vec::new();
        }
        kept.hooks
            .iter()
            .filter(|hook| hook.is_approved() && hook.draft.event == event)
            .filter(|hook| is_inside(cwd, Path::new(&hook.draft.folder)))
            .map(|hook| hook.id.clone())
            .collect()
    }

    /// What a hook runs; `None` once it may not any more.
    pub(crate) fn hook_to_run(&self, id: &str) -> Option<HookDraft> {
        let mut kept = lock(&self.kept);
        if !kept.hooks_on || !self.is_allowed() {
            return None;
        }
        let hook = kept.hook(id).ok()?;
        hook.is_approved().then(|| hook.draft.clone())
    }

    pub(crate) fn hook_ran(&self, id: &str, run: HookRun) -> Result<(), StoreError> {
        self.keep(|kept| {
            if let Ok(hook) = kept.hook(id) {
                hook.last = Some(run);
            }
        })
    }

    // The standing orders.

    pub fn switch_standing(&self, on: bool) -> Result<(), TriggerFault> {
        if on {
            self.check_allowed()?;
        }
        self.change(|kept| {
            kept.standing_on = on;
            Ok(())
        })
    }

    pub fn set_standing_hours(&self, hours: u32) -> Result<(), TriggerFault> {
        if hours == 0 || hours > MOST_STANDING_HOURS {
            return Err(TriggerRefusal::BadHours.into());
        }
        self.change(|kept| {
            kept.standing_hours = hours;
            Ok(())
        })
    }

    pub fn add_standing(&self, text: &str, folder: &str) -> Result<(), TriggerFault> {
        self.add_standing_at(text, folder, now_ms())
    }

    fn add_standing_at(&self, text: &str, folder: &str, now_ms: u64) -> Result<(), TriggerFault> {
        self.check_allowed()?;
        // On one line, so that none can pass for something else.
        let text = single_spaced(text);
        if text.is_empty() {
            return Err(TriggerRefusal::NoText.into());
        }
        check_words(&text, LONGEST_STANDING_ORDER)?;
        check_folder(folder)?;
        self.change(|kept| {
            kept.standing.retain(|order| now_ms < order.until_ms);
            if kept.standing.len() >= MOST_STANDING_ORDERS {
                return Err(TriggerRefusal::TooMany);
            }
            kept.standing.push(StandingOrder {
                id: new_id(),
                text,
                folder: folder.to_owned(),
                until_ms: now_ms + u64::from(kept.standing_hours) * HOUR_MS,
            });
            Ok(())
        })
    }

    pub fn cancel_standing(&self, id: &str) -> Result<(), TriggerFault> {
        self.change(|kept| {
            let before = kept.standing.len();
            kept.standing.retain(|order| order.id != id);
            if kept.standing.len() == before {
                return Err(TriggerRefusal::NoSuchOrder);
            }
            Ok(())
        })
    }

    /// What every turn in `cwd` is told of now.
    pub(crate) fn notice(&self, cwd: &Path) -> Option<String> {
        self.notice_at(cwd, now_ms())
    }

    fn notice_at(&self, cwd: &Path, now_ms: u64) -> Option<String> {
        let kept = lock(&self.kept);
        if !kept.standing_on || !self.is_allowed() {
            return None;
        }
        let orders: Vec<String> = kept
            .standing
            .iter()
            .filter(|order| now_ms < order.until_ms && is_inside(cwd, Path::new(&order.folder)))
            .map(|order| format!("- {}", order.text))
            .collect();
        (!orders.is_empty()).then(|| {
            format!(
                "[Phoenix] The user's standing instructions for this project, which hold for \
                 every turn for now. They give no permission: whatever needs one is asked for as \
                 always.\n{}",
                orders.join("\n")
            )
        })
    }

    /// Changes what is kept at the user's word, or says why not.
    fn change(
        &self,
        change: impl FnOnce(&mut Kept) -> Result<(), TriggerRefusal>,
    ) -> Result<(), TriggerFault> {
        let mut done = Ok(());
        self.keep(|kept| {
            let before = kept.clone();
            done = change(kept);
            if done.is_err() {
                *kept = before;
            }
        })?;
        Ok(done?)
    }

    /// Writes what `change` has changed, before anybody acts on it.
    fn keep(&self, change: impl FnOnce(&mut Kept)) -> Result<(), StoreError> {
        let mut kept = lock(&self.kept);
        let mut now = kept.clone();
        change(&mut now);
        if now != *kept {
            let saved = serde_json::to_string(&now).expect("triggers serialise");
            self.recorder.set_setting(TRIGGERS, &saved)?;
            *kept = now;
        }
        Ok(())
    }
}

fn is_nonce(nonce: &str) -> bool {
    (SHORTEST_NONCE..=LONGEST_NONCE).contains(&nonce.len())
        && nonce
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_'))
}

/// Of everything the user approves with a hook.
fn fingerprint(draft: &HookDraft) -> String {
    let whole = serde_json::to_vec(draft).expect("a hook serialises");
    hex(&Sha256::digest(whole))
}

fn checked(draft: HookDraft) -> Result<HookDraft, TriggerRefusal> {
    let command = draft.command.trim().to_owned();
    if command.is_empty() {
        return Err(TriggerRefusal::NoCommand);
    }
    check_words(&command, LONGEST_HOOK_COMMAND)?;
    check_folder(&draft.folder)?;
    Ok(HookDraft { command, ..draft })
}

fn check_words(text: &str, longest: usize) -> Result<(), TriggerRefusal> {
    if text.chars().count() > longest {
        return Err(TriggerRefusal::TooLong);
    }
    // Masked in the store, it would lack what it is about.
    if mask_secrets(text) != text {
        return Err(TriggerRefusal::HoldsSecret);
    }
    Ok(())
}

fn check_folder(folder: &str) -> Result<(), TriggerRefusal> {
    let folder = Path::new(folder);
    if folder.is_absolute() && folder.is_dir() {
        Ok(())
    } else {
        Err(TriggerRefusal::NoFolder)
    }
}

#[cfg(test)]
mod tests;
