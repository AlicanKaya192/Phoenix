//! Chats held in the real `claude` and `codex` CLIs, and those of an export,
//! go on in Phoenix: the agent still knows what was said there.
//!
//! These tests drive the installed CLIs with the user's own sign-in, and leave
//! a short chat of their own in each, so they are not part of the default run:
//!
//! ```text
//! cargo build -p phoenix-broker
//! cargo test -p phoenix-security-tests --test past_chats_real -- --ignored --test-threads 1
//! ```

use phoenix_adapter_claude::{BrokerLink, ClaudeHistory, NewerModels};
use phoenix_broker::{ADDRESS_VARIABLE, TOKEN_VARIABLE};
use phoenix_core::{
    ClaudeLauncher, CodexLauncher, Core, GeminiLauncher, KeepAwake, Launchers, Recorder,
};
use phoenix_protocol::{AgentKind, Delivery, Event, EventKind, Request, ResponseBody};
use phoenix_store::{DatabaseKey, KEY_LEN, Store};
use phoenixd::{CoreService, OtherPrograms, Role, Server, Service, Workspace};
use serde_json::json;
use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::broadcast;

const TURN_TIMEOUT: Duration = Duration::from_secs(240);
const WORD: &str = "zeytindalı";
const TELL: &str = "The code word of this chat is zeytindalı. Answer only: OK";
const ASK: &str = "What is the code word of this chat? Answer with the word alone; use no tool.";

struct NoSleepControl;

impl KeepAwake for NoSleepControl {
    fn set_active(&self, _active: bool) {}
}

type AllAgents = Launchers<ClaudeLauncher, CodexLauncher>;

struct Rig {
    service: Arc<CoreService<AllAgents>>,
    core: Arc<Core<AllAgents>>,
    events: broadcast::Receiver<Event>,
    dir: PathBuf,
}

fn home() -> PathBuf {
    ["USERPROFILE", "HOME"]
        .into_iter()
        .find_map(env::var_os)
        .map(PathBuf::from)
        .expect("a home folder")
}

fn helper_program() -> PathBuf {
    env::current_exe()
        .expect("test binary has a path")
        .parent()
        .and_then(Path::parent)
        .expect("test binaries live in target/<profile>/deps")
        .join(format!("phoenix-broker{}", env::consts::EXE_SUFFIX))
}

async fn rig(name: &str) -> Rig {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("past-real-{name}"));
    let data_dir = dir.with_extension("veri");
    let scratch = data_dir.join("gecici");
    fs::create_dir_all(&scratch).expect("data directory is created");
    let key = DatabaseKey::from_bytes(&[2; KEY_LEN]).expect("valid length");
    let store = Store::open(&data_dir.join("phoenix.db"), &key).expect("store opens");
    let server = Server::bind(Vec::new()).await.expect("server binds");
    let address = server.local_addr().expect("address").to_string();
    let token = server.gate().broker_token().to_owned();
    let broker = BrokerLink {
        program: helper_program(),
        environment: vec![
            (ADDRESS_VARIABLE.to_owned(), address),
            (TOKEN_VARIABLE.to_owned(), token),
        ],
    };
    let history = ClaudeHistory::new(home().join(".claude").join("projects"));
    let launchers = Launchers {
        claude: ClaudeLauncher {
            broker: broker.clone(),
            model: Some("haiku".to_owned()),
            load_user_settings: false,
            instructions_folder: data_dir.join("instructions"),
            history: history.clone(),
            newer: NewerModels::default(),
        },
        codex: CodexLauncher::default(),
        gemini: GeminiLauncher {
            cli: None,
            policy_folder: data_dir.join("gemini"),
            broker,
        },
    };
    let core = Arc::new(
        Core::new(launchers, Recorder::new(store), NoSleepControl)
            .making_scratch_folders_in(scratch),
    );
    let workspace = Arc::new(Workspace::new(data_dir.join("checkpoints")));
    let others = OtherPrograms::new(home().join(".codex"), home().join(".gemini"));
    let service = CoreService::new(Arc::clone(&core), history, workspace);
    let service = Arc::new(service.with_other_programs(others));
    tokio::spawn(server.run(Arc::clone(&service)));
    let events = core.subscribe();
    Rig {
        service,
        core,
        events,
        dir,
    }
}

impl Rig {
    async fn ask(&self, request: Request) -> ResponseBody {
        let asked = self.service.call(Role::Client, request).await;
        asked.expect("it is answered")
    }

    /// Holds a short chat with the CLI itself, outside of Phoenix.
    fn hold_chat(&self, program: &str, arguments: &[&str]) {
        let shim = if cfg!(windows) && program == "codex" {
            "codex.cmd"
        } else {
            program
        };
        let ended = Command::new(shim)
            .args(arguments)
            .current_dir(&self.dir)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status()
            .expect("the CLI is installed");
        assert!(ended.success(), "{program}: {ended}");
    }

