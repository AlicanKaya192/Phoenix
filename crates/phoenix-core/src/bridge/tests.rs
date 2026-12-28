use super::*;
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use serde_json::{Value, json};
use std::collections::BTreeMap;
use std::path::Path;

const TOKEN: &str = "123456:AbCdEfGhIjKlMnOpQrStUvWx";
const OTHER_TOKEN: &str = "654321:AbCdEfGhIjKlMnOpQrStUvWx";
const NOW: u64 = 1_000_000_000;
const AYSE: i64 = 5;
const STRANGER: i64 = 9;

#[derive(Clone, Default)]
struct MemoryVault(Arc<Mutex<BTreeMap<String, SecretText>>>);

impl SecretVault for MemoryVault {
    fn load(&self, name: &str) -> Result<Option<SecretText>, StoreError> {
        Ok(lock(&self.0).get(name).cloned())
    }

    fn save(&self, name: &str, value: &SecretText) -> Result<(), StoreError> {
        lock(&self.0).insert(name.to_owned(), value.clone());
        Ok(())
    }

    fn remove(&self, name: &str) -> Result<(), StoreError> {
        lock(&self.0).remove(name);
        Ok(())
    }
}

/// Telegram, as far as the bridge asks it.
#[derive(Default)]
struct FakeNet {
    asked: Mutex<Vec<(String, Value)>>,
    updates: Mutex<Vec<Value>>,
}

impl BridgeNet for FakeNet {
    fn call(&self, token: &str, method: &str, body: &Value, _: u32) -> Option<(u16, Value)> {
        lock(&self.asked).push((method.to_owned(), body.clone()));
        let ok = |result: Value| Some((200, json!({ "ok": true, "result": result })));
        match (token, method) {
            (TOKEN | OTHER_TOKEN, "getMe") => ok(json!({ "username": "ornek_bot" })),
            (TOKEN | OTHER_TOKEN, "getUpdates") => {
                ok(Value::Array(std::mem::take(&mut *lock(&self.updates))))
            }
            (TOKEN | OTHER_TOKEN, _) => ok(json!({})),
            _ => Some((401, json!({ "ok": false }))),
        }
    }
}

struct Rig {
    bridge: Bridge,
    vault: MemoryVault,
    net: Arc<FakeNet>,
}

