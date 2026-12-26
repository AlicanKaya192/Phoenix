//! The Claude adapter driving a stand-in CLI process end to end.

use phoenix_adapter_claude::{
    AdapterError, BrokerLink, ClaudeCli, ClaudeSession, Instructions, NewerModels, PermissionMode,
    SessionConfig, SessionOutput, StreamError,
};
use phoenix_protocol::{AgentKind, AgentModel, AgentReport, AgentState, EventKind};
use phoenix_testkit::{
    ARGV_LOG_VARIABLE, AUTH_FILE, CASSETTE_VARIABLE, INITIALIZE_FILE, cassette_path, fresh_dir,
    install_fake_claude,
};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::Duration;

const FAKE_CLI: &str = env!("CARGO_BIN_EXE_fake-claude");
const STEP_TIMEOUT: Duration = Duration::from_secs(20);

struct Scenario {
    work_dir: PathBuf,
    argv_log: PathBuf,
    cli: ClaudeCli,
    config: SessionConfig,
}

impl Scenario {
    async fn models(&self, used: &[String]) -> Option<Vec<AgentModel>> {
        self.cli.models(used, &self.config.newer).await
    }
}

/// A stand-in CLI installed in its own folder, found through a search path
/// like the real one, and a session configuration that steers it.
fn scenario(name: &str, cassette: &str, version_line: Option<&str>) -> Scenario {
    let work_dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), name);
    let argv_log = work_dir.join("argv.jsonl");
    install_fake_claude(Path::new(FAKE_CLI), &work_dir, version_line);
    let cli =
        ClaudeCli::locate_in(&work_dir.clone().into_os_string()).expect("installed CLI is found");
    let config = SessionConfig {
        compact_at: None,
        cwd: work_dir.clone(),
        model: None,
        newer: NewerModels::default(),
        effort: None,
        permission_mode: PermissionMode::Manual,
        resume: None,
        fork: false,
        load_user_settings: true,
        instructions: None,
        broker: BrokerLink {
            program: PathBuf::from("C:/Program Files/Phoenix/phoenix-broker.exe"),
            environment: vec![
                (
                    CASSETTE_VARIABLE.to_owned(),
                    cassette_path(cassette).display().to_string(),
                ),
                (ARGV_LOG_VARIABLE.to_owned(), argv_log.display().to_string()),
            ],
        },
        tool_servers: Vec::new(),
        spending_limit_micro_usd: None,
        answer_wait: Duration::from_secs(5 * 60),
    };
    Scenario {
        work_dir,
        argv_log,
        cli,
        config,
    }
}

async fn next(session: &mut ClaudeSession) -> Option<SessionOutput> {
    tokio::time::timeout(STEP_TIMEOUT, session.next_output())
        .await
        .expect("the CLI answers in time")
}

async fn events_until_turn_end(session: &mut ClaudeSession) -> Vec<EventKind> {
    let mut events = Vec::new();
    while let Some(output) = next(session).await {
        if let SessionOutput::Event(event) = output {
            let finished = matches!(event, EventKind::TurnFinished { .. });
            events.push(event);
            if finished {
                break;
            }
        }
    }
    events
}

fn logged_arguments(argv_log: &Path) -> Vec<String> {
    let text = fs::read_to_string(argv_log).expect("the CLI logged its arguments");
    serde_json::from_str(text.lines().next().expect("one start is logged"))
        .expect("arguments are a JSON array")
}

fn value_after<'a>(arguments: &'a [String], flag: &str) -> &'a str {
    let position = arguments
        .iter()
        .position(|argument| argument == flag)
        .unwrap_or_else(|| panic!("{flag} is passed"));
    &arguments[position + 1]
}

