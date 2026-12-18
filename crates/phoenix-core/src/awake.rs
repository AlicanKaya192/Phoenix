//! Keeps the computer from sleeping while any agent turn is running.

use std::sync::Mutex;

/// The operating system's sleep inhibition.
pub trait KeepAwake: Send + Sync + 'static {
    fn set_active(&self, active: bool);
}

/// Turns sleep inhibition on with the first running turn and off with the
/// last one.
pub struct AwakeCounter {
    inhibitor: Box<dyn KeepAwake>,
    running_turns: Mutex<u32>,
}

impl AwakeCounter {
    pub fn new(inhibitor: impl KeepAwake) -> Self {
        Self {
            inhibitor: Box::new(inhibitor),
            running_turns: Mutex::new(0),
        }
    }

    pub fn turn_started(&self) {
        let mut running = self
            .running_turns
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        *running += 1;
        if *running == 1 {
            self.inhibitor.set_active(true);
        }
    }

    pub fn turn_finished(&self) {
        let mut running = self
            .running_turns
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        *running = running.saturating_sub(1);
        if *running == 0 {
            self.inhibitor.set_active(false);
        }
    }
}
