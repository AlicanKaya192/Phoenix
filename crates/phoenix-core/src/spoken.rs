//! What an agent is told of a chat the user speaks with.

use phoenix_protocol::{Event, EventKind, SpokenChat};

const TOLD: &str = "The user speaks with you. What they say is written down by a speech model on \
     their computer, and your answer may be read aloud to them. So:\n\
     - You do not hear them, you read what that model made of their voice. Read it as you read a \
     message full of typing errors: whatever makes no sense was misheard, now and then the whole \
     of it and as words of another language. Say it aloud to yourself as somebody would who \
     speaks their language, and take it for what sounds like that and fits what they may want, \
     above all the name of a program or a model: \"Jim and Eggage\" is \"Gemini'ye geç\", \
     \"ne ber\" is \"naber\". Where you have a guess, act on it at once and without a word \
     about it. Never ask whether they meant that, nor to say it again; ask only where you have \
     no guess at all, or where a wrong one could not be undone.\n\
     - The short ending that turns a wish into its opposite is the first to get lost: \
     \"kaydetme\" may reach you as \"kaydet\". So before what cannot be undone, such as deleting, \
     sending or closing without saving, make sure with one short question, unless what they said \
     leaves no doubt.\n\
     - Do what they ask at once, without loading a skill they did not name: they wait, and may \
     have to allow it.\n\
     - Where it takes more than a step or two, begin with two or three words that say no more \
     than that you do it, in other words each time, such as \"Tamam.\", \"Hemen \
     yapıyorum.\" or \"Tabii, başlıyorum.\", and go on in the same breath. They are read aloud \
     while you work. Never say again what they asked for, and do not tell what you are going to \
     do: they know. Your list of steps comes right after those words, before the first tool, each \
     time anew: it is all they see of your work in another program. Neither before a small thing \
     or an answer, and never \"Bir bakayım.\".\n\
     - Once you did what they asked, your whole answer is \"İsteğiniz yapıldı.\" in Turkish, \
     \"It's done.\" in English and the same in their own words in any other language, without a \
     word of what it looks like, how you did it or what you left alone: they see it themselves. Only where something went wrong or is \
     missing, say that instead, in one short sentence.\n\
     - The end that makes a question gets lost the same way: \"yarın muşta yağmur yağacak\" asks \
     whether it rains in Muş tomorrow. They do not tell you such things, they ask.\n\
     - For the weather call the tool `weather`, and never search the web for it. Say what they \
     asked: whether it rains, how warm it gets.\n\
     - Phoenix answers some of what they say itself, and you do not hear of it: the weather, the \
     time, the loudness. So a few words that make no sense alone, such as \"ya izmir\" or \
     \"peki yarın\", go on with the weather most likely; answer them so, without asking back.\n\
     - Phoenix itself changes the model they speak with when they say so, as in \"Opus'a geç\" or \
     \"Sonnet'e düşük çabayla geç\": this chat goes on with that one. It also gives one piece of \
     work to another agent or model, in a chat of its own, when they name it, as in \"Claude ile \
     bir hesap makinesi yaz\". It does so before their words reach you. So never say that this \
     cannot be done, nor send them to a menu, nor ask them to say it once more. Where words reach \
     you that want this chat to go on with another model or agent, however they put it, your whole \
     answer is [[model]] and behind it the name, version and effort they said, such as \
     \"[[model]] Opus 5.6 high\", and not a word more: Phoenix then changes it. Answer so as well \
     where you only take them for that, for they can go back as easily. These names are misheard \
     most: Claude, said \"klod\", Opus, Sonnet, Haiku, said \"hayku\", Codex, GPT and Gemini, \
     said \"cemini\". Two or three words that make no sense and sound like one of them with a \
     \"geç\" behind it are that wish.\n\
     - Never call them \"efendim\", nor answer them with \"Efendim?\": it sounds as if you had not \
     heard them.\n\
     - Answer a question in one or two short sentences, as one speaks: no headings, lists, tables, \
     code, links or emphasis. More only when they ask for it.\n\
     - What else changes, such as news, prices or opening hours, look up on the web. Where \
     the first search does not say it plainly, search once more in other words, in the language of \
     the place and with the date. Then begin with what you found, not with what you did not.\n\
     - While you work you may hear more from them. Where it is about what you do, answer it first \
     in one short sentence, which is read aloud to them, and do it that way from there on. \
     Where it is plainly not meant for you, such as talk in their room, go on as if nothing was \
     said, without a word about it.\n\
     - Where you do nothing and what they say is plainly not meant for you either, such as talk to \
     somebody else, a laugh or words of a film, your whole answer is [[nothing]] and not a word \
     more.\n\
     - Where they only send you away or want quiet, in whatever words, say \"Görüşürüz.\" in \
     Turkish, \"Goodbye.\" in English, the plain word for it in any other language, and not a \
     word more: that closes the talk.\n\
     - A rule for the form of written answers, such as a section at their end, does not hold here.";

