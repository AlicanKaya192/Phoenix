//! How many turns may run at once, across every session. A turn takes a
//! slot before its message reaches the agent and gives it back when it ends;
//! turns that find no free slot wait in the order they came.

use phoenix_permission::is_inside;
use std::collections::VecDeque;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use tokio::sync::oneshot;

pub(crate) struct TurnSlots {
    state: Mutex<State>,
}

struct State {
    limit: u32,
    /// The folder each running turn works in.
    running: Vec<PathBuf>,
    paused: bool,
    /// Folders nobody may work in now.
    held: Vec<PathBuf>,
    waiting: VecDeque<Waiter>,
}

struct Waiter {
    folder: PathBuf,
    slot: oneshot::Sender<TurnSlot>,
}

/// A running turn's slot; dropping it frees the slot for the next waiter,
/// whichever way the turn ended.
pub(crate) struct TurnSlot {
    /// `None` once the slot has been counted back by hand.
    slots: Option<Arc<TurnSlots>>,
    folder: PathBuf,
}

/// Keeps turns from starting while a folder is worked on; dropping it lets
/// them start again.
pub struct HeldTurns {
    slots: Arc<TurnSlots>,
    folder: PathBuf,
}

impl TurnSlots {
    pub(crate) fn new(limit: u32) -> Arc<Self> {
        Arc::new(Self {
            state: Mutex::new(State {
                limit,
                running: Vec::new(),
                paused: false,
                held: Vec::new(),
                waiting: VecDeque::new(),
            }),
        })
    }

    /// A slot at once, if one is free, nobody waits ahead and turns are not
    /// paused.
    pub(crate) fn try_take(self: &Arc<Self>, folder: &Path) -> Option<TurnSlot> {
        let mut state = self.lock();
        if !state.has_room() || !state.waiting.is_empty() {
            return None;
        }
        state.running.push(folder.to_path_buf());
        Some(TurnSlot {
            slots: Some(Arc::clone(self)),
            folder: folder.to_path_buf(),
        })
    }

    /// Joins the end of the queue; the slot arrives on the receiver. A
    /// receiver dropped before its slot arrives passes the slot on.
    pub(crate) fn wait(self: &Arc<Self>, folder: &Path) -> oneshot::Receiver<TurnSlot> {
        let (sender, receiver) = oneshot::channel();
        self.lock().waiting.push_back(Waiter {
            folder: folder.to_path_buf(),
            slot: sender,
        });
        self.hand_out();
        receiver
    }

    pub(crate) fn has_waiters(&self) -> bool {
        self.lock()
            .waiting
            .iter()
            .any(|waiter| !waiter.slot.is_closed())
    }

    pub(crate) fn paused(&self) -> bool {
        self.lock().paused
    }

    /// More turns run than the limit now allows, as after lowering it.
    pub(crate) fn over_limit(&self) -> bool {
        let state = self.lock();
        state.running_count() > state.limit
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

    /// Holds back every new turn while `folder` is worked on; `None` when a
    /// turn already works in it, below it or above it.
    pub(crate) fn hold(self: &Arc<Self>, folder: &Path) -> Option<HeldTurns> {
        self.hold_unless(folder, |running| overlap(running, folder))
    }

    /// The same, but a turn that already works below `apart` may go on: what
    /// is there is not part of what the caller changes.
    pub(crate) fn hold_apart_from(
        self: &Arc<Self>,
        folder: &Path,
        apart: &Path,
    ) -> Option<HeldTurns> {
        self.hold_unless(folder, |running| {
            overlap(running, folder) && !is_inside(running, apart)
        })
    }

    fn hold_unless(
        self: &Arc<Self>,
        folder: &Path,
        is_in_the_way: impl Fn(&Path) -> bool,
    ) -> Option<HeldTurns> {
        let mut state = self.lock();
        if state.running.iter().any(|running| is_in_the_way(running)) {
            return None;
        }
        state.held.push(folder.to_path_buf());
        Some(HeldTurns {
            slots: Arc::clone(self),
            folder: folder.to_path_buf(),
        })
    }

    /// The same for every folder there is; `None` while any turn works.
    pub(crate) fn hold_all(self: &Arc<Self>) -> Option<HeldTurns> {
        let everywhere = PathBuf::new();
        let mut state = self.lock();
        if !state.running.is_empty() {
            return None;
        }
        state.held.push(everywhere.clone());
        Some(HeldTurns {
            slots: Arc::clone(self),
            folder: everywhere,
        })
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
                state.running.push(waiter.folder.clone());
                waiter
            };
            let slot = TurnSlot {
                slots: Some(Arc::clone(self)),
                folder: waiter.folder,
            };
            if let Err(mut unclaimed) = waiter.slot.send(slot) {
                // Counted back here rather than through its drop, which would
                // start this loop again from inside it.
                unclaimed.slots = None;
                self.lock().one_less(&unclaimed.folder);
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
        !self.paused && self.held.is_empty() && self.running_count() < self.limit
    }

    fn running_count(&self) -> u32 {
        u32::try_from(self.running.len()).unwrap_or(u32::MAX)
    }

    fn one_less(&mut self, folder: &Path) {
        if let Some(at) = self.running.iter().position(|running| running == folder) {
            self.running.swap_remove(at);
        }
    }
}

impl Drop for TurnSlot {
    fn drop(&mut self) {
        if let Some(slots) = self.slots.take() {
            slots.lock().one_less(&self.folder);
            slots.hand_out();
        }
    }
}

impl Drop for HeldTurns {
    fn drop(&mut self) {
        {
            let mut state = self.slots.lock();
            if let Some(at) = state.held.iter().position(|held| *held == self.folder) {
                state.held.swap_remove(at);
            }
        }
        self.slots.hand_out();
    }
}

pub(crate) fn overlap(one: &Path, other: &Path) -> bool {
    is_inside(one, other) || is_inside(other, one)
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::sync::oneshot::error::TryRecvError;

    fn folder() -> &'static Path {
        Path::new("C:/kod/odyssey")
    }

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

