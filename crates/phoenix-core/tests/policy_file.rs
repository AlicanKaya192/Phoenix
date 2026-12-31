//! What the policy file locks stays locked: by a request, a store that is
//! open already, a restored backup, an answer on a card, a kept answer, a
//! rule that allows and an agent's definition. And no agent of a provider it
//! shuts out works.

use phoenix_core::{
    AgentApproval, AgentLauncher, AgentOutput, AgentSession, Answer, BrokerAnswer, Core, CoreError,
    DoorError, KeepAwake, LaunchRequest, ModelsError, NewSession, Recorder, finish_restore,
};
use phoenix_protocol::{
    AgentDefinition, AgentKind, AgentModel, AgentPermissions, AgentReport, AgentState,
    BackupOpening, BackupRestore, BackupWrite, CodexAccess, CodexApproval, CodexWriteScope,
    CommandRuleConfig, ComputerUse, Decision, DecisionSource, Delivery, EndReason, Event,
    EventKind, FileMode, McpEndpoint, McpRefusal, McpReply, McpRequest, McpServer, McpServerDraft,
    PermissionConfig, PolicyProblem, PolicyState, QuotaWindow, RuleDecision, SavedRule, ShellMode,
    VaultSettings, VaultTool, WorkspaceSettings,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenix_testkit::fresh_dir;
use serde_json::{Value, json};
use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tokio::sync::{broadcast, mpsc};
use tokio::task::JoinHandle;

const STEP_TIMEOUT: Duration = Duration::from_secs(10);
const HOUR_MS: u64 = 60 * 60 * 1000;
const SERVER_TOOL: &str = "mcp__disk__yaz";

/// What the scripted agents and their CLIs were asked.
#[derive(Default)]
struct Stage {
    launches: Mutex<Vec<LaunchRequest>>,
    heard: Mutex<Vec<String>>,
    feeds: Mutex<Vec<(String, mpsc::UnboundedSender<AgentOutput>)>>,
    quotas_asked: Mutex<Vec<AgentKind>>,
    models_asked: Mutex<Vec<AgentKind>>,
    questions: Mutex<u32>,
}

struct Scripted(Arc<Stage>);

struct ScriptedAgent {
    stage: Arc<Stage>,
    outputs: mpsc::UnboundedReceiver<AgentOutput>,
}

impl AgentLauncher for Scripted {
    type Session = ScriptedAgent;

    async fn status(&self) -> Vec<AgentReport> {
        [AgentKind::Claude, AgentKind::Codex]
            .map(|agent| AgentReport {
                agent,
                state: AgentState::Ready,
                version: None,
                pays_by_use: None,
            })
            .into()
    }

    async fn models(&self, agent: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        self.0.models_asked.lock().unwrap().push(agent);
        Ok(Vec::new())
    }

    async fn usage(&self, agents: &[AgentKind], _: i32) -> Vec<(AgentKind, Vec<QuotaWindow>)> {
        self.0.quotas_asked.lock().unwrap().extend(agents);
        Vec::new()
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<ScriptedAgent, AgentState> {
        let (feed, outputs) = mpsc::unbounded_channel();
        self.0.launches.lock().unwrap().push(request.clone());
        let way = (request.session_id.clone(), feed);
        self.0.feeds.lock().unwrap().push(way);
        Ok(ScriptedAgent {
            stage: Arc::clone(&self.0),
            outputs,
        })
    }

    async fn answer(&self, _: AgentKind, _: &str, _: &str) -> Option<Answer> {
        *self.0.questions.lock().unwrap() += 1;
        None
    }
}

impl AgentSession for ScriptedAgent {
    async fn send_user_message(&mut self, text: &str) -> Result<(), String> {
        self.stage.heard.lock().unwrap().push(text.to_owned());
        Ok(())
    }

    async fn next_output(&mut self) -> Option<AgentOutput> {
        self.outputs.recv().await
    }

    async fn stop(&mut self) {
        self.outputs.close();
    }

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

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _: bool) {}
}

struct Rig {
    core: Arc<Core<Scripted>>,
    stage: Arc<Stage>,
    events: broadcast::Receiver<Event>,
    dir: PathBuf,
}

fn key() -> DatabaseKey {
    DatabaseKey::from_bytes(&[8; KEY_LEN]).expect("valid length")
}

fn store_in(dir: &Path) -> Store {
    Store::open(&dir.join("veri").join("phoenix.db"), &key()).expect("store opens")
}

/// A folder for the data, one for the policy file, and one to work in.
fn folders(name: &str) -> PathBuf {
    let dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("politika-{name}"));
    for folder in ["veri", "yonetici", "proje", "gecici", "notlar", "yedek"] {
        fs::create_dir(dir.join(folder)).expect("made");
    }
    dir
}

fn policy_path(dir: &Path) -> PathBuf {
    dir.join("yonetici").join("policy.json")
}

/// Writes the policy; `keys` stand after the version.
fn write_policy(dir: &Path, keys: &Value) {
    let mut policy = keys.clone();
    policy["version"] = json!(1);
    fs::write(policy_path(dir), policy.to_string()).expect("written");
}

