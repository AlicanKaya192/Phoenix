//! The Codex adapter driving a stand-in app server process end to end.

use phoenix_adapter_codex::{
    AdapterError, ApprovalPolicy, CodexCli, CodexSession, Sandbox, SessionConfig, SessionOutput,
    ThreadSettings,
};
use phoenix_core::{AgentFork, AgentLauncher, CodexLauncher, LaunchRequest};
use phoenix_protocol::{AgentKind, AgentModel, AgentReport, AgentState, CodexAccess, EventKind};
use phoenix_testkit::{
    CODEX_CASSETTE_FILE, CODEX_LOGIN_FILE, cassette_path, codex_received, fresh_dir,
    install_fake_codex,
};
use serde_json::Value;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::Duration;

const FAKE_CLI: &str = env!("CARGO_BIN_EXE_fake-codex");
const STEP_TIMEOUT: Duration = Duration::from_secs(20);

struct Scenario {
    work_dir: PathBuf,
    cli: CodexCli,
    config: SessionConfig,
}

/// A stand-in CLI replaying `cassette`, found through a search path like
/// the real one.
fn scenario(name: &str, cassette: &str, version_line: Option<&str>) -> Scenario {
    let work_dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), name);
    install_fake_codex(
        Path::new(FAKE_CLI),
        &work_dir,
        &cassette_path(cassette),
        version_line,
    );
    let cli =
        CodexCli::locate_in(&work_dir.clone().into_os_string()).expect("installed CLI is found");
    let config = SessionConfig {
        compact_at: None,
        cwd: work_dir.clone(),
        thread: ThreadSettings::default(),
        model: None,
        effort: None,
        resume: None,
        fork: None,
        instructions: None,
        tools: Vec::new(),
        servers: Vec::new(),
    };
    Scenario {
        work_dir,
        cli,
        config,
    }
}

async fn next(session: &mut CodexSession) -> Option<SessionOutput> {
    tokio::time::timeout(STEP_TIMEOUT, session.next_output())
        .await
        .expect("the CLI answers in time")
}

/// Runs one turn, answering every approval with `allow`; returns the
/// events and the tools that were asked about.
async fn turn(session: &mut CodexSession, allow: bool) -> (Vec<EventKind>, Vec<String>) {
    let (mut events, mut asked) = (Vec::new(), Vec::new());
    while let Some(output) = next(session).await {
        match output {
            SessionOutput::Event(event) => {
                let finished = matches!(event, EventKind::TurnFinished { .. });
                events.push(event);
                if finished {
                    break;
                }
            }
            SessionOutput::Approval(approval) => {
                asked.push(approval.tool().to_owned());
                approval.answer(allow);
            }
            SessionOutput::ToolCall(call) => panic!("no tool was given: {}", call.tool()),
            SessionOutput::Halted(error) => panic!("halted: {error}"),
            SessionOutput::Diagnostic(_) => {}
        }
    }
    (events, asked)
}

fn decisions(received: &[Value]) -> Vec<String> {
    received
        .iter()
        .filter_map(|message| message["result"]["decision"].as_str())
        .map(str::to_owned)
        .collect()
}

#[tokio::test]
async fn declined_command_is_answered_decline_and_the_turn_ends() {
    let scenario = scenario("codex-ret", "codex-0.179.0/onay-ret.jsonl", None);
    let mut session = CodexSession::start(&scenario.cli, &scenario.config)
        .await
        .expect("session starts");

    session
        .send_user_message("merhaba")
        .expect("message is sent");
    let (events, asked) = turn(&mut session, false).await;
    session.stop().await;

    assert_eq!(asked, ["commandExecution"]);
    assert!(matches!(
        events.first(),
        Some(EventKind::SessionStarted {
            agent: AgentKind::Codex,
            ..
        })
    ));
    assert!(
        events
            .iter()
            .any(|event| matches!(event, EventKind::ToolFinished { is_error: true, .. }))
    );
    let received = codex_received(&scenario.work_dir);
    assert_eq!(decisions(&received), ["decline"]);
    let methods: Vec<&str> = received
        .iter()
        .filter_map(|message| message["method"].as_str())
        .collect();
    assert_eq!(
        methods,
        [
            "initialize",
            "initialized",
            "config/read",
            "thread/start",
            "turn/start"
        ]
    );
    assert_eq!(received[3]["params"]["approvalPolicy"], "untrusted");
    assert_eq!(received[3]["params"]["sandbox"], "workspace-write");
    assert_eq!(received[4]["params"]["input"][0]["text"], "merhaba");
}

