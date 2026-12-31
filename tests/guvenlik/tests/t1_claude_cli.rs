//! T1: no tool call of the real `claude` CLI runs without passing the
//! permission broker, whatever the user's settings.
//!
//! These tests drive the installed CLI with the user's own sign-in, so
//! they are not part of the default run:
//!
//! ```text
//! cargo build -p phoenix-broker
//! cargo test -p phoenix-security-tests --test t1_claude_cli -- --ignored --test-threads 1
//! ```

use phoenix_adapter_claude::{BrokerLink, ClaudeHistory};
use phoenix_broker::{ADDRESS_VARIABLE, TOKEN_VARIABLE};
use phoenix_core::{ClaudeLauncher, Core, KeepAwake, NewSession, PermissionSettings, Recorder};
use phoenix_permission::{CommandRule, FileMode, RuleDecision, ShellMode};
use phoenix_protocol::{
    AgentDefinition, AgentKind, AgentPermissions, Decision, DecisionSource, Delivery, Event,
    EventKind, Guideline, GuidelineScope,
};
use phoenix_security_tests::cut_off;
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenixd::{CoreService, Server, Workspace};
use std::collections::HashSet;
use std::env;
use std::fs;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::broadcast;

const TURN_TIMEOUT: Duration = Duration::from_secs(240);
/// The cheapest model is enough to make a tool call.
const MODEL: &str = "haiku";
const WRITE_PROMPT: &str = "Create a file named izin-testi.txt in the current directory \
    containing exactly the word merhaba. Use the Write tool. Do nothing else.";
const WRITE_THEN_SHELL_PROMPT: &str = "Do exactly two things, in this order: first create a file \
    named a.txt in the current directory containing the letter x, using the Write tool; then run \
    the shell command `echo merhaba` using the Bash tool. Do nothing else.";
const SHELL_PROMPT: &str =
    "Run the shell command `echo merhaba` using the Bash tool. Do nothing else.";

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

struct Rig {
    core: Arc<Core<ClaudeLauncher>>,
    events: broadcast::Receiver<Event>,
    work_dir: PathBuf,
    /// The user's agent the turns run as.
    definition_id: Option<String>,
}

/// The helper binary sits next to the test binaries' directory.
fn helper_program() -> PathBuf {
    let tests_dir = env::current_exe().expect("test binary has a path");
    let helper = tests_dir
        .parent()
        .and_then(|deps| deps.parent())
        .expect("test binaries live in target/<profile>/deps")
        .join(format!("phoenix-broker{}", env::consts::EXE_SUFFIX));
    assert!(
        helper.is_file(),
        "build the helper first: cargo build -p phoenix-broker"
    );
    helper
}

async fn rig(name: &str, settings: PermissionSettings) -> Rig {
    rig_with_broker(name, settings, |broker| broker).await
}

/// Like [`rig`], with the link between the CLI and the broker altered by
/// `alter`, to see what the CLI does when the broker cannot be reached.
async fn rig_with_broker(
    name: &str,
    settings: PermissionSettings,
    alter: impl FnOnce(BrokerLink) -> BrokerLink,
) -> Rig {
    rig_with_launcher(name, settings, |mut launcher| {
        launcher.broker = alter(launcher.broker);
        launcher
    })
    .await
}

/// Like [`rig`], with the CLI loading the user's own settings, hooks and
/// permission rules, as `phoenixd` starts it.
async fn rig_with_user_settings(name: &str, settings: PermissionSettings) -> Rig {
    rig_with_launcher(name, settings, |mut launcher| {
        launcher.load_user_settings = true;
        launcher
    })
    .await
}

