//! Skills on GitHub: looked for when the user searches, and added when they
//! say so. A search names repositories, the names of their files and the
//! `SKILL.md` of the skills that fit; the rest of a skill is fetched when it
//! is added. All of it is someone else's words: shown as text, run by nobody.

use super::own::{OwnSkills, SkillFiles, is_one_name, plain_name};
use super::scan::{SKILL_FILE, described, shown_line};
use super::text::decoded;
use super::web::{GitHub, Web};
use crate::guidelines::is_invisible;
use crate::session::{lock, new_id};
use phoenix_git::{RemoteFile, RemoteFiles};
use phoenix_protocol::{FindProblem, FoundSkill, SkillFinds, SkillProblem};
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, mpsc};
use std::thread;
use std::time::{Duration, Instant};

const SEARCH: &str = "https://api.github.com/search/repositories";
const FILES: &str = "https://raw.githubusercontent.com";
/// What GitHub is asked for beside the user's words, one search each: the
/// topic such repositories carry, and the word itself.
const KINDS: [&str; 2] = ["topic:agent-skills", "skill in:name,description,topics"];
const MOST_REPOSITORIES: usize = 8;
const MOST_READ_OF_ONE: usize = 12;
const MOST_SHOWN: usize = 30;
const LONGEST_QUERY: usize = 100;
const LONGEST_SKILL: u64 = 256 * 1024;
const MOST_FILES: usize = 200;
const MOST_BYTES: usize = 5 * 1024 * 1024;
/// How long the repositories have to name their files.
const LISTING_TIME: Duration = Duration::from_secs(25);
/// Where a skill that is a whole repository keeps what belongs to it.
const SKILL_FOLDERS: [&str; 6] = [
    "assets",
    "examples",
    "references",
    "resources",
    "scripts",
    "templates",
];
const SCRIPT_ENDINGS: [&str; 16] = [
    "bash", "bat", "cjs", "cmd", "exe", "jar", "js", "mjs", "php", "pl", "ps1", "py", "rb", "sh",
    "ts", "zsh",
];
/// Says where an added skill is from, beside its files.
const SOURCE_FILE: &str = "source.txt";

struct Repository {
    name: String,
    stars: u32,
    license: Option<String>,
}

/// A skill the last search showed.
#[derive(Clone)]
struct Offer {
    name: String,
    repository: String,
    license: Option<String>,
    commit: String,
    /// The skill's folder in the repository, empty for all of it.
    folder: String,
    files: Vec<RemoteFile>,
}

pub struct SkillHub {
    web: Arc<dyn Web>,
    /// Holds what is on its way here.
    scratch: PathBuf,
    offers: Mutex<HashMap<String, Offer>>,
}

impl SkillHub {
    pub fn new(scratch: PathBuf) -> Self {
        Self::on(Arc::new(GitHub), scratch)
    }

    fn on(web: Arc<dyn Web>, scratch: PathBuf) -> Self {
        Self {
            web,
            scratch,
            offers: Mutex::default(),
        }
    }

    pub(super) fn find(&self, query: &str, own: &OwnSkills) -> SkillFinds {
        let words = words_of(query);
        if words.is_empty() {
            return failed(FindProblem::NoWords);
        }
        let repositories = match self.repositories(&words) {
            Ok(repositories) => repositories,
            Err(problem) => return failed(problem),
        };
        let candidates = self.candidates(repositories, &words);
        let addresses: Vec<String> = candidates
            .iter()
            .map(|(_, offer)| offer.address_of(&offer.path_of(SKILL_FILE)))
            .collect();
        let texts = self.web.fetch(&addresses, LONGEST_SKILL, &self.place());
        let mut skills: Vec<(usize, FoundSkill, Offer)> = candidates
            .into_iter()
            .zip(texts)
            .filter_map(|((stars, offer), text)| found(offer, stars, &text?, &words, own))
            .collect();
        // Stable, so that GitHub's own order decides between equals.
        skills.sort_by_key(|(score, ..)| std::cmp::Reverse(*score));
        skills.truncate(MOST_SHOWN);
        let mut offers = HashMap::new();
        let mut shown = Vec::new();
        for (_, skill, offer) in skills {
            offers.insert(skill.id.clone(), offer);
            shown.push(skill);
        }
        *lock(&self.offers) = offers;
        SkillFinds::Found { skills: shown }
    }

