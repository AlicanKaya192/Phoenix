//! Phoenix's own skills. Each is a folder below one of Phoenix's, which is
//! closed to agents: they get the texts through a tool, and that is where a
//! skill of Phoenix comes before one of the same name their program finds.
//!
//! Nothing of a skill is run by Phoenix.

use super::hub::hides_text;
use super::place::{Found, Place};
use super::ready::READY;
use super::scan::{FILE_LIMIT, SKILL_FILE, own_entries, skill_folders};
use super::text::decoded;
use crate::recorder::now_ms;
use crate::session::{lock, new_id};
use crate::vault::utc;
use phoenix_git::{is_link, is_secret, look, true_path};
use phoenix_protocol::{AgentKind, LibraryEntry, ReadySkill, SkillChanged, SkillProblem};
use phoenix_vault::read_within;
use serde_json::Value;
use std::ffi::OsStr;
use std::fs;
use std::io;
use std::path::{Component, Path, PathBuf};
use std::sync::Mutex;

const LONGEST_NAME: usize = 64;
const MOST_FILES: usize = 200;
const MOST_BYTES: u64 = 5 * 1024 * 1024;
const MOST_FOLDERS_DEEP: usize = 6;
/// How many of its other files an answer names.
const MOST_NAMED: usize = 50;
/// How many skills an agent is told of when it starts.
const MOST_TOLD: usize = 60;
/// Names Windows keeps for devices, with or without an ending.
const DEVICES: &[&str] = &["con", "prn", "aux", "nul"];

const PREAMBLE: &str = "## Skills\n\
     The user added these skills to Phoenix. Before work that fits one, get it with the tool \
     use_skill and follow it. They come before your own: where one of yours has the same name, \
     use the one of Phoenix. For everything else use your own skills as you always do.";

/// A file of a skill by its way below the skill's folder.
pub(super) type SkillFiles = Vec<(PathBuf, Vec<u8>)>;

/// What an agent hears of its call.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SkillAnswer {
    pub done: bool,
    pub text: String,
}

impl SkillAnswer {
    pub(crate) fn refused(why: impl Into<String>) -> Self {
        Self {
            done: false,
            text: why.into(),
        }
    }
}

pub struct OwnSkills {
    folder: PathBuf,
    /// Holds what was removed.
    removed: PathBuf,
    /// Where the agents' programs have the user's skills.
    home: Option<PathBuf>,
    /// Held while a skill is added or removed.
    changing: Mutex<()>,
}

impl OwnSkills {
    pub fn new(folder: PathBuf, removed: PathBuf, home: Option<PathBuf>) -> Self {
        Self {
            folder,
            removed,
            home,
            changing: Mutex::default(),
        }
    }

    pub(super) fn folder(&self) -> &Path {
        &self.folder
    }

    /// Whether Phoenix has a skill of this name, however it is written.
    pub fn has(&self, name: &str) -> bool {
        self.place_of(name).is_some()
    }

    pub(super) fn ready(&self) -> Vec<ReadySkill> {
        READY
            .iter()
            .map(|(name, _)| ReadySkill {
                name: (*name).to_owned(),
                added: self.has(name),
            })
            .collect()
    }

    /// What an agent is told when it starts; `None` without a skill, and for
    /// a local model, which has no tool to get one with.
    pub(crate) fn told(&self, agent: AgentKind) -> Option<String> {
        if agent == AgentKind::Local {
            return None;
        }
        let lines: Vec<String> = own_entries(&self.folder)
            .into_iter()
            .filter(|entry| entry.problem.is_none())
            .take(MOST_TOLD)
            .map(
                |LibraryEntry {
                     name, description, ..
                 }| format!("- {name}: {description}"),
            )
            .collect();
        (!lines.is_empty()).then(|| format!("{PREAMBLE}\n{}", lines.join("\n")))
    }

