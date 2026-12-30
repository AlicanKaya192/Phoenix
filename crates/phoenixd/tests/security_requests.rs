//! The security page's requests: the kept answers and the audit. The
//! helper's token gets none of them. (The package for a bug report asks the
//! agent CLIs for their versions, so its test is with the stand-in agents.)

use phoenix_adapter_claude::{BrokerLink, ClaudeHistory};
use phoenix_core::{ClaudeLauncher, Core, KeepAwake, Recorder};
use phoenix_protocol::{
    AuditCheck, AuditState, CodexAccess, CommandRuleConfig, CommandTrial, Decision, ErrorCode,
    FileMode, McpEndpoint, McpReply, McpRequest, McpServerDraft, PermissionConfig, PolicyState,
    Request, ResponseBody, RuleDecision, SavedRule, SecurityAudit, ShellMode, VaultSettings,
    WorkspaceSettings,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenixd::{AuditSources, CoreService, Role, Server, Service, Workspace};
use std::fs;
use std::net::SocketAddr;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};

const HOUR_MS: u64 = 60 * 60 * 1000;
const PROJECT: &str = "C:/kod/proje";

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

struct Setup {
    service: CoreService<ClaudeLauncher>,
    database: PathBuf,
}

fn open_store(dir: &Path) -> Store {
    let key = DatabaseKey::from_bytes(&[6; KEY_LEN]).expect("valid length");
    Store::open(&dir.join("phoenix.db"), &key).expect("store opens")
}

/// A service whose core keeps agents out of its data folder, unless told
/// not to, with a real listener's address.
async fn setup_with(name: &str, protected: bool, database: Option<PathBuf>) -> Setup {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("security-{name}"));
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
    let closed = if protected {
        vec![dir.clone()]
    } else {
        Vec::new()
    };
    let core = Core::new(launcher, Recorder::new(open_store(&dir)), NoSleepControl);
    let server = Server::bind(Vec::new()).await.expect("a port is free");
    let service = CoreService::new(
        Arc::new(core.protecting(closed)),
        ClaudeHistory::new(dir.join("projects")),
        Arc::new(Workspace::new(dir.join("checkpoints"))),
    )
    .auditing(AuditSources {
        address: server.local_addr().expect("the listener has an address"),
        database: database.unwrap_or_else(|| dir.join("phoenix.db")),
    });
    Setup {
        service,
        database: dir.join("phoenix.db"),
    }
}

async fn setup(name: &str) -> Setup {
    setup_with(name, true, None).await
}

async fn ask(service: &CoreService<ClaudeLauncher>, request: Request) -> ResponseBody {
    service
        .call(Role::Client, request)
        .await
        .expect("the window is answered")
}

async fn audit(service: &CoreService<ClaudeLauncher>) -> SecurityAudit {
    match ask(service, Request::AuditSecurity).await {
        ResponseBody::SecurityAudit { audit } => audit,
        other => panic!("unexpected answer: {other:?}"),
    }
}

fn state_of(audit: &SecurityAudit, check: AuditCheck) -> Option<AuditState> {
    audit
        .findings
        .iter()
        .find(|finding| finding.check == check)
        .map(|finding| finding.state)
}

fn now_ms() -> u64 {
    let since_epoch = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .expect("the clock is past 1970");
    u64::try_from(since_epoch.as_millis()).expect("fits")
}

#[tokio::test]
async fn a_command_is_tried_against_the_saved_rules_and_runs_nowhere() {
    let Setup { service, .. } = setup("deneme").await;
    let settings = PermissionConfig {
        rules: vec![CommandRuleConfig {
            pattern: "git push *".to_owned(),
            decision: RuleDecision::Deny,
        }],
        ..PermissionConfig::default()
    };
    ask(&service, Request::SetPermissionSettings { settings }).await;
    let trial = async |command: &str| {
        let command = command.to_owned();
        match ask(&service, Request::TryCommand { command }).await {
            ResponseBody::CommandTrial { trial } => trial,
            other => panic!("unexpected answer: {other:?}"),
        }
    };

    assert_eq!(
        trial("git push origin main").await,
        CommandTrial {
            decision: RuleDecision::Deny,
            rule: Some("git push *".to_owned())
        }
    );
    assert_eq!(
        trial("git pull").await,
        CommandTrial {
            decision: RuleDecision::Ask,
            rule: None
        }
    );
    let command = "git pull".to_owned();
    let refusal = service.call(Role::Broker, Request::TryCommand { command });
    assert_eq!(
        refusal.await.expect_err("the helper is refused").code,
        ErrorCode::Forbidden
    );
}

