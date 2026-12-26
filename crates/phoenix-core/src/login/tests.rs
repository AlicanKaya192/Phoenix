use super::*;
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use std::collections::BTreeMap;
use std::sync::atomic::{AtomicBool, Ordering};

/// A credential store of the tests' own, which can be made to fail.
#[derive(Default)]
pub(crate) struct MemoryVault {
    pub kept: Mutex<BTreeMap<String, SecretText>>,
    pub fails: AtomicBool,
}

impl MemoryVault {
    fn works(&self) -> Result<(), StoreError> {
        if self.fails.load(Ordering::Relaxed) {
            return Err(StoreError::KeyVault("it is shut".to_owned()));
        }
        Ok(())
    }
}

impl SecretVault for MemoryVault {
    fn load(&self, name: &str) -> Result<Option<SecretText>, StoreError> {
        self.works()?;
        Ok(lock(&self.kept).get(name).cloned())
    }

    fn save(&self, name: &str, value: &SecretText) -> Result<(), StoreError> {
        self.works()?;
        lock(&self.kept).insert(name.to_owned(), value.clone());
        Ok(())
    }

    fn remove(&self, name: &str) -> Result<(), StoreError> {
        self.works()?;
        lock(&self.kept).remove(name);
        Ok(())
    }
}

struct Bench {
    logins: Logins,
    vault: Arc<MemoryVault>,
    recorder: Arc<Recorder>,
}

