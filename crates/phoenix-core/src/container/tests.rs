use super::*;
use crate::login::tests::MemoryVault;
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use std::sync::atomic::Ordering;

struct Bench {
    containers: Containers,
    vault: Arc<MemoryVault>,
    recorder: Arc<Recorder>,
}

fn bench(name: &str) -> Bench {
    let root = env::temp_dir();
    let dir = phoenix_testkit::fresh_dir(&root.to_string_lossy(), &format!("kutu-{name}"));
    let key = DatabaseKey::from_bytes(&[5; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let recorder = Arc::new(Recorder::new(store));
    let vault = Arc::new(MemoryVault::default());
    let mut containers = Containers::new(Arc::clone(&recorder));
    containers.set_vault(Arc::clone(&vault) as Arc<dyn SecretVault>);
    Bench {
        containers,
        vault,
        recorder,
    }
}

fn refusal(done: Result<(), ContainerFault>) -> ContainerRefusal {
    match done.expect_err("it is refused") {
        ContainerFault::Refused(refusal) => refusal,
        ContainerFault::Store(error) => panic!("{error}"),
    }
}

fn secret(text: &str) -> SecretText {
    SecretText(text.to_owned())
}

#[test]
fn new_installation_has_it_off_and_lets_out_to_nothing() {
    let Bench { containers, .. } = bench("yeni");
    assert!(!containers.is_on());
    assert_eq!(
        containers.contain(AgentKind::Claude),
        Err(ContainerProblem::SignInMissing)
    );
    containers
        .save_key(AgentKind::Claude, &secret("anahtar"))
        .expect("kept");
    let contained = containers.contain(AgentKind::Claude).expect("it may start");
    assert_eq!(contained.allowed, Vec::<String>::new());
    assert_eq!(contained.rules(AgentKind::Claude).provider, [""; 0]);
}

#[test]
fn agent_is_told_where_it_is_and_what_it_reaches() {
    let Bench { containers, .. } = bench("anlat");
    let agent = AgentKind::Claude;
    containers
        .save_key(agent, &secret("anahtar"))
        .expect("kept");
    let told = |containers: &Containers| {
        let contained = containers.contain(agent).expect("it may start");
        with_told(Some("Kural.".to_owned()), Some(&contained)).expect("told")
    };

    let shut = told(&containers);
    containers.allow("pypi.org").expect("a name");
    let open = told(&containers);

    assert!(shut.starts_with("Kural.\n\nYou run in a Linux container"));
    assert!(shut.contains("Nothing on the internet") && !open.contains("Nothing on"));
    assert!(open.contains("only these can be reached: pypi.org."));
    assert_eq!(with_told(None, None), None);
}

#[test]
fn only_agents_whose_gate_works_in_there_get_one() {
    let Bench { containers, .. } = bench("ajanlar");
    for agent in [AgentKind::Gemini, AgentKind::Plugin, AgentKind::Local] {
        assert_eq!(
            containers.contain(agent),
            Err(ContainerProblem::NotThisAgent)
        );
        let kept = containers.save_key(agent, &secret("anahtar"));
        assert_eq!(refusal(kept), ContainerRefusal::NotThisAgent);
    }
}

#[test]
fn list_takes_names_once_and_only_names() {
    let Bench {
        containers,
        recorder,
        ..
    } = bench("adresler");
    containers.allow("PyPI.org").expect("a name");
    containers.allow("pypi.org").expect("the same one");
    for place in ["1.1.1.1", "https://pypi.org", "localhost"] {
        assert_eq!(refusal(containers.allow(place)), ContainerRefusal::BadHost);
    }
    // Another start of Phoenix knows it too.
    let again = Containers::new(recorder);
    assert_eq!(lock(&again.kept).hosts, ["pypi.org"]);
    again.forget("pypi.org").expect("gone");
    assert!(lock(&again.kept).hosts.is_empty());

    for number in 0..MOST_CONTAINER_HOSTS {
        again
            .allow(&format!("a{number}.test"))
            .expect("there is room");
    }
    assert_eq!(
        refusal(again.allow("fazla.test")),
        ContainerRefusal::TooManyHosts
    );
}

#[test]
fn key_is_in_the_credential_store_and_nowhere_else() {
    let Bench {
        containers,
        vault,
        recorder,
    } = bench("anahtar");
    let agent = AgentKind::Codex;
    containers.save_key(agent, &secret(" ilk\n")).expect("kept");
    containers.save_key(agent, &secret("ikinci")).expect("kept");

    let written = recorder.setting(CONTAINERS).expect("read").expect("there");
    assert!(!written.contains("ikinci") && !written.contains("ilk"));
    let kept: Vec<_> = lock(&vault.kept).values().cloned().collect();
    assert_eq!(kept, [secret("ikinci")]);
    let contained = containers.contain(agent).expect("it may start");
    assert_eq!(contained.key, Some(secret("ikinci")));
    assert_eq!(contained.sign_in, SignIn::Key);
    assert!(!format!("{contained:?}").contains("ikinci"));

    containers.remove_key(agent).expect("gone");
    assert!(lock(&vault.kept).is_empty());
    assert_eq!(
        containers.contain(agent),
        Err(ContainerProblem::SignInMissing)
    );
}

#[test]
fn what_cannot_stand_in_a_header_is_no_key() {
    let Bench {
        containers, vault, ..
    } = bench("kotu-anahtar");
    for key in ["", "  ", "a b", "a\r\nx-baska: 1", "ğ"] {
        let kept = containers.save_key(AgentKind::Claude, &secret(key));
        assert_eq!(refusal(kept), ContainerRefusal::BadKey, "{key}");
    }
    vault.fails.store(true, Ordering::Relaxed);
    let kept = containers.save_key(AgentKind::Claude, &secret("anahtar"));
    assert_eq!(refusal(kept), ContainerRefusal::VaultFailed);
}

#[test]
fn cli_with_a_sign_in_of_its_own_gets_no_key_and_reaches_its_provider() {
    let Bench { containers, .. } = bench("kendi");
    let agent = AgentKind::Claude;
    containers
        .save_key(agent, &secret("anahtar"))
        .expect("kept");
    containers
        .choose_sign_in(agent, ContainerSignIn::Own)
        .expect("chosen");

    let contained = containers.contain(agent).expect("it may start");

    assert_eq!((contained.sign_in, &contained.key), (SignIn::Own, &None));
    let rules = contained.rules(agent);
    assert!(rules.model.is_none());
    assert!(rules.provider.contains(&"api.anthropic.com".to_owned()));
    // The other agent's choice is its own.
    let kept = lock(&containers.kept).of(AgentKind::Codex);
    assert_eq!(kept.sign_in, ContainerSignIn::Key);
}
