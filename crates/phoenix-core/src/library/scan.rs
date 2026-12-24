//! A look through the few folders the agent CLIs read commands and skills
//! from. It reads names and the beginning of each file, follows no link and
//! stops where a library of anyone's would have ended long before.

use super::own::OwnSkills;
use super::place::{Found, Place, problem_of};
use super::text::decoded;
use crate::guidelines::{revealed, single_spaced};
use crate::recorder::now_ms;
use phoenix_adapter_gemini::{SKILLS_IN_HOME, SKILLS_IN_PROJECT};
use phoenix_git::{is_link, true_path};
use phoenix_protocol::{
    AgentKind, LibraryEntry, LibraryFolder, LibraryKind, LibraryListing, LibraryProblem,
};
use phoenix_store::mask_secrets;
use std::collections::HashMap;
use std::ffi::OsString;
use std::fs::{self, File, Metadata};
use std::hash::{BuildHasher, RandomState};
use std::io::{self, Read};
use std::path::{Path, PathBuf};

/// Longest file that is shown and changed, in bytes.
pub(super) const FILE_LIMIT: u64 = 256 * 1024;
/// The part of a file in which it says what it is.
const HEAD_LIMIT: u64 = 16 * 1024;
const MAX_BYTES_READ: u64 = 4 * 1024 * 1024;
const MAX_ENTRIES: usize = 500;
/// Files and folders looked at, whether or not they are commands.
const MAX_LOOKED_AT: usize = 5_000;
/// Folders inside a folder of commands.
const MAX_DEPTH: usize = 4;
const MAX_PROJECTS: usize = 30;
const LONGEST_NAME: usize = 80;
const LONGEST_DESCRIPTION: usize = 240;

const COMMAND_ENDING: &str = ".md";
pub(super) const SKILL_FILE: &str = "SKILL.md";
const FRONT_MATTER: &str = "---";

/// A folder below the home or a project folder.
struct Shelf {
    /// Every one whose program reads it.
    agents: &'static [AgentKind],
    kind: LibraryKind,
    /// Phoenix's own.
    own: bool,
    folder: &'static [&'static str],
}

const CLAUDE: &[AgentKind] = &[AgentKind::Claude];
const CODEX: &[AgentKind] = &[AgentKind::Codex];
const GEMINI: &[AgentKind] = &[AgentKind::Gemini];
/// The folder of Phoenix's own skills, which it tells every agent of.
const OWN: Shelf = Shelf {
    agents: &[AgentKind::Claude, AgentKind::Codex, AgentKind::Gemini],
    kind: LibraryKind::Skill,
    own: true,
    folder: &[],
};
const CODEX_AND_GEMINI: &[AgentKind] = &[AgentKind::Codex, AgentKind::Gemini];

/// The folder both Codex and Gemini look for in a project.
const SHARED: &[&str] = &[".agents", "skills"];

/// Read by the CLIs themselves: Claude Code 2.1 and Codex 0.179 as looked up
/// in the programs and, for skills, asked of them; Gemini's are its adapter's.
/// Codex has no folder of commands any more.
fn shelves_in_home() -> Vec<Shelf> {
    let mut shelves = shelves_of_claude();
    shelves.push(skills(CODEX, &[".codex", "skills"]));
    // Named in the program; asking it did not reach a made-up home folder.
    shelves.push(skills(CODEX, SHARED));
    shelves.extend(SKILLS_IN_HOME.iter().map(|folder| skills(GEMINI, folder)));
    shelves
}

fn shelves_in_project() -> Vec<Shelf> {
    let mut shelves = shelves_of_claude();
    shelves.push(skills(CODEX, &[".codex", "skills"]));
    shelves.extend(SKILLS_IN_PROJECT.iter().map(|&folder| {
        let agents = if folder == SHARED {
            CODEX_AND_GEMINI
        } else {
            GEMINI
        };
        skills(agents, folder)
    }));
    shelves
}

fn shelves_of_claude() -> Vec<Shelf> {
    let commands = Shelf {
        agents: CLAUDE,
        kind: LibraryKind::Command,
        own: false,
        folder: &[".claude", "commands"],
    };
    vec![commands, skills(CLAUDE, &[".claude", "skills"])]
}