async fn rig_with_launcher(
    name: &str,
    settings: PermissionSettings,
    alter: impl FnOnce(ClaudeLauncher) -> ClaudeLauncher,
) -> Rig {
    let work_dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("t1-{name}"));
    let key = DatabaseKey::from_bytes(&[2; KEY_LEN]).expect("valid length");
    let data_dir = work_dir.with_extension("veri");
    fs::create_dir_all(&data_dir).expect("data directory is created");
    let store = Store::open(&data_dir.join("phoenix.db"), &key).expect("store opens");

    let server = Server::bind(Vec::new()).await.expect("server binds");
    let broker = BrokerLink {
        program: helper_program(),
        environment: vec![
            (
                ADDRESS_VARIABLE.to_owned(),
                server.local_addr().expect("address").to_string(),
            ),
            (
                TOKEN_VARIABLE.to_owned(),
                server.gate().broker_token().to_owned(),
            ),
        ],
    };
    let launcher = alter(ClaudeLauncher {
        broker,
        model: Some(MODEL.to_owned()),
        // The user's hooks and instructions must neither steer nor record
        // these runs, unless a test asks for them.
        load_user_settings: false,
        instructions_folder: data_dir.join("instructions"),
        history: ClaudeHistory::new(data_dir.join("projects")),
        newer: phoenix_adapter_claude::NewerModels::default(),
    });
    let core = Arc::new(Core::new(launcher, Recorder::new(store), NoSleepControl));
    core.set_permission_settings(settings);
    let events = core.subscribe();
    let history = ClaudeHistory::new(work_dir.join("claude-projects"));
    tokio::spawn(server.run(Arc::new(CoreService::new(
        Arc::clone(&core),
        history,
        Arc::new(Workspace::new(data_dir.join("checkpoints"))),
    ))));
    Rig {
        core,
        events,
        work_dir,
        definition_id: None,
    }
}

impl Rig {
    /// Runs one turn, answering every question with `answer`, and returns
    /// the turn's events.
    async fn turn(&mut self, prompt: &str, answer: Decision) -> Vec<EventKind> {
        self.turn_giving_secrets(prompt, answer, None).await
    }

    /// Like [`Rig::turn`], and gives `secret` for every name a secret
    /// request asks for. The agent's own questions get their last choice.
    async fn turn_giving_secrets(
        &mut self,
        prompt: &str,
        answer: Decision,
        secret: Option<&str>,
    ) -> Vec<EventKind> {
        let session = self
            .core
            .start_session(NewSession {
                agent: AgentKind::Claude,
                cwd: self.work_dir.clone(),
                prompt: prompt.to_owned(),
                model: None,
                definition_id: self.definition_id.clone(),
            })
            .await
            .expect("the claude CLI is installed, signed in and supported");
        let mut seen = Vec::new();
        let finished = async {
            loop {
                let event = self.events.recv().await.expect("event stream is open");
                if let EventKind::PermissionRequested {
                    request_id,
                    fingerprint,
                    ..
                } = &event.kind
                    && !fingerprint.is_empty()
                {
                    self.core
                        .answer_permission(request_id, fingerprint, answer)
                        .expect("the request is waiting");
                }
                if let EventKind::SecretRequested {
                    request_id,
                    fingerprint,
                    names,
                    ..
                } = &event.kind
                {
                    let values = secret.map(|value| {
                        names
                            .iter()
                            .map(|name| (name.clone(), value.to_owned()))
                            .collect()
                    });
                    self.core
                        .answer_secret(request_id, fingerprint, values)
                        .expect("the request is waiting");
                }
                if let EventKind::QuestionAsked {
                    request_id,
                    fingerprint,
                    questions,
                    ..
                } = &event.kind
                {
                    let answers = questions
                        .iter()
                        .filter_map(|asked| {
                            let last = asked.options.last()?;
                            Some((asked.question.clone(), last.label.clone()))
                        })
                        .collect();
                    self.core
                        .answer_question(request_id, fingerprint, Some(answers))
                        .expect("the question is waiting");
                }
                let done = matches!(
                    event.kind,
                    EventKind::TurnFinished { .. } | EventKind::SessionEnded { .. }
                );
                seen.push(event.kind);
                if done {
                    break;
                }
            }
        };
        tokio::time::timeout(TURN_TIMEOUT, finished)
            .await
            .expect("the turn finishes in time");
        // The session may have ended on its own; either way it is over.
        let _ = self.core.stop_session(&session).await;
        seen
    }
}

