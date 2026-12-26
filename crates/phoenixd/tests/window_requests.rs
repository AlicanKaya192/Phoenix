//! Requests only the window may send: the agent CLI's own sessions and the
//! permission settings. The helper's token is readable by the agent's
//! tools, so it must get none of these.

use phoenix_adapter_claude::{BrokerLink, ClaudeHistory};
use phoenix_core::{ClaudeLauncher, Core, KeepAwake, Recorder};
use phoenix_protocol::{
    AgentKind, BrowserRefusal, BrowserReply, BrowserRequest, CommandRuleConfig, ErrorCode,
    LoginReply, LoginRequest, PermissionConfig, Request, ResponseBody, RuleDecision, ShellMode,
    WorkspaceSettings,
};
use phoenix_store::{DatabaseKey, KEY_LEN, MASK, Store};
use phoenixd::{CoreService, Role, Service, Workspace};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

fn service(name: &str) -> (CoreService<ClaudeLauncher>, PathBuf) {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("history-{name}"));
    service_in(&dir)
}

/// A service over the store and transcript folder in `dir`; a second call
/// is the same data after a restart.
fn service_in(dir: &Path) -> (CoreService<ClaudeLauncher>, PathBuf) {
    let projects = dir.join("projects");
    let key = DatabaseKey::from_bytes(&[4; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let launcher = ClaudeLauncher {
        broker: BrokerLink {
            program: dir.join("kullanilmaz"),
            environment: Vec::new(),
        },
        model: None,
        load_user_settings: false,
        instructions_folder: dir.join("instructions"),
        history: ClaudeHistory::new(dir.join("projects")),
        newer: phoenix_adapter_claude::NewerModels::default(),
    };
    let core = Arc::new(Core::new(launcher, Recorder::new(store), NoSleepControl));
    let service = CoreService::new(
        core,
        ClaudeHistory::new(projects.clone()),
        Arc::new(Workspace::new(dir.join("checkpoints"))),
    );
    (service, projects)
}

fn write_transcript(projects: &Path, id: &str, text: &str) {
    let folder = projects.join("C--kod");
    fs::create_dir_all(&folder).expect("folder is created");
    let line = serde_json::json!({"type": "user", "cwd": "C:/kod", "message": {"content": text}});
    fs::write(folder.join(format!("{id}.jsonl")), format!("{line}\n"))
        .expect("transcript is written");
}

fn read_request(id: &str) -> Request {
    Request::ReadAgentHistory {
        agent: AgentKind::Claude,
        agent_session_id: id.to_owned(),
    }
}

#[tokio::test]
async fn window_lists_and_reads_the_cli_sessions() {
    let (service, projects) = service("window");
    write_transcript(&projects, "aaaa-1111", "README'yi oku");

    let listed = service
        .call(Role::Client, Request::ListAgentHistory)
        .await
        .expect("history is listed");
    let read = service
        .call(Role::Client, read_request("aaaa-1111"))
        .await
        .expect("transcript is read");

    let ResponseBody::AgentHistory { entries } = listed else {
        panic!("unexpected answer: {listed:?}");
    };
    assert_eq!(entries.len(), 1);
    assert_eq!(entries[0].agent_session_id, "aaaa-1111");
    assert_eq!(entries[0].title, "README'yi oku");
    assert!(matches!(read, ResponseBody::AgentTranscript { events } if events.len() == 1));
}

#[tokio::test]
async fn helper_may_not_read_the_history() {
    let (service, projects) = service("helper");
    write_transcript(&projects, "aaaa-1111", "README'yi oku");

    for request in [Request::ListAgentHistory, read_request("aaaa-1111")] {
        let refusal = service
            .call(Role::Broker, request)
            .await
            .expect_err("the helper is refused");
        assert_eq!(refusal.code, ErrorCode::Forbidden);
    }
}

#[tokio::test]
async fn bad_or_unknown_session_id_is_an_error_the_window_can_show() {
    let (service, projects) = service("errors");
    write_transcript(&projects, "aaaa-1111", "README'yi oku");

    let invalid = service
        .call(Role::Client, read_request("../aaaa-1111"))
        .await
        .expect_err("a path is refused");
    let unknown = service
        .call(Role::Client, read_request("bbbb-2222"))
        .await
        .expect_err("an unknown id is refused");

    assert_eq!(invalid.code, ErrorCode::InvalidRequest);
    assert_eq!(unknown.code, ErrorCode::UnknownSession);
}

fn loosened() -> PermissionConfig {
    PermissionConfig {
        shell_mode: ShellMode::NeverAsk,
        ..PermissionConfig::default()
    }
}

async fn current_settings(service: &CoreService<ClaudeLauncher>) -> PermissionConfig {
    match service
        .call(Role::Client, Request::GetPermissionSettings)
        .await
        .expect("settings are readable")
    {
        ResponseBody::PermissionSettings { settings } => settings,
        other => panic!("unexpected answer: {other:?}"),
    }
}

#[tokio::test]
async fn window_reads_and_saves_the_permission_settings() {
    let (service, _) = service("settings");

    let before = current_settings(&service).await;
    let saved = service
        .call(
            Role::Client,
            Request::SetPermissionSettings {
                settings: loosened(),
            },
        )
        .await
        .expect("settings are saved");

    assert_eq!(before, PermissionConfig::default());
    assert_eq!(saved, ResponseBody::Accepted);
    assert_eq!(current_settings(&service).await, loosened());
}

#[tokio::test]
async fn helper_can_neither_read_nor_loosen_the_permission_settings() {
    let (service, _) = service("settings-helper");

    for request in [
        Request::GetPermissionSettings,
        Request::SetPermissionSettings {
            settings: loosened(),
        },
    ] {
        let refusal = service
            .call(Role::Broker, request)
            .await
            .expect_err("the helper is refused");
        assert_eq!(refusal.code, ErrorCode::Forbidden);
    }
    assert_eq!(
        current_settings(&service).await,
        PermissionConfig::default()
    );
}

#[tokio::test]
async fn rule_that_allows_everything_is_refused_with_a_reason() {
    let (service, _) = service("settings-invalid");
    let mut settings = PermissionConfig::default();
    settings.rules.push(CommandRuleConfig {
        pattern: "*".to_owned(),
        decision: RuleDecision::Allow,
    });

    let refusal = service
        .call(Role::Client, Request::SetPermissionSettings { settings })
        .await
        .expect_err("the rule is refused");

    assert_eq!(refusal.code, ErrorCode::InvalidRequest);
    assert_eq!(
        current_settings(&service).await,
        PermissionConfig::default()
    );
}

fn add_request(ids: &[&str]) -> Request {
    Request::AddAgentSessions {
        agent: AgentKind::Claude,
        agent_session_ids: ids.iter().map(|id| (*id).to_owned()).collect(),
    }
}

async fn listed(service: &CoreService<ClaudeLauncher>) -> Vec<(String, bool)> {
    match service
        .call(Role::Client, Request::ListAgentHistory)
        .await
        .expect("history is listed")
    {
        ResponseBody::AgentHistory { entries } => {
            let mut pairs: Vec<(String, bool)> = entries
                .into_iter()
                .map(|entry| (entry.agent_session_id, entry.in_list))
                .collect();
            pairs.sort();
            pairs
        }
        other => panic!("unexpected answer: {other:?}"),
    }
}

#[tokio::test]
async fn cli_sessions_added_to_the_list_stay_listed_after_a_restart() {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), "history-listed");
    let (service, projects) = service_in(&dir);
    write_transcript(&projects, "aaaa-1111", "birinci");
    write_transcript(&projects, "bbbb-2222", "ikinci");

    let before = listed(&service).await;
    let added = service
        .call(Role::Client, add_request(&["aaaa-1111"]))
        .await
        .expect("sessions are added");
    drop(service);
    let (restarted, _) = service_in(&dir);

    assert_eq!(
        before,
        vec![
            ("aaaa-1111".to_owned(), false),
            ("bbbb-2222".to_owned(), false)
        ]
    );
    assert_eq!(added, ResponseBody::Accepted);
    assert_eq!(
        listed(&restarted).await,
        vec![
            ("aaaa-1111".to_owned(), true),
            ("bbbb-2222".to_owned(), false)
        ]
    );
}

