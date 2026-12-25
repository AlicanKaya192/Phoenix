//! What goes out, what waits and what is refused, by a clock the tests set.

use super::*;
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use std::fs;
use std::path::PathBuf;

const NOW: u64 = 1_800_000_000_000;
const HOUR: u64 = 3_600_000;
const NINE: u64 = NOW + HOUR;

struct Bench {
    later: LaterMessages,
    dir: PathBuf,
}

fn opened(dir: PathBuf) -> Bench {
    let key = DatabaseKey::from_bytes(&[5; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let limits = Limits::default();
    limits.follow(Some(dir.join("ilke/policy.json")));
    let recorder = Arc::new(Recorder::new(store));
    let later = LaterMessages::new(recorder, Arc::new(limits));
    Bench { later, dir }
}

fn bench(name: &str) -> Bench {
    let root = std::env::temp_dir();
    opened(phoenix_testkit::fresh_dir(
        &root.to_string_lossy(),
        &format!("sonra-{name}"),
    ))
}

impl Bench {
    fn add(&self, session: &str, text: &str, at_ms: u64) {
        let added = self.later.add_at(session, text, at_ms, NOW);
        added.expect("it is kept");
    }

    fn due(&self, now_ms: u64, quota: Option<QuotaWait>) -> Vec<String> {
        let due = self.later.take_due(now_ms, |_| quota);
        let due = due.expect("it is kept");
        due.into_iter().map(|message| message.text).collect()
    }

    fn held(&self) -> Option<LaterHeld> {
        self.later.of("s")[0].held
    }

    /// Phoenix with a policy file that closes what runs by itself.
    fn closed_by_policy(self) -> Self {
        let Self { later, dir } = self;
        drop(later);
        fs::create_dir(dir.join("ilke")).expect("made");
        let closed = r#"{ "version": 1, "routines": false }"#;
        fs::write(dir.join("ilke/policy.json"), closed).expect("written");
        opened(dir)
    }

    fn refusal(&self, text: &str, at_ms: u64) -> Option<LaterRefusal> {
        match self.later.add_at("s", text, at_ms, NOW) {
            Ok(()) => None,
            Err(LaterFault::Refused(refusal)) => Some(refusal),
            Err(fault) => panic!("{fault}"),
        }
    }
}

fn quota(resets_at_ms: Option<u64>) -> QuotaWait {
    QuotaWait {
        since_ms: NOW,
        resets_at_ms,
    }
}

#[test]
fn message_stands_on_the_list_until_its_time_and_goes_out_once() {
    let bench = bench("bir-kez");
    bench.add("s", "İkinci", NINE + HOUR);
    bench.add("s", "Birinci", NINE);
    bench.add("baska", "Öteki", NINE);
    let listed: Vec<String> = bench.later.of("s").into_iter().map(|it| it.text).collect();
    assert_eq!(listed, ["Birinci", "İkinci"]);

    assert_eq!(bench.due(NINE - 1, None), [""; 0]);
    assert_eq!(bench.due(NINE, None), ["Birinci", "Öteki"]);

    assert_eq!(bench.due(NINE, None), [""; 0]);
    let again = opened(bench.dir);
    assert_eq!(again.due(NINE, None), [""; 0]);
    assert_eq!(again.later.of("s").len(), 1);
}

#[test]
fn withdrawn_message_never_goes_out() {
    let bench = bench("geri");
    bench.add("s", "Vazgeç", NINE);
    let id = bench.later.of("s")[0].id.clone();

    bench.later.cancel(&id).expect("it is withdrawn");

    assert_eq!(bench.due(NINE, None), [""; 0]);
    assert!(matches!(
        bench.later.cancel(&id),
        Err(LaterFault::Refused(LaterRefusal::NoSuchMessage))
    ));
}

#[test]
fn message_whose_time_went_by_unseen_waits_for_the_users_word() {
    let bench = bench("kacti");
    bench.add("s", "Sabah", NINE);

    assert_eq!(bench.due(NINE + HOUR, None), [""; 0]);
    assert_eq!(bench.held(), Some(LaterHeld::Missed));
    assert_eq!(bench.due(NINE + 2 * HOUR, None), [""; 0]);

    let id = bench.later.of("s")[0].id.clone();
    bench.later.send_now(&id).expect("it may go");
    assert_eq!(bench.due(NINE + 2 * HOUR, None), ["Sabah"]);
}

#[test]
fn message_waits_for_the_quota_and_goes_out_late_once_there_is_some() {
    let bench = bench("kota");
    bench.add("s", "Sabah", NINE);
    let used_up = quota(Some(NINE + 3 * HOUR));

    assert_eq!(bench.due(NINE, Some(used_up)), [""; 0]);
    assert_eq!(bench.held(), Some(LaterHeld::Quota { quota: used_up }));
    assert_eq!(bench.later.next_look(), used_up.resets_at_ms);
    assert!(!bench.later.waits_blindly());

    assert_eq!(bench.due(NINE + 3 * HOUR, None), ["Sabah"]);
}

#[test]
fn nobody_guesses_when_there_is_quota_again() {
    let bench = bench("bilinmiyor");
    bench.add("s", "Sabah", NINE);

    bench.due(NINE, Some(quota(None)));

    assert_eq!(bench.held(), Some(LaterHeld::Quota { quota: quota(None) }));
    assert_eq!(bench.later.next_look(), None);
    assert!(bench.later.waits_blindly());
}

#[test]
fn message_that_was_not_taken_is_there_again_and_does_not_try_by_itself() {
    let bench = bench("alinmadi");
    bench.add("s", "Sabah", NINE);
    let taken = bench.later.take_due(NINE, |_| None).expect("it is kept");

    let message = taken.into_iter().next().expect("it is due");
    bench.later.was_not_taken(message).expect("it is kept");

    assert_eq!(bench.held(), Some(LaterHeld::NotTaken));
    assert_eq!(bench.due(NINE, None), [""; 0]);
}

#[test]
fn changed_message_goes_out_as_it_is_now() {
    let bench = bench("degisti");
    bench.add("s", "Eski", NINE);
    bench.due(NINE + HOUR, None);
    let id = bench.later.of("s")[0].id.clone();
    let soon = now_ms() + HOUR;

    bench.later.edit(&id, "Yeni", soon).expect("it is kept");

    assert_eq!(bench.held(), None);
    assert_eq!(bench.due(soon, None), ["Yeni"]);
}

#[test]
fn nothing_goes_out_by_itself_where_the_policy_file_forbids_it() {
    let before = bench("ilke");
    before.add("s", "Sabah", NINE);
    let bench = before.closed_by_policy();
    let id = bench.later.of("s")[0].id.clone();

    assert_eq!(bench.due(NINE, None), [""; 0]);

    assert_eq!(bench.held(), Some(LaterHeld::LockedByPolicy));
    assert_eq!(
        bench.refusal("Yeni", NINE),
        Some(LaterRefusal::LockedByPolicy)
    );
    assert!(matches!(
        bench.later.send_now(&id),
        Err(LaterFault::Refused(LaterRefusal::LockedByPolicy))
    ));
}

#[test]
fn message_that_could_not_be_sent_as_written_is_refused() {
    let bench = bench("ret");
    let long = "a".repeat(LONGEST_LATER_MESSAGE + 1);
    let secret = format!("Anahtar sk-ant-api03-{}", "A1b2C3d4".repeat(12));

    assert_eq!(bench.refusal("  ", NINE), Some(LaterRefusal::NoText));
    assert_eq!(bench.refusal(&long, NINE), Some(LaterRefusal::TooLong));
    assert_eq!(
        bench.refusal(&secret, NINE),
        Some(LaterRefusal::HoldsSecret)
    );
    assert_eq!(bench.refusal("x", NOW), Some(LaterRefusal::BadTime));
    let too_far = NOW + LATEST_MESSAGE_MS + 1;
    assert_eq!(bench.refusal("x", too_far), Some(LaterRefusal::BadTime));
    for _ in 0..MOST_LATER_MESSAGES {
        assert_eq!(bench.refusal("x", NINE), None);
    }
    assert_eq!(bench.refusal("x", NINE), Some(LaterRefusal::TooMany));
}

#[test]
fn messages_of_a_deleted_chat_go_with_it() {
    let bench = bench("silindi");
    bench.add("s", "Sabah", NINE);
    bench.add("baska", "Öteki", NINE);

    bench.later.forget_session("s").expect("it is kept");

    assert_eq!(bench.due(NINE, None), ["Öteki"]);
}
