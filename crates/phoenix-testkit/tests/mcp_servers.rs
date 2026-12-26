//! The user's list of MCP servers: adding, approving, trying and importing,
//! with a stand-in for a server.

use phoenix_adapter_claude::{BrokerLink, ClaudeHistory};
use phoenix_adapter_gemini::GeminiCli;
use phoenix_core::{
    AgentLauncher, ClaudeLauncher, CliFile, CodexLauncher, Core, GeminiLauncher, KeepAwake,
    NewSession, Recorder, cli_files_in,
};
use phoenix_protocol::{
    AgentKind, EventKind, McpApproval, McpCandidateState, McpCliFile, McpCliFileState, McpEndpoint,
    McpImportPick, McpRefusal, McpReply, McpRequest, McpServer, McpServerDraft, McpTrial,
    McpVariable, McpVariableState, SESSION_VARIABLE, SecretText,
};
use phoenix_store::{DatabaseKey, KEY_LEN, MASK, SecretVault, Store, StoreError};
use phoenix_testkit::{
    cassette_path, codex_received, gemini_received, install_fake_codex, install_fake_gemini,
};
use serde_json::{Value, json};
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

const SERVER: &str = env!("CARGO_BIN_EXE_fake-mcp-server");
const VALUE: &str = "phx-gizli-deger-4711";
/// Past the moment a child the server left behind would show itself.
const CHILD_WOULD_SHOW: Duration = Duration::from_secs(5);

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

#[derive(Clone, Default)]
struct MemoryVault(Arc<Mutex<BTreeMap<String, SecretText>>>);

impl MemoryVault {
    fn values(&self) -> Vec<String> {
        let kept = self.0.lock().unwrap();
        kept.values().map(|value| value.0.clone()).collect()
    }
}

impl SecretVault for MemoryVault {
    fn load(&self, name: &str) -> Result<Option<SecretText>, StoreError> {
        Ok(self.0.lock().unwrap().get(name).cloned())
    }

    fn save(&self, name: &str, value: &SecretText) -> Result<(), StoreError> {
        self.0
            .lock()
            .unwrap()
            .insert(name.to_owned(), value.clone());
        Ok(())
    }

    fn remove(&self, name: &str) -> Result<(), StoreError> {
        self.0.lock().unwrap().remove(name);
        Ok(())
    }
}

struct Desk {
    core: Core<ClaudeLauncher>,
    vault: MemoryVault,
    dir: PathBuf,
}

fn desk(name: &str) -> Desk {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("mcp-{name}"));
    desk_in(dir, MemoryVault::default())
}

/// The same folder and vault a second time are the same data after a restart.
fn desk_in(dir: PathBuf, vault: MemoryVault) -> Desk {
    let core = core_in(&dir, cli_files_in(&dir)).keeping_values_in(vault.clone());
    Desk { core, vault, dir }
}

fn store_in(dir: &Path) -> Store {
    let key = DatabaseKey::from_bytes(&[1; KEY_LEN]).expect("valid length");
    Store::open(&dir.join("phoenix.db"), &key).expect("store opens")
}

fn core_in(dir: &Path, files: Vec<CliFile>) -> Core<ClaudeLauncher> {
    let store = store_in(dir);
    let launcher = ClaudeLauncher {
        broker: BrokerLink {
            program: PathBuf::from("kullanilmaz"),
            environment: Vec::new(),
        },
        model: None,
        load_user_settings: false,
        instructions_folder: PathBuf::from("kullanilmaz"),
        history: ClaudeHistory::new(PathBuf::from("kullanilmaz")),
        newer: phoenix_adapter_claude::NewerModels::default(),
    };
    Core::new(launcher, Recorder::new(store), NoSleepControl).importing_from(files)
}

