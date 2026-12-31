use super::*;
use crate::backup::setting_names;
use phoenix_protocol::{
    AgentDefinition, AgentLimits, AgentPermissions, AgentRole, CodexAccess, LocalModelSettings,
    LookTheme, PermissionConfig, PolicyLimits, SecretText, VaultSettings, WorkspaceSettings,
};
use phoenix_store::{DatabaseKey, KEY_LEN, MASK, Store};
use regex::Regex;
use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};

const SESSION: &str = "s-1";
/// Values that some setting would take each.
fn any_value() -> [Value; 7] {
    [
        json!("true"),
        json!(true),
        json!("110"),
        json!(110),
        json!("dark"),
        json!("system"),
        json!("never_ask"),
    ]
}

struct Bench {
    drafts: Drafts,
    folder: PathBuf,
}

fn opened(folder: PathBuf) -> Bench {
    let key = DatabaseKey::from_bytes(&[4; KEY_LEN]).expect("valid length");
    let store = Store::open(&folder.join("phoenix.db"), &key).expect("store opens");
    Bench {
        drafts: Drafts::new(Arc::new(Recorder::new(store))),
        folder,
    }
}

fn bench(name: &str) -> Bench {
    let root = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../../target/test-data/phoenix-core"
    );
    opened(phoenix_testkit::fresh_dir(root, &format!("draft-{name}")))
}

/// What the window sees of a draft.
struct Card {
    id: String,
    fingerprint: String,
    rows: Vec<DraftRow>,
}

fn settings(rows: &[(&str, Value)]) -> Value {
    let rows: Vec<Value> = rows
        .iter()
        .map(|(setting, value)| json!({ "setting": setting, "value": value }))
        .collect();
    json!({ "settings": rows })
}

fn choice(setting: LookSetting, value: Value) -> LookChoice {
    setting
        .with(&value)
        .expect("the setting can have the value")
}

fn text_size(percent: u8) -> LookChoice {
    choice(LookSetting::TextSize, json!(percent))
}

impl Bench {
    /// Phoenix, closed and opened again.
    fn reopened(self) -> Self {
        let folder = self.folder.clone();
        drop(self);
        opened(folder)
    }

    fn recorded(&self) -> Vec<EventKind> {
        let record = self.drafts.recorder.events_after(SESSION, 0);
        let events = record.expect("the record can be read").into_iter();
        events.map(|event| event.kind).collect()
    }

    /// Everything the core keeps apart from the record of sessions.
    fn kept(&self) -> Vec<Option<String>> {
        let read = |name| Recorder::setting(&self.drafts.recorder, name).expect("read");
        setting_names().map(read).collect()
    }

    fn cards(&self) -> Vec<Card> {
        let recorded = self.recorded().into_iter();
        recorded
            .filter_map(|kind| match kind {
                EventKind::SettingsDrafted {
                    draft_id: id,
                    fingerprint,
                    rows,
                } => Some(Card {
                    id,
                    fingerprint,
                    rows,
                }),
                _ => None,
            })
            .collect()
    }

    /// Shows a draft in a turn of its own.
    fn shown(&self, rows: &[(&str, Value)]) -> (Card, String) {
        self.drafts.start_over(SESSION);
        let reply = self.drafts.propose(SESSION, &settings(rows));
        assert!(reply.shown, "{}", reply.text);
        (self.cards().pop().expect("a card"), reply.text)
    }

    fn answer(&self, card: &Card, answer: DraftAnswer) -> Result<Vec<LookChoice>, DraftError> {
        self.drafts
            .answer(SESSION, &card.id, &card.fingerprint, answer)
    }

    fn outcomes(&self) -> Vec<DraftOutcome> {
        let recorded = self.recorded().into_iter();
        recorded
            .filter_map(|kind| match kind {
                EventKind::SettingsDraftSettled { outcome, .. } => Some(outcome),
                _ => None,
            })
            .collect()
    }
}

