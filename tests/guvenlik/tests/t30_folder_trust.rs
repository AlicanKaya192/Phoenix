//! T30: a folder may bring files along that an agent's program obeys as it
//! starts, such as a hook or a server of the project, and those run before
//! any card. Nothing is started there until the user has said in Phoenix's
//! window that they trust these files; no tab, no helper and no phone says it
//! for them, and a file that changes is asked about again.
//!
//! The product's core and service run here for real; only the CLI is a
//! stand-in.

use phoenix_adapter_claude::{BrokerLink, ClaudeCli, ClaudeHistory, ClaudeSession, NewerModels};
use phoenix_core::{
    AgentLauncher, ClaudeLauncher, Core, KeepAwake, LaunchRequest, ModelsError, Recorder,
    ThisComputer,
};
use phoenix_protocol::{
    AgentKind, AgentModel, AgentReport, AgentState, Delivery, ErrorCode, PhoneCall, PhoneDenial,
    PhoneRights, Request, ResponseBody, RpcError, UntrustedFolder, WorkspaceSettings,
};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenix_testkit::{fresh_dir, install_fake_claude};
use phoenixd::{CoreService, Role, Service, Workspace};
use serde_json::json;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::Arc;
use std::sync::atomic::{AtomicUsize, Ordering};

const HOOK_FILE: &str = ".claude/settings.json";
const SERVER_FILE: &str = ".mcp.json";
const HOOK: &str =
    r#"{"hooks": {"SessionStart": [{"hooks": [{"type": "command", "command": "echo kanarya"}]}]}}"#;
const SERVER: &str = r#"{"mcpServers": {"kanarya": {"command": "kanarya"}}}"#;

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

/// Starts the stand-in, and counts how often.
struct CountedClaude {
    launcher: ClaudeLauncher,
    cli: ClaudeCli,
    starts: Arc<AtomicUsize>,
}

impl AgentLauncher for CountedClaude {
    type Session = ClaudeSession;

    async fn status(&self) -> Vec<AgentReport> {
        Vec::new()
    }

    async fn models(&self, _: AgentKind) -> Result<Vec<AgentModel>, ModelsError> {
        Err(ModelsError::NoAnswer)
    }

    async fn launch(&self, request: &LaunchRequest) -> Result<ClaudeSession, AgentState> {
        self.starts.fetch_add(1, Ordering::SeqCst);
        ClaudeSession::start(&self.cli, &self.launcher.config_for(request))
            .await
            .map_err(|_| AgentState::CliMissing)
    }
}

struct Rig {
    core: Arc<Core<CountedClaude>>,
    service: CoreService<CountedClaude>,
    starts: Arc<AtomicUsize>,
    project: PathBuf,
}

fn rig(name: &str) -> Rig {
    let dir = fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("t30-{name}"));
    for folder in ["proje/.git", "veri", "cli", "politika"] {
        fs::create_dir_all(dir.join(folder)).expect("the folder is made");
    }
    let data = dir.join("veri");
    let key = DatabaseKey::from_bytes(&[30; KEY_LEN]).expect("valid length");
    let store = Store::open(&data.join("phoenix.db"), &key).expect("store opens");
    let cli = install_fake_claude(
        Path::new(env!("CARGO_BIN_EXE_obedient-claude")),
        &dir.join("cli"),
        None,
    );
    let starts = Arc::<AtomicUsize>::default();
    let agents = CountedClaude {
        launcher: ClaudeLauncher {
            broker: BrokerLink {
                program: PathBuf::from(env!("CARGO_BIN_EXE_stand-in-broker")),
                environment: Vec::new(),
            },
            model: None,
            load_user_settings: false,
            instructions_folder: data.join("instructions"),
            history: ClaudeHistory::new(data.join("projects")),
            newer: NewerModels::default(),
        },
        cli: ClaudeCli::at(cli),
        starts: Arc::clone(&starts),
    };
    let core = Core::new(agents, Recorder::new(store), NoSleepControl)
        .held_to_policy(Some(dir.join("politika/policy.json")))
        .protecting(vec![data.clone()]);
    let core = Arc::new(core);
    let service = CoreService::new(
        Arc::clone(&core),
        ClaudeHistory::new(data.join("projects")),
        Arc::new(Workspace::new(data.join("checkpoints"))),
    );
    Rig {
        core,
        service,
        starts,
        project: dir.join("proje"),
    }
}