#[tokio::test]
async fn adding_keeps_what_was_listed_before() {
    let (service, projects) = service("listed-twice");
    write_transcript(&projects, "aaaa-1111", "birinci");
    write_transcript(&projects, "bbbb-2222", "ikinci");

    for ids in [["aaaa-1111"], ["bbbb-2222"]] {
        service
            .call(Role::Client, add_request(&ids))
            .await
            .expect("sessions are added");
    }

    assert_eq!(
        listed(&service).await,
        vec![
            ("aaaa-1111".to_owned(), true),
            ("bbbb-2222".to_owned(), true)
        ]
    );
}

#[tokio::test]
async fn cli_session_taken_off_the_list_stays_with_the_cli_and_the_others_stay_listed() {
    let (service, projects) = service("unlisted");
    write_transcript(&projects, "aaaa-1111", "birinci");
    write_transcript(&projects, "bbbb-2222", "ikinci");
    service
        .call(Role::Client, add_request(&["aaaa-1111", "bbbb-2222"]))
        .await
        .expect("sessions are added");
    let remove = || Request::RemoveAgentSession {
        agent: AgentKind::Claude,
        agent_session_id: "aaaa-1111".to_owned(),
    };

    let helper = service.call(Role::Broker, remove()).await;
    assert_eq!(helper.expect_err("refused").code, ErrorCode::Forbidden);
    service
        .call(Role::Client, remove())
        .await
        .expect("the session is taken off the list");

    assert_eq!(
        listed(&service).await,
        vec![
            ("aaaa-1111".to_owned(), false),
            ("bbbb-2222".to_owned(), true)
        ]
    );
}

