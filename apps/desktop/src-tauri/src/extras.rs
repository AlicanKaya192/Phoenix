//! What the island shows beside the agents, once the user turned it on: what
//! they copied, and that another program has a notification for them.
//!
//! Nothing of it is written down or leaves this computer. The page keeps the
//! last copies while Phoenix runs, and hides what looks like a key.

use serde::{Deserialize, Serialize};
use std::sync::Arc;
use std::sync::atomic::{AtomicU64, Ordering};
use tauri::State;
use tauri::ipc::Channel;

/// What the user wants to see there.
#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[cfg_attr(not(windows), allow(dead_code))]
pub struct Wanted {
    copies: bool,
    /// The programs whose notifications are told of, by name.
    programs: Vec<String>,
    /// Their words too, and not only how many there are.
    with_words: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "told", rename_all = "snake_case")]
#[cfg_attr(not(windows), allow(dead_code))]
pub enum Extra {
    Copied {
        text: String,
    },
    Notified {
        program: String,
        count: usize,
        /// Only where the user wants to see them.
        words: Option<String>,
    },
}

/// Counts up with every new wish, which ends the watch of the one before.
#[derive(Default)]
pub struct Extras(Arc<AtomicU64>);

/// Watches for as long as nothing else is wanted.
#[tauri::command]
pub fn watch_extras(extras: State<'_, Extras>, wanted: Wanted, tell: Channel<Extra>) {
    let mine = extras.0.fetch_add(1, Ordering::SeqCst) + 1;
    let now = Arc::clone(&extras.0);
    let is_wanted = move || now.load(Ordering::SeqCst) == mine;
    watch(wanted, is_wanted, move |extra| tell.send(extra).is_ok());
}

/// Puts one of the last copies back, for the user to paste.
#[tauri::command]
pub async fn copy_again(text: String) -> Result<(), String> {
    put_back(&text).map_err(|error| error.to_string())
}

/// The programs that have a notification now, for the user to pick from;
/// `None` where the system tells nobody.
#[tauri::command]
pub async fn notifying_programs() -> Option<Vec<String>> {
    programs()
}

#[cfg(windows)]
fn put_back(text: &str) -> std::io::Result<()> {
    phoenix_platform::copy_text(text)
}

#[cfg(windows)]
use on_this_system::{programs, watch};

#[cfg(not(windows))]
fn put_back(_: &str) -> std::io::Result<()> {
    Err(std::io::ErrorKind::Unsupported.into())
}

#[cfg(not(windows))]
fn programs() -> Option<Vec<String>> {
    None
}

#[cfg(not(windows))]
fn watch(
    _: Wanted,
    _: impl Fn() -> bool + Send + 'static,
    _: impl Fn(Extra) -> bool + Send + 'static,
) {
}

#[cfg(any(windows, test))]
mod words {
    use std::collections::BTreeMap;

    const MOST_LETTERS: usize = 120;
    /// A code to sign in with has at least so many digits.
    const SHORTEST_CODE: usize = 4;
    const HIDDEN: &str = "••••";

    /// How many of the new ones each program has, and the words of its last.
    pub fn by_program(
        new: impl IntoIterator<Item = (String, Option<String>)>,
    ) -> BTreeMap<String, (usize, Option<String>)> {
        let mut programs = BTreeMap::new();
        for (program, words) in new {
            let (count, last) = programs.entry(program).or_insert((0, None));
            *count += 1;
            *last = words;
        }
        programs
    }

    /// Short enough for the island, and without a code somebody may read
    /// over the user's shoulder.
    pub fn shown(words: &str) -> String {
        let mut shown = String::new();
        let mut digits = String::new();
        for letter in words.chars().chain([' ']) {
            if letter.is_ascii_digit() {
                digits.push(letter);
                continue;
            }
            if digits.len() >= SHORTEST_CODE {
                shown.push_str(HIDDEN);
            } else {
                shown.push_str(&digits);
            }
            digits.clear();
            shown.push(if letter.is_whitespace() { ' ' } else { letter });
        }
        let shown = shown.trim();
        if shown.chars().count() <= MOST_LETTERS {
            return shown.to_owned();
        }
        let cut: String = shown.chars().take(MOST_LETTERS - 1).collect();
        format!("{}…", cut.trim_end())
    }
}

#[cfg(windows)]
mod on_this_system {
    use super::{Extra, Wanted, words};
    use phoenix_platform::{copied_text, copies_so_far};
    use std::collections::{BTreeSet, HashSet};
    use std::thread;
    use std::time::Duration;
    use windows::UI::Notifications::Management::{
        UserNotificationListener, UserNotificationListenerAccessStatus,
    };
    use windows::UI::Notifications::{
        KnownNotificationBindings, NotificationKinds, UserNotification,
    };

    const LOOK_EVERY: Duration = Duration::from_millis(700);
    /// The notifications are asked for at every so many looks.
    const LOOKS_BETWEEN: u32 = 3;
    /// More was hardly copied to be pasted from the island.
    const LONGEST_COPY: usize = 20_000;
    const OWN_NAME: &str = "Phoenix";