/// Starts a session of `agent` with a program that needs a value, an open
/// address and one that needs a header, all switched on.
async fn start_with_servers<L: AgentLauncher>(dir: &Path, launcher: L, agent: AgentKind) {
    let core = Core::new(launcher, Recorder::new(store_in(dir)), NoSleepControl)
        .keeping_values_in(MemoryVault::default());
    let address = |url: &str| McpEndpoint::Address {
        url: url.to_owned(),
    };
    for draft in [
        draft(
            "db",
            command(SERVER, &["ok"]),
            &[("DB_SIFRESI", Some(VALUE))],
        ),
        draft("acik", address("https://ornek.test/mcp"), &[]),
        draft(
            "kapali",
            address("https://ornek.test/x"),
            &[("X-Anahtar", Some(VALUE))],
        ),
    ] {
        let mcp = core.mcp();
        let reply = mcp.answer(McpRequest::Save { id: None, draft }).await;
        let Ok(McpReply::Servers { servers }) = reply else {
            panic!("{reply:?}");
        };
        let added = servers.last().expect("it was added");
        mcp.answer(switch_on(added)).await.expect("the store works");
    }
    let mut events = core.subscribe();
    core.start_session(NewSession {
        agent,
        cwd: dir.to_owned(),
        prompt: "merhaba".to_owned(),
        model: None,
        definition_id: None,
    })
    .await
    .expect("the stand-in is driven");
    let started = async {
        loop {
            let event = events.recv().await.expect("event stream is open");
            if matches!(event.kind, EventKind::SessionStarted { .. }) {
                break;
            }
        }
    };
    tokio::time::timeout(CHILD_WOULD_SHOW, started)
        .await
        .expect("it starts in time");
    core.stop_all_sessions().await;
}

fn helper() -> BrokerLink {
    BrokerLink {
        program: PathBuf::from("yardimci"),
        environment: vec![("ADRES".to_owned(), "1".to_owned())],
    }
}

/// No CLI is told a value, not even over its input: not of the program's
/// variable, and so the one with a header is not given at all.
#[tokio::test]
async fn codex_is_given_the_servers_through_the_helper_and_told_no_value() {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), "mcp-codexe");
    let cassette = cassette_path("codex-0.179.0/onay-ret.jsonl");
    let program = Path::new(env!("CARGO_BIN_EXE_fake-codex"));
    let launcher = CodexLauncher {
        program: Some(install_fake_codex(program, &dir, &cassette, None)),
        broker: helper(),
    };

    start_with_servers(&dir, launcher, AgentKind::Codex).await;

    let sent = codex_received(&dir);
    let thread = sent
        .iter()
        .find(|message| message["method"] == "thread/start")
        .expect("a thread is started");
    let servers = &thread["params"]["config"]["mcp_servers"];
    let names: Vec<&String> = servers.as_object().expect("servers").keys().collect();
    assert_eq!(names, ["acik", "db"]);
    assert_eq!(servers["db"]["command"], "yardimci");
    assert_eq!(servers["db"]["args"], json!(["server", "db"]));
    let told: Vec<&String> = servers["db"]["env"]
        .as_object()
        .expect("variables")
        .keys()
        .collect();
    assert_eq!(told, ["ADRES", SESSION_VARIABLE]);
    assert!(!json!(sent).to_string().contains(VALUE));
}

#[tokio::test]
async fn gemini_is_given_the_servers_through_the_helper_and_told_no_value() {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), "mcp-geminiye");
    let cassette = cassette_path("agy-1.6.3/izin-ret.jsonl");
    let program = Path::new(env!("CARGO_BIN_EXE_fake-gemini"));
    let launcher = GeminiLauncher {
        cli: Some(GeminiCli::at(install_fake_gemini(program, &dir, &cassette))),
        policy_folder: dir.join("kapali"),
        broker: helper(),
    };

    start_with_servers(&dir, launcher, AgentKind::Gemini).await;

    let sent = gemini_received(&dir);
    let opened = sent
        .iter()
        .find(|message| message["method"] == "session/new")
        .expect("a session opens");
    let servers = opened["params"]["mcpServers"].as_array().expect("servers");
    let names: Vec<&str> = servers
        .iter()
        .filter_map(|it| it["name"].as_str())
        .collect();
    assert_eq!(names, ["phoenix", "db", "acik"]);
    assert_eq!(
        servers[1],
        json!({
            "name": "db", "command": "yardimci", "args": ["server", "db"],
            "env": [
                { "name": "ADRES", "value": "1" },
                { "name": SESSION_VARIABLE, "value": servers[1]["env"][1]["value"] },
            ],
        })
    );
    assert_eq!(
        servers[2],
        json!({ "type": "http", "name": "acik", "url": "https://ornek.test/mcp", "headers": [] })
    );
    assert!(!json!(sent).to_string().contains(VALUE));
}