#[tokio::test]
async fn accepted_approvals_are_answered_accept() {
    let scenario = scenario(
        "codex-kabul",
        "codex-0.179.0/t1-untrusted-workspace-write.jsonl",
        None,
    );
    let mut session = CodexSession::start(&scenario.cli, &scenario.config)
        .await
        .expect("session starts");

    session.send_user_message("yaz").expect("message is sent");
    let (events, asked) = turn(&mut session, true).await;
    session.stop().await;

    assert_eq!(asked, ["fileChange", "commandExecution"]);
    assert_eq!(
        decisions(&codex_received(&scenario.work_dir)),
        ["accept", "accept"]
    );
    assert!(matches!(
        events.last(),
        Some(EventKind::TurnFinished {
            is_error: false,
            ..
        })
    ));
}

#[tokio::test]
async fn approval_dropped_unanswered_is_declined() {
    let scenario = scenario("codex-birakilan", "codex-0.179.0/onay-ret.jsonl", None);
    let mut session = CodexSession::start(&scenario.cli, &scenario.config)
        .await
        .expect("session starts");
    session
        .send_user_message("merhaba")
        .expect("message is sent");

    while let Some(output) = next(&mut session).await {
        if let SessionOutput::Approval(approval) = output {
            drop(approval);
            break;
        }
    }
    let (events, _) = turn(&mut session, true).await;
    session.stop().await;

    assert!(!events.is_empty());
    assert_eq!(decisions(&codex_received(&scenario.work_dir)), ["decline"]);
}

#[tokio::test]
async fn chosen_policy_and_sandbox_reach_the_thread() {
    let mut scenario = scenario(
        "codex-ayar",
        "codex-0.179.0/t1-on-request-read-only.jsonl",
        None,
    );
    scenario.config.thread = ThreadSettings {
        approval_policy: ApprovalPolicy::OnRequest,
        sandbox: Sandbox::ReadOnly,
        only_words: false,
    };
    let mut session = CodexSession::start(&scenario.cli, &scenario.config)
        .await
        .expect("session starts");
    session
        .send_user_message("merhaba")
        .expect("message is sent");
    turn(&mut session, false).await;
    session.stop().await;

    let received = codex_received(&scenario.work_dir);
    assert_eq!(received[3]["params"]["approvalPolicy"], "on-request");
    assert_eq!(received[3]["params"]["sandbox"], "read-only");
}

#[tokio::test]
async fn cli_older_than_the_first_supported_version_is_refused_without_a_session() {
    let scenario = scenario(
        "codex-eski",
        "codex-0.179.0/onay-ret.jsonl",
        Some("codex-cli 0.178.0"),
    );

    let outcome = CodexSession::start(&scenario.cli, &scenario.config).await;

    let Err(AdapterError::NotReady(state)) = outcome else {
        panic!("an old CLI must not be driven");
    };
    assert_eq!(
        state,
        AgentState::VersionUnsupported {
            installed: "0.178.0".to_owned(),
            minimum: "0.179.0".to_owned(),
        }
    );
    assert!(codex_received(&scenario.work_dir).is_empty());
}

#[tokio::test]
async fn missing_cli_is_reported_without_starting_anything() {
    let scenario = scenario("codex-yok", "codex-0.179.0/onay-ret.jsonl", None);
    let missing = CodexCli::at(scenario.work_dir.join("yok").join("codex.exe"));

    let outcome = CodexSession::start(&missing, &scenario.config).await;

    assert!(matches!(
        outcome,
        Err(AdapterError::NotReady(AgentState::CliMissing))
    ));
}

