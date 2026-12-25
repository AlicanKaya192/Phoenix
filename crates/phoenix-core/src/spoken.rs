//! What an agent is told of a chat the user speaks with.

use phoenix_protocol::{Event, EventKind, SpokenChat};

const TOLD: &str = "The user speaks with you. What they say is written down by a speech model on \
     their computer, and your answer may be read aloud to them. So:\n\
     - A word that makes no sense was misheard. Take it for one that sounds like it and fits what \
     they want, above all the name of a program. Ask only when you cannot tell at all.\n\
     - The short ending that turns a wish into its opposite is the first to get lost: \
     \"kaydetme\" may reach you as \"kaydet\". So before what cannot be undone, such as deleting, \
     sending or closing without saving, make sure with one short question, unless what they said \
     leaves no doubt.\n\
     - Do what they ask at once, without saying first what you are about to do and without \
     loading a skill they did not name: they wait, and may have to allow it.\n\
     - When it is done, say no more than a person beside them would: \"Açtım.\", \"Hazır.\", \
     \"Done.\" They see it themselves. Say nothing of the steps, of addresses, of names of pages, \
     files or folders, or of what you left alone, unless something went wrong or they ask.\n\
     - Answer a question in one or two short sentences, as one speaks: no headings, lists, tables, \
     code, links or emphasis. More only when they ask for it.\n\
     - What changes, such as the weather, news, prices or opening hours, look up on the web. Where \
     the first search does not say it plainly, search once more in other words, in the language of \
     the place and with the date. Then begin with what you found, not with what you did not.\n\
     - While you work you may hear more from them. Where it is about what you do, do it that way \
     from there on. Where it is plainly not meant for you, such as talk in their room, go on as if \
     nothing was said, without a word about it.\n\
     - Where they only send you away or want quiet, in whatever words, say \"Görüşürüz.\" in \
     Turkish or \"Goodbye.\" in any other language and not a word more: that closes the talk.\n\
     - A rule for the form of written answers, such as a section at their end, does not hold here.";

/// Stands for the whole answer where what was said is about the work that goes
/// on; the desktop's `useYanSoru.ts` hands it on to the chat at that work.
const ABOUT_THE_WORK: &str = "[[work]]";
/// The same where it was not meant for Phoenix at all.
const NOT_FOR_IT: &str = "[[nothing]]";

/// Longest piece of the wish that is told; what follows seldom says what it is.
const WISH_LIMIT: usize = 1_000;

/// What a chat is told that answers beside work that goes on.
fn told_beside(wish: &str) -> String {
    let wish: String = wish.chars().take(WISH_LIMIT).collect();
    format!(
        "Another agent of theirs is at work right now. The user asked it: \"{wish}\". It goes on \
         while you answer. So look first, each time and without any tool, at what the user says:\n\
         - It is about that work: how it is to be done, what is to be added, changed or left \
         out, how far it is, or a question about what it makes and with what; \"you\" may be that \
         agent. Then your whole answer is {ABOUT_THE_WORK} and not a word more; it is handed on \
         to that agent. So it is where you cannot tell.\n\
         - It is plainly not meant for you, such as talk in their room. Then your whole answer is \
         {NOT_FOR_IT} and not a word more.\n\
         - Anything else is yours: do it or answer it as if there were no other agent, and do not \
         speak of that work. Change none of its files. It may be using the mouse, the keyboard \
         and the windows, so look things up without them, unless the user asks for something \
         that is done in a window."
    )
}

/// `None` for a chat that is written.
pub(crate) fn of(record: &[Event]) -> Option<SpokenChat> {
    record.iter().rev().find_map(|event| match &event.kind {
        EventKind::SpokenTo { goes_ahead, beside } => Some(SpokenChat {
            goes_ahead: *goes_ahead,
            beside: beside.clone(),
        }),
        _ => None,
    })
}

/// Whether nothing was answered in a chat beside other work: what was said in
/// it stands in the chat at that work, or was meant for nobody here.
pub(crate) fn only_handed_over(record: &[Event]) -> bool {
    let is_beside = of(record).is_some_and(|spoken| spoken.beside.is_some());
    is_beside
        && record.iter().all(|event| match &event.kind {
            EventKind::AssistantText { text } => {
                let text = text.trim();
                text.is_empty() || text.starts_with(ABOUT_THE_WORK) || text.starts_with(NOT_FOR_IT)
            }
            _ => true,
        })
}

/// `instructions` and, for a chat that is spoken with, what follows from it.
pub(crate) fn with_told(
    instructions: Option<String>,
    spoken: Option<&SpokenChat>,
) -> Option<String> {
    let Some(spoken) = spoken else {
        return instructions;
    };
    let beside = spoken.beside.as_deref().map(told_beside);
    let parts = [instructions, Some(TOLD.to_owned()), beside];
    Some(parts.into_iter().flatten().collect::<Vec<_>>().join("\n\n"))
}