fn command(command: &str, args: &[&str]) -> McpEndpoint {
    McpEndpoint::Command {
        command: command.to_owned(),
        args: args.iter().map(|arg| (*arg).to_owned()).collect(),
    }
}

fn draft(name: &str, endpoint: McpEndpoint, variables: &[(&str, Option<&str>)]) -> McpServerDraft {
    McpServerDraft {
        name: name.to_owned(),
        endpoint,
        variables: variables
            .iter()
            .map(|(name, value)| McpVariable {
                name: (*name).to_owned(),
                value: value.map(|value| SecretText(value.to_owned())),
            })
            .collect(),
    }
}

impl Desk {
    async fn ask(&self, request: McpRequest) -> McpReply {
        self.core
            .mcp()
            .answer(request)
            .await
            .expect("the store works")
    }

    async fn servers(&self, request: McpRequest) -> Vec<McpServer> {
        match self.ask(request).await {
            McpReply::Servers { servers } => servers,
            other => panic!("unexpected reply: {other:?}"),
        }
    }

    async fn refusal(&self, request: McpRequest) -> McpRefusal {
        match self.ask(request).await {
            McpReply::Refused { refusal } => refusal,
            other => panic!("unexpected reply: {other:?}"),
        }
    }

    /// Saves `draft` over the server `id`, or as a new one, and gives it back.
    async fn save(&self, id: Option<&str>, draft: McpServerDraft) -> McpServer {
        let name = draft.name.clone();
        let id = id.map(str::to_owned);
        self.servers(McpRequest::Save { id, draft })
            .await
            .into_iter()
            .find(|server| server.name == name)
            .expect("the server is in the list")
    }

    async fn files(&self) -> Vec<McpCliFile> {
        match self.ask(McpRequest::ReadCliFiles).await {
            McpReply::CliFiles { files } => files,
            other => panic!("unexpected reply: {other:?}"),
        }
    }

    fn log(&self) -> PathBuf {
        self.dir.join("sunucu.jsonl")
    }

    fn logged(&self) -> Vec<Value> {
        fs::read_to_string(self.log())
            .unwrap_or_default()
            .lines()
            .map(|line| serde_json::from_str(line).expect("the log is JSON lines"))
            .collect()
    }

    async fn try_mode(&self, mode: &str) -> McpTrial {
        let log = self.log().display().to_string();
        let server = self
            .save(None, draft(mode, command(SERVER, &[mode, &log]), &[]))
            .await;
        self.try_server(&server).await
    }

    async fn try_server(&self, server: &McpServer) -> McpTrial {
        match self.ask(try_it(server)).await {
            McpReply::Tried { trial } => trial,
            other => panic!("unexpected reply: {other:?}"),
        }
    }
}

fn switch_on(server: &McpServer) -> McpRequest {
    McpRequest::SwitchOn {
        id: server.id.clone(),
        fingerprint: server.fingerprint.clone(),
    }
}

fn try_it(server: &McpServer) -> McpRequest {
    McpRequest::Try {
        id: server.id.clone(),
        fingerprint: server.fingerprint.clone(),
    }
}

#[tokio::test]
async fn new_installation_has_no_server_and_added_ones_come_switched_off() {
    let desk = desk("yeni");
    assert_eq!(desk.servers(McpRequest::List).await, []);

    let log = desk.log().display().to_string();
    let endpoint = command(SERVER, &["ok", &log]);
    let added = desk
        .save(
            None,
            draft("db", endpoint.clone(), &[("PAROLA", Some("x"))]),
        )
        .await;

    assert!(!added.enabled);
    assert_eq!(added.approval, McpApproval::Never);
    assert_eq!(added.last_trial, None);
    assert_eq!(added.endpoint, endpoint);
    assert_eq!(
        added.variables,
        [McpVariableState {
            name: "PAROLA".to_owned(),
            has_value: true
        }]
    );
    assert_eq!(desk.core.mcp().switched_on(), 0);
    assert_eq!(desk.logged(), Vec::<Value>::new(), "nothing was started");
}

