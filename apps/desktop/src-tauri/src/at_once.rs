//! What the user asks for aloud that needs no agent: the loudness, the music,
//! the screen, the page in front, a program of the start menu, a website or
//! the weather.
//! It is done at once, and only when they asked for just that.

use phoenix_weather::{Language, Now};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(tag = "do", rename_all = "snake_case")]
pub enum Wish {
    Louder,
    Quieter,
    Loudness {
        percent: u8,
    },
    Mute,
    Play,
    Pause,
    Next,
    Previous,
    Brighter,
    Dimmer,
    Brightness {
        percent: u8,
    },
    Battery,
    PageDown,
    PageUp,
    ToTop,
    ToEnd,
    NextTab,
    PreviousTab,
    NewTab,
    Back,
    Forward,
    Reload,
    FullScreen,
    ShowDesktop,
    /// The system asks for the password again, as when the user walks away.
    Lock,
    /// The system keeps it in the user's pictures.
    Screenshot,
    Open {
        name: String,
        /// Where it is on the web, if no such program is there.
        #[serde(default)]
        address: Option<String>,
        /// For that address, as below.
        #[serde(default)]
        browser: Option<Browser>,
    },
    /// One of the user's own folders.
    Folder {
        which: Folder,
    },
    Browse {
        address: String,
        /// The one the system opens a link in where it is `None`.
        #[serde(default)]
        browser: Option<Browser>,
    },
    Weather {
        place: String,
        language: Language,
        /// Today where it is `None`.
        date: Option<String>,
    },
}

/// Wherever the user moved them to, the system knows them by these names.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Folder {
    Desktop,
    Documents,
    Downloads,
    Music,
    Pictures,
    Videos,
}

#[cfg(windows)]
impl Folder {
    fn place(self) -> &'static str {
        match self {
            Self::Desktop => "shell:Desktop",
            Self::Documents => "shell:Personal",
            Self::Downloads => "shell:Downloads",
            Self::Music => "shell:My Music",
            Self::Pictures => "shell:My Pictures",
            Self::Videos => "shell:My Video",
        }
    }
}

/// A browser the user can name.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Browser {
    Brave,
    Chrome,
    Edge,
    Firefox,
    Opera,
    Vivaldi,
}

#[cfg(windows)]
impl Browser {
    pub const ALL: [Self; 6] = [
        Self::Brave,
        Self::Chrome,
        Self::Edge,
        Self::Firefox,
        Self::Opera,
        Self::Vivaldi,
    ];

    /// What its windows have at the end of their titles.
    pub fn title(self) -> &'static str {
        match self {
            Self::Brave => "Brave",
            Self::Chrome => "Chrome",
            Self::Edge => "Edge",
            Self::Firefox => "Firefox",
            Self::Opera => "Opera",
            Self::Vivaldi => "Vivaldi",
        }
    }

    /// The name the system knows it by, wherever it was installed.
    pub fn program(self) -> &'static str {
        match self {
            Self::Brave => "brave.exe",
            Self::Chrome => "chrome.exe",
            Self::Edge => "msedge.exe",
            Self::Firefox => "firefox.exe",
            Self::Opera => "opera.exe",
            Self::Vivaldi => "vivaldi.exe",
        }
    }
}

/// What came of it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "told", rename_all = "snake_case")]
#[cfg_attr(not(windows), allow(dead_code))]
pub enum Outcome {
    Loudness {
        percent: u8,
    },
    Muted,
    Brightness {
        percent: u8,
    },
    Battery {
        percent: u8,
        is_charging: bool,
    },
    Done,
    Opened {
        name: String,
    },
    /// For the one day that was asked for.
    Weather {
        place: String,
        now: Option<Now>,
        low: i16,
        high: i16,
        code: u8,
        rain: Option<u8>,
    },
    /// No player is there that could do it, or none plays that could stop.
    NothingPlays,
    /// There is no such program, or more than one, or this system cannot be
    /// told so: an agent may know better.
    Unknown,
}

#[tauri::command]
pub async fn do_at_once(wish: Wish) -> Result<Outcome, String> {
    tauri::async_runtime::spawn_blocking(move || match &wish {
        Wish::Weather {
            place,
            language,
            date,
        } => Ok(weather(place, *language, date.as_deref())),
        other => done(other),
    })
    .await
    .map_err(|error| error.to_string())?
    .map_err(|error| error.to_string())
}