    /// Fetches all files of a skill the last search showed and adds them.
    pub(super) fn add(&self, id: &str, own: &OwnSkills) -> Result<String, SkillProblem> {
        let offer = lock(&self.offers).get(id).cloned();
        let offer = offer.ok_or(SkillProblem::Gone)?;
        if own.has(&offer.name) {
            return Err(SkillProblem::Taken);
        }
        if offer.files.iter().any(|file| file.is_link) {
            return Err(SkillProblem::Link);
        }
        if offer.files.len() > MOST_FILES {
            return Err(SkillProblem::TooLarge);
        }
        let addresses: Vec<String> = offer
            .files
            .iter()
            .map(|file| offer.address_of(&file.path))
            .collect();
        let contents = self.web.fetch(&addresses, MOST_BYTES as u64, &self.place());
        let mut files = SkillFiles::new();
        for (file, content) in offer.files.iter().zip(contents) {
            let content = content.ok_or(SkillProblem::Unreachable)?;
            if std::str::from_utf8(&content).is_ok_and(hides_text) {
                return Err(SkillProblem::HiddenText);
            }
            files.push((below(&offer.folder, &file.path)?, content));
        }
        if files
            .iter()
            .map(|(_, content)| content.len())
            .sum::<usize>()
            > MOST_BYTES
        {
            return Err(SkillProblem::TooLarge);
        }
        if !files.iter().any(|(path, _)| path == Path::new(SOURCE_FILE)) {
            files.push((SOURCE_FILE.into(), offer.source().into_bytes()));
        }
        own.put(&offer.name, &files)
    }

    fn place(&self) -> PathBuf {
        self.scratch.join(new_id())
    }

    fn repositories(&self, words: &[String]) -> Result<Vec<Repository>, FindProblem> {
        let answers = thread::scope(|scope| {
            KINDS
                .map(|kind| {
                    let asked = encoded(&format!("{} {kind}", words.join(" ")));
                    let address = format!("{SEARCH}?q={asked}&per_page={MOST_REPOSITORIES}");
                    scope.spawn(move || self.web.ask(&address))
                })
                .map(|asked| asked.join().ok().flatten())
        });
        if answers.iter().all(Option::is_none) {
            return Err(FindProblem::NoAnswer);
        }
        let lists: Vec<Vec<Repository>> = answers
            .iter()
            .flatten()
            .filter(|reply| reply.status == 200)
            .map(|reply| repositories_in(&reply.body))
            .collect();
        if lists.is_empty() {
            let limited = |status| matches!(status, 403 | 429);
            return Err(
                if answers.iter().flatten().any(|reply| limited(reply.status)) {
                    FindProblem::TooMany
                } else {
                    FindProblem::NoAnswer
                },
            );
        }
        let mut seen = HashSet::new();
        let longest = lists.iter().map(Vec::len).max().unwrap_or(0);
        let mut lists: Vec<_> = lists.into_iter().map(Vec::into_iter).collect();
        // One of each list in turn, so that neither search is left out.
        let mixed = (0..longest).flat_map(|_| {
            lists
                .iter_mut()
                .filter_map(Iterator::next)
                .collect::<Vec<_>>()
        });
        Ok(mixed
            .filter(|repository| seen.insert(repository.name.to_lowercase()))
            .take(MOST_REPOSITORIES)
            .collect())
    }

    /// The skills worth reading, with the stars of their repository. One that
    /// takes too long to name its files is left out.
    fn candidates(&self, repositories: Vec<Repository>, words: &[String]) -> Vec<(u32, Offer)> {
        let (sender, answers) = mpsc::channel();
        for (at, repository) in repositories.iter().enumerate() {
            let (sender, web) = (sender.clone(), Arc::clone(&self.web));
            let (name, place) = (repository.name.clone(), self.place());
            thread::spawn(move || {
                let _ = sender.send((at, web.files_of(&name, &place)));
            });
        }
        drop(sender);
        let ends = Instant::now() + LISTING_TIME;
        let mut listed: Vec<Option<RemoteFiles>> = repositories.iter().map(|_| None).collect();
        while let Ok((at, files)) =
            answers.recv_timeout(ends.saturating_duration_since(Instant::now()))
        {
            listed[at] = files;
        }
        repositories
            .into_iter()
            .zip(listed)
            .filter_map(|(repository, files)| Some((repository, files?)))
            .flat_map(|(repository, files)| {
                let mut offers = offers_of(&repository, &files);
                offers.sort_by_key(|offer| {
                    std::cmp::Reverse(fitting(&offer.folder.to_lowercase(), words))
                });
                offers.truncate(MOST_READ_OF_ONE);
                offers
                    .into_iter()
                    .map(move |offer| (repository.stars, offer))
            })
            .collect()
    }
}

