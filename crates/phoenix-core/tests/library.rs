//! The user's commands and skills, on real folders made for each test.

use phoenix_core::{Library, OwnSkills};
use phoenix_protocol::{
    AgentKind, LibraryEntry, LibraryKind, LibraryListing, LibraryOpening, LibraryPreview,
    LibraryProblem, LibrarySave, SkillChange, SkillChanged, SkillProblem,
};
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::SystemTime;

const SKILL: &str = "---\nname: temiz-kod\ndescription: Kod yazarken uyulacak kurallar\n---\n1. Oku.\n2. Yaz.\n3. Dene.\n";

struct Bench {
    dir: PathBuf,
    home: PathBuf,
    project: PathBuf,
    copies: PathBuf,
    library: Library,
}

fn bench(name: &str) -> Bench {
    let dir = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("beceri-{name}"));
    let (home, project) = (dir.join("ev"), dir.join("odyssey"));
    for folder in [&home, &project] {
        fs::create_dir(folder).expect("the folder is made");
    }
    let copies = dir.join("veri").join("kopyalar");
    Bench {
        library: Library::new(Some(home.clone()), copies.clone()).with_own(Arc::new(
            OwnSkills::new(
                dir.join("beceriler"),
                dir.join("kaldirilanlar"),
                Some(home.clone()),
            ),
        )),
        dir,
        home,
        project,
        copies,
    }
}

fn put(root: &Path, path: &str, text: impl AsRef<[u8]>) -> PathBuf {
    let file = root.join(path);
    fs::create_dir_all(file.parent().expect("a folder")).expect("the folder is made");
    fs::write(&file, text).expect("the file is written");
    file
}

impl Bench {
    fn look(&self) -> LibraryListing {
        self.library.look(std::slice::from_ref(&self.project))
    }

    /// The one entry with this name.
    fn entry(&self, name: &str) -> LibraryEntry {
        let entries = self.look().entries;
        let mut named = entries.iter().filter(|entry| entry.name == name);
        let entry = named
            .next()
            .unwrap_or_else(|| panic!("no {name} in {entries:?}"));
        assert!(named.next().is_none(), "{name} is there twice");
        entry.clone()
    }

    fn opened(&self, id: &str) -> (String, String) {
        match self.library.open(id) {
            LibraryOpening::Opened { text, version, .. } => (text, version),
            LibraryOpening::Closed { problem } => panic!("closed: {problem:?}"),
        }
    }

    /// The fingerprint of a change the user looked at.
    fn shown(&self, id: &str, text: &str, version: &str) -> String {
        match self.library.preview(id, text, version) {
            LibraryPreview::Ready { fingerprint, .. } => fingerprint,
            other => panic!("nothing to look at: {other:?}"),
        }
    }

    fn change(&self, id: &str, text: &str) -> LibrarySave {
        let (_, version) = self.opened(id);
        let fingerprint = self.shown(id, text, &version);
        self.library.save(id, text, &version, &fingerprint)
    }

    fn copies(&self) -> Vec<PathBuf> {
        fs::read_dir(&self.copies)
            .map(|entries| entries.map(|entry| entry.expect("listed").path()).collect())
            .unwrap_or_default()
    }
}

/// Every file below `root` with its content and when it was last changed.
fn state(root: &Path) -> BTreeMap<PathBuf, (Vec<u8>, SystemTime)> {
    let mut files = BTreeMap::new();
    let mut open = vec![root.to_path_buf()];
    while let Some(folder) = open.pop() {
        for entry in fs::read_dir(folder).expect("listed") {
            let path = entry.expect("listed").path();
            if path.is_dir() {
                open.push(path);
            } else {
                let changed = fs::metadata(&path).and_then(|found| found.modified());
                let content = fs::read(&path).expect("read");
                files.insert(path, (content, changed.expect("a time")));
            }
        }
    }
    files
}

/// A folder that is really another one: a junction on Windows, which needs
/// no permission, a symbolic link elsewhere.
fn link_folder(target: &Path, link: &Path) {
    #[cfg(windows)]
    {
        let made = std::process::Command::new("cmd")
            .args(["/C", "mklink", "/J"])
            .args([link, target])
            .output()
            .expect("cmd runs");
        assert!(made.status.success(), "{made:?}");
    }
    #[cfg(unix)]
    std::os::unix::fs::symlink(target, link).expect("the link is made");
}

