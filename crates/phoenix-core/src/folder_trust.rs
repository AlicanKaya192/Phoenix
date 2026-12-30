//! The folders the user trusts with the files an agent obeys as it starts.
//!
//! An agent that changes such a file is asked about, but one that lies in the
//! folder already would do its work before Phoenix hears of any call. So the
//! user says once that they trust the files as they are, and is asked again
//! when one of them changes or another one comes.

use crate::plugin::digest;
use crate::recorder::Recorder;
use crate::session::lock;
use crate::trigger::hex;
use phoenix_git::{is_link, look, repository_of, true_path};
use phoenix_protocol::UntrustedFolder;
use phoenix_store::StoreError;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::env;
use std::fs::{self, Metadata};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

/// The store's name for the folders and what they were trusted with.
pub(crate) const TRUSTED_FOLDERS: &str = "trusted_folders";

/// What the agents' programs read by themselves as they start. Each can name
/// a hook or a server, which is a command nobody is asked about.
const STARTUP_FILES: &[&str] = &[
    ".claude/settings.json",
    ".claude/settings.local.json",
    ".mcp.json",
    ".codex/config.toml",
    ".gemini/settings.json",
];
/// The folder or file at the root of a repository.
const GIT: &str = ".git";
/// Before what stands for a link, so that no plain file is taken for one.
const LINK: &str = "link";
/// Stands in place of a digest, and is as long as none.
const UNREADABLE: &str = "unreadable";
/// The project as the user works on it, as it was committed, and a few more.
const MOST_FINGERPRINTS: usize = 8;

/// Fingerprints by the folder they are for, the newest last.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
struct Known(Vec<KnownFolder>);

#[derive(Debug, Clone, Serialize, Deserialize)]
struct KnownFolder {
    folder: String,
    fingerprints: Vec<String>,
}

impl Known {
    fn has(&self, folder: &str, fingerprint: &str) -> bool {
        self.0
            .iter()
            .filter(|it| is_same_folder(&it.folder, folder))
            .any(|it| it.fingerprints.iter().any(|one| one == fingerprint))
    }

    fn add(&mut self, folder: &str, fingerprint: &str) {
        let at = self
            .0
            .iter()
            .position(|it| is_same_folder(&it.folder, folder));
        let at = at.unwrap_or_else(|| {
            self.0.push(KnownFolder {
                folder: folder.to_owned(),
                fingerprints: Vec::new(),
            });
            self.0.len() - 1
        });
        let fingerprints = &mut self.0[at].fingerprints;
        fingerprints.retain(|one| one != fingerprint);
        fingerprints.push(fingerprint.to_owned());
        let too_many = fingerprints.len().saturating_sub(MOST_FINGERPRINTS);
        fingerprints.drain(..too_many);
    }

    fn remove(&mut self, folder: &str) {
        self.0.retain(|it| !is_same_folder(&it.folder, folder));
    }
}

pub struct FolderTrust {
    recorder: Arc<Recorder>,
    kept: Mutex<Known>,
    /// What worktrees held when the user was asked about them, by project. A
    /// worktree nothing could start in is gone before the user answers.
    asked: Mutex<Known>,
    /// The files there are the user's own settings, and no project brings them.
    home: Option<PathBuf>,
}

/// Why a folder is not trusted now.
#[derive(Debug)]
pub enum TrustFault {
    /// It has other files than those the user saw.
    Changed(UntrustedFolder),
    /// It has no such file any more, or is gone.
    NothingThere,
    Store(StoreError),
}

impl From<StoreError> for TrustFault {
    fn from(error: StoreError) -> Self {
        Self::Store(error)
    }
}

impl FolderTrust {
    pub(crate) fn new(recorder: Arc<Recorder>) -> Self {
        Self::beside_home(recorder, env::home_dir().as_deref())
    }