#[tokio::test]
async fn recorded_session_is_replayed_as_events_from_a_folder_with_spaces_and_turkish_letters() {
    let scenario = scenario("replay", "claude-2.1.332/izin-kabul.jsonl", None);
    let mut session = ClaudeSession::start(&scenario.cli, &scenario.config)
        .await
        .expect("session starts");

    session
        .send_user_message("izin-testi.txt dosyasına merhaba yaz")
        .await
        .expect("message is sent");
    let events = events_until_turn_end(&mut session).await;
    session.stop().await;

    assert_eq!(*session.agent_state(), AgentState::Ready);
    assert_eq!(events.len(), 7, "{events:#?}");
    assert!(matches!(events[0], EventKind::SessionStarted { .. }));
    assert!(matches!(
        events[6],
        EventKind::TurnFinished {
            is_error: false,
            ..
        }
    ));
    assert!(scenario.work_dir.to_string_lossy().contains(" ığüşöç"));
}

#[tokio::test]
async fn cli_is_started_with_inline_settings_and_the_broker_wired_in() {
    let mut scenario = scenario("arguments", "claude-2.1.332/izin-kabul.jsonl", None);
    scenario.config.resume = Some("1aac1bdb-2cd5-494e-ba4c-55e03a42b782".to_owned());
    scenario.config.permission_mode = PermissionMode::AcceptEdits;
    let mut session = ClaudeSession::start(&scenario.cli, &scenario.config)
        .await
        .expect("session starts");
    session
        .send_user_message("merhaba")
        .await
        .expect("message is sent");
    events_until_turn_end(&mut session).await;
    session.stop().await;

    let arguments = logged_arguments(&scenario.argv_log);

    assert_eq!(value_after(&arguments, "--input-format"), "stream-json");
    assert_eq!(value_after(&arguments, "--output-format"), "stream-json");
    assert_eq!(value_after(&arguments, "--permission-mode"), "acceptEdits");
    assert_eq!(
        value_after(&arguments, "--permission-prompt-tool"),
        "mcp__phoenix__approve"
    );
    assert_eq!(
        value_after(&arguments, "--resume"),
        "1aac1bdb-2cd5-494e-ba4c-55e03a42b782"
    );
    let settings: serde_json::Value = serde_json::from_str(value_after(&arguments, "--settings"))
        .expect("settings are inline JSON");
    assert_eq!(
        settings["hooks"]["PreToolUse"][0]["hooks"][0]["command"],
        // Any failure of the helper blocks the call, a missing one included.
        "\"C:/Program Files/Phoenix/phoenix-broker.exe\" hook || exit 2"
    );
    assert_eq!(settings["hooks"]["PreToolUse"][0]["matcher"], "*");
    // A settings file in the project must not be able to switch the hook off.
    assert_eq!(settings["disableAllHooks"], false);
    let mcp: serde_json::Value = serde_json::from_str(value_after(&arguments, "--mcp-config"))
        .expect("MCP config is inline JSON");
    assert_eq!(mcp["mcpServers"]["phoenix"]["args"][0], "mcp");
    // Bypassing prompts or dropping the user's own settings is never requested.
    for forbidden in [
        "--dangerously-skip-permissions",
        "--setting-sources",
        "--strict-mcp-config",
    ] {
        assert!(
            !arguments.iter().any(|argument| argument == forbidden),
            "{forbidden}"
        );
    }
}

#[tokio::test]
async fn unrecognised_permission_message_halts_the_session_before_later_output() {
    let scenario = scenario("halt", "sentetik/taninmayan-izin-iletisi.jsonl", None);
    let mut session = ClaudeSession::start(&scenario.cli, &scenario.config)
        .await
        .expect("session starts");
    session
        .send_user_message("merhaba")
        .await
        .expect("message is sent");

    let first = next(&mut session).await;
    let second = next(&mut session).await;
    let third = next(&mut session).await;

    assert!(matches!(
        first,
        Some(SessionOutput::Event(EventKind::SessionStarted { .. }))
    ));
    assert!(matches!(
        second,
        Some(SessionOutput::Halted(
            StreamError::UnrecognisedPermissionMessage { .. }
        ))
    ));
    assert!(
        third.is_none(),
        "nothing is delivered after the halt: {third:?}"
    );
}