/// The core on what is in `dir`; a second call is the same after a restart.
fn open(dir: &Path) -> Rig {
    let stage = Arc::new(Stage::default());
    let core = Core::new(
        Scripted(Arc::clone(&stage)),
        Recorder::new(store_in(dir)),
        NoSleepControl,
    )
    .protecting(vec![dir.join("veri")])
    .held_to_policy(Some(policy_path(dir)))
    .making_scratch_folders_in(dir.join("gecici"));
    Rig {
        events: core.subscribe(),
        core: Arc::new(core),
        stage,
        dir: dir.to_owned(),
    }
}

fn rule(pattern: &str, decision: RuleDecision) -> CommandRuleConfig {
    CommandRuleConfig {
        pattern: pattern.to_owned(),
        decision,
    }
}

/// As open as the user can make it.
fn loose_permissions() -> PermissionConfig {
    PermissionConfig {
        shell_mode: ShellMode::NeverAsk,
        file_mode: FileMode::FreeInProject,
        rules: vec![
            rule("npm *", RuleDecision::Allow),
            rule("git push *", RuleDecision::Deny),
        ],
        codex: CodexAccess {
            approval: CodexApproval::Never,
            write_scope: CodexWriteScope::Everywhere,
        },
        codex_warning_hidden: false,
        saved_rules_on: true,
        computer: ComputerUse::AskRiskyOnly,
        secret_files_unasked: false,
        spoken_harm_unasked: false,
        spoken_search_unasked: false,
        opened: BTreeSet::new(),
    }
}

fn loose_vault(dir: &Path) -> VaultSettings {
    VaultSettings {
        on: true,
        folder: Some(dir.join("notlar").display().to_string()),
        agents_read: true,
        shell_agents_read: true,
        agents_write: true,
        ..VaultSettings::default()
    }
}

const LOOSE_WORKSPACE: WorkspaceSettings = WorkspaceSettings {
    worktree_per_session: false,
    skill_suggestions_on: false,
};

fn everything() -> AgentDefinition {
    AgentDefinition {
        runs_on: None,
        effort: None,
        character: None,
        id: "her-sey".to_owned(),
        name: "Her şeyi yapan".to_owned(),
        role: String::new(),
        role_id: None,
        permissions: AgentPermissions::ALL,
    }
}

/// Opens everything the user can, as they would.
async fn loosen(rig: &Rig) {
    let core = &rig.core;
    core.save_permission_config(loose_permissions())
        .await
        .expect("saved");
    core.save_workspace_settings(LOOSE_WORKSPACE)
        .expect("saved");
    core.vault()
        .save(loose_vault(&rig.dir), &core.own_folders())
        .expect("saved");
    core.save_agent_definitions(vec![everything()])
        .await
        .expect("saved");
    let server = rig.add_server().await;
    let on = rig.switch_on(&server).await;
    assert!(matches!(on, McpReply::Servers { .. }), "{on:?}");
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .expect("past 1970");
    let kept = [SavedRule {
        id: "k-1".to_owned(),
        project: rig.dir.join("proje").display().to_string(),
        tool: "Bash".to_owned(),
        pattern: "pytest *".to_owned(),
        expires_at_ms: u64::try_from(now.as_millis()).expect("fits") + HOUR_MS,
    }];
    store_in(&rig.dir)
        .set_setting("saved_rules", &json!(kept).to_string())
        .expect("written");
}

/// A core that was opened as far as it goes before the policy came.
async fn loosened_then(name: &str, keys: Value) -> Rig {
    let dir = folders(name);
    loosen(&open(&dir)).await;
    write_policy(&dir, &keys);
    open(&dir)
}

fn refused<T: std::fmt::Debug>(result: Result<T, CoreError>) {
    assert!(
        matches!(result, Err(CoreError::LockedByPolicy)),
        "{result:?}"
    );
}

impl Rig {
    fn project(&self) -> PathBuf {
        self.dir.join("proje")
    }

    fn new_session(&self, agent: AgentKind, definition_id: Option<&str>) -> NewSession {
        NewSession {
            agent,
            cwd: self.project(),
            prompt: "ilk".to_owned(),
            model: None,
            definition_id: definition_id.map(str::to_owned),
        }
    }

    async fn started_as(&mut self, agent: AgentKind, definition_id: Option<&str>) -> String {
        let new = self.new_session(agent, definition_id);
        let session = self.core.start_session(new).await.expect("it starts");
        self.feed(
            &session,
            EventKind::SessionStarted {
                agent,
                agent_session_id: Some(format!("ajan-{session}")),
                model: None,
                cli_version: None,
                cwd: self.project().display().to_string(),
            },
        );
        self.until(&session, |kind| {
            matches!(kind, EventKind::SessionStarted { .. })
        })
        .await;
        session
    }

    async fn started(&mut self, agent: AgentKind) -> String {
        self.started_as(agent, None).await
    }

    fn feed(&self, session: &str, kind: EventKind) {
        self.output(session, AgentOutput::Event(kind));
    }

    fn output(&self, session: &str, output: AgentOutput) {
        let feeds = self.stage.feeds.lock().unwrap();
        let (_, feed) = feeds
            .iter()
            .rfind(|(id, _)| id == session)
            .expect("its agent was started");
        feed.send(output).expect("the agent runs");
    }

    async fn until(&mut self, session: &str, expected: impl Fn(&EventKind) -> bool) -> EventKind {
        loop {
            let event = tokio::time::timeout(STEP_TIMEOUT, self.events.recv())
                .await
                .expect("an event arrives in time")
                .expect("the stream is open");
            if event.session_id == session && expected(&event.kind) {
                return event.kind;
            }
        }
    }

