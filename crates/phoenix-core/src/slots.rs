//! How many turns may run at once, across every session. A turn takes a
//! slot before its message reaches the agent and gives it back when it ends;
//! turns that find no free slot wait in the order they came.

use std::collections::VecDeque;
use std::sync::{Arc, Mutex};
use tokio::sync::oneshot;

pub(crate) struct TurnSlots {
    state: Mutex<State>,
}

struct State {
    limit: u32,
    running: u32,
    paused: bool,
    waiting: VecDeque<oneshot::Sender<TurnSlot>>,
}

/// A running turn's slot; dropping it frees the slot for the next waiter,
/// whichever way the turn ended.
pub(crate) struct TurnSlot {
    /// `None` once the slot has been counted back by hand.
    slots: Option<Arc<TurnSlots>>,
}

impl TurnSlots {
    pub(crate) fn new(limit: u32) -> Arc<Self> {
        Arc::new(Self {
            state: Mutex::new(State {
                limit,
                running: 0,
                paused: false,
                waiting: VecDeque::new(),
            }),
        })
    }

    /// A slot at once, if one is free, nobody waits ahead and turns are not
    /// paused.
    pub(crate) fn try_take(self: &Arc<Self>) -> Option<TurnSlot> {
        let mut state = self.lock();
        if !state.has_room() || !state.waiting.is_empty() {
            return None;
        }
        state.running += 1;
        Some(TurnSlot {
            slots: Some(Arc::clone(self)),
        })
    }

    /// Joins the end of the queue; the slot arrives on the receiver. A
    /// receiver dropped before its slot arrives passes the slot on.
    pub(crate) fn wait(self: &Arc<Self>) -> oneshot::Receiver<TurnSlot> {
        let (sender, receiver) = oneshot::channel();
        self.lock().waiting.push_back(sender);
        self.hand_out();
        receiver
    }

    pub(crate) fn has_waiters(&self) -> bool {
        self.lock().waiting.iter().any(|waiter| !waiter.is_closed())
    }

    pub(crate) fn paused(&self) -> bool {
        self.lock().paused
    }

    /// More turns run than the limit now allows, as after lowering it.
    pub(crate) fn over_limit(&self) -> bool {
        let state = self.lock();
        state.running > state.limit
    }

    /// Running turns keep their slots when the limit goes down.
    pub(crate) fn set_limit(self: &Arc<Self>, limit: u32) {
        self.lock().limit = limit;
        self.hand_out();
    }

    /// While paused no slot is handed out; running turns go on.
    pub(crate) fn set_paused(self: &Arc<Self>, paused: bool) {
        self.lock().paused = paused;
        self.hand_out();
    }

    /// Gives free slots to the waiters, oldest first. A waiter that has
    /// gone is skipped and its slot goes to the next one.
    fn hand_out(self: &Arc<Self>) {
        loop {
            let waiter = {
                let mut state = self.lock();
                if !state.has_room() {
                    return;
                }
                let Some(waiter) = state.waiting.pop_front() else {
                    return;
                };
                state.running += 1;
                waiter
            };
            let slot = TurnSlot {
                slots: Some(Arc::clone(self)),
            };
            if let Err(mut unclaimed) = waiter.send(slot) {
                // Counted back here rather than through its drop, which would
                // start this loop again from inside it.
                unclaimed.slots = None;
                self.lock().running -= 1;
            }
        }
    }

    fn lock(&self) -> std::sync::MutexGuard<'_, State> {
        self.state
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }
}

impl State {
    fn has_room(&self) -> bool {
        !self.paused && self.running < self.limit
    }
}

impl Drop for TurnSlot {
    fn drop(&mut self) {
        if let Some(slots) = self.slots.take() {
            slots.lock().running -= 1;
            slots.hand_out();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::sync::oneshot::error::TryRecvError;

    fn granted(receiver: &mut oneshot::Receiver<TurnSlot>) -> Option<TurnSlot> {
        match receiver.try_recv() {
            Ok(slot) => Some(slot),
            Err(TryRecvError::Empty) => None,
            Err(TryRecvError::Closed) => panic!("the queue dropped a waiter"),
        }
    }

    #[test]
    fn slots_are_taken_up_to_the_limit() {
        let slots = TurnSlots::new(2);

        let first = slots.try_take();
        let second = slots.try_take();
        let third = slots.try_take();

        assert!(first.is_some() && second.is_some());
        assert!(third.is_none());
    }

    #[test]
    fn waiters_get_freed_slots_in_the_order_they_came() {
        let slots = TurnSlots::new(1);
        let running = slots.try_take().expect("a slot is free");
        let mut first = slots.wait();
        let mut second = slots.wait();

        drop(running);

        let first_slot = granted(&mut first).expect("the first waiter is served");
        assert!(granted(&mut second).is_none());
        drop(first_slot);
        assert!(granted(&mut second).is_some());
    }

    #[test]
    fn a_waiter_that_gave_up_passes_its_slot_on() {
        let slots = TurnSlots::new(1);
        let running = slots.try_take().expect("a slot is free");
        let gave_up = slots.wait();
        let mut next = slots.wait();

        drop(gave_up);
        drop(running);

        assert!(granted(&mut next).is_some());
        assert!(!slots.has_waiters());
    }

    #[test]
    fn nobody_jumps_the_queue_while_others_wait() {
        let slots = TurnSlots::new(1);
        let running = slots.try_take().expect("a slot is free");
        let mut waiting = slots.wait();

        drop(running);
        let served = granted(&mut waiting).expect("the waiter is served");

        assert!(slots.try_take().is_none());
        drop(served);
        assert!(slots.try_take().is_some());
    }

    #[test]
    fn lowering_the_limit_keeps_running_turns_and_holds_new_ones() {
        let slots = TurnSlots::new(3);
        let running: Vec<TurnSlot> = (0..3).filter_map(|_| slots.try_take()).collect();
        let mut waiting = slots.wait();

        slots.set_limit(2);
        let mut running = running.into_iter();
        drop(running.next());
        assert!(granted(&mut waiting).is_none());
        drop(running.next());

        assert!(granted(&mut waiting).is_some());
    }

    #[test]
    fn raising_the_limit_serves_waiters_at_once() {
        let slots = TurnSlots::new(1);
        let _running = slots.try_take().expect("a slot is free");
        let mut waiting = slots.wait();

        slots.set_limit(2);

        assert!(granted(&mut waiting).is_some());
    }

    #[test]
    fn nothing_starts_while_paused_and_waiters_go_on_when_resumed() {
        let slots = TurnSlots::new(2);
        slots.set_paused(true);

        assert!(slots.try_take().is_none());
        assert!(slots.paused());
        let mut waiting = slots.wait();
        slots.set_paused(false);

        assert!(granted(&mut waiting).is_some());
        assert!(!slots.paused());
    }
}
