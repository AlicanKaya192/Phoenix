//! The window's requests about the user's vault, on real folders.

use phoenix_adapter_claude::ClaudeHistory;
use phoenix_core::{
    AgentLauncher, AgentOutput, AgentSession, Core, KeepAwake, LaunchRequest, ModelsError, Recorder,
};
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, ErrorCode, NoteAnswer, NoteStyle, Request,
    ResponseBody, SessionChoices, VaultRemoval, VaultSettings, VaultStructure, VaultTool, VaultWay,
    VaultWrite,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenixd::{CoreService, Role, Service, Workspace};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

/// An agent that takes every message and says nothing.
struct SilentAgent;

impl AgentSession for SilentAgent {
    async fn send_user_message(&mut self, _text: &str) -> Result<(), String> {
        Ok(())
    }

    async fn next_output(&mut self) -> Option<AgentOutput> {
        std::future::pending().await
    }

    async fn stop(&mut self) {}

    fn process_id(&self) -> Option<u32> {
        None
    }

    fn suspend(&mut self) -> Result<(), String> {
        Ok(())
    }

    fn resume(&mut self) -> Result<(), String> {
        Ok(())
    }

    fn suspension_limit(&self) -> Option<Duration> {
        None
    }
}

struct SilentAgents;

impl AgentLauncher for SilentAgents {
    type Session = SilentAgent;

    async fn status(&self) -> Vec<AgentReport> {
        Vec::new()
    }

    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        Err(ModelsError::NoAnswer)
    }

    async fn launch(&self, _: &LaunchRequest) -> Result<SilentAgent, AgentState> {
        Ok(SilentAgent)
    }
}

struct Bench {
    dir: PathBuf,
    service: CoreService<SilentAgents>,
}

fn bench(name: &str) -> Bench {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("kasa-{name}"));
    fs::create_dir(dir.join("veri")).expect("the data folder is made");
    Bench {
        service: service_in(&dir),
        dir,
    }
}

/// A second call is the same data after a restart.
fn service_in(dir: &Path) -> CoreService<SilentAgents> {
    let data = dir.join("veri");
    let key = DatabaseKey::from_bytes(&[8; KEY_LEN]).expect("valid length");
    let store = Store::open(&data.join("phoenix.db"), &key).expect("store opens");
    let core = Core::new(SilentAgents, Recorder::new(store), NoSleepControl);
    CoreService::new(
        Arc::new(core.protecting(vec![data.clone()])),
        ClaudeHistory::new(dir.join("projects")),
        Arc::new(Workspace::new(data.join("checkpoints"))),
    )
}

impl Bench {
    fn folder(&self) -> PathBuf {
        self.dir.join("Notlarım")
    }

    fn turned_on(&self) -> VaultSettings {
        VaultSettings {
            on: true,
            folder: Some(self.folder().display().to_string()),
            ..VaultSettings::default()
        }
    }

    async fn ask(&self, request: Request) -> Result<ResponseBody, ErrorCode> {
        let answer = self.service.call(Role::Client, request).await;
        answer.map_err(|error| error.code)
    }

    async fn save(&self, settings: VaultSettings) -> Result<ResponseBody, ErrorCode> {
        self.ask(Request::SetVaultSettings { settings }).await
    }

    async fn settings(&self) -> (VaultSettings, String) {
        match self.ask(Request::GetVaultSettings).await {
            Ok(ResponseBody::VaultSettings { settings, folder }) => (settings, folder),
            other => panic!("expected settings, got {other:?}"),
        }
    }

    async fn write(&self, path: &str, text: &str) -> VaultWrite {
        let request = Request::WriteVaultNote {
            path: path.to_owned(),
            text: text.to_owned(),
            based_on: None,
        };
        match self.ask(request).await {
            Ok(ResponseBody::VaultWrite { write }) => write,
            other => panic!("expected a write, got {other:?}"),
        }
    }

    fn start_in(folder: &Path) -> Request {
        Request::StartSession {
            cwd: folder.display().to_string(),
            prompt: "merhaba".to_owned(),
            agent: AgentKind::Claude,
            model: None,
            effort: None,
            definition_id: None,
            routing: None,
            choices: SessionChoices::default(),
        }
    }
}

fn about_notes() -> Vec<Request> {
    let path = || "a.md".to_owned();
    vec![
        Request::ListVaultNotes,
        Request::ReadVaultNote { path: path() },
        Request::SearchVaultNotes { query: path() },
        Request::WriteVaultNote {
            path: path(),
            text: "x".to_owned(),
            based_on: None,
        },
        Request::RemoveVaultNote {
            path: path(),
            version: "x".to_owned(),
        },
        Request::RemoveVaultFolder { path: path() },
        Request::ListVaultVersions,
        Request::RestoreVaultVersion {
            id: "1-0".to_owned(),
        },
        Request::DeleteVaultVersions {
            ids: vec!["1-0".to_owned()],
        },
        Request::LookOverVaultCarry {
            way: VaultWay::In,
            folder: path(),
        },
        Request::CarryVault {
            way: VaultWay::Out,
            folder: path(),
        },
    ]
}