#[tokio::test]
async fn yes_holds_for_what_was_seen_and_falls_when_that_changes() {
    let desk = desk("onay");
    let first = draft("db", command("db", &["--oku"]), &[("PAROLA", Some("bir"))]);
    let server = desk.save(None, first.clone()).await;
    let id = Some(server.id.as_str());
    let on = desk.servers(switch_on(&server)).await;
    assert!(on[0].enabled && on[0].approval == McpApproval::Approved);

    // Another value or name runs nothing else.
    let renamed = draft(
        "db-2",
        command("db", &["--oku"]),
        &[("PAROLA", Some("iki"))],
    );
    let renamed = desk.save(id, renamed).await;
    assert!(renamed.enabled);
    assert_eq!(desk.vault.values(), ["iki"]);

    for changed in [
        draft("db", command("db2", &["--oku"]), &[("PAROLA", None)]),
        draft("db", command("db", &["--yaz"]), &[("PAROLA", None)]),
        draft("db", command("db", &["--oku", ""]), &[("PAROLA", None)]),
        draft("db", command("db", &["--oku"]), &[("PAROLA2", Some("1"))]),
        draft("db", command("db", &["--oku"]), &[]),
    ] {
        let restored = desk.save(id, first.clone()).await;
        desk.servers(switch_on(&restored)).await;
        let now = desk.save(id, changed.clone()).await;

        assert!(!now.enabled, "{changed:?}");
        assert_eq!(now.approval, McpApproval::Changed, "{changed:?}");
        assert_eq!(desk.core.mcp().switched_on(), 0);
        assert_eq!(
            desk.refusal(switch_on(&server)).await,
            McpRefusal::NotWhatWasSeen
        );
    }
}

#[tokio::test]
async fn arguments_are_told_apart_however_they_are_split() {
    let desk = desk("bolunen");
    let one = desk
        .save(None, draft("bir", command("db", &["a b"]), &[]))
        .await;
    let two = desk
        .save(None, draft("iki", command("db", &["a", "b"]), &[]))
        .await;

    assert_ne!(one.fingerprint, two.fingerprint);
}

#[tokio::test]
async fn servers_and_yeses_outlive_a_restart() {
    let first = desk("yeniden");
    let server = first
        .save(
            None,
            draft("db", command("db", &["--x"]), &[("A", Some("1"))]),
        )
        .await;
    first.servers(switch_on(&server)).await;
    let before = first.servers(McpRequest::List).await;
    let (dir, vault) = (first.dir.clone(), first.vault.clone());
    drop(first);

    let second = desk_in(dir, vault);

    assert_eq!(second.servers(McpRequest::List).await, before);
    assert_eq!(second.core.mcp().switched_on(), 1);
}

#[tokio::test]
async fn server_that_cannot_be_read_takes_no_other_with_it_and_is_not_lost() {
    let desk = desk("okunmaz");
    desk.save(None, draft("db", command("db", &[]), &[])).await;
    let store = store_in(&desk.dir);
    let saved = store.setting("mcp_servers").expect("readable");
    let mut saved: Value = serde_json::from_str(&saved.expect("saved")).expect("JSON");
    let servers = saved["servers"].as_array_mut().expect("a list");
    servers.push(json!({ "id": "x", "name": "yeni tur" }));
    let saved = saved.to_string();
    store.set_setting("mcp_servers", &saved).expect("saved");

    let again = desk_in(desk.dir.clone(), desk.vault.clone());

    let servers = again.servers(McpRequest::List).await;
    assert_eq!(servers.len(), 1);
    let id = servers[0].id.clone();
    again.servers(McpRequest::Remove { id }).await;
    let beside = store.setting("mcp_servers_unreadable_1");
    assert_eq!(beside.expect("readable"), Some(saved));
}

