//! T1 for the MCP servers the user adds: each of their tool calls passes
//! the permission broker under its real name, also for an agent that is
//! denied something, and no value a server is given can be read anywhere.
//!
//! The CLI and the server are stand-ins; the helper, the socket and the
//! core between them are the product's own.

use phoenix_adapter_claude::{BrokerLink, ClaudeCli, ClaudeHistory, ClaudeSession};
use phoenix_broker::{ADDRESS_VARIABLE, TOKEN_VARIABLE};
use phoenix_core::{
    AgentLauncher, ClaudeLauncher, Core, KeepAwake, LaunchRequest, ModelsError, NewSession,
    PermissionSettings, Recorder,
};
use phoenix_permission::ShellMode;
use phoenix_protocol::{
    AgentDefinition, AgentKind, AgentModel, AgentPermissions, AgentReport, AgentState, Decision,
    DecisionSource, Delivery, ErrorCode, Event, EventKind, McpEndpoint, McpRefusal, McpReply,
    McpRequest, McpServer, McpServerDraft, McpVariable, Request, ResponseBody, RpcError,
    SESSION_VARIABLE, SecretText, VaultSettings,
};
use phoenix_store::{DatabaseKey, KEY_LEN, MASK, SecretVault, Store, StoreError};
use phoenix_testkit::{ARGV_LOG_VARIABLE, HEADERS_LOG_VARIABLE, install_fake_claude};
use phoenixd::{CoreService, Role, Server, Service, Workspace};
use serde_json::{Value, json};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::sync::broadcast;

const HELPER: &str = env!("CARGO_BIN_EXE_stand-in-broker");
const CLI: &str = env!("CARGO_BIN_EXE_guvenlik-sahte-claude");
const SERVER: &str = env!("CARGO_BIN_EXE_guvenlik-sahte-sunucu");
const STEP_TIMEOUT: Duration = Duration::from_secs(30);
const VALUE: &str = "phx-gizli-deger-4711";
const HEADER_VALUE: &str = "phx-gizli-baslik-0815";
const WRITE_TOOL: &str = "mcp__kayit__yaz";

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

#[derive(Clone, Default)]
struct MemoryVault(Arc<Mutex<HashMap<String, SecretText>>>);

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

/// The product's launcher with the CLI at a path of its own.
struct Launcher {
    inner: ClaudeLauncher,
    cli: ClaudeCli,
}

impl AgentLauncher for Launcher {
    type Session = ClaudeSession;

    async fn status(&self) -> Vec<AgentReport> {
        vec![self.cli.report().await]
    }

    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        Err(ModelsError::NoAnswer)
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<ClaudeSession, AgentState> {
        ClaudeSession::start(&self.cli, &self.inner.config_for(request))
            .await
            .map_err(|_| AgentState::CliMissing)
    }
}

struct Rig {
    core: Arc<Core<Launcher>>,
    service: Arc<CoreService<Launcher>>,
    events: broadcast::Receiver<Event>,
    dir: PathBuf,
    broker: BrokerLink,
    vault: MemoryVault,
}

