//! Runs and messages for later whose account has no usage left.

use super::*;
use crate::core::NewSession;
use phoenix_protocol::{LaterHeld, LaterMessage, LaterReply, LaterRequest};

const SOON_MS: u64 = 40;

fn reached(resets_at_ms: Option<u64>) -> EventKind {
    EventKind::QuotaReached { resets_at_ms }
}

fn in_an_hour() -> Option<u64> {
    Some(now_ms() + 3_600_000)
}

impl Rig {
    /// The turn fails, as the account has no usage left.
    async fn runs_dry(&self, session: &str, resets_at_ms: Option<u64>) {
        self.says(session, reached(resets_at_ms));
        self.says(session, finished(true));
        self.until_it_is(RunOutcome::WaitsForQuota).await;
        self.until_ended(session).await;
    }

    async fn catch_up(&self) {
        self.core.catch_up().await.expect("it is noted");
    }

    fn launches(&self) -> usize {
        self.stage.launches.lock().unwrap().len()
    }

    async fn chat(&self) -> String {
        let new = NewSession {
            agent: AgentKind::Claude,
            cwd: self.dir.join("proje"),
            prompt: "Merhaba".to_owned(),
            model: None,
            definition_id: None,
        };
        let session = self.core.start_session(new).await.expect("it starts");
        self.announce(&session);
        self.says(&session, finished(false));
        self.until("the first turn", || {
            self.record(&session).contains(&finished(false))
        })
        .await;
        session
    }

    fn later(&self, request: LaterRequest) -> Vec<LaterMessage> {
        match self.core.later_messages(request).expect("it is kept") {
            LaterReply::Listing { messages, .. } => messages,
            LaterReply::Refused { refusal } => panic!("{refusal:?}"),
        }
    }

    /// Writes a message for a moment, and lets the moment come.
    async fn writes_for_now(&self, session: &str, text: &str) {
        let listed = self.later(LaterRequest::Add {
            session_id: session.to_owned(),
            text: text.to_owned(),
            at_ms: now_ms() + SOON_MS,
        });
        assert_eq!(listed.len(), 1);
        tokio::time::sleep(Duration::from_millis(2 * SOON_MS)).await;
    }

    fn listed(&self, session: &str) -> Vec<LaterMessage> {
        self.later(LaterRequest::Look {
            session_id: session.to_owned(),
        })
    }

    fn times_said(&self, session: &str, text: &str) -> usize {
        let record = self.record(session);
        let is_it = |kind: &&EventKind| matches!(kind, EventKind::UserMessage { text: said } if said == text);
        record.iter().filter(is_it).count()
    }
}

#[tokio::test]
async fn run_whose_quota_is_used_up_waits_and_goes_on_where_it_stopped() {
    let rig = rig("kota");
    let session = rig.run(vec![command("pytest *")]).await;
    rig.says(&session, cost(Some(300_000)));
    let resets = in_an_hour();

    rig.runs_dry(&session, resets).await;

    let run = rig.newest_run();
    assert_eq!(run.quota.expect("it waits").resets_at_ms, resets);
    assert_eq!(run.spent_micro_usd, Some(300_000));
    rig.catch_up().await;
    assert_eq!(rig.launches(), 1, "there is no usage yet");

    rig.core.routines().try_run(&run.id).expect("it waits");
    rig.catch_up().await;

    assert_eq!(rig.launches(), 2);
    let again = rig.launched();
    assert_eq!(again.resume, Some(own(&session)));
    let held_to = again.unwatched.expect("nobody watches it still");
    assert_eq!(held_to.spending_left_micro_usd, Some(LIMIT - 300_000));
    rig.until("the turn to go on", || {
        rig.record(&session).contains(&EventKind::TurnContinued)
    })
    .await;
    assert_eq!(rig.newest_run().outcome, RunOutcome::Running);
    rig.announce(&session);
    rig.says(&session, finished(false));
    rig.until_it_is(RunOutcome::Finished).await;
}

#[tokio::test]
async fn run_waits_on_for_its_quota_while_phoenix_is_closed() {
    let first = rig("kota-kapali");
    let session = first.run(Vec::new()).await;
    first.runs_dry(&session, in_an_hour()).await;
    let Rig { core, dir, .. } = first;
    core.stop_all_sessions().await;
    drop(core);

    let rig = opened(dir);
    let run = rig.newest_run();
    assert_eq!(run.outcome, RunOutcome::WaitsForQuota);
    rig.core.routines().try_run(&run.id).expect("it waits");
    rig.catch_up().await;

    assert_eq!(rig.launches(), 1);
    assert_eq!(rig.newest_run().outcome, RunOutcome::Running);
}

