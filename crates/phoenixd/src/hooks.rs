//! Follows what the agents do and runs the hooks it sets off.

use phoenix_core::{AgentLauncher, Core, Writing};
use phoenix_protocol::Event;
use std::sync::Arc;
use tokio::sync::broadcast::{Receiver, error::RecvError};
use tokio::task::JoinSet;

/// Goes on for as long as the core lives; a hook at work ends with it.
pub async fn tend_hooks<L: AgentLauncher>(core: Arc<Core<L>>, mut events: Receiver<Event>) {
    let mut writing = Writing::default();
    let mut running = JoinSet::new();
    loop {
        match events.recv().await {
            Ok(event) => {
                for hook in core.set_hooks_off(&event, &mut writing) {
                    let core = Arc::clone(&core);
                    running.spawn(async move { core.run_hook(&hook).await });
                }
                while running.try_join_next().is_some() {}
            }
            // What was missed set nothing off.
            Err(RecvError::Lagged(_)) => {}
            Err(RecvError::Closed) => return,
        }
    }
}