    /// The text of a skill, or of a file of it, for a session of `agent` in
    /// `project`: Phoenix's own if there is one, otherwise its program's.
    pub(crate) fn serve(&self, input: &Value, agent: AgentKind, project: &Path) -> SkillAnswer {
        let Some(name) = input["name"].as_str().map(str::trim) else {
            return SkillAnswer::refused("Say the skill's name.");
        };
        let own = self.place_of(name);
        let is_own = own.is_some();
        let Some(skill) = own.or_else(|| self.place_in_program(name, agent, project)) else {
            return SkillAnswer::refused(format!(
                "Neither Phoenix nor your own program has a skill called {name:?}."
            ));
        };
        let asked = input["file"].as_str().map_or(SKILL_FILE, str::trim);
        let Some(text) = text_below(&skill, asked) else {
            return SkillAnswer::refused(format!("The skill has no readable file {asked:?}."));
        };
        let from = if is_own {
            "Phoenix has this skill, which the user added there.".to_owned()
        } else {
            format!(
                "Phoenix has no skill of this name; this is the one in {}.",
                skill.path().display()
            )
        };
        let others = others_of(&skill, asked);
        let others = if others.is_empty() {
            String::new()
        } else {
            format!(
                "\nIt has other files, which this tool gives when you name one as `file`: {}",
                others.join(", ")
            )
        };
        SkillAnswer {
            done: true,
            text: format!("{from}{others}\nThe file {asked}:\n\n{text}"),
        }
    }

    pub fn write(&self, name: &str, description: &str, text: &str) -> SkillChanged {
        let description = crate::guidelines::single_spaced(description);
        let description = description.trim();
        if description.is_empty() || text.trim().is_empty() {
            return refused(SkillProblem::Empty);
        }
        // In double quotes, so that no sign in it means anything in YAML.
        let quoted = description.replace('\\', "/").replace('"', "'");
        let text = format!(
            "---\nname: {name}\ndescription: \"{quoted}\"\n---\n{}\n",
            text.replace("\r\n", "\n").trim()
        );
        answered(self.put(name, &vec![(SKILL_FILE.into(), text.into_bytes())]))
    }

    pub fn add_ready(&self, name: &str) -> SkillChanged {
        let Some((name, text)) = READY.iter().find(|(ready, _)| *ready == name) else {
            return refused(SkillProblem::Gone);
        };
        let text = text.replace("\r\n", "\n");
        answered(self.put(name, &vec![(SKILL_FILE.into(), text.into_bytes())]))
    }

    /// Takes over the skill in `folder` with all its files.
    pub(super) fn copy(&self, folder: &Path) -> SkillChanged {
        let name = folder.file_name().unwrap_or_default().to_string_lossy();
        let Some(name) = plain_name(&name) else {
            return refused(SkillProblem::BadName);
        };
        // Whoever wrote it may have hidden words for the agent in it.
        let seen = |files: SkillFiles| {
            let hides = |content: &[u8]| std::str::from_utf8(content).is_ok_and(hides_text);
            if files.iter().any(|(_, content)| hides(content)) {
                return Err(SkillProblem::HiddenText);
            }
            Ok(files)
        };
        answered(
            files_of(folder)
                .and_then(seen)
                .and_then(|files| self.put(&name, &files)),
        )
    }

    /// Takes a skill from the agents. Its folder is moved, not deleted.
    pub fn remove(&self, name: &str) -> SkillChanged {
        let _alone = lock(&self.changing);
        let Some(place) = self.place_of(name) else {
            return refused(SkillProblem::Gone);
        };
        let at = utc(now_ms()).replace(['-', ':'], "");
        let kept = self.removed.join(format!("{at}-{}-{}", new_id(), name));
        let moved =
            fs::create_dir_all(&self.removed).and_then(|()| fs::rename(place.path(), &kept));
        match moved {
            Ok(()) => SkillChanged::Done {
                name: name.to_owned(),
                kept_at: Some(kept.display().to_string()),
            },
            Err(_) => refused(SkillProblem::Unwritable),
        }
    }

    /// Writes a whole skill, which is there with all its files or not at all.
    pub(super) fn put(&self, name: &str, files: &SkillFiles) -> Result<String, SkillProblem> {
        if plain_name(name).as_deref() != Some(name) {
            return Err(SkillProblem::BadName);
        }
        let _alone = lock(&self.changing);
        if self.has(name) {
            return Err(SkillProblem::Taken);
        }
        let place = self.folder.join(name);
        let draft = self.folder.join(format!(".{}", new_id()));
        let written = write_files(&draft, files).and_then(|()| {
            if look(&place)?.is_some() {
                return Ok(false);
            }
            fs::rename(&draft, &place).map(|()| true)
        });
        if !matches!(written, Ok(true)) {
            // Only what was written just now.
            let _ = fs::remove_dir_all(&draft);
        }
        match written {
            Ok(true) => Ok(name.to_owned()),
            Ok(false) => Err(SkillProblem::Taken),
            Err(_) => Err(SkillProblem::Unwritable),
        }
    }

