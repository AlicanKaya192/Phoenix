//! The registry of the plugins. What their programs do is tested with real
//! ones in `tests/guvenlik/tests/t23_plugins.rs`.

use super::*;
use phoenix_store::{DatabaseKey, KEY_LEN, Store};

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

struct Bench {
    plugins: Plugins,
    recorder: Arc<Recorder>,
    dir: PathBuf,
}

fn bench(name: &str) -> Bench {
    let root = std::env::temp_dir();
    let dir = phoenix_testkit::fresh_dir(&root.to_string_lossy(), &format!("eklenti-{name}"));
    let key = DatabaseKey::from_bytes(&[6; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let recorder = Arc::new(Recorder::new(store));
    let limits = Limits::default();
    limits.follow(Some(dir.join("ilke/policy.json")));
    let mut plugins = Plugins::new(Arc::clone(&recorder), Arc::new(limits));
    plugins.set_vault(Arc::new(MemoryVault::default()));
    plugins.keep_in(dir.join("eklentiler"));
    Bench {
        plugins,
        recorder,
        dir,
    }
}

impl Bench {
    fn write(&self, version: &str, secrets: &[&str]) -> String {
        let folder = self.dir.join("kaynak");
        fs::create_dir_all(folder.join("lib")).expect("made");
        fs::write(folder.join("lib/ortak.js"), "1").expect("written");
        let manifest = json!({
            "schema": 1,
            "id": "surum-notu",
            "name": "Sürüm notu",
            "version": version,
            "events": { "command": "node", "args": ["{folder}/dinle.js"], "kinds": ["turn_finished"] },
            "mcp": { "command": "node", "args": ["{folder}/sunucu.js"] },
            "secrets": secrets,
        });
        fs::write(folder.join(PLUGIN_FILE), manifest.to_string()).expect("written");
        folder.display().to_string()
    }

    fn ask(&self, request: PluginRequest) -> PluginReply {
        self.plugins.answer(request, &[]).expect("the store works")
    }

    fn install(&self, folder: &str) {
        let folder = folder.to_owned();
        let look = PluginRequest::LookAt {
            folder: folder.clone(),
        };
        let PluginReply::Offer { offer } = self.ask(look) else {
            panic!("it is a plugin");
        };
        let reply = self.ask(PluginRequest::Install {
            folder,
            fingerprint: offer.fingerprint,
        });
        assert!(matches!(reply, PluginReply::Plugins { .. }), "{reply:?}");
    }

    fn switch_on(&self, read: bool, write: bool) -> PluginReply {
        self.ask(PluginRequest::SwitchOn {
            id: "surum-notu".to_owned(),
            fingerprint: self.plugins.list()[0].fingerprint.clone(),
            may_read: read,
            may_write: write,
        })
    }

    fn set_value(&self, name: &str, value: &str) -> PluginReply {
        self.ask(PluginRequest::SetValue {
            id: "surum-notu".to_owned(),
            name: name.to_owned(),
            value: SecretText(value.to_owned()),
        })
    }

    fn copies(&self) -> usize {
        fs::read_dir(self.dir.join("eklentiler"))
            .expect("there is a place")
            .count()
    }
}

#[test]
fn what_it_did_not_ask_for_is_not_given_even_with_a_yes() {
    let bench = bench("istemedi");
    bench.install(&bench.write("1.0.0", &[]));

    bench.switch_on(true, true);

    let plugin = &bench.plugins.list()[0];
    assert!(plugin.enabled && !plugin.may_read && !plugin.may_write);
    let runs = bench.plugins.to_run();
    assert_eq!(runs.len(), 1);
    let (launch, folder) = bench.plugins.launch_of(&runs[0]).expect("it can start");
    assert_eq!(launch.args, [format!("{}/dinle.js", folder.display())]);
    assert!(folder.starts_with(bench.dir.join("eklentiler")));
}

#[test]
fn newer_version_keeps_the_values_it_still_needs_and_waits_for_a_yes() {
    let bench = bench("surum");
    bench.install(&bench.write("1.0.0", &["ESKI", "ORTAK"]));
    bench.set_value("ESKI", "1");
    bench.set_value("ORTAK", "2");
    bench.switch_on(false, false);
    assert_eq!(bench.plugins.servers().len(), 1);

    bench.install(&bench.write("2.0.0", &["ORTAK", "YENI"]));

    let plugins = bench.plugins.list();
    assert_eq!(plugins.len(), 1);
    assert_eq!(plugins[0].about.version, "2.0.0");
    assert!(!plugins[0].enabled);
    let has: Vec<bool> = plugins[0].values.iter().map(|it| it.has_value).collect();
    assert_eq!(has, [true, false]);
    assert!(bench.plugins.servers().is_empty() && bench.plugins.to_run().is_empty());
    assert!(matches!(
        bench.switch_on(false, false),
        PluginReply::Refused {
            refusal: PluginRefusal::ValueMissing { .. }
        }
    ));
    // The older copy and its list go, those of the newer one stay.
    assert_eq!(bench.copies(), 4);
    bench.plugins.tidy();
    assert_eq!(bench.copies(), 2);
}

#[test]
fn listener_that_ended_runs_again_only_when_the_user_says_so() {
    let bench = bench("bitti");
    bench.install(&bench.write("1.0.0", &[]));
    bench.switch_on(false, false);
    let run = bench.plugins.to_run().remove(0);

    bench
        .plugins
        .note(&run, PluginState::Ended { code: Some(1) });
    assert!(bench.plugins.to_run().is_empty());
    assert_eq!(
        bench.plugins.servers().len(),
        1,
        "its tools are another program"
    );

    bench.switch_on(false, false);
    let again = bench.plugins.to_run();
    assert_ne!(again[0], run, "it is started anew");
    // The end of the one before is old news.
    bench.plugins.note(&run, PluginState::NotStarted);
    assert_eq!(bench.plugins.list()[0].state, PluginState::Running);
}

#[test]
fn policy_that_allows_no_plugins_holds_for_those_that_are_on() {
    let bench = bench("ilke");
    let folder = bench.write("1.0.0", &[]);
    bench.install(&folder);
    bench.switch_on(false, false);
    fs::create_dir(bench.dir.join("ilke")).expect("made");
    fs::write(
        bench.dir.join("ilke/policy.json"),
        r#"{"version": 1, "plugins": false}"#,
    )
    .expect("written");
    bench.plugins.limits.read_again();

    assert!(bench.plugins.to_run().is_empty() && bench.plugins.servers().is_empty());
    let plugin = &bench.plugins.list()[0];
    assert!(!plugin.enabled);
    assert_eq!(plugin.state, PluginState::Off);
    for request in [
        PluginRequest::Install {
            folder,
            fingerprint: plugin.fingerprint.clone(),
        },
        PluginRequest::SwitchOn {
            id: "surum-notu".to_owned(),
            fingerprint: plugin.fingerprint.clone(),
            may_read: false,
            may_write: false,
        },
    ] {
        let locked = PluginReply::Refused {
            refusal: PluginRefusal::LockedByPolicy,
        };
        assert_eq!(bench.ask(request), locked);
    }
}

#[test]
fn name_of_a_server_of_the_users_is_not_taken_from_it() {
    let bench = bench("ad");
    let folder = bench.write("1.0.0", &[]);
    let taken = ["Surum-Notu".to_owned()];

    let reply = bench
        .plugins
        .answer(PluginRequest::LookAt { folder }, &taken);

    assert_eq!(
        reply.expect("the store works"),
        PluginReply::Refused {
            refusal: PluginRefusal::NameTaken
        }
    );
}

#[test]
fn copies_stay_while_the_list_of_plugins_cannot_be_read() {
    let mut bench = bench("okunmayan");
    bench.install(&bench.write("1.0.0", &[]));
    let recorder = Arc::clone(&bench.recorder);
    recorder
        .set_setting(PLUGINS, r#"{"plugins":[{"bozuk":1}]}"#)
        .expect("saved");
    let mut plugins = Plugins::new(recorder, Arc::new(Limits::default()));
    plugins.keep_in(bench.dir.join("eklentiler"));
    bench.plugins = plugins;

    bench.plugins.tidy();

    assert_eq!(bench.copies(), 2);
}