fn weather(place: &str, language: Language, date: Option<&str>) -> Outcome {
    let told = phoenix_weather::weather(place, language, date.map(|date| (date, date)));
    let day = told.and_then(|mut told| Some((told.days.pop()?, told)));
    day.map_or(Outcome::Unknown, |(day, told)| Outcome::Weather {
        place: told.place,
        now: told.now,
        low: day.low,
        high: day.high,
        code: day.code,
        rain: day.rain,
    })
}

#[cfg(not(windows))]
fn done(_: &Wish) -> std::io::Result<Outcome> {
    Ok(Outcome::Unknown)
}

#[cfg(windows)]
use on_this_system::done;

#[cfg(windows)]
mod on_this_system {
    use super::{Browser, Outcome, Wish, find, is_on_the_web};
    use crate::open_site::went_on_there;
    use phoenix_platform::{
        InstalledProgram, Key, Media, battery, brightness, installed_programs, lock_screen,
        loudness, media, open_installed, press, set_brightness, set_loudness, set_muted, start,
        start_with,
    };
    use std::io;
    use std::sync::{Mutex, PoisonError};

    /// So much louder or quieter at a time, as people hear a difference.
    const STEP: i16 = 10;
    const BRIGHTER_BY: u8 = 20;
    const DARKEST: u8 = 5;

    /// Reading the start menu takes half a second.
    static PROGRAMS: Mutex<Vec<InstalledProgram>> = Mutex::new(Vec::new());

    pub fn done(wish: &Wish) -> io::Result<Outcome> {
        match wish {
            Wish::Louder => {
                let (level, is_muted) = loudness()?;
                // It is heard again as loud as it was; that is louder enough.
                let more = if is_muted { 0 } else { STEP };
                set(percent(level).saturating_add(more))
            }
            Wish::Quieter => set(percent(loudness()?.0) - STEP),
            Wish::Loudness { percent } => set(i16::from(*percent)),
            Wish::Mute => set_muted(true).map(|()| Outcome::Muted),
            Wish::Play => tell(Media::Play),
            Wish::Pause => tell(Media::Pause),
            Wish::Next => tell(Media::Next),
            Wish::Previous => tell(Media::Previous),
            Wish::Brighter => light(brightness()?.saturating_add(BRIGHTER_BY)),
            Wish::Dimmer => light(brightness()?.saturating_sub(BRIGHTER_BY)),
            Wish::Brightness { percent } => light(*percent),
            Wish::Lock => lock_screen().map(|()| Outcome::Done),
            Wish::Battery => Ok(match battery()? {
                Some((percent, is_charging)) => Outcome::Battery {
                    percent,
                    is_charging,
                },
                None => Outcome::Unknown,
            }),
            Wish::Open {
                name,
                address,
                browser,
            } => open(name, address.as_deref(), *browser),
            Wish::Folder { which } => start(which.place()).map(|()| Outcome::Done),
            Wish::Browse { address, browser } => browse(address, *browser),
            keys => match keys_of(keys) {
                Some(keys) => press(&keys).map(|()| Outcome::Done),
                None => Ok(Outcome::Unknown),
            },
        }
    }

    /// What the window in front, or the system, is told by keys.
    pub(super) fn keys_of(wish: &Wish) -> Option<Vec<Key>> {
        let names: &[&str] = match wish {
            Wish::PageDown => &["PageDown"],
            Wish::PageUp => &["PageUp"],
            Wish::ToTop => &["Ctrl", "Home"],
            Wish::ToEnd => &["Ctrl", "End"],
            Wish::NextTab => &["Ctrl", "Tab"],
            Wish::PreviousTab => &["Ctrl", "Shift", "Tab"],
            Wish::NewTab => &["Ctrl", "T"],
            Wish::Back => &["Alt", "Left"],
            Wish::Forward => &["Alt", "Right"],
            Wish::Reload => &["F5"],
            Wish::FullScreen => &["F11"],
            Wish::ShowDesktop => return Some(vec![Key::SYSTEM, Key::named("D")?]),
            Wish::Screenshot => return Some(vec![Key::SYSTEM, Key::PICTURE]),
            _ => return None,
        };
        names.iter().map(|name| Key::named(name)).collect()
    }