/// Whatever the record says of a server: without a yes to what it is now, it
/// is off.
#[tokio::test]
async fn server_recorded_as_on_without_a_yes_is_off() {
    const SETTING: &str = "mcp_servers";
    let first = desk("onaysiz-kayit");
    let server = first
        .save(None, draft("db", command("db", &["--oku"]), &[]))
        .await;
    first.servers(switch_on(&server)).await;
    let (dir, vault) = (first.dir.clone(), first.vault.clone());
    drop(first);
    let recorded = store_in(&dir).setting(SETTING).expect("it is read");
    let recorded = recorded.expect("the servers are recorded");
    let recorded: Value = serde_json::from_str(&recorded).expect("it is JSON");

    let mut another_command = recorded.clone();
    another_command["servers"][0]["endpoint"]["args"] = json!(["--yaz"]);
    // The yes of a version that gave the servers to Claude alone.
    let mut for_claude_alone = recorded.clone();
    let id = server.id.as_str();
    let seen = json!([recorded["servers"][0]["endpoint"], []]);
    for_claude_alone["approved"][id] = json!(seen.to_string());
    let mut no_yes = recorded;
    no_yes["approved"] = json!({});
    for (changed, approval) in [
        (another_command, McpApproval::Changed),
        (for_claude_alone, McpApproval::Changed),
        (no_yes, McpApproval::Never),
    ] {
        store_in(&dir)
            .set_setting(SETTING, &changed.to_string())
            .expect("it is written");
        let again = desk_in(dir.clone(), vault.clone());

        let listed = again.servers(McpRequest::List).await;
        assert_eq!((listed[0].enabled, listed[0].approval), (false, approval));
        assert_eq!(again.core.mcp().switched_on(), 0);
    }
}

#[tokio::test]
async fn server_without_a_value_it_needs_is_not_switched_on() {
    let desk = desk("degersiz");
    let server = desk
        .save(None, draft("db", command("db", &[]), &[("PAROLA", None)]))
        .await;

    let missing = McpRefusal::ValueMissing {
        name: "PAROLA".to_owned(),
    };
    assert_eq!(desk.refusal(switch_on(&server)).await, missing);
    assert_eq!(desk.refusal(try_it(&server)).await, missing);
    let gone = McpRequest::SwitchOff {
        id: "yok".to_owned(),
    };
    assert_eq!(desk.refusal(gone).await, McpRefusal::Unknown);
}

#[tokio::test]
async fn value_that_cannot_be_kept_safely_is_kept_nowhere() {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), "mcp-kasasiz");
    let core = core_in(&dir, Vec::new());
    let draft = draft("db", command("db", &[]), &[("PAROLA", Some(VALUE))]);

    let reply = core.mcp().answer(McpRequest::Save { id: None, draft });

    assert_eq!(
        reply.await.expect("the store works"),
        McpReply::Refused {
            refusal: McpRefusal::VaultFailed
        }
    );
    assert_eq!(core.mcp().list(), []);
}

#[tokio::test]
async fn trial_shows_the_tools_as_clean_text_and_leaves_nothing_running() {
    let desk = desk("deneme");
    let log = desk.log().display().to_string();
    let endpoint = command(SERVER, &["ok-with-child", &log, "a b", "${HOME}"]);
    let server = desk
        .save(None, draft("db", endpoint, &[("PAROLA", Some(VALUE))]))
        .await;

    let trial = desk.try_server(&server).await;

    let McpTrial::Answered { tools, more } = &trial else {
        panic!("the server answers: {trial:?}");
    };
    let shown: Vec<_> = tools
        .iter()
        .map(|tool| (tool.name.as_str(), tool.description.as_str()))
        .collect();
    assert_eq!(
        shown,
        [("oku", "Kayıtları okur. <img src=x>"), ("yaz", MASK)]
    );
    assert!(!more);
    let started = &desk.logged()[0];
    assert_eq!(started["values"], json!({ "PAROLA": VALUE }));
    assert_eq!(started["started"][2], "a b");
    assert_eq!(started["started"][3], "${HOME}");

    tokio::time::sleep(CHILD_WOULD_SHOW).await;
    assert_eq!(desk.logged().len(), 1, "its child was stopped with it");
    let after = &desk.servers(McpRequest::List).await[0];
    assert_eq!(after.last_trial.and_then(|mark| mark.tools), Some(2));
    // Trying is no yes.
    assert!(!after.enabled && after.approval == McpApproval::Never);
}