#[tokio::test]
async fn vault_is_off_and_closed_to_agents_in_a_new_installation() {
    let bench = bench("yeni");

    let (settings, folder) = bench.settings().await;

    assert_eq!(
        settings,
        VaultSettings {
            on: false,
            folder: None,
            structure: VaultStructure::User,
            agents_read: false,
            shell_agents_read: false,
            agents_write: false,
            keeps_secrets: false,
        }
    );
    assert!(Path::new(&folder).ends_with("Phoenix/vault"), "{folder}");
}

#[tokio::test]
async fn while_it_is_off_every_request_about_notes_is_refused() {
    let bench = bench("kapali");
    fs::create_dir(bench.folder()).expect("the folder is made");
    fs::write(bench.folder().join("a.md"), "not").expect("the note is written");
    let off = VaultSettings {
        on: false,
        ..bench.turned_on()
    };
    let mut asked = 0;

    for settings in [None, Some(off)] {
        if let Some(settings) = settings {
            bench.save(settings).await.expect("the settings are saved");
        }
        for request in about_notes() {
            let text = format!("{request:?}");
            assert_eq!(bench.ask(request).await, Err(ErrorCode::VaultOff), "{text}");
            asked += 1;
        }
    }

    assert_eq!(asked, 22);
    assert_eq!(
        fs::read_to_string(bench.folder().join("a.md")).expect("the note is there"),
        "not"
    );
}

#[tokio::test]
async fn yes_to_a_note_turns_the_vault_on_and_opens_it_to_no_agent() {
    let bench = bench("evet");
    let project = bench.dir.join("proje");
    fs::create_dir(&project).expect("the folder is made");
    let off = VaultSettings {
        on: false,
        ..bench.turned_on()
    };
    bench.save(off.clone()).await.expect("they are saved");
    let start = |note| match Bench::start_in(&project) {
        Request::StartSession { cwd, prompt, .. } => Request::StartSession {
            cwd,
            prompt,
            agent: AgentKind::Claude,
            model: None,
            effort: None,
            definition_id: None,
            routing: None,
            choices: SessionChoices {
                note: Some(note),
                under: None,
                ..SessionChoices::default()
            },
        },
        other => other,
    };

    let refused = bench.ask(start(NoteAnswer::No)).await;
    assert!(refused.is_ok(), "{refused:?}");
    assert_eq!(bench.settings().await.0, off);

    let style = NoteStyle {
        folder: "Sohbetler".to_owned(),
        user: "Sen".to_owned(),
        files: "Dosyalar".to_owned(),
        utc_offset_minutes: 0,
    };
    let wanted = bench.ask(start(NoteAnswer::Yes { style })).await;

    assert!(wanted.is_ok(), "{wanted:?}");
    assert_eq!(bench.settings().await.0, bench.turned_on());
}

#[tokio::test]
async fn notes_are_written_listed_searched_removed_and_brought_back() {
    let bench = bench("tur");
    bench.save(bench.turned_on()).await.expect("saved");

    let VaultWrite::Saved { path, version } = bench.write("günlük/a.md", "ölçüm [[b]]").await
    else {
        panic!("the note is saved");
    };
    let read = bench.ask(Request::ReadVaultNote { path: path.clone() });
    let Ok(ResponseBody::VaultNote { note: Some(note) }) = read.await else {
        panic!("the note is read");
    };
    assert_eq!(
        (note.text.as_str(), &note.version),
        ("ölçüm [[b]]", &version)
    );
    let found = bench.ask(Request::SearchVaultNotes {
        query: "OLCUM".to_owned(),
    });
    assert!(matches!(found.await, Ok(ResponseBody::VaultHits { hits }) if hits.len() == 1));

    let removed = bench.ask(Request::RemoveVaultNote {
        path: path.clone(),
        version,
    });
    let Ok(ResponseBody::VaultRemoval {
        removal: VaultRemoval::Removed { id },
    }) = removed.await
    else {
        panic!("the note is removed");
    };
    let listed = bench.ask(Request::ListVaultVersions).await;
    assert!(matches!(listed, Ok(ResponseBody::VaultVersions { versions }) if versions.len() == 1));
    let restored = bench
        .ask(Request::RestoreVaultVersion { id: id.clone() })
        .await;

    assert!(matches!(restored, Ok(ResponseBody::VaultRestore { path: Some(at) }) if at == path));
    let deleted = bench.ask(Request::DeleteVaultVersions { ids: vec![id] });
    assert!(matches!(deleted.await, Ok(ResponseBody::Accepted)));
    let listed = bench.ask(Request::ListVaultVersions).await;
    assert!(matches!(listed, Ok(ResponseBody::VaultVersions { versions }) if versions.is_empty()));
    let listing = bench.ask(Request::ListVaultNotes).await;
    assert!(
        matches!(listing, Ok(ResponseBody::VaultNotes { listing }) if listing.notes.len() == 1)
    );
}