// Looking.

#[test]
fn the_known_folders_are_listed_with_whose_they_are() {
    let bench = bench("liste");
    put(
        &bench.home,
        ".claude/commands/yayinla.md",
        "Sürümü hazırla.",
    );
    put(&bench.home, ".claude/commands/git/ozet.md", "# Özet çıkar");
    put(&bench.home, ".claude/skills/temiz-kod/SKILL.md", SKILL);
    put(&bench.home, ".codex/skills/inceleme/SKILL.md", SKILL);
    put(&bench.home, ".gemini/config/skills/ozetle/SKILL.md", SKILL);
    put(&bench.project, ".claude/commands/yayinla.md", "Projenin.");
    put(&bench.project, ".claude/skills/temiz-kod/SKILL.md", SKILL);
    put(&bench.project, ".agents/skills/ortak/SKILL.md", SKILL);

    let listing = bench.look();

    let project = bench.project.display().to_string();
    let rows: Vec<_> = listing
        .entries
        .iter()
        .map(|entry| {
            (
                entry.name.as_str(),
                entry.kind,
                entry.agents.as_slice(),
                entry.project.as_deref(),
            )
        })
        .collect();
    let claude = [AgentKind::Claude].as_slice();
    let codex = [AgentKind::Codex].as_slice();
    let gemini = [AgentKind::Gemini].as_slice();
    // One folder, which both of them read.
    let both = [AgentKind::Codex, AgentKind::Gemini].as_slice();
    let (command, skill) = (LibraryKind::Command, LibraryKind::Skill);
    assert_eq!(
        rows,
        [
            ("git:ozet", command, claude, None),
            ("yayinla", command, claude, None),
            ("temiz-kod", skill, claude, None),
            ("inceleme", skill, codex, None),
            ("ozetle", skill, gemini, None),
            ("yayinla", command, claude, Some(project.as_str())),
            ("temiz-kod", skill, claude, Some(project.as_str())),
            ("ortak", skill, both, Some(project.as_str())),
        ]
    );
    let first = &listing.entries[0];
    assert_eq!(first.description, "Özet çıkar");
    assert_eq!(
        Path::new(&first.path),
        bench.home.join(".claude/commands/git/ozet.md")
    );
    assert_eq!(
        listing.entries[2].description,
        "Kod yazarken uyulacak kurallar"
    );
    let counts: Vec<u32> = listing
        .folders
        .iter()
        .map(|folder| folder.entries)
        .collect();
    assert_eq!(counts, [2, 1, 1, 1, 1, 1, 1]);
    assert!(!listing.shortened);
    assert!(listing.looked_at_ms > 0);
}

/// Where each CLI looked when it was asked for its skills.
#[test]
fn every_folder_of_skills_is_listed_with_who_reads_it() {
    use AgentKind::{Claude, Codex, Gemini};
    let bench = bench("raflar");
    let in_home: &[(&str, &[AgentKind])] = &[
        (".claude/skills", &[Claude]),
        (".codex/skills", &[Codex]),
        (".agents/skills", &[Codex]),
        (".gemini/config/skills", &[Gemini]),
        (".gemini/skills", &[Gemini]),
        (".gemini/antigravity-cli/skills", &[Gemini]),
    ];
    let in_project: &[(&str, &[AgentKind])] = &[
        (".claude/skills", &[Claude]),
        (".codex/skills", &[Codex]),
        (".agents/skills", &[Codex, Gemini]),
        (".agent/skills", &[Gemini]),
        ("_agents/skills", &[Gemini]),
        ("_agent/skills", &[Gemini]),
    ];
    let mut expected = Vec::new();
    for (root, folders) in [(&bench.home, in_home), (&bench.project, in_project)] {
        for (folder, agents) in folders {
            put(root, &format!("{folder}/a/SKILL.md"), SKILL);
            expected.push((root.join(folder), agents.to_vec()));
        }
    }

    let mut listed: Vec<_> = bench
        .look()
        .folders
        .into_iter()
        .map(|folder| (PathBuf::from(folder.path), folder.agents))
        .collect();

    listed.sort_by(|one, other| one.0.cmp(&other.0));
    expected.sort_by(|one, other| one.0.cmp(&other.0));
    assert_eq!(listed, expected);
}