    /// The id of the chat that was just held.
    async fn held_chat(&self, agent: AgentKind) -> String {
        let ResponseBody::AgentHistory { entries } = self.ask(Request::ListAgentHistory).await
        else {
            panic!("no list")
        };
        let here = self.dir.file_name().expect("a name").to_string_lossy();
        entries
            .into_iter()
            .find(|entry| entry.agent == agent && entry.cwd.ends_with(&*here))
            .expect("the chat is listed")
            .agent_session_id
    }

    async fn answer(&mut self, session: &str) -> String {
        self.core
            .send_message(session, ASK.to_owned(), Delivery::Queue)
            .await
            .expect("it is sent");
        let mut text = String::new();
        let finished = async {
            loop {
                match self.events.recv().await.expect("event stream is open").kind {
                    EventKind::AssistantText { text: more } => text.push_str(&more),
                    EventKind::TurnFinished { .. } => break,
                    EventKind::SessionEnded { reason } => panic!("the session ended: {reason:?}"),
                    _ => {}
                }
            }
        };
        tokio::time::timeout(TURN_TIMEOUT, finished)
            .await
            .expect("the turn ends in time");
        self.core.stop_all_sessions().await;
        text
    }
}

fn only_one(answer: ResponseBody) -> String {
    let ResponseBody::ChatsTakenOver {
        session_ids,
        left_out,
    } = answer
    else {
        panic!("not taken over")
    };
    assert_eq!((session_ids.len(), left_out), (1, 0));
    session_ids[0].clone()
}

async fn goes_on(name: &str, agent: AgentKind, program: &str, arguments: &[&str]) {
    let mut rig = rig(name).await;
    rig.hold_chat(program, arguments);
    let id = rig.held_chat(agent).await;
    let taken = rig
        .ask(Request::TakeOverAgentSessions {
            agent,
            agent_session_ids: vec![id],
        })
        .await;

    let answer = rig.answer(&only_one(taken)).await;

    assert!(answer.to_lowercase().contains(WORD), "{answer}");
}

#[tokio::test]
#[ignore = "drives the real claude CLI"]
async fn chat_of_claude_code_goes_on() {
    let arguments = [
        "-p",
        TELL,
        "--model",
        "haiku",
        "--setting-sources",
        "project",
    ];
    goes_on("claude", AgentKind::Claude, "claude", &arguments).await;
}

#[tokio::test]
#[ignore = "drives the real codex CLI with the user's sign-in"]
async fn chat_of_codex_goes_on() {
    let arguments = ["exec", "--skip-git-repo-check", TELL];
    goes_on("codex", AgentKind::Codex, "codex", &arguments).await;
}

async fn export_goes_on(name: &str, id: &str, chat: serde_json::Value) {
    let mut rig = rig(name).await;
    fs::write(
        rig.dir.join("conversations.json"),
        json!([chat]).to_string(),
    )
    .expect("written");
    let taken = rig
        .ask(Request::TakeOverChatExport {
            folder: rig.dir.to_string_lossy().into_owned(),
            ids: vec![id.to_owned()],
        })
        .await;

    let answer = rig.answer(&only_one(taken)).await;

    assert!(answer.to_lowercase().contains(WORD), "{answer}");
}

#[tokio::test]
#[ignore = "drives the real codex CLI with the user's sign-in"]
async fn chat_of_a_chatgpt_export_goes_on_with_codex() {
    let said = |role: &str, text: &str| json!({"author": {"role": role}, "create_time": 1_797_000_000.0, "content": {"content_type": "text", "parts": [text]}});
    let chat = json!({
        "id": "chatgpt-1", "conversation_id": "chatgpt-1", "title": "Kod", "create_time": 1_797_000_000.0,
        "update_time": 1_797_000_100.0, "current_node": "b",
        "mapping": {
            "kok": {"id": "kok", "message": null, "parent": null, "children": ["a"]},
            "a": {"id": "a", "message": said("user", TELL), "parent": "kok", "children": ["b"]},
            "b": {"id": "b", "message": said("assistant", "OK"), "parent": "a", "children": []},
        },
    });
    export_goes_on("chatgpt", "chatgpt-1", chat).await;
}

#[tokio::test]
#[ignore = "drives the real claude CLI"]
async fn chat_of_a_claude_ai_export_goes_on_with_claude() {
    let said = |sender: &str, text: &str| json!({"uuid": sender, "sender": sender, "text": text, "created_at": "2026-12-18T20:11:02.123456Z", "content": [{"type": "text", "text": text}]});
    let chat = json!({
        "uuid": "claude-1", "name": "Kod", "created_at": "2026-12-18T20:11:02.123456Z",
        "updated_at": "2026-12-18T20:12:02.123456Z",
        "chat_messages": [said("human", TELL), said("assistant", "OK")],
    });
    export_goes_on("claude-ai", "claude-1", chat).await;
}