    fn light(percent: u8) -> io::Result<Outcome> {
        // Nobody finds the way back on a black screen.
        let percent = percent.clamp(DARKEST, 100);
        set_brightness(percent)?;
        Ok(Outcome::Brightness { percent })
    }

    fn browse(address: &str, browser: Option<Browser>) -> io::Result<Outcome> {
        if !is_on_the_web(address) {
            return Ok(Outcome::Unknown);
        }
        if went_on_there(address, browser) {
            return Ok(Outcome::Done);
        }
        match browser {
            None => start(address).map(|()| Outcome::Done),
            // It may not be there; an agent can say so.
            Some(browser) => {
                Ok(start_with(browser.program(), address)
                    .map_or(Outcome::Unknown, |()| Outcome::Done))
            }
        }
    }

    fn tell(player: Media) -> io::Result<Outcome> {
        Ok(if media(player)? {
            Outcome::Done
        } else {
            Outcome::NothingPlays
        })
    }

    fn set(percent: i16) -> io::Result<Outcome> {
        let percent = percent.clamp(0, 100);
        set_loudness(f32::from(percent) / 100.0)?;
        set_muted(false)?;
        Ok(Outcome::Loudness {
            percent: percent.unsigned_abs().try_into().unwrap_or(100),
        })
    }

    fn percent(level: f32) -> i16 {
        (level * 100.0).round() as i16
    }

    fn open(name: &str, address: Option<&str>, browser: Option<Browser>) -> io::Result<Outcome> {
        let mut programs = PROGRAMS.lock().unwrap_or_else(PoisonError::into_inner);
        if find(&programs, name).is_none() {
            // It may have been installed since.
            *programs = installed_programs()?;
        }
        let Some(program) = find(&programs, name) else {
            return address.map_or(Ok(Outcome::Unknown), |address| browse(address, browser));
        };
        open_installed(program)?;
        Ok(Outcome::Opened {
            name: program.name.clone(),
        })
    }
}

/// Whether that opens a page and nothing else: the system would start a
/// program by such a line too.
#[cfg(windows)]
fn is_on_the_web(address: &str) -> bool {
    address
        .strip_prefix("https://")
        .is_some_and(|rest| rest.starts_with(|it: char| it.is_ascii_alphanumeric()))
        && address.chars().all(|it| it.is_ascii_graphic() && it != '"')
}

/// What Turkish puts to the end of a name when that is to be opened.
#[cfg(windows)]
const ENDINGS: &[&str] = &[
    "", "i", "u", "ü", "yi", "yu", "yü", "ni", "nu", "nü", "a", "e", "ya", "ye",
];

/// What stands in the start menu and is no program.
#[cfg(windows)]
const PAPERS: &[&str] = &[
    ".txt", ".url", ".chm", ".htm", ".html", ".pdf", ".bat", ".cmd",
];

/// Which words of its name were said.
#[cfg(windows)]
#[derive(Clone, Copy)]
enum Part {
    Whole,
    End,
    Beginning,
}

/// The one program the user can mean: by its whole name, else by the end of
/// it as with "Edge", else by its beginning. Of several nobody is chosen.
#[cfg(windows)]
fn find<'a>(
    programs: &'a [phoenix_platform::InstalledProgram],
    heard: &str,
) -> Option<&'a phoenix_platform::InstalledProgram> {
    let heard = words(heard);
    if heard.is_empty() {
        return None;
    }
    let known: Vec<_> = programs
        .iter()
        .filter(|program| is_a_program(&program.name, &program.id))
        .map(|program| (program, words(&program.name)))
        .collect();
    let count = heard.len();
    for part in [Part::Whole, Part::End, Part::Beginning] {
        let mut meant = known.iter().filter(|(_, name)| {
            let name = match part {
                Part::Whole => Some(name.as_slice()),
                Part::End => name.len().checked_sub(count).map(|at| &name[at..]),
                Part::Beginning => name.get(..count),
            };
            name.is_some_and(|it| is_said(it, &heard))
        });
        if let Some((program, _)) = meant.next() {
            return meant.next().is_none().then_some(*program);
        }
    }
    None
}

