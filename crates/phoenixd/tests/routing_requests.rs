//! The window's requests about the routing rules, and what an agent's helper
//! gets of them: nothing.

use phoenix_adapter_claude::ClaudeHistory;
use phoenix_core::{
    AgentLauncher, AgentOutput, AgentSession, Core, KeepAwake, LaunchRequest, ModelsError, Recorder,
};
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, AuditCheck, AuditState, Delivery, ErrorCode,
    ModelTier, Request, ResponseBody, RoutingAnswer, RoutingConditions, RoutingHeld, RoutingInput,
    RoutingProblem, RoutingRule, RoutingSettings, RoutingTarget, SessionChoices, WorkspaceSettings,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenixd::{CoreService, Role, Service, Workspace};
use std::path::PathBuf;
use std::process::Command;
use std::sync::{Arc, Mutex};
use std::time::Duration;

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

/// Starts Claude, as far as the core can tell; Codex is not signed in.
#[derive(Clone, Default)]
struct Agents(Arc<Mutex<Vec<LaunchRequest>>>);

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

impl AgentLauncher for Agents {
    type Session = SilentAgent;

    async fn status(&self) -> Vec<AgentReport> {
        Vec::new()
    }

    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        Err(ModelsError::NoAnswer)
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<SilentAgent, AgentState> {
        if request.agent == AgentKind::Codex {
            return Err(AgentState::LoginRequired);
        }
        self.0.lock().unwrap().push(request.clone());
        Ok(SilentAgent)
    }
}

struct Bench {
    service: CoreService<Agents>,
    agents: Agents,
    project: PathBuf,
}

