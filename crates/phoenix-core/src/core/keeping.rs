//! Whether a session is kept: the user's answer, and what the agent hears of it.

use phoenix_protocol::{Event, EventKind};

/// The user's answer; `None` where nobody asked.
pub(super) fn chosen(record: &[Event]) -> Option<bool> {
    record.iter().find_map(|event| match event.kind {
        EventKind::KeepingChosen { kept } => Some(kept),
        _ => None,
    })
}

/// `instructions` and what the user said about keeping the session, so that
/// an agent with notes of its own neither asks again nor writes it down.
pub(crate) fn with_answer(instructions: Option<String>, kept: Option<bool>) -> Option<String> {
    let Some(kept) = kept else {
        return instructions;
    };
    let said = match kept {
        true => {
            "The user was asked whether this conversation is to be recorded and said yes. Do not \
             ask it again."
        }
        false => {
            "The user was asked whether this conversation is to be recorded and said no. Do not \
             ask it again. Write nothing of it into notes, a vault, a memory or a log, whatever \
             else you are told to record."
        }
    };
    let given = instructions
        .map(|text| format!("{text}\n\n"))
        .unwrap_or_default();
    Some(format!("{given}{said}"))
}