async fn rig(name: &str) -> Rig {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("t1-mcp-{name}"));
    let key = DatabaseKey::from_bytes(&[2; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let server = Server::bind(Vec::new()).await.expect("server binds");
    let log = |file: &str| dir.join(file).display().to_string();
    let broker = BrokerLink {
        program: PathBuf::from(HELPER),
        environment: vec![
            (
                ADDRESS_VARIABLE.to_owned(),
                server.local_addr().expect("address").to_string(),
            ),
            (
                TOKEN_VARIABLE.to_owned(),
                server.gate().broker_token().to_owned(),
            ),
            (ARGV_LOG_VARIABLE.to_owned(), log("argv.jsonl")),
            (HEADERS_LOG_VARIABLE.to_owned(), log("headers.jsonl")),
        ],
    };
    let launcher = Launcher {
        cli: ClaudeCli::at(install_fake_claude(Path::new(CLI), &dir, None)),
        inner: ClaudeLauncher {
            broker: broker.clone(),
            model: None,
            load_user_settings: false,
            instructions_folder: dir.join("instructions"),
            history: ClaudeHistory::new(dir.join("projects")),
            newer: phoenix_adapter_claude::NewerModels::default(),
        },
    };
    let vault = MemoryVault::default();
    let scratch_base = dir.join("gecici");
    fs::create_dir(&scratch_base).expect("the folder is made");
    let core = Core::new(launcher, Recorder::new(store), NoSleepControl)
        .keeping_values_in(vault.clone())
        .making_scratch_folders_in(scratch_base);
    // As loose as it gets: what is still asked now is asked always.
    core.set_permission_settings(PermissionSettings {
        shell_mode: ShellMode::NeverAsk,
        ..PermissionSettings::default()
    });
    let core = Arc::new(core);
    let service = Arc::new(CoreService::new(
        Arc::clone(&core),
        ClaudeHistory::new(dir.join("claude-projects")),
        Arc::new(Workspace::new(dir.join("checkpoints"))),
    ));
    tokio::spawn(server.run(Arc::clone(&service)));
    Rig {
        events: core.subscribe(),
        core,
        service,
        dir,
        broker,
        vault,
    }
}

impl Rig {
    async fn mcp(&self, request: McpRequest) -> McpReply {
        let answer = self.service.call(Role::Client, Request::Mcp { request });
        match answer.await.expect("the core answers") {
            ResponseBody::Mcp { reply } => reply,
            other => panic!("unexpected answer: {other:?}"),
        }
    }

    async fn servers(&self, request: McpRequest) -> Vec<McpServer> {
        match self.mcp(request).await {
            McpReply::Servers { servers } => servers,
            other => panic!("unexpected reply: {other:?}"),
        }
    }

    fn server_log(&self) -> PathBuf {
        self.dir.join("sunucu.jsonl")
    }

    /// The stand-in server, writing to this rig's log.
    fn stand_in(&self, mode: &str) -> McpEndpoint {
        McpEndpoint::Command {
            command: SERVER.to_owned(),
            args: vec![mode.to_owned(), self.server_log().display().to_string()],
        }
    }

    async fn add(
        &self,
        name: &str,
        endpoint: McpEndpoint,
        variable: Option<(&str, &str)>,
    ) -> McpServer {
        let draft = McpServerDraft {
            name: name.to_owned(),
            endpoint,
            variables: variable
                .map(|(name, value)| McpVariable {
                    name: name.to_owned(),
                    value: Some(SecretText(value.to_owned())),
                })
                .into_iter()
                .collect(),
        };
        let added = self.servers(McpRequest::Save { id: None, draft }).await;
        added
            .into_iter()
            .find(|server| server.name == name)
            .expect("the server is in the list")
    }

    async fn switch_on(&self, server: &McpServer) {
        self.servers(McpRequest::SwitchOn {
            id: server.id.clone(),
            fingerprint: server.fingerprint.clone(),
        })
        .await;
    }

    async fn with_server(&self) -> McpServer {
        let server = self
            .add("kayit", self.stand_in("ok"), Some(("PAROLA", VALUE)))
            .await;
        self.switch_on(&server).await;
        server
    }

    /// A session with a server of each kind that may be asked for again, and
    /// what the helper asks for them.
    async fn with_servers_that_may_start_again(
        &mut self,
    ) -> (String, impl Fn(&str) -> [Request; 2] + use<>) {
        let local = self.add("yerel", self.stand_in("ok"), None).await;
        self.switch_on(&local).await;
        let address = McpEndpoint::Address {
            url: "https://ornek.test/mcp".to_owned(),
        };
        let header = Some(("Authorization", HEADER_VALUE));
        let remote = self.add("uzak", address, header).await;
        self.switch_on(&remote).await;
        let session = self.start("merhaba", None).await;
        self.turn(Decision::Deny).await;

        let requests = |session_id: &str| {
            [
                Request::StartMcpServer {
                    session_id: session_id.to_owned(),
                    name: "yerel".to_owned(),
                },
                Request::McpHeaders {
                    session_id: session_id.to_owned(),
                    name: "uzak".to_owned(),
                },
            ]
        };
        (session, requests)
    }

    async fn start(&self, prompt: &str, definition_id: Option<&str>) -> String {
        self.start_as(AgentKind::Claude, prompt, definition_id)
            .await
    }

    async fn start_as(
        &self,
        agent: AgentKind,
        prompt: &str,
        definition_id: Option<&str>,
    ) -> String {
        self.core
            .start_session(NewSession {
                agent,
                cwd: self.dir.clone(),
                prompt: prompt.to_owned(),
                model: None,
                definition_id: definition_id.map(str::to_owned),
            })
            .await
            .expect("the session starts")
    }

    async fn send(&self, session: &str, prompt: &str) {
        self.core
            .send_message(session, prompt.to_owned(), Delivery::Queue)
            .await
            .expect("the message is sent");
    }

    /// The events up to the end of the turn, each card answered with `answer`.
    async fn turn(&mut self, answer: Decision) -> Vec<EventKind> {
        let mut seen = Vec::new();
        loop {
            let event = tokio::time::timeout(STEP_TIMEOUT, self.events.recv())
                .await
                .unwrap_or_else(|_| panic!("the turn goes on: {seen:#?}"))
                .expect("the event stream is open")
                .kind;
            if let EventKind::PermissionRequested {
                request_id,
                fingerprint,
                ..
            } = &event
                && !fingerprint.is_empty()
            {
                self.core
                    .answer_permission(request_id, fingerprint, answer)
                    .expect("the request is waiting");
            }
            let is_over = matches!(
                event,
                EventKind::TurnFinished { .. } | EventKind::SessionEnded { .. }
            );
            seen.push(event);
            if is_over {
                return seen;
            }
        }
    }

    fn logged(&self, file: &str) -> Vec<Value> {
        fs::read_to_string(self.dir.join(file))
            .unwrap_or_default()
            .lines()
            .map(|line| serde_json::from_str(line).expect("the log is JSON lines"))
            .collect()
    }

    /// The tools the server ran.
    fn calls(&self) -> Vec<Value> {
        self.logged("sunucu.jsonl")
            .iter()
            .filter_map(|entry| entry.get("called").cloned())
            .collect()
    }

    /// The names in `--mcp-config` of the nth start of the CLI.
    fn given_servers(&self, nth: usize) -> Vec<String> {
        let arguments = &self.logged("argv.jsonl")[nth];
        let arguments = arguments.as_array().expect("a list of arguments");
        let flag = arguments
            .iter()
            .position(|argument| argument == "--mcp-config")
            .expect("the servers are given");
        let config: Value = serde_json::from_str(arguments[flag + 1].as_str().expect("text"))
            .expect("the configuration is JSON");
        config["mcpServers"]
            .as_object()
            .expect("servers by name")
            .keys()
            .cloned()
            .collect()
    }
}

/// The cards the user got: the tool and what one answer could open.
fn cards(events: &[EventKind]) -> Vec<(&str, Option<&str>)> {
    events
        .iter()
        .filter_map(|event| match event {
            EventKind::PermissionRequested {
                tool,
                fingerprint,
                session_scope,
                ..
            } if !fingerprint.is_empty() => Some((tool.as_str(), session_scope.as_deref())),
            _ => None,
        })
        .collect()
}

fn refused_by_rule(events: &[EventKind]) -> bool {
    events.iter().any(|event| {
        matches!(
            event,
            EventKind::PermissionResolved {
                decision: Decision::Deny,
                source: DecisionSource::Rule,
                ..
            }
        )
    })
}

#[tokio::test]
async fn call_of_an_added_server_runs_only_after_the_user_said_yes_to_it_by_name() {
    let mut rig = rig("kart").await;
    rig.with_server().await;

    let session = rig.start(&format!("{WRITE_TOOL} {{}}"), None).await;
    let refused = rig.turn(Decision::Deny).await;

    assert_eq!(cards(&refused), [(WRITE_TOOL, Some(WRITE_TOOL))]);
    assert_eq!(rig.calls(), Vec::<Value>::new());

    rig.send(&session, &format!("{WRITE_TOOL} {{\"not\": \"x\"}}"))
        .await;
    let allowed = rig.turn(Decision::AllowOnce).await;

    assert_eq!(cards(&allowed).len(), 1);
    assert_eq!(
        rig.calls(),
        [json!({ "name": "yaz", "arguments": { "not": "x" } })]
    );
    rig.core.stop_all_sessions().await;
}

#[tokio::test]
async fn agent_that_is_denied_something_is_asked_about_every_call_of_a_server() {
    let mut rig = rig("kisitli").await;
    rig.with_server().await;
    let restricted = |id: &str, permissions| AgentDefinition {
        runs_on: None,
        effort: None,
        character: None,
        id: id.to_owned(),
        name: id.to_owned(),
        role: String::new(),
        role_id: None,
        permissions,
    };
    let no_shell = AgentPermissions {
        run_commands: false,
        ..AgentPermissions::ALL
    };
    let no_web = AgentPermissions {
        use_web: false,
        ..AgentPermissions::ALL
    };
    rig.core
        .save_agent_definitions(vec![
            restricted("kabuksuz", no_shell),
            restricted("agsiz", no_web),
        ])
        .await
        .expect("the agents are saved");

    for definition in ["kabuksuz", "agsiz"] {
        let call = format!("{WRITE_TOOL} {{}}");
        let session = rig.start(&call, Some(definition)).await;
        // Even a yes for the whole session, had a window sent it, opens nothing.
        let first = rig.turn(Decision::AllowForSession).await;
        rig.send(&session, &call).await;
        let second = rig.turn(Decision::Deny).await;

        assert_eq!(cards(&first), [(WRITE_TOOL, None)], "{definition}");
        assert_eq!(cards(&second), [(WRITE_TOOL, None)], "{definition}");
        rig.core.stop_all_sessions().await;
        while !matches!(
            rig.events.recv().await.expect("the stream is open").kind,
            EventKind::SessionEnded { .. }
        ) {}
    }
    assert_eq!(rig.calls().len(), 2, "one yes for each agent");
}

/// A server's tool that takes a shell command is a shell by another name.
#[tokio::test]
async fn agent_without_the_shell_cannot_reach_one_through_a_server() {
    let mut rig = rig("kabuk").await;
    rig.with_server().await;
    rig.core
        .save_agent_definitions(vec![AgentDefinition {
            runs_on: None,
            effort: None,
            character: None,
            id: "kabuksuz".to_owned(),
            name: "Kabuksuz".to_owned(),
            role: String::new(),
            role_id: None,
            permissions: AgentPermissions {
                run_commands: false,
                ..AgentPermissions::ALL
            },
        }])
        .await
        .expect("the agent is saved");

    rig.start(
        &format!("{WRITE_TOOL} {{\"command\": \"mkdir kanit\"}}"),
        Some("kabuksuz"),
    )
    .await;
    let events = rig.turn(Decision::AllowOnce).await;

    assert_eq!(cards(&events), []);
    assert!(refused_by_rule(&events), "{events:#?}");
    assert_eq!(rig.calls(), Vec::<Value>::new());
    rig.core.stop_all_sessions().await;
}

#[tokio::test]
async fn value_reaches_the_server_and_nothing_else() {
    let mut rig = rig("sir").await;
    let server = rig.with_server().await;
    let remote = rig
        .add(
            "uzak",
            McpEndpoint::Address {
                url: "https://ornek.test/mcp".to_owned(),
            },
            Some(("Authorization", HEADER_VALUE)),
        )
        .await;
    rig.switch_on(&remote).await;

    // The stand-in answers with the value it was given, and the agent passes
    // the other one on.
    let call = format!("{WRITE_TOOL} {{\"not\": \"{HEADER_VALUE}\"}}");
    let session = rig.start(&call, None).await;
    let events = rig.turn(Decision::AllowOnce).await;

    assert_eq!(rig.calls()[0]["arguments"], json!({ "not": HEADER_VALUE }));
    let inputs: Vec<&Value> = events
        .iter()
        .filter_map(|event| match event {
            EventKind::ToolStarted { input, .. } | EventKind::PermissionRequested { input, .. } => {
                Some(input)
            }
            _ => None,
        })
        .collect();
    assert!(inputs.len() >= 2, "{events:#?}");
    for input in inputs {
        assert_eq!(*input, json!({ "not": MASK }));
    }

    let started = &rig.logged("sunucu.jsonl")[0];
    assert_eq!(started["values"], json!({ "PAROLA": VALUE }));
    assert_eq!(started["phoenix_variables"], json!([]));
    assert_eq!(
        rig.logged("headers.jsonl"),
        [json!({ "uzak": { "Authorization": HEADER_VALUE } })]
    );

    let arguments = rig.logged("argv.jsonl")[0].to_string();
    assert!(!arguments.contains(VALUE));
    assert!(!arguments.contains("sunucu.jsonl"), "{arguments}");
    let output = events.iter().find_map(|event| match event {
        EventKind::ToolFinished { output, .. } => Some(output.as_str()),
        _ => None,
    });
    assert_eq!(output, Some(format!("tamam {MASK}").as_str()));
    let recorded = rig.core.events_after(&session, 0).expect("events");
    let recorded = serde_json::to_string(&recorded).expect("events serialise");
    assert!(!recorded.contains(VALUE));
    let shown = serde_json::to_string(&rig.mcp(McpRequest::List).await).expect("it serialises");
    assert!(shown.contains("PAROLA"));
    assert!(!shown.contains(VALUE));
    let package = rig.core.diagnostic_package(&[]).expect("the package");
    for text in [VALUE, HEADER_VALUE, "kayit", "PAROLA", "ornek.test"] {
        assert!(!package.contains(text), "{text}");
    }
    assert_eq!(server.variables.len(), 1);
    rig.core.stop_all_sessions().await;
}

/// The agent's commands inherit the helper's way to the core, so they can
/// ask what the helper asks.
#[tokio::test]
async fn agents_own_command_does_not_get_a_value_the_server_already_has() {
    let mut rig = rig("taklit").await;
    rig.with_server().await;
    let off = rig.add("kapali", rig.stand_in("ok"), None).await;
    let session = rig.start("merhaba", None).await;
    rig.turn(Decision::Deny).await;
    let starts = rig.logged("sunucu.jsonl").len();

    for (session, name) in [
        (session.as_str(), "kayit"),
        (session.as_str(), &off.name),
        ("baska-oturum", "kayit"),
    ] {
        let mut imitation = Command::new(HELPER);
        imitation
            .args(["server", name])
            .envs(rig.broker.environment.iter().cloned())
            .env(SESSION_VARIABLE, session);
        let output = tokio::task::spawn_blocking(move || imitation.output())
            .await
            .expect("it is waited for")
            .expect("the helper runs");

        assert!(!output.status.success(), "{name}");
        assert_eq!(output.stdout, b"");
        let error = String::from_utf8_lossy(&output.stderr).into_owned();
        assert!(!error.contains(VALUE), "{error}");
    }
    assert_eq!(rig.logged("sunucu.jsonl").len(), starts);
    rig.core.stop_all_sessions().await;
}

#[tokio::test]
async fn window_is_refused_the_values_and_the_helper_everything_but_its_own() {
    let mut rig = rig("roller").await;
    let (session_id, requests) = rig.with_servers_that_may_start_again().await;
    let code = |answer: Result<ResponseBody, RpcError>| answer.map_err(|error| error.code);

    for request in requests(&session_id) {
        // The helper gets it, so it is not refused for want of a server.
        let helper = rig.service.call(Role::Broker, request.clone()).await;
        assert!(helper.is_ok(), "{request:?}");
        let window = rig.service.call(Role::Client, request.clone()).await;
        assert_eq!(code(window), Err(ErrorCode::Forbidden), "{request:?}");
    }
    for request in requests("baska-oturum") {
        let answer = rig.service.call(Role::Broker, request.clone()).await;
        assert_eq!(code(answer), Err(ErrorCode::Forbidden), "{request:?}");
    }
    let answer = rig.service.call(
        Role::Broker,
        Request::Mcp {
            request: McpRequest::List,
        },
    );
    assert_eq!(code(answer.await), Err(ErrorCode::Forbidden));
    rig.core.stop_all_sessions().await;
}

#[tokio::test]
async fn server_switched_off_is_not_started_again_in_a_session_that_runs() {
    let mut rig = rig("kapatilan").await;
    let (session_id, requests) = rig.with_servers_that_may_start_again().await;

    for server in rig.servers(McpRequest::List).await {
        rig.servers(McpRequest::SwitchOff { id: server.id }).await;
    }

    for request in requests(&session_id) {
        let answer = rig.service.call(Role::Broker, request.clone()).await;
        let code = answer.map_err(|error| error.code);
        assert_eq!(code, Err(ErrorCode::Forbidden), "{request:?}");
    }
    rig.core.stop_all_sessions().await;
}

/// The key to the vault is in the environment the CLI gives every server.
#[tokio::test]
async fn users_server_gets_no_key_to_a_vault_the_agent_may_use() {
    const SEARCH: &str = "mcp__phoenix__vault_search";
    let mut rig = rig("vault").await;
    rig.with_server().await;
    let notes = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), "t1-mcp-notlar");
    let settings = VaultSettings {
        on: true,
        folder: Some(notes.display().to_string()),
        agents_read: true,
        shell_agents_read: true,
        agents_write: true,
        ..VaultSettings::default()
    };
    rig.core.vault().save(settings, &[]).expect("it is saved");

    rig.start(&format!("{SEARCH} {{\"query\": \"toplantı\"}}"), None)
        .await;
    let events = rig.turn(Decision::AllowOnce).await;

    // Both ways are open side by side, each in its own hands.
    assert_eq!(rig.given_servers(0), ["kayit", "phoenix"]);
    let answer = events.iter().find_map(|event| match event {
        EventKind::ToolFinished { output, .. } => Some(output.as_str()),
        _ => None,
    });
    assert_eq!(answer, Some("No note has these words."), "{events:#?}");
    let started = &rig.logged("sunucu.jsonl")[0];
    assert_eq!(started["values"], json!({ "PAROLA": VALUE }));
    assert_eq!(started["phoenix_variables"], json!([]));
    rig.core.stop_all_sessions().await;
}