    /// Answers a session and ends its turn.
    async fn reply(&mut self, session: &str) {
        self.feed(
            session,
            EventKind::AssistantText {
                text: "cevap".to_owned(),
            },
        );
        self.feed(
            session,
            EventKind::TurnFinished {
                is_error: false,
                context: None,
            },
        );
        self.until(session, |kind| {
            matches!(kind, EventKind::TurnFinished { .. })
        })
        .await;
    }

    fn call(&self, session: &str, tool: &str, input: Value) -> JoinHandle<BrokerAnswer> {
        let (core, tool) = (Arc::clone(&self.core), tool.to_owned());
        let agent_session = format!("ajan-{session}");
        tokio::spawn(async move {
            core.ask_permission(Some(&agent_session), None, &tool, &input)
                .await
        })
    }

    /// The card a call opens; `None` when it was settled without one.
    async fn card(&mut self, session: &str) -> Option<Card> {
        let asked = self
            .until(session, |kind| {
                matches!(kind, EventKind::PermissionRequested { .. })
            })
            .await;
        match asked {
            EventKind::PermissionRequested {
                request_id,
                fingerprint,
                session_scope,
                project_scope,
                ..
            } if !fingerprint.is_empty() => Some(Card {
                request_id,
                fingerprint,
                offers: session_scope.is_some() || project_scope.is_some(),
            }),
            _ => None,
        }
    }

    fn answer(&self, card: &Card, decision: Decision) {
        self.core
            .answer_permission(&card.request_id, &card.fingerprint, decision)
            .expect("the card waits");
    }

    /// Whether the user sees a card for the call, which offers nothing that
    /// would hold longer; the card is then answered with no.
    async fn is_asked(&mut self, session: &str, tool: &str, input: Value) -> bool {
        let asking = self.call(session, tool, input);
        let Some(card) = self.card(session).await else {
            asking.await.expect("it is settled");
            return false;
        };
        assert!(!card.offers, "{tool} offers what would not hold");
        self.answer(&card, Decision::Deny);
        assert!(!asking.await.expect("it is answered").allow);
        true
    }

    async fn commands_asked(&mut self, session: &str, commands: &[&str]) -> Vec<bool> {
        let mut asked = Vec::new();
        for command in commands {
            let input = json!({ "command": command });
            asked.push(self.is_asked(session, "Bash", input).await);
        }
        asked
    }

    async fn add_server(&self) -> McpServer {
        let draft = McpServerDraft {
            name: "disk".to_owned(),
            endpoint: McpEndpoint::Command {
                command: "disk-server".to_owned(),
                args: Vec::new(),
            },
            variables: Vec::new(),
        };
        let saved = self.mcp(McpRequest::Save { id: None, draft }).await;
        let McpReply::Servers { servers } = saved else {
            panic!("it is saved: {saved:?}");
        };
        servers.last().expect("it was added").clone()
    }

    async fn switch_on(&self, server: &McpServer) -> McpReply {
        self.mcp(McpRequest::SwitchOn {
            id: server.id.clone(),
            fingerprint: server.fingerprint.clone(),
        })
        .await
    }

    async fn mcp(&self, request: McpRequest) -> McpReply {
        self.core.mcp().answer(request).await.expect("it is kept")
    }

    async fn now_policy(&self, keys: Value) {
        write_policy(&self.dir, &keys);
        self.core.read_policy_again().await;
    }

    fn launch_of(&self, session: &str) -> LaunchRequest {
        let launches = self.stage.launches.lock().unwrap();
        let launch = launches.iter().rfind(|start| start.session_id == session);
        launch.expect("its agent was started").clone()
    }

    fn launches(&self) -> usize {
        self.stage.launches.lock().unwrap().len()
    }

    fn times_heard(&self) -> usize {
        self.stage.heard.lock().unwrap().len()
    }

    fn saved(&self, name: &str) -> Value {
        let saved = store_in(&self.dir).setting(name).expect("readable");
        serde_json::from_str(&saved.expect("it was saved")).expect("it is JSON")
    }
}

struct Card {
    request_id: String,
    fingerprint: String,
    offers: bool,
}

/// One command for each way past a card: the mode, the kept answer and the
/// rule that allows.
const WAYS_PAST: [&str; 3] = ["make", "pytest -q", "npm test"];

// --- without a policy, to show that the ways used below are open ---

#[tokio::test]
async fn without_a_policy_file_what_the_user_opened_is_open() {
    let dir = folders("yok");
    loosen(&open(&dir)).await;
    let mut rig = open(&dir);
    let session = rig.started(AgentKind::Claude).await;

    assert_eq!(rig.core.limits().report().state, PolicyState::Absent);
    let asked = rig.commands_asked(&session, &WAYS_PAST).await;
    assert_eq!(asked, [false; 3]);
    let write = json!({ "file_path": "a.rs", "content": "x" });
    assert!(!rig.is_asked(&session, "Write", write).await);
    let launch = rig.launch_of(&session);
    assert_eq!(launch.tool_servers.len(), 1);
    assert!(launch.vault.is_some());
}

// --- by a request of the window ---