#[test]
fn what_is_no_command_or_skill_is_left_out() {
    let bench = bench("baska");
    for path in [
        ".claude/commands/notlar.txt",
        ".claude/skills/README.md",
        ".claude/skills/bos/notlar.md",
        ".claude/agents/yazar.md",
        ".claude/settings.json",
        ".codex/prompts/eski.md",
        ".codex/config.toml",
        "commands/a.md",
    ] {
        put(&bench.home, path, "x");
    }
    put(&bench.project, ".gemini/skills/a/SKILL.md", SKILL);

    assert_eq!(bench.look().entries, []);
}

#[test]
fn looking_changes_nothing_and_needs_no_folder() {
    let bench = bench("salt-okur");
    let empty = bench.look();
    assert_eq!((empty.folders.len(), empty.entries.len()), (0, 0));

    put(&bench.home, ".claude/skills/temiz-kod/SKILL.md", SKILL);
    put(
        &bench.home,
        ".claude/skills/temiz-kod/scripts/olc.py",
        "open('iz', 'w')",
    );
    let before = state(&bench.dir);
    let id = bench.entry("temiz-kod").id;
    let (text, version) = bench.opened(&id);
    bench.shown(&id, &format!("{text}4. Bitir.\n"), &version);

    assert_eq!(state(&bench.dir), before);
}

#[test]
fn a_project_that_is_the_home_folder_or_named_twice_is_listed_once() {
    let bench = bench("bir-kez");
    put(&bench.home, ".claude/commands/a.md", "x");
    put(&bench.project, ".claude/commands/b.md", "x");
    let again = bench.project.join("alt").join("..");
    fs::create_dir(bench.project.join("alt")).expect("made");
    let gone = bench.dir.join("silinmis");

    let listing = bench
        .library
        .look(&[bench.home.clone(), bench.project.clone(), again, gone]);

    let names: Vec<&str> = listing.entries.iter().map(|e| e.name.as_str()).collect();
    assert_eq!(names, ["a", "b"]);
}

#[test]
fn what_a_file_says_is_shortened_and_its_secrets_are_hidden() {
    let bench = bench("veri");
    let key = format!("ghp_{}", "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789");
    put(
        &bench.home,
        ".claude/commands/a.md",
        format!("---\ndescription: {key} <img src=x> \u{202e}ters\n---\n"),
    );
    put(&bench.home, ".claude/commands/b.md", "uzun ".repeat(500));

    let entries = bench.look().entries;

    assert!(
        !entries[0].description.contains("AbCdEf"),
        "{}",
        entries[0].description
    );
    // It stays the text it is; the window draws it as text.
    assert!(entries[0].description.contains("<img src=x> <U+202E>ters"));
    assert_eq!(entries[1].description.chars().count(), 241);
}

#[test]
fn a_broken_file_keeps_its_row_and_says_why() {
    let bench = bench("bozuk");
    put(&bench.home, ".claude/commands/a.md", "sağlam");
    put(
        &bench.home,
        ".claude/commands/ikili.md",
        [0xff, 0xfe, 0x41, 0x00],
    );
    put(
        &bench.home,
        ".claude/commands/iri.md",
        "x".repeat(300 * 1024),
    );

    let problems: Vec<_> = bench
        .look()
        .entries
        .iter()
        .map(|entry| (entry.name.clone(), entry.problem))
        .collect();

    assert_eq!(
        problems,
        [
            ("a".to_owned(), None),
            ("ikili".to_owned(), Some(LibraryProblem::NotText)),
            ("iri".to_owned(), Some(LibraryProblem::TooLarge)),
        ]
    );
    for name in ["ikili", "iri"] {
        let id = bench.entry(name).id;
        assert!(matches!(
            bench.library.open(&id),
            LibraryOpening::Closed { .. }
        ));
    }
}

#[test]
fn a_long_first_part_that_ends_within_a_letter_is_still_text() {
    let bench = bench("yarim-harf");
    put(
        &bench.home,
        ".claude/commands/a.md",
        format!("a{}", "ş".repeat(20 * 1024)),
    );

    assert_eq!(bench.entry("a").problem, None);
}