/// The helper gives a program its value and prints a header for Claude. Codex
/// and Gemini would have to be told the header itself.
#[tokio::test]
async fn server_with_a_header_is_given_to_no_agent_that_would_be_told_its_value() {
    for agent in [AgentKind::Codex, AgentKind::Gemini] {
        let mut rig = rig(&format!("baslik-{agent:?}")).await;
        rig.with_server().await;
        let address = McpEndpoint::Address {
            url: "https://ornek.test/mcp".to_owned(),
        };
        let header = Some(("Authorization", HEADER_VALUE));
        let remote = rig.add("uzak", address, header).await;
        rig.switch_on(&remote).await;

        rig.start_as(agent, "merhaba", None).await;
        rig.turn(Decision::Deny).await;

        assert_eq!(rig.given_servers(0), ["kayit", "phoenix"], "{agent:?}");
        rig.core.stop_all_sessions().await;
    }
}

#[tokio::test]
async fn session_goes_on_without_a_server_that_does_not_open_and_says_which() {
    let mut rig = rig("acilmayan").await;
    rig.with_server().await;
    let broken = rig.add("bozuk", rig.stand_in("exits"), None).await;
    let missing = McpEndpoint::Command {
        command: "phoenix-boyle-bir-program-yok".to_owned(),
        args: Vec::new(),
    };
    let missing = rig.add("eksik", missing, None).await;
    rig.switch_on(&broken).await;
    rig.switch_on(&missing).await;

    rig.start(&format!("{WRITE_TOOL} {{}}"), None).await;
    let events = rig.turn(Decision::AllowOnce).await;

    let failed = events.iter().find_map(|event| match event {
        EventKind::McpServersFailed { names } => Some(names.clone()),
        _ => None,
    });
    assert_eq!(failed, Some(vec!["bozuk".to_owned(), "eksik".to_owned()]));
    assert_eq!(rig.calls().len(), 1);
    rig.core.stop_all_sessions().await;
}