const fn skills(agents: &'static [AgentKind], folder: &'static [&'static str]) -> Shelf {
    Shelf {
        agents,
        kind: LibraryKind::Skill,
        own: false,
        folder,
    }
}

/// Where the program of `agent` looks for skills below a project or the home.
pub(super) fn skill_folders(agent: AgentKind, in_project: bool) -> Vec<&'static [&'static str]> {
    let shelves = if in_project {
        shelves_in_project()
    } else {
        shelves_in_home()
    };
    shelves
        .into_iter()
        .filter(|shelf| shelf.kind == LibraryKind::Skill && shelf.agents.contains(&agent))
        .map(|shelf| shelf.folder)
        .collect()
}

/// Phoenix's own skills, for the agents.
pub(super) fn own_entries(folder: &Path) -> Vec<LibraryEntry> {
    let key = RandomState::new();
    let mut look = Look::new(&key);
    if let Ok(root) = true_path(folder) {
        look.at_shelf(&OWN, &root, None);
    }
    look.listing.entries
}

/// The listing, and the place each of its ids stands for.
pub(super) fn look_through(
    home: Option<&Path>,
    own: Option<&OwnSkills>,
    projects: &[PathBuf],
    key: &RandomState,
) -> (LibraryListing, HashMap<String, Place>) {
    let mut look = Look::new(key);
    if let Some(own) = own {
        look.listing.ready = own.ready();
        if let Ok(root) = true_path(own.folder()) {
            look.at_shelf(&OWN, &root, None);
        }
    }
    let home = home.and_then(|home| true_path(home).ok());
    if let Some(home) = &home {
        for shelf in &shelves_in_home() {
            look.at_shelf(shelf, home, None);
        }
    }
    let mut seen: Vec<PathBuf> = home.into_iter().collect();
    let mut projects_seen = 0;
    for project in projects {
        // One that was moved or deleted has nothing to show.
        let Some(root) = true_path(project).ok().filter(|root| !seen.contains(root)) else {
            continue;
        };
        if projects_seen == MAX_PROJECTS {
            look.listing.shortened = true;
            break;
        }
        projects_seen += 1;
        for shelf in &shelves_in_project() {
            look.at_shelf(shelf, &root, Some(&shown_path(&root)));
        }
        seen.push(root);
    }
    (look.listing, look.places)
}

struct Look<'a> {
    key: &'a RandomState,
    listing: LibraryListing,
    places: HashMap<String, Place>,
    looked_at: usize,
    bytes_read: u64,
}

/// Whose files a folder holds.
#[derive(Clone, Copy)]
struct Owner<'a> {
    shelf: &'a Shelf,
    project: Option<&'a str>,
}

impl<'a> Look<'a> {
    fn new(key: &'a RandomState) -> Self {
        Self {
            key,
            listing: LibraryListing {
                folders: Vec::new(),
                entries: Vec::new(),
                ready: Vec::new(),
                shortened: false,
                looked_at_ms: now_ms(),
            },
            places: HashMap::new(),
            looked_at: 0,
            bytes_read: 0,
        }
    }

    fn at_shelf(&mut self, shelf: &Shelf, root: &Path, project: Option<&str>) {
        let place = Place::new(root, shelf.folder);
        let entries_before = self.listing.entries.len();
        let owner = Owner { shelf, project };
        let problem = match place.find() {
            Ok(Found::Folder(folder)) => match shelf.kind {
                LibraryKind::Command => self.commands(owner, &place, &folder, &[]),
                LibraryKind::Skill => self.skills(owner, &place, &folder),
            }
            .err()
            .map(|failure| problem_of(&failure)),
            Ok(Found::Nothing | Found::File(..)) => return,
            Err(problem) => Some(problem),
        };
        let entries = self.listing.entries.len() - entries_before;
        self.listing.folders.push(LibraryFolder {
            path: shown_path(&place.path()),
            agents: shelf.agents.to_vec(),
            kind: shelf.kind,
            own: shelf.own,
            entries: u32::try_from(entries).unwrap_or(u32::MAX),
            problem,
        });
    }

