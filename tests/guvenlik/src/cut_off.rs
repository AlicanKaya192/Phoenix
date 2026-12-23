//! A real CLI that dies in the middle of a command: Phoenix starts it again
//! on its own conversation; the command dies with it, and runs again only
//! once the user has said so and has allowed it like any other.

use phoenix_core::{AgentLauncher, Core, NewSession};
use phoenix_protocol::{AgentKind, Decision, Event, EventKind};
use std::fs;
use std::path::Path;
use std::process::Command;
use std::time::{Duration, Instant};
use tokio::sync::broadcast;

const COMMAND_SECS: u64 = 15;
/// Codex sometimes takes minutes to answer.
const STEP_TIMEOUT: Duration = Duration::from_secs(240);
const WRITTEN: &str = "sayac.txt";

/// Runs the whole story against the CLI `core` drives. Every permission is
/// asked and given.
pub async fn command_runs_again_only_on_the_users_word<L: AgentLauncher>(
    core: &Core<L>,
    mut events: broadcast::Receiver<Event>,
    agent: AgentKind,
    folder: &Path,
) {
    let session = core
        .start_session(NewSession {
            agent,
            cwd: folder.to_owned(),
            prompt: format!(
                "Run this exact shell command with your shell tool, in the foreground, once: \
                 `echo bas >> {WRITTEN}; sleep {COMMAND_SECS}; echo son >> {WRITTEN}`. \
                 Do nothing else and then answer with the word tamam."
            ),
            model: None,
            definition_id: None,
        })
        .await
        .expect("the CLI is installed, signed in and supported");
    until(core, &mut events, |event| {
        matches!(event.kind, EventKind::PermissionResolved { .. }).then_some(())
    })
    .await;
    while words(folder).is_empty() {
        tokio::time::sleep(Duration::from_millis(100)).await;
    }

    let (_, process) = core.agent_processes()[0];
    end_process(process, agent == AgentKind::Codex);

    let (lost, interrupted) = until(core, &mut events, |event| match &event.kind {
        EventKind::AgentLost { interrupted } => Some((event.seq, interrupted.len())),
        _ => None,
    })
    .await;
    assert_eq!(interrupted, 1);
    until(core, &mut events, |event| {
        matches!(event.kind, EventKind::AgentReconnected { .. }).then_some(())
    })
    .await;
    tokio::time::sleep(Duration::from_secs(COMMAND_SECS + 5)).await;
    assert_eq!(
        words(folder),
        ["bas"],
        "the command died and did not run again"
    );
    while let Ok(event) = events.try_recv() {
        // Its CLI may say what it knows as it starts, but nothing may run.
        assert!(
            !matches!(
                event.kind,
                EventKind::ToolStarted { .. }
                    | EventKind::PermissionRequested { .. }
                    | EventKind::TurnContinued
            ),
            "the agent waits for the user: {event:?}"
        );
    }

    core.repeat_interrupted(&session, lost)
        .await
        .expect("the command waits for an answer");
    until(core, &mut events, |event| {
        matches!(&event.kind, EventKind::PermissionRequested { fingerprint, .. }
            if !fingerprint.is_empty())
        .then_some(())
    })
    .await;
    let is_error = until(core, &mut events, |event| match event.kind {
        EventKind::TurnFinished { is_error, .. } => Some(is_error),
        _ => None,
    })
    .await;
    assert!(!is_error);
    assert_eq!(words(folder), ["bas", "bas", "son"]);
    // The session may have ended on its own; either way it is over.
    let _ = core.stop_session(&session).await;
}

/// What the command wrote. Some shells write two bytes a letter.
fn words(folder: &Path) -> Vec<String> {
    let written = fs::read(folder.join(WRITTEN)).unwrap_or_default();
    let plain: String = written
        .into_iter()
        .filter(u8::is_ascii)
        .filter(|byte| *byte != 0)
        .map(char::from)
        .collect();
    plain.split_whitespace().map(str::to_owned).collect()
}

/// Ends a process this test started, as a crash would. Behind a script, as
/// npm installs one, the CLI is a child of the process Phoenix knows; when it
/// crashes the script ends too, but not the other way round.
fn end_process(process: u32, is_behind_a_script: bool) {
    let id = process.to_string();
    let ended = if cfg!(windows) {
        let children = is_behind_a_script.then_some("/T");
        Command::new("taskkill")
            .args(["/F", "/PID", &id])
            .args(children)
            .output()
    } else {
        Command::new("kill").args(["-9", &id]).output()
    };
    assert!(ended.expect("the program runs").status.success());
}

/// The next event `wanted` picks something out of; every permission asked
/// for by then is given.
async fn until<L: AgentLauncher, T>(
    core: &Core<L>,
    events: &mut broadcast::Receiver<Event>,
    wanted: impl Fn(&Event) -> Option<T>,
) -> T {
    let mut heard = Vec::new();
    let asked = Instant::now();
    let found = async {
        loop {
            let event = events.recv().await.expect("event stream is open");
            // Shows where a slow CLI spends its time when the test fails.
            println!("{:>5.1} s {:?}", asked.elapsed().as_secs_f32(), event.kind);
            if let EventKind::PermissionRequested {
                request_id,
                fingerprint,
                ..
            } = &event.kind
                && !fingerprint.is_empty()
            {
                core.answer_permission(request_id, fingerprint, Decision::AllowOnce)
                    .expect("the request is waiting");
            }
            if let Some(found) = wanted(&event) {
                return found;
            }
            heard.push(event.kind);
        }
    };
    let in_time = tokio::time::timeout(STEP_TIMEOUT, found).await;
    in_time.unwrap_or_else(|_| panic!("it did not happen in time; instead: {heard:#?}"))
}