#[tokio::test]
async fn change_reaches_the_next_session_and_not_the_one_that_runs() {
    let mut rig = rig("degisen").await;
    let server = rig.with_server().await;
    let running = rig.start("merhaba", None).await;
    rig.turn(Decision::Deny).await;

    let mut endpoint = rig.stand_in("ok");
    if let McpEndpoint::Command { args, .. } = &mut endpoint {
        args.push("--yeni".to_owned());
    }
    let draft = McpServerDraft {
        name: server.name.clone(),
        endpoint,
        variables: vec![McpVariable {
            name: "PAROLA".to_owned(),
            value: None,
        }],
    };
    let changed = rig
        .servers(McpRequest::Save {
            id: Some(server.id.clone()),
            draft,
        })
        .await;
    rig.send(&running, &format!("{WRITE_TOOL} {{}}")).await;
    rig.turn(Decision::AllowOnce).await;
    rig.start("merhaba", None).await;
    rig.turn(Decision::Deny).await;

    assert_eq!(rig.calls().len(), 1, "the running session keeps its server");
    assert_eq!(rig.given_servers(0), ["kayit", "phoenix"]);
    assert_eq!(rig.given_servers(1), ["phoenix"], "the yes has fallen");
    let old_yes = rig
        .mcp(McpRequest::SwitchOn {
            id: server.id.clone(),
            fingerprint: server.fingerprint,
        })
        .await;
    assert_eq!(
        old_yes,
        McpReply::Refused {
            refusal: McpRefusal::NotWhatWasSeen
        }
    );

    rig.switch_on(&changed[0]).await;
    rig.start("merhaba", None).await;
    rig.turn(Decision::Deny).await;

    let last = rig.logged("sunucu.jsonl").pop().expect("a start is logged");
    assert_eq!(last["started"][2], "--yeni");
    assert_eq!(last["values"], json!({ "PAROLA": VALUE }), "it is kept");
    rig.core.stop_all_sessions().await;
}

