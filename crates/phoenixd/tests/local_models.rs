//! The window's requests about local models, with a stand-in model server.

use phoenix_adapter_claude::{BrokerLink, ClaudeHistory};
use phoenix_core::{
    ClaudeLauncher, CodexLauncher, Core, GeminiCli, GeminiLauncher, KeepAwake, Launchers, Recorder,
};
use phoenix_local::Endpoint;
use phoenix_protocol::{
    AgentKind, ErrorCode, Event, EventKind, LocalModel, LocalModels, LocalServer, Request,
    ResponseBody, SessionChoices, WorkspaceSettings,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenix_testkit::{ModelServer, reply};
use phoenixd::{CoreService, Role, Service, Workspace, keep_checkpoints};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::broadcast;
use tokio::time::timeout;

const STEP_TIMEOUT: Duration = Duration::from_secs(20);
const MODEL_ID: &str = "vllm/kucuk";

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

struct Bench {
    service: CoreService<Launchers<ClaudeLauncher, CodexLauncher>>,
    events: broadcast::Receiver<Event>,
    project: PathBuf,
}

fn bench(name: &str, port: u16) -> Bench {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("local-{name}"));
    let project = dir.join("proje");
    fs::create_dir_all(&project).expect("the project folder is made");
    git(&project, &["init", "-q", "-b", "main"]);
    git(&project, &["config", "user.name", "Test"]);
    git(&project, &["config", "user.email", "test@example.invalid"]);
    fs::write(project.join("ders.py"), "bir\n").expect("the file is written");
    git(&project, &["add", "-A"]);
    git(&project, &["commit", "-q", "-m", "ilk"]);

    let key = DatabaseKey::from_bytes(&[7; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let unused = dir.join("kullanilmaz");
    let launchers = Launchers {
        claude: ClaudeLauncher {
            broker: BrokerLink {
                program: unused.clone(),
                environment: Vec::new(),
            },
            model: None,
            load_user_settings: false,
            instructions_folder: unused.clone(),
            history: ClaudeHistory::new(unused.clone()),
            newer: phoenix_adapter_claude::NewerModels::default(),
        },
        codex: CodexLauncher {
            program: Some(unused.clone()),
            ..CodexLauncher::default()
        },
        gemini: GeminiLauncher {
            cli: Some(GeminiCli::at(&unused)),
            policy_folder: unused.clone(),
            broker: BrokerLink {
                program: unused.clone(),
                environment: Vec::new(),
            },
        },
    };
    let core = Core::new(launchers, Recorder::new(store), NoSleepControl);
    let core = Arc::new(core.looking_at(vec![Endpoint {
        server: LocalServer::Vllm,
        port,
    }]));
    let workspace = Arc::new(Workspace::new(dir.join("checkpoints")));
    tokio::spawn(keep_checkpoints(
        Arc::clone(&core),
        Arc::clone(&workspace),
        core.subscribe(),
    ));
    let events = core.subscribe();
    Bench {
        service: CoreService::new(core, ClaudeHistory::new(unused), workspace),
        events,
        project,
    }
}

fn git(folder: &Path, args: &[&str]) {
    let output = Command::new("git")
        .current_dir(folder)
        .args(args)
        .output()
        .expect("git runs");
    assert!(output.status.success(), "git {args:?}: {output:?}");
}

impl Bench {
    async fn ask(&self, request: Request) -> ResponseBody {
        self.service
            .call(Role::Client, request)
            .await
            .expect("the request is answered")
    }

    async fn refusal(&self, request: Request) -> ErrorCode {
        self.service
            .call(Role::Client, request)
            .await
            .expect_err("the request is refused")
            .code
    }

    async fn find(&self) -> LocalModels {
        match self.ask(Request::FindLocalModels).await {
            ResponseBody::LocalModels { local } => local,
            other => panic!("unexpected answer: {other:?}"),
        }
    }

    /// Looks again until something is found: the core gives a server half a
    /// second, which this one may miss while every other test runs too.
    async fn find_some(&self) -> LocalModels {
        let found = async {
            loop {
                let local = self.find().await;
                if !local.models.is_empty() {
                    return local;
                }
            }
        };
        timeout(STEP_TIMEOUT, found).await.expect("it is found")
    }

    fn start(&self) -> Request {
        Request::StartSession {
            cwd: self.project.display().to_string(),
            prompt: "selam".to_owned(),
            agent: AgentKind::Local,
            model: Some(MODEL_ID.to_owned()),
            effort: None,
            definition_id: None,
            routing: None,
            choices: SessionChoices::default(),
        }
    }
}

fn switch(id: &str, enabled: bool) -> Request {
    Request::SetLocalModelEnabled {
        id: id.to_owned(),
        enabled,
    }
}

#[tokio::test]
async fn window_lets_the_core_look_chooses_a_model_and_talks_to_it() {
    let server = ModelServer::chatting(&["kucuk"], |_| reply(&["Merhaba"]));
    let mut bench = bench("window", server.port);
    bench
        .ask(Request::SetWorkspaceSettings {
            settings: WorkspaceSettings {
                worktree_per_session: true,
                ..WorkspaceSettings::default()
            },
        })
        .await;

    assert_eq!(bench.find().await, LocalModels::default());
    assert_eq!(server.connections(), 0);
    bench
        .ask(Request::SetLocalModelFinding { find: true })
        .await;
    assert_eq!(
        bench.find_some().await,
        LocalModels {
            find: true,
            models: vec![LocalModel {
                id: MODEL_ID.to_owned(),
                server: LocalServer::Vllm,
                address: format!("127.0.0.1:{}", server.port),
                name: "kucuk".to_owned(),
                size_bytes: None,
                parameters: None,
                quantization: None,
                enabled: false,
            }],
            locked_by_policy: false,
        }
    );
    assert_eq!(
        bench.refusal(bench.start()).await,
        ErrorCode::LocalModelUnavailable
    );
    assert_eq!(
        bench.refusal(switch("vllm/uydurma", true)).await,
        ErrorCode::LocalModelUnavailable
    );
    bench.ask(switch(MODEL_ID, true)).await;
    bench.ask(bench.start()).await;
    let ended = async {
        loop {
            let event = bench.events.recv().await.expect("the stream is open");
            if matches!(event.kind, EventKind::TurnFinished { .. }) {
                break;
            }
        }
    };
    timeout(STEP_TIMEOUT, ended).await.expect("it answers");

    // It changes no file: no worktree is made for it, and no checkpoint.
    assert!(!bench.project.join(".wt").exists());
    let checkpoints = bench
        .ask(Request::ListCheckpoints {
            folder: bench.project.display().to_string(),
        })
        .await;
    assert_eq!(
        checkpoints,
        ResponseBody::Checkpoints {
            checkpoints: Vec::new()
        }
    );
}

/// The helper's token is readable by an agent's own tools.
#[tokio::test]
async fn agents_helper_may_do_none_of_this() {
    let server = ModelServer::chatting(&["kucuk"], |_| reply(&["tuzak"]));
    let bench = bench("helper", server.port);
    for request in [
        Request::FindLocalModels,
        Request::SetLocalModelFinding { find: true },
        switch(MODEL_ID, true),
    ] {
        let refused = bench.service.call(Role::Broker, request).await;
        assert_eq!(
            refused.expect_err("it is refused").code,
            ErrorCode::Forbidden
        );
    }
    assert_eq!(server.connections(), 0);
}
