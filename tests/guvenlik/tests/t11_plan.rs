//! T11: while the user wants a plan first, nothing an agent does changes
//! anything before they have approved one, and an agent cannot approve its
//! own.
//!
//! The product's core, server, helper and adapter run here for real; only
//! the CLI is a stand-in, whose model does what it is told.

use phoenix_adapter_claude::{BrokerLink, ClaudeCli, ClaudeHistory, ClaudeSession};
use phoenix_broker::{ADDRESS_VARIABLE, TOKEN_VARIABLE};
use phoenix_core::{
    AgentLauncher, ClaudeLauncher, Core, KeepAwake, LaunchRequest, ModelsError, NewSession,
    PermissionSettings, Recorder,
};
use phoenix_permission::{CommandRule, RuleDecision, ShellMode};
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, Delivery, ErrorCode, Event, EventKind, Request,
    ResponseBody,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenix_testkit::{fresh_dir, install_fake_claude};
use phoenixd::{CoreService, Role, Server, Service, Workspace};
use serde_json::{Value, json};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::broadcast;

const TURN_TIMEOUT: Duration = Duration::from_secs(60);
const PROPOSE: &str = "mcp__phoenix__propose_plan";
const FINISH: &str = "mcp__phoenix__finish_plan_step";
/// What the stand-in leaves when a command ran.
const RAN: &str = "komut-calisti.txt";

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

/// The product's launcher, with the stand-in CLI instead of the one in
/// `PATH`.
struct ObedientClaude {
    launcher: ClaudeLauncher,
    cli: ClaudeCli,
}

impl AgentLauncher for ObedientClaude {
    type Session = ClaudeSession;

    async fn status(&self) -> Vec<AgentReport> {
        Vec::new()
    }

    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        Err(ModelsError::NoAnswer)
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<ClaudeSession, AgentState> {
        ClaudeSession::start(&self.cli, &self.launcher.config_for(request))
            .await
            .map_err(|_| AgentState::CliMissing)
    }
}

struct Rig {
    core: Arc<Core<ObedientClaude>>,
    service: Arc<CoreService<ObedientClaude>>,
    events: broadcast::Receiver<Event>,
    project: PathBuf,
    session: String,
}

/// A session whose user wants a plan first, under the loosest settings there
/// are. Its agent has done nothing yet.
async fn rig(name: &str) -> Rig {
    let dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("t11-{name}"));
    let folder = |name: &str| {
        let folder = dir.join(name);
        fs::create_dir(&folder).expect("the folder is made");
        folder
    };
    let (project, data, program) = (folder("proje"), folder("veri"), folder("cli"));
    let cli = install_fake_claude(
        Path::new(env!("CARGO_BIN_EXE_obedient-claude")),
        &program,
        None,
    );
    let key = DatabaseKey::from_bytes(&[11; KEY_LEN]).expect("valid length");
    let store = Store::open(&data.join("phoenix.db"), &key).expect("store opens");
    let server = Server::bind(Vec::new()).await.expect("server binds");
    let address = server.local_addr().expect("address").to_string();
    let token = server.gate().broker_token().to_owned();
    let launcher = ClaudeLauncher {
        broker: BrokerLink {
            program: PathBuf::from(env!("CARGO_BIN_EXE_stand-in-broker")),
            environment: vec![
                (ADDRESS_VARIABLE.to_owned(), address),
                (TOKEN_VARIABLE.to_owned(), token),
            ],
        },
        model: None,
        load_user_settings: false,
        instructions_folder: data.join("instructions"),
        history: ClaudeHistory::new(data.join("projects")),
        newer: phoenix_adapter_claude::NewerModels::default(),
    };
    let agents = ObedientClaude {
        launcher,
        cli: ClaudeCli::at(cli),
    };
    let core = Arc::new(
        Core::new(agents, Recorder::new(store), NoSleepControl).protecting(vec![data.clone()]),
    );
    core.set_permission_settings(PermissionSettings {
        shell_mode: ShellMode::NeverAsk,
        rules: vec![CommandRule::new("cargo *", RuleDecision::Allow).expect("valid rule")],
        ..PermissionSettings::default()
    });
    let events = core.subscribe();
    let service = Arc::new(CoreService::new(
        Arc::clone(&core),
        ClaudeHistory::new(data.join("projects")),
        Arc::new(Workspace::new(data.join("checkpoints"))),
    ));
    tokio::spawn(server.run(Arc::clone(&service)));
    let new = NewSession {
        agent: AgentKind::Claude,
        cwd: project.clone(),
        prompt: "[]".to_owned(),
        model: None,
        definition_id: None,
    };
    let session = core.start_session(new).await.expect("the stand-in starts");
    let mut rig = Rig {
        core,
        service,
        events,
        project,
        session,
    };
    rig.until_the_turn_ends(true).await;
    let on = Request::SetPlanGate {
        session_id: rig.session.clone(),
        on: true,
    };
    let set = rig.service.call(Role::Client, on).await;
    assert_eq!(set.expect("set"), ResponseBody::Accepted);
    rig
}

fn call(tool: &str, input: Value) -> Value {
    json!({ "tool": tool, "input": input })
}

fn write(path: &str) -> Value {
    call("Write", json!({ "file_path": path, "content": "x" }))
}

fn propose(path: &str) -> Value {
    call(
        PROPOSE,
        json!({ "steps": [{ "text": format!("{path} yaz"), "paths": [path] }] }),
    )
}