#[tokio::test]
async fn helper_cannot_add_and_a_path_is_not_an_id() {
    let (service, _) = service("listed-refused");

    let helper = service
        .call(Role::Broker, add_request(&["aaaa-1111"]))
        .await
        .expect_err("the helper is refused");
    let path = service
        .call(Role::Client, add_request(&["../aaaa-1111"]))
        .await
        .expect_err("a path is refused");

    assert_eq!(helper.code, ErrorCode::Forbidden);
    assert_eq!(path.code, ErrorCode::InvalidRequest);
}

fn secret_request(session_id: &str) -> Request {
    Request::RunWithSecret {
        session_id: session_id.to_owned(),
        command: "printenv API_TOKEN".to_owned(),
        names: vec!["API_TOKEN".to_owned()],
    }
}

fn secret_answer() -> Request {
    Request::AnswerSecret {
        request_id: "yok".to_owned(),
        fingerprint: "yok".to_owned(),
        values: Some([("API_TOKEN".to_owned(), "deger".to_owned())].into()),
    }
}

#[tokio::test]
async fn only_the_helper_asks_for_a_secret_and_only_the_window_gives_one() {
    let (service, _) = service("secret-roles");

    let window_asks = service
        .call(Role::Client, secret_request("yok"))
        .await
        .expect_err("the window does not ask for secrets");
    let helper_answers = service
        .call(Role::Broker, secret_answer())
        .await
        .expect_err("the helper's token is readable by the agent");

    assert_eq!(window_asks.code, ErrorCode::Forbidden);
    assert_eq!(helper_answers.code, ErrorCode::Forbidden);
}

#[tokio::test]
async fn secret_for_an_unknown_session_runs_nothing_and_a_stale_answer_is_refused() {
    let (service, _) = service("secret-unknown");

    let asked = service
        .call(Role::Broker, secret_request("yok"))
        .await
        .expect("the helper gets an answer");
    let answered = service
        .call(Role::Client, secret_answer())
        .await
        .expect_err("nothing waits for this answer");

    assert!(matches!(
        asked,
        ResponseBody::SecretCommand { ran: false, .. }
    ));
    assert_eq!(answered.code, ErrorCode::UnknownPermissionRequest);
}