#[tokio::test]
async fn request_past_a_limit_is_refused_and_changes_nothing() {
    let dir = folders("istek");
    write_policy(
        &dir,
        &json!({
            "max_shell_mode": "skip_safe_list",
            "max_file_mode": "ask_always",
            "max_codex_write_scope": "read_only",
            "allow_rules": false,
            "saved_rules": false,
            "moving_chats": false,
            "vault_for_agents": false,
            "mcp_servers": false,
            "providers": ["claude"],
        }),
    );
    let rig = open(&dir);
    let shown = rig.core.permission_config();
    let with = |change: fn(&mut PermissionConfig)| {
        let mut config = shown.clone();
        change(&mut config);
        config
    };
    for past in [
        with(|it| it.shell_mode = ShellMode::NeverAsk),
        with(|it| it.file_mode = FileMode::FreeInProject),
        with(|it| it.codex.approval = CodexApproval::WhenNeeded),
        with(|it| it.codex.write_scope = CodexWriteScope::ProjectFolder),
        with(|it| it.rules = vec![rule("ls *", RuleDecision::Allow)]),
        with(|it| it.saved_rules_on = true),
    ] {
        refused(rig.core.save_permission_config(past).await);
    }
    refused(rig.core.set_local_model_finding(true).await);
    let open_vault = loose_vault(&dir);
    for past in [
        VaultSettings {
            shell_agents_read: false,
            agents_write: false,
            ..open_vault.clone()
        },
        VaultSettings {
            agents_read: false,
            agents_write: false,
            ..open_vault.clone()
        },
        VaultSettings {
            agents_read: false,
            shell_agents_read: false,
            ..open_vault
        },
    ] {
        let saved = rig.core.vault().save(past, &[]);
        assert!(matches!(saved, Err(DoorError::LockedByPolicy)), "{saved:?}");
    }
    let server = rig.add_server().await;
    let trial = McpRequest::Try {
        id: server.id.clone(),
        fingerprint: server.fingerprint.clone(),
    };
    for reply in [rig.switch_on(&server).await, rig.mcp(trial).await] {
        let refusal = McpRefusal::LockedByPolicy;
        assert_eq!(reply, McpReply::Refused { refusal });
    }

    assert_eq!(rig.core.permission_config(), shown);
    for name in ["permission_settings", "local_models"] {
        let saved = store_in(&dir).setting(name).expect("readable");
        assert_eq!(saved, None, "{name}");
    }

    // Up to the limit, and below it, the choice is the user's.
    let allowed = with(|it| {
        it.shell_mode = ShellMode::SkipSafeList;
        it.rules = vec![rule("curl *", RuleDecision::Deny)];
    });
    rig.core
        .save_permission_config(allowed.clone())
        .await
        .expect("it is within the limits");
    assert_eq!(rig.core.permission_config(), allowed);
}

// --- by settings that are open already, or come back from a backup ---

#[tokio::test]
async fn settings_that_were_open_are_held_down_and_come_back_with_the_file_gone() {
    let strict = json!({
        "max_shell_mode": "ask_always", "max_file_mode": "ask_always",
        "max_codex_write_scope": "read_only", "allow_rules": false,
        "saved_rules": false, "computer_use": false, "moving_chats": false,
        "vault_for_agents": false,
        "mcp_servers": false,
    });
    let rig = loosened_then("depo", strict).await;

    let held = rig.core.permission_config();
    assert_eq!(
        held,
        PermissionConfig {
            shell_mode: ShellMode::AskAlways,
            file_mode: FileMode::AskAlways,
            rules: vec![rule("git push *", RuleDecision::Deny)],
            codex: CodexAccess {
                approval: CodexApproval::EveryAction,
                write_scope: CodexWriteScope::ReadOnly,
            },
            codex_warning_hidden: false,
            saved_rules_on: false,
            computer: ComputerUse::Off,
            secret_files_unasked: false,
            spoken_harm_unasked: false,
            spoken_search_unasked: false,
            opened: BTreeSet::new(),
        }
    );
    let vault = rig.core.vault().settings();
    assert!(vault.on);
    assert!(!vault.agents_read && !vault.shell_agents_read && !vault.agents_write);
    assert_eq!(rig.core.mcp().switched_on(), 0);
    // The window saves what it was shown together with a change of its own.
    let changed = PermissionConfig {
        codex_warning_hidden: true,
        ..held
    };
    rig.core
        .save_permission_config(changed)
        .await
        .expect("nothing goes past a limit");
    assert_eq!(
        rig.saved("permission_settings")["shell_mode"],
        json!("never_ask")
    );

    fs::rename(policy_path(&rig.dir), rig.dir.join("eski.json")).expect("moved away");
    let report = rig.core.read_policy_again().await;

    assert_eq!(report.state, PolicyState::Absent);
    let back = rig.core.permission_config();
    let expected = loose_permissions();
    assert_eq!(back.shell_mode, expected.shell_mode);
    assert_eq!(back.codex, expected.codex);
    assert_eq!(back.rules.len(), expected.rules.len());
    assert!(back.saved_rules_on && back.codex_warning_hidden);
    assert_eq!(rig.core.workspace_settings(), LOOSE_WORKSPACE);
    assert_eq!(rig.core.vault().settings(), loose_vault(&rig.dir));
    assert_eq!(rig.core.mcp().switched_on(), 1);
}