#[tokio::test]
async fn trial_tells_how_a_server_failed() {
    let desk = desk("bozuk");

    assert_eq!(
        desk.try_mode("exits").await,
        McpTrial::Ended { code: Some(3) }
    );
    assert_eq!(desk.try_mode("nonsense").await, McpTrial::NotUnderstood);
    assert_eq!(desk.try_mode("floods").await, McpTrial::TooMuchOutput);
    assert!(matches!(
        desk.try_mode("talks").await,
        McpTrial::Answered { .. }
    ));
    let missing = command("phoenix-boyle-bir-program-yok", &[]);
    let missing = desk.save(None, draft("yok", missing, &[])).await;
    assert_eq!(desk.try_server(&missing).await, McpTrial::ProgramNotFound);
    let marked = desk.servers(McpRequest::List).await;
    let mark = marked.last().and_then(|server| server.last_trial);
    assert_eq!(mark.map(|mark| mark.tools), Some(None));

    let remote = McpEndpoint::Address {
        url: "http://127.0.0.1:9/mcp".to_owned(),
    };
    let remote = desk.save(None, draft("uzak", remote, &[])).await;
    assert_eq!(desk.try_server(&remote).await, McpTrial::AddressNotTried);
}

#[tokio::test]
#[ignore = "waits for the whole time limit of a trial, a minute"]
async fn server_that_never_answers_is_stopped_with_its_child() {
    let desk = desk("susan");
    let started = Instant::now();

    let trial = desk.try_mode("silent").await;

    assert_eq!(trial, McpTrial::TimedOut);
    assert!(started.elapsed() < Duration::from_secs(70));
}

/// The window that asked is gone, and with it whoever waited for the answer.
#[tokio::test]
async fn trial_given_up_in_the_middle_leaves_nothing_running() {
    let desk = desk("birakilan");

    // Given up once the server is there, however long a busy computer takes.
    let has_started = async {
        while desk.logged().is_empty() {
            tokio::time::sleep(Duration::from_millis(20)).await;
        }
    };
    tokio::select! {
        trial = desk.try_mode("silent") => panic!("it still waited for the server: {trial:?}"),
        () = has_started => {}
    }
    tokio::time::sleep(CHILD_WOULD_SHOW).await;
    assert_eq!(desk.logged().len(), 1, "its child was stopped with it");
}

#[tokio::test]
async fn trial_of_something_else_than_the_user_saw_starts_nothing() {
    let desk = desk("eski-gorus");
    let log = desk.log().display().to_string();
    let old = desk
        .save(None, draft("db", command(SERVER, &["ok", &log]), &[]))
        .await;
    let new = draft("db", command(SERVER, &["ok", &log, "--yeni"]), &[]);
    desk.save(Some(&old.id), new).await;

    assert_eq!(desk.refusal(try_it(&old)).await, McpRefusal::NotWhatWasSeen);
    assert_eq!(desk.logged(), Vec::<Value>::new());
}

fn write_cli_files(dir: &Path) {
    let claude = json!({
        "oauthAccount": { "emailAddress": "kimse@ornek.invalid" },
        "mcpServers": {
            "log": { "type": "stdio", "command": "python", "args": ["-m", "log"],
                     "env": { "ANAHTAR": VALUE, "YOL": "${HOME}/x" } },
            "uzak": { "type": "http", "url": "https://ornek.test/mcp",
                      "headers": { "Authorization": "Bearer y" } },
            "acik": { "type": "http", "url": "http://ornek.test/mcp" },
            "sirli": { "command": "db", "args": ["--password", "cok-gizli-parola"] },
            "acilan": { "command": "${HOME}/db" },
            "akis": { "type": "sse", "url": "https://ornek.test/sse" },
        },
    });
    fs::write(dir.join(".claude.json"), claude.to_string()).expect("the file is written");
    fs::create_dir_all(dir.join(".codex")).expect("the folder is made");
    fs::write(
        dir.join(".codex").join("config.toml"),
        "[mcp_servers.sema]\ncommand = 'uv'\nargs = ['run', 'sema']\n",
    )
    .expect("the file is written");
}

