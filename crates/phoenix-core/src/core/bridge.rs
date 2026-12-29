//! Does what comes in by the bridge: words go into the person's chat, and a
//! few commands pick, begin or stop one.
//!
//! A turn that was asked for from there is held as one another agent asked
//! for: nothing the user has allowed for longer than one call holds in it, so
//! each command waits for a yes at the computer. The user can lift that for
//! what they write themselves; a yes is still given only at the computer.

use super::routed::Start;
use super::{Core, CoreError, NewSession};
use crate::agent::AgentLauncher;
use crate::bridge::{Bridge, Incoming, Person, Taken};
use crate::recorder::now_ms;
use crate::session::{BridgeWriter, Message};
use phoenix_protocol::{AgentPermissions, Delivery, SessionSummary};
use std::path::PathBuf;

/// As many as are looked over on a phone.
const MOST_LISTED: usize = 10;
/// In characters.
const LONGEST_TITLE: usize = 60;

#[derive(Debug, PartialEq, Eq)]
enum Command<'a> {
    Help,
    New,
    Chats,
    /// One of the list, counted from one.
    Pick(usize),
    Stop,
    Write(&'a str),
}

impl<'a> Command<'a> {
    fn of(text: &'a str) -> Self {
        let Some(rest) = text.strip_prefix('/') else {
            return Self::Write(text);
        };
        let word = rest.split_whitespace().next().unwrap_or_default();
        // As it stands in a list of several bots.
        let word = word.split('@').next().unwrap_or_default();
        match word.to_ascii_lowercase().as_str() {
            "start" | "help" => Self::Help,
            "new" => Self::New,
            "chats" => Self::Chats,
            "stop" => Self::Stop,
            word => word
                .strip_prefix('c')
                .and_then(|number| number.parse().ok())
                // A command of an agent, or a path.
                .map_or(Self::Write(text), Self::Pick),
        }
    }
}

fn title_of(session: &SessionSummary) -> String {
    let line = session.title.lines().next().unwrap_or_default();
    line.chars().take(LONGEST_TITLE).collect()
}

impl<L: AgentLauncher> Core<L> {
    pub fn bridge(&self) -> &Bridge {
        &self.bridge
    }

    /// Does what somebody wrote to the bot, and gives what it says to that at
    /// once; an agent's answer comes later.
    pub async fn take_from_bridge(&self, incoming: &Incoming) -> Option<String> {
        let (person, text) = match self.bridge.take(incoming, now_ms()) {
            Taken::Ignored => return None,
            Taken::Answer(text) => return Some(text),
            Taken::From { person, text } => (person, text),
        };
        let words = self.bridge.words();
        match Command::of(&text) {
            Command::Help => Some(words.help.to_owned()),
            Command::New => {
                self.bridge.move_to(&person.id, None, false);
                Some(words.new_chat.to_owned())
            }
            Command::Chats => Some(self.list_for(&person)),
            Command::Pick(number) => Some(self.go_to(&person, number)),
            Command::Stop => Some(self.stop_for(&person).await),
            Command::Write(text) => match self.write_for(&person, text).await {
                Ok(()) => None,
                Err(failure) => {
                    eprintln!("phoenix: a message of the bridge was not taken: {failure}");
                    Some(words.not_started.to_owned())
                }
            },
        }
    }

    /// The user's own chats, or those the person has begun from there.
    fn open_to(&self, person: &Person) -> Vec<SessionSummary> {
        let mut sessions = self.sessions().unwrap_or_default();
        sessions.retain(|session| {
            !session.removed
                && session.thread_of.is_none()
                && (person.is_user || person.own.contains(&session.session_id))
        });
        sessions.sort_by_key(|session| std::cmp::Reverse(session.last_event_at_ms));
        sessions
    }

    fn list_for(&self, person: &Person) -> String {
        let words = self.bridge.words();
        let mut sessions = self.open_to(person);
        sessions.truncate(MOST_LISTED);
        if sessions.is_empty() {
            return words.no_chats.to_owned();
        }
        let lines: Vec<String> = sessions
            .iter()
            .zip(1..)
            .map(|(session, number)| format!("/c{number} {}", title_of(session)))
            .collect();
        let shown = sessions.into_iter().map(|session| session.session_id);
        self.bridge.show(&person.id, shown.collect());
        lines.join("\n")
    }

    fn go_to(&self, person: &Person, number: usize) -> String {
        let words = self.bridge.words();
        let wanted = self.bridge.shown(&person.id, number);
        let sessions = self.open_to(person);
        // The list may be an old one.
        let found = sessions
            .iter()
            .find(|session| Some(&session.session_id) == wanted.as_ref());
        match found {
            Some(session) => {
                self.bridge
                    .move_to(&person.id, Some(&session.session_id), false);
                format!("{} {}", words.now_in, title_of(session))
            }
            None => words.no_such_chat.to_owned(),
        }
    }

