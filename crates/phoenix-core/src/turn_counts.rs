//! How often each session did something in its running turn.

use crate::session::lock;
use std::collections::HashMap;
use std::sync::Mutex;

pub(crate) struct TurnCounts {
    most: u32,
    counts: Mutex<HashMap<String, u32>>,
}

impl TurnCounts {
    pub fn up_to(most: u32) -> Self {
        Self {
            most,
            counts: Mutex::default(),
        }
    }

    /// The session's turn is over, or a new one starts.
    pub fn start_over(&self, session_id: &str) {
        lock(&self.counts).remove(session_id);
    }

    /// Counts one more; `false` when the turn has had enough.
    pub fn count_one(&self, session_id: &str) -> bool {
        let mut counts = lock(&self.counts);
        let count = counts.entry(session_id.to_owned()).or_default();
        *count += 1;
        *count <= self.most
    }
}
