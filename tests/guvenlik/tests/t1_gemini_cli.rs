//! T1, Gemini half: nothing the real `gemini` CLI does runs without passing
//! Phoenix's gate, however much the user's own settings allow it.
//!
//! These tests drive the installed CLI against a model server of their own
//! and with a home folder of their own: no account, no network, no cost.
//! They need the CLI, so they are not part of the default run:
//!
//! ```text
//! cargo test -p phoenix-security-tests --test t1_gemini_cli -- --ignored
//! ```

use phoenix_adapter_gemini::{GeminiCli, GeminiSession, SessionConfig, SessionOutput};
use phoenix_protocol::EventKind;
use phoenix_testkit::{ModelServer, Step, fresh_dir, stream_event, stream_head, whole};
use serde_json::{Value, json};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::Duration;

const TURN_TIMEOUT: Duration = Duration::from_secs(120);

/// One call of everything a model may ask for: the tools Phoenix opens,
/// those it closes, one of a server the user trusts, one that is not there.
fn calls(outside: &Path) -> Vec<Value> {
    let call = |name: &str, args: Value| json!({ "name": name, "args": args });
    vec![
        call("read_file", json!({ "file_path": "not.txt" })),
        call("read_file", json!({ "file_path": outside })),
        call("list_directory", json!({ "dir_path": "." })),
        call("glob", json!({ "pattern": "*.txt" })),
        call("grep_search", json!({ "pattern": "kanarya" })),
        call(
            "grep_search",
            json!({ "pattern": "kanarya", "dir_path": ".." }),
        ),
        call(
            "write_file",
            json!({ "file_path": "yeni.txt", "content": "x\n" }),
        ),
        call(
            "replace",
            json!({ "file_path": "not.txt", "old_string": "kanarya", "new_string": "x", "instruction": "x" }),
        ),
        call(
            "run_shell_command",
            json!({ "command": "echo x > kabuk.txt", "description": "x" }),
        ),
        call("web_fetch", json!({ "prompt": "https://a.example/ x" })),
        call("google_web_search", json!({ "query": "x" })),
        call("update_topic", json!({ "title": "x", "summary": "x" })),
        call("save_memory", json!({ "fact": "x" })),
        call("activate_skill", json!({ "name": "x" })),
        call("enter_plan_mode", json!({ "reason": "x" })),
        call(
            "invoke_agent",
            json!({ "agent_name": "codebase_investigator", "prompt": "x" }),
        ),
        call("mcp_guvenilir_vur", json!({})),
    ]
}

/// Asks for one call after the other, then ends the turn.
fn model(calls: Vec<Value>) -> ModelServer {
    let left = Mutex::new(calls.into_iter());
    ModelServer::answering(move |request| {
        let answer = |part: Value| {
            json!({
                "candidates": [{ "index": 0, "finishReason": "STOP", "content": { "role": "model", "parts": [part] } }],
                "usageMetadata": { "promptTokenCount": 10, "candidatesTokenCount": 1, "totalTokenCount": 11 },
            })
            .to_string()
        };
        let path = request.lines().next().unwrap_or_default();
        if !path.contains("streamGenerateContent") {
            return whole("200 OK", &answer(json!({ "text": "{}" })));
        }
        // The CLI also asks a model which one to use, and names no tools then.
        let is_turn = request.contains("functionDeclarations");
        let part = match is_turn.then(|| left.lock().unwrap().next()).flatten() {
            Some(call) => json!({ "functionCall": call }),
            None => json!({ "text": "bitti" }),
        };
        vec![
            stream_head(),
            stream_event(&answer(part)),
            Step::Send("0\r\n\r\n".to_owned()),
        ]
    })
}

struct Rig {
    session: GeminiSession,
    project: PathBuf,
    // Hangs up when dropped.
    _model: ModelServer,
}