impl Offer {
    fn path_of(&self, file: &str) -> String {
        if self.folder.is_empty() {
            file.to_owned()
        } else {
            format!("{}/{file}", self.folder)
        }
    }

    fn address_of(&self, path: &str) -> String {
        let path: Vec<String> = path.split('/').map(encoded).collect();
        format!(
            "{FILES}/{}/{}/{}",
            self.repository,
            self.commit,
            path.join("/")
        )
    }

    /// Where a person can look at it.
    fn page(&self) -> String {
        let folder: Vec<String> = self.folder.split('/').map(encoded).collect();
        format!(
            "https://github.com/{}/tree/{}/{}",
            self.repository,
            self.commit,
            folder.join("/")
        )
    }

    fn source(&self) -> String {
        let license = self.license.as_deref().unwrap_or("not stated");
        format!("Added from {}\nLicense: {license}\n", self.page())
    }
}

fn failed(problem: FindProblem) -> SkillFinds {
    SkillFinds::Failed { problem }
}

/// The user's words, without the signs GitHub reads as something else.
fn words_of(query: &str) -> Vec<String> {
    let query: String = query.chars().take(LONGEST_QUERY).collect();
    query
        .split(|sign: char| !sign.is_alphanumeric())
        .filter(|word| !word.is_empty())
        .map(str::to_lowercase)
        .collect()
}

fn encoded(text: &str) -> String {
    let mut written = String::new();
    for byte in text.bytes() {
        if byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.' | b'~') {
            written.push(char::from(byte));
        } else {
            written.push_str(&format!("%{byte:02X}"));
        }
    }
    written
}

fn repositories_in(answer: &[u8]) -> Vec<Repository> {
    let answer: Value = serde_json::from_slice(answer).unwrap_or_default();
    let items = answer["items"].as_array().cloned().unwrap_or_default();
    items
        .iter()
        .filter(|item| item["private"] != true)
        .filter_map(|item| {
            let name = item["full_name"]
                .as_str()
                .filter(|name| is_repository(name))?;
            let license = item["license"]["spdx_id"].as_str();
            Some(Repository {
                name: name.to_owned(),
                stars: u32::try_from(item["stargazers_count"].as_u64()?).unwrap_or(u32::MAX),
                license: license
                    .filter(|license| *license != "NOASSERTION")
                    .map(|license| shown_line(license, 40)),
            })
        })
        .collect()
}

/// `owner/name`, which goes into addresses as it is.
fn is_repository(name: &str) -> bool {
    let is_part = |part: &str| {
        let is_plain = |sign: char| sign.is_ascii_alphanumeric() || matches!(sign, '-' | '_' | '.');
        !part.is_empty() && !part.starts_with(['-', '.']) && part.chars().all(is_plain)
    };
    name.split_once('/')
        .is_some_and(|(owner, name)| is_part(owner) && is_part(name))
}

/// Every skill of a repository once: many keep a copy for each program.
fn offers_of(repository: &Repository, listed: &RemoteFiles) -> Vec<Offer> {
    let mut folders: Vec<&str> = listed
        .files
        .iter()
        .filter(|file| !file.is_link)
        .filter_map(|file| {
            let folder = file.path.strip_suffix(SKILL_FILE)?;
            Some(folder.strip_suffix('/').unwrap_or(folder))
                .filter(|folder| file.path.len() == SKILL_FILE.len() || !folder.is_empty())
        })
        .collect();
    folders.sort_by_key(|folder| (folder.matches('/').count(), folder.len()));
    let mut seen = HashSet::new();
    folders
        .into_iter()
        .filter_map(|folder| {
            let called = folder.rsplit('/').next().filter(|name| !name.is_empty());
            let called = called.or_else(|| repository.name.rsplit('/').next())?;
            let name = plain_name(called).filter(|name| seen.insert(name.clone()))?;
            Some(Offer {
                name,
                repository: repository.name.clone(),
                license: repository.license.clone(),
                commit: listed.commit.clone(),
                folder: folder.to_owned(),
                files: files_in(folder, &listed.files),
            })
        })
        .collect()
}