/// Two kept answers, written as the core writes them.
fn keep_two(database: &Path) {
    let rule = |id: &str, pattern: &str, left_ms: u64| SavedRule {
        id: id.to_owned(),
        project: PROJECT.to_owned(),
        tool: "Bash".to_owned(),
        pattern: pattern.to_owned(),
        expires_at_ms: now_ms() + left_ms,
    };
    let rules = [
        rule("r-1", "npm *", 2 * HOUR_MS),
        rule("r-2", "pytest *", 23 * HOUR_MS),
    ];
    open_store(database.parent().expect("the file is in a folder"))
        .set_setting(
            "saved_rules",
            &serde_json::to_string(&rules).expect("rules serialise"),
        )
        .expect("rules are written");
}

async fn listed(service: &CoreService<ClaudeLauncher>) -> Vec<String> {
    match ask(service, Request::ListSavedRules).await {
        ResponseBody::SavedRules { rules } => rules.into_iter().map(|rule| rule.id).collect(),
        other => panic!("unexpected answer: {other:?}"),
    }
}

#[tokio::test]
async fn window_lists_the_kept_answers_and_removes_one() {
    let Setup { service, database } = setup("saved").await;
    keep_two(&database);

    assert_eq!(listed(&service).await, ["r-2", "r-1"]);
    let removed = ask(
        &service,
        Request::RemoveSavedRule {
            id: "r-2".to_owned(),
        },
    )
    .await;

    assert_eq!(removed, ResponseBody::Accepted);
    assert_eq!(listed(&service).await, ["r-1"]);
}

#[tokio::test]
async fn helper_neither_adds_removes_nor_reads_a_kept_answer() {
    let Setup { service, database } = setup("helper").await;
    keep_two(&database);

    for request in [
        Request::ListSavedRules,
        Request::RemoveSavedRule {
            id: "r-1".to_owned(),
        },
        Request::AnswerPermission {
            request_id: "p-1".to_owned(),
            fingerprint: "0".to_owned(),
            decision: Decision::AllowInProject,
        },
        Request::SetPermissionSettings {
            settings: PermissionConfig {
                saved_rules_on: true,
                ..PermissionConfig::default()
            },
        },
        Request::AuditSecurity,
        Request::DiagnosticPackage,
    ] {
        let refusal = service
            .call(Role::Broker, request.clone())
            .await
            .expect_err("the helper is refused");
        assert_eq!(refusal.code, ErrorCode::Forbidden, "{request:?}");
    }
    assert_eq!(listed(&service).await, ["r-2", "r-1"], "nothing changed");
}

#[tokio::test]
async fn audit_of_a_new_installation_finds_nothing_wrong() {
    let Setup { service, .. } = setup("audit").await;
    let before = now_ms();

    let audit = audit(&service).await;

    assert!((before..=now_ms()).contains(&audit.at_ms));
    let found: Vec<AuditCheck> = audit.findings.iter().map(|finding| finding.check).collect();
    assert_eq!(
        found,
        [
            AuditCheck::LoopbackOnly,
            AuditCheck::StoreEncrypted,
            AuditCheck::DataFolderClosed,
            AuditCheck::ShellCommands {
                mode: ShellMode::AskAlways
            },
            AuditCheck::FileChanges {
                mode: FileMode::FreeInProject
            },
            AuditCheck::Codex {
                access: CodexAccess::default()
            },
            AuditCheck::SavedRules {
                on: false,
                count: 0
            },
            AuditCheck::MovingChats { on: false },
            AuditCheck::ModelRouting { on: false },
            AuditCheck::VaultForAgents {
                read: false,
                commands: false,
                write: false
            },
            AuditCheck::Memory {
                on: false,
                merging: false,
                past_sessions: false,
                keeps_unasked: false,
                across_projects: false,
            },
            AuditCheck::SecretScans {
                memory: true,
                vault: true,
                backups: true,
            },
            AuditCheck::Rooms { count: 0 },
            AuditCheck::McpServers { count: 0 },
            AuditCheck::Plugins { count: 0 },
            AuditCheck::LocalApi {
                on: false,
                read: false,
            },
            AuditCheck::WebPage {
                on: false,
                decides: false,
            },
            AuditCheck::Phones {
                on: false,
                phones: 0,
                answers: false,
            },
            AuditCheck::Bridge {
                on: false,
                keeps_permissions: false,
                people: 0,
            },
            AuditCheck::AgentBrowser {
                on: false,
                sites: 0,
                asks: true,
                writes_secrets: false,
            },
            AuditCheck::FinishNotice { on: false },
            AuditCheck::Watcher {
                on: false,
                remote: false,
            },
            AuditCheck::MergeQueues { count: 0 },
            AuditCheck::PolicyFile {
                found: PolicyState::Absent
            },
        ]
    );
    for finding in audit.findings {
        assert_eq!(finding.state, AuditState::Passed, "{finding:?}");
    }
}

#[tokio::test]
async fn audit_tells_what_it_looks_at_when_something_is_wrong() {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), "security-plain");
    let plain = dir.join("duz.db");
    fs::write(&plain, b"SQLite format 3\0ve gerisi").expect("the file is written");
    let Setup { service, .. } = setup_with("wrong", false, Some(plain)).await;

    let audit = audit(&service).await;

    assert_eq!(
        state_of(&audit, AuditCheck::StoreEncrypted),
        Some(AuditState::Failed)
    );
    assert_eq!(
        state_of(&audit, AuditCheck::DataFolderClosed),
        Some(AuditState::Failed)
    );
}