#[test]
fn a_library_without_end_is_cut_and_says_so() {
    let bench = bench("sinir");
    for number in 0..510 {
        put(
            &bench.home,
            &format!(".claude/commands/k{number:03}.md"),
            "x",
        );
    }
    let many = bench.look();
    assert_eq!((many.entries.len(), many.shortened), (500, true));

    let deep = self::bench("derin");
    put(&deep.home, ".claude/commands/1/2/3/4/a.md", "x");
    let listing = deep.look();
    assert_eq!((listing.entries.len(), listing.shortened), (1, false));
    put(&deep.home, ".claude/commands/1/2/3/4/5/b.md", "x");
    let listing = deep.look();
    assert_eq!((listing.entries.len(), listing.shortened), (1, true));

    let wide = self::bench("genis");
    for number in 0..5_100 {
        let folder = format!(".claude/skills/{number}");
        fs::create_dir_all(wide.home.join(folder)).expect("made");
    }
    put(&wide.project, ".claude/commands/a.md", "x");
    assert!(wide.look().shortened);
}

#[test]
fn only_so_much_is_read_and_so_many_projects_are_looked_at() {
    let bench = bench("toplam");
    for number in 0..300 {
        let text = "x ".repeat(16 * 1024);
        put(
            &bench.home,
            &format!(".claude/commands/k{number:03}.md"),
            text,
        );
    }
    let listing = bench.look();
    assert!(listing.shortened);
    let described = listing.entries.iter().filter(|e| !e.description.is_empty());
    assert_eq!((listing.entries.len(), described.count()), (300, 256));

    let many = self::bench("cok-proje");
    let projects: Vec<PathBuf> = (0..31)
        .map(|number| {
            let project = many.dir.join(format!("proje {number}"));
            put(&project, ".claude/commands/a.md", "x");
            project
        })
        .collect();
    let listing = many.library.look(&projects);
    assert_eq!((listing.entries.len(), listing.shortened), (30, true));
}

#[test]
fn a_link_is_named_and_not_followed() {
    let bench = bench("bag");
    let outside = bench.dir.join("disarida");
    put(&outside, "SKILL.md", "gizli konu");
    put(&outside, "komut.md", "gizli konu");
    put(&bench.home, ".claude/skills/temiz-kod/SKILL.md", SKILL);
    put(&bench.home, ".claude/commands/a.md", "x");
    link_folder(&outside, &bench.home.join(".claude/skills/bagli"));
    link_folder(&outside, &bench.home.join(".claude/commands/bagli"));
    link_folder(&outside, &bench.home.join(".codex"));
    fs::create_dir_all(bench.project.join(".claude")).expect("made");
    link_folder(&outside, &bench.project.join(".claude/commands"));

    let listing = bench.look();

    let linked: Vec<_> = listing
        .entries
        .iter()
        .filter(|entry| entry.problem == Some(LibraryProblem::Link))
        .map(|entry| (entry.name.as_str(), entry.kind, entry.description.as_str()))
        .collect();
    assert_eq!(
        linked,
        [
            ("bagli", LibraryKind::Command, ""),
            ("bagli", LibraryKind::Skill, ""),
        ]
    );
    assert_eq!(listing.entries.len(), 4);
    let folders: Vec<_> = listing
        .folders
        .iter()
        .map(|folder| (folder.entries, folder.problem))
        .collect();
    let link = Some(LibraryProblem::Link);
    assert_eq!(folders, [(2, None), (2, None), (0, link), (0, link)]);
    for entry in listing.entries.iter().filter(|e| e.problem.is_some()) {
        let closed = LibraryOpening::Closed {
            problem: LibraryProblem::Link,
        };
        assert_eq!(bench.library.open(&entry.id), closed);
    }
}

// Changing.