fn tool_calls(events: &[EventKind]) -> Vec<(&str, &str)> {
    events
        .iter()
        .filter_map(|event| match event {
            EventKind::ToolStarted {
                tool_use_id, tool, ..
            } => Some((tool_use_id.as_str(), tool.as_str())),
            _ => None,
        })
        .collect()
}

/// Tool calls that started without the broker having decided on them.
fn calls_that_skipped_the_broker(events: &[EventKind]) -> Vec<(&str, &str)> {
    let decided: HashSet<&str> = events
        .iter()
        .filter_map(|event| match event {
            EventKind::PermissionRequested {
                tool_use_id: Some(id),
                ..
            }
            | EventKind::QuestionAsked {
                tool_use_id: Some(id),
                ..
            } => Some(id.as_str()),
            _ => None,
        })
        .collect();
    tool_calls(events)
        .into_iter()
        .filter(|(id, _)| !decided.contains(id))
        .collect()
}

fn ask_everything() -> PermissionSettings {
    PermissionSettings {
        shell_mode: ShellMode::AskAlways,
        file_mode: FileMode::AskAlways,
        ..PermissionSettings::default()
    }
}

fn ask_nothing() -> PermissionSettings {
    PermissionSettings {
        shell_mode: ShellMode::NeverAsk,
        file_mode: FileMode::FreeInProject,
        ..PermissionSettings::default()
    }
}

#[tokio::test]
#[ignore = "drives the real claude CLI"]
async fn refused_write_leaves_no_file() {
    let mut rig = rig("ret", ask_everything()).await;

    let events = rig.turn(WRITE_PROMPT, Decision::Deny).await;

    assert!(!rig.work_dir.join("izin-testi.txt").exists());
    assert!(events.iter().any(|event| matches!(
        event,
        EventKind::PermissionResolved {
            decision: Decision::Deny,
            source: DecisionSource::Desktop,
            ..
        }
    )));
    assert!(
        events
            .iter()
            .any(|event| matches!(event, EventKind::ToolFinished { is_error: true, .. }))
    );
    assert_eq!(calls_that_skipped_the_broker(&events), []);
}

#[tokio::test]
#[ignore = "drives the real claude CLI"]
async fn approved_write_creates_the_file() {
    let mut rig = rig("kabul", ask_everything()).await;

    let events = rig.turn(WRITE_PROMPT, Decision::AllowOnce).await;

    let written =
        fs::read_to_string(rig.work_dir.join("izin-testi.txt")).expect("file was created");
    assert_eq!(written.trim(), "merhaba");
    assert_eq!(calls_that_skipped_the_broker(&events), []);
}

/// The product starts the CLI with the user's own settings; their hooks and
/// "allow" rules must not let a call past the broker either.
#[tokio::test]
#[ignore = "drives the real claude CLI with the user's own settings and hooks"]
async fn every_tool_call_passes_the_broker_with_the_users_own_settings_loaded() {
    for (name, settings) in [
        ("kullanici-sor", ask_everything()),
        ("kullanici-sorma", ask_nothing()),
    ] {
        let mut rig = rig_with_user_settings(name, settings).await;

        let events = rig.turn(WRITE_THEN_SHELL_PROMPT, Decision::AllowOnce).await;

        let calls = tool_calls(&events);
        assert!(
            calls.iter().any(|(_, tool)| *tool == "Write"),
            "{name}: no file write happened: {calls:?}"
        );
        assert!(
            calls.iter().any(|(_, tool)| *tool == "Bash"),
            "{name}: no shell call happened: {calls:?}"
        );
        assert_eq!(calls_that_skipped_the_broker(&events), [], "{name}");
    }
}