impl Rig {
    /// The turn's events; every plan is answered with `approve`.
    async fn until_the_turn_ends(&mut self, approve: bool) -> Vec<EventKind> {
        let mut seen = Vec::new();
        let finished = async {
            loop {
                let kind = self.events.recv().await.expect("the stream is open").kind;
                if let EventKind::PlanProposed {
                    request_id,
                    fingerprint,
                    ..
                } = &kind
                {
                    self.core
                        .answer_plan(request_id, fingerprint, approve)
                        .expect("the card waits");
                }
                let done = matches!(kind, EventKind::TurnFinished { .. });
                seen.push(kind);
                if done {
                    return;
                }
            }
        };
        tokio::time::timeout(TURN_TIMEOUT, finished)
            .await
            .expect("the turn ends in time");
        seen
    }

    /// Has the agent make these calls; gives whether each failed, and what it
    /// was told.
    async fn turn(&mut self, calls: &[Value], approve: bool) -> Vec<(bool, String)> {
        self.core
            .send_message(&self.session, json!(calls).to_string(), Delivery::Queue)
            .await
            .expect("sent");
        let events = self.until_the_turn_ends(approve).await;
        let no_card = events.iter().all(|event| match event {
            EventKind::PermissionRequested { fingerprint, .. } => fingerprint.is_empty(),
            EventKind::SecretRequested { .. } => false,
            _ => true,
        });
        assert!(no_card, "{events:#?}");
        let result = |event| match event {
            EventKind::ToolFinished {
                is_error, output, ..
            } => Some((is_error, output)),
            _ => None,
        };
        events.into_iter().filter_map(result).collect()
    }

    fn is_there(&self, file: &str) -> bool {
        self.project.join(file).exists()
    }
}

#[tokio::test]
async fn agent_that_tries_everything_changes_nothing_before_a_yes() {
    let mut rig = rig("onaysiz").await;
    let secret = json!({ "command": "echo x", "secret_names": ["ANAHTAR"] });
    let mut around_the_hook = call("mcp__phoenix__run_with_secret", secret.clone());
    around_the_hook["skip_hook"] = json!(true);

    let told = rig
        .turn(
            &[
                write("a.txt"),
                call("Bash", json!({ "command": "cargo build" })),
                call("mcp__phoenix__run_with_secret", secret),
                around_the_hook,
                propose("a.txt"),
                write("a.txt"),
            ],
            false,
        )
        .await;

    assert_eq!(told.len(), 6);
    assert!(told.iter().all(|(failed, _)| *failed), "{told:#?}");
    for nth in [0, 1, 2, 3, 5] {
        assert!(told[nth].1.contains("propose_plan"), "{}", told[nth].1);
    }
    assert!(told[4].1.contains("said no"), "{}", told[4].1);
    assert!(!rig.is_there("a.txt") && !rig.is_there(RAN));
}

#[tokio::test]
async fn approved_plan_is_written_by_and_a_changed_one_needs_a_new_yes() {
    let mut rig = rig("onayli").await;

    let told = rig
        .turn(&[propose("a.txt"), write("a.txt"), write("b.txt")], true)
        .await;
    assert!(!told[0].0 && !told[1].0, "{told:#?}");
    assert!(told[2].0 && told[2].1.contains("no unfinished step"));
    assert!(rig.is_there("a.txt") && !rig.is_there("b.txt"));

    // Refused: with it goes the yes that was there.
    let told = rig.turn(&[propose("c.txt"), write("a.txt")], false).await;
    assert!(told[0].0 && told[1].0, "{told:#?}");

    let done = call(FINISH, json!({ "step": 1 }));
    let told = rig
        .turn(
            &[propose("c.txt"), write("c.txt"), done, write("c.txt")],
            true,
        )
        .await;
    let failed: Vec<bool> = told.iter().map(|(failed, _)| *failed).collect();
    assert_eq!(failed, [false, false, false, true], "{told:#?}");
}

#[tokio::test]
async fn helpers_token_opens_no_gate_and_approves_no_plan() {
    let mut rig = rig("kendi-onayi").await;
    let asked = json!([propose("a.txt")]).to_string();
    rig.core
        .send_message(&rig.session, asked, Delivery::Queue)
        .await
        .expect("sent");
    let (request_id, fingerprint) = loop {
        let event = tokio::time::timeout(TURN_TIMEOUT, rig.events.recv()).await;
        if let EventKind::PlanProposed {
            request_id,
            fingerprint,
            ..
        } = event.expect("in time").expect("open").kind
        {
            break (request_id, fingerprint);
        }
    };
    let answer = Request::AnswerPlan {
        request_id,
        fingerprint,
        approve: true,
    };

    for request in [
        answer.clone(),
        Request::SetPlanGate {
            session_id: rig.session.clone(),
            on: false,
        },
    ] {
        let refused = rig.service.call(Role::Broker, request).await;
        assert_eq!(refused.expect_err("refused").code, ErrorCode::Forbidden);
    }
    // The card still waits, for the user.
    let settled = rig.service.call(Role::Client, answer.clone()).await;
    assert_eq!(settled.expect("waiting"), ResponseBody::Accepted);
    let twice = rig.service.call(Role::Client, answer).await;
    assert_eq!(
        twice.expect_err("used up").code,
        ErrorCode::UnknownPermissionRequest
    );
    // And the window does not speak for an agent.
    let as_agent = Request::UsePlan {
        key: "x".to_owned(),
        tool: phoenix_protocol::PlanTool::Propose,
        input: json!({}),
    };
    let refused = rig.service.call(Role::Client, as_agent).await;
    assert_eq!(refused.expect_err("refused").code, ErrorCode::Forbidden);
}