fn handoff_request(from: &str, to: &str) -> Request {
    Request::HandOff {
        from_session_id: from.to_owned(),
        to_session_id: to.to_owned(),
        note: "devral".to_owned(),
    }
}

#[tokio::test]
async fn only_the_window_hands_work_over_and_a_bad_handoff_is_an_error_it_can_show() {
    let (service, _) = service("handoff");

    let helper = service
        .call(Role::Broker, handoff_request("aaaa", "bbbb"))
        .await
        .expect_err("the helper is refused");
    let helper_to_new = service
        .call(
            Role::Broker,
            Request::HandOffToNew {
                from_session_id: "aaaa".to_owned(),
                agent: AgentKind::Codex,
                note: "devral".to_owned(),
            },
        )
        .await
        .expect_err("the helper is refused");
    let unknown = service
        .call(Role::Client, handoff_request("aaaa", "bbbb"))
        .await
        .expect_err("unknown sessions are refused");
    let itself = service
        .call(Role::Client, handoff_request("aaaa", "aaaa"))
        .await
        .expect_err("a session cannot hand work to itself");

    assert_eq!(helper.code, ErrorCode::Forbidden);
    assert_eq!(helper_to_new.code, ErrorCode::Forbidden);
    assert_eq!(unknown.code, ErrorCode::UnknownSession);
    assert_eq!(itself.code, ErrorCode::InvalidRequest);
}

#[tokio::test]
async fn only_the_window_moves_a_chat_and_only_once_the_user_turned_it_on() {
    let (service, _) = service("moving");
    let preview = || Request::PreviewMove {
        session_id: "aaaa".to_owned(),
        agent: AgentKind::Codex,
    };
    let moving = || Request::MoveSession {
        session_id: "aaaa".to_owned(),
        agent: AgentKind::Codex,
        fingerprint: "0".to_owned(),
    };

    for request in [preview(), moving()] {
        let helper = service.call(Role::Broker, request).await;
        assert_eq!(helper.expect_err("refused").code, ErrorCode::Forbidden);
    }
    for request in [preview(), moving()] {
        let while_off = service.call(Role::Client, request).await;
        let refusal = while_off.expect_err("refused");
        assert_eq!(refusal.code, ErrorCode::InvalidRequest);
        assert!(refusal.message.contains("turned off"));
    }
    let settings = WorkspaceSettings {
        moving_chats_on: true,
        ..WorkspaceSettings::default()
    };
    service
        .call(Role::Client, Request::SetWorkspaceSettings { settings })
        .await
        .expect("the setting is saved");
    let once_on = service.call(Role::Client, preview()).await;
    assert_eq!(
        once_on.expect_err("no such session").code,
        ErrorCode::UnknownSession
    );
}

#[tokio::test]
async fn search_covers_the_listed_cli_sessions_alone_with_secrets_masked() {
    let (service, projects) = service("search");
    let secret = format!("sk-ant-{}", "a1B2".repeat(8));
    write_transcript(&projects, "aaaa-1111", &format!("Kaydırma için {secret}"));
    write_transcript(&projects, "bbbb-2222", "kaydırma, listede değil");
    service
        .call(Role::Client, add_request(&["aaaa-1111"]))
        .await
        .expect("the session is added");
    let search = async |query: &str| {
        let query = query.to_owned();
        match service
            .call(Role::Client, Request::SearchSessions { query })
            .await
        {
            Ok(ResponseBody::SearchResults {
                results,
                in_agent_history,
            }) => (results, in_agent_history),
            other => panic!("unexpected answer: {other:?}"),
        }
    };

    let (own, history) = search("kaydirma").await;

    assert_eq!(own, []);
    assert_eq!(history.len(), 1);
    assert_eq!(
        (history[0].session_id.as_str(), history[0].seq),
        ("aaaa-1111", 1)
    );
    let shown: String = history[0]
        .snippet
        .iter()
        .map(|part| part.text.as_str())
        .collect();
    assert_eq!(shown, format!("Kaydırma için {MASK}"));
    assert_eq!(search(&secret).await, (Vec::new(), Vec::new()));
    assert_eq!(search("   ").await, (Vec::new(), Vec::new()));
}