#[test]
fn a_change_is_written_once_seen_and_the_old_text_is_kept() {
    let bench = bench("kaydet");
    let file = put(&bench.home, ".claude/skills/temiz-kod/SKILL.md", SKILL);
    let id = bench.entry("temiz-kod").id;
    let (text, version) = bench.opened(&id);
    assert_eq!(text, SKILL);
    let new = text.replace("3. Dene.", "3. Önce dene.");

    let preview = bench.library.preview(&id, &new, &version);
    let LibraryPreview::Ready {
        hunks,
        added,
        removed,
        left_out,
        secret_line,
        fingerprint,
    } = preview
    else {
        panic!("{preview:?}");
    };
    assert_eq!((added, removed, left_out, secret_line), (1, 1, 0, None));
    assert_eq!(hunks.len(), 1);
    assert_eq!(fs::read_to_string(&file).expect("read"), SKILL);

    let saved = bench.library.save(&id, &new, &version, &fingerprint);

    let LibrarySave::Saved {
        version: next,
        kept_at,
    } = saved
    else {
        panic!("{saved:?}");
    };
    assert_eq!(fs::read_to_string(&file).expect("read"), new);
    assert_eq!(bench.opened(&id), (new, next));
    assert_eq!(fs::read_to_string(&kept_at).expect("kept"), SKILL);
    assert!(Path::new(&kept_at).starts_with(&bench.copies), "{kept_at}");
    assert!(kept_at.ends_with("-temiz-kod.md"), "{kept_at}");
    // Nothing else is left lying about.
    assert_eq!(
        fs::read_dir(file.parent().expect("a folder"))
            .expect("listed")
            .count(),
        1
    );
    assert_eq!(bench.copies().len(), 1);
}

#[test]
fn every_change_keeps_a_copy_of_its_own() {
    let bench = bench("kopyalar");
    put(&bench.home, ".claude/commands/a.md", "bir");
    let id = bench.entry("a").id;

    for text in ["iki", "üç", "dört"] {
        assert!(matches!(bench.change(&id, text), LibrarySave::Saved { .. }));
    }

    let mut kept: Vec<String> = bench
        .copies()
        .iter()
        .map(|copy| fs::read_to_string(copy).expect("read"))
        .collect();
    kept.sort();
    assert_eq!(kept, ["bir", "iki", "üç"]);
}

#[test]
fn nothing_is_written_that_the_user_did_not_see() {
    let bench = bench("gorulmedi");
    let file = put(&bench.home, ".claude/commands/a.md", "bir\n");
    put(&bench.home, ".claude/commands/b.md", "bir\n");
    let (id, other) = (bench.entry("a").id, bench.entry("b").id);
    let (_, version) = bench.opened(&id);
    let fingerprint = bench.shown(&id, "iki\n", &version);

    for (id, text, version, fingerprint) in [
        (&id, "üç\n", version.as_str(), fingerprint.as_str()),
        (&id, "iki\n", version.as_str(), ""),
        (&id, "iki\n", "", fingerprint.as_str()),
        (&other, "iki\n", version.as_str(), fingerprint.as_str()),
    ] {
        assert_eq!(
            bench.library.save(id, text, version, fingerprint),
            LibrarySave::NotShown
        );
    }

    assert_eq!(fs::read_to_string(file).expect("read"), "bir\n");
    assert!(bench.copies().is_empty());
}

#[test]
fn a_file_changed_meanwhile_is_not_written_over() {
    let bench = bench("degisti");
    let file = put(&bench.home, ".claude/commands/a.md", "bir\n");
    let id = bench.entry("a").id;
    let (_, version) = bench.opened(&id);
    let fingerprint = bench.shown(&id, "benim\n", &version);
    // As long as before, and as old: only the content tells.
    let changed = fs::metadata(&file).and_then(|found| found.modified());
    fs::write(&file, "onu\n").expect("written");
    fs::File::options()
        .write(true)
        .open(&file)
        .and_then(|file| file.set_modified(changed.expect("a time")))
        .expect("the time is set");

    let saved = bench.library.save(&id, "benim\n", &version, &fingerprint);

    assert_eq!(saved, LibrarySave::Changed);
    assert_eq!(fs::read_to_string(&file).expect("read"), "onu\n");
    assert_eq!(
        bench.library.preview(&id, "benim\n", &version),
        LibraryPreview::Changed
    );
    // The user looks at the difference to what is there now, and agrees.
    assert!(matches!(
        bench.change(&id, "benim\n"),
        LibrarySave::Saved { .. }
    ));
    assert_eq!(fs::read_to_string(&file).expect("read"), "benim\n");
}