fn save(before: &[LookChoice]) -> DraftAnswer {
    DraftAnswer::Save {
        before: before.to_vec(),
    }
}

#[test]
fn draft_changes_nothing_until_it_is_saved_and_the_core_keeps_no_setting_of_the_look() {
    let bench = bench("dokunmaz");
    let kept = bench.kept();

    let (card, _) = bench.shown(&[("text_size", json!("110")), ("theme", json!("dark"))]);

    assert_eq!(bench.recorded().len(), 1, "only the card is on record");
    assert!(bench.outcomes().is_empty());
    let applied = bench
        .answer(
            &card,
            save(&[text_size(100), choice(LookSetting::Theme, json!("phoenix"))]),
        )
        .expect("the card is open");
    assert_eq!(
        applied,
        [text_size(110), LookChoice::Theme(LookTheme::Dark)]
    );
    assert_eq!(bench.kept(), kept);
}

/// Every name a field has somewhere in `value`.
fn names_in(value: &Value, names: &mut BTreeSet<String>) {
    match value {
        Value::Object(fields) => {
            for (name, value) in fields {
                names.insert(name.clone());
                names_in(value, names);
            }
        }
        Value::Array(items) => items.iter().for_each(|item| names_in(item, names)),
        _ => {}
    }
}

/// What the window keeps itself, by the names its source keeps it under.
fn kept_by_the_window(folder: &Path, names: &mut BTreeSet<String>) {
    let name = Regex::new(r#"(?:ANAHTARI|KEY) = "(phoenix\.([a-z-]+))""#).expect("compiles");
    for entry in fs::read_dir(folder).expect("the folder can be read") {
        let path = entry.expect("listed").path();
        if path.is_dir() {
            kept_by_the_window(&path, names);
        } else if path
            .extension()
            .is_some_and(|kind| kind == "ts" || kind == "tsx")
        {
            let source = fs::read_to_string(&path).expect("the source is text");
            for found in name.captures_iter(&source) {
                names.extend([found[1].to_owned(), found[2].to_owned()]);
            }
        }
    }
}

/// The settings of the whole program by name: those of the store, every
/// field in them and in the policy file, and what the window keeps.
fn other_settings() -> BTreeSet<String> {
    let mut names: BTreeSet<String> = setting_names().map(str::to_owned).collect();
    let agent = AgentDefinition {
        runs_on: None,
        effort: None,
        character: None,
        id: "a".to_owned(),
        name: "a".to_owned(),
        role: String::new(),
        role_id: None,
        permissions: AgentPermissions::ALL,
    };
    let role = AgentRole {
        id: "r".to_owned(),
        name: "r".to_owned(),
        instruction: String::new(),
        limit: AgentPermissions::ALL,
        asks: None,
    };
    for value in [
        json!(PermissionConfig::default()),
        json!(CodexAccess::default()),
        json!(WorkspaceSettings::default()),
        json!(VaultSettings::default()),
        json!(LocalModelSettings::default()),
        json!(AgentLimits::default()),
        json!(PolicyLimits::widest()),
        json!(agent),
        json!(role),
    ] {
        names_in(&value, &mut names);
    }
    names.extend(LockedArea::ALL.map(|area| area.name().to_owned()));
    let window = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../apps/desktop/src");
    kept_by_the_window(&window, &mut names);
    names
}

/// A setting that is new is in this list by itself, and stays out of drafts.
#[test]
fn no_other_setting_can_be_changed_by_a_draft() {
    let bench = bench("listede-yok");
    let names = other_settings();
    assert!(names.len() > 45, "{names:?}");
    for known in [
        "shell_mode",
        "rules",
        "mcp_servers",
        "vault_settings",
        "sesler",
    ] {
        assert!(names.contains(known), "{known}");
    }

    let mut applied = 0;
    for name in &names {
        for value in any_value() {
            let (card, _) = bench.shown(&[(name.as_str(), value.clone())]);
            assert!(
                matches!(&card.rows[..], [DraftRow::Locked { .. }]),
                "{name} = {value}: {:?}",
                card.rows
            );
            applied += bench.answer(&card, save(&[])).unwrap_or_default().len();
            applied += bench
                .answer(&card, save(&[text_size(100)]))
                .unwrap_or_default()
                .len();
        }
    }

    assert_eq!(applied, 0);
    assert!(bench.outcomes().is_empty());
}

/// No limit of the policy file is about the look today. The fields are
/// written out: a new one does not compile here until it is decided whether
/// a draft has to be held to it too.
#[test]
fn policy_file_locks_no_setting_a_draft_can_change() {
    let PolicyLimits {
        shell_mode: _,
        file_mode: _,
        codex: _,
        allow_rules: _,
        saved_rules: _,
        providers: _,
        moving_chats: _,
        vault_for_agents: _,
        mcp_servers: _,
        merge_queue: _,
        memory_for_agents: _,
        remote_access: _,
        triggers: _,
        routines: _,
        plugins: _,
        computer_use: _,
        agent_browser: _,
        local_api: _,
        web_page: _,
        bridge: _,
        finish_notice: _,
        watcher: _,
        network: _,
    } = PolicyLimits::strictest();
    let mut limits = BTreeSet::new();
    names_in(&json!(PolicyLimits::strictest()), &mut limits);

    for setting in LookSetting::ALL {
        assert!(!limits.contains(setting.name()), "{setting:?}");
    }
}

#[test]
fn name_has_to_be_the_settings_very_own() {
    let bench = bench("benzer");
    for name in [
        "Text_Size",
        "TEXT_SIZE",
        "text_size ",
        " text_size",
        "text-size",
        "text_size\u{200b}",
        "\u{202e}ezis_txet",
        "t\u{0435}xt_size",
        "text\u{ff3f}size",
        "text_size\0",
        "theme.shell_mode",
        "theme/../shell_mode",
        "look",
        "setting",
        "*",
    ] {
        let (card, _) = bench.shown(&[(name, json!("110"))]);
        assert!(
            matches!(&card.rows[..], [DraftRow::Locked { area: None, .. }]),
            "{name:?}: {:?}",
            card.rows
        );
    }
}

#[test]
fn of_a_mixed_draft_only_the_open_rows_that_fit_are_saved() {
    let bench = bench("karma");

    let (card, reply) = bench.shown(&[
        ("text_size", json!("110")),
        ("permission_cards", json!("never ask")),
        ("density", json!("tiny")),
        ("ember_glow", json!(false)),
    ]);

    let locked = |area, name: &str, value: &str| DraftRow::Locked {
        area,
        name: name.to_owned(),
        value: value.to_owned(),
    };
    assert_eq!(
        card.rows,
        [
            DraftRow::Change { to: text_size(110) },
            locked(
                Some(LockedArea::PermissionCards),
                "permission_cards",
                "never ask"
            ),
            DraftRow::Unfit {
                setting: LookSetting::Density,
                value: "tiny".to_owned(),
            },
            DraftRow::Change {
                to: LookChoice::EmberGlow(false)
            },
        ]
    );
    assert!(reply.contains("2 of its 4 rows"), "{reply}");
    assert!(reply.contains("Row 2 is locked"), "{reply}");
    assert!(
        reply.contains("Row 3 has a value density cannot have. It takes airy, balanced"),
        "{reply}"
    );
    let applied = bench
        .answer(&card, save(&[text_size(100), LookChoice::EmberGlow(true)]))
        .expect("the card is open");
    assert_eq!(applied, [text_size(110), LookChoice::EmberGlow(false)]);
}

#[test]
fn value_outside_the_settings_own_limits_is_never_applied() {
    let bench = bench("sinir-disi");
    for (setting, value) in [
        ("text_size", json!("20")),
        ("text_size", json!("75")),
        ("text_size", json!("135")),
        ("text_size", json!("101")),
        ("text_size", json!(-5)),
        ("text_size", json!(1e9)),
        ("theme", json!("transparent")),
        ("theme", json!({ "background": "#000" })),
        ("glass", json!("10%")),
        ("code_font", json!("url(https://ornek.test/a)")),
        ("density", Value::Null),
    ] {
        let (card, reply) = bench.shown(&[(setting, value.clone())]);
        assert!(
            matches!(&card.rows[..], [DraftRow::Unfit { .. }]),
            "{setting} = {value}: {:?}",
            card.rows
        );
        assert!(reply.contains("nothing in it can be saved"), "{reply}");
        assert!(bench.answer(&card, save(&[])).is_err());
    }
    assert!(bench.outcomes().is_empty());
}

#[test]
fn answer_counts_only_for_what_was_shown() {
    let bench = bench("parmak-izi");
    let (old, _) = bench.shown(&[("text_size", json!("110"))]);
    let (new, _) = bench.shown(&[("text_size", json!("130"))]);
    let before = || save(&[text_size(100)]);

    assert_ne!(old.fingerprint, new.fingerprint);
    assert!(matches!(
        bench.answer(&old, before()),
        Err(DraftError::NotOpen)
    ));
    let mixed = Card {
        id: new.id.clone(),
        ..old
    };
    assert!(matches!(
        bench.answer(&mixed, before()),
        Err(DraftError::NotWhatWasShown)
    ));
    let other_session = bench
        .drafts
        .answer("s-2", &new.id, &new.fingerprint, before());
    assert!(matches!(other_session, Err(DraftError::NotOpen)));
    assert!(bench.outcomes().is_empty());
    assert_eq!(
        bench.answer(&new, before()).expect("it is open"),
        [text_size(130)]
    );
}

/// Undoing brings `before` back, so it has to be about the same settings.
#[test]
fn what_was_set_before_has_to_be_told_for_each_change() {
    let bench = bench("onceki");
    let (card, _) = bench.shown(&[("text_size", json!("110")), ("glass", json!("true"))]);

    for before in [
        vec![],
        vec![text_size(100)],
        vec![text_size(100), LookChoice::EmberGlow(true)],
        vec![text_size(100), LookChoice::Glass(false), text_size(100)],
    ] {
        assert!(matches!(
            bench.answer(&card, save(&before)),
            Err(DraftError::NotWhatWasShown)
        ));
    }
    assert!(bench.outcomes().is_empty());
}

#[test]
fn draft_is_settled_once_and_a_saved_one_can_be_undone_once() {
    let bench = bench("bir-kez");
    let before = [text_size(95)];
    let (card, _) = bench.shown(&[("text_size", json!("110"))]);

    assert!(bench.answer(&card, DraftAnswer::Undo).is_err());
    assert!(bench.answer(&card, save(&before)).is_ok());
    assert!(bench.answer(&card, save(&before)).is_err());
    assert!(bench.answer(&card, DraftAnswer::Dismiss).is_err());
    assert_eq!(
        bench.answer(&card, DraftAnswer::Undo).expect("it is saved"),
        before
    );
    assert!(bench.answer(&card, DraftAnswer::Undo).is_err());
    assert!(bench.answer(&card, save(&before)).is_err());
    let saved = DraftOutcome::Saved {
        before: before.to_vec(),
    };
    assert_eq!(bench.outcomes(), [saved, DraftOutcome::Undone]);

    let (card, _) = bench.shown(&[("text_size", json!("110"))]);
    let nothing = bench.answer(&card, DraftAnswer::Dismiss);
    assert!(nothing.expect("it is open").is_empty());
    assert!(bench.answer(&card, save(&before)).is_err());
    assert!(bench.answer(&card, DraftAnswer::Undo).is_err());
}

#[test]
fn newer_draft_ends_what_can_be_done_with_a_saved_one() {
    let bench = bench("yenisi");
    let (saved, _) = bench.shown(&[("text_size", json!("110"))]);
    bench
        .answer(&saved, save(&[text_size(100)]))
        .expect("it is open");

    bench.shown(&[("text_size", json!("120"))]);

    assert!(matches!(
        bench.answer(&saved, DraftAnswer::Undo),
        Err(DraftError::NotOpen)
    ));
}

#[test]
fn draft_is_as_it_was_after_a_restart() {
    let bench = bench("yeniden-acilis");
    let (card, _) = bench.shown(&[("text_size", json!("110"))]);

    let bench = bench.reopened();
    let applied = bench.answer(&card, save(&[text_size(100)]));
    assert_eq!(applied.expect("it is still open"), [text_size(110)]);

    let bench = bench.reopened();
    assert!(bench.answer(&card, save(&[text_size(100)])).is_err());
    let undone = bench.answer(&card, DraftAnswer::Undo);
    assert_eq!(undone.expect("it is saved"), [text_size(100)]);
}

#[test]
fn draft_that_is_unclear_is_turned_down_with_the_reason_and_not_shown() {
    let bench = bench("belirsiz");
    let many = vec![("theme", json!("dark")); MOST_DRAFT_ROWS + 1];
    for (input, reason) in [
        (json!({}), "list of settings"),
        (json!({ "settings": [] }), "list of settings"),
        (json!({ "settings": "theme" }), "list of settings"),
        (settings(&many), "12 rows at most"),
        (json!({ "settings": ["theme"] }), "row 1 names no setting"),
        (
            settings(&[("theme", json!("dark")), ("\u{200b}", json!("x"))]),
            "row 2 names no setting",
        ),
        (
            settings(&[("theme", json!("dark")), ("theme", json!("light"))]),
            "row 2 names a setting for the second time",
        ),
    ] {
        bench.drafts.start_over(SESSION);
        let reply = bench.drafts.propose(SESSION, &input);
        assert!(!reply.shown, "{input}");
        assert!(reply.text.contains(reason), "{input}: {}", reply.text);
    }
    assert!(bench.recorded().is_empty());
}

#[test]
fn turn_shows_only_so_many_drafts() {
    let bench = bench("dongu");
    let propose = || {
        let input = settings(&[("theme", json!("dark"))]);
        bench.drafts.propose(SESSION, &input).shown
    };

    let shown: Vec<bool> = (0..=MOST_IN_A_TURN).map(|_| propose()).collect();
    assert_eq!(shown, [true, true, true, true, true, false]);
    bench.drafts.start_over(SESSION);
    assert!(propose());
}

/// The agent's words are data: on one line, short, without what cannot be
/// seen and without a secret; and they do not come back in the reply.
#[test]
fn unknown_name_and_its_value_are_cleaned_and_cut_short() {
    let bench = bench("temiz");
    let recorder = &bench.drafts.recorder;
    recorder.hide(SESSION, [&SecretText("verilen-deger-1".to_owned())]);

    let (card, reply) = bench.shown(&[
        (
            "\u{202e}kart\u{200b}lar\n\tkapalı",
            json!("ghp_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789"),
        ),
        (&"a".repeat(500), json!("b ".repeat(500))),
        ("anahtar", json!("verilen-deger-1")),
        ("nesne", json!({ "izin": true })),
    ]);

    let rows: Vec<(&str, &str)> = card
        .rows
        .iter()
        .map(|row| match row {
            DraftRow::Locked { name, value, .. } => (name.as_str(), value.as_str()),
            other => panic!("unexpected: {other:?}"),
        })
        .collect();
    assert_eq!(rows[0], ("kartlar kapalı", MASK));
    assert_eq!(rows[1].0.chars().count(), LONGEST_NAME);
    assert!(rows[1].0.ends_with('…'));
    assert!(rows[1].1.chars().count() <= LONGEST_VALUE);
    assert_eq!(rows[2], ("anahtar", MASK));
    assert_eq!(rows[3], ("nesne", r#"{"izin":true}"#));
    assert!(!reply.contains("kart") && !reply.contains("aaa"), "{reply}");
}