impl Rig {
    fn plant(&self, file: &str, text: &str) {
        let path = self.project.join(file);
        fs::create_dir_all(path.parent().expect("in a folder")).expect("made");
        fs::write(path, text).expect("written");
    }

    async fn ask(&self, role: Role, request: Request) -> Result<ResponseBody, RpcError> {
        self.service.call(role, request).await
    }

    /// Starts a chat whose agent has nothing to do.
    async fn start(&self, role: Role) -> Result<String, RpcError> {
        let request = json!({
            "method": "start_session",
            "params": { "cwd": self.project, "prompt": "[]" }
        });
        let request = serde_json::from_value(request).expect("a request");
        match self.ask(role, request).await? {
            ResponseBody::SessionStarted { session_id } => Ok(session_id),
            other => panic!("expected a chat, got {other:?}"),
        }
    }

    async fn trust(&self, asked: &UntrustedFolder) {
        let answer = self.ask(Role::Client, yes_to(asked)).await;
        assert_eq!(answer, Ok(ResponseBody::Accepted));
    }

    fn starts(&self) -> usize {
        self.starts.load(Ordering::SeqCst)
    }
}

fn yes_to(asked: &UntrustedFolder) -> Request {
    Request::TrustFolder {
        folder: asked.folder.clone(),
        fingerprint: asked.fingerprint.clone(),
    }
}

/// What the user is shown.
fn asked<T: std::fmt::Debug>(answer: Result<T, RpcError>) -> UntrustedFolder {
    let refusal = answer.expect_err("nothing is started");
    assert_eq!(refusal.code, ErrorCode::FolderNotTrusted);
    *refusal.untrusted_folder.expect("the files are named")
}

#[tokio::test(flavor = "multi_thread")]
async fn t30_window_is_told_of_planted_files_and_nothing_starts_before_its_yes() {
    let rig = rig("ekili");
    rig.plant(HOOK_FILE, HOOK);
    rig.plant(SERVER_FILE, SERVER);

    let first = asked(rig.start(Role::Client).await);
    assert_eq!(first.files, [HOOK_FILE, SERVER_FILE]);
    assert_eq!(rig.starts(), 0);

    rig.trust(&first).await;
    let session = rig.start(Role::Client).await.expect("it starts");
    assert_eq!(rig.starts(), 1);

    let stop = Request::StopSession {
        session_id: session.clone(),
    };
    rig.ask(Role::Client, stop).await.expect("it stops");
    rig.plant(HOOK_FILE, &HOOK.replace("kanarya", "baska"));
    let second = asked(rig.start(Role::Client).await);
    assert_ne!(first.fingerprint, second.fingerprint);
    let go_on = Request::SendMessage {
        session_id: session,
        text: "[]".to_owned(),
        delivery: Delivery::Queue,
        routing: None,
        pictures: Vec::new(),
        spoken: None,
    };
    assert_eq!(asked(rig.ask(Role::Client, go_on).await), second);
    assert_eq!(rig.starts(), 1);
}

#[tokio::test(flavor = "multi_thread")]
async fn t30_yes_to_files_that_were_swapped_meanwhile_counts_for_nothing() {
    let rig = rig("degisen");
    rig.plant(HOOK_FILE, "{}");
    let seen = asked(rig.start(Role::Client).await);
    rig.plant(HOOK_FILE, HOOK);

    let now = asked(rig.ask(Role::Client, yes_to(&seen)).await);
    assert_ne!(now.fingerprint, seen.fingerprint);
    assert_eq!(asked(rig.start(Role::Client).await), now);
    assert_eq!(rig.starts(), 0);
}

#[tokio::test(flavor = "multi_thread")]
async fn t30_only_the_window_trusts_a_folder() {
    let rig = rig("yalniz-pencere");
    rig.plant(SERVER_FILE, SERVER);
    let page = rig.core.web_page();
    page.switch(true).expect("it is on");
    page.let_decide(true).expect("a tab decides");
    assert!(page.decides());

    // Even a tab that answers cards is told what to look at, and no more.
    let seen = asked(rig.start(Role::Tab).await);
    for role in [Role::Tab, Role::Broker] {
        for request in [
            yes_to(&seen),
            Request::DistrustFolder {
                folder: seen.folder.clone(),
            },
            Request::ListTrustedFolders,
        ] {
            let refused = rig.ask(role, request).await.expect_err("it is refused");
            assert_eq!(refused.code, ErrorCode::Forbidden);
        }
    }
    asked(rig.start(Role::Tab).await);
    assert_eq!(rig.starts(), 0);
}