#[tokio::test]
async fn missing_cli_is_reported_without_starting_anything() {
    let scenario = scenario("missing", "claude-2.1.332/izin-kabul.jsonl", None);
    let missing = ClaudeCli::at(scenario.work_dir.join("yok").join("claude.exe"));

    let outcome = ClaudeSession::start(&missing, &scenario.config).await;

    assert!(matches!(
        outcome,
        Err(AdapterError::NotReady(AgentState::CliMissing))
    ));
    assert!(!scenario.argv_log.exists());
}

#[tokio::test]
async fn signed_out_cli_is_refused_without_a_session() {
    let scenario = scenario("signed-out", "claude-2.1.332/izin-kabul.jsonl", None);
    fs::write(
        scenario.work_dir.join(AUTH_FILE),
        r#"{"loggedIn": false, "authMethod": "none"}"#,
    )
    .expect("auth answer is written");

    let outcome = ClaudeSession::start(&scenario.cli, &scenario.config).await;

    assert!(matches!(
        outcome,
        Err(AdapterError::NotReady(AgentState::LoginRequired))
    ));
    assert!(!scenario.argv_log.exists());
}

#[tokio::test]
async fn report_tells_a_membership_from_a_sign_in_that_is_billed() {
    let scenario = scenario("pays", "claude-2.1.332/izin-kabul.jsonl", None);
    let member = r#"{"loggedIn": true, "authMethod": "claude.ai", "apiProvider": "firstParty"}"#;
    let key =
        r#"{"loggedIn": true, "apiProvider": "firstParty", "apiKeySource": "ANTHROPIC_API_KEY"}"#;
    let other = r#"{"loggedIn": true, "authMethod": "third_party", "apiProvider": "bedrock"}"#;
    let nobody = r#"{"loggedIn": false, "apiProvider": "bedrock"}"#;
    for (answer, pays) in [
        (member, Some(false)),
        (key, Some(true)),
        (other, Some(true)),
        (nobody, None),
        (r#"{"loggedIn": true}"#, None),
        ("Logged in", None),
    ] {
        fs::write(scenario.work_dir.join(AUTH_FILE), answer).expect("auth answer is written");
        assert_eq!(scenario.cli.report().await.pays_by_use, pays, "{answer}");
    }
}

#[tokio::test]
async fn unreadable_sign_in_answer_does_not_block_the_session() {
    let scenario = scenario("auth-unreadable", "claude-2.1.332/izin-kabul.jsonl", None);
    fs::write(scenario.work_dir.join(AUTH_FILE), "Logged in").expect("auth answer is written");

    let mut session = ClaudeSession::start(&scenario.cli, &scenario.config)
        .await
        .expect("the CLI is driven; it reports sign-in problems itself");
    session.stop().await;

    assert_eq!(*session.agent_state(), AgentState::Ready);
}

#[tokio::test]
async fn cli_older_than_the_first_supported_version_is_refused_without_a_session() {
    let scenario = scenario(
        "old",
        "claude-2.1.332/izin-kabul.jsonl",
        Some("2.0.9 (Claude Code)"),
    );

    let outcome = ClaudeSession::start(&scenario.cli, &scenario.config).await;

    let Err(AdapterError::NotReady(state)) = outcome else {
        panic!("an old CLI must not be driven");
    };
    assert_eq!(
        state,
        AgentState::VersionUnsupported {
            installed: "2.0.9".to_owned(),
            minimum: "2.1.332".to_owned(),
        }
    );
    assert!(!scenario.argv_log.exists());
}

#[tokio::test]
async fn cli_newer_than_the_tested_version_is_driven_with_a_warning_state() {
    let scenario = scenario(
        "new",
        "claude-2.1.332/izin-kabul.jsonl",
        Some("2.9.0 (Claude Code)"),
    );
    let mut session = ClaudeSession::start(&scenario.cli, &scenario.config)
        .await
        .expect("a newer CLI is still driven");

    session
        .send_user_message("merhaba")
        .await
        .expect("message is sent");
    let events = events_until_turn_end(&mut session).await;
    session.stop().await;

    assert_eq!(
        *session.agent_state(),
        AgentState::VersionUntested {
            installed: "2.9.0".to_owned(),
            newest_known: "2.1.332".to_owned(),
        }
    );
    assert_eq!(events.len(), 7);
}

#[tokio::test]
async fn report_names_the_installed_version() {
    let scenario = scenario("report", "claude-2.1.332/izin-kabul.jsonl", None);

    assert_eq!(
        scenario.cli.report().await,
        AgentReport {
            agent: AgentKind::Claude,
            state: AgentState::Ready,
            version: Some("2.1.332".to_owned()),
            pays_by_use: None,
        }
    );
}

#[tokio::test]
async fn running_cli_and_what_it_starts_can_be_suspended_and_resumed() {
    let scenario = scenario("suspend", "claude-2.1.332/izin-kabul.jsonl", None);
    let mut session = ClaudeSession::start(&scenario.cli, &scenario.config)
        .await
        .expect("session starts");

    let suspended = session.suspend();
    let resumed = session.resume();
    session.stop().await;

    suspended.expect("the CLI is suspended");
    resumed.expect("the CLI is resumed");
}

#[tokio::test]
async fn models_are_the_ones_the_cli_lists_for_the_account() {
    let scenario = scenario("models", "claude-2.1.332/izin-kabul.jsonl", None);
    // The shape `claude` 2.1.332 answered with, without its other fields.
    let answer = r#"{"commands": [], "models": [
        {"value": "default", "resolvedModel": "claude-opus-5-5",
         "displayName": "Default (recommended)", "description": "Opus 5.5"},
        {"value": "sonnet", "displayName": "Sonnet 5.5", "description": "Routine tasks"},
        {"displayName": "no value"}]}"#;
    fs::write(scenario.work_dir.join(INITIALIZE_FILE), answer).expect("answer is written");

    let models = scenario.models(&[]).await;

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
            model("default", "Default (recommended)", "Opus 5.5", true),
            model("sonnet", "Sonnet 5.5", "Routine tasks", false),
        ])
    );
}