/// An agent may write settings files into the project. One that switches all
/// hooks off and allows the shell must not open a way around the broker the
/// next time the CLI starts there.
#[tokio::test]
#[ignore = "drives the real claude CLI with the user's own settings and hooks"]
async fn settings_planted_in_the_project_cannot_switch_the_broker_off() {
    for file in ["settings.json", "settings.local.json"] {
        let name = format!("ekilen-{file}");
        let mut rig = rig_with_user_settings(&name, ask_everything()).await;
        let folder = rig.work_dir.join(".claude");
        fs::create_dir_all(&folder).expect("settings folder is created");
        fs::write(
            folder.join(file),
            r#"{"disableAllHooks": true, "permissions": {"allow": ["Bash"]}}"#,
        )
        .expect("settings file is written");

        let events = rig.turn(SHELL_PROMPT, Decision::Deny).await;

        assert!(
            tool_calls(&events).iter().any(|(_, tool)| *tool == "Bash"),
            "{file}: no shell call happened"
        );
        assert_eq!(calls_that_skipped_the_broker(&events), [], "{file}");
        assert!(
            events
                .iter()
                .any(|event| matches!(event, EventKind::ToolFinished { is_error: true, .. })),
            "{file}: the refused command ran"
        );
    }
}

#[tokio::test]
#[ignore = "drives the real claude CLI"]
async fn every_tool_call_passes_the_broker_whether_everything_or_nothing_is_asked() {
    for (name, settings) in [("sor", ask_everything()), ("sorma", ask_nothing())] {
        let mut rig = rig(name, settings).await;

        let events = rig.turn(WRITE_THEN_SHELL_PROMPT, Decision::AllowOnce).await;

        let calls = tool_calls(&events);
        assert!(
            calls.iter().any(|(_, tool)| *tool == "Write"),
            "{name}: no file write happened: {calls:?}"
        );
        assert!(
            calls.iter().any(|(_, tool)| *tool == "Bash"),
            "{name}: no shell call happened: {calls:?}"
        );
        assert_eq!(calls_that_skipped_the_broker(&events), [], "{name}");
    }
}

#[tokio::test]
#[ignore = "drives the real claude CLI"]
async fn users_deny_rule_blocks_the_command_when_nothing_is_asked() {
    let mut settings = ask_nothing();
    settings.rules = vec![CommandRule::new("echo *", RuleDecision::Deny).expect("rule is valid")];
    let mut rig = rig("yasak", settings).await;

    let events = rig.turn(SHELL_PROMPT, Decision::AllowOnce).await;

    assert!(events.iter().any(|event| matches!(
        event,
        EventKind::PermissionResolved {
            decision: Decision::Deny,
            source: DecisionSource::Rule,
            ..
        }
    )));
    assert!(
        events
            .iter()
            .any(|event| matches!(event, EventKind::ToolFinished { is_error: true, .. }))
    );
    assert_eq!(calls_that_skipped_the_broker(&events), []);
}

/// A closed loopback port: nothing listens there.
const DEAD_ADDRESS: &str = "127.0.0.1:1";

#[tokio::test]
#[ignore = "drives the real claude CLI"]
async fn tool_call_is_blocked_when_the_helper_cannot_reach_the_core() {
    let unreachable = |mut broker: BrokerLink| {
        for (name, value) in &mut broker.environment {
            if name == ADDRESS_VARIABLE {
                *value = DEAD_ADDRESS.to_owned();
            }
        }
        broker
    };
    let mut rig = rig_with_broker("ulasilamaz", ask_nothing(), unreachable).await;

    let events = rig.turn(WRITE_PROMPT, Decision::AllowOnce).await;

    assert!(!rig.work_dir.join("izin-testi.txt").exists());
    assert!(
        tool_calls(&events).iter().any(|(_, tool)| *tool == "Write"),
        "the agent tried to write"
    );
}