    fn beside_home(recorder: Arc<Recorder>, home: Option<&Path>) -> Self {
        // What cannot be read back is asked about again.
        let kept = recorder
            .setting(TRUSTED_FOLDERS)
            .ok()
            .flatten()
            .and_then(|saved| serde_json::from_str(&saved).ok())
            .unwrap_or_default();
        Self {
            recorder,
            kept: Mutex::new(kept),
            asked: Mutex::default(),
            home: home.map(true_path_or_same),
        }
    }

    /// What the user has to trust before an agent is started in `folder`;
    /// `None` when nothing keeps it from starting. A worktree of Phoenix's is
    /// asked about in the name of its project.
    pub fn missing_for(&self, folder: &Path) -> Option<UntrustedFolder> {
        let here = self.look_at(folder);
        let project = repository_of(&here.folder);
        if here.files.is_empty() || self.is_trusted(project, &here) {
            return None;
        }
        if project == here.folder {
            return Some(here.told_as(project));
        }
        // It holds the project's own files, without those git leaves out.
        let whole = self.look_at(project);
        if whole.has_all_of(&here) && self.is_trusted(project, &whole) {
            return None;
        }
        let told = here.told_as(project);
        lock(&self.asked).add(&told.folder, &told.fingerprint);
        Some(told)
    }

    /// Trusts the files `fingerprint` stands for: those that are in `folder`
    /// now, or those of a worktree of it that the user was asked about.
    pub fn trust(&self, folder: &Path, fingerprint: &str) -> Result<(), TrustFault> {
        let here = self.look_at(folder);
        let name = here.folder.display().to_string();
        let is_there = !here.files.is_empty() && here.fingerprint() == fingerprint;
        if !is_there && !lock(&self.asked).has(&name, fingerprint) {
            return Err(if here.files.is_empty() {
                TrustFault::NothingThere
            } else {
                TrustFault::Changed(here.told_as(&here.folder))
            });
        }
        self.change(|kept| kept.add(&name, fingerprint))?;
        Ok(())
    }

    pub fn distrust(&self, folder: &str) -> Result<(), StoreError> {
        self.change(|kept| kept.remove(folder))
    }

    pub fn folders(&self) -> Vec<String> {
        let kept = lock(&self.kept);
        kept.0.iter().map(|it| it.folder.clone()).collect()
    }

    fn is_trusted(&self, folder: &Path, look: &Look) -> bool {
        lock(&self.kept).has(&folder.display().to_string(), &look.fingerprint())
    }

    fn look_at(&self, folder: &Path) -> Look {
        Look::at(folder, self.home.as_deref())
    }

    fn change(&self, change: impl FnOnce(&mut Known)) -> Result<(), StoreError> {
        let mut kept = lock(&self.kept);
        let mut now = kept.clone();
        change(&mut now);
        let saved = serde_json::to_string(&now).expect("paths and digests serialise");
        self.recorder.set_setting(TRUSTED_FOLDERS, &saved)?;
        *kept = now;
        Ok(())
    }
}

fn true_path_or_same(path: &Path) -> PathBuf {
    true_path(path).unwrap_or_else(|_| path.to_owned())
}

/// Windows takes a path in capitals for the same one as in small letters.
fn is_same_folder(one: &str, other: &str) -> bool {
    if cfg!(windows) {
        one.to_lowercase() == other.to_lowercase()
    } else {
        one == other
    }
}

fn is_same_path(one: &Path, other: &Path) -> bool {
    is_same_folder(&one.display().to_string(), &other.display().to_string())
}

/// The files that are there now, each by its path from the folder and with
/// what stands for its text.
struct Look {
    folder: PathBuf,
    files: Vec<(String, String)>,
}