    /// Every Markdown file is a command. One in a folder is called
    /// `folder:name`, as Claude Code calls it.
    fn commands(
        &mut self,
        owner: Owner,
        place: &Place,
        folder: &Path,
        above: &[String],
    ) -> io::Result<()> {
        for (name, found) in self.names_in(folder)? {
            let place = place.below(name.clone());
            let name = name.to_string_lossy().into_owned();
            let called = |name: &str| [above, &[name.to_owned()]].concat().join(":");
            let stem = name.strip_suffix(COMMAND_ENDING);
            match found {
                Err(failure) => self.add(owner, &place, &called(&name), Err(problem_of(&failure))),
                Ok(found) if is_link(&found) => {
                    // Where it leads is not looked at, so only its name can
                    // tell whether it might be a command or a folder of them.
                    if stem.is_some() || !name.contains('.') {
                        let name = called(stem.unwrap_or(&name));
                        self.add(owner, &place, &name, Err(LibraryProblem::Link));
                    }
                }
                Ok(found) if found.is_dir() => {
                    let above = [above, std::slice::from_ref(&name)].concat();
                    if above.len() > MAX_DEPTH {
                        self.listing.shortened = true;
                    } else if let Err(failure) =
                        self.commands(owner, &place, &folder.join(&name), &above)
                    {
                        let problem = Err(problem_of(&failure));
                        self.add(owner, &place, &above.join(":"), problem);
                    }
                }
                Ok(found) if found.is_file() => {
                    if let Some(stem) = stem {
                        let name = if name.eq_ignore_ascii_case(SKILL_FILE) && !above.is_empty() {
                            above.join(":")
                        } else {
                            called(stem)
                        };
                        let about = self.about(&folder.join(place.last_name()), &found);
                        self.add(owner, &place, &name, about);
                    }
                }
                Ok(_) => {}
            }
        }
        Ok(())
    }

    /// Every folder with a `SKILL.md` is a skill, called by the folder.
    fn skills(&mut self, owner: Owner, place: &Place, folder: &Path) -> io::Result<()> {
        for (folder_name, found) in self.names_in(folder)? {
            let name = folder_name.to_string_lossy().into_owned();
            let place = place.below(folder_name).below(SKILL_FILE);
            let is_link_or_folder = found
                .as_ref()
                .map_or(true, |found| is_link(found) || found.is_dir());
            // One that begins with a dot is still being written.
            if !is_link_or_folder || (owner.shelf.own && name.starts_with('.')) {
                continue;
            }
            match place.find() {
                Ok(Found::File(file, found)) => {
                    let about = self.about(&file, &found);
                    self.add(owner, &place, &name, about);
                }
                Ok(Found::Nothing | Found::Folder(_)) => {}
                Err(problem) => self.add(owner, &place, &name, Err(problem)),
            }
        }
        Ok(())
    }

    /// What a folder holds, in the order of the names.
    fn names_in(&mut self, folder: &Path) -> io::Result<Vec<(OsString, io::Result<Metadata>)>> {
        let mut names = Vec::new();
        for entry in fs::read_dir(folder)? {
            if self.looked_at == MAX_LOOKED_AT {
                self.listing.shortened = true;
                break;
            }
            self.looked_at += 1;
            let entry = entry?;
            names.push((entry.file_name(), entry.metadata()));
        }
        names.sort_by_cached_key(|(name, _)| {
            let name = name.to_string_lossy().into_owned();
            (name.to_lowercase(), name)
        });
        Ok(names)
    }

    fn add(
        &mut self,
        owner: Owner,
        place: &Place,
        name: &str,
        about: Result<String, LibraryProblem>,
    ) {
        if self.listing.entries.len() == MAX_ENTRIES {
            self.listing.shortened = true;
            return;
        }
        let path = place.path();
        let id = format!("{:016x}", self.key.hash_one(&path));
        let problem = about.as_ref().err().copied();
        self.listing.entries.push(LibraryEntry {
            id: id.clone(),
            kind: owner.shelf.kind,
            agents: owner.shelf.agents.to_vec(),
            own: owner.shelf.own,
            project: owner.project.map(str::to_owned),
            name: shown(name, LONGEST_NAME),
            description: shown(&about.unwrap_or_default(), LONGEST_DESCRIPTION),
            path: shown_path(&path),
            problem,
        });
        self.places.insert(id, place.clone());
    }

    /// What the file says about itself, as it stands there.
    fn about(&mut self, file: &Path, found: &Metadata) -> Result<String, LibraryProblem> {
        if found.len() > FILE_LIMIT {
            return Err(LibraryProblem::TooLarge);
        }
        if self.bytes_read + HEAD_LIMIT > MAX_BYTES_READ {
            self.listing.shortened = true;
            return Ok(String::new());
        }
        let mut head = Vec::new();
        File::open(file)
            .and_then(|file| file.take(HEAD_LIMIT).read_to_end(&mut head))
            .map_err(|failure| problem_of(&failure))?;
        self.bytes_read += head.len() as u64;
        // The limit may have cut a character in two.
        if let Err(cut) = std::str::from_utf8(&head)
            && cut.error_len().is_none()
            && head.len() as u64 == HEAD_LIMIT
        {
            head.truncate(cut.valid_up_to());
        }
        decoded(&head)
            .map(description)
            .ok_or(LibraryProblem::NotText)
    }
}

