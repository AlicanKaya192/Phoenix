//! Asking the CLI which models it offers, without a turn.

use crate::cli::GeminiCli;
use crate::gate::Gate;
use crate::protocol::Conversation;
use crate::session::Process;
use phoenix_protocol::AgentModel;
use std::path::Path;
use std::time::Duration;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::Child;
use tokio::time::timeout;

const ANSWER_TIMEOUT: Duration = Duration::from_secs(45);

impl GeminiCli {
    /// The models the CLI offers this account now. It tells them only when a
    /// session opens, so one is opened and left without a message. `None`
    /// when it gives no list in time.
    pub async fn models(&self, policy_folder: &Path) -> Option<Vec<AgentModel>> {
        // No project: nothing of one is read for a list of models.
        let (mut process, gate) = Process::start(self, policy_folder).ok()?;
        let models = timeout(ANSWER_TIMEOUT, ask(process.child(), gate)).await;
        process.stop().await;
        models.ok().flatten()
    }
}

async fn ask(child: &mut Child, gate: Gate) -> Option<Vec<AgentModel>> {
    let mut stdin = child.stdin.take()?;
    let mut lines = BufReader::new(child.stdout.take()?).lines();
    let mut conversation = Conversation::new(gate.opened_in.clone(), gate.opened_in, gate.home);
    let mut to_send = vec![conversation.opening()];
    loop {
        for message in to_send.drain(..) {
            let line = format!("{message}\n");
            stdin.write_all(line.as_bytes()).await.ok()?;
        }
        stdin.flush().await.ok()?;
        let line = lines.next_line().await.ok()??;
        let Ok(step) = conversation.receive(&line) else {
            continue;
        };
        if step.halt.is_some() {
            return None;
        }
        if let Some(models) = conversation.models() {
            return Some(models.to_vec());
        }
        to_send = step.outgoing;
    }
}