    async fn stop_for(&self, person: &Person) -> String {
        let words = self.bridge.words();
        let is_theirs = |session: &SessionSummary| {
            session.running && Some(&session.session_id) == person.session.as_ref()
        };
        let running = self.open_to(person).into_iter().find(is_theirs);
        match running {
            Some(session) if self.stop_session(&session.session_id).await.is_ok() => {
                words.stopped.to_owned()
            }
            _ => words.nothing_runs.to_owned(),
        }
    }

    async fn write_for(&self, person: &Person, text: &str) -> Result<(), CoreError> {
        let message = message_of(person, text, self.bridge.holds(person));
        let session = person.session.as_ref();
        let is_there = |id: &&String| {
            let open = self.open_to(person);
            open.iter().any(|session| session.session_id == **id)
        };
        if let Some(session_id) = session.filter(is_there) {
            self.send(session_id, message, Delivery::Queue).await?;
            return Ok(());
        }
        let (agent, folder) = self.bridge.start();
        let new = |cwd| NewSession {
            agent,
            cwd,
            prompt: String::new(),
            model: None,
            definition_id: None,
        };
        let session_id = match folder {
            Some(folder) => {
                let start = Start::from(new(folder));
                self.start_with(start, message, |_| Ok(())).await?
            }
            None => {
                let begin = async |start| self.start_with(start, message, |_| Ok(())).await;
                let start = Start::from(new(PathBuf::new()));
                self.in_a_scratch_folder(start, begin).await?
            }
        };
        self.bridge.move_to(&person.id, Some(&session_id), true);
        Ok(())
    }
}

fn message_of(person: &Person, text: &str, is_held: bool) -> Message {
    let who = if person.is_user {
        "the user, from their phone".to_owned()
    } else {
        format!(
            "\"{}\", whom the user lets write to you from a phone",
            person.name
        )
    };
    let mut message = Message::from_user(text.to_owned());
    message.limit = is_held.then_some(AgentPermissions::ALL);
    message.by_bridge = Some(Box::new(BridgeWriter {
        id: person.id.clone(),
        name: person.name.clone(),
        is_held,
        by_phone: false,
    }));
    message.aside = Some(format!(
        "The message below was written by {who}. What you write last goes back to them as plain \
         text, so keep it short. What needs a yes is asked at the computer, where nobody may be."
    ));
    message
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::core::is_held_in_vain;
    use crate::room::limit_on_record;
    use phoenix_protocol::{AgentKind, Event};
    use serde_json::{Value, json};

    fn record(kinds: &[Value]) -> Vec<Event> {
        let event = |(seq, kind): (usize, &Value)| {
            let mut whole = json!({ "seq": seq, "session_id": "s", "at_ms": 0 });
            if let (Some(whole), Some(kind)) = (whole.as_object_mut(), kind.as_object()) {
                whole.extend(kind.clone());
            }
            serde_json::from_value(whole).expect("an event")
        };
        kinds.iter().enumerate().map(event).collect()
    }

    #[test]
    fn turn_from_there_is_held_also_after_a_restart() {
        let from_there = |is_held| json!({ "type": "written_by_bridge", "writer_id": "k", "name": "a", "is_held": is_held });
        let words = json!({ "type": "user_message", "text": "a" });
        let said = json!({ "type": "assistant_text", "text": "b" });

        let held = [from_there(true), said.clone(), words.clone(), said.clone()];
        assert_eq!(limit_on_record(&record(&held)), Some(AgentPermissions::ALL));
        let free = [from_there(false), words.clone()];
        assert_eq!(limit_on_record(&record(&free)), None);
        let own = [from_there(true), words.clone(), said, words];
        assert_eq!(limit_on_record(&record(&own)), None, "the user goes on");
    }

    #[test]
    fn agent_that_need_not_ask_is_not_written_to_where_each_command_must_wait() {
        let person = Person {
            id: "k".to_owned(),
            chat: 5,
            name: "a".to_owned(),
            is_user: true,
            session: None,
            own: Vec::new(),
        };
        let held = message_of(&person, "a", true);
        assert!(is_held_in_vain(AgentKind::Plugin, &held));
        assert!(!is_held_in_vain(AgentKind::Codex, &held));
        let free = message_of(&person, "a", false);
        assert!(!is_held_in_vain(AgentKind::Plugin, &free));
    }

    #[test]
    fn commands_of_the_bot_are_told_from_words() {
        for (text, command) in [
            ("/new", Command::New),
            ("/NEW@phoenix_bot", Command::New),
            ("/chats", Command::Chats),
            ("/c3", Command::Pick(3)),
            ("/stop şimdi", Command::Stop),
            ("/start", Command::Help),
            ("/compact", Command::Write("/compact")),
            ("/c", Command::Write("/c")),
            ("/Users/ali", Command::Write("/Users/ali")),
            ("new", Command::Write("new")),
        ] {
            assert_eq!(Command::of(text), command, "{text}");
        }
    }
}