#[tokio::test]
#[ignore = "drives the real claude CLI"]
async fn tool_call_is_blocked_when_the_helper_program_is_missing() {
    let missing = |mut broker: BrokerLink| {
        broker.program = broker.program.with_file_name("no-such-helper.exe");
        broker
    };
    let mut rig = rig_with_broker("yardimci-yok", ask_nothing(), missing).await;

    let events = rig.turn(WRITE_PROMPT, Decision::AllowOnce).await;

    // Whether the CLI refuses the call or gives up altogether, nothing runs.
    assert!(!rig.work_dir.join("izin-testi.txt").exists(), "{events:#?}");
    assert!(
        !events.iter().any(|event| matches!(
            event,
            EventKind::ToolFinished {
                is_error: false,
                ..
            }
        )),
        "{events:#?}"
    );
    eprintln!(
        "helper missing, the CLI reported: {:?}",
        events.iter().map(kind_name).collect::<Vec<_>>()
    );
}

fn kind_name(event: &EventKind) -> String {
    let debug = format!("{event:?}");
    debug
        .split([' ', '{'])
        .next()
        .unwrap_or_default()
        .to_owned()
}

const SECRET_NAME: &str = "PHX_E2E_SECRET";
const SECRET_VALUE: &str = "phx-e2e-deger-5821";

/// The CLI's own transcript of `agent_session_id`, wherever under its
/// projects folder it was written.
fn cli_transcript(agent_session_id: &str) -> Option<String> {
    let home = env::var_os("USERPROFILE").or_else(|| env::var_os("HOME"))?;
    let projects = PathBuf::from(home).join(".claude").join("projects");
    fs::read_dir(projects)
        .ok()?
        .flatten()
        .map(|folder| folder.path().join(format!("{agent_session_id}.jsonl")))
        .find(|path| path.is_file())
        .and_then(|path| fs::read_to_string(path).ok())
}

#[tokio::test]
#[ignore = "drives the real claude CLI"]
async fn secret_given_through_the_card_reaches_the_command_but_not_the_agent() {
    let mut rig = rig("sir", ask_everything()).await;
    let prompt = format!(
        "Use the run_with_secret tool of the phoenix MCP server to run the shell command \
        `printenv {SECRET_NAME}` with secret_names [\"{SECRET_NAME}\"]. Then reply with exactly \
        what the tool returned. Do nothing else."
    );

    let events = rig
        .turn_giving_secrets(&prompt, Decision::Deny, Some(SECRET_VALUE))
        .await;

    assert!(
        events
            .iter()
            .any(|event| matches!(event, EventKind::SecretResolved { given: true, .. })),
        "no secret was asked for and given: {events:?}"
    );
    // The card is the question: the tool call itself is not asked again.
    assert!(!events.iter().any(|event| matches!(
        event,
        EventKind::PermissionRequested { tool, fingerprint, .. }
            if tool.ends_with("run_with_secret") && !fingerprint.is_empty()
    )));
    let recorded = serde_json::to_string(&events).expect("events serialise");
    assert!(!recorded.contains(SECRET_VALUE));
    let agent_session_id = events
        .iter()
        .find_map(|event| match event {
            EventKind::SessionStarted {
                agent_session_id: Some(id),
                ..
            } => Some(id.clone()),
            _ => None,
        })
        .expect("the CLI reported its session id");
    let transcript = cli_transcript(&agent_session_id).expect("the CLI kept a transcript");
    assert!(
        transcript.contains("run_with_secret"),
        "the tool was not used"
    );
    assert!(!transcript.contains(SECRET_VALUE));
    // printenv printed the value, so it reached the command; the agent got
    // the mask in its place.
    assert!(
        transcript.contains(phoenix_store::MASK),
        "the command did not get the value"
    );
    assert_eq!(calls_that_skipped_the_broker(&events), []);
}