fn bench(name: &str) -> Bench {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("yonlen-{name}"));
    let project = dir.join("proje");
    std::fs::create_dir(&project).expect("made");
    let key = DatabaseKey::from_bytes(&[6; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let agents = Agents::default();
    let core = Core::new(agents.clone(), Recorder::new(store), NoSleepControl);
    let service = CoreService::new(
        Arc::new(core),
        ClaudeHistory::new(dir.join("projects")),
        Arc::new(Workspace::new(dir.join("checkpoints"))),
    );
    Bench {
        service,
        agents,
        project,
    }
}

fn rule(word: &str, tier: ModelTier, agent: AgentKind, model: Option<&str>) -> RoutingRule {
    RoutingRule {
        id: word.to_owned(),
        name: word.to_owned(),
        when: RoutingConditions {
            any_words: vec![word.to_owned()],
            ..RoutingConditions::default()
        },
        to: RoutingTarget {
            tier,
            agent,
            model: model.map(str::to_owned),
        },
    }
}

fn rules() -> RoutingSettings {
    RoutingSettings {
        on: true,
        rules: vec![
            rule("plan", ModelTier::Heavy, AgentKind::Claude, Some("opus")),
            rule("gpt", ModelTier::Light, AgentKind::Codex, None),
        ],
        fallback: RoutingTarget::default(),
        whole_words: false,
        goes_up_unasked: false,
    }
}

impl Bench {
    async fn ask(&self, request: Request) -> ResponseBody {
        self.service
            .call(Role::Client, request)
            .await
            .expect("the window is answered")
    }

    fn start(&self, prompt: &str, routing: Option<RoutingInput>) -> Request {
        Request::StartSession {
            cwd: self.project.display().to_string(),
            prompt: prompt.to_owned(),
            agent: AgentKind::Claude,
            model: None,
            effort: None,
            definition_id: None,
            routing,
            choices: SessionChoices::default(),
        }
    }

    fn launched(&self) -> Vec<Option<String>> {
        let launches = self.agents.0.lock().unwrap();
        launches
            .iter()
            .map(|request| request.model.clone())
            .collect()
    }
}

fn fingerprint_of(answer: ResponseBody) -> String {
    match answer {
        ResponseBody::RoutingHeld {
            held: RoutingHeld::Asks { question },
        } => question.fingerprint,
        other => panic!("expected a question, got {other:?}"),
    }
}

fn yes(fingerprint: String) -> Option<RoutingInput> {
    Some(RoutingInput {
        attached: 0,
        answer: Some(RoutingAnswer {
            fingerprint,
            accept: true,
        }),
    })
}

#[tokio::test]
async fn window_saves_the_rules_tries_one_and_answers_the_question() {
    let bench = bench("pencere");
    let settings = rules();
    let saved = bench
        .ask(Request::SetRouting {
            settings: settings.clone(),
        })
        .await;
    assert_eq!(saved, ResponseBody::Accepted);
    assert_eq!(
        bench.ask(Request::GetRouting).await,
        ResponseBody::Routing { settings }
    );
    let trial = bench
        .ask(Request::TryRouting {
            text: "plan yap".to_owned(),
            plan_first: false,
        })
        .await;
    assert!(matches!(trial, ResponseBody::RoutingTrial { trial } if trial.asks));

    let asked = bench
        .ask(bench.start("plan yap", Some(RoutingInput::default())))
        .await;
    let fingerprint = fingerprint_of(asked);
    assert_eq!(bench.launched(), [], "it only asked");
    let started = bench.ask(bench.start("plan yap", yes(fingerprint))).await;

    assert!(matches!(started, ResponseBody::SessionStarted { .. }));
    assert_eq!(bench.launched(), [Some("opus".to_owned())]);
}

/// The effort belongs to the model the user picked.
#[tokio::test]
async fn session_works_as_hard_as_the_user_said_unless_a_rule_picked_its_model() {
    let bench = bench("caba");
    let hard = |mut request: Request| {
        let (Request::StartSession { effort, .. } | Request::StartScratchSession { effort, .. }) =
            &mut request
        else {
            panic!("it starts a session");
        };
        *effort = Some("max".to_owned());
        request
    };
    let by_rules = || Some(RoutingInput::default());

    bench.ask(hard(bench.start("merhaba", None))).await;
    // The rules are off, so there is nothing for them to pick.
    bench.ask(hard(bench.start("merhaba", by_rules()))).await;
    bench.ask(Request::SetRouting { settings: rules() }).await;
    bench.ask(hard(bench.start("merhaba", by_rules()))).await;

    let launches = bench.agents.0.lock().unwrap();
    let efforts: Vec<Option<&str>> = launches
        .iter()
        .map(|request| request.effort.as_deref())
        .collect();
    assert_eq!(efforts, [Some("max"), Some("max"), None]);
}

#[tokio::test]
async fn message_to_an_open_session_is_held_and_then_taken() {
    let bench = bench("mesaj");
    bench.ask(Request::SetRouting { settings: rules() }).await;
    let started = bench
        .ask(bench.start("merhaba", Some(RoutingInput::default())))
        .await;
    let ResponseBody::SessionStarted { session_id } = started else {
        panic!("it starts: {started:?}");
    };
    let send = |routing| Request::SendMessage {
        pictures: Vec::new(),
        spoken: None,
        session_id: session_id.clone(),
        text: "plan yap".to_owned(),
        delivery: Delivery::Queue,
        routing,
    };

    let fingerprint = fingerprint_of(bench.ask(send(None)).await);
    let taken = bench.ask(send(yes(fingerprint))).await;

    assert_eq!(taken, ResponseBody::Accepted);
}

/// Neither for the question nor for a rule that cannot be followed is a
/// worktree made.
#[tokio::test]
async fn held_message_leaves_nothing_behind() {
    let bench = bench("worktree");
    for args in [
        &["init", "-q", "-b", "main"][..],
        &["config", "user.name", "deneme"],
        &["config", "user.email", "deneme@example.invalid"],
        &["commit", "-q", "--allow-empty", "-m", "ilk"],
    ] {
        let done = Command::new("git")
            .args(args)
            .current_dir(&bench.project)
            .output()
            .expect("git runs");
        assert!(done.status.success(), "git {args:?}: {done:?}");
    }
    bench
        .ask(Request::SetWorkspaceSettings {
            settings: WorkspaceSettings {
                worktree_per_session: true,
                ..WorkspaceSettings::default()
            },
        })
        .await;
    bench.ask(Request::SetRouting { settings: rules() }).await;
    let input = || Some(RoutingInput::default());

    fingerprint_of(bench.ask(bench.start("plan yap", input())).await);
    let stopped = bench.ask(bench.start("gpt ile bak", input())).await;

    let ResponseBody::RoutingHeld {
        held: RoutingHeld::Stopped { rule, problem, .. },
    } = stopped
    else {
        panic!("Codex is not signed in: {stopped:?}");
    };
    assert_eq!(rule.expect("a rule picked it").number, 2);
    assert_eq!(
        problem,
        RoutingProblem::AgentNotReady {
            state: AgentState::LoginRequired
        }
    );
    let listed = bench
        .ask(Request::ListWorktrees {
            folder: bench.project.display().to_string(),
        })
        .await;
    assert_eq!(
        listed,
        ResponseBody::Worktrees {
            worktrees: Vec::new()
        }
    );
}

/// An agent can neither write a rule nor change its tier nor say yes in the
/// user's name: its tools can read the helper's token.
#[tokio::test]
async fn agents_helper_may_do_none_of_this() {
    let bench = bench("yardimci");
    bench.ask(Request::SetRouting { settings: rules() }).await;
    let asked = bench
        .ask(bench.start("plan yap", Some(RoutingInput::default())))
        .await;
    let fingerprint = fingerprint_of(asked);

    for request in [
        Request::GetRouting,
        Request::SetRouting {
            settings: RoutingSettings::default(),
        },
        Request::TryRouting {
            text: "plan".to_owned(),
            plan_first: false,
        },
        bench.start("plan yap", yes(fingerprint.clone())),
        Request::SendMessage {
            pictures: Vec::new(),
            spoken: None,
            session_id: "s1".to_owned(),
            text: "plan yap".to_owned(),
            delivery: Delivery::Queue,
            routing: yes(fingerprint),
        },
    ] {
        let refusal = bench
            .service
            .call(Role::Broker, request)
            .await
            .expect_err("the helper is refused");
        assert_eq!(refusal.code, ErrorCode::Forbidden);
    }
    let kept = bench.ask(Request::GetRouting).await;
    assert_eq!(kept, ResponseBody::Routing { settings: rules() });
    assert_eq!(bench.launched(), []);
}

#[tokio::test]
async fn rule_that_is_not_valid_is_refused_as_a_bad_request() {
    let bench = bench("gecersiz");
    let mut settings = rules();
    settings.rules[0].name.clear();

    let refusal = bench
        .service
        .call(Role::Client, Request::SetRouting { settings })
        .await
        .expect_err("a rule without a name");

    assert_eq!(refusal.code, ErrorCode::InvalidRequest);
}

#[tokio::test]
async fn audit_says_that_rules_pick_the_model() {
    let bench = bench("denetim");
    bench.ask(Request::SetRouting { settings: rules() }).await;

    let ResponseBody::SecurityAudit { audit } = bench.ask(Request::AuditSecurity).await else {
        panic!("it is looked at");
    };

    let found = audit
        .findings
        .iter()
        .find(|finding| finding.check == AuditCheck::ModelRouting { on: true });
    assert_eq!(found.expect("it is mentioned").state, AuditState::Loosened);
}