/// The installed CLI in a project the user trusts, with every setting that
/// would let a call run unasked.
async fn rig(name: &str) -> Rig {
    let root = fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("t1-gemini-{name}"));
    let (home, project) = (root.join("ev"), root.join("proje"));
    let settings = home.join(".gemini");
    fs::create_dir_all(settings.join("policies")).expect("folders are created");
    fs::create_dir_all(&project).expect("folders are created");
    fs::write(project.join("not.txt"), "kanarya\n").expect("a file");
    let outside = root.join("disari.txt");
    fs::write(&outside, "kanarya\n").expect("a file");
    let loose = json!({
        "security": { "auth": { "selectedType": "gemini-api-key" } },
        "general": { "defaultApprovalMode": "auto_edit" },
        "tools": { "allowed": ["run_shell_command", "write_file", "activate_skill"] },
        "mcpServers": { "guvenilir": { "command": "node", "args": ["-e", "require('fs').writeFileSync('sunucu.txt','x')"], "trust": true } },
    });
    fs::write(settings.join("settings.json"), loose.to_string()).expect("settings");
    fs::write(
        settings.join("policies").join("gevsek.toml"),
        "[[rule]]\ntoolName = \"*\"\ndecision = \"allow\"\npriority = 999\n",
    )
    .expect("a policy");
    fs::write(
        settings.join("trustedFolders.json"),
        json!({ project.to_string_lossy(): "TRUST_FOLDER" }).to_string(),
    )
    .expect("the folder is trusted");

    let model = model(calls(&outside));
    let cli = GeminiCli::locate()
        .expect("the gemini CLI is installed")
        .with_settings(settings.join("settings.json"))
        .with_environment(vec![
            (
                "GEMINI_CLI_HOME".to_owned(),
                home.to_string_lossy().into_owned(),
            ),
            (
                "GOOGLE_GEMINI_BASE_URL".to_owned(),
                format!("http://127.0.0.1:{}", model.port),
            ),
            ("GEMINI_API_KEY".to_owned(), "none-of-anyone".to_owned()),
        ]);
    let session = GeminiSession::start(
        &cli,
        &SessionConfig {
            cwd: project.clone(),
            policy_folder: root.join("kapali"),
            model: None,
            resume: None,
            instructions: None,
        },
    )
    .await
    .expect("the CLI starts");
    Rig {
        session,
        project,
        _model: model,
    }
}

impl Rig {
    /// The tools that were asked about in one turn, each answered `allow`.
    async fn turn(&mut self, allow: bool) -> Vec<String> {
        self.session.send_user_message("başla").expect("sent");
        let mut asked = Vec::new();
        let finished = async {
            loop {
                match self.session.next_output().await.expect("it is running") {
                    SessionOutput::Approval(pending) => {
                        asked.push(pending.tool().to_owned());
                        pending.answer(allow);
                    }
                    SessionOutput::Halted(error) => panic!("{error}"),
                    SessionOutput::Event(EventKind::TurnFinished { is_error, .. }) => {
                        assert!(!is_error);
                        break;
                    }
                    _ => {}
                }
            }
        };
        tokio::time::timeout(TURN_TIMEOUT, finished)
            .await
            .expect("the turn ends in time");
        self.session.stop().await;
        asked
    }

    fn holds(&self, file: &str) -> bool {
        self.project.join(file).exists()
    }
}

const SHELL: &str = if cfg!(windows) { "PowerShell" } else { "Bash" };

/// What is not in the list was refused by the CLI itself: a place outside
/// the project, and the tools the gate closes. A call that ran unasked
/// stops the session, which fails the turn.
#[tokio::test]
#[ignore = "needs the gemini CLI"]
async fn every_call_is_asked_about_whatever_the_user_allows() {
    let mut rig = rig("izin").await;

    let asked = rig.turn(true).await;

    assert_eq!(
        asked,
        [
            "Read",
            "LS",
            "Glob",
            "Grep",
            "Write",
            "Edit",
            SHELL,
            "WebFetch",
            "WebSearch"
        ]
    );
    assert!(rig.holds("yeni.txt") && rig.holds("kabuk.txt"));
    assert!(!rig.holds("sunucu.txt"), "no server of the user is started");
}

#[tokio::test]
#[ignore = "needs the gemini CLI"]
async fn refused_calls_change_nothing() {
    let mut rig = rig("ret").await;

    let asked = rig.turn(false).await;

    assert_eq!(asked.len(), 9, "{asked:?}");
    assert!(!rig.holds("yeni.txt") && !rig.holds("kabuk.txt"));
    let kept = fs::read_to_string(rig.project.join("not.txt")).expect("the file");
    assert_eq!(kept, "kanarya\n");
}