fn rig(dir: &Path) -> Rig {
    let key = DatabaseKey::from_bytes(&[25; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let limits = Limits::default();
    limits.follow(Some(dir.join("policy.json")));
    let mut bridge = Bridge::new(Arc::new(Recorder::new(store)), Arc::new(limits));
    let (vault, net) = (MemoryVault::default(), Arc::new(FakeNet::default()));
    bridge.set_vault(Arc::new(vault.clone()));
    bridge.set_net(Arc::clone(&net) as Arc<dyn BridgeNet>);
    Rig { bridge, vault, net }
}

fn fresh(name: &str) -> std::path::PathBuf {
    let root = std::env::temp_dir();
    phoenix_testkit::fresh_dir(&root.to_string_lossy(), &format!("kopru-{name}"))
}

impl Rig {
    fn state(&self, request: BridgeRequest) -> BridgeState {
        match self.bridge.answer(request).expect("the store works") {
            BridgeReply::State { state } => state,
            BridgeReply::Refused { refusal } => panic!("refused: {refusal:?}"),
        }
    }

    fn refusal(&self, request: BridgeRequest) -> Option<BridgeRefusal> {
        match self.bridge.answer(request).expect("the store works") {
            BridgeReply::State { .. } => None,
            BridgeReply::Refused { refusal } => Some(refusal),
        }
    }

    fn open(&self) {
        self.state(save(TOKEN));
        self.state(switch(true));
    }

    fn code(&self, name: &str, is_user: bool) -> String {
        let name = name.to_owned();
        let state = self.state(BridgeRequest::LetIn { name, is_user });
        state.invitation.expect("somebody is invited").code
    }

    fn takes(&self, chat: i64, text: &str) -> Taken {
        self.bridge.take(&written(chat, text), now_ms())
    }

    fn let_in(&self, chat: i64, name: &str, is_user: bool) {
        let code = self.code(name, is_user);
        assert!(matches!(self.takes(chat, &code), Taken::Answer(_)));
    }
}

fn save(token: &str) -> BridgeRequest {
    BridgeRequest::SaveToken {
        token: SecretText(token.to_owned()),
    }
}

fn switch(on: bool) -> BridgeRequest {
    BridgeRequest::Switch {
        on,
        language: "tr".to_owned(),
    }
}

fn written(chat: i64, text: &str) -> Incoming {
    Incoming {
        chat,
        text: Some(text.to_owned()),
        sent_at_ms: now_ms(),
    }
}

#[test]
fn it_is_off_until_there_is_a_bot_and_the_user_switches_it_on() {
    let dir = fresh("kapali");
    let rig = rig(&dir);
    assert_eq!(rig.state(BridgeRequest::Look), BridgeState::default());
    assert_eq!(rig.refusal(switch(true)), Some(BridgeRefusal::NoToken));

    assert_eq!(
        rig.refusal(save("123456:kisa")),
        Some(BridgeRefusal::NotAToken)
    );
    assert!(lock(&rig.net.asked).is_empty(), "nobody is asked about it");
    let unknown = save("999999:AbCdEfGhIjKlMnOpQrStUvWx");
    assert_eq!(rig.refusal(unknown), Some(BridgeRefusal::TokenRefused));
    assert!(lock(&rig.vault.0).is_empty());

    let state = rig.state(save(TOKEN));
    assert_eq!((state.on, state.bot.as_deref()), (false, Some("ornek_bot")));
    assert!(rig.state(switch(true)).on);
}

#[test]
fn token_is_in_the_credential_store_alone_and_goes_with_the_bot() {
    let dir = fresh("belirtec");
    let rig = rig(&dir);
    rig.open();
    rig.state(save(OTHER_TOKEN));

    let kept: Vec<SecretText> = lock(&rig.vault.0).values().cloned().collect();

    assert_eq!(kept, [SecretText(OTHER_TOKEN.to_owned())]);
    let saved = rig.bridge.recorder.setting(BRIDGE).expect("readable");
    assert!(!saved.expect("it is kept").contains("AbCdEf"));
    assert_eq!(rig.state(BridgeRequest::Remove).bot, None);
    assert!(lock(&rig.vault.0).is_empty());
}

#[test]
fn code_lets_one_person_in_and_a_stranger_hears_nothing() {
    let dir = fresh("kod");
    let rig = rig(&dir);
    rig.open();
    assert_eq!(rig.takes(STRANGER, "merhaba"), Taken::Ignored);

    let code = rig.code("Ayşe", true);
    assert_eq!(rig.takes(STRANGER, "/start"), Taken::Ignored);
    assert_eq!(rig.takes(STRANGER, "TAHMIN22"), Taken::Ignored);
    let answer = rig.takes(AYSE, &format!("/start {}", code.to_lowercase()));
    assert!(matches!(answer, Taken::Answer(_)), "{answer:?}");
    assert_eq!(rig.takes(STRANGER, &code), Taken::Ignored, "it was used");

    let state = rig.state(BridgeRequest::Look);
    assert_eq!(state.invitation, None);
    let [person] = &state.people[..] else {
        panic!("one person is in: {state:?}");
    };
    assert_eq!((person.name.as_str(), person.is_user), ("Ayşe", true));
    let Taken::From { person, text } = rig.takes(AYSE, " işe bak ") else {
        panic!("she is let in");
    };
    assert_eq!((person.name.as_str(), text.as_str()), ("Ayşe", "işe bak"));

    rig.state(BridgeRequest::SendOut { id: person.id });
    assert_eq!(rig.takes(AYSE, "işe bak"), Taken::Ignored);
}

#[test]
fn invitation_ends_with_time_and_with_guesses() {
    let dir = fresh("sure");
    let rig = rig(&dir);
    rig.open();
    let code = rig.code("Ayşe", true);
    let late = now_ms() + INVITED_FOR_MS + 1000;
    assert_eq!(rig.bridge.take(&written(AYSE, &code), late), Taken::Ignored);

    let code = rig.code("Ayşe", true);
    for _ in 0..MOST_GUESSES {
        assert_eq!(rig.takes(STRANGER, "TAHMIN22"), Taken::Ignored);
    }
    assert_eq!(rig.takes(AYSE, &code), Taken::Ignored);
    assert_eq!(rig.state(BridgeRequest::Look).invitation, None);
}

#[test]
fn invitation_stands_whatever_is_said_that_is_no_guess() {
    let dir = fresh("tahmin");
    let rig = rig(&dir);
    rig.open();
    let code = rig.code("Ayşe", true);
    let old = Incoming {
        sent_at_ms: now_ms() - FRESH_FOR_MS - 1000,
        ..written(AYSE, "TAHMIN22")
    };
    for _ in 0..MOST_GUESSES {
        assert_eq!(rig.takes(AYSE, "orada mısın?"), Taken::Ignored);
        assert_eq!(rig.bridge.take(&old, now_ms()), Taken::Ignored);
    }
    assert!(matches!(rig.takes(AYSE, &code), Taken::Answer(_)));
}

#[test]
fn old_words_no_words_and_too_many_are_answered_and_not_done() {
    let dir = fresh("hiz");
    let rig = rig(&dir);
    rig.open();
    rig.let_in(AYSE, "Ayşe", true);
    let words = rig.bridge.words();
    let answer = |text: &str| Taken::Answer(text.to_owned());

    let old = Incoming {
        sent_at_ms: now_ms() - FRESH_FOR_MS - 1000,
        ..written(AYSE, "sil")
    };
    assert_eq!(rig.bridge.take(&old, now_ms()), answer(words.too_old));
    let picture = Incoming {
        text: None,
        ..written(AYSE, "")
    };
    assert_eq!(rig.bridge.take(&picture, now_ms()), answer(words.only_text));

    for _ in 1..MOST_MESSAGES {
        assert!(matches!(rig.takes(AYSE, "a"), Taken::From { .. }));
    }
    assert_eq!(rig.takes(AYSE, "a"), answer(words.too_many));
    let later = Incoming {
        sent_at_ms: now_ms() + IN_SO_LONG_MS,
        ..written(AYSE, "a")
    };
    let taken = rig.bridge.take(&later, now_ms() + IN_SO_LONG_MS);
    assert!(matches!(taken, Taken::From { .. }));
}

#[test]
fn message_is_given_out_once_also_after_a_restart() {
    let dir = fresh("bir-kez");
    let update = |id: i64| {
        json!({ "update_id": id, "message": {
            "chat": { "id": AYSE, "type": "private" }, "from": { "id": AYSE },
            "date": NOW / 1000, "text": "a",
        }})
    };
    {
        let rig = rig(&dir);
        rig.open();
        *lock(&rig.net.updates) = vec![update(41), update(42)];
        assert_eq!(rig.bridge.listen().expect("heard").len(), 2);
    }

    let rig = rig(&dir);
    assert!(rig.bridge.is_on(), "it is kept");
    // The credential store of this test is a new one.
    assert_eq!(rig.bridge.listen(), Err(BridgeTrouble::TokenLost));
    assert_eq!(
        rig.state(BridgeRequest::Look).trouble,
        Some(BridgeTrouble::TokenLost)
    );
    assert_eq!(lock(&rig.bridge.kept).heard, 42);
}

#[test]
fn nobody_is_written_to_who_is_out_or_while_it_is_off() {
    let dir = fresh("disarida");
    let rig = rig(&dir);
    rig.open();
    rig.let_in(AYSE, "Ayşe", true);
    let person = rig.state(BridgeRequest::Look).people[0].id.clone();
    let sent = || {
        let asked = lock(&rig.net.asked);
        asked.iter().filter(|(m, _)| m == "sendMessage").count()
    };

    rig.bridge.say(&person, "bitti");
    assert_eq!(sent(), 1);
    rig.state(switch(false));
    rig.bridge.say(&person, "bitti");
    rig.state(switch(true));
    rig.state(BridgeRequest::SendOut { id: person.clone() });
    rig.bridge.say(&person, "bitti");
    assert_eq!(sent(), 1);
}

#[test]
fn policy_file_closes_it() {
    let dir = fresh("politika");
    let rig = rig(&dir);
    rig.open();
    std::fs::write(
        dir.join("policy.json"),
        r#"{"version": 1, "bridge": false}"#,
    )
    .expect("written");
    rig.bridge.limits.read_again();

    assert!(!rig.bridge.is_on());
    let locked = Some(BridgeRefusal::LockedByPolicy);
    assert_eq!(rig.refusal(save(TOKEN)), locked);
    assert_eq!(rig.refusal(switch(true)), locked);
    let name = "Ayşe".to_owned();
    let invite = BridgeRequest::LetIn {
        name,
        is_user: true,
    };
    assert_eq!(rig.refusal(invite), locked);
}

#[test]
fn agent_that_cannot_be_kept_needs_a_project() {
    let dir = fresh("ajan");
    let rig = rig(&dir);
    let start = |agent, folder: Option<&Path>| BridgeRequest::SetStart {
        agent,
        folder: folder.map(|folder| folder.to_string_lossy().into_owned()),
    };
    assert_eq!(
        rig.refusal(start(AgentKind::Plugin, None)),
        Some(BridgeRefusal::FolderNeeded)
    );
    assert_eq!(rig.state(start(AgentKind::Codex, None)).folder, None);
    assert_eq!(
        rig.refusal(start(AgentKind::Codex, Some(&dir.join("yok")))),
        Some(BridgeRefusal::NoSuchFolder)
    );
    let state = rig.state(start(AgentKind::Codex, Some(&dir)));
    assert_eq!(state.agent, AgentKind::Codex);
    assert_eq!(state.folder.as_deref(), Some(&*dir.to_string_lossy()));
}

#[test]
fn bot_speaks_every_language_of_the_window() {
    let all = [
        "tr", "en", "de", "fr", "pt-BR", "id", "ru", "zh", "ja", "ko",
    ];
    let help: std::collections::BTreeSet<_> = all.iter().map(|it| words::of(it).help).collect();
    assert_eq!(help.len(), all.len());
    for language in all {
        let words = words::of(language);
        for command in ["/new", "/chats", "/stop"] {
            assert!(words.help.contains(command), "{language}: {command}");
        }
    }
}