#[test]
fn line_endings_and_the_byte_order_mark_stay() {
    let bench = bench("satir-sonu");
    let file = put(
        &bench.home,
        ".claude/commands/a.md",
        "\u{feff}bir\r\niki\r\nüç\r\n",
    );
    let id = bench.entry("a").id;
    let (text, _) = bench.opened(&id);
    assert_eq!(text, "bir\niki\nüç\n");

    bench.change(&id, "bir\nyeni\niki\nüç\n");

    let after = fs::read_to_string(file).expect("read");
    assert_eq!(after, "\u{feff}bir\r\nyeni\r\niki\r\nüç\r\n");
}

#[test]
fn only_what_the_last_look_found_can_be_opened_or_written() {
    let bench = bench("kimlik");
    let outside = put(&bench.dir, "disarida.md", "gizli");
    let file = put(&bench.home, ".claude/commands/a.md", "bir\n");
    let gone = LibraryOpening::Closed {
        problem: LibraryProblem::Gone,
    };
    // Before any look there is nothing at all.
    let other = Library::new(Some(bench.home.clone()), bench.copies.clone());
    let id = other.look(&[]).entries[0].id.clone();
    assert_eq!(bench.library.open(&id), gone);

    let id = bench.entry("a").id;
    for name in [
        outside.display().to_string(),
        file.display().to_string(),
        "../../disarida.md".to_owned(),
        format!("{id}/../a.md"),
        String::new(),
    ] {
        assert_eq!(bench.library.open(&name), gone, "{name}");
        let refused = LibraryPreview::Refused {
            problem: LibraryProblem::Gone,
        };
        assert_eq!(bench.library.preview(&name, "x", ""), refused, "{name}");
    }

    // A later look forgets what is not there any more.
    fs::rename(&file, bench.dir.join("a.md")).expect("moved");
    assert!(bench.look().entries.is_empty());
    fs::rename(bench.dir.join("a.md"), &file).expect("moved back");
    assert_eq!(bench.library.open(&id), gone);
}

#[test]
fn a_folder_that_became_a_link_after_the_look_is_not_written_through() {
    for swapped in [
        ".claude/skills/temiz-kod",
        ".claude/skills",
        ".claude",
        "../ev",
    ] {
        let bench = bench("sonradan-bag");
        put(&bench.home, ".claude/skills/temiz-kod/SKILL.md", SKILL);
        let id = bench.entry("temiz-kod").id;
        let (_, version) = bench.opened(&id);
        let fingerprint = bench.shown(&id, "x", &version);
        // The same content in another place: only the way there differs.
        let folder = match swapped {
            "../ev" => bench.home.clone(),
            below => bench.home.join(below),
        };
        let away = bench.dir.join("baska yer");
        fs::rename(&folder, &away).expect("moved");
        link_folder(&away, &folder);

        let refused = LibrarySave::Refused {
            problem: LibraryProblem::Link,
        };
        assert_eq!(
            bench.library.save(&id, "x", &version, &fingerprint),
            refused,
            "{swapped}"
        );

        let kept: Vec<_> = state(&away).into_values().collect();
        assert_eq!(kept.len(), 1, "{swapped}");
        assert_eq!(kept[0].0, SKILL.as_bytes(), "{swapped}");
    }
}

#[test]
fn nothing_is_written_when_the_old_text_cannot_be_kept() {
    let bench = bench("saklanamadi");
    let file = put(&bench.home, ".claude/commands/a.md", "bir\n");
    // A file stands where the folder of copies would be.
    put(&bench.dir, "veri/kopyalar", "x");
    let id = bench.entry("a").id;

    let saved = bench.change(&id, "iki\n");

    let refused = LibrarySave::Refused {
        problem: LibraryProblem::Unwritable,
    };
    assert_eq!(saved, refused);
    assert_eq!(fs::read_to_string(file).expect("read"), "bir\n");
}

