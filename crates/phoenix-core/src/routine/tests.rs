//! What is due, what was missed and what is refused, by a clock the tests set.

use super::calendar::{Date, moment_of, zones::istanbul};
use super::record::Standing;
use super::*;
use phoenix_protocol::{PolicyState, RuleDecision, Weekday, WorkingHours};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use std::fs;
use std::path::{Path, PathBuf};

const HOUR: u64 = 3_600_000;

struct Bench {
    routines: Routines,
    dir: PathBuf,
}

fn at(day: u32, hour: u16, minute: u16) -> u64 {
    let date = Date {
        year: 2026,
        month: 12,
        day,
    };
    moment_of(date.number(), hour * 60 + minute, &istanbul)
}

/// Phoenix opened at `opened_ms`, on what was kept in `dir`.
fn opened(dir: PathBuf, opened_ms: u64) -> Bench {
    let key = DatabaseKey::from_bytes(&[9; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let limits = Limits::default();
    limits.follow(Some(policy(&dir)));
    let recorder = Arc::new(Recorder::new(store));
    let routines = Routines {
        opened_ms,
        zone: istanbul,
        ..Routines::new(recorder, Arc::new(limits))
    };
    Bench { routines, dir }
}

fn policy(dir: &Path) -> PathBuf {
    dir.join("ilke/policy.json")
}

fn bench(name: &str) -> Bench {
    let root = std::env::temp_dir();
    let dir = phoenix_testkit::fresh_dir(&root.to_string_lossy(), &format!("rutin-{name}"));
    opened(dir, at(20, 8, 0))
}

fn draft() -> RoutineDraft {
    RoutineDraft {
        name: "Gece testleri".to_owned(),
        project: "C:/projeler/ders".to_owned(),
        agent: AgentKind::Claude,
        model: None,
        definition_id: None,
        task: "Testleri çalıştır, sonucu özetle.".to_owned(),
        recipe: None,
        schedule: RoutineSchedule::Daily { at: 120 },
        hours: None,
        outside_hours: OutsideHours::Wait,
        when_missed: WhenMissed::Ask,
        rules: Vec::new(),
        refuses_unnamed: false,
        beyond_rules: false,
        in_project: false,
        spending_limit_micro_usd: Some(2_000_000),
    }
}

impl Bench {
    /// Keeps a routine and turns it on, on the 20th at 12:00.
    fn on(&self, draft: RoutineDraft) -> String {
        self.routines.add(draft).expect("it is kept");
        let id = self.routines.listing().routines[0].id.clone();
        let turned_on = self.routines.switch_at(&id, true, at(20, 12, 0));
        turned_on.expect("it is turned on");
        id
    }

    fn due(&self, now_ms: u64) -> Vec<RunStart> {
        self.routines.due_at(now_ms).expect("it is kept")
    }

    fn outcomes(&self) -> Vec<(u64, RunOutcome)> {
        let runs = self.routines.listing().runs;
        runs.iter().map(|run| (run.at_ms, run.outcome)).collect()
    }

    fn missed(&self) -> Option<MissedRun> {
        self.routines.listing().routines[0].missed
    }

    fn ends(&self, start: &RunStart, outcome: RunOutcome, spent_micro_usd: Option<u64>) {
        let now = Standing {
            outcome,
            spent_micro_usd,
            question: None,
            quota: None,
        };
        self.routines
            .stands(&start.run_id, now)
            .expect("it is kept");
    }

    /// Phoenix is closed and opened again.
    fn reopened(self, opened_ms: u64) -> Self {
        let Self { routines, dir } = self;
        drop(routines);
        opened(dir, opened_ms)
    }

    fn refusal(&self, change: impl FnOnce(&mut RoutineDraft)) -> Option<RoutineRefusal> {
        let mut draft = draft();
        change(&mut draft);
        match self.routines.add(draft) {
            Ok(()) => None,
            Err(RoutineFault::Refused(refusal)) => Some(refusal),
            Err(fault) => panic!("{fault}"),
        }
    }
}

#[test]
fn new_routine_is_off_and_never_due() {
    let bench = bench("kapali");
    bench.routines.add(draft()).expect("it is kept");

    let kept = &bench.routines.listing().routines[0];
    assert!(!kept.on);
    assert_eq!(kept.next_ms, None);
    assert_eq!(bench.due(at(30, 2, 0)), []);
    assert_eq!(bench.outcomes(), []);
}

#[test]
fn agent_of_a_run_is_told_what_becomes_of_a_call_no_rule_names() {
    let bench = bench("soylenen");
    let waits = bench.on(draft());
    let told = bench.routines.told(&waits);
    assert!(told.contains("waits until the user comes back"), "{told}");
    assert!(!told.contains("every agent"), "{told}");

    let goes_on = RoutineDraft {
        refuses_unnamed: true,
        beyond_rules: true,
        ..draft()
    };
    let edited = bench.routines.edit(&waits, goes_on);
    edited.expect("it is kept");
    let told = bench.routines.told(&waits);
    assert!(told.contains("is refused, and you go on"), "{told}");
    assert!(
        told.contains("- do what the user lets every agent do"),
        "{told}"
    );
}

#[test]
fn routine_that_is_on_starts_once_when_it_is_due() {
    let bench = bench("vakti");
    bench.on(draft());
    assert_eq!(bench.routines.next_look(), Some(at(21, 2, 0)));
    assert_eq!(bench.due(at(21, 1, 59)), []);

    let starts = bench.due(at(21, 2, 0) + 900);

    assert_eq!(starts.len(), 1);
    assert_eq!(starts[0].day, "1221");
    assert_eq!(bench.outcomes(), [(at(21, 2, 0), RunOutcome::Running)]);
    assert_eq!(bench.due(at(21, 2, 1)), []);
    assert_eq!(bench.routines.next_look(), Some(at(22, 2, 0)));
}

#[test]
fn edited_routine_is_off_again() {
    let bench = bench("degisti");
    let id = bench.on(draft());

    let changed = RoutineDraft {
        rules: vec![RoutineRule::UseWeb],
        ..draft()
    };
    bench.routines.edit(&id, changed).expect("it is changed");

    assert!(!bench.routines.listing().routines[0].on);
    assert_eq!(bench.due(at(21, 2, 0)), []);
}

#[test]
fn runs_missed_while_phoenix_was_closed_are_asked_about_once() {
    let bench = bench("kacti");
    let id = bench.on(draft());
    let bench = bench.reopened(at(24, 9, 40));

    // Four nights have gone by.
    assert_eq!(bench.due(at(24, 9, 40)), []);
    let missed = MissedRun {
        due_ms: at(24, 2, 0),
        while_closed: true,
    };
    assert_eq!(bench.missed(), Some(missed));
    assert_eq!(bench.outcomes(), []);

    let answered = bench.routines.answer_missed_at(&id, true, at(24, 10, 0));
    answered.expect("it may run");
    assert_eq!(bench.due(at(24, 10, 0)).len(), 1);
    assert_eq!(bench.due(at(24, 10, 1)), []);
    assert_eq!(bench.missed(), None);
    let again = bench.routines.answer_missed_at(&id, true, at(24, 10, 2));
    assert!(matches!(
        again,
        Err(RoutineFault::Refused(RoutineRefusal::NothingMissed))
    ));
}

#[test]
fn missed_run_the_user_does_not_want_is_on_record() {
    let bench = bench("istemedi");
    let id = bench.on(draft());
    // The computer slept.
    bench.due(at(21, 7, 0));
    assert_eq!(
        bench.missed().map(|missed| missed.while_closed),
        Some(false)
    );

    bench
        .routines
        .answer_missed(&id, false)
        .expect("it is let go");

    assert_eq!(bench.outcomes(), [(at(21, 2, 0), RunOutcome::Declined)]);
    assert_eq!(bench.due(at(21, 7, 1)), []);
}

#[test]
fn missed_run_is_skipped_where_the_user_wants_that() {
    let bench = bench("atla");
    bench.on(RoutineDraft {
        when_missed: WhenMissed::Skip,
        ..draft()
    });

    assert_eq!(bench.due(at(23, 7, 0)), []);

    assert_eq!(bench.missed(), None);
    assert_eq!(bench.outcomes(), [(at(23, 2, 0), RunOutcome::Missed)]);
}

#[test]
fn missed_run_the_next_one_overtakes_is_not_made_up_for() {
    let bench = bench("yetisti");
    let id = bench.on(draft());
    bench.due(at(21, 7, 0));

    assert_eq!(bench.due(at(22, 2, 0)).len(), 1);

    assert_eq!(bench.missed(), None);
    let missed = (at(21, 2, 0), RunOutcome::Missed);
    assert!(bench.outcomes().contains(&missed));
    assert!(bench.routines.answer_missed(&id, true).is_err());
}

#[test]
fn run_outside_the_hours_waits_for_them_or_is_skipped() {
    let hours = Some(WorkingHours {
        from: 540,
        to: 1_140,
    });
    let waits = bench("bekler");
    waits.on(RoutineDraft { hours, ..draft() });

    assert_eq!(waits.due(at(21, 2, 0)), []);
    let waiting = (at(21, 2, 0), RunOutcome::WaitsForHours);
    assert_eq!(waits.outcomes(), [waiting]);
    assert_eq!(waits.routines.next_look(), Some(at(21, 9, 0)));
    assert_eq!(waits.due(at(21, 8, 59)), []);
    assert_eq!(waits.due(at(21, 9, 0)).len(), 1);

    let skips = bench("atlar");
    skips.on(RoutineDraft {
        hours,
        outside_hours: OutsideHours::Skip,
        ..draft()
    });
    assert_eq!(skips.due(at(21, 2, 0)), []);
    assert_eq!(skips.outcomes(), [(at(21, 2, 0), RunOutcome::OutsideHours)]);
    assert_eq!(skips.due(at(21, 9, 0)), []);
}

#[test]
fn run_whose_hours_began_while_phoenix_was_closed_is_asked_about() {
    let bench = bench("saat-gecti");
    let id = bench.on(RoutineDraft {
        hours: Some(WorkingHours {
            from: 540,
            to: 1_140,
        }),
        ..draft()
    });
    bench.due(at(21, 2, 0));
    let bench = bench.reopened(at(21, 11, 0));

    assert_eq!(bench.due(at(21, 11, 0)), []);

    assert_eq!(bench.missed().map(|it| it.due_ms), Some(at(21, 2, 0)));
    assert_eq!(bench.outcomes(), []);
    // At the user's word it starts at any hour.
    let answered = bench.routines.answer_missed_at(&id, true, at(21, 22, 0));
    answered.expect("it may run");
    assert_eq!(bench.due(at(21, 22, 0)).len(), 1);
}

#[test]
fn no_second_run_starts_beside_one_that_goes_on() {
    let bench = bench("tek");
    bench.on(draft());
    let start = bench.due(at(21, 2, 0)).remove(0);
    bench.ends(&start, RunOutcome::NeedsUser, Some(5));

    assert_eq!(bench.due(at(22, 2, 0)), []);
    assert_eq!(bench.outcomes()[0].1, RunOutcome::StillRunning);

    bench.ends(&start, RunOutcome::Finished, Some(5));
    assert_eq!(bench.due(at(23, 2, 0)).len(), 1);
}

#[test]
fn routine_whose_price_was_not_told_does_not_start_again() {
    let bench = bench("fiyat");
    let id = bench.on(draft());
    let start = bench.due(at(21, 2, 0)).remove(0);
    bench.ends(&start, RunOutcome::SpendingLost, None);

    assert_eq!(bench.due(at(22, 2, 0)), []);
    assert_eq!(bench.outcomes()[0].1, RunOutcome::SpendingUnknown);

    // Not even at the user's word, until something about it has changed.
    bench.due(at(23, 7, 0));
    let answered = bench.routines.answer_missed_at(&id, true, at(23, 7, 1));
    assert!(matches!(
        answered,
        Err(RoutineFault::Refused(RoutineRefusal::SpendingUnknown))
    ));
    assert!(bench.missed().is_some(), "the question stays");
}

#[test]
fn run_that_was_going_on_when_phoenix_closed_is_over() {
    let bench = bench("yarim");
    bench.on(draft());
    bench.due(at(21, 2, 0));

    let bench = bench.reopened(at(21, 8, 0));

    assert_eq!(bench.outcomes(), [(at(21, 2, 0), RunOutcome::Interrupted)]);
    assert_eq!(bench.due(at(22, 2, 0)).len(), 1);
}

#[test]
fn policy_file_keeps_routines_from_starting_and_from_being_turned_on() {
    let bench = bench("ilke");
    let id = bench.on(draft());
    let file = policy(&bench.dir);
    fs::create_dir(file.parent().expect("a folder")).expect("made");
    fs::write(&file, r#"{ "version": 1, "routines": false }"#).expect("written");
    bench.routines.limits.read_again();
    assert_eq!(bench.routines.limits.report().state, PolicyState::Active);

    assert_eq!(bench.due(at(21, 2, 0)), []);
    assert_eq!(bench.outcomes()[0].1, RunOutcome::LockedByPolicy);
    assert!(!bench.routines.listing().allowed);
    bench
        .routines
        .switch(&id, false)
        .expect("off is always open");
    assert!(matches!(
        bench.routines.switch(&id, true),
        Err(RoutineFault::Refused(RoutineRefusal::LockedByPolicy))
    ));
}

#[test]
fn rules_of_a_routine_that_is_gone_open_nothing() {
    let bench = bench("gitti");
    let id = bench.on(RoutineDraft {
        rules: vec![RoutineRule::ReadFiles],
        ..draft()
    });
    assert!(!bench.routines.rules_of(&id).open_nothing());
    assert!(bench.routines.told(&id).contains("read files"));

    bench.routines.remove(&id).expect("it is removed");

    assert!(bench.routines.rules_of(&id).open_nothing());
    assert!(bench.routines.told(&id).contains("- nothing"));
}

#[test]
fn draft_nothing_good_could_come_of_is_refused() {
    use RoutineRefusal as Refusal;
    let bench = bench("ret");
    let command = |pattern: &str| {
        vec![RoutineRule::Command {
            pattern: pattern.to_owned(),
            decision: RuleDecision::Allow,
        }]
    };
    let key = format!("sk-ant-api03-{}", "a1B2".repeat(24));

    assert_eq!(bench.refusal(|_| {}), None);
    assert_eq!(
        bench.refusal(|it| it.name = "  ".to_owned()),
        Some(Refusal::NoName)
    );
    assert_eq!(
        bench.refusal(|it| it.task = "\n".to_owned()),
        Some(Refusal::NoTask)
    );
    assert_eq!(
        bench.refusal(|it| it.name = "a".repeat(101)),
        Some(Refusal::TooLong)
    );
    assert_eq!(
        bench.refusal(|it| it.task = key),
        Some(Refusal::HoldsSecret)
    );
    assert_eq!(
        bench.refusal(|it| it.rules = command("*")),
        Some(Refusal::BadRule)
    );
    assert_eq!(
        bench.refusal(|it| it.rules = vec![RoutineRule::UseWeb; 101]),
        Some(Refusal::TooMany)
    );
    assert_eq!(
        bench.refusal(|it| it.hours = Some(WorkingHours { from: 60, to: 60 })),
        Some(Refusal::BadHours)
    );
    assert_eq!(
        bench.refusal(|it| it.spending_limit_micro_usd = Some(0)),
        Some(Refusal::BadLimit)
    );
    assert_eq!(
        bench.refusal(|it| it.model = Some("--model".to_owned())),
        Some(Refusal::BadModel)
    );
    let never = RoutineSchedule::Weekly {
        days: Vec::<Weekday>::new(),
        at: 0,
    };
    assert_eq!(
        bench.refusal(|it| it.schedule = never),
        Some(Refusal::BadSchedule)
    );
    for silent in [AgentKind::Codex, AgentKind::Gemini, AgentKind::Local] {
        let refused = bench.refusal(|it| it.agent = silent);
        assert_eq!(refused, Some(Refusal::SpendingUnknown), "{silent:?}");
        let unlimited = bench.refusal(|it| {
            it.agent = silent;
            it.spending_limit_micro_usd = None;
        });
        let refused = (silent == AgentKind::Local).then_some(Refusal::SpendingUnknown);
        assert_eq!(unlimited, refused, "{silent:?} without a limit");
    }
}

#[test]
fn next_times_are_shown_before_anything_is_kept() {
    let bench = bench("sonraki");
    let daily = RoutineSchedule::Daily { at: 120 };

    let times = bench.routines.next_times(&daily).expect("it is due");

    assert_eq!(times.len(), 3);
    assert_eq!(
        (times[1] - times[0], times[2] - times[1]),
        (24 * HOUR, 24 * HOUR)
    );
    let wrong = RoutineSchedule::Every { minutes: 0 };
    assert_eq!(
        bench.routines.next_times(&wrong),
        Err(RoutineRefusal::BadSchedule)
    );
}

#[test]
fn run_without_usage_is_tried_again_when_there_is_some_and_not_all_the_time() {
    let bench = bench("kota");
    bench.on(draft());
    let start = bench.due(at(21, 2, 0)).remove(0);
    let started = bench
        .routines
        .started(&start.run_id, "s", Some("rutin/gece"), None);
    started.expect("it is kept");
    let quota = QuotaWait {
        since_ms: at(21, 2, 10),
        resets_at_ms: Some(at(21, 5, 0)),
    };
    let waits = Standing {
        outcome: RunOutcome::WaitsForQuota,
        spent_micro_usd: None,
        question: None,
        quota: Some(quota),
    };
    let stands = bench.routines.stands(&start.run_id, waits.clone());
    stands.expect("it is kept");
    assert_eq!(bench.routines.next_try(), Some(at(21, 5, 0)));
    let take = |now_ms, is_back| {
        let taken = bench.routines.take_waiting(now_ms, |_, _| is_back);
        taken.expect("it is kept").len()
    };

    assert_eq!(take(at(21, 4, 59), false), 0);
    // The CLI says it is there again, but it has only just failed.
    assert_eq!(take(at(21, 2, 12), true), 0);
    // The next night comes while it waits.
    assert_eq!(bench.due(at(22, 2, 0)), []);
    assert_eq!(bench.outcomes()[0].1, RunOutcome::StillRunning);
    assert_eq!(take(at(22, 5, 0), true), 1);
    assert_eq!(take(at(22, 5, 0), true), 0);

    let past = Standing {
        quota: Some(QuotaWait {
            since_ms: at(22, 5, 1),
            resets_at_ms: Some(at(22, 5, 0)),
        }),
        ..waits
    };
    bench.routines.stands(&start.run_id, past).expect("kept");
    assert_eq!(bench.routines.next_try(), Some(at(22, 5, 6)));
}

#[test]
fn run_without_usage_does_not_go_on_where_the_policy_file_forbids_it() {
    let bench = bench("kota-ilke");
    bench.on(draft());
    let start = bench.due(at(21, 2, 0)).remove(0);
    let started = bench
        .routines
        .started(&start.run_id, "s", Some("rutin/gece"), None);
    started.expect("it is kept");
    let waits = Standing {
        outcome: RunOutcome::WaitsForQuota,
        spent_micro_usd: None,
        question: None,
        quota: Some(QuotaWait {
            since_ms: at(21, 2, 10),
            resets_at_ms: Some(at(21, 5, 0)),
        }),
    };
    let stands = bench.routines.stands(&start.run_id, waits);
    stands.expect("it is kept");
    let file = policy(&bench.dir);
    fs::create_dir(file.parent().expect("a folder")).expect("made");
    fs::write(&file, r#"{ "version": 1, "routines": false }"#).expect("written");
    bench.routines.limits.read_again();

    let taken = bench.routines.take_waiting(at(21, 6, 0), |_, _| true);

    assert_eq!(taken.expect("it is kept"), []);
    assert!(matches!(
        bench.routines.try_run(&start.run_id),
        Err(RoutineFault::Refused(RoutineRefusal::LockedByPolicy))
    ));
    assert_eq!(bench.outcomes()[0].1, RunOutcome::WaitsForQuota);
}

#[test]
fn routine_that_cannot_be_read_does_not_take_the_others_with_it() {
    let bench = bench("okunamayan");
    bench.routines.add(draft()).expect("it is kept");
    let second = RoutineDraft {
        name: "Haftalık özet".to_owned(),
        ..draft()
    };
    bench.routines.add(second).expect("it is kept");
    let recorder = &bench.routines.recorder;
    let saved = recorder.setting(ROUTINES).expect("the store reads");
    let mut saved: Value = serde_json::from_str(&saved.expect("saved")).expect("JSON");
    let lost = &mut saved[0]["draft"];
    let lost_name = lost["name"].as_str().expect("a name").to_owned();
    lost["agent"] = json!("an_agent_of_a_newer_phoenix");
    let saved = saved.to_string();
    recorder.set_setting(ROUTINES, &saved).expect("saved");

    let bench = bench.reopened(at(20, 9, 0));

    let names = |bench: &Bench| -> Vec<String> {
        let routines = bench.routines.listing().routines;
        routines.into_iter().map(|it| it.draft.name).collect()
    };
    let left = names(&bench);
    assert_eq!(left.len(), 1);
    assert_ne!(left[0], lost_name);
    bench.routines.add(draft()).expect("it is kept");
    let beside = bench.routines.recorder.kept_beside(ROUTINES);
    assert_eq!(beside, Some(saved));
}