impl Look {
    /// Looks in the folder and, inside a repository, in those above it up to
    /// its root: the programs read them there too. The `home` folder is
    /// passed over.
    fn at(folder: &Path, home: Option<&Path>) -> Self {
        let folder = true_path_or_same(folder);
        let to_the_root = folder.ancestors().position(|it| it.join(GIT).exists());
        let mut files = Vec::new();
        let mut way = String::new();
        for place in folder.ancestors().take(to_the_root.unwrap_or(0) + 1) {
            let is_home = home.is_some_and(|home| is_same_path(home, place));
            for file in STARTUP_FILES.iter().filter(|_| !is_home) {
                if let Some(text) = stands_for(&place.join(file)) {
                    files.push((format!("{way}{file}"), text));
                }
            }
            way.push_str("../");
        }
        Self { folder, files }
    }

    fn has_all_of(&self, other: &Self) -> bool {
        other.files.iter().all(|file| self.files.contains(file))
    }

    fn fingerprint(&self) -> String {
        let mut whole = Sha256::new();
        for (path, text) in &self.files {
            whole.update(path);
            whole.update([0]);
            whole.update(text);
            whole.update([0]);
        }
        hex(&whole.finalize())
    }

    /// What the user is asked, in the name of `folder`.
    fn told_as(&self, folder: &Path) -> UntrustedFolder {
        UntrustedFolder {
            folder: folder.display().to_string(),
            files: self.files.iter().map(|(path, _)| path.clone()).collect(),
            fingerprint: self.fingerprint(),
        }
    }
}

/// `None` where there is no such file.
fn stands_for(path: &Path) -> Option<String> {
    let found = match look(path) {
        Ok(found) => found?,
        Err(_) => return Some(UNREADABLE.to_owned()),
    };
    if is_link(&found) {
        return Some(link_stands_for(
            &fs::read_link(path).unwrap_or_default(),
            path,
        ));
    }
    if found.is_dir() {
        return None;
    }
    Some(text_of(&found, path))
}

/// The digest of a plain file. Anything else could keep whoever reads it.
fn text_of(found: &Metadata, path: &Path) -> String {
    let text = found.is_file().then(|| digest(path).ok()).flatten();
    text.unwrap_or_else(|| UNREADABLE.to_owned())
}

