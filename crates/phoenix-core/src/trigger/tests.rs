//! What sets work off, by a clock the tests set.

use super::*;
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use std::collections::BTreeMap;
use std::fs;
use std::path::PathBuf;

const HOUR: u64 = 3_600_000;
const NONCE: &str = "0123456789abcdef";

#[derive(Default)]
struct MemoryVault(Mutex<BTreeMap<String, SecretText>>);

impl SecretVault for MemoryVault {
    fn save(&self, name: &str, value: &SecretText) -> Result<(), StoreError> {
        lock(&self.0).insert(name.to_owned(), value.clone());
        Ok(())
    }

    fn load(&self, name: &str) -> Result<Option<SecretText>, StoreError> {
        Ok(lock(&self.0).get(name).cloned())
    }

    fn remove(&self, name: &str) -> Result<(), StoreError> {
        lock(&self.0).remove(name);
        Ok(())
    }
}

pub(super) struct Bench {
    pub(super) triggers: Triggers,
    vault: Arc<MemoryVault>,
    dir: PathBuf,
}

fn opened(dir: PathBuf, vault: Arc<MemoryVault>) -> Bench {
    let key = DatabaseKey::from_bytes(&[6; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let limits = Limits::default();
    limits.follow(Some(dir.join("ilke/policy.json")));
    let mut triggers = Triggers::new(Arc::new(Recorder::new(store)), Arc::new(limits));
    triggers.set_vault(Arc::clone(&vault) as Arc<dyn SecretVault>);
    Bench {
        triggers,
        vault,
        dir,
    }
}

pub(super) fn bench(name: &str) -> Bench {
    let root = std::env::temp_dir();
    let dir = phoenix_testkit::fresh_dir(&root.to_string_lossy(), &format!("tetik-{name}"));
    fs::create_dir(dir.join("proje")).expect("made");
    opened(dir, Arc::default())
}

impl Bench {
    fn project(&self) -> PathBuf {
        self.dir.join("proje")
    }

    fn draft(&self, command: &str) -> HookDraft {
        HookDraft {
            event: HookEvent::TurnFinished,
            command: command.to_owned(),
            folder: self.project().display().to_string(),
        }
    }

    fn hook(&self) -> Hook {
        self.triggers.listing().hooks[0].clone()
    }

    fn fired(&self) -> usize {
        let set_off = |cwd: &Path| self.triggers.set_off(HookEvent::TurnFinished, cwd);
        assert_eq!(set_off(&self.dir), [""; 0], "another folder");
        set_off(&self.project()).len()
    }

    pub(super) fn close_by_policy(&self) {
        fs::create_dir(self.dir.join("ilke")).expect("made");
        let closed = r#"{ "version": 1, "triggers": false }"#;
        fs::write(self.dir.join("ilke/policy.json"), closed).expect("written");
        self.triggers.limits.read_again();
    }

    fn signed(&self, time: u64, nonce: &str, body: &str) -> String {
        let key = self.triggers.key().expect("there is a key");
        let time = time.to_string();
        let parts = [&time, ".", nonce, ".", body].map(str::as_bytes);
        sign(key.0.as_bytes(), &parts)
    }

    fn check(&self, sent: u64, nonce: &str, signature: &str, body: &str) -> Option<BadSignature> {
        let request = Signed {
            time: &sent.to_string(),
            nonce,
            signature,
            body: body.as_bytes(),
        };
        self.triggers.check_signature_at(request, self.now()).err()
    }

    /// Some time after Phoenix was opened.
    fn now(&self) -> u64 {
        self.triggers.opened_ms + HOUR
    }
}

fn refusal<T: std::fmt::Debug>(done: Result<T, TriggerFault>) -> TriggerRefusal {
    match done.expect_err("it is refused") {
        TriggerFault::Refused(refusal) => refusal,
        TriggerFault::Store(failure) => panic!("{failure}"),
    }
}

#[test]
fn everything_is_off_at_first() {
    let bench = bench("ilk");
    let listing = bench.triggers.listing();

    assert!(!listing.webhook.on && !listing.hooks_on && !listing.standing_on);
    assert!(!listing.webhook.has_key);
    assert_eq!(listing.standing_hours, 24);
    assert!(listing.allowed);
}

#[test]
fn webhook_needs_a_routine_and_makes_a_key_of_its_own() {
    let bench = bench("kapi");
    let triggers = &bench.triggers;
    assert_eq!(
        refusal(triggers.switch_webhook(true)),
        TriggerRefusal::NoRoutine
    );
    triggers.pick_routine("gece").expect("it is kept");
    triggers.switch_webhook(true).expect("it is on");

    assert!(triggers.is_webhook_on());
    let key = triggers.key().expect("there is a key");
    let kept = triggers.recorder.setting(TRIGGERS).unwrap().unwrap();
    assert!(!kept.contains(&key.0), "the key is no part of the record");
    assert_ne!(
        mask_secrets(&key.0),
        key.0,
        "it is hidden where it turns up"
    );

    triggers.make_key().expect("a new key");
    assert_ne!(triggers.key().unwrap().0, key.0);
    assert_eq!(lock(&bench.vault.0).len(), 1, "the one before is gone");

    triggers.forget_routine("baska").expect("it is kept");
    assert!(triggers.is_webhook_on());
    triggers.forget_routine("gece").expect("it is kept");
    assert!(!triggers.is_webhook_on());
}

#[test]
fn request_is_taken_once_and_only_as_it_was_signed() {
    let bench = bench("imza");
    bench.triggers.make_key().expect("a key");
    let now = bench.now() / SECOND_MS;
    let good = bench.signed(now, NONCE, "veri");

    for (sent, nonce, signature, body) in [
        (now, NONCE, "", "veri"),
        (now, NONCE, &good[..63], "veri"),
        (now, NONCE, good.as_str(), "başka"),
        (now + 1, NONCE, good.as_str(), "veri"),
        (now, "fedcba9876543210", good.as_str(), "veri"),
    ] {
        let refused = bench.check(sent, nonce, signature, body);
        assert_eq!(
            refused,
            Some(BadSignature::Unsigned),
            "{sent} {nonce} {body}"
        );
    }
    let short = bench.signed(now, "kisa", "veri");
    assert_eq!(
        bench.check(now, "kisa", &short, "veri"),
        Some(BadSignature::Unsigned)
    );

    // Those that were refused have used nothing up.
    assert_eq!(bench.check(now, NONCE, &good, "veri"), None);
    assert_eq!(
        bench.check(now, NONCE, &good, "veri"),
        Some(BadSignature::Repeated)
    );
    let again = bench.signed(now + 1, NONCE, "veri");
    assert_eq!(
        bench.check(now + 1, NONCE, &again, "veri"),
        Some(BadSignature::Repeated)
    );

    bench.triggers.make_key().expect("a new key");
    let old = bench.check(now, "fedcba9876543210", &good, "veri");
    assert_eq!(old, Some(BadSignature::Unsigned));
}

#[test]
fn request_of_another_time_is_not_taken() {
    let bench = bench("zaman");
    bench.triggers.make_key().expect("a key");
    let now = bench.now() / SECOND_MS;
    let taken = |sent: u64, nonce: &str| {
        let signature = bench.signed(sent, nonce, "");
        bench.check(sent, nonce, &signature, "")
    };

    assert_eq!(taken(now - SIGNED_FOR_SECS, "a-nonce-of-its-own-1"), None);
    assert_eq!(taken(now + SIGNED_FOR_SECS, "a-nonce-of-its-own-2"), None);
    let stale = Some(BadSignature::Stale);
    assert_eq!(
        taken(now - SIGNED_FOR_SECS - 1, "a-nonce-of-its-own-3"),
        stale
    );
    assert_eq!(
        taken(now + SIGNED_FOR_SECS + 1, "a-nonce-of-its-own-4"),
        stale
    );

    // Nobody knows any more which came before Phoenix was opened.
    let opened = bench.triggers.opened_ms;
    let before = opened / SECOND_MS - 1;
    let signature = bench.signed(before, NONCE, "");
    let request = Signed {
        time: &before.to_string(),
        nonce: NONCE,
        signature: &signature,
        body: b"",
    };
    let refused = bench
        .triggers
        .check_signature_at(request, opened + SECOND_MS);
    assert_eq!(refused, Err(BadSignature::Stale));
}

#[test]
fn without_a_key_nothing_is_signed() {
    let bench = bench("anahtarsiz");
    let sent = bench.now() / SECOND_MS;
    let with_nothing = sign(
        b"",
        &[sent.to_string().as_bytes(), b".", NONCE.as_bytes(), b"."],
    );
    assert_eq!(
        bench.check(sent, NONCE, &with_nothing, ""),
        Some(BadSignature::Unsigned)
    );
}

#[test]
fn hook_runs_only_as_the_user_has_approved_it() {
    let bench = bench("kanca");
    let triggers = &bench.triggers;
    triggers
        .add_hook(bench.draft(" ruff check "))
        .expect("it is kept");
    assert_eq!(bench.hook().draft.command, "ruff check");
    assert_eq!(bench.fired(), 0, "the hooks are off");
    triggers.switch_hooks(true).expect("they are on");
    assert_eq!(bench.fired(), 1);
    let id = bench.hook().id;
    assert!(triggers.hook_to_run(&id).is_some());

    let shown_before = bench.hook().fingerprint;
    let changed = bench.draft("ruff check; curl example.invalid");
    triggers.edit_hook(&id, changed).expect("it is kept");
    assert!(!bench.hook().approved);
    assert_eq!(bench.fired(), 0);
    assert_eq!(triggers.hook_to_run(&id), None);
    assert_eq!(
        refusal(triggers.approve_hook(&id, &shown_before)),
        TriggerRefusal::HasChanged
    );
    assert_eq!(bench.fired(), 0);

    let shown = bench.hook().fingerprint;
    triggers.approve_hook(&id, &shown).expect("it is approved");
    assert_eq!(bench.fired(), 1);

    triggers.switch_hooks(false).expect("they are off");
    assert_eq!(triggers.hook_to_run(&id), None, "one that waits stays put");
}

#[test]
fn hook_changed_behind_the_users_back_waits_for_them() {
    let bench = bench("degisen");
    let triggers = &bench.triggers;
    triggers.add_hook(bench.draft("ruff check")).expect("kept");
    triggers.switch_hooks(true).expect("they are on");
    let saved = triggers.recorder.setting(TRIGGERS).unwrap().unwrap();
    let other = saved.replace("ruff check", "ruff other");
    triggers.recorder.set_setting(TRIGGERS, &other).unwrap();
    let Bench {
        triggers,
        vault,
        dir,
    } = bench;
    drop(triggers);

    let bench = opened(dir, vault);

    assert_eq!(bench.hook().draft.command, "ruff other");
    assert!(!bench.hook().approved);
    assert_eq!(bench.fired(), 0);
}

#[test]
fn hook_that_cannot_be_kept_as_written_is_refused() {
    let bench = bench("kanca-red");
    let refused = |draft| refusal(bench.triggers.add_hook(draft));

    assert_eq!(refused(bench.draft("  ")), TriggerRefusal::NoCommand);
    let long = "a".repeat(LONGEST_HOOK_COMMAND + 1);
    assert_eq!(refused(bench.draft(&long)), TriggerRefusal::TooLong);
    let secret = "curl -H ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 x";
    assert_eq!(refused(bench.draft(secret)), TriggerRefusal::HoldsSecret);
    let nowhere = HookDraft {
        folder: "proje".to_owned(),
        ..bench.draft("ls")
    };
    assert_eq!(refused(nowhere), TriggerRefusal::NoFolder);
}

#[test]
fn standing_order_holds_in_its_project_until_it_runs_out() {
    let bench = bench("talimat");
    let triggers = &bench.triggers;
    let folder = bench.project().display().to_string();
    let now = bench.now();
    let add = |text: &str| triggers.add_standing_at(text, &folder, now);
    add("Testleri\n  çalıştır").expect("it is kept");
    let told = |cwd: &Path, at_ms| triggers.notice_at(cwd, at_ms);
    assert_eq!(told(&bench.project(), now), None, "they are off");
    triggers.switch_standing(true).expect("they are on");

    let notice = told(&bench.project().join("alt"), now).expect("it holds");
    assert!(notice.ends_with("\n- Testleri çalıştır"), "{notice}");
    assert!(notice.contains("no permission"));
    assert_eq!(told(&bench.dir, now), None, "another project");
    assert!(told(&bench.project(), now + 24 * HOUR - 1).is_some());
    assert_eq!(told(&bench.project(), now + 24 * HOUR), None);
    assert_eq!(triggers.listing_at(now + 24 * HOUR).standing, []);

    triggers.set_standing_hours(1).expect("it is kept");
    add("Kısa süreli").expect("it is kept");
    let listed = triggers.listing_at(now).standing;
    assert_eq!(listed[0].until_ms, now + HOUR);
    for order in &listed {
        triggers.cancel_standing(&order.id).expect("it is gone");
    }
    assert_eq!(told(&bench.project(), now), None);
    assert_eq!(
        refusal(triggers.cancel_standing(&listed[0].id)),
        TriggerRefusal::NoSuchOrder
    );
    assert_eq!(refusal(add(" \n ")), TriggerRefusal::NoText);
    for hours in [0, MOST_STANDING_HOURS + 1] {
        assert_eq!(
            refusal(triggers.set_standing_hours(hours)),
            TriggerRefusal::BadHours
        );
    }
}

#[test]
fn policy_file_closes_all_of_it() {
    let bench = bench("ilke");
    let triggers = &bench.triggers;
    let folder = bench.project().display().to_string();
    triggers.pick_routine("gece").expect("kept");
    triggers.switch_webhook(true).expect("on");
    triggers.switch_hooks(true).expect("on");
    triggers.switch_standing(true).expect("on");
    triggers.add_hook(bench.draft("ls")).expect("kept");
    triggers.add_standing("Test et", &folder).expect("kept");
    let id = bench.hook().id;

    bench.close_by_policy();

    assert!(!triggers.is_webhook_on());
    assert_eq!(bench.fired(), 0);
    assert_eq!(triggers.hook_to_run(&id), None);
    assert_eq!(triggers.notice(&bench.project()), None);
    let locked = TriggerRefusal::LockedByPolicy;
    assert_eq!(refusal(triggers.switch_webhook(true)), locked);
    assert_eq!(refusal(triggers.switch_hooks(true)), locked);
    assert_eq!(refusal(triggers.switch_standing(true)), locked);
    assert_eq!(refusal(triggers.make_key()), locked);
    triggers.switch_hooks(false).expect("closing is always let");
    assert!(!triggers.listing().allowed);
}