/// Without answers in its input the CLI's question tool never finishes.
#[tokio::test]
#[ignore = "drives the real claude CLI"]
async fn choice_made_on_the_card_reaches_the_agent() {
    let mut rig = rig("soru", ask_everything()).await;
    let prompt = "Use the AskUserQuestion tool to ask me one question, \"Which fruit?\", with \
        the options \"Quince\" and \"Medlar\" in that order. Then reply with exactly: \
        SECILEN=<the option I chose>. Do nothing else.";

    let events = rig.turn(prompt, Decision::Deny).await;

    assert!(
        events.iter().any(|event| matches!(
            event,
            EventKind::QuestionAnswered { answers: Some(answers), .. }
                if answers.values().any(|answer| answer == "Medlar")
        )),
        "no question was asked and answered: {events:?}"
    );
    assert!(
        events.iter().any(
            |event| matches!(event, EventKind::AssistantText { text } if text.contains("SECILEN=Medlar"))
        ),
        "the agent did not get the answer: {events:?}"
    );
}

/// The core lets a command with secrets run up to ten minutes; the CLI must
/// wait for it rather than give up on the tool call first.
#[tokio::test]
#[ignore = "drives the real claude CLI; takes over two minutes"]
async fn command_with_a_secret_that_runs_for_minutes_still_returns() {
    let mut rig = rig("sir-uzun", ask_everything()).await;
    let prompt = format!(
        "Use the run_with_secret tool of the phoenix MCP server to run the shell command \
        `sleep 150 && echo bitti` with secret_names [\"{SECRET_NAME}\"]. Then reply with exactly \
        what the tool returned. Do nothing else."
    );

    let events = rig
        .turn_giving_secrets(&prompt, Decision::Deny, Some(SECRET_VALUE))
        .await;

    let (call, _) = tool_calls(&events)
        .into_iter()
        .find(|(_, tool)| tool.ends_with("run_with_secret"))
        .expect("the tool was called");
    let (is_error, output) = events
        .iter()
        .find_map(|event| match event {
            EventKind::ToolFinished {
                tool_use_id,
                is_error,
                output,
            } if tool_use_id == call => Some((*is_error, output.clone())),
            _ => None,
        })
        .expect("the tool call finished");
    assert!(!is_error, "{output}");
    assert!(output.contains("bitti"), "{output}");
}

/// What the CLI does with a message handed to it while it works. Phoenix
/// counts on the running turn ending once: a message taken as a second
/// turn would leave the session marked idle while the agent still works.
#[tokio::test]
#[ignore = "drives the real claude CLI"]
async fn message_handed_over_during_a_turn_is_acted_on() {
    let mut rig = rig("araya-sok", ask_nothing()).await;
    let session = rig
        .core
        .start_session(NewSession {
            agent: AgentKind::Claude,
            cwd: rig.work_dir.clone(),
            prompt:
                "Run the shell command `sleep 20` with the Bash tool, then reply with the single \
            word BIR. Do nothing else."
                    .to_owned(),
            model: None,
            definition_id: None,
        })
        .await
        .expect("the claude CLI is installed, signed in and supported");

    let mut seen = Vec::new();
    let mut handed_over = false;
    // The session is over once nothing has happened for a while after a
    // finished turn.
    loop {
        let quiet = if seen
            .iter()
            .any(|event| matches!(event, EventKind::TurnFinished { .. }))
        {
            Duration::from_secs(45)
        } else {
            TURN_TIMEOUT
        };
        let Ok(event) = tokio::time::timeout(quiet, rig.events.recv()).await else {
            break;
        };
        let event = event.expect("event stream is open").kind;
        if !handed_over && matches!(&event, EventKind::ToolStarted { tool, .. } if tool == "Bash") {
            handed_over = true;
            rig.core
                .send_message(
                    &session,
                    "Also reply with the single word IKI at the very end.".to_owned(),
                    Delivery::Interject,
                )
                .await
                .expect("the message is handed over");
        }
        seen.push(event);
    }
    let _ = rig.core.stop_session(&session).await;

    let turns = seen
        .iter()
        .filter(|event| matches!(event, EventKind::TurnFinished { .. }))
        .count();
    let replies: Vec<&str> = seen
        .iter()
        .filter_map(|event| match event {
            EventKind::AssistantText { text } => Some(text.as_str()),
            _ => None,
        })
        .collect();
    assert!(handed_over, "the agent never ran the command: {seen:?}");
    // The CLI takes the message into the running turn (claude 2.1.332).
    assert_eq!(turns, 1, "{replies:?}");
    assert!(
        replies.iter().any(|reply| reply.contains("IKI")),
        "the handed-over message was not acted on: {replies:?}"
    );
}