#[tokio::test]
async fn cli_newer_than_the_tested_version_is_driven_and_says_so_first() {
    let scenario = scenario(
        "codex-yeni",
        "codex-0.179.0/onay-ret.jsonl",
        Some("codex-cli 0.200.0"),
    );
    let mut session = CodexSession::start(&scenario.cli, &scenario.config)
        .await
        .expect("a newer CLI is still driven");
    session
        .send_user_message("merhaba")
        .expect("message is sent");

    let (events, _) = turn(&mut session, false).await;
    session.stop().await;

    let untested = AgentState::VersionUntested {
        installed: "0.200.0".to_owned(),
        newest_known: "0.179.0".to_owned(),
    };
    assert_eq!(*session.agent_state(), untested);
    assert_eq!(
        events.first(),
        Some(&EventKind::AgentStateChanged {
            agent: AgentKind::Codex,
            state: untested,
        })
    );
}

#[tokio::test]
async fn signed_out_codex_is_refused_without_starting_the_app_server() {
    let scenario = scenario("codex-giris-yok", "codex-0.179.0/onay-ret.jsonl", None);
    fs::write(scenario.work_dir.join(CODEX_LOGIN_FILE), "Not logged in\n")
        .expect("sign-in answer is written");

    let outcome = CodexSession::start(&scenario.cli, &scenario.config).await;

    assert!(matches!(
        outcome,
        Err(AdapterError::NotReady(AgentState::LoginRequired))
    ));
    assert!(codex_received(&scenario.work_dir).is_empty());
}

#[tokio::test]
async fn unreadable_sign_in_answer_does_not_block_the_session() {
    let scenario = scenario(
        "codex-giris-okunamadi",
        "codex-0.179.0/onay-ret.jsonl",
        None,
    );
    fs::write(
        scenario.work_dir.join(CODEX_LOGIN_FILE),
        "Error checking login status: kayıt okunamadı\n",
    )
    .expect("sign-in answer is written");

    let mut session = CodexSession::start(&scenario.cli, &scenario.config)
        .await
        .expect("the CLI is driven; it reports sign-in problems itself");
    session.stop().await;

    assert_eq!(*session.agent_state(), AgentState::Ready);
}

#[tokio::test]
async fn report_names_the_installed_version_and_the_sign_in() {
    let signed_in = scenario("codex-rapor", "codex-0.179.0/onay-ret.jsonl", None);
    let signed_out = scenario(
        "codex-rapor-giris-yok",
        "codex-0.179.0/onay-ret.jsonl",
        Some("codex-cli 0.180.1"),
    );
    fs::write(
        signed_out.work_dir.join(CODEX_LOGIN_FILE),
        "Not logged in\n",
    )
    .expect("sign-in answer is written");
    let missing = CodexCli::at(signed_in.work_dir.join("yok").join("codex.exe"));

    assert_eq!(
        signed_in.cli.report().await,
        AgentReport {
            agent: AgentKind::Codex,
            state: AgentState::Ready,
            version: Some("0.179.0".to_owned()),
            pays_by_use: None,
        }
    );
    assert_eq!(
        signed_out.cli.report().await,
        AgentReport {
            agent: AgentKind::Codex,
            state: AgentState::LoginRequired,
            version: Some("0.180.1".to_owned()),
            pays_by_use: None,
        }
    );
    assert_eq!(
        missing.report().await,
        AgentReport {
            agent: AgentKind::Codex,
            state: AgentState::CliMissing,
            version: None,
            pays_by_use: None,
        }
    );
}

#[tokio::test]
async fn running_app_server_and_what_it_starts_can_be_suspended_and_resumed() {
    let scenario = scenario("codex-askiya", "codex-0.179.0/onay-ret.jsonl", None);
    let mut session = CodexSession::start(&scenario.cli, &scenario.config)
        .await
        .expect("session starts");

    let suspended = session.suspend();
    let resumed = session.resume();
    session.stop().await;

    suspended.expect("the app server is suspended");
    resumed.expect("the app server is resumed");
}