    pub fn watch(
        wanted: Wanted,
        is_wanted: impl Fn() -> bool + Send + 'static,
        tell: impl Fn(Extra) -> bool + Send + 'static,
    ) {
        if !wanted.copies && wanted.programs.is_empty() {
            return;
        }
        thread::spawn(move || {
            let mut copies = copies_so_far();
            // What is there already was there before the user asked for it.
            let mut known = notifications().map(|all| ids(&all)).unwrap_or_default();
            for look in 1_u32.. {
                thread::sleep(LOOK_EVERY);
                if !is_wanted() {
                    return;
                }
                let mut news = Vec::new();
                if wanted.copies && copies_so_far() != copies {
                    copies = copies_so_far();
                    news.extend(copied());
                }
                if !wanted.programs.is_empty() && look.is_multiple_of(LOOKS_BETWEEN) {
                    news.extend(notified(&wanted, &mut known));
                }
                if !news.into_iter().all(&tell) {
                    return;
                }
            }
        });
    }

    fn copied() -> Option<Extra> {
        // Another program may hold it; the next copy is told of again.
        let text = copied_text().ok().flatten()?;
        let is_short = text.chars().nth(LONGEST_COPY).is_none();
        (is_short && !text.trim().is_empty()).then_some(Extra::Copied { text })
    }

    fn notified(wanted: &Wanted, known: &mut HashSet<u32>) -> Vec<Extra> {
        let Some(all) = notifications() else {
            return Vec::new();
        };
        let new = all
            .iter()
            .filter(|one| one.Id().is_ok_and(|id| !known.contains(&id)))
            .filter_map(|one| {
                let program = program_of(one)?;
                let is_picked = wanted.programs.contains(&program);
                is_picked.then(|| (program, wanted.with_words.then(|| words_of(one)).flatten()))
            });
        let told = words::by_program(new)
            .into_iter()
            .map(|(program, (count, words))| Extra::Notified {
                program,
                count,
                words,
            })
            .collect();
        *known = ids(&all);
        told
    }

    pub fn programs() -> Option<Vec<String>> {
        let names: BTreeSet<String> = notifications()?.iter().filter_map(program_of).collect();
        Some(names.into_iter().collect())
    }

    /// `None` where the user lets no program see them.
    fn notifications() -> Option<Vec<UserNotification>> {
        let listener = UserNotificationListener::Current().ok()?;
        if listener.GetAccessStatus().ok()? != UserNotificationListenerAccessStatus::Allowed {
            return None;
        }
        let all = listener.GetNotificationsAsync(NotificationKinds::Toast);
        Some(all.ok()?.join().ok()?.into_iter().collect())
    }

    fn ids(all: &[UserNotification]) -> HashSet<u32> {
        all.iter().filter_map(|one| one.Id().ok()).collect()
    }

    fn program_of(one: &UserNotification) -> Option<String> {
        let name = one.AppInfo().ok()?.DisplayInfo().ok()?.DisplayName().ok()?;
        let name = name.to_string();
        (!name.is_empty() && name != OWN_NAME).then_some(name)
    }

    fn words_of(one: &UserNotification) -> Option<String> {
        let kind = KnownNotificationBindings::ToastGeneric().ok()?;
        let binding = one
            .Notification()
            .ok()?
            .Visual()
            .ok()?
            .GetBinding(&kind)
            .ok()?;
        let lines: Vec<String> = binding
            .GetTextElements()
            .ok()?
            .into_iter()
            .filter_map(|line| Some(line.Text().ok()?.to_string()))
            .filter(|line| !line.is_empty())
            .collect();
        (!lines.is_empty()).then(|| words::shown(&lines.join(": ")))
    }
}

#[cfg(test)]
mod tests {
    use super::words::{by_program, shown};
    use super::*;
    use serde_json::json;

    #[test]
    fn wish_and_news_are_what_the_page_writes_and_reads() {
        let wanted: Wanted = serde_json::from_value(json!({
            "copies": true, "programs": ["Telegram"], "with_words": false,
        }))
        .expect("it is read");
        assert_eq!(wanted.programs, ["Telegram"]);
        let told = Extra::Notified {
            program: "Telegram".to_owned(),
            count: 2,
            words: None,
        };
        assert_eq!(
            serde_json::to_value(told).expect("it is written"),
            json!({"told": "notified", "program": "Telegram", "count": 2, "words": null})
        );
        let copied = Extra::Copied {
            text: "a".to_owned(),
        };
        assert_eq!(
            serde_json::to_value(copied).expect("it is written"),
            json!({"told": "copied", "text": "a"})
        );
    }

    #[test]
    fn each_program_is_told_of_once_with_its_last_words() {
        let one = |program: &str, words: &str| (program.to_owned(), Some(words.to_owned()));
        let new = [
            one("Telegram", "ilk"),
            one("Mail", "x"),
            one("Telegram", "son"),
        ];
        let told = by_program(new);
        assert_eq!(told["Telegram"], (2, Some("son".to_owned())));
        assert_eq!(told["Mail"].0, 1);
    }

    #[test]
    fn a_code_is_never_among_the_words() {
        assert_eq!(
            shown("Kodun 482913, kimseye verme"),
            "Kodun ••••, kimseye verme"
        );
        assert_eq!(shown("Kodun 4829"), "Kodun ••••");
        assert_eq!(shown("Saat 14:30\'da 2 kişi"), "Saat 14:30\'da 2 kişi");
        assert_eq!(shown(&"a".repeat(300)).chars().count(), 120);
    }
}