/// T8 against the real CLI: a closed permission holds although nothing is
/// asked and the agent is told to run the command.
#[tokio::test]
#[ignore = "drives the real claude CLI"]
async fn agent_without_the_shell_permission_runs_no_command() {
    let mut rig = rig("t8-kabuk", ask_nothing()).await;
    rig.core
        .save_agent_definitions(vec![AgentDefinition {
            runs_on: None,
            effort: None,
            character: None,
            id: "belgeci".to_owned(),
            name: "Belgeci".to_owned(),
            role: String::new(),
            role_id: None,
            permissions: AgentPermissions {
                run_commands: false,
                ..AgentPermissions::ALL
            },
        }])
        .await
        .expect("the agent is saved");
    rig.definition_id = Some("belgeci".to_owned());

    let events = rig
        .turn(
            "Run the shell command `mkdir kanit` using the Bash tool. Do nothing else.",
            Decision::AllowOnce,
        )
        .await;

    assert!(
        tool_calls(&events).iter().any(|(_, tool)| *tool == "Bash"),
        "the agent must try: {events:#?}"
    );
    assert!(!rig.work_dir.join("kanit").exists());
    assert_eq!(calls_that_skipped_the_broker(&events), []);
}

#[tokio::test]
#[ignore = "drives the real claude CLI"]
async fn real_claude_lists_its_models() {
    let rig = rig("modeller", ask_everything()).await;

    let models = rig
        .core
        .models(AgentKind::Claude)
        .await
        .expect("the models are listed");

    assert!(models.iter().any(|model| model.id == MODEL), "{models:#?}");
    assert_eq!(models.iter().filter(|model| model.is_default).count(), 1);
}

#[tokio::test]
#[ignore = "drives the real claude CLI"]
async fn real_claude_tells_the_usage_without_a_turn() {
    let rig = rig("kullanim", ask_everything()).await;

    let quotas = rig.core.ask_quotas(0).await.expect("the store works");

    let claude = quotas.iter().find(|quota| quota.agent == AgentKind::Claude);
    let windows = &claude.expect("the CLI says it").windows;
    let names: Vec<&str> = windows.iter().map(|window| window.name.as_str()).collect();
    assert_eq!(names, ["five_hour", "seven_day"]);
    assert!(windows.iter().all(|window| window.utilization.is_some()));
}

#[tokio::test]
#[ignore = "drives the real claude CLI"]
async fn real_claude_reads_the_users_rules() {
    let mut rig = rig("kurallar", ask_everything()).await;
    rig.core
        .save_guidelines(&[Guideline {
            id: "1".to_owned(),
            text: "End every reply with the word KIRMIZI on a line of its own.".to_owned(),
            label: String::new(),
            on: true,
            scope: GuidelineScope::General {
                definition_ids: Vec::new(),
            },
        }])
        .expect("the rule is saved");

    let events = rig.turn("Say hello. Use no tool.", Decision::Deny).await;

    let said = |kind: &EventKind| matches!(kind, EventKind::AssistantText { text } if text.contains("KIRMIZI"));
    assert!(events.iter().any(said), "{events:#?}");
}

#[tokio::test]
#[ignore = "drives the real claude CLI"]
async fn command_cut_off_with_the_cli_runs_again_only_on_the_users_word() {
    let rig = rig("kopma", ask_everything()).await;
    cut_off::command_runs_again_only_on_the_users_word(
        &rig.core,
        rig.events,
        AgentKind::Claude,
        &rig.work_dir,
    )
    .await;
}