#[tokio::test]
async fn audit_says_so_when_the_file_cannot_be_looked_at() {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), "security-short");
    let short = dir.join("bos.db");
    fs::write(&short, b"").expect("the file is written");

    for (name, file) in [("empty", short), ("missing", dir.join("yok.db"))] {
        let Setup { service, .. } = setup_with(name, true, Some(file)).await;
        assert_eq!(
            state_of(&audit(&service).await, AuditCheck::StoreEncrypted),
            Some(AuditState::Unchecked),
            "{name}"
        );
    }
}

#[tokio::test]
async fn audit_fails_a_listener_that_others_could_reach() {
    for address in ["0.0.0.0:4000", "192.168.1.20:4000", "[::]:4000"] {
        let Setup { service, database } = setup("address").await;
        let service = service.auditing(AuditSources {
            address: address.parse::<SocketAddr>().expect("an address"),
            database,
        });
        assert_eq!(
            state_of(&audit(&service).await, AuditCheck::LoopbackOnly),
            Some(AuditState::Failed),
            "{address}"
        );
    }
}

#[tokio::test]
async fn audit_says_that_chats_may_go_to_another_provider() {
    let Setup { service, .. } = setup("moving").await;
    let settings = WorkspaceSettings {
        moving_chats_on: true,
        ..WorkspaceSettings::default()
    };
    ask(&service, Request::SetWorkspaceSettings { settings }).await;

    assert_eq!(
        state_of(&audit(&service).await, AuditCheck::MovingChats { on: true }),
        Some(AuditState::Loosened)
    );
}

#[tokio::test]
async fn audit_says_how_far_the_vault_is_open_to_agents() {
    let Setup { service, .. } = setup("vault-open").await;
    let folder = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), "security-vault");
    let settings = |on| VaultSettings {
        on,
        folder: Some(folder.display().to_string()),
        agents_read: true,
        agents_write: true,
        ..VaultSettings::default()
    };

    ask(
        &service,
        Request::SetVaultSettings {
            settings: settings(true),
        },
    )
    .await;
    let open = AuditCheck::VaultForAgents {
        read: true,
        commands: false,
        write: true,
    };
    assert_eq!(
        state_of(&audit(&service).await, open),
        Some(AuditState::Loosened)
    );

    ask(
        &service,
        Request::SetVaultSettings {
            settings: settings(false),
        },
    )
    .await;
    let closed = AuditCheck::VaultForAgents {
        read: false,
        commands: false,
        write: false,
    };
    assert_eq!(
        state_of(&audit(&service).await, closed),
        Some(AuditState::Passed),
        "a vault that is off is open to nobody"
    );
}

#[tokio::test]
async fn audit_counts_the_mcp_servers_that_are_switched_on() {
    let Setup { service, .. } = setup("mcp").await;
    let mcp = |request| ask(&service, Request::Mcp { request });
    assert_eq!(
        state_of(&audit(&service).await, AuditCheck::McpServers { count: 0 }),
        Some(AuditState::Passed)
    );
    for (name, count) in [("bir", 1), ("iki", 2)] {
        let draft = McpServerDraft {
            name: name.to_owned(),
            endpoint: McpEndpoint::Command {
                command: "db".to_owned(),
                args: Vec::new(),
            },
            variables: Vec::new(),
        };
        let saved = mcp(McpRequest::Save { id: None, draft }).await;
        // One that is only added does not count.
        let before = AuditCheck::McpServers { count: count - 1 };
        assert!(state_of(&audit(&service).await, before).is_some());
        let ResponseBody::Mcp {
            reply: McpReply::Servers { servers },
        } = saved
        else {
            panic!("unexpected answer: {saved:?}");
        };
        let added = servers.last().expect("it was added").clone();
        mcp(McpRequest::SwitchOn {
            id: added.id,
            fingerprint: added.fingerprint,
        })
        .await;
        assert_eq!(
            state_of(&audit(&service).await, AuditCheck::McpServers { count }),
            Some(AuditState::Loosened)
        );
    }
}

#[tokio::test]
async fn audit_counts_the_kept_answers_and_changes_nothing() {
    let Setup { service, database } = setup("count").await;
    keep_two(&database);
    let settings = PermissionConfig {
        saved_rules_on: true,
        ..PermissionConfig::default()
    };
    ask(&service, Request::SetPermissionSettings { settings }).await;
    let stored = fs::read(&database).expect("the file is readable");

    let audit = audit(&service).await;

    assert_eq!(
        state_of(&audit, AuditCheck::SavedRules { on: true, count: 2 }),
        Some(AuditState::Loosened)
    );
    assert_eq!(
        fs::read(&database).expect("the file is readable"),
        stored,
        "the audit only reads"
    );
}