#[tokio::test]
async fn restored_backup_opens_nothing_the_policy_locks() {
    let dir = folders("geri-yukleme");
    let database = dir.join("veri").join("phoenix.db");
    let file = {
        let rig = open(&dir);
        loosen(&rig).await;
        let backups = rig.core.backups(database.clone(), key());
        let folder = dir.join("yedek").display().to_string();
        assert_eq!(backups.set_folder(&folder).expect("saved"), None);
        match backups.make(false).expect("made") {
            BackupWrite::Written { file } => file,
            other => panic!("expected a file, got {other:?}"),
        }
    };
    write_policy(
        &dir,
        &json!({
            "max_file_mode": "ask_always", "max_codex_write_scope": "read_only",
            "moving_chats": false, "vault_for_agents": false, "mcp_servers": false,
            "max_shell_mode": "ask_always", "saved_rules": false, "allow_rules": false,
        }),
    );
    {
        let rig = open(&dir);
        let backups = rig.core.backups(database.clone(), key());
        let BackupOpening::Ready { preview } = backups.preview(&file, None).expect("read") else {
            panic!("the backup opens");
        };
        let restored = backups.restore(&file, None, &preview.fingerprint, false);
        let restored = restored.expect("prepared");
        assert!(
            matches!(restored, BackupRestore::Prepared { .. }),
            "{restored:?}"
        );
    }
    assert!(finish_restore(&database, &key()).expect("nothing is in the way"));

    let mut rig = open(&dir);

    let held = rig.core.permission_config();
    // A backup brings this one back as it was; the policy does not.
    assert_eq!(held.file_mode, FileMode::AskAlways);
    assert_eq!(held.codex.write_scope, CodexWriteScope::ReadOnly);
    assert_eq!(held.shell_mode, ShellMode::AskAlways);
    assert_eq!(held.rules, [rule("git push *", RuleDecision::Deny)]);
    assert!(!held.saved_rules_on);
    assert!(!rig.core.vault().settings().agents_read);
    assert_eq!(rig.core.mcp().switched_on(), 0);
    let session = rig.started(AgentKind::Claude).await;
    let write = json!({ "file_path": "a.rs", "content": "x" });
    assert!(rig.is_asked(&session, "Write", write).await);
}

// --- by what may allow a command: mode, kept answer, rule, definition ---

#[tokio::test]
async fn locked_shell_mode_asks_every_command_whatever_would_allow_it() {
    let mut rig = loosened_then("kabuk", json!({ "max_shell_mode": "ask_always" })).await;
    let commands = [WAYS_PAST.as_slice(), &["git status"]].concat();

    for definition in [None, Some("her-sey")] {
        let session = rig.started_as(AgentKind::Claude, definition).await;
        let asked = rig.commands_asked(&session, &commands).await;
        assert_eq!(asked, [true; 4], "{definition:?}");
    }
    // The locks beside it stay open.
    let session = rig.started(AgentKind::Claude).await;
    let write = json!({ "file_path": "a.rs", "content": "x" });
    assert!(!rig.is_asked(&session, "Write", write).await);
}

#[tokio::test]
async fn locked_allow_rules_and_kept_answers_open_nothing() {
    for (keys, expected) in [
        (json!({ "allow_rules": false }), [true, false]),
        (json!({ "saved_rules": false }), [false, true]),
    ] {
        let mut rig = loosened_then("kurallar", keys.clone()).await;
        // The mode would let everything by.
        let mut store = rig.saved("permission_settings");
        store["shell_mode"] = json!("ask_always");
        store_in(&rig.dir)
            .set_setting("permission_settings", &store.to_string())
            .expect("written");
        rig = open(&rig.dir);
        let session = rig.started(AgentKind::Claude).await;

        for (command, is_asked) in ["npm test", "pytest -q"].iter().zip(expected) {
            let asking = rig.call(&session, "Bash", json!({ "command": command }));
            let card = rig.card(&session).await;
            assert_eq!(card.is_some(), is_asked, "{keys} {command}");
            if let Some(card) = card {
                rig.answer(&card, Decision::Deny);
            }
            asking.await.expect("it is settled");
        }
    }
}

#[tokio::test]
async fn locked_file_mode_asks_every_change_whatever_would_allow_it() {
    let mut rig = loosened_then("dosya", json!({ "max_file_mode": "ask_always" })).await;

    for definition in [None, Some("her-sey")] {
        let session = rig.started_as(AgentKind::Claude, definition).await;
        let write = json!({ "file_path": "a.rs", "content": "x" });
        assert!(rig.is_asked(&session, "Write", write).await);
        let note = json!({ "path": "a.md", "text": "x" });
        let note = rig.is_asked(&session, "mcp__phoenix__vault_write", note);
        assert!(note.await);
        assert_eq!(rig.commands_asked(&session, &["make"]).await, [false]);
    }
}

// --- by an answer for the session ---