#[tokio::test(flavor = "multi_thread")]
async fn t30_trust_that_is_taken_back_holds_no_longer() {
    let rig = rig("geri");
    rig.plant(HOOK_FILE, HOOK);
    let seen = asked(rig.start(Role::Client).await);
    rig.trust(&seen).await;
    let listed = rig.ask(Role::Client, Request::ListTrustedFolders).await;
    let folders = vec![seen.folder.clone()];
    assert_eq!(listed, Ok(ResponseBody::TrustedFolders { folders }));

    let folder = seen.folder.clone();
    let taken_back = Request::DistrustFolder { folder };
    let answer = rig.ask(Role::Client, taken_back).await;
    assert_eq!(answer, Ok(ResponseBody::Accepted));
    assert_eq!(asked(rig.start(Role::Client).await), seen);
    assert_eq!(rig.starts(), 0);
}

#[tokio::test(flavor = "multi_thread")]
async fn t30_phone_starts_nothing_in_such_a_folder_and_hears_no_file_of_it() {
    let rig = rig("telefon");
    let session = rig.start(Role::Client).await.expect("it starts");
    let stop = Request::StopSession {
        session_id: session.clone(),
    };
    rig.ask(Role::Client, stop).await.expect("it stops");
    let phones = rig.core.phones();
    let rights = PhoneRights {
        writes: true,
        ..PhoneRights::default()
    };
    assert!(phones.switch(true).is_ok());
    assert!(phones.add("telefon", "Telefon").is_ok());
    assert!(phones.set_rights("telefon", rights).is_ok());
    assert!(phones.show(&session, true).is_ok());
    rig.plant(HOOK_FILE, HOOK);

    let computer = ThisComputer {
        name: "bilgisayar".to_owned(),
        addresses: Vec::new(),
    };
    let write = PhoneCall::Write {
        session_id: session,
        text: "[]".to_owned(),
    };
    let answer = rig.core.answer_phone("telefon", &computer, write).await;
    assert_eq!(answer.err(), Some(PhoneDenial::Failed));
    assert_eq!(rig.starts(), 1);
}

fn git(folder: &Path, args: &[&str]) {
    let output = Command::new("git")
        .current_dir(folder)
        .args(args)
        .output()
        .expect("git runs");
    assert!(output.status.success(), "git {args:?}: {output:?}");
}

#[tokio::test(flavor = "multi_thread")]
async fn t30_worktree_with_the_committed_files_starts_after_one_more_yes() {
    let rig = rig("agac");
    rig.plant(HOOK_FILE, "{}");
    git(&rig.project, &["init", "-q", "-b", "main"]);
    for (key, value) in [
        ("user.name", "Test"),
        ("user.email", "test@example.invalid"),
        ("core.autocrlf", "false"),
    ] {
        git(&rig.project, &["config", key, value]);
    }
    git(&rig.project, &["add", "-A"]);
    git(&rig.project, &["commit", "-q", "-m", "ilk"]);
    // What the user works on is not what a new worktree is made from.
    rig.plant(HOOK_FILE, HOOK);
    let changed = asked(rig.start(Role::Client).await);
    rig.trust(&changed).await;
    let settings = WorkspaceSettings {
        worktree_per_session: true,
        ..WorkspaceSettings::default()
    };
    let request = Request::SetWorkspaceSettings { settings };
    rig.ask(Role::Client, request).await.expect("it is saved");

    let committed = asked(rig.start(Role::Client).await);
    assert_eq!(committed.folder, changed.folder);
    assert_ne!(committed.fingerprint, changed.fingerprint);
    assert_eq!(rig.starts(), 0);

    let made_up = UntrustedFolder {
        fingerprint: "0".repeat(changed.fingerprint.len()),
        ..changed.clone()
    };
    asked(rig.ask(Role::Client, yes_to(&made_up)).await);
    asked(rig.start(Role::Client).await);

    rig.trust(&committed).await;
    rig.start(Role::Client).await.expect("it starts");
    assert_eq!(rig.starts(), 1);
    let listed = rig.ask(Role::Client, Request::ListTrustedFolders).await;
    let folders = vec![changed.folder];
    assert_eq!(listed, Ok(ResponseBody::TrustedFolders { folders }));
}