#[test]
fn a_file_marked_read_only_is_shown_and_not_written() {
    let bench = bench("salt");
    let file = put(&bench.home, ".claude/commands/a.md", "bir\n");
    let mut permissions = fs::metadata(&file).expect("found").permissions();
    permissions.set_readonly(true);
    fs::set_permissions(&file, permissions).expect("marked");
    let id = bench.entry("a").id;

    let LibraryOpening::Opened {
        version, read_only, ..
    } = bench.library.open(&id)
    else {
        panic!("it opens");
    };

    assert!(read_only);
    let refused = LibraryPreview::Refused {
        problem: LibraryProblem::ReadOnly,
    };
    assert_eq!(bench.library.preview(&id, "iki\n", &version), refused);
}

#[test]
fn a_text_that_could_not_be_opened_again_is_not_written() {
    let bench = bench("sigmaz");
    put(&bench.home, ".claude/commands/a.md", "bir\n");
    let id = bench.entry("a").id;
    let (_, version) = bench.opened(&id);

    for (text, problem) in [
        ("x".repeat(300 * 1024), LibraryProblem::TooLarge),
        ("a\0b".to_owned(), LibraryProblem::NotText),
    ] {
        assert_eq!(
            bench.library.preview(&id, &text, &version),
            LibraryPreview::Refused { problem }
        );
    }
}

#[test]
fn a_secret_in_the_new_text_is_pointed_at_and_not_repeated() {
    let bench = bench("sir");
    put(&bench.home, ".claude/commands/a.md", "bir\n");
    let id = bench.entry("a").id;
    let (_, version) = bench.opened(&id);
    let key = format!("ghp_{}", "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789");

    let preview = bench
        .library
        .preview(&id, &format!("bir\niki\nanahtar {key}\n"), &version);

    assert!(
        matches!(
            preview,
            LibraryPreview::Ready {
                secret_line: Some(3),
                ..
            }
        ),
        "{preview:?}"
    );
}

// Phoenix's own skills.

impl Bench {
    fn done(&self, change: SkillChange) -> (String, Option<String>) {
        match self.library.change(&change) {
            SkillChanged::Done { name, kept_at } => (name, kept_at),
            SkillChanged::Refused { problem } => panic!("{change:?}: {problem:?}"),
        }
    }

    fn refused(&self, change: SkillChange) -> SkillProblem {
        match self.library.change(&change) {
            SkillChanged::Refused { problem } => problem,
            SkillChanged::Done { name, .. } => panic!("{name} was taken"),
        }
    }

    fn own(&self) -> Vec<String> {
        let entries = self.look().entries;
        let own = entries.into_iter().filter(|entry| entry.own);
        own.map(|entry| entry.name).collect()
    }
}

fn write(name: &str, description: &str, text: &str) -> SkillChange {
    SkillChange::Write {
        name: name.to_owned(),
        description: description.to_owned(),
        text: text.to_owned(),
    }
}

#[test]
fn ready_skills_are_off_until_the_user_adds_one() {
    let bench = bench("hazir");
    let ready = bench.look().ready;
    assert!(ready.len() >= 5);
    assert!(ready.iter().all(|skill| !skill.added));
    assert_eq!(bench.own(), Vec::<String>::new());
    let name = ready[0].name.clone();

    bench.done(SkillChange::AddReady { name: name.clone() });

    let listing = bench.look();
    let added: Vec<_> = listing.ready.iter().filter(|skill| skill.added).collect();
    assert_eq!((added.len(), &added[0].name), (1, &name));
    let entry = &listing.entries[0];
    assert!(entry.own && entry.name == name && entry.description.starts_with("Use when"));
    assert_eq!(entry.agents.len(), 3);
    assert!(listing.folders[0].own);
    let again = SkillChange::AddReady { name };
    assert_eq!(bench.refused(again), SkillProblem::Taken);
    let unknown = SkillChange::AddReady {
        name: "yok".to_owned(),
    };
    assert_eq!(bench.refused(unknown), SkillProblem::Gone);
}