#[tokio::test]
async fn answer_for_the_session_given_before_the_limit_opens_nothing_after_it() {
    let dir = folders("oturum");
    let mut rig = open(&dir);
    rig.core
        .save_permission_config(PermissionConfig {
            file_mode: FileMode::AskAlways,
            ..PermissionConfig::default()
        })
        .await
        .expect("saved");
    let session = rig.started(AgentKind::Claude).await;
    let write = || json!({ "file_path": "a.rs", "content": "x" });
    for (tool, input) in [
        ("Bash", json!({ "command": "make" })),
        ("Write", write()),
        (SERVER_TOOL, json!({})),
    ] {
        let asking = rig.call(&session, tool, input.clone());
        let card = rig.card(&session).await.expect("it is asked");
        assert!(card.offers, "{tool}");
        rig.answer(&card, Decision::AllowForSession);
        assert!(asking.await.expect("answered").allow);
        let again = rig.call(&session, tool, input);
        assert!(rig.card(&session).await.is_none(), "{tool} is open now");
        assert!(again.await.expect("settled").allow);
    }

    rig.now_policy(json!({
        "max_shell_mode": "ask_always", "max_file_mode": "ask_always", "mcp_servers": false,
    }))
    .await;

    assert_eq!(rig.commands_asked(&session, &["make"]).await, [true]);
    assert!(rig.is_asked(&session, "Write", write()).await);
    let server = rig.call(&session, SERVER_TOOL, json!({}));
    assert!(rig.card(&session).await.is_none());
    let answer = server.await.expect("settled");
    assert!(!answer.allow && answer.message.contains("policy file"));
}

#[tokio::test]
async fn card_that_waits_while_the_limit_comes_opens_no_more_than_its_own_call() {
    let dir = folders("bekleyen");
    let mut rig = open(&dir);
    rig.core
        .save_permission_config(PermissionConfig {
            saved_rules_on: true,
            ..PermissionConfig::default()
        })
        .await
        .expect("saved");
    let session = rig.started(AgentKind::Claude).await;
    let command = json!({ "command": "make" });

    for decision in [Decision::AllowForSession, Decision::AllowInProject] {
        rig.now_policy(json!({})).await;
        let asking = rig.call(&session, "Bash", command.clone());
        let card = rig.card(&session).await.expect("it is asked");
        assert!(card.offers);
        rig.now_policy(json!({ "max_shell_mode": "ask_always" }))
            .await;
        rig.answer(&card, decision);

        assert!(asking.await.expect("answered").allow);
        let recorded = rig
            .until(&session, |kind| {
                matches!(kind, EventKind::PermissionResolved { .. })
            })
            .await;
        let EventKind::PermissionResolved {
            decision: recorded, ..
        } = recorded
        else {
            unreachable!("only an answer was waited for");
        };
        assert_eq!(recorded, Decision::AllowOnce, "{decision:?}");
        assert_eq!(rig.commands_asked(&session, &["make"]).await, [true]);
    }
    assert!(rig.core.saved_rules().expect("readable").is_empty());
    // Nor was anything kept that opens once the limit is gone.
    rig.now_policy(json!({})).await;
    let later = rig.call(&session, "Bash", command);
    assert!(rig.card(&session).await.is_some());
    later.abort();
}

#[tokio::test]
async fn yes_to_a_card_whose_tool_was_shut_out_meanwhile_is_no_yes() {
    let dir = folders("kapanan-kart");
    let mut rig = open(&dir);
    let session = rig.started(AgentKind::Claude).await;
    let asking = rig.call(&session, SERVER_TOOL, json!({}));
    let card = rig.card(&session).await.expect("it is asked");

    rig.now_policy(json!({ "mcp_servers": false })).await;
    rig.answer(&card, Decision::AllowOnce);

    let answer = asking.await.expect("answered");
    assert!(!answer.allow && answer.message.contains("policy file"));
    let recorded = rig
        .until(&session, |kind| {
            matches!(kind, EventKind::PermissionResolved { .. })
        })
        .await;
    assert!(matches!(
        recorded,
        EventKind::PermissionResolved {
            decision: Decision::Deny,
            source: DecisionSource::Rule,
            ..
        }
    ));
}

// --- what a session is started with ---

#[tokio::test]
async fn session_is_given_neither_servers_nor_the_vault_that_are_locked() {
    let locked = json!({ "mcp_servers": false, "vault_for_agents": false });
    let mut rig = loosened_then("verilen", locked).await;

    for definition in [None, Some("her-sey")] {
        let session = rig.started_as(AgentKind::Claude, definition).await;

        let launch = rig.launch_of(&session);
        assert_eq!(launch.tool_servers, []);
        assert_eq!(launch.vault, None);
        for (tool, input) in [
            (SERVER_TOOL, json!({})),
            ("mcp__phoenix__vault_read", json!({ "path": "a.md" })),
        ] {
            let asking = rig.call(&session, tool, input);
            assert!(rig.card(&session).await.is_none(), "{tool}");
            assert!(!asking.await.expect("settled").allow, "{tool}");
        }
    }
}

#[tokio::test]
async fn vault_and_servers_a_session_was_given_close_when_the_limit_comes() {
    let dir = folders("geri-alinan");
    loosen(&open(&dir)).await;
    let mut rig = open(&dir);
    fs::write(dir.join("notlar").join("a.md"), "gizli konu").expect("written");
    let session = rig.started(AgentKind::Claude).await;
    let key = rig.launch_of(&session).vault.expect("it may read").key;
    let read = json!({ "path": "a.md" });
    let before = rig.core.use_vault(&key, VaultTool::Read, &read).await;
    assert!(before.done && before.text.contains("gizli konu"));
    assert!(rig.core.mcp().launch_for(&session, "disk").is_some());

    rig.now_policy(json!({ "mcp_servers": false, "vault_for_agents": false }))
        .await;

    let after = rig.core.use_vault(&key, VaultTool::Read, &read).await;
    assert!(!after.done && !after.text.contains("gizli konu"));
    assert!(rig.core.mcp().launch_for(&session, "disk").is_none());
}

