//! What the user asks for aloud that needs no agent: the loudness, the music
//! and a program of the start menu. It is done at once, and only when they
//! asked for just that.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(tag = "do", rename_all = "snake_case")]
pub enum Wish {
    Louder,
    Quieter,
    Loudness { percent: u8 },
    Mute,
    Play,
    Pause,
    Next,
    Previous,
    Open { name: String },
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
    Done,
    Opened {
        name: String,
    },
    /// No player is there that could do it, or none plays that could stop.
    NothingPlays,
    /// There is no such program, or more than one, or this system cannot be
    /// told so: an agent may know better.
    Unknown,
}

#[tauri::command]
pub async fn do_at_once(wish: Wish) -> Result<Outcome, String> {
    tauri::async_runtime::spawn_blocking(move || done(&wish))
        .await
        .map_err(|error| error.to_string())?
        .map_err(|error| error.to_string())
}

#[cfg(not(windows))]
fn done(_: &Wish) -> std::io::Result<Outcome> {
    Ok(Outcome::Unknown)
}

#[cfg(windows)]
use on_this_system::done;

#[cfg(windows)]
mod on_this_system {
    use super::{Outcome, Wish, find};
    use phoenix_platform::{
        InstalledProgram, Media, installed_programs, loudness, media, open_installed, set_loudness,
        set_muted,
    };
    use std::io;
    use std::sync::{Mutex, PoisonError};

    /// So much louder or quieter at a time, as people hear a difference.
    const STEP: i16 = 10;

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
            Wish::Open { name } => open(name),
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

    fn open(name: &str) -> io::Result<Outcome> {
        let mut programs = PROGRAMS.lock().unwrap_or_else(PoisonError::into_inner);
        if find(&programs, name).is_none() {
            // It may have been installed since.
            *programs = installed_programs()?;
        }
        let Some(program) = find(&programs, name) else {
            return Ok(Outcome::Unknown);
        };
        open_installed(program)?;
        Ok(Outcome::Opened {
            name: program.name.clone(),
        })
    }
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
        assert_eq!(
            wish(json!({"do": "loudness", "percent": 40})),
            Some(Wish::Loudness { percent: 40 })
        );
        let name = "Paint".to_owned();
        assert_eq!(
            wish(json!({"do": "open", "name": name})),
            Some(Wish::Open { name })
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
