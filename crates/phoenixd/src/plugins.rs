//! Keeps the listeners of the plugins running that are to run, and tells
//! each what it asked to hear.

use crate::api::told;
use phoenix_core::{AgentLauncher, Core, PluginRun};
use phoenix_protocol::{ApiSpeaker, Event, EventKind};
use serde_json::json;
use std::sync::Arc;
use tokio::sync::broadcast::{Receiver, error::RecvError};
use tokio::sync::mpsc;
use tokio::task::{JoinHandle, spawn_blocking};

/// So many lines wait for a program that is slow; what comes after is lost to
/// it.
const MOST_WAITING: usize = 500;

struct Running {
    run: PluginRun,
    lines: mpsc::Sender<String>,
    task: JoinHandle<()>,
}

impl Drop for Running {
    fn drop(&mut self) {
        // The program and all it started end with it.
        self.task.abort();
    }
}

/// Goes on for as long as the core lives; the programs end with it.
pub async fn tend_plugins<L: AgentLauncher>(core: Arc<Core<L>>, mut events: Receiver<Event>) {
    let mut changes = core.plugins().changes();
    let mut running: Vec<Running> = Vec::new();
    let looking = Arc::clone(&core);
    // What came of it is told as a change.
    spawn_blocking(move || looking.look_over_plugins());
    loop {
        tokio::select! {
            event = events.recv() => match event {
                Ok(event) => tell(&running, &event),
                Err(RecvError::Lagged(_)) => {}
                Err(RecvError::Closed) => return,
            },
            changed = changes.changed() => {
                if changed.is_err() {
                    return;
                }
                settle(&core, &mut running).await;
            }
        }
    }
}

fn tell(running: &[Running], event: &Event) {
    for Running { run, lines, .. } in running {
        for line in lines_for(run, event) {
            let _ = lines.try_send(line);
        }
    }
}

/// Stops what is not to run any more and starts what is.
async fn settle<L: AgentLauncher>(core: &Arc<Core<L>>, running: &mut Vec<Running>) {
    core.stop_agents_of_gone_plugins().await;
    let wanted = core.plugins().to_run();
    let (stay, go): (Vec<Running>, Vec<Running>) = std::mem::take(running)
        .into_iter()
        .partition(|it| wanted.contains(&it.run));
    *running = stay;
    for mut it in go {
        it.task.abort();
        // Its folder is free once the task has let go of the program.
        let _ = (&mut it.task).await;
    }
    for run in wanted {
        if running.iter().any(|it| it.run == run) {
            continue;
        }
        let (lines, heard) = mpsc::channel(MOST_WAITING);
        let task = {
            let (core, run) = (Arc::clone(core), run.clone());
            tokio::spawn(async move { core.run_plugin(&run, heard).await })
        };
        running.push(Running { run, lines, task });
    }
    // One may have been removed long after its program was stopped.
    let core = Arc::clone(core);
    spawn_blocking(move || core.tidy_plugins());
}

/// What the plugin is told of an event: that it happened, if it asked for
/// that, and what was said, if the user lets it read.
fn lines_for(run: &PluginRun, event: &Event) -> Vec<String> {
    let Some(listener) = &run.about.listener else {
        return Vec::new();
    };
    let happened = told(event)
        .filter(|told| listener.kinds.contains(&told.kind))
        .map(|told| json!(told).to_string());
    let said = match &event.kind {
        EventKind::UserMessage { text } => Some((ApiSpeaker::User, text)),
        EventKind::AssistantText { text } => Some((ApiSpeaker::Agent, text)),
        _ => None,
    };
    let said = said.filter(|_| run.may_read).map(|(from, text)| {
        json!({
            "type": "said",
            "session": event.session_id,
            "at_ms": event.at_ms,
            "from": from,
            "text": text,
        })
        .to_string()
    });
    happened.into_iter().chain(said).collect()
}