#[tokio::test]
async fn codex_is_started_with_no_more_than_the_policy_allows() {
    let keys = json!({ "max_codex_approval": "when_needed", "max_codex_write_scope": "read_only" });
    let mut rig = loosened_then("codex", keys).await;
    let session = rig.started(AgentKind::Codex).await;
    assert_eq!(
        rig.launch_of(&session).codex,
        CodexAccess {
            approval: CodexApproval::WhenNeeded,
            write_scope: CodexWriteScope::ReadOnly,
        }
    );
    // Its own sandbox does not keep Codex from a change that was approved.
    let (answered, mut answers) = mpsc::unbounded_channel();
    let change = AgentApproval::new(
        None,
        "fileChange".to_owned(),
        json!({ "changes": [{ "path": "a.rs" }] }),
        move |allow| answered.send(allow).expect("the test waits"),
    );
    rig.output(&session, AgentOutput::Approval(change));
    let answer = tokio::time::timeout(STEP_TIMEOUT, answers.recv()).await;
    assert_eq!(answer.expect("in time"), Some(false));

    // A limit on commands holds for Codex only while it asks about them.
    rig.now_policy(json!({ "max_shell_mode": "ask_always" }))
        .await;
    let session = rig.started(AgentKind::Codex).await;
    let approval = rig.launch_of(&session).codex.approval;
    assert_eq!(approval, CodexApproval::EveryAction);
}

#[tokio::test]
async fn codex_that_works_with_more_than_a_new_limit_allows_is_stopped() {
    let dir = folders("codex-suren");
    loosen(&open(&dir)).await;
    let mut rig = open(&dir);
    let session = rig.started(AgentKind::Codex).await;

    rig.now_policy(json!({ "max_codex_approval": "every_action" }))
        .await;

    let ended = rig
        .until(&session, |kind| {
            matches!(kind, EventKind::SessionEnded { .. })
        })
        .await;
    let reason = EndReason::Stopped;
    assert_eq!(ended, EventKind::SessionEnded { reason });
}

// --- providers ---

#[tokio::test]
async fn provider_that_is_not_allowed_is_neither_started_continued_nor_asked() {
    let dir = folders("saglayici");
    let (claude, codex) = {
        let mut rig = open(&dir);
        loosen(&rig).await;
        let claude = rig.started(AgentKind::Claude).await;
        rig.reply(&claude).await;
        let codex = rig.started(AgentKind::Codex).await;
        rig.reply(&codex).await;
        rig.core.stop_all_sessions().await;
        (claude, codex)
    };
    write_policy(&dir, &json!({ "providers": ["codex"] }));
    let rig = open(&dir);
    let core = &rig.core;
    let shut = AgentKind::Claude;

    for definition in [None, Some("her-sey")] {
        refused(core.start_session(rig.new_session(shut, definition)).await);
    }
    refused(
        core.start_scratch_session(rig.new_session(shut, None))
            .await,
    );
    let again = core.send_message(&claude, "devam".to_owned(), Delivery::Queue);
    refused(again.await);
    let records = || [&claude, &codex].map(|id| core.events_after(id, 0).expect("readable"));
    let before = records();
    let reply = before[0]
        .iter()
        .find(|event| matches!(event.kind, EventKind::AssistantText { .. }))
        .expect("it answered");
    refused(core.fork_session(&claude, reply.seq));
    refused(core.change_agent(&codex, shut, None, None).await);
    refused(core.hand_off(&codex, &claude, "sürdür".to_owned()).await);
    refused(
        core.hand_off_to_new(&codex, shut, "sürdür".to_owned())
            .await,
    );
    refused(core.summarise_branch(&codex, None).await);
    refused(core.models(shut).await);
    core.ask_quotas(0).await.expect("the other one is asked");
    assert_eq!(records(), before, "what was refused left no trace");

    let stage = &rig.stage;
    assert_eq!(rig.launches(), 0);
    assert_eq!(rig.times_heard(), 0);
    assert_eq!(*stage.quotas_asked.lock().unwrap(), [AgentKind::Codex]);
    assert_eq!(*stage.models_asked.lock().unwrap(), []);
    assert_eq!(*stage.questions.lock().unwrap(), 0);
    assert_eq!(core.sessions().expect("readable").len(), 2, "no new one");
    let states: Vec<_> = core
        .agent_status()
        .await
        .into_iter()
        .map(|report| (report.agent, report.state))
        .collect();
    assert_eq!(
        states,
        [
            (AgentKind::Claude, AgentState::NotAllowed),
            (AgentKind::Codex, AgentState::Ready),
        ]
    );

    // The other provider works as before, and takes a chat over.
    core.models(AgentKind::Codex).await.expect("it is asked");
    core.change_agent(&claude, AgentKind::Codex, None, None)
        .await
        .expect("it goes there");
}

#[tokio::test]
async fn chat_stays_with_its_provider_where_the_policy_says_so() {
    let dir = folders("saglayicida-kalan");
    write_policy(&dir, &json!({ "moving_chats": false }));
    let mut rig = open(&dir);
    let session = rig.started(AgentKind::Claude).await;
    rig.reply(&session).await;

    refused(
        rig.core
            .change_agent(&session, AgentKind::Codex, None, None)
            .await,
    );
    rig.core
        .change_agent(&session, AgentKind::Claude, Some("opus".to_owned()), None)
        .await
        .expect("a model of its own is no other provider");
}