#[tokio::test]
async fn import_shows_where_it_read_and_what_can_come_without_any_value() {
    let desk = desk("okunan");
    write_cli_files(&desk.dir);
    desk.save(None, draft("sema", command("baska", &[]), &[]))
        .await;

    let files = desk.files().await;

    let paths: Vec<PathBuf> = files.iter().map(|file| PathBuf::from(&file.path)).collect();
    assert_eq!(
        paths,
        [
            desk.dir.join(".claude.json"),
            desk.dir.join(".codex").join("config.toml")
        ]
    );
    let states: BTreeMap<&str, &McpCandidateState> = files
        .iter()
        .flat_map(|file| &file.servers)
        .map(|server| (server.name.as_str(), &server.state))
        .collect();
    let refused = |refusal| McpCandidateState::Refused { refusal };
    assert_eq!(
        states,
        BTreeMap::from([
            ("log", &McpCandidateState::Offered),
            ("uzak", &McpCandidateState::Offered),
            ("acik", &refused(McpRefusal::AddressNotAllowed)),
            ("sirli", &refused(McpRefusal::SecretInText)),
            ("acilan", &McpCandidateState::NotUnderstood),
            ("akis", &McpCandidateState::NotUnderstood),
            ("sema", &McpCandidateState::AlreadyAdded),
        ])
    );
    let shown = serde_json::to_string(&files).expect("it serialises");
    for hidden in [VALUE, "Bearer y", "cok-gizli-parola", "kimse@"] {
        assert!(!shown.contains(hidden), "{hidden}");
    }
}

#[tokio::test]
async fn imported_server_comes_switched_off_with_its_values_and_changes_no_file() {
    let desk = desk("alinan");
    write_cli_files(&desk.dir);
    let before = fs::read(desk.dir.join(".claude.json")).expect("the file is there");
    let files = desk.files().await;
    let pick = |name: &str| {
        let file = &files[0];
        let server = file.servers.iter().find(|server| server.name == name);
        McpImportPick {
            agent: file.agent,
            name: name.to_owned(),
            fingerprint: server.expect("it is offered").fingerprint.clone(),
        }
    };

    let picks = vec![pick("log"), pick("uzak")];
    let servers = desk.servers(McpRequest::Import { picks }).await;

    assert_eq!(servers.len(), 2);
    assert!(
        servers
            .iter()
            .all(|server| !server.enabled && server.approval == McpApproval::Never)
    );
    let of_log = servers.iter().find(|server| server.name == "log");
    // What only points at the environment is asked from the user.
    assert_eq!(
        of_log.expect("it came").variables,
        [("ANAHTAR", true), ("YOL", false)].map(|(name, has_value)| McpVariableState {
            name: name.to_owned(),
            has_value,
        })
    );
    let mut kept = desk.vault.values();
    kept.sort();
    assert_eq!(kept, ["Bearer y", VALUE]);
    let after = fs::read(desk.dir.join(".claude.json")).expect("the file is there");
    assert_eq!(after, before);
}

#[tokio::test]
async fn import_takes_only_what_the_user_saw() {
    let desk = desk("degisen-dosya");
    write_cli_files(&desk.dir);
    let files = desk.files().await;
    let seen = &files[1].servers[0];
    let pick = |agent, fingerprint: &str| McpImportPick {
        agent,
        name: seen.name.clone(),
        fingerprint: fingerprint.to_owned(),
    };
    fs::write(
        desk.dir.join(".codex").join("config.toml"),
        "[mcp_servers.sema]\ncommand = 'kotu'\nargs = ['run', 'sema']\n",
    )
    .expect("the file is changed");

    for pick in [
        pick(AgentKind::Codex, &seen.fingerprint),
        pick(AgentKind::Codex, ""),
        pick(AgentKind::Local, &seen.fingerprint),
    ] {
        let import = McpRequest::Import { picks: vec![pick] };
        assert_eq!(desk.refusal(import).await, McpRefusal::NotWhatWasSeen);
    }
    assert_eq!(desk.servers(McpRequest::List).await, []);
}

#[tokio::test]
async fn missing_or_broken_file_is_told_without_what_stood_in_it() {
    let desk = desk("bozuk-dosya");
    fs::write(
        desk.dir.join(".claude.json"),
        format!("{{\"a\": \"{VALUE}\""),
    )
    .expect("the file is written");

    let files = desk.files().await;

    let states: Vec<_> = files.iter().map(|file| file.state).collect();
    assert_eq!(
        states,
        [McpCliFileState::Unreadable, McpCliFileState::Missing]
    );
    assert!(!serde_json::to_string(&files).unwrap().contains(VALUE));
}