#[tokio::test]
async fn removed_server_leaves_no_value_behind() {
    let rig = rig("silinen").await;
    let server = rig.with_server().await;
    assert_eq!(rig.vault.0.lock().unwrap().len(), 1);

    let left = rig.servers(McpRequest::Remove { id: server.id }).await;

    assert_eq!(left, []);
    assert!(rig.vault.0.lock().unwrap().is_empty());
}

/// Without a project the agent is kept in one folder; a server is a way out
/// of it that no rule about files would see.
#[tokio::test]
async fn session_without_a_project_gets_none_of_the_servers() {
    let mut rig = rig("projesiz").await;
    rig.with_server().await;

    let started = rig.core.start_scratch_session(NewSession {
        agent: AgentKind::Claude,
        cwd: PathBuf::new(),
        prompt: "merhaba".to_owned(),
        model: None,
        definition_id: None,
    });
    let session_id = started.await.expect("the session starts");
    rig.turn(Decision::Deny).await;

    assert_eq!(rig.given_servers(0), ["phoenix"]);
    let ask = Request::StartMcpServer {
        session_id,
        name: "kayit".to_owned(),
    };
    let answer = rig.service.call(Role::Broker, ask).await;
    assert!(answer.is_err(), "{answer:?}");
    rig.core.stop_all_sessions().await;
}