/// A stand-in app server that answers with `lines`.
fn answering(name: &str, lines: &[&str]) -> Scenario {
    let scenario = scenario(name, "codex-0.179.0/onay-ret.jsonl", None);
    let cassette = scenario.work_dir.join("cevaplar.jsonl");
    fs::write(&cassette, lines.join("\n")).expect("cassette is written");
    fs::write(
        scenario.work_dir.join(CODEX_CASSETTE_FILE),
        cassette.display().to_string(),
    )
    .expect("cassette is chosen");
    scenario
}

#[tokio::test]
async fn models_are_the_ones_the_app_server_lists_over_all_pages() {
    let scenario = answering(
        "codex-models",
        &[
            r#"{"id":1,"result":{}}"#,
            r#"{"method":"account/updated","params":{}}"#,
            r#"{"id":2,"result":{"nextCursor":"s2","data":[
                {"id":"a","model":"gpt-6-luna","displayName":"GPT-6-Luna","description":"Yeni","isDefault":true,"hidden":false}]}}"#
                .replace('\n', "")
                .as_str(),
            r#"{"id":3,"result":{"nextCursor":null,"data":[
                {"id":"b","model":"gpt-5.6-luna","displayName":"GPT-5.6-Luna","description":"","isDefault":false,"hidden":false},
                {"id":"c","model":"gizli","displayName":"Gizli","description":"","isDefault":false,"hidden":true}]}}"#
                .replace('\n', "")
                .as_str(),
        ],
    );

    let models = scenario.cli.models().await;

    let model = |id: &str, name: &str, description: &str, is_default| AgentModel {
        id: id.to_owned(),
        name: name.to_owned(),
        description: description.to_owned(),
        is_default,
        efforts: None,
    };
    assert_eq!(
        models,
        Some(vec![
            model("gpt-6-luna", "GPT-6-Luna", "Yeni", true),
            model("gpt-5.6-luna", "GPT-5.6-Luna", "", false),
        ])
    );
    let asked = codex_received(&scenario.work_dir);
    assert_eq!(asked[1]["method"], "initialized");
    assert_eq!(asked[3]["params"]["cursor"], "s2");
}

#[tokio::test]
async fn model_is_listed_with_the_efforts_the_app_server_names() {
    let scenario = answering(
        "codex-efforts",
        &[
            r#"{"id":1,"result":{}}"#,
            r#"{"id":2,"result":{"nextCursor":null,"data":[
                {"id":"a","model":"gpt-6-luna","displayName":"GPT-6-Luna","description":"","isDefault":true,"hidden":false,
                 "supportedReasoningEfforts":[{"reasoningEffort":"low","description":"Hızlı"},{"reasoningEffort":"medium","description":""},{"reasoningEffort":"xhigh","description":""}],
                 "defaultReasoningEffort":"medium"},
                {"id":"b","model":"gpt-tek","displayName":"Tek","description":"","isDefault":false,"hidden":false,
                 "supportedReasoningEfforts":[{"reasoningEffort":"medium","description":""}],"defaultReasoningEffort":"medium"}]}}"#
                .replace('\n', "")
                .as_str(),
        ],
    );

    let models = scenario.cli.models().await.expect("a list");

    let efforts = models[0].efforts.as_ref().expect("it has some");
    assert_eq!(*efforts, ["low", "medium", "xhigh"]);
    assert_eq!(models[1].efforts, None, "nothing to choose between");
}

#[tokio::test]
async fn turn_asks_for_the_effort_the_user_chose_and_names_none_otherwise() {
    for (name, effort) in [("codex-effort", Some("xhigh")), ("codex-no-effort", None)] {
        let mut scenario = scenario(name, "codex-0.179.0/onay-ret.jsonl", None);
        scenario.config.effort = effort.map(str::to_owned);
        let mut session = CodexSession::start(&scenario.cli, &scenario.config)
            .await
            .expect("session starts");
        session.send_user_message("merhaba").expect("sent");
        turn(&mut session, false).await;
        session.stop().await;

        let sent = codex_received(&scenario.work_dir);
        let turn = sent
            .iter()
            .find(|message| message["method"] == "turn/start")
            .expect("a turn is started");
        assert_eq!(turn["params"].get("effort").and_then(Value::as_str), effort);
    }
}