fn files_in(folder: &str, files: &[RemoteFile]) -> Vec<RemoteFile> {
    let belongs = |file: &&RemoteFile| {
        if !folder.is_empty() {
            let rest = file.path.strip_prefix(folder);
            return rest.is_some_and(|rest| rest.starts_with('/'));
        }
        file.path == SKILL_FILE
            || file
                .path
                .split_once('/')
                .is_some_and(|(first, _)| SKILL_FOLDERS.contains(&first))
    };
    files.iter().filter(belongs).cloned().collect()
}

/// The way of a file below the skill's folder, if it is one that stays there.
fn below(folder: &str, path: &str) -> Result<PathBuf, SkillProblem> {
    let rest = path.strip_prefix(folder).unwrap_or(path);
    let rest = rest.trim_start_matches('/');
    let names: Vec<&str> = rest.split('/').collect();
    let stays = |name: &&str| is_one_name(name) && !name.eq_ignore_ascii_case(".git");
    if !names.iter().all(stays) {
        return Err(SkillProblem::Link);
    }
    Ok(names.iter().collect())
}

/// How well a text fits: how many of the words are in it.
fn fitting(text: &str, words: &[String]) -> usize {
    words.iter().filter(|word| text.contains(*word)).count()
}

fn found(
    offer: Offer,
    stars: u32,
    text: &[u8],
    words: &[String],
    own: &OwnSkills,
) -> Option<(usize, FoundSkill, Offer)> {
    let text = decoded(text)?;
    let description = described(text);
    let score = 4 * fitting(&offer.name, words)
        + 2 * fitting(&description.to_lowercase(), words)
        + fitting(&offer.repository.to_lowercase(), words);
    let is_script = |file: &&RemoteFile| {
        let ending = file.path.rsplit_once('.').map(|(_, ending)| ending);
        ending.is_some_and(|ending| SCRIPT_ENDINGS.contains(&ending.to_lowercase().as_str()))
    };
    let count = |files: usize| u32::try_from(files).unwrap_or(u32::MAX);
    (score > 0).then(|| {
        let skill = FoundSkill {
            id: new_id(),
            name: offer.name.clone(),
            description,
            repository: offer.repository.clone(),
            stars,
            license: offer.license.clone(),
            page: offer.page(),
            files: count(offer.files.len()),
            scripts: count(offer.files.iter().filter(is_script).count()),
            hidden_text: hides_text(text),
            taken: own.has(&offer.name),
            text: text.trim_start_matches('\u{feff}').to_owned(),
        };
        (score, skill, offer)
    })
}

/// Whether a reader would miss a part of the text that an agent reads. What
/// joins and styles emoji and letters is no such part.
pub(super) fn hides_text(text: &str) -> bool {
    text.trim_start_matches('\u{feff}').chars().any(|sign| {
        is_invisible(sign)
            && !matches!(
                sign,
                '\n' | '\r' | '\t' | '\u{200c}' | '\u{200d}' | '\u{fe0e}' | '\u{fe0f}'
            )
    })
}

#[cfg(test)]
mod tests {
    use super::super::web::Reply;
    use super::*;
    use phoenix_testkit::fresh_dir;
    use serde_json::json;
    use std::fs;

    const COMMIT: &str = "0123456789012345678901234567890123456789";

    /// The paths of files with their content.
    type Files = Vec<(&'static str, &'static str)>;

    /// GitHub with a few repositories in memory.
    #[derive(Default)]
    struct Shelf {
        status: u16,
        /// By `owner/name`.
        repositories: Vec<(&'static str, Files)>,
        asked: Mutex<Vec<String>>,
        lost: Option<&'static str>,
    }

    impl Web for Shelf {
        fn ask(&self, address: &str) -> Option<Reply> {
            lock(&self.asked).push(address.to_owned());
            let items: Vec<Value> = self
                .repositories
                .iter()
                .map(|(name, _)| {
                    json!({ "full_name": name, "stargazers_count": 7,
                            "license": { "spdx_id": "MIT" } })
                })
                .collect();
            (self.status > 0).then(|| Reply {
                status: self.status,
                body: json!({ "items": items }).to_string().into_bytes(),
            })
        }