        let first = slots.try_take(folder());
        let second = slots.try_take(folder());
        let third = slots.try_take(folder());

        assert!(first.is_some() && second.is_some());
        assert!(third.is_none());
    }

    #[test]
    fn waiters_get_freed_slots_in_the_order_they_came() {
        let slots = TurnSlots::new(1);
        let running = slots.try_take(folder()).expect("a slot is free");
        let mut first = slots.wait(folder());
        let mut second = slots.wait(folder());

        drop(running);

        let first_slot = granted(&mut first).expect("the first waiter is served");
        assert!(granted(&mut second).is_none());
        drop(first_slot);
        assert!(granted(&mut second).is_some());
    }

    #[test]
    fn a_waiter_that_gave_up_passes_its_slot_on() {
        let slots = TurnSlots::new(1);
        let running = slots.try_take(folder()).expect("a slot is free");
        let gave_up = slots.wait(folder());
        let mut next = slots.wait(folder());

        drop(gave_up);
        drop(running);

        assert!(granted(&mut next).is_some());
        assert!(!slots.has_waiters());
    }

    #[test]
    fn nobody_jumps_the_queue_while_others_wait() {
        let slots = TurnSlots::new(1);
        let running = slots.try_take(folder()).expect("a slot is free");
        let mut waiting = slots.wait(folder());

        drop(running);
        let served = granted(&mut waiting).expect("the waiter is served");

        assert!(slots.try_take(folder()).is_none());
        drop(served);
        assert!(slots.try_take(folder()).is_some());
    }

    #[test]
    fn lowering_the_limit_keeps_running_turns_and_holds_new_ones() {
        let slots = TurnSlots::new(3);
        let running: Vec<TurnSlot> = (0..3).filter_map(|_| slots.try_take(folder())).collect();
        let mut waiting = slots.wait(folder());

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
        let _running = slots.try_take(folder()).expect("a slot is free");
        let mut waiting = slots.wait(folder());

        slots.set_limit(2);

        assert!(granted(&mut waiting).is_some());
    }

    #[test]
    fn nothing_starts_while_paused_and_waiters_go_on_when_resumed() {
        let slots = TurnSlots::new(2);
        slots.set_paused(true);

        assert!(slots.try_take(folder()).is_none());
        assert!(slots.paused());
        let mut waiting = slots.wait(folder());
        slots.set_paused(false);

        assert!(granted(&mut waiting).is_some());
        assert!(!slots.paused());
    }

    #[test]
    fn held_folder_keeps_turns_back_until_it_is_let_go() {
        let slots = TurnSlots::new(2);
        let held = slots.hold(folder()).expect("nobody works there");

        assert!(slots.try_take(folder()).is_none());
        let mut waiting = slots.wait(folder());
        assert!(granted(&mut waiting).is_none());
        drop(held);

        assert!(granted(&mut waiting).is_some());
    }

    #[test]
    fn every_folder_can_be_held_only_while_no_turn_works_anywhere() {
        let slots = TurnSlots::new(4);
        let working = slots.try_take(folder()).expect("a slot is free");
        assert!(slots.hold_all().is_none());
        drop(working);

        let held = slots.hold_all().expect("nobody works");

        assert!(slots.try_take(Path::new("D:/baska")).is_none());
        drop(held);
        assert!(slots.try_take(Path::new("D:/baska")).is_some());
    }

    #[test]
    fn turn_in_a_worktree_does_not_keep_the_project_from_being_held() {
        let slots = TurnSlots::new(4);
        let pool = folder().join(".wt");
        let apart = slots.try_take(&pool.join("ders")).expect("a slot is free");

        assert!(slots.hold(folder()).is_none());
        let held = slots
            .hold_apart_from(folder(), &pool)
            .expect("nobody works in the project itself");

        assert!(slots.try_take(folder()).is_none());
        drop(held);
        let _inside = slots.try_take(folder()).expect("it was let go");
        assert!(slots.hold_apart_from(folder(), &pool).is_none());
        drop(apart);
    }

    #[test]
    fn folder_a_turn_works_in_cannot_be_held() {
        let slots = TurnSlots::new(2);
        let running = slots
            .try_take(Path::new("C:/kod/odyssey/app"))
            .expect("a slot is free");

        assert!(slots.hold(folder()).is_none());
        assert!(slots.hold(Path::new("C:/kod/odyssey/app/ders")).is_none());
        assert!(slots.hold(Path::new("C:/kod/odyssey-2")).is_some());
        drop(running);
        assert!(slots.hold(folder()).is_some());
    }
}