#[tokio::test]
async fn waiting_run_the_user_stops_or_whose_routine_is_turned_off_never_goes_on() {
    let rig = rig("kota-dur");
    let session = rig.run(Vec::new()).await;
    rig.runs_dry(&session, in_an_hour()).await;
    let run = rig.newest_run();

    rig.core.routines().stop_run(&run.id).expect("it waits");

    assert_eq!(rig.newest_run().outcome, RunOutcome::Stopped);
    assert!(rig.core.routines().try_run(&run.id).is_err());
    rig.catch_up().await;
    assert_eq!(rig.launches(), 1);

    let other = super::rig("kota-kapat");
    let session = other.run(Vec::new()).await;
    other.runs_dry(&session, in_an_hour()).await;
    let id = other.newest_run().routine_id;
    let routines = other.core.routines();
    routines.switch(&id, false).expect("it is turned off");
    assert_eq!(other.newest_run().outcome, RunOutcome::Stopped);
    assert_eq!(other.newest_run().quota, None);
}

#[tokio::test]
async fn message_for_later_goes_to_its_chat_once() {
    let rig = rig("sonra");
    let session = rig.chat().await;
    rig.writes_for_now(&session, "Testleri çalıştır").await;
    assert_eq!(rig.times_said(&session, "Testleri çalıştır"), 0);

    rig.catch_up().await;
    rig.catch_up().await;

    rig.until("the message", || {
        rig.times_said(&session, "Testleri çalıştır") == 1
    })
    .await;
    assert_eq!(rig.listed(&session), []);
}

#[tokio::test]
async fn message_for_later_waits_for_the_quota_another_chat_has_used_up() {
    let rig = rig("sonra-kota");
    let session = rig.chat().await;
    let other = rig.chat().await;
    let resets = in_an_hour();
    let sent = rig
        .core
        .send_message(&other, "Dene".to_owned(), Delivery::Queue);
    sent.await.expect("it is sent");
    rig.says(&other, reached(resets));
    rig.says(&other, finished(true));
    rig.until("the failure", || {
        rig.record(&other).contains(&finished(true))
    })
    .await;

    rig.writes_for_now(&session, "Sabah özeti").await;
    rig.catch_up().await;

    let held = rig.listed(&session)[0].held;
    let Some(LaterHeld::Quota { quota }) = held else {
        panic!("it waits for the quota: {held:?}");
    };
    assert_eq!(quota.resets_at_ms, resets);
    assert_eq!(rig.times_said(&session, "Sabah özeti"), 0);

    // A turn that goes well shows that there is some again.
    let sent = rig
        .core
        .send_message(&other, "Yine".to_owned(), Delivery::Queue);
    sent.await.expect("it is sent");
    rig.says(&other, finished(false));
    rig.until("the turn", || {
        let record = rig.record(&other);
        record
            .iter()
            .filter(|kind| **kind == finished(false))
            .count()
            == 2
    })
    .await;
    rig.catch_up().await;
    rig.until("the message", || {
        rig.times_said(&session, "Sabah özeti") == 1
    })
    .await;
}

#[tokio::test]
async fn message_the_agent_cannot_take_stays_for_the_user_to_decide() {
    let rig = rig("sonra-ajansiz");
    let session = rig.chat().await;
    rig.core.stop_session(&session).await.expect("it stops");
    rig.until_ended(&session).await;
    rig.writes_for_now(&session, "Sabah özeti").await;
    rig.stage.is_missing.store(true, Ordering::Relaxed);

    rig.catch_up().await;

    let kept = rig.listed(&session);
    assert_eq!(kept.len(), 1);
    assert_eq!(kept[0].held, Some(LaterHeld::NotTaken));
    rig.stage.is_missing.store(false, Ordering::Relaxed);
    rig.catch_up().await;
    assert_eq!(rig.listed(&session).len(), 1, "it does not try by itself");

    let id = kept[0].id.clone();
    rig.later(LaterRequest::SendNow { id });
    rig.catch_up().await;
    rig.until("the message", || {
        rig.times_said(&session, "Sabah özeti") == 1
    })
    .await;
    assert_eq!(rig.listed(&session), []);
}

#[tokio::test]
async fn chat_that_goes_takes_its_messages_for_later_along() {
    let rig = rig("sonra-sil");
    let deleted = rig.chat().await;
    rig.writes_for_now(&deleted, "Sabah").await;
    let removed = rig.chat().await;
    rig.writes_for_now(&removed, "Akşam").await;

    rig.core.delete_session(&deleted).await.expect("it goes");
    rig.core.remove_session(&removed).await.expect("it goes");

    assert_eq!(rig.listed(&deleted), []);
    assert_eq!(rig.listed(&removed), []);
}