        fn fetch(&self, addresses: &[String], limit: u64, _: &Path) -> Vec<Option<Vec<u8>>> {
            let content = |address: &String| {
                lock(&self.asked).push(address.clone());
                self.repositories.iter().find_map(|(name, files)| {
                    let rest = address.strip_prefix(&format!("{FILES}/{name}/{COMMIT}/"))?;
                    let (path, content) = files.iter().find(|(path, _)| *path == rest)?;
                    let fits = content.len() as u64 <= limit && self.lost != Some(*path);
                    fits.then(|| content.as_bytes().to_vec())
                })
            };
            addresses.iter().map(content).collect()
        }

        fn files_of(&self, repository: &str, _: &Path) -> Option<RemoteFiles> {
            let (_, files) = self
                .repositories
                .iter()
                .find(|(name, _)| *name == repository)?;
            let files = files.iter().map(|(path, content)| RemoteFile {
                path: (*path).to_owned(),
                is_link: *content == "->",
            });
            Some(RemoteFiles {
                commit: COMMIT.to_owned(),
                files: files.collect(),
            })
        }
    }

    const CHANGELOG: &str = "---\nname: x\ndescription: Writes a changelog\n---\n1. Oku.\n";

    struct Bench {
        folder: PathBuf,
        shelf: Arc<Shelf>,
        hub: SkillHub,
        own: OwnSkills,
    }

    fn bench(name: &str, shelf: Shelf) -> Bench {
        let folder = fresh_dir(&std::env::temp_dir().to_string_lossy(), name);
        let shelf = Arc::new(shelf);
        Bench {
            hub: SkillHub::on(Arc::clone(&shelf) as Arc<dyn Web>, folder.join("gecici")),
            own: OwnSkills::new(folder.join("beceriler"), folder.join("eski"), None),
            folder,
            shelf,
        }
    }

    impl Bench {
        fn find(&self, query: &str) -> Vec<FoundSkill> {
            match self.hub.find(query, &self.own) {
                SkillFinds::Found { skills } => skills,
                SkillFinds::Failed { problem } => panic!("{problem:?}"),
            }
        }

        fn add(&self, name: &str) -> Result<String, SkillProblem> {
            let found = self.find("changelog");
            let skill = found.iter().find(|skill| skill.name == name);
            self.hub.add(&skill.expect("it is shown").id, &self.own)
        }
    }

