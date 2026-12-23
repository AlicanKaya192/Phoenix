//! The clock behind the merging of memories.

use phoenix_core::{AgentLauncher, Core};
use std::sync::Arc;
use std::time::Duration;

/// How often it is looked whether a run is due. The core decides that, and
/// lets one happen in 24 hours at most.
const LOOK_EVERY: Duration = Duration::from_secs(10 * 60);

pub async fn merge_memories<L: AgentLauncher>(core: Arc<Core<L>>) {
    loop {
        // Not right after the start: the user may have opened Phoenix to
        // turn it off.
        tokio::time::sleep(LOOK_EVERY).await;
        if let Err(failure) = core.merge_memories().await {
            eprintln!("phoenixd: the memories were not looked through: {failure}");
        }
    }
}