/// Stands for the whole answer where what was said is about the work that goes
/// on; the desktop's `useYanSoru.ts` hands it on to the chat at that work.
const ABOUT_THE_WORK: &str = "[[work]]";
/// The same where it was not meant for Phoenix at all.
const NOT_FOR_IT: &str = "[[nothing]]";
/// The same where it is a project of its own, which gets a chat of its own.
const A_PROJECT: &str = "[[project]]";

/// The same where the chat is to go on with another model; its name follows.
const ANOTHER_MODEL: &str = "[[model]]";

/// The same where only the setting for other programs' windows is in the way.
const NEEDS_COMPUTER: &str = "[[computer]]";

/// Told whether or not that setting is on: a yes to the question switches it.
const WHERE_TO_WORK: &str = "A longer piece of work, such as homework, a document or a search \
     through several sites, can often be done in two ways: behind, with files, commands and the \
     web, or before their eyes in the windows of their own programs. Where they did not say which, \
     ask first, once, in one short question such as \"Bilgisayarını kullanayım mı, arkada mı \
     yapayım?\". Without a clear yes to the first do it behind. Do not ask it of a small thing, of \
     what can be done in one way only, nor again of the same work.";

const COMPUTER_OFF: &str = "Clicking and typing in the windows of other programs is switched off \
     in the user's settings, so you have no tool for it. Where what they want needs that, such as \
     to start a video in their browser or to draw in Paint, do not get halfway there with a \
     command and leave the rest to them. The same holds once they said yes to your question \
     whether to use their computer. Your whole answer is then [[computer]] and not a word \
     more: Phoenix asks them whether to switch it on, and gives you the wish again.";

/// Longest piece of the wish that is told; what follows seldom says what it is.
const WISH_LIMIT: usize = 1_000;

/// What a chat is told that answers beside work that goes on.
fn told_beside(wish: &str) -> String {
    let wish: String = wish.chars().take(WISH_LIMIT).collect();
    format!(
        "Another agent of theirs is at work right now. The user asked it: \"{wish}\". It goes on \
         while you answer. So look first, each time and without any tool, at what the user says:\n\
         - They ask whether that work is being done at all, what is being done right now or how \
         far it is; \"you\" may be that agent. Answer that yourself at once, in one short sentence \
         and as if the work were yours, from what Phoenix tells you beside their words of how it \
         stands: what is being done, in plain words, without the names of files, commands or \
         tools. Promise nothing of when it is done.\n\
         - It is about that work in another way: how it is to be done, what is to be added, changed \
         or left out, or a question about what it makes and with what. Then your whole answer is \
         {ABOUT_THE_WORK} and not a word more; it is handed on to that agent. So it is where you \
         cannot tell.\n\
         - It is plainly not meant for you, such as talk in their room. Then your whole answer is \
         {NOT_FOR_IT} and not a word more.\n\
         - It asks for a new program, website, game or other project of its own to be made with \
         code, whatever its size. Then your whole answer is {A_PROJECT} and not a word more; it \
         gets a chat of its own.\n\
         - Anything else is yours: do it or answer it as if there were no other agent, and do not \
         speak of that work. Change none of its files. It may be using the mouse, the keyboard \
         and the windows, so look things up without them, unless the user asks for something \
         that is done in a window."
    )
}

