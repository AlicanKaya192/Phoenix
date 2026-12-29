//! Has agents keep a list of what they are doing, and keeps that to a size a
//! card can hold.

use crate::text::one_line;
use phoenix_protocol::{AgentKind, EventKind};

/// The count beside the bar still speaks of the whole list.
const MOST_STEPS: usize = 100;
const LONGEST_STEP: usize = 200;

/// What every agent with a list of its own is told: the user sees that list,
/// need not know what a command means, and opens a file by pressing its path.
pub const WHAT_THE_USER_SEES: &str = "The user sees your list of steps while you work, and little else \
     that tells them how far you are. So where a task takes three steps or more, make that list \
     with your own tool for it before the first step, mark each step as you begin it and as it is \
     done, and leave none open at the end. Each new task gets a new list, also one you have done \
     before in this conversation and know by heart: without it they see nothing of it. Write each step in the language the user writes in, in \
     a few plain words anybody understands, without names of commands, functions or tools. A \
     question or a small thing needs no list. Where a command takes a description, write that in \
     the same way. When you made a file for the user or changed one, end your answer with its full \
     path, alone on a line and in backticks: pressing it opens the file. Of many files name only \
     those the user would want to open.";

/// `instructions` with that; a local model has no such tool.
pub(crate) fn with_told(instructions: Option<String>, agent: AgentKind) -> Option<String> {
    if !matches!(
        agent,
        AgentKind::Claude | AgentKind::Codex | AgentKind::Gemini
    ) {
        return instructions;
    }
    let given = instructions.map(|given| format!("{given}\n\n"));
    Some(given.unwrap_or_default() + WHAT_THE_USER_SEES)
}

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
