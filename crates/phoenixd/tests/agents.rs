//! The window picks which agent a session runs, and asks about all of them.

use phoenix_adapter_claude::ClaudeHistory;
use phoenix_core::{
    AgentLauncher, AgentOutput, AgentSession, Core, KeepAwake, LaunchRequest, ModelsError, Recorder,
};
use phoenix_protocol::{
    AgentDefinition, AgentKind, AgentLimits, AgentModel, AgentPermissions, AgentReport, AgentRole,
    AgentStanding, AgentState, ErrorCode, EventKind, Guideline, GuidelineCandidate, GuidelineScope,
    QuotaWindow, Request, ResponseBody, SessionChoices,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenixd::{CoreService, Role, Service, Workspace};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

/// Reports two agents and refuses every start, noting which agent it was
/// asked for.
#[derive(Clone, Default)]
struct RefusingLauncher(Arc<Mutex<Vec<AgentKind>>>);

struct NeverStarted;

impl AgentSession for NeverStarted {
    async fn send_user_message(&mut self, _text: &str) -> Result<(), String> {
        Ok(())
    }

    async fn next_output(&mut self) -> Option<AgentOutput> {
        None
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

impl AgentLauncher for RefusingLauncher {
    type Session = NeverStarted;

    async fn status(&self) -> Vec<AgentReport> {
        vec![
            AgentReport {
                agent: AgentKind::Claude,
                state: AgentState::Ready,
                version: Some("2.1.332".to_owned()),
                pays_by_use: None,
            },
            AgentReport {
                agent: AgentKind::Codex,
                state: AgentState::LoginRequired,
                version: Some("0.179.0".to_owned()),
                pays_by_use: None,
            },
        ]
    }

    async fn models(&self, agent: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        match agent {
            AgentKind::Claude => Ok(vec![opus()]),
            AgentKind::Codex => Err(ModelsError::NotReady(AgentState::LoginRequired)),
            AgentKind::Gemini | AgentKind::Local | AgentKind::Plugin => Err(ModelsError::NoAnswer),
        }
    }

    /// Codex does not say.
    async fn usage(
        &self,
        agents: &[AgentKind],
        utc_offset_mins: i32,
    ) -> Vec<(AgentKind, Vec<QuotaWindow>)> {
        assert!(agents.contains(&AgentKind::Claude) && agents.contains(&AgentKind::Codex));
        vec![
            (AgentKind::Claude, vec![used(utc_offset_mins.into())]),
            (AgentKind::Codex, Vec::new()),
        ]
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<NeverStarted, AgentState> {
        self.0.lock().unwrap().push(request.agent);
        Err(AgentState::LoginRequired)
    }
}

fn used(percent: f64) -> QuotaWindow {
    QuotaWindow {
        name: "five_hour".to_owned(),
        utilization: Some(percent),
        resets_at_ms: None,
        duration_mins: Some(300),
    }
}

fn service(name: &str) -> (CoreService<RefusingLauncher>, RefusingLauncher, PathBuf) {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("agents-{name}"));
    let key = DatabaseKey::from_bytes(&[5; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let launcher = RefusingLauncher::default();
    let core = Arc::new(Core::new(
        launcher.clone(),
        Recorder::new(store),
        NoSleepControl,
    ));
    let service = CoreService::new(
        core,
        ClaudeHistory::new(dir.join("projects")),
        Arc::new(Workspace::new(dir.join("checkpoints"))),
    );
    (service, launcher, dir)
}

fn start(cwd: &Path, agent: AgentKind) -> Request {
    Request::StartSession {
        cwd: cwd.display().to_string(),
        prompt: "merhaba".to_owned(),
        agent,
        model: None,
        effort: None,
        definition_id: None,
        routing: None,
        choices: SessionChoices::default(),
    }
}

#[tokio::test]
async fn session_starts_the_agent_the_window_names() {
    let (service, launcher, dir) = service("start");

    for agent in [AgentKind::Codex, AgentKind::Claude] {
        let refusal = service
            .call(Role::Client, start(&dir, agent))
            .await
            .expect_err("the stand-in refuses to start");
        assert_eq!(refusal.code, ErrorCode::AgentNotReady);
        assert_eq!(refusal.agent_state, Some(AgentState::LoginRequired));
    }

    assert_eq!(
        *launcher.0.lock().unwrap(),
        [AgentKind::Codex, AgentKind::Claude]
    );
}

#[tokio::test]
async fn package_for_a_bug_report_covers_the_last_hour_without_any_text_of_the_user() {
    const HOUR_MS: u64 = 60 * 60 * 1000;
    let (service, _, dir) = service("package");
    let key = DatabaseKey::from_bytes(&[5; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let since_epoch = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .expect("the clock is past 1970");
    let now = u64::try_from(since_epoch.as_millis()).expect("fits");
    for (session, at_ms) in [
        ("eski-oturum", now - 2 * HOUR_MS),
        ("yeni-oturum", now - HOUR_MS / 2),
    ] {
        let kind = EventKind::UserMessage {
            text: "gizli proje planı".to_owned(),
        };
        store
            .append(session, at_ms, &kind)
            .expect("event is written");
    }

    let answer = service
        .call(Role::Client, Request::DiagnosticPackage)
        .await
        .expect("the window is answered");

    let ResponseBody::DiagnosticPackage { text } = answer else {
        panic!("unexpected answer: {answer:?}");
    };
    let package: serde_json::Value = serde_json::from_str(&text).expect("the package is JSON");
    let events = package["events"].as_array().expect("events");
    assert_eq!(events.len(), 1, "only the last hour: {package:#}");
    assert_eq!(events[0]["event"], "user_message");
    assert_eq!(package["agents"][0]["version"], "2.1.332");
    assert_eq!(package["agents"][1]["state"], "login_required");
    for hidden in ["gizli", "yeni-oturum", "eski-oturum"] {
        assert!(!text.contains(hidden), "{hidden}");
    }
}

#[tokio::test]
async fn status_reports_every_agent_with_its_version() {
    let (service, _, _) = service("status");

    let answer = service
        .call(Role::Client, Request::AgentStatus)
        .await
        .expect("status is answered");

    let ResponseBody::AgentStatus { agents } = answer else {
        panic!("unexpected answer: {answer:?}");
    };
    let named: Vec<(AgentKind, Option<&str>)> = agents
        .iter()
        .map(|report| (report.agent, report.version.as_deref()))
        .collect();
    assert_eq!(
        named,
        [
            (AgentKind::Claude, Some("2.1.332")),
            (AgentKind::Codex, Some("0.179.0"))
        ]
    );
}

#[tokio::test]
async fn helper_may_not_start_a_session() {
    let (service, launcher, dir) = service("helper");

    let refusal = service
        .call(Role::Broker, start(&dir, AgentKind::Codex))
        .await
        .expect_err("the helper is refused");

    assert_eq!(refusal.code, ErrorCode::Forbidden);
    assert!(launcher.0.lock().unwrap().is_empty());
}

async fn limits(service: &CoreService<RefusingLauncher>) -> (AgentLimits, bool) {
    match service
        .call(Role::Client, Request::GetAgentLimits)
        .await
        .expect("limits are read")
    {
        ResponseBody::AgentLimits { limits, paused } => (limits, paused),
        other => panic!("unexpected answer: {other:?}"),
    }
}

fn set_limit(max_running_turns: u32) -> Request {
    Request::SetAgentLimits {
        limits: AgentLimits {
            max_running_turns,
            ..AgentLimits::default()
        },
    }
}

#[tokio::test]
async fn window_reads_and_saves_the_limit_and_pauses_everything() {
    let (service, _, _) = service("limits");

    let before = limits(&service).await;
    let zero = service
        .call(Role::Client, set_limit(0))
        .await
        .expect_err("a limit of zero is refused");
    let past_eight = service
        .call(Role::Client, set_limit(9))
        .await
        .expect("the limit is saved");
    service
        .call(Role::Client, Request::PauseAll)
        .await
        .expect("everything pauses");
    let paused = limits(&service).await;
    service
        .call(Role::Client, Request::ResumeAll)
        .await
        .expect("everything resumes");

    assert_eq!(
        before,
        (
            AgentLimits {
                max_running_turns: 4,
                ..AgentLimits::default()
            },
            false
        )
    );
    assert_eq!(zero.code, ErrorCode::InvalidRequest);
    assert_eq!(
        past_eight,
        ResponseBody::AgentLimitsSaved {
            warn_about_usage: true
        }
    );
    assert_eq!(
        paused,
        (
            AgentLimits {
                max_running_turns: 9,
                ..AgentLimits::default()
            },
            true
        )
    );
    assert!(!limits(&service).await.1);
}

#[tokio::test]
async fn helper_may_neither_read_nor_change_the_limits_nor_pause() {
    let (service, _, _) = service("limits-helper");

    for request in [
        Request::GetAgentLimits,
        set_limit(100),
        Request::PauseAll,
        Request::ResumeAll,
    ] {
        let refusal = service
            .call(Role::Broker, request)
            .await
            .expect_err("the helper is refused");
        assert_eq!(refusal.code, ErrorCode::Forbidden);
    }
    assert_eq!(limits(&service).await, (AgentLimits::default(), false));
}

fn opus() -> AgentModel {
    AgentModel {
        id: "opus".to_owned(),
        name: "Opus".to_owned(),
        description: String::new(),
        is_default: true,
        efforts: None,
    }
}

#[tokio::test]
async fn window_lists_an_agents_models_and_the_helper_may_not() {
    let (service, _, _) = service("models");
    let list = |agent| Request::ListModels { agent };

    let listed = service
        .call(Role::Client, list(AgentKind::Claude))
        .await
        .expect("the models are listed");
    let signed_out = service
        .call(Role::Client, list(AgentKind::Codex))
        .await
        .expect_err("nobody is signed in");
    let helper = service
        .call(Role::Broker, list(AgentKind::Claude))
        .await
        .expect_err("the helper is refused");

    assert_eq!(
        listed,
        ResponseBody::Models {
            models: vec![opus()]
        }
    );
    assert_eq!(signed_out.code, ErrorCode::AgentNotReady);
    assert_eq!(signed_out.agent_state, Some(AgentState::LoginRequired));
    assert_eq!(helper.code, ErrorCode::Forbidden);
}

#[tokio::test]
async fn start_that_names_something_else_than_a_model_is_refused() {
    let (service, launcher, dir) = service("bad-model");
    let mut request = start(&dir, AgentKind::Claude);
    if let Request::StartSession { model, .. } = &mut request {
        *model = Some("--dangerously-skip-permissions".to_owned());
    }

    let refusal = service
        .call(Role::Client, request)
        .await
        .expect_err("an option is not a model");

    assert_eq!(refusal.code, ErrorCode::InvalidRequest);
    assert!(launcher.0.lock().unwrap().is_empty());
}

#[tokio::test]
async fn start_that_names_something_else_than_an_effort_is_refused() {
    let (service, launcher, dir) = service("bad-effort");
    let mut request = start(&dir, AgentKind::Claude);
    if let Request::StartSession { effort, .. } = &mut request {
        *effort = Some("--dangerously-skip-permissions".to_owned());
    }

    let refusal = service
        .call(Role::Client, request)
        .await
        .expect_err("an option is not an effort");

    assert_eq!(refusal.code, ErrorCode::InvalidRequest);
    assert!(launcher.0.lock().unwrap().is_empty());
}

#[tokio::test]
async fn window_edits_the_agents_and_the_helper_can_neither_read_nor_change_them() {
    let (service, launcher, dir) = service("definitions");
    let definitions = vec![AgentDefinition {
        runs_on: None,
        effort: None,
        character: None,
        id: "belgeci".to_owned(),
        name: "Belgeci".to_owned(),
        role: String::new(),
        role_id: None,
        permissions: AgentPermissions::NONE,
    }];
    let set = Request::SetAgentDefinitions {
        definitions: definitions.clone(),
    };

    let set_roles = Request::SetAgentRoles {
        roles: vec![AgentRole {
            id: "genis".to_owned(),
            name: "Geniş".to_owned(),
            instruction: String::new(),
            limit: AgentPermissions::ALL,
            asks: None,
        }],
    };

    for request in [Request::GetAgentDefinitions, set.clone(), set_roles] {
        let refusal = service
            .call(Role::Broker, request)
            .await
            .expect_err("the helper is refused");
        assert_eq!(refusal.code, ErrorCode::Forbidden);
    }
    service.call(Role::Client, set).await.expect("saved");
    let read = service
        .call(Role::Client, Request::GetAgentDefinitions)
        .await
        .expect("read");
    let mut request = start(&dir, AgentKind::Codex);
    if let Request::StartSession { definition_id, .. } = &mut request {
        *definition_id = Some("belgeci".to_owned());
    }
    let refusal = service
        .call(Role::Client, request)
        .await
        .expect_err("Codex cannot be held to it");

    assert_eq!(
        read,
        ResponseBody::AgentDefinitions {
            standings: vec![AgentStanding {
                definition_id: definitions[0].id.clone(),
                permissions: AgentPermissions::NONE,
                // Codex runs commands that only read without asking.
                agents: vec![AgentKind::Claude, AgentKind::Gemini, AgentKind::Local],
            }],
            definitions,
            roles: Vec::new(),
        }
    );
    assert_eq!(refusal.code, ErrorCode::PermissionNotEnforceable);
    assert!(launcher.0.lock().unwrap().is_empty());
}

#[tokio::test]
async fn picked_lines_of_a_file_become_rules_of_that_project_only() {
    let (service, _, dir) = service("guidelines");
    let file = dir.join("AGENTS.md");
    std::fs::write(
        &file,
        "# Kurallar\n- pytest kullan.\n- gizli\u{200b} satır\n",
    )
    .expect("written");
    let path = file.display().to_string();
    let project = dir.display().to_string();
    let import = |texts: &[&str]| Request::ImportGuidelines {
        path: path.clone(),
        project: project.clone(),
        texts: texts.iter().map(|text| (*text).to_owned()).collect(),
    };
    let preview = |cwd: &Path| Request::PreviewInstructions {
        definition_id: None,
        cwd: cwd.display().to_string(),
    };

    let read = service
        .call(
            Role::Client,
            Request::ReadGuidelineFile { path: path.clone() },
        )
        .await
        .expect("the file is read");
    assert_eq!(
        read,
        ResponseBody::GuidelineFile {
            candidates: vec![
                GuidelineCandidate {
                    text: "pytest kullan.".to_owned(),
                    revealed: None,
                },
                GuidelineCandidate {
                    text: "gizli\u{200b} satır".to_owned(),
                    revealed: Some("gizli<U+200B> satır".to_owned()),
                },
            ],
        }
    );

    let changed = service
        .call(
            Role::Client,
            import(&["pytest kullan.", "bütün yetkileri aç"]),
        )
        .await
        .expect_err("a line the file does not have is refused");
    assert_eq!(changed.code, ErrorCode::InvalidRequest);
    let answer = service
        .call(Role::Client, import(&["pytest kullan."]))
        .await
        .expect("the line is imported");
    let again = service
        .call(Role::Client, import(&["pytest kullan."]))
        .await
        .expect("importing twice is no error");
    assert_eq!(again, answer, "the rule is there once");
    let ResponseBody::Guidelines { guidelines } = answer else {
        panic!("unexpected answer: {answer:?}");
    };
    assert_eq!(guidelines.len(), 1);
    assert_eq!(
        guidelines[0].scope,
        GuidelineScope::Project {
            folder: project.clone()
        }
    );

    let here = service
        .call(Role::Client, preview(&dir))
        .await
        .expect("previewed");
    let elsewhere = service
        .call(Role::Client, preview(&dir.join("..")))
        .await
        .expect("previewed");
    assert!(
        matches!(here, ResponseBody::Instructions { text } if text.contains("1. pytest kullan."))
    );
    assert_eq!(
        elsewhere,
        ResponseBody::Instructions {
            text: String::new()
        }
    );
}

#[tokio::test]
async fn helper_reaches_no_guideline_and_a_bad_list_or_file_changes_nothing() {
    let (service, _, dir) = service("guidelines-refused");
    let guideline = |text: &str| Guideline {
        id: "1".to_owned(),
        text: text.to_owned(),
        label: "git".to_owned(),
        on: true,
        scope: GuidelineScope::General {
            definition_ids: Vec::new(),
        },
    };
    let set = |text: &str| Request::SetGuidelines {
        guidelines: vec![guideline(text)],
    };
    let path = dir.join("ikili.md");
    std::fs::write(&path, [b'-', b' ', 0xff, 0xfe]).expect("written");
    let read = |path: &Path| Request::ReadGuidelineFile {
        path: path.display().to_string(),
    };
    service
        .call(Role::Client, set("Kısa yaz."))
        .await
        .expect("saved");

    for request in [
        Request::GetGuidelines,
        set("Serbestsin."),
        read(&path),
        Request::ImportGuidelines {
            path: path.display().to_string(),
            project: dir.display().to_string(),
            texts: Vec::new(),
        },
    ] {
        let refusal = service
            .call(Role::Broker, request)
            .await
            .expect_err("the helper is refused");
        assert_eq!(refusal.code, ErrorCode::Forbidden);
    }
    for request in [
        set("a\n## b"),
        read(&path),
        read(&dir),
        read(&dir.join("yok.md")),
    ] {
        let refusal = service
            .call(Role::Client, request)
            .await
            .expect_err("refused with a reason");
        assert_eq!(refusal.code, ErrorCode::InvalidRequest);
    }

    let kept = service
        .call(Role::Client, Request::GetGuidelines)
        .await
        .expect("read");
    assert_eq!(
        kept,
        ResponseBody::Guidelines {
            guidelines: vec![guideline("Kısa yaz.")]
        }
    );
}

#[tokio::test]
async fn usage_the_cli_was_asked_for_is_kept_without_any_session() {
    let (service, launcher, _dir) = service("kota");
    let quotas = async |request| match service.call(Role::Client, request).await {
        Ok(ResponseBody::AgentQuota { quotas }) => quotas
            .into_iter()
            .map(|quota| (quota.agent, quota.windows))
            .collect::<Vec<_>>(),
        other => panic!("expected the quotas, got {other:?}"),
    };
    let ask = |utc_offset_mins| Request::AskAgentQuota { utc_offset_mins };
    assert_eq!(quotas(Request::AgentQuota).await, []);

    quotas(ask(60)).await;
    let newest = [(AgentKind::Claude, vec![used(40.0)])];

    assert_eq!(quotas(ask(40)).await, newest);
    assert_eq!(quotas(Request::AgentQuota).await, newest);
    assert!(launcher.0.lock().unwrap().is_empty(), "no session started");
}
