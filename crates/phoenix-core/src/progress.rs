//! Keeps an agent's list of what it is doing to a size a card can hold.

use crate::text::one_line;
use phoenix_protocol::EventKind;

/// The count beside the bar still speaks of the whole list.
const MOST_STEPS: usize = 100;
const LONGEST_STEP: usize = 200;

/// The event with every step on one line; any other event as it is. `hide`
/// takes the secrets out of a text.
pub(crate) fn tidied(event: EventKind, hide: impl Fn(&str) -> String) -> EventKind {
    let EventKind::ProgressUpdated {
        mut steps,
        done,
        total,
    } = event
    else {
        return event;
    };
    steps.truncate(MOST_STEPS);
    for step in &mut steps {
        step.text = one_line(&step.text, LONGEST_STEP, &hide);
    }
    EventKind::ProgressUpdated { steps, done, total }
}