/// To take one off the computer is asked for with other words.
#[cfg(windows)]
fn is_a_program(name: &str, id: &str) -> bool {
    let (words, id) = (words(name), id.to_lowercase());
    !(words.iter().any(|it| it == "uninstall" || it == "kaldir")
        || id.starts_with("http")
        || PAPERS.iter().any(|ending| id.ends_with(ending)))
}

#[cfg(windows)]
fn is_said(name: &[String], heard: &[String]) -> bool {
    let (Some((name_last, name)), Some((heard_last, heard))) =
        (name.split_last(), heard.split_last())
    else {
        return false;
    };
    let ending = heard_last.strip_prefix(name_last.as_str());
    name == heard && ending.is_some_and(|it| ENDINGS.contains(&it.trim_start_matches(['\'', '’'])))
}

/// Turkish and English write their i's differently, and nobody hears it.
#[cfg(windows)]
fn words(text: &str) -> Vec<String> {
    let plain: String = text
        .replace('İ', "i")
        .to_lowercase()
        .chars()
        .map(|it| if it == 'ı' { 'i' } else { it })
        .collect();
    plain
        .split(|it: char| !(it.is_alphanumeric() || matches!(it, '\'' | '’' | '.' | '+' | '#')))
        .filter(|it| !it.is_empty())
        .map(str::to_owned)
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn wish_and_outcome_are_what_the_page_writes_and_reads() {
        let wish = |it| serde_json::from_value::<Wish>(it).ok();
        assert_eq!(wish(json!({"do": "louder"})), Some(Wish::Louder));
        assert_eq!(wish(json!({"do": "lock"})), Some(Wish::Lock));
        assert_eq!(
            wish(json!({"do": "folder", "which": "downloads"})),
            Some(Wish::Folder {
                which: Folder::Downloads
            })
        );
        assert_eq!(
            wish(json!({"do": "loudness", "percent": 40})),
            Some(Wish::Loudness { percent: 40 })
        );
        let name = "Paint".to_owned();
        assert_eq!(
            wish(json!({"do": "open", "name": name})),
            Some(Wish::Open {
                name: name.clone(),
                address: None,
                browser: None
            })
        );
        let address = "https://www.youtube.com/".to_owned();
        assert_eq!(
            wish(json!({"do": "open", "name": name, "address": address, "browser": "brave"})),
            Some(Wish::Open {
                name,
                address: Some(address),
                browser: Some(Browser::Brave)
            })
        );
        let address = "https://www.youtube.com/".to_owned();
        assert_eq!(
            wish(json!({"do": "browse", "address": address, "browser": "brave"})),
            Some(Wish::Browse {
                address,
                browser: Some(Browser::Brave)
            })
        );
        let other = json!({"do": "browse", "address": "https://a.test/", "browser": "cmd"});
        assert_eq!(wish(other), None);
        assert_eq!(wish(json!({"do": "page_down"})), Some(Wish::PageDown));
        let place = "Ankara".to_owned();
        assert_eq!(
            wish(json!({"do": "weather", "place": place, "language": "tr", "date": null})),
            Some(Wish::Weather {
                place,
                language: Language::Tr,
                date: None
            })
        );
        assert_eq!(wish(json!({"do": "delete"})), None);
        assert_eq!(
            serde_json::to_value(Outcome::NothingPlays).ok(),
            Some(json!({"told": "nothing_plays"}))
        );
        assert_eq!(
            serde_json::to_value(Outcome::Loudness { percent: 40 }).ok(),
            Some(json!({"told": "loudness", "percent": 40}))
        );
        let weather = Outcome::Weather {
            place: "Ankara".to_owned(),
            now: Some(Now {
                degrees: 12,
                code: 3,
            }),
            low: 0,
            high: 16,
            code: 80,
            rain: None,
        };
        assert_eq!(
            serde_json::to_value(weather).ok(),
            Some(json!({"told": "weather", "place": "Ankara",
                "now": {"degrees": 12, "code": 3},
                "low": 0, "high": 16, "code": 80, "rain": null}))
        );
    }

    #[cfg(windows)]
    #[test]
    fn every_wish_for_the_window_in_front_has_its_keys() {
        for wish in [
            Wish::PageDown,
            Wish::PageUp,
            Wish::ToTop,
            Wish::ToEnd,
            Wish::NextTab,
            Wish::PreviousTab,
            Wish::NewTab,
            Wish::Back,
            Wish::Forward,
            Wish::Reload,
            Wish::FullScreen,
            Wish::ShowDesktop,
            Wish::Screenshot,
        ] {
            assert!(on_this_system::keys_of(&wish).is_some(), "{wish:?}");
        }
        assert!(on_this_system::keys_of(&Wish::Battery).is_none());
    }

    #[cfg(windows)]
    #[test]
    fn only_a_page_of_the_web_is_browsed() {
        assert!(is_on_the_web(
            "https://www.google.com/search?q=hava%20durumu"
        ));
        for other in [
            "calc.exe",
            "http://example.com/",
            "file:///C:/Windows/System32/calc.exe",
            "https://",
            "https:///C:/",
            "https://example.com/ /x",
            "ms-settings:",
        ] {
            assert!(!is_on_the_web(other), "{other}");
        }
    }

    #[cfg(windows)]
    fn found(heard: &str) -> Option<String> {
        let programs: Vec<_> = [
            ("Paint", "Microsoft.Paint!App"),
            ("Hesap Makinesi", "Calculator!App"),
            ("Microsoft Edge", "MSEdge"),
            ("Outlook (classic)", "OUTLOOK.EXE.15"),
            ("Outlook", "OutlookForWindows"),
            ("Visual Studio Code", "VisualStudioCode"),
            ("Visual Studio Installer", "VisualStudio.Installer"),
            ("Epic Games Launcher", "Epic"),
            ("Uninstall Node.js", "Auto.1"),
            ("Node.js", "node.exe"),
            ("Node.js website", "https://nodejs.org/"),
            ("WinRAR", "WinRAR.exe"),
            ("WinRAR yardımı", "WinRAR.chm"),
            ("Kamera", "Camera!App"),
            ("Fotoğraflar", "Photos!App"),
            ("XBOX", "Xbox"),
            ("Instagram", "Instagram"),
            ("Dosya Gezgini", "Explorer"),
            ("Zoom", "zoom.1"),
            ("Terminal", "Terminal!App"),
            ("Git Terminal", "git"),
            ("Zoom", "zoom.2"),
        ]
        .map(|(name, id)| phoenix_platform::InstalledProgram {
            name: name.to_owned(),
            id: id.to_owned(),
        })
        .into();
        find(&programs, heard).map(|it| it.id.clone())
    }

    #[cfg(windows)]
    #[test]
    fn program_is_known_by_the_name_the_user_says_in_either_language() {
        for (heard, id) in [
            ("paint'i", "Microsoft.Paint!App"),
            ("paint’i", "Microsoft.Paint!App"),
            ("paint", "Microsoft.Paint!App"),
            ("hesap makinesini", "Calculator!App"),
            ("edge'i", "MSEdge"),
            ("terminali", "Terminal!App"),
            ("microsoft edge", "MSEdge"),
            ("outlook'u", "OutlookForWindows"),
            ("epic games", "Epic"),
            ("node.js'i", "node.exe"),
            ("winrar'ı", "WinRAR.exe"),
            ("kamerayı", "Camera!App"),
            ("fotoğrafları", "Photos!App"),
            ("xbox'ı", "Xbox"),
            ("ınstagram'ı", "Instagram"),
            ("DOSYA GEZGİNİNİ", "Explorer"),
        ] {
            assert_eq!(found(heard).as_deref(), Some(id), "{heard}");
        }
    }

    #[cfg(windows)]
    #[test]
    fn nothing_is_opened_where_it_is_not_sure_what() {
        for heard in [
            "",
            "visual studio",
            "zoom'u",
            "paintbrush",
            "kapıyı",
            "yeni bir sohbet",
            "hesap",
            "makinesi hesap",
            "website",
            "uninstall node.js",
            "yardımı",
        ] {
            let expected = (heard == "hesap").then(|| "Calculator!App".to_owned());
            assert_eq!(found(heard), expected, "{heard}");
        }
    }
}