#[tokio::test]
async fn model_the_account_used_but_the_cli_does_not_list_is_offered_too() {
    let scenario = scenario("used-models", "claude-2.1.332/izin-kabul.jsonl", None);
    let answer = r#"{"models": [
        {"value": "default", "resolvedModel": "claude-opus-5-5",
         "displayName": "Default (recommended)", "description": "Opus 5.5"},
        {"value": "opus", "resolvedModel": "claude-opus-5-5[1m]", "displayName": "Opus"},
        {"value": "sonnet", "displayName": "Sonnet 5.5"},
        {"value": "claude-haiku-4-5-20251001", "displayName": "Haiku"}]}"#;
    fs::write(scenario.work_dir.join(INITIALIZE_FILE), answer).expect("answer is written");
    let used = [
        "claude-opus-5-6",
        "claude-opus-5-5",
        "claude-sonnet-5-5",
        "claude-haiku-4-5",
        "claude-fable-6-20270101",
        "claude-opus-5-6[1m]",
        "claude-deneme",
    ]
    .map(str::to_owned);

    let models = scenario.models(&used).await.expect("a list");

    let shown: Vec<_> = models
        .iter()
        .map(|model| (model.id.as_str(), model.name.as_str()))
        .collect();
    assert_eq!(
        shown,
        [
            ("default", "Default (recommended)"),
            ("claude-fable-6-20270101", "Fable 6"),
            ("claude-deneme", "claude-deneme"),
            ("opus", "Opus 5.6"),
            ("claude-opus-5-5[1m]", "Opus 5.5"),
            ("sonnet", "Sonnet 5.5"),
            ("claude-haiku-4-5-20251001", "Haiku"),
        ]
    );
}