#[tokio::test]
async fn settings_last_and_what_older_ones_lack_reads_as_off() {
    let bench = bench("ayar");
    let chosen = VaultSettings {
        agents_read: true,
        structure: VaultStructure::AgentsPropose,
        ..bench.turned_on()
    };
    bench.save(chosen.clone()).await.expect("saved");

    let again = service_in(&bench.dir)
        .call(Role::Client, Request::GetVaultSettings)
        .await;

    assert!(
        matches!(again, Ok(ResponseBody::VaultSettings { settings, .. }) if settings == chosen)
    );
    let older: VaultSettings = serde_json::from_str(r#"{"on": true}"#).expect("it is read");
    assert!(!older.agents_read && !older.shell_agents_read && !older.agents_write);
}

#[tokio::test]
async fn folder_that_is_not_for_notes_is_refused_and_nothing_changes() {
    let bench = bench("klasor");
    let project = bench.dir.join("proje");
    fs::create_dir(&project).expect("the project is made");
    bench.ask(Bench::start_in(&project)).await.expect("started");
    let home = std::env::home_dir().expect("the home folder is known");

    for folder in [
        "Notlar".to_owned(),
        home.display().to_string(),
        bench.dir.join("veri").display().to_string(),
        bench.dir.join("veri/notlar").display().to_string(),
        bench.dir.display().to_string(),
        project.display().to_string(),
        project.join("notlar").display().to_string(),
    ] {
        let settings = VaultSettings {
            on: true,
            folder: Some(folder.clone()),
            ..VaultSettings::default()
        };
        assert_eq!(
            bench.save(settings).await,
            Err(ErrorCode::InvalidRequest),
            "{folder}"
        );
    }

    assert_eq!(bench.settings().await.0, VaultSettings::default());
    assert!(!project.join("notlar").exists());
}

#[tokio::test]
async fn no_agent_starts_in_the_vault_even_while_it_is_off() {
    let bench = bench("ajan-kasada");
    bench.save(bench.turned_on()).await.expect("saved");
    let below = bench.folder().join("alt");
    fs::create_dir(&below).expect("the folder is made");
    let off = VaultSettings {
        on: false,
        ..bench.turned_on()
    };

    for settings in [bench.turned_on(), off] {
        bench.save(settings).await.expect("saved");
        for folder in [&bench.folder(), &below] {
            let started = bench.ask(Bench::start_in(folder)).await;
            assert_eq!(started, Err(ErrorCode::InvalidRequest), "{folder:?}");
        }
    }
}

#[tokio::test]
async fn folder_that_went_away_is_said_and_works_again_once_it_is_back() {
    let bench = bench("gitti");
    bench.save(bench.turned_on()).await.expect("saved");
    bench.write("a.md", "x").await;
    let away = bench.dir.join("başka yerde");
    fs::rename(bench.folder(), &away).expect("the folder is moved");

    let gone = bench.ask(Request::ListVaultNotes).await;
    let after_restart = service_in(&bench.dir)
        .call(Role::Client, Request::ListVaultNotes)
        .await
        .expect_err("the folder is away");

    assert_eq!(gone, Err(ErrorCode::VaultUnavailable));
    assert_eq!(after_restart.code, ErrorCode::VaultUnavailable);
    fs::rename(&away, bench.folder()).expect("the folder is moved back");
    let back = bench.ask(Request::ListVaultNotes).await;
    assert!(matches!(back, Ok(ResponseBody::VaultNotes { listing }) if listing.notes.len() == 1));
}

#[tokio::test]
async fn helper_gets_none_of_the_windows_requests_and_the_window_no_tool() {
    let bench = bench("rol");
    bench.save(bench.turned_on()).await.expect("saved");
    let settings = [
        Request::GetVaultSettings,
        Request::SetVaultSettings {
            settings: bench.turned_on(),
        },
    ];

    for request in about_notes().into_iter().chain(settings) {
        let text = format!("{request:?}");
        let refusal = bench
            .service
            .call(Role::Broker, request)
            .await
            .expect_err("the helper is refused");
        assert_eq!(refusal.code, ErrorCode::Forbidden, "{text}");
    }
    let tool = Request::UseVault {
        key: String::new(),
        tool: VaultTool::Read,
        input: serde_json::json!({ "path": "a.md" }),
    };
    assert_eq!(bench.ask(tool).await, Err(ErrorCode::Forbidden));
}

#[tokio::test]
async fn obsidian_vault_is_looked_over_then_carried_in_and_back_out() {
    let bench = bench("obsidian");
    bench.save(bench.turned_on()).await.expect("it is on");
    let (obsidian, empty) = (bench.dir.join("Obsidian"), bench.dir.join("Boş"));
    fs::create_dir_all(obsidian.join("Günlük")).expect("the folders are made");
    fs::create_dir(&empty).expect("the folder is made");
    fs::write(obsidian.join("Günlük/bugün.md"), "[[plan]]").expect("the note is written");
    fs::write(obsidian.join("resim.png"), [1, 2, 3]).expect("the picture is written");
    let ask = async |way, folder: &Path, looking: bool| {
        let folder = folder.display().to_string();
        let request = if looking {
            Request::LookOverVaultCarry { way, folder }
        } else {
            Request::CarryVault { way, folder }
        };
        match bench.ask(request).await {
            Ok(ResponseBody::VaultCarry { carry }) => carry,
            other => panic!("expected what is carried, got {other:?}"),
        }
    };

    let seen = ask(VaultWay::In, &obsidian, true).await;
    assert!(!bench.folder().join("resim.png").exists());
    let done = ask(VaultWay::In, &obsidian, false).await;
    assert_eq!((done.folders, done.notes, done.attachments), (1, 1, 1));
    assert_eq!(seen, done);
    ask(VaultWay::Out, &empty, false).await;

    for folder in [bench.folder(), empty] {
        let note = fs::read_to_string(folder.join("Günlük/bugün.md"));
        assert_eq!(note.expect("the note is there"), "[[plan]]");
    }
}

#[tokio::test]
async fn vault_is_carried_neither_to_phoenix_own_data_nor_into_itself() {
    let bench = bench("obsidian-olmaz");
    bench.save(bench.turned_on()).await.expect("it is on");
    let home = std::env::home_dir().expect("the home folder is known");

    for folder in [
        bench.dir.join("veri"),
        bench.dir.clone(),
        bench.folder(),
        bench.dir.join("yok"),
        PathBuf::from("göreli"),
        home,
    ] {
        for way in [VaultWay::In, VaultWay::Out] {
            let folder = folder.display().to_string();
            let request = Request::CarryVault { way, folder };
            let text = format!("{request:?}");
            let answer = bench.ask(request).await;
            assert_eq!(answer, Err(ErrorCode::InvalidRequest), "{text}");
        }
    }
}

#[tokio::test]
async fn obsidian_vaults_are_those_of_its_list_that_are_there() {
    let bench = bench("obsidian-listesi");
    let (there, gone) = (bench.dir.join("Notlar"), bench.dir.join("silinmiş"));
    fs::create_dir(&there).expect("the folder is made");
    let list = bench.dir.join("obsidian.json");
    let found = async |text: &str| {
        fs::write(&list, text).expect("the list is written");
        let service = service_in(&bench.dir).with_obsidian(Some(list.clone()));
        let answer = service.call(Role::Client, Request::ListObsidianVaults);
        match answer.await {
            Ok(ResponseBody::ObsidianVaults { folders }) => folders,
            other => panic!("expected the folders, got {other:?}"),
        }
    };

    let whole = serde_json::json!({ "vaults": {
        "a": { "path": gone, "ts": 1 },
        "b": { "path": there, "ts": 2, "open": true },
        "c": { "path": "göreli" },
        "d": { "ts": 3 },
    }});
    assert_eq!(
        found(&whole.to_string()).await,
        [there.display().to_string()]
    );
    for text in ["", "[]", "{\"vaults\": 1}"] {
        assert!(found(text).await.is_empty(), "{text}");
    }
}

/// An update takes the program's folder away and puts a new one there.
#[tokio::test]
async fn notes_are_not_kept_where_an_update_would_remove_them() {
    let mut bench = bench("program");
    let program = bench.dir.join("Phoenix");
    fs::create_dir_all(program.join("vault")).expect("the folders are made");
    bench.service = service_in(&bench.dir).keeping_notes_out_of(program.clone());

    for folder in [program.clone(), program.join("vault")] {
        let settings = VaultSettings {
            folder: Some(folder.display().to_string()),
            ..bench.turned_on()
        };
        let refused = bench.save(settings).await;
        assert_eq!(refused, Err(ErrorCode::InvalidRequest), "{folder:?}");
    }
    bench
        .save(bench.turned_on())
        .await
        .expect("beside it is on");
    let folder = program.join("vault").display().to_string();
    let way = VaultWay::Out;
    let carried = bench.ask(Request::CarryVault { way, folder }).await;
    assert_eq!(carried, Err(ErrorCode::InvalidRequest));
}
