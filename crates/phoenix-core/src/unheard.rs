//! A chat the user stopped before its agent had begun: nobody heard what they
//! wrote in it, and they go on in the same chat all the same.

use phoenix_protocol::{Event, EventKind};

/// What a new agent of that chat reads before the user's next message;
/// `None` where nothing was written.
pub(crate) fn preface(record: &[Event]) -> Option<String> {
    let said: Vec<&str> = record
        .iter()
        .filter_map(|event| match &event.kind {
            EventKind::UserMessage { text } => Some(text.as_str()),
            _ => None,
        })
        .collect();
    (!said.is_empty()).then(|| {
        format!(
            "[Phoenix] The user stopped you before you had begun, so none of this was answered. \
             They had written:\n{}\n\n[Phoenix] The user's next message:",
            said.join("\n\n")
        )
    })
}