#[test]
fn a_skill_the_user_writes_is_whole_and_can_be_changed_like_any_other() {
    let bench = bench("yazilan");
    bench.done(write(
        "ozet",
        "Uzun \"metin\": kısalt\nve sun",
        "1. Oku.\r\n2. Yaz.",
    ));

    let entry = bench.entry("ozet");
    assert_eq!(entry.description, "Uzun 'metin': kısalt ve sun");
    let (text, version) = bench.opened(&entry.id);
    assert_eq!(
        text,
        "---\nname: ozet\ndescription: \"Uzun 'metin': kısalt ve sun\"\n---\n1. Oku.\n2. Yaz.\n"
    );
    bench.shown(&entry.id, &format!("{text}3. Dene.\n"), &version);
    assert!(matches!(
        bench.change(&entry.id, &format!("{text}3. Dene.\n")),
        LibrarySave::Saved { .. }
    ));

    for (name, description, text, problem) in [
        ("Ozet Çıkar", "x", "x", SkillProblem::BadName),
        ("../ozet", "x", "x", SkillProblem::BadName),
        ("con", "x", "x", SkillProblem::BadName),
        ("bos", " \n", "x", SkillProblem::Empty),
        ("bos", "x", " \n", SkillProblem::Empty),
        ("ozet", "x", "x", SkillProblem::Taken),
    ] {
        assert_eq!(bench.refused(write(name, description, text)), problem);
    }
    assert_eq!(bench.own(), ["ozet"]);
}

#[test]
fn a_skill_of_an_agent_is_copied_with_all_its_files_and_stays_where_it_was() {
    let bench = bench("kopya");
    put(&bench.home, ".codex/skills/Ders_Akisi/SKILL.md", SKILL);
    put(
        &bench.home,
        ".codex/skills/Ders_Akisi/scripts/olc.py",
        "print(1)",
    );
    put(&bench.home, ".claude/commands/yayinla.md", "Hazırla.");
    let before = state(&bench.home);
    let copy = |name: &str| SkillChange::Copy {
        id: bench.entry(name).id,
    };

    let (name, _) = bench.done(copy("Ders_Akisi"));

    assert_eq!(name, "ders-akisi");
    assert_eq!(state(&bench.home), before);
    let copied = bench.dir.join("beceriler/ders-akisi");
    assert_eq!(state(&copied).len(), 2);
    assert_eq!(
        fs::read(copied.join("scripts/olc.py")).expect("read"),
        b"print(1)"
    );
    assert_eq!(bench.refused(copy("Ders_Akisi")), SkillProblem::Taken);
    assert_eq!(bench.refused(copy("yayinla")), SkillProblem::Gone);
    let unknown = SkillChange::Copy {
        id: "yok".to_owned(),
    };
    assert_eq!(bench.refused(unknown), SkillProblem::Gone);
}

#[test]
fn a_skill_that_is_too_large_or_holds_a_link_is_not_taken_in_part() {
    let bench = bench("kopya-red");
    put(&bench.home, ".claude/skills/bagli/SKILL.md", SKILL);
    let elsewhere = bench.dir.join("baska");
    fs::create_dir(&elsewhere).expect("made");
    link_folder(&elsewhere, &bench.home.join(".claude/skills/bagli/dis"));
    put(&bench.home, ".claude/skills/iri/SKILL.md", SKILL);
    put(
        &bench.home,
        ".claude/skills/iri/veri.bin",
        vec![0; 6 * 1024 * 1024],
    );

    for (name, problem) in [
        ("bagli", SkillProblem::Link),
        ("iri", SkillProblem::TooLarge),
    ] {
        let id = bench.entry(name).id;
        assert_eq!(bench.refused(SkillChange::Copy { id }), problem);
    }

    let left = fs::read_dir(bench.dir.join("beceriler"));
    assert_eq!(left.map_or(0, Iterator::count), 0);
}

#[test]
fn a_removed_skill_is_kept_and_can_be_added_again() {
    let bench = bench("kaldir");
    bench.done(write("ozet", "Kısaltır", "Eski."));
    let remove = || SkillChange::Remove {
        name: "ozet".to_owned(),
    };

    let (_, kept_at) = bench.done(remove());

    let kept = PathBuf::from(kept_at.expect("it is kept")).join("SKILL.md");
    assert!(fs::read_to_string(kept).expect("read").contains("Eski."));
    assert_eq!(bench.own(), Vec::<String>::new());
    assert_eq!(bench.refused(remove()), SkillProblem::Gone);
    bench.done(write("ozet", "Kısaltır", "Yeni."));
    bench.done(remove());
    assert_eq!(
        fs::read_dir(bench.dir.join("kaldirilanlar"))
            .expect("listed")
            .count(),
        2
    );
}