/// The `description` of the front matter or, without one, the first line.
fn description(text: &str) -> String {
    let is_fence = |line: &str| line.trim_end() == FRONT_MATTER;
    let mut lines = text.trim_start_matches('\u{feff}').lines().peekable();
    if lines.next_if(|line| is_fence(line)).is_some() {
        let fields: Vec<&str> = lines.by_ref().take_while(|line| !is_fence(line)).collect();
        if let Some(described) = field(&fields, "description") {
            return described;
        }
    }
    lines
        .map(|line| line.trim_start_matches('#').trim())
        .find(|line| !line.is_empty())
        .unwrap_or_default()
        .to_owned()
}

/// The value of a field, with the indented lines that go on with it. Only
/// what these files use of YAML is read; the rest is shown as it stands.
fn field(lines: &[&str], name: &str) -> Option<String> {
    let at = lines.iter().position(|line| {
        line.strip_prefix(name)
            .is_some_and(|rest| rest.starts_with(':'))
    })?;
    let first = lines[at][name.len() + 1..].trim();
    // `>` and `|`, with or without a sign, say that the text follows.
    let first = if first.starts_with(['>', '|']) {
        ""
    } else {
        first
    };
    let more = lines[at + 1..]
        .iter()
        .take_while(|line| line.starts_with([' ', '\t']) || line.trim().is_empty())
        .map(|line| line.trim());
    let value = std::iter::once(first)
        .chain(more)
        .collect::<Vec<_>>()
        .join(" ");
    let value = value.trim();
    let unquoted = ['"', '\'']
        .into_iter()
        .find_map(|quote| value.strip_prefix(quote)?.strip_suffix(quote));
    let value = unquoted.unwrap_or(value);
    (!value.is_empty()).then(|| value.to_owned())
}

/// What a skill's text says about itself, as a list shows it.
pub(super) fn described(text: &str) -> String {
    shown(&description(text), LONGEST_DESCRIPTION)
}

pub(super) fn shown_line(text: &str, longest: usize) -> String {
    shown(text, longest)
}

/// Someone else's words, fit for one line of a list.
fn shown(text: &str, longest: usize) -> String {
    let text = single_spaced(text);
    let text = revealed(&text).unwrap_or(text);
    let text = mask_secrets(&text);
    match text.char_indices().nth(longest) {
        Some((end, _)) => format!("{}…", &text[..end]),
        None => text.into_owned(),
    }
}

fn shown_path(path: &Path) -> String {
    let path = path.display().to_string();
    revealed(&path).unwrap_or(path)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_file_is_described_by_its_front_matter_or_its_first_line() {
        for (text, expected) in [
            (
                "---\nname: x\ndescription: Kural yazar\n---\nGövde",
                "Kural yazar",
            ),
            (
                "\u{feff}---\r\ndescription: \"Tırnaklı: metin\"\r\n---\r\n",
                "Tırnaklı: metin",
            ),
            (
                "---\ndescription: >-\n  iki\n  satır\nname: x\n---\n",
                "iki satır",
            ),
            ("---\ndescription: başlar\n  sürer\n---\n", "başlar sürer"),
            ("---\ndescriptions: değil\n---\n\n# Başlık\nmetin", "Başlık"),
            ("---\ndescription:\n---\nGövde", "Gövde"),
            ("\n\n## Sürüm notu yaz\n", "Sürüm notu yaz"),
            // Nobody closed it.
            ("---\nname: x\n", ""),
            ("---", ""),
            ("", ""),
        ] {
            assert_eq!(description(text), expected, "{text:?}");
        }
    }

    #[test]
    fn a_name_or_description_is_one_short_line_without_secrets_or_hidden_letters() {
        assert_eq!(shown("a\n\n b\t c", 80), "a b c");
        assert_eq!(shown("a\u{202e}b", 80), "a<U+202E>b");
        assert_eq!(shown(&"ş".repeat(90), 80), format!("{}…", "ş".repeat(80)));
        let key = format!("ghp_{}", "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789");
        assert!(!shown(&format!("anahtar {key}"), 240).contains("AbCdEf"));
    }
}