    fn place_of(&self, name: &str) -> Option<Place> {
        let wanted = plain_name(name)?;
        let root = true_path(&self.folder).ok()?;
        let named = fs::read_dir(&root)
            .ok()?
            .filter_map(|entry| Some(entry.ok()?.file_name()))
            .filter(|found| !is_hidden(found))
            .find(|found| plain_name(&found.to_string_lossy()).as_ref() == Some(&wanted))?;
        Some(Place::new(&root, &[]).below(named)).filter(holds_a_skill)
    }

    /// Where the agent's own program finds it: in the project first, as the
    /// nearer one.
    fn place_in_program(&self, name: &str, agent: AgentKind, project: &Path) -> Option<Place> {
        let name = Some(name).filter(|name| is_one_name(name))?;
        let below = |root: &Path, in_project| {
            let root = true_path(root).ok()?;
            skill_folders(agent, in_project)
                .into_iter()
                .map(|folder| Place::new(&root, folder).below(name))
                .find(holds_a_skill)
        };
        below(project, true).or_else(|| below(self.home.as_deref()?, false))
    }
}

fn refused(problem: SkillProblem) -> SkillChanged {
    SkillChanged::Refused { problem }
}

pub(super) fn answered(done: Result<String, SkillProblem>) -> SkillChanged {
    match done {
        Ok(name) => SkillChanged::Done {
            name,
            kept_at: None,
        },
        Err(problem) => refused(problem),
    }
}

/// The name as Phoenix writes it: small letters, digits and hyphens. `None`
/// when nothing of the kind can be made of it.
pub(super) fn plain_name(name: &str) -> Option<String> {
    let plain: String = name
        .trim()
        .chars()
        .map(|sign| match sign {
            '_' | ' ' | '.' => '-',
            sign => sign.to_ascii_lowercase(),
        })
        .collect();
    let is_plain = |sign: char| matches!(sign, 'a'..='z' | '0'..='9' | '-');
    let is_device = DEVICES.contains(&plain.as_str())
        || ["com", "lpt"].iter().any(|device| {
            plain
                .strip_prefix(device)
                .is_some_and(|rest| rest.len() == 1 && rest.chars().all(|it| it.is_ascii_digit()))
        });
    let fits = (1..=LONGEST_NAME).contains(&plain.len())
        && plain.chars().all(is_plain)
        && !plain.starts_with('-')
        && !plain.ends_with('-');
    (fits && !is_device).then_some(plain)
}

/// One name of a file or folder: no way to another place, and no stream of a
/// file, which `:` would name on Windows.
pub(super) fn is_one_name(name: &str) -> bool {
    let mut parts = Path::new(name).components();
    matches!(parts.next(), Some(Component::Normal(_)))
        && parts.next().is_none()
        && !name.contains(['/', '\\', ':'])
}

fn is_hidden(name: &OsStr) -> bool {
    name.to_string_lossy().starts_with('.')
}

fn holds_a_skill(folder: &Place) -> bool {
    matches!(folder.below(SKILL_FILE).find(), Ok(Found::File(..)))
}

fn text_below(skill: &Place, file: &str) -> Option<String> {
    let names: Vec<&str> = file.split(['/', '\\']).collect();
    if !names.iter().all(|name| is_one_name(name)) || is_secret(file) {
        return None;
    }
    let place = names
        .into_iter()
        .fold(skill.clone(), |place, name| place.below(name));
    let Ok(Found::File(file, _)) = place.find() else {
        return None;
    };
    let bytes = read_within(&file, FILE_LIMIT).ok()??;
    decoded(&bytes).map(str::to_owned)
}

fn others_of(skill: &Place, asked: &str) -> Vec<String> {
    let files = files_of(&skill.path()).unwrap_or_default();
    files
        .into_iter()
        .map(|(file, _)| file.to_string_lossy().replace('\\', "/"))
        .filter(|file| file != asked && !is_secret(file))
        .take(MOST_NAMED)
        .collect()
}