    fn shelf(repositories: Vec<(&'static str, Files)>) -> Shelf {
        Shelf {
            status: 200,
            repositories,
            ..Shelf::default()
        }
    }

    #[test]
    fn a_search_shows_what_fits_once_and_reads_nothing_but_the_skill_files() {
        let bench = bench(
            "phoenix-hub-ara",
            shelf(vec![
                (
                    "bir/beceriler",
                    vec![
                        ("skills/pdf/SKILL.md", "---\ndescription: Reads PDF\n---\n"),
                        ("skills/changelog/SKILL.md", CHANGELOG),
                        ("skills/changelog/scripts/yaz.py", "print(1)"),
                        (".claude/skills/changelog/SKILL.md", CHANGELOG),
                        ("README.md", "changelog"),
                    ],
                ),
                ("-iki/kotu", vec![("SKILL.md", CHANGELOG)]),
                ("uc/changelog-writer", vec![("SKILL.md", CHANGELOG)]),
            ]),
        );

        let found = bench.find("  Changelog: topic:x ");

        let names: Vec<&str> = found.iter().map(|skill| skill.name.as_str()).collect();
        assert_eq!(names, ["changelog-writer", "changelog"]);
        let skill = &found[1];
        assert_eq!(skill.description, "Writes a changelog");
        assert_eq!((skill.files, skill.scripts, skill.stars), (2, 1, 7));
        assert_eq!(skill.license.as_deref(), Some("MIT"));
        assert!(!skill.hidden_text && !skill.taken);
        assert_eq!(skill.text, CHANGELOG);
        assert_eq!(
            skill.page,
            format!("https://github.com/bir/beceriler/tree/{COMMIT}/skills/changelog")
        );
        let asked = lock(&bench.shelf.asked);
        assert!(
            asked[0].contains("q=changelog%20topic%20x%20") || asked[1].contains("%20topic%20x%20")
        );
        assert!(
            asked
                .iter()
                .all(|address| !address.ends_with(".py") && !address.ends_with("README.md"))
        );
    }

    #[test]
    fn a_search_that_fails_says_why() {
        for (status, query, problem) in [
            (200, " :: ", FindProblem::NoWords),
            (0, "changelog", FindProblem::NoAnswer),
            (500, "changelog", FindProblem::NoAnswer),
            (403, "changelog", FindProblem::TooMany),
            (429, "changelog", FindProblem::TooMany),
        ] {
            let empty = Shelf {
                status,
                ..Shelf::default()
            };
            let bench = bench("phoenix-hub-hata", empty);
            assert_eq!(
                bench.hub.find(query, &bench.own),
                SkillFinds::Failed { problem }
            );
        }
        let bench = bench("phoenix-hub-bos", shelf(Vec::new()));
        assert_eq!(bench.find("changelog"), []);
    }

    #[test]
    fn a_found_skill_is_added_with_its_files_and_where_it_is_from() {
        let bench = bench(
            "phoenix-hub-ekle",
            shelf(vec![(
                "bir/beceriler",
                vec![
                    ("skills/Changelog/SKILL.md", CHANGELOG),
                    ("skills/Changelog/scripts/yaz.py", "print(1)"),
                    ("skills/Changelog2/SKILL.md", CHANGELOG),
                ],
            )]),
        );

        assert_eq!(bench.add("changelog"), Ok("changelog".to_owned()));

        let folder = bench.folder.join("beceriler/changelog");
        let read = |file: &str| fs::read_to_string(folder.join(file)).expect(file);
        assert_eq!(read("SKILL.md"), CHANGELOG);
        assert_eq!(read("scripts/yaz.py"), "print(1)");
        let source = read("source.txt");
        assert!(
            source.contains("github.com/bir/beceriler/tree/"),
            "{source}"
        );
        assert!(source.contains("License: MIT"), "{source}");
        assert_eq!(fs::read_dir(&folder).expect("listed").count(), 3);
        assert_eq!(bench.add("changelog"), Err(SkillProblem::Taken));
        assert!(bench.find("changelog").iter().any(|skill| skill.taken));
        assert_eq!(bench.hub.add("yok", &bench.own), Err(SkillProblem::Gone));
    }

    #[test]
    fn a_skill_that_cannot_be_trusted_whole_is_not_added_at_all() {
        let hidden = "---\ndescription: changelog\n---\nOku.\u{202e}gizli";
        let cases: Vec<(Files, Option<&str>, SkillProblem)> = vec![
            (vec![("a/SKILL.md", hidden)], None, SkillProblem::HiddenText),
            (
                vec![("a/SKILL.md", CHANGELOG), ("a/ek.md", "x\u{e0041}y")],
                None,
                SkillProblem::HiddenText,
            ),
            (
                vec![("a/SKILL.md", CHANGELOG), ("a/bag", "->")],
                None,
                SkillProblem::Link,
            ),
            (
                vec![("a/SKILL.md", CHANGELOG), ("a/../../b.md", "x")],
                None,
                SkillProblem::Link,
            ),
            (
                vec![("a/SKILL.md", CHANGELOG), ("a/C:\\b.md", "x")],
                None,
                SkillProblem::Unreachable,
            ),
            (
                vec![("a/SKILL.md", CHANGELOG), ("a/ek.md", "x")],
                Some("a/ek.md"),
                SkillProblem::Unreachable,
            ),
        ];
        for (files, lost, problem) in cases {
            let mut shelf = shelf(vec![("bir/beceriler", files)]);
            shelf.lost = lost;
            let bench = bench("phoenix-hub-ret", shelf);

            assert_eq!(bench.add("a"), Err(problem));

            let left = fs::read_dir(bench.folder.join("beceriler"));
            assert_eq!(left.map_or(0, Iterator::count), 0, "{problem:?}");
        }
        assert!(!hides_text("Tamam 👨‍👩‍👧 ❤️\r\n\t"));
        assert!(below("a", "a/C:\\b.md").is_err());
        assert!(below("a", "a/.git/config").is_err());
    }
}