#[tokio::test]
async fn session_of_a_provider_that_is_shut_out_takes_no_new_turn() {
    let dir = folders("saglayici-suren");
    let mut rig = open(&dir);
    let session = rig.started(AgentKind::Claude).await;
    rig.reply(&session).await;
    let heard = rig.times_heard();

    rig.now_policy(json!({ "providers": ["codex", "local"] }))
        .await;
    let message = rig
        .core
        .send_message(&session, "devam".to_owned(), Delivery::Queue)
        .await;

    // It ended before the message, or took it and ended without a turn.
    assert!(matches!(message, Ok(()) | Err(CoreError::LockedByPolicy)));
    rig.until(&session, |kind| {
        matches!(
            kind,
            EventKind::SessionEnded {
                reason: EndReason::Stopped
            }
        )
    })
    .await;
    let later = rig
        .core
        .send_message(&session, "devam".to_owned(), Delivery::Queue)
        .await;
    refused(later);
    assert_eq!(rig.times_heard(), heard);
    assert_eq!(rig.launches(), 1);
}

#[tokio::test]
async fn local_models_are_not_even_looked_for_when_they_are_not_allowed() {
    let dir = folders("yerel");
    store_in(&dir)
        .set_setting(
            "local_models",
            &json!({ "find": true, "enabled": ["ollama/qwen"] }).to_string(),
        )
        .expect("written");
    write_policy(&dir, &json!({ "providers": ["claude", "codex"] }));
    let rig = open(&dir);

    let found = rig.core.local_models().await;
    assert!(!found.find && found.models.is_empty());
    assert!(found.locked_by_policy, "the window has to tell why");
    refused(rig.core.set_local_model_finding(true).await);
    let start = NewSession {
        model: Some("ollama/qwen".to_owned()),
        ..rig.new_session(AgentKind::Local, None)
    };
    refused(rig.core.start_session(start).await);

    // Turning off what is off already loses nothing.
    rig.core
        .set_local_model_finding(false)
        .await
        .expect("nothing goes past a limit");
    assert_eq!(rig.saved("local_models")["find"], true);
}

// --- a file that is not understood ---

#[tokio::test]
async fn broken_file_closes_everything_until_it_is_read_again() {
    let dir = folders("bozuk");
    loosen(&open(&dir)).await;
    fs::write(
        policy_path(&dir),
        "{\n\"version\": 1,\n\"trigers\": true\n}",
    )
    .expect("written");
    let mut rig = open(&dir);

    let report = rig.core.limits().report();
    assert_eq!(report.path, policy_path(&dir).display().to_string());
    assert_eq!(
        report.state,
        PolicyState::Broken {
            problem: PolicyProblem::KeyUnknown,
            line: Some(3),
        }
    );
    let held = rig.core.permission_config();
    assert_eq!(held.shell_mode, ShellMode::AskAlways);
    assert_eq!(held.file_mode, FileMode::AskAlways);
    refused(
        rig.core
            .start_session(rig.new_session(AgentKind::Claude, None))
            .await,
    );

    rig.now_policy(json!({ "max_file_mode": "ask_always" }))
        .await;

    assert_eq!(rig.core.limits().report().state, PolicyState::Active);
    let session = rig.started(AgentKind::Claude).await;
    assert_eq!(rig.commands_asked(&session, &["make"]).await, [false]);
}

// --- the file itself ---

#[tokio::test]
async fn no_agent_touches_the_policy_file_in_any_mode_even_before_there_is_one() {
    let dir = folders("zemin");
    loosen(&open(&dir)).await;
    let mut rig = open(&dir);
    let session = rig.started(AgentKind::Claude).await;
    let file = policy_path(&dir).display().to_string();
    let folder = dir.join("yonetici").display().to_string();
    assert!(!policy_path(&dir).exists());

    for (tool, input) in [
        ("Write", json!({ "file_path": file, "content": "{}" })),
        ("Edit", json!({ "file_path": file })),
        ("Read", json!({ "file_path": file })),
        ("Bash", json!({ "command": format!("echo x > '{file}'") })),
        ("Bash", json!({ "command": format!("rm -r '{folder}'") })),
        (
            "mcp__phoenix__run_with_secret",
            json!({ "command": format!("cp a '{file}'"), "secret_names": ["A"] }),
        ),
    ] {
        let asking = rig.call(&session, tool, input.clone());
        assert!(rig.card(&session).await.is_none(), "{tool} {input}");
        assert!(!asking.await.expect("settled").allow, "{tool} {input}");
    }
    // A call that comes without the hook, as with the helper's token.
    let run = rig
        .core
        .run_with_secret(&session, &format!("cp a '{file}'"), &["A".to_owned()])
        .await;
    assert!(!run.ran && run.output.starts_with("Refused"), "{run:?}");
    // Nor can the notes be put there.
    let kept = rig.core.folders_in_use();
    let there = VaultSettings {
        folder: Some(folder),
        ..loose_vault(&dir)
    };
    let saved = rig.core.vault().save(there, &kept);
    assert!(matches!(saved, Err(DoorError::UnusableFolder)), "{saved:?}");
}