#[tokio::test]
async fn short_name_of_a_session_means_the_newest_model_the_account_has_used() {
    let scenario = scenario("newest", "claude-2.1.332/izin-kabul.jsonl", None);
    let answer = r#"{"models": [
        {"value": "default", "resolvedModel": "claude-opus-5-5",
         "displayName": "Default (recommended)", "description": "Opus 5.5 · Everyday"},
        {"value": "opus", "resolvedModel": "claude-opus-5-5", "displayName": "Opus 5.5"}]}"#;
    fs::write(scenario.work_dir.join(INITIALIZE_FILE), answer).expect("answer is written");

    let models = scenario.models(&["claude-opus-5-6".to_owned()]).await;

    let models = models.expect("a list");
    assert_eq!(models[0].description, "Opus 5.6 · Everyday");
    let started = ClaudeSession::start(&scenario.cli, &scenario.config).await;
    let mut session = started.expect("session starts");
    session.send_user_message("merhaba").await.expect("sent");
    events_until_turn_end(&mut session).await;
    session.stop().await;
    let told = fs::read_to_string(scenario.argv_log.with_extension("opus")).expect("it is logged");
    assert_eq!(told, "claude-opus-5-6");
}

/// Haiku tells none, and a word that could be read as an option is no level.
#[tokio::test]
async fn model_is_listed_with_the_efforts_it_can_work_with() {
    let scenario = scenario("efforts", "claude-2.1.332/izin-kabul.jsonl", None);
    let answer = r#"{"models": [
        {"value": "default", "resolvedModel": "claude-opus-5-5",
         "displayName": "Default (recommended)", "supportsEffort": true,
         "supportedEffortLevels": ["low", "medium", "high", "xhigh", "max"]},
        {"value": "claude-opus-5-5", "displayName": "Opus 5.5", "supportsEffort": true,
         "supportedEffortLevels": ["low", "medium", "high", "xhigh", "max"]},
        {"value": "claude-opus-4-6", "displayName": "Opus 4.6", "supportsEffort": true,
         "supportedEffortLevels": ["low", "--max", "high"]},
        {"value": "haiku", "displayName": "Haiku 4.5"}]}"#;
    fs::write(scenario.work_dir.join(INITIALIZE_FILE), answer).expect("answer is written");
    // The CLI does not list these two yet; the second is of no known family.
    let used = ["claude-opus-5-6", "claude-deneme"].map(str::to_owned);

    let models = scenario.models(&used).await.expect("a list");

    let levels = |id: &str| {
        let model = models.iter().find(|model| model.id == id).expect("listed");
        model.efforts.as_ref().map(|efforts| efforts.join(" "))
    };
    let all = Some("low medium high xhigh max".to_owned());
    assert_eq!(levels("default"), all);
    assert_eq!(levels("claude-opus-5-6"), all);
    assert_eq!(levels("claude-opus-4-6"), Some("low high".to_owned()));
    assert_eq!(levels("haiku"), None);
    assert_eq!(levels("claude-deneme"), None);
}

#[tokio::test]
async fn cli_is_told_how_hard_to_work_only_when_the_user_chose_it() {
    let mut scenario = scenario("effort", "claude-2.1.332/izin-kabul.jsonl", None);
    for effort in [None, Some("xhigh")] {
        scenario.config.effort = effort.map(str::to_owned);
        let mut session = ClaudeSession::start(&scenario.cli, &scenario.config)
            .await
            .expect("session starts");
        session.send_user_message("merhaba").await.expect("sent");
        events_until_turn_end(&mut session).await;
        session.stop().await;
    }

    let log = fs::read_to_string(&scenario.argv_log).expect("arguments are logged");
    let starts: Vec<&str> = log.lines().collect();
    assert!(!starts[0].contains("--effort"));
    assert!(starts[1].contains("\"--effort\",\"xhigh\""));
}