/// Where the link at `path` leads, and the text a program reads through it.
fn link_stands_for(target: &Path, path: &Path) -> String {
    let text =
        fs::metadata(path).map_or_else(|_| UNREADABLE.to_owned(), |behind| text_of(&behind, path));
    format!("{LINK} {text} {}", target.display())
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_store::{DatabaseKey, KEY_LEN, Store};

    const HOOK: &str = ".claude/settings.json";
    const SERVERS: &str = ".mcp.json";

    struct Bench {
        dir: PathBuf,
        project: PathBuf,
    }

    impl Bench {
        fn new(name: &str) -> Self {
            let root = std::env::temp_dir();
            let dir = phoenix_testkit::fresh_dir(&root.to_string_lossy(), &format!("guven-{name}"));
            // As `true_path` writes it, and as the window is told.
            let dir = true_path(&dir).expect("it is there");
            let project = dir.join("Proje");
            fs::create_dir_all(project.join(GIT)).expect("made");
            Self { dir, project }
        }

        fn opened(&self) -> FolderTrust {
            self.opened_beside(None)
        }

        fn opened_beside(&self, home: Option<&Path>) -> FolderTrust {
            let key = DatabaseKey::from_bytes(&[6; KEY_LEN]).expect("valid length");
            let store = Store::open(&self.dir.join("phoenix.db"), &key).expect("store opens");
            FolderTrust::beside_home(Arc::new(Recorder::new(store)), home)
        }

        /// A worktree of the project in Phoenix's pool.
        fn tree(&self, name: &str) -> PathBuf {
            let tree = self.project.join(".wt").join(name);
            write(&tree, GIT, "gitdir: baska");
            tree
        }
    }

    fn write(folder: &Path, file: &str, text: &str) {
        let path = folder.join(file);
        fs::create_dir_all(path.parent().expect("in a folder")).expect("made");
        fs::write(path, text).expect("written");
    }

    fn asked(trust: &FolderTrust, folder: &Path) -> UntrustedFolder {
        trust.missing_for(folder).expect("the user is asked")
    }

    fn say_yes(trust: &FolderTrust, folder: &Path) {
        let asked = asked(trust, folder);
        trust
            .trust(Path::new(&asked.folder), &asked.fingerprint)
            .expect("it is what the user saw");
    }

    #[test]
    fn folder_without_such_a_file_needs_no_trust() {
        let bench = Bench::new("yok");
        write(&bench.project, "CLAUDE.md", "kurallar");
        write(&bench.project, ".claude/skills/a/SKILL.md", "beceri");
        fs::create_dir_all(bench.project.join(".codex/config.toml")).expect("made");
        let trust = bench.opened();
        assert_eq!(trust.missing_for(&bench.project), None);
        assert_eq!(trust.missing_for(&bench.dir.join("olmayan")), None);
    }

    #[test]
    fn each_file_an_agent_obeys_as_it_starts_needs_the_users_trust() {
        for (at, file) in STARTUP_FILES.iter().enumerate() {
            let bench = Bench::new(&format!("dosya-{at}"));
            write(&bench.project, file, "{}");
            let asked = asked(&bench.opened(), &bench.project);
            assert_eq!(asked.files, [*file]);
            assert_eq!(asked.folder, bench.project.display().to_string());
        }
    }

    #[test]
    fn trust_holds_from_one_start_of_phoenix_to_the_next() {
        let bench = Bench::new("kalici");
        write(&bench.project, HOOK, "{}");
        say_yes(&bench.opened(), &bench.project);

        let trust = bench.opened();
        assert_eq!(trust.missing_for(&bench.project), None);
        assert_eq!(trust.folders(), [bench.project.display().to_string()]);
    }

    #[test]
    fn trust_ends_when_a_file_changes_comes_or_goes() {
        let bench = Bench::new("degisen");
        let trust = bench.opened();
        write(&bench.project, HOOK, "{}");
        say_yes(&trust, &bench.project);

        write(&bench.project, SERVERS, "{}");
        assert_eq!(asked(&trust, &bench.project).files, [HOOK, SERVERS]);
        say_yes(&trust, &bench.project);
        write(&bench.project, HOOK, "{ }");
        say_yes(&trust, &bench.project);
        assert_eq!(trust.folders().len(), 1, "it is told of once");

        fs::rename(bench.project.join(SERVERS), bench.project.join("eski.json")).expect("moved");
        assert_eq!(asked(&trust, &bench.project).files, [HOOK]);
    }

    #[test]
    fn yes_to_other_files_than_those_that_are_there_is_refused() {
        let bench = Bench::new("yanlis");
        let trust = bench.opened();
        write(&bench.project, HOOK, "{}");
        let seen = asked(&trust, &bench.project);
        write(&bench.project, HOOK, r#"{"hooks": {}}"#);

        let refused = trust.trust(&bench.project, &seen.fingerprint);
        let Err(TrustFault::Changed(now)) = refused else {
            panic!("expected a refusal, got {refused:?}");
        };
        assert_eq!(Some(now), trust.missing_for(&bench.project));
        assert!(trust.folders().is_empty());

        let gone = trust.trust(&bench.dir.join("olmayan"), &seen.fingerprint);
        assert!(matches!(gone, Err(TrustFault::NothingThere)));
    }

    #[test]
    fn files_above_the_folder_count_up_to_the_root_of_the_repository() {
        let bench = Bench::new("ust");
        let trust = bench.opened();
        let below = bench.project.join("paketler").join("bir");
        fs::create_dir_all(&below).expect("made");
        write(&bench.dir, HOOK, "{}");
        assert_eq!(trust.missing_for(&below), None, "it is above the root");

        write(&bench.project, SERVERS, "{}");
        write(&bench.project.join("paketler"), HOOK, "{}");
        let asked = asked(&trust, &below);
        assert_eq!(asked.files, ["../.claude/settings.json", "../../.mcp.json"]);
        assert_eq!(asked.folder, below.display().to_string());
    }

    #[test]
    fn outside_a_repository_only_the_folder_itself_counts() {
        let bench = Bench::new("deposuz");
        let trust = bench.opened();
        let below = bench.dir.join("klasor");
        fs::create_dir(&below).expect("made");
        write(&bench.dir, HOOK, "{}");
        assert_eq!(trust.missing_for(&below), None);
        assert!(trust.missing_for(&bench.dir).is_some());
    }

    #[test]
    fn trust_that_is_taken_back_is_asked_for_again() {
        let bench = Bench::new("geri");
        let trust = bench.opened();
        write(&bench.project, HOOK, "{}");
        say_yes(&trust, &bench.project);
        let folder = trust.folders().remove(0);
        trust.distrust(&folder).expect("it is kept");
        assert!(trust.missing_for(&bench.project).is_some());
        assert!(bench.opened().folders().is_empty());
    }

    #[cfg(windows)]
    #[test]
    fn folder_written_in_other_letters_is_the_same_one() {
        let bench = Bench::new("harf");
        let trust = bench.opened();
        write(&bench.project, HOOK, "{}");
        say_yes(&trust, &bench.project);
        let small = bench.project.display().to_string().to_ascii_lowercase();
        assert!(Path::new(&small).is_dir());
        assert_eq!(trust.missing_for(Path::new(&small)), None);
        trust.distrust(&small).expect("it is kept");
        assert!(trust.folders().is_empty());
    }

    /// `false` where the system lets nobody make a link without a right of its own.
    fn link(target: &Path, at: &Path) -> bool {
        #[cfg(unix)]
        let made = std::os::unix::fs::symlink(target, at);
        #[cfg(windows)]
        let made = std::os::windows::fs::symlink_file(target, at);
        made.is_ok()
    }

    #[test]
    fn link_is_another_one_once_its_target_or_what_is_there_changes() {
        let bench = Bench::new("bag");
        let trust = bench.opened();
        let real = bench.dir.join("ortak.json");
        fs::write(&real, "{}").expect("written");
        let at = bench.project.join(SERVERS);
        if !link(&real, &at) {
            return;
        }
        assert_eq!(asked(&trust, &bench.project).files, [SERVERS]);
        say_yes(&trust, &bench.project);

        fs::write(&real, "{ }").expect("written");
        say_yes(&trust, &bench.project);

        let other = bench.dir.join("baska.json");
        fs::write(&other, "{ }").expect("written");
        fs::rename(&at, bench.dir.join("eski")).expect("moved");
        assert!(link(&other, &at));
        assert!(trust.missing_for(&bench.project).is_some());
    }

    #[test]
    fn link_stands_for_where_it_leads_and_what_is_read_there() {
        let bench = Bench::new("bag-izi");
        let real = bench.dir.join("ortak.json");
        fs::write(&real, "{}").expect("written");
        let before = link_stands_for(Path::new("ortak.json"), &real);
        assert_eq!(link_stands_for(Path::new("ortak.json"), &real), before);
        assert_ne!(link_stands_for(Path::new("baska.json"), &real), before);

        fs::write(&real, "{ }").expect("written");
        assert_ne!(link_stands_for(Path::new("ortak.json"), &real), before);

        for unread in [bench.dir.join("olmayan"), bench.project.clone()] {
            let mark = link_stands_for(Path::new("yer"), &unread);
            assert!(mark.contains(UNREADABLE), "{mark}");
        }
    }

    #[test]
    fn files_of_the_home_folder_are_the_users_own() {
        let bench = Bench::new("ev");
        let home = &bench.project;
        let trust = bench.opened_beside(Some(home));
        let between = home.join("kod");
        let below = between.join("oyun");
        fs::create_dir_all(&below).expect("made");
        write(home, HOOK, "{}");
        write(home, ".codex/config.toml", "a = 1");
        assert_eq!(trust.missing_for(&below), None);
        assert_eq!(trust.missing_for(home), None);

        write(&between, SERVERS, "{}");
        assert_eq!(asked(&trust, &below).files, ["../.mcp.json"]);
        let elsewhere = bench.opened_beside(Some(&bench.dir));
        assert!(elsewhere.missing_for(home).is_some(), "it is no home now");
    }

    #[test]
    fn worktree_is_trusted_with_the_files_its_project_is_trusted_with() {
        let bench = Bench::new("agac");
        let trust = bench.opened();
        let tree = bench.tree("is");
        write(&bench.project, HOOK, "{}");
        write(&tree, HOOK, "{}");
        // Git leaves it out of the worktree.
        write(&bench.project, ".claude/settings.local.json", "{}");

        say_yes(&trust, &bench.project);
        assert_eq!(trust.missing_for(&tree), None);
    }

    #[test]
    fn worktree_with_other_files_is_asked_about_and_trusted_in_its_projects_name() {
        let bench = Bench::new("agac-baska");
        let trust = bench.opened();
        write(&bench.project, HOOK, "{ }");
        say_yes(&trust, &bench.project);

        let tree = bench.tree("bir");
        write(&tree, HOOK, "{}");
        write(&tree, SERVERS, "{}");
        let seen = asked(&trust, &tree);
        assert_eq!(seen.folder, bench.project.display().to_string());
        assert_eq!(seen.files, [HOOK, SERVERS]);

        // Nothing started in it, so it is gone by the time of the yes.
        fs::rename(&tree, bench.dir.join("giden")).expect("moved");
        trust
            .trust(&bench.project, &seen.fingerprint)
            .expect("the user saw it");
        let next = bench.tree("iki");
        write(&next, HOOK, "{}");
        write(&next, SERVERS, "{}");
        assert_eq!(trust.missing_for(&next), None);
        assert_eq!(trust.missing_for(&bench.project), None, "it stays trusted");
        assert_eq!(trust.folders().len(), 1);

        trust.distrust(&seen.folder).expect("it is kept");
        assert!(trust.missing_for(&next).is_some());
        assert!(trust.missing_for(&bench.project).is_some());
    }

    #[test]
    fn fingerprint_nobody_was_asked_about_is_refused() {
        let bench = Bench::new("sorulmayan");
        write(&bench.project, HOOK, "{ }");
        let tree = bench.tree("bir");
        write(&tree, HOOK, "{}");
        let seen = asked(&bench.opened(), &tree);

        // It was asked before Phoenix was started again.
        let refused = bench.opened().trust(&bench.project, &seen.fingerprint);
        assert!(matches!(refused, Err(TrustFault::Changed(_))));
        assert!(bench.opened().folders().is_empty());
    }

    #[test]
    fn folder_outside_the_pool_gains_nothing_from_the_trust_in_another() {
        let bench = Bench::new("disarida");
        let trust = bench.opened();
        write(&bench.project, HOOK, "{}");
        say_yes(&trust, &bench.project);
        let copy = bench.dir.join("kopya");
        let below = bench.project.join("alt");
        for folder in [&copy, &below] {
            write(folder, GIT, "gitdir: baska");
            write(folder, HOOK, "{}");
            let asked = asked(&trust, folder);
            assert_eq!(asked.folder, folder.display().to_string());
        }
    }

    #[test]
    fn only_the_newest_answers_for_a_folder_are_kept() {
        let bench = Bench::new("cok");
        let trust = bench.opened();
        for number in 0..=MOST_FINGERPRINTS {
            write(&bench.project, HOOK, &number.to_string());
            say_yes(&trust, &bench.project);
        }
        write(&bench.project, HOOK, "1");
        assert_eq!(trust.missing_for(&bench.project), None);
        write(&bench.project, HOOK, "0");
        assert!(trust.missing_for(&bench.project).is_some());
    }
}
