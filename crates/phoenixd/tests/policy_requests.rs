//! What the window hears of the policy file, and what the security audit
//! says about it. The helper's token gets none of it.

use phoenix_adapter_claude::{BrokerLink, ClaudeHistory};
use phoenix_core::{ClaudeLauncher, Core, KeepAwake, Recorder};
use phoenix_platform::may_be_changed;
use phoenix_protocol::{
    AgentKind, AuditCheck, AuditState, ErrorCode, NetworkAccess, PolicyLimits, PolicyProblem,
    PolicyReport, PolicyState, Request, ResponseBody, SessionChoices, VaultSettings,
    WorkspaceSettings,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenixd::{CoreService, Role, Service, Workspace};
use std::fs;
use std::path::PathBuf;
use std::sync::Arc;

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

struct Setup {
    service: CoreService<ClaudeLauncher>,
    file: PathBuf,
}

/// A service whose policy file says `policy`, if anything.
fn setup(name: &str, policy: Option<&str>) -> Setup {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("policy-{name}"));
    fs::create_dir(dir.join("yonetici")).expect("made");
    let file = dir.join("yonetici").join("policy.json");
    if let Some(policy) = policy {
        fs::write(&file, policy).expect("written");
    }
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
    let key = DatabaseKey::from_bytes(&[13; KEY_LEN]).expect("valid length");
    let store = Store::open(&dir.join("phoenix.db"), &key).expect("store opens");
    let core = Core::new(launcher, Recorder::new(store), NoSleepControl)
        .held_to_policy(Some(file.clone()));
    let service = CoreService::new(
        Arc::new(core),
        ClaudeHistory::new(dir.join("projects")),
        Arc::new(Workspace::new(dir.join("checkpoints"))),
    );
    Setup { service, file }
}

impl Setup {
    async fn ask(&self, request: Request) -> ResponseBody {
        let answer = self.service.call(Role::Client, request).await;
        answer.expect("the window is answered")
    }

    async fn policy(&self, request: Request) -> PolicyReport {
        match self.ask(request).await {
            ResponseBody::Policy { policy } => policy,
            other => panic!("unexpected answer: {other:?}"),
        }
    }

    /// The two findings about the file.
    async fn audited(&self) -> Vec<(AuditCheck, AuditState)> {
        let ResponseBody::SecurityAudit { audit } = self.ask(Request::AuditSecurity).await else {
            panic!("expected an audit");
        };
        audit
            .findings
            .into_iter()
            .filter(|finding| {
                matches!(
                    finding.check,
                    AuditCheck::PolicyFile { .. } | AuditCheck::PolicyFileProtected
                )
            })
            .map(|finding| (finding.check, finding.state))
            .collect()
    }
}

#[tokio::test]
async fn window_hears_the_limits_and_has_the_file_read_again() {
    let setup = setup(
        "oku",
        Some(r#"{"version": 1, "max_network_access": "ask"}"#),
    );

    let read = setup.policy(Request::GetPolicy).await;
    assert_eq!(
        read,
        PolicyReport {
            path: setup.file.display().to_string(),
            state: PolicyState::Active,
            limits: PolicyLimits {
                network: NetworkAccess::Ask,
                ..PolicyLimits::widest()
            },
        }
    );

    fs::write(&setup.file, "{\"version\": 1,\n\"gizli-anahtar\": 5}").expect("written");
    assert_eq!(setup.policy(Request::GetPolicy).await, read, "not yet");
    let again = setup.policy(Request::ReadPolicyAgain).await;

    assert_eq!(
        again.state,
        PolicyState::Broken {
            problem: PolicyProblem::KeyUnknown,
            line: Some(2),
        }
    );
    assert_eq!(again.limits, PolicyLimits::strictest());
    let told = serde_json::to_string(&again).expect("it serialises");
    assert!(!told.contains("gizli-anahtar"), "{told}");
}

#[tokio::test]
async fn window_hears_that_it_was_the_policy_that_refused() {
    let setup = setup(
        "ret",
        Some(
            r#"{"version": 1, "providers": [], "moving_chats": false, "vault_for_agents": false}"#,
        ),
    );

    for request in [
        Request::ListModels {
            agent: AgentKind::Codex,
        },
        Request::StartScratchSession {
            prompt: "merhaba".to_owned(),
            agent: AgentKind::Claude,
            model: None,
            effort: None,
            definition_id: None,
            routing: None,
            choices: SessionChoices::default(),
        },
        Request::SetWorkspaceSettings {
            settings: WorkspaceSettings {
                moving_chats_on: true,
                ..WorkspaceSettings::default()
            },
        },
        Request::SetVaultSettings {
            settings: VaultSettings {
                agents_read: true,
                ..VaultSettings::default()
            },
        },
    ] {
        let refusal = setup
            .service
            .call(Role::Client, request.clone())
            .await
            .expect_err("it is refused");
        assert_eq!(refusal.code, ErrorCode::LockedByPolicy, "{request:?}");
    }
}

#[tokio::test]
async fn helper_neither_reads_the_policy_nor_has_it_read_again() {
    let setup = setup("yardimci", None);

    for request in [Request::GetPolicy, Request::ReadPolicyAgain] {
        let refusal = setup
            .service
            .call(Role::Broker, request)
            .await
            .expect_err("the helper is refused");
        assert_eq!(refusal.code, ErrorCode::Forbidden);
    }
}

#[tokio::test]
async fn audit_says_whether_there_is_a_policy_and_who_could_change_it() {
    let absent = PolicyState::Absent;
    let active = PolicyState::Active;
    let broken = PolicyState::Broken {
        problem: PolicyProblem::VersionUnknown,
        line: None,
    };
    for (name, text, found, state) in [
        ("yok", None, absent, AuditState::Passed),
        (
            "etkin",
            Some(r#"{"version": 1}"#),
            active,
            AuditState::Stricter,
        ),
        ("bozuk", Some("{}"), broken, AuditState::Failed),
    ] {
        let setup = setup(name, text);
        let mut expected = vec![(AuditCheck::PolicyFile { found }, state)];
        if text.is_some() {
            // The test wrote the file, so agents could write it as well.
            assert_eq!(may_be_changed(&setup.file), Some(true));
            expected.push((AuditCheck::PolicyFileProtected, AuditState::Loosened));
        }

        assert_eq!(setup.audited().await, expected, "{name}");
    }
}