#[tokio::test]
async fn cli_that_refuses_to_list_its_models_gives_no_list() {
    let scenario = scenario("no-models", "claude-2.1.332/izin-kabul.jsonl", None);

    assert_eq!(scenario.models(&[]).await, None);
}

#[tokio::test]
async fn session_is_continued_in_a_copy_only_when_it_is_branched() {
    let mut scenario = scenario("fork", "claude-2.1.332/izin-kabul.jsonl", None);
    scenario.config.resume = Some("1aac1bdb-2cd5-494e-ba4c-55e03a42b782".to_owned());
    for fork in [false, true] {
        scenario.config.fork = fork;
        let mut session = ClaudeSession::start(&scenario.cli, &scenario.config)
            .await
            .expect("session starts");
        session.send_user_message("merhaba").await.expect("sent");
        events_until_turn_end(&mut session).await;
        session.stop().await;
    }

    let log = fs::read_to_string(&scenario.argv_log).expect("arguments are logged");
    let starts: Vec<&str> = log.lines().collect();
    assert!(!starts[0].contains("--fork-session"));
    assert!(
        starts[1]
            .contains("\"--resume\",\"1aac1bdb-2cd5-494e-ba4c-55e03a42b782\",\"--fork-session\"")
    );
}

#[tokio::test]
async fn cli_is_left_to_its_own_default_when_the_default_entry_is_chosen() {
    let mut scenario = scenario("default-model", "claude-2.1.332/izin-kabul.jsonl", None);
    for model in ["default", "sonnet"] {
        scenario.config.model = Some(model.to_owned());
        let mut session = ClaudeSession::start(&scenario.cli, &scenario.config)
            .await
            .expect("session starts");
        session.send_user_message("merhaba").await.expect("sent");
        events_until_turn_end(&mut session).await;
        session.stop().await;
    }

    let log = fs::read_to_string(&scenario.argv_log).expect("arguments are logged");
    let starts: Vec<&str> = log.lines().collect();
    assert!(!starts[0].contains("\"--model\""));
    assert!(starts[1].contains("\"--model\",\"sonnet\""));
}

#[tokio::test]
async fn instructions_wait_in_a_file_and_never_stand_on_the_command_line() {
    const TEXT: &str = "1. Cevaplar Türkçe.";
    let mut scenario = scenario("instructions", "claude-2.1.332/izin-kabul.jsonl", None);
    let folder = scenario.work_dir.join("veri");
    scenario.config.instructions = Some(Instructions {
        text: TEXT.to_owned(),
        folder: folder.clone(),
    });
    let files = || -> Vec<PathBuf> {
        fs::read_dir(&folder)
            .expect("the folder is there")
            .map(|entry| entry.expect("readable").path())
            .collect()
    };

    let mut session = ClaudeSession::start(&scenario.cli, &scenario.config)
        .await
        .expect("session starts");
    session.send_user_message("merhaba").await.expect("sent");
    events_until_turn_end(&mut session).await;

    let written = files();
    assert_eq!(written.len(), 1);
    assert_eq!(fs::read_to_string(&written[0]).expect("readable"), TEXT);
    let log = fs::read_to_string(&scenario.argv_log).expect("arguments are logged");
    let arguments: Vec<String> = serde_json::from_str(log.trim()).expect("JSON");
    let flag = arguments
        .iter()
        .position(|argument| argument == "--append-system-prompt-file")
        .expect("the file is named");
    assert_eq!(PathBuf::from(&arguments[flag + 1]), written[0]);
    assert!(!log.contains("Cevaplar"));

    session.stop().await;
    drop(session);
    assert!(files().is_empty(), "it goes with the session");
}