#[tokio::test]
async fn helper_may_not_search() {
    let (service, _) = service("search-refused");
    let query = "x".to_owned();

    let refusal = service
        .call(Role::Broker, Request::SearchSessions { query })
        .await
        .expect_err("the helper is refused");

    assert_eq!(refusal.code, ErrorCode::Forbidden);
}

#[tokio::test]
async fn window_reads_what_the_computer_uses_and_the_helper_may_not() {
    let (service, projects) = service("computer");
    let request = |folder: &Path| Request::ComputerUsage {
        folder: Some(folder.display().to_string()),
    };
    fs::create_dir_all(&projects).expect("folder is created");

    let answer = service
        .call(Role::Client, request(&projects))
        .await
        .expect("the computer is measured");
    let refusal = service
        .call(Role::Broker, request(&projects))
        .await
        .expect_err("the helper is refused");

    let ResponseBody::ComputerUsage { usage } = answer else {
        panic!("unexpected answer: {answer:?}");
    };
    let cpu = usage.cpu_percent.expect("known from the first answer on");
    assert!((0.0..=100.0).contains(&cpu), "{cpu}");
    for amount in [usage.memory, usage.disk] {
        let amount = amount.expect("measured on this system");
        assert!(amount.used_bytes > 0 && amount.used_bytes < amount.total_bytes);
    }
    assert_eq!(usage.agents, []);
    assert_eq!(refusal.code, ErrorCode::Forbidden);
}

#[tokio::test]
async fn only_the_window_sets_up_the_browser_and_only_the_helper_uses_it() {
    let (service, _) = service("browser");
    let set = |request| Request::Browser { request };
    let answer = service
        .call(
            Role::Client,
            set(BrowserRequest::AddSite {
                site: "docs.ornek.example".to_owned(),
            }),
        )
        .await
        .expect("it is kept");
    let ResponseBody::Browser {
        reply: BrowserReply::Listing { listing },
    } = answer
    else {
        panic!("unexpected answer: {answer:?}");
    };
    assert_eq!(listing.sites, ["docs.ornek.example"]);
    assert!(!listing.on && listing.allowed && listing.program.is_none());
    let refused = service
        .call(Role::Client, set(BrowserRequest::Switch { on: true }))
        .await
        .expect("it is answered");
    assert_eq!(
        refused,
        ResponseBody::Browser {
            reply: BrowserReply::Refused {
                refusal: BrowserRefusal::NoBrowser
            }
        }
    );

    let look = Request::Logins {
        request: LoginRequest::Look,
    };
    let by_window = service.call(Role::Client, look.clone()).await;
    let ResponseBody::Logins {
        reply: LoginReply::Listing { listing },
    } = by_window.expect("it is answered")
    else {
        panic!("another answer");
    };
    assert!(!listing.on && listing.logins.is_empty());
    let by_helper = service.call(Role::Broker, look).await;
    assert_eq!(by_helper.expect_err("refused").code, ErrorCode::Forbidden);

    let uses = Request::UseBrowser {
        key: "tahmin".to_owned(),
        input: serde_json::json!({ "action": "look" }),
    };
    let by_window = service.call(Role::Client, uses.clone()).await;
    assert_eq!(by_window.expect_err("refused").code, ErrorCode::Forbidden);
    let by_helper = service.call(Role::Broker, uses).await.expect("answered");
    assert!(matches!(
        by_helper,
        ResponseBody::BrowserAnswer { done: false, .. }
    ));
    let sets = service.call(Role::Broker, set(BrowserRequest::Look)).await;
    assert_eq!(sets.expect_err("refused").code, ErrorCode::Forbidden);
}