fn bench(name: &str) -> Bench {
    let root = std::env::temp_dir();
    let dir = phoenix_testkit::fresh_dir(&root.to_string_lossy(), &format!("kasa-{name}"));
    let key = DatabaseKey::from_bytes(&[5; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let recorder = Arc::new(Recorder::new(store));
    let vault = Arc::new(MemoryVault::default());
    let mut logins = Logins::new(Arc::clone(&recorder));
    logins.set_vault(Arc::clone(&vault) as Arc<dyn SecretVault>);
    Bench {
        logins,
        vault,
        recorder,
    }
}

pub(crate) fn login(name: &str, place: &str, username: &str, password: &str) -> NewLogin {
    let value = |text: &str| Some(SecretText(text.to_owned()));
    NewLogin {
        name: name.to_owned(),
        place: place.to_owned(),
        username: value(username),
        password: value(password),
    }
}

fn refusal(done: Result<(), LoginFault>) -> LoginRefusal {
    match done.expect_err("it is refused") {
        LoginFault::Refused(refusal) => refusal,
        LoginFault::Store(failure) => panic!("{failure}"),
    }
}

#[test]
fn it_is_off_at_first_and_nothing_is_kept_until_it_is_on() {
    let Bench { logins, vault, .. } = bench("kapali");
    let mine = || login("Yerel giriş", "localhost:5173", "ayse", "kanarya-1");
    assert!(!logins.is_on());
    assert_eq!(refusal(logins.add(mine())), LoginRefusal::Off);
    assert!(lock(&vault.kept).is_empty());

    logins.switch(true).expect("it is turned on");
    logins.add(mine()).expect("it is kept");
    assert_eq!(logins.of("localhost:5173").len(), 1);
    logins.switch(false).expect("it is turned off");
    assert!(logins.of("localhost:5173").is_empty(), "none is given out");
    assert_eq!(logins.all().len(), 1, "but the user still sees it");
}

#[test]
fn values_are_only_in_the_credential_store_and_go_with_the_login() {
    let Bench {
        logins,
        vault,
        recorder,
    } = bench("deger");
    logins.switch(true).expect("it is turned on");
    let mine = login(
        "Ödyssey",
        "https://odyssey.test/giris?x=1",
        "ayse",
        "kanarya-1",
    );
    logins.add(mine).expect("it is kept");
    let saved = recorder.setting(LOGINS).unwrap().expect("it is saved");
    assert!(
        !saved.contains("kanarya") && !saved.contains("ayse"),
        "{saved}"
    );
    let kept = logins.all().remove(0);
    assert_eq!(kept.place, "odyssey.test");
    assert!(kept.has_username && kept.has_password && kept.is_local);
    let values = logins.values(&kept).expect("they are there");
    assert_eq!(values.password.as_deref(), Some("kanarya-1"));

    vault.fails.store(true, Ordering::Relaxed);
    assert_eq!(refusal(logins.remove(&kept.id)), LoginRefusal::VaultFailed);
    assert_eq!(
        logins.all().len(),
        1,
        "the user sees that it is still there"
    );
    vault.fails.store(false, Ordering::Relaxed);
    logins.remove(&kept.id).expect("it goes");
    assert!(lock(&vault.kept).is_empty() && logins.all().is_empty());
}

#[test]
fn what_cannot_be_a_login_is_refused_and_leaves_nothing_behind() {
    let Bench { logins, vault, .. } = bench("ret");
    logins.switch(true).expect("it is turned on");
    let long = "a".repeat(VALUE_LIMIT);
    for (given, why) in [
        (login(" ", "a.example", "x", "y"), LoginRefusal::BadName),
        (
            login(&"a".repeat(61), "a.example", "x", "y"),
            LoginRefusal::BadName,
        ),
        (login("A", "a b", "x", "y"), LoginRefusal::BadPlace),
        (login("A", "ad@a.example", "x", "y"), LoginRefusal::BadPlace),
        (login("A", "10.0.0.1", "x", "y"), LoginRefusal::BadPlace),
        (login("A", "a.example", "", ""), LoginRefusal::NoValue),
        (login("A", "a.example", "x", "y\nz"), LoginRefusal::BadValue),
        (login("A", "a.example", "x", &long), LoginRefusal::BadValue),
    ] {
        assert_eq!(refusal(logins.add(given.clone())), why, "{given:?}");
    }
    vault.fails.store(true, Ordering::Relaxed);
    let good = || login("A", "a.example", "x", "y");
    assert_eq!(refusal(logins.add(good())), LoginRefusal::VaultFailed);
    vault.fails.store(false, Ordering::Relaxed);
    assert!(logins.all().is_empty() && lock(&vault.kept).is_empty());

    logins.add(good()).expect("it is kept");
    assert_eq!(
        refusal(logins.add(login("a", "www.a.example", "x", "y"))),
        LoginRefusal::SameName
    );
    logins
        .add(login("A", "b.example", "x", "y"))
        .expect("another place may have one of that name");
}

#[test]
fn list_of_fills_keeps_only_the_newest() {
    let Bench { logins, .. } = bench("liste");
    for at in 0..MOST_FILLS + 3 {
        logins.note(&format!("s{at}.example"), FillOutcome::NoLogin);
    }
    let fills = logins.fills();
    assert_eq!(fills.len(), MOST_FILLS);
    assert_eq!(fills[0].place, format!("s{}.example", MOST_FILLS + 2));
}

#[test]
fn what_was_filled_in_is_hidden_however_a_page_says_it() {
    let mut filled = Filled::default();
    filled.add(&Values {
        username: Some("Ali".to_owned()),
        password: Some("k&n rya-1".to_owned()),
    });
    filled.add(&Values {
        username: Some("ayse@a.example".to_owned()),
        password: None,
    });
    for text in [
        "Parola k&n rya-1.",
        "/giris?p=k%26n%20rya-1",
        "/giris?p=k%26n+rya-1",
        "k\n&\nn\nr\ny\na\n-\n1",
        "Merhaba ALI!",
        "?u=ayse%40a.example",
        "ayse@a.example",
    ] {
        let masked = filled.masked(text);
        assert!(masked.contains(MASK), "{text}: {masked}");
        let plain = masked.replace(char::is_whitespace, "").to_lowercase();
        for value in ["k&nrya-1", "k%26n", "ali", "ayse"] {
            assert!(!plain.contains(value), "{text}: {masked}");
        }
    }
    assert_eq!(
        filled.masked("Kalite, Aliye ve k&n"),
        "Kalite, Aliye ve k&n",
        "other words stay"
    );
    assert_eq!(filled.masked(""), "");
}