#[tokio::test]
async fn app_server_that_refuses_to_list_its_models_gives_no_list() {
    let scenario = answering(
        "codex-no-models",
        &[
            r#"{"id":1,"result":{}}"#,
            r#"{"id":2,"error":{"code":-32601,"message":"unknown"}}"#,
        ],
    );

    assert_eq!(scenario.cli.models().await, None);
}

#[tokio::test]
async fn branch_is_asked_of_the_cli_with_the_turn_it_ends_at() {
    let work_dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), "codex-fork");
    let cassette = cassette_path("codex-0.179.0/onay-ret.jsonl");
    let program = install_fake_codex(Path::new(FAKE_CLI), &work_dir, &cassette, None);
    let launcher = CodexLauncher {
        program: Some(program),
        ..CodexLauncher::default()
    };
    let request = LaunchRequest {
        compact_at: None,
        note: None,
        spoken: None,
        agent: AgentKind::Codex,
        session_id: "dal".to_owned(),
        cwd: work_dir.clone(),
        resume: None,
        fork: Some(AgentFork {
            agent_session_id: "asil".to_owned(),
            through_turn: Some("tur-2".to_owned()),
        }),
        model: None,
        effort: None,
        instructions: None,
        codex: CodexAccess::default(),
        contained: None,
        local: None,
        plugin: None,
        vault: None,
        plan_key: None,
        memory_key: None,
        room_key: None,
        computer_key: None,
        browser_key: None,
        suggest_skills: false,
        sets_up: false,
        starts_threads: false,
        uses_phone: false,
        unwatched: None,
        tool_servers: Vec::new(),
    };

    let mut session = launcher.launch(&request).await.expect("session starts");
    session.send_user_message("merhaba").expect("sent");
    turn(&mut session, false).await;
    session.stop().await;

    let sent = codex_received(&work_dir);
    let opening: Vec<&Value> = sent
        .iter()
        .filter(|message| {
            let method = message["method"].as_str().unwrap_or_default();
            method.starts_with("thread/")
        })
        .collect();
    assert_eq!(opening.len(), 1, "{opening:?}");
    assert_eq!(opening[0]["method"], "thread/fork");
    assert_eq!(opening[0]["params"]["threadId"], "asil");
    assert_eq!(opening[0]["params"]["lastTurnId"], "tur-2");
}

#[tokio::test]
async fn thread_starts_with_the_chosen_model_and_names_none_otherwise() {
    for (name, model) in [
        ("codex-model", Some("gpt-6-luna")),
        ("codex-no-model", None),
    ] {
        let mut scenario = scenario(name, "codex-0.179.0/onay-ret.jsonl", None);
        scenario.config.model = model.map(str::to_owned);
        let mut session = CodexSession::start(&scenario.cli, &scenario.config)
            .await
            .expect("session starts");
        session.send_user_message("merhaba").expect("sent");
        turn(&mut session, false).await;
        session.stop().await;

        let sent = codex_received(&scenario.work_dir);
        let thread = sent
            .iter()
            .find(|message| message["method"] == "thread/start")
            .expect("a thread is started");
        assert_eq!(thread["params"].get("model").and_then(Value::as_str), model);
    }
}

#[tokio::test]
async fn usage_is_what_the_app_server_says_without_a_thread() {
    let scenario = answering(
        "codex-usage",
        &[
            r#"{"id":1,"result":{}}"#,
            r#"{"id":2,"result":{"rateLimits":{"primary":{"usedPercent":3,"resetsAt":1800207715,"windowDurationMins":43200},"secondary":null}}}"#,
        ],
    );

    let windows = scenario.cli.usage().await;

    let read: Vec<_> = windows
        .iter()
        .map(|window| {
            (
                window.name.as_str(),
                window.utilization,
                window.resets_at_ms,
            )
        })
        .collect();
    assert_eq!(read, [("primary", Some(3.0), Some(1_800_207_715_000))]);
    let asked = codex_received(&scenario.work_dir);
    assert_eq!(asked[2]["method"], "account/rateLimits/read");
}