/// Every file below `folder`, read whole.
fn files_of(folder: &Path) -> Result<SkillFiles, SkillProblem> {
    let gone = |_: io::Error| SkillProblem::Gone;
    let mut files = SkillFiles::new();
    let mut bytes_left = MOST_BYTES;
    let mut open = vec![(folder.to_path_buf(), PathBuf::new(), 0)];
    while let Some((folder, below, depth)) = open.pop() {
        let mut entries: Vec<_> = fs::read_dir(&folder)
            .and_then(Iterator::collect)
            .map_err(gone)?;
        entries.sort_by_key(fs::DirEntry::file_name);
        for entry in entries {
            let (path, below) = (entry.path(), below.join(entry.file_name()));
            let found = entry.metadata().map_err(gone)?;
            if is_link(&found) {
                return Err(SkillProblem::Link);
            }
            if found.is_dir() {
                if depth == MOST_FOLDERS_DEEP {
                    return Err(SkillProblem::TooLarge);
                }
                if entry.file_name() != ".git" {
                    open.push((path, below, depth + 1));
                }
            } else if found.is_file() {
                let read = read_within(&path, bytes_left).map_err(gone)?;
                let read = read.ok_or(SkillProblem::TooLarge)?;
                bytes_left -= read.len() as u64;
                files.push((below, read));
                if files.len() > MOST_FILES {
                    return Err(SkillProblem::TooLarge);
                }
            }
        }
    }
    Ok(files)
}

fn write_files(folder: &Path, files: &SkillFiles) -> io::Result<()> {
    for (below, content) in files {
        let file = folder.join(below);
        fs::create_dir_all(file.parent().unwrap_or(folder))?;
        fs::write(file, content)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_name_is_small_letters_digits_and_hyphens() {
        for (name, plain) in [
            ("clean-code", Some("clean-code")),
            (" Clean_Code ", Some("clean-code")),
            ("v2.1", Some("v2-1")),
            ("", None),
            ("-", None),
            ("-a", None),
            ("..", None),
            ("a/b", None),
            ("a\\b", None),
            ("a:b", None),
            ("ölçü", None),
            ("con", None),
            ("LPT1", None),
            ("console", Some("console")),
        ] {
            assert_eq!(plain_name(name).as_deref(), plain, "{name:?}");
        }
        assert!(plain_name(&"a".repeat(65)).is_none());
    }

    #[test]
    fn a_skill_that_cannot_be_written_whole_leaves_nothing() {
        let folder = phoenix_testkit::fresh_dir(
            &std::env::temp_dir().to_string_lossy(),
            "phoenix-own-skills",
        );
        let own = OwnSkills::new(folder.join("beceriler"), folder.join("eski"), None);
        // The second file would need the first one to be a folder.
        let files = vec![
            (PathBuf::from(SKILL_FILE), b"x".to_vec()),
            (Path::new(SKILL_FILE).join("ek.md"), b"x".to_vec()),
        ];

        assert_eq!(own.put("ozet", &files), Err(SkillProblem::Unwritable));

        let left = fs::read_dir(folder.join("beceriler")).expect("listed");
        assert_eq!(left.count(), 0);
        assert!(!own.has("ozet"));
    }

    #[test]
    fn a_skill_with_text_nobody_sees_is_not_copied() {
        let folder = phoenix_testkit::fresh_dir(
            &std::env::temp_dir().to_string_lossy(),
            "phoenix-copied-skills",
        );
        let own = OwnSkills::new(folder.join("beceriler"), folder.join("eski"), None);
        for (name, text, is_copied) in [
            ("acik", "Tamam 👨‍👩‍👧 ❤️\n", true),
            ("gizli", "Oku.\u{e0041}\u{202e}\n", false),
        ] {
            let skill = folder.join("claude").join(name);
            fs::create_dir_all(&skill).expect("the folder is made");
            fs::write(skill.join(SKILL_FILE), "---\nname: x\n---\n").expect("written");
            fs::write(skill.join("ek.md"), text).expect("written");

            let expected = if is_copied {
                answered(Ok(name.to_owned()))
            } else {
                refused(SkillProblem::HiddenText)
            };
            assert_eq!(own.copy(&skill), expected);
            assert_eq!(own.has(name), is_copied);
        }
    }

    #[test]
    fn every_ready_skill_can_be_added_and_says_when_to_use_it() {
        for (name, text) in READY {
            assert_eq!(plain_name(name).as_deref(), Some(*name));
            let text = text.replace("\r\n", "\n");
            assert!(text.starts_with(&format!("---\nname: {name}\ndescription: \"Use ")));
        }
    }
}