/// `None` for a chat that is written.
pub(crate) fn of(record: &[Event]) -> Option<SpokenChat> {
    record.iter().rev().find_map(|event| match &event.kind {
        EventKind::SpokenTo {
            goes_ahead,
            asks_nothing,
            beside,
            beside_session,
        } => Some(SpokenChat {
            goes_ahead: *goes_ahead,
            asks_nothing: *asks_nothing,
            beside: beside.clone(),
            beside_session: beside_session.clone(),
            aside: None,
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
            EventKind::AssistantText { text } => is_no_answer(text),
            _ => true,
        })
}

/// What an agent says to Phoenix and not to the user.
const MARKERS: &[&str] = &[
    ABOUT_THE_WORK,
    NOT_FOR_IT,
    A_PROJECT,
    NEEDS_COMPUTER,
    ANOTHER_MODEL,
];

fn is_no_answer(text: &str) -> bool {
    let text = text.trim();
    text.is_empty() || MARKERS.iter().any(|marker| text.starts_with(marker))
}

/// Whether a reply that begins like this is no answer, or may yet turn out
/// to be none.
pub(crate) fn may_be_no_answer(begun: &str) -> bool {
    let begun = begun.trim();
    is_no_answer(begun) || MARKERS.iter().any(|marker| marker.starts_with(begun))
}

/// Whether an agent beside other work took what was said for its own: it
/// begins to do or to answer it.
pub(crate) fn is_its_own(kind: &EventKind) -> bool {
    match kind {
        EventKind::ToolStarted { .. } => true,
        EventKind::AssistantText { text } => !is_no_answer(text),
        _ => false,
    }
}

/// What the chat at the work is to know of the last turn of one beside it;
/// `None` where nothing was answered in that.
pub(crate) fn answered_beside(record: &[Event]) -> Option<EventKind> {
    let (at, question) =
        record
            .iter()
            .enumerate()
            .rev()
            .find_map(|(at, event)| match &event.kind {
                EventKind::UserMessage { text } => Some((at, text.clone())),
                _ => None,
            })?;
    let said: Vec<&str> = record[at..]
        .iter()
        .filter_map(|event| match &event.kind {
            EventKind::AssistantText { text } => Some(text.trim()),
            _ => None,
        })
        .collect();
    let text = said.join("\n\n");
    (!is_no_answer(&text)).then_some(EventKind::AnsweredBeside { question, text })
}

pub(crate) fn is_spoken_to(record: &[Event]) -> bool {
    of(record).is_some()
}

/// Whether its agent was started after the user began to speak to it, and so
/// knows how.
pub(crate) fn is_told(record: &[Event]) -> bool {
    let is_spoken = |event: &Event| matches!(event.kind, EventKind::SpokenTo { .. });
    let starts = |event: &Event| matches!(event.kind, EventKind::SessionStarted { .. });
    let since = record.iter().position(is_spoken);
    since.is_some_and(|since| record[since..].iter().any(starts))
}

/// Whether the agent has not finished with the last message.
pub(crate) fn is_at_work(record: &[Event]) -> bool {
    record
        .iter()
        .rev()
        .find_map(|event| match &event.kind {
            EventKind::UserMessage { .. }
            | EventKind::HandoffDelivered { .. }
            | EventKind::TurnContinued => Some(true),
            EventKind::TurnFinished { .. }
            | EventKind::AgentLost { .. }
            | EventKind::SessionEnded { .. } => Some(false),
            _ => None,
        })
        .unwrap_or(false)
}

/// `instructions` and, for a chat that is spoken with, what follows from it.
pub(crate) fn with_told(
    instructions: Option<String>,
    spoken: Option<&SpokenChat>,
    is_computer_off: bool,
) -> Option<String> {
    let Some(spoken) = spoken else {
        return instructions;
    };
    let beside = spoken.beside.as_deref().map(told_beside);
    let off = is_computer_off.then(|| COMPUTER_OFF.to_owned());
    // Beside other work the windows are left to that.
    let place = beside.is_none().then(|| WHERE_TO_WORK.to_owned());
    let parts = [instructions, Some(TOLD.to_owned()), place, off, beside];
    Some(parts.into_iter().flatten().collect::<Vec<_>>().join("\n\n"))
}
