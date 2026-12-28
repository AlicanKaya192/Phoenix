//! The vault on a real folder that other programs change too.

use phoenix_protocol::{VaultRemoval, VaultVersionReason, VaultWrite};
use phoenix_store::MASK;
use phoenix_vault::{NOTE_LIMIT, Vault, VaultError};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::Instant;

/// Shaped like a key; none was ever one.
const KEY: &str = "ghp_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789";

struct Bench {
    /// Everything the test may touch; the vault is one folder in it.
    around: PathBuf,
    folder: PathBuf,
    vault: Vault,
}

fn bench(name: &str) -> Bench {
    let around = phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), &format!("vault-{name}"));
    let folder = around.join("Notlarım");
    fs::create_dir(&folder).expect("the vault's folder is made");
    let vault = Vault::open(&folder).expect("the vault opens");
    Bench {
        around,
        folder,
        vault,
    }
}

impl Bench {
    fn put(&self, path: &str, text: &str) {
        let file = self.folder.join(path);
        fs::create_dir_all(file.parent().expect("a folder")).expect("the folder is made");
        fs::write(file, text).expect("the file is written");
    }

    fn on_disk(&self, path: &str) -> String {
        fs::read_to_string(self.folder.join(path)).expect("the file is there")
    }

    fn write(&self, path: &str, text: &str, based_on: Option<&str>) -> VaultWrite {
        self.vault
            .write(path, text, based_on)
            .expect("the write is answered")
    }

    fn version(&self, path: &str) -> String {
        self.read(path).version
    }

    fn read(&self, path: &str) -> phoenix_protocol::VaultNote {
        self.vault
            .read(path)
            .expect("the vault is read")
            .unwrap_or_else(|| panic!("{path} is a note"))
    }

    fn paths(&self) -> Vec<String> {
        let listing = self.vault.list().expect("the vault is listed");
        listing.notes.into_iter().map(|note| note.path).collect()
    }
}

#[test]
fn note_is_a_plain_file_any_program_can_open_and_change() {
    let bench = bench("duz-dosya");

    let written = bench.write("günlük/Çarşamba İşleri.md", "# İlk\n", None);
    let VaultWrite::Saved { path, version } = written else {
        panic!("unexpected answer: {written:?}");
    };
    assert_eq!(path, "günlük/Çarşamba İşleri.md");
    assert_eq!(bench.on_disk(&path), "# İlk\n");
    assert_eq!(bench.read(&path).version, version);

    bench.put(&path, "# Dışarıdan\n");
    bench.put("yeni klasör/dışarıdan.md", "[[Çarşamba İşleri]]");

    assert_eq!(bench.read(&path).text, "# Dışarıdan\n");
    assert_eq!(bench.paths(), [path.as_str(), "yeni klasör/dışarıdan.md"]);
    assert_eq!(bench.read(&path).linked_from, ["yeni klasör/dışarıdan.md"]);
}

#[test]
fn nothing_is_written_out_of_the_vault() {
    let bench = bench("disari");
    let outside = bench.around.join("disarida.md");
    let absolute = outside.display().to_string();

    for path in [
        "../disarida.md",
        "a/../../disarida.md",
        absolute.as_str(),
        &absolute.replace('\\', "/"),
        r"..\disarida.md",
        "CON.md",
        "NUL.md",
        "a.md:gizli.md",
        "a.md.",
        "klasör /a.md",
        ".phoenix/trash/a.md",
    ] {
        assert_eq!(
            bench.write(path, "x", None),
            VaultWrite::InvalidName,
            "{path:?}"
        );
        assert!(bench.vault.read(path).expect("answered").is_none());
        assert_eq!(
            bench.vault.remove(path, "x").expect("answered"),
            VaultRemoval::Missing
        );
    }

    assert!(!outside.exists());
    assert_eq!(files_below(&bench.folder), Vec::<PathBuf>::new());
}

fn files_below(folder: &Path) -> Vec<PathBuf> {
    let mut found = Vec::new();
    for entry in fs::read_dir(folder).expect("the folder is listed") {
        let path = entry.expect("the entry is read").path();
        if path.is_dir() {
            found.extend(files_below(&path));
        } else {
            found.push(path);
        }
    }
    found
}

/// Makes `link` lead to the folder `target` in every way this system lets
/// an ordinary user, and hands each to `check`.
fn with_folder_links(bench: &Bench, target: &Path, check: impl Fn(&str)) {
    let mut made = 0;
    #[cfg(windows)]
    {
        let junction = Command::new("cmd")
            .args(["/C", "mklink", "/J"])
            .arg(bench.folder.join("kavşak"))
            .arg(target)
            .output()
            .expect("cmd runs");
        assert!(junction.status.success(), "{junction:?}");
        check("kavşak");
        made += 1;
        if std::os::windows::fs::symlink_dir(target, bench.folder.join("bağ")).is_ok() {
            check("bağ");
            made += 1;
        } else {
            eprintln!("SKIPPED: this user may not make symbolic links");
        }
    }
    #[cfg(unix)]
    {
        std::os::unix::fs::symlink(target, bench.folder.join("bağ")).expect("the link is made");
        check("bağ");
        made += 1;
        // Only so that the import is used here too.
        let _ = Command::new("true");
    }
    assert!(made > 0);
}

#[test]
fn folder_that_is_a_link_is_neither_entered_nor_written_through() {
    let bench = bench("bag");
    let outside = bench.around.join("dışarı");
    fs::create_dir(&outside).expect("the folder is made");
    fs::write(outside.join("gizli.md"), "gizli").expect("the file is written");

    with_folder_links(&bench, &outside, |link| {
        let inside = format!("{link}/gizli.md");
        let new = format!("{link}/alt/yeni.md");

        for outcome in [
            bench.vault.read(&inside).map(|_| ()),
            bench.vault.write(&inside, "x", None).map(|_| ()),
            bench.vault.write(&new, "x", None).map(|_| ()),
            bench.vault.remove(&inside, "x").map(|_| ()),
        ] {
            assert!(matches!(outcome, Err(VaultError::LeadsOut)), "{link}");
        }
    });

    assert_eq!(bench.paths(), Vec::<String>::new());
    assert!(bench.vault.list().expect("listed").left_out > 0);
    let left = fs::read_to_string(outside.join("gizli.md")).expect("the file is there");
    assert_eq!(left, "gizli");
    assert!(!outside.join("alt").exists());
}

#[test]
fn trash_that_is_a_link_takes_nothing() {
    let bench = bench("bag-cop");
    let outside = bench.around.join("dışarı");
    fs::create_dir(&outside).expect("the folder is made");
    bench.put("a.md", "ilk");
    let version = bench.version("a.md");
    #[cfg(windows)]
    let made = Command::new("cmd")
        .args(["/C", "mklink", "/J"])
        .arg(bench.folder.join(".phoenix"))
        .arg(&outside)
        .output()
        .expect("cmd runs")
        .status
        .success();
    #[cfg(unix)]
    let made = std::os::unix::fs::symlink(&outside, bench.folder.join(".phoenix")).is_ok();
    assert!(made);

    let removed = bench.vault.remove("a.md", &version);

    assert!(matches!(removed, Err(VaultError::LeadsOut)), "{removed:?}");
    assert_eq!(bench.on_disk("a.md"), "ilk");
    assert_eq!(files_below(&outside), Vec::<PathBuf>::new());
}

#[test]
fn letter_case_leads_to_the_note_that_is_there() {
    let bench = bench("harf");
    bench.put("Kararlar/Ölçüm Planı.md", "ilk");

    let note = bench.read("kararlar/ÖLÇÜM PLANı.md");
    assert_eq!(note.path, "Kararlar/Ölçüm Planı.md");
    let written = bench.write("kararlar/ölçüm planı.md", "ikinci", Some(&note.version));

    assert!(
        matches!(&written, VaultWrite::Saved { path, .. } if path == "Kararlar/Ölçüm Planı.md"),
        "{written:?}"
    );
    assert_eq!(bench.paths(), ["Kararlar/Ölçüm Planı.md"]);
    // Two different Turkish words, not one in two cases.
    bench.write("ilik.md", "kemik", None);
    bench.write("ılık.md", "su", None);
    assert_eq!(bench.on_disk("ilik.md"), "kemik");
    assert_eq!(bench.on_disk("ılık.md"), "su");
}

#[test]
fn version_someone_else_wrote_is_kept_beside_mine() {
    let bench = bench("catisma");
    bench.put("plan.md", "ilk");
    let version = bench.version("plan.md");
    bench.put("plan.md", "onların");

    let written = bench.write("plan.md", "benim", Some(&version));

    let VaultWrite::KeptBoth { path, theirs, .. } = &written else {
        panic!("unexpected answer: {written:?}");
    };
    assert_eq!((path.as_str(), theirs.as_str()), ("plan (2).md", "plan.md"));
    assert_eq!(bench.on_disk("plan.md"), "onların");
    assert_eq!(bench.on_disk("plan (2).md"), "benim");

    let again = bench.write("plan.md", "yeni not", None);
    assert!(
        matches!(&again, VaultWrite::KeptBoth { path, .. } if path == "plan (3).md"),
        "{again:?}"
    );
    assert_eq!(bench.on_disk("plan.md"), "onların");
    assert_eq!(bench.on_disk("plan (2).md"), "benim");
}

#[test]
fn copy_beside_a_note_with_the_longest_name_is_listed_too() {
    let bench = bench("uzun-ad");
    let path = format!("{}.md", "ş".repeat(98));
    bench.put(&path, "ilk");

    let written = bench.write(&path, "benim", None);

    let VaultWrite::KeptBoth { path: beside, .. } = &written else {
        panic!("unexpected answer: {written:?}");
    };
    assert!(bench.paths().contains(beside), "{beside}");
}

#[test]
fn writing_leaves_no_half_file_and_no_draft() {
    let bench = bench("taslak");
    // What a computer that went off in the middle leaves behind.
    bench.put(".phoenix-0.tmp", "yarım");
    let VaultWrite::Saved { version, .. } = bench.write("a.md", "ilk", None) else {
        panic!("the note is saved");
    };
    bench.write("a.md", "ikinci", Some(&version));

    let names: Vec<String> = fs::read_dir(&bench.folder)
        .expect("listed")
        .map(|entry| entry.expect("read").file_name().to_string_lossy().into())
        .collect();
    assert_eq!(names.len(), 3, "{names:?}");
    assert_eq!(bench.on_disk("a.md"), "ikinci");
    assert_eq!(bench.on_disk(".phoenix-0.tmp"), "yarım");
    assert_eq!(bench.paths(), ["a.md"]);
}

#[test]
fn removed_folder_takes_its_notes_to_the_trash_and_they_come_back() {
    let bench = bench("klasor-sil");
    bench.put("sohbetler/a.md", "a");
    bench.put("sohbetler/eski/b.md", "b");
    bench.put("sohbetler 2/c.md", "c");
    fs::create_dir(bench.folder.join("sohbetler/boş")).expect("the folder is made");

    let removal = bench.vault.remove_folder("sohbetler").expect("removed");

    assert_eq!(removal.ids.len(), 2);
    assert!(!removal.stays);
    assert!(!bench.folder.join("sohbetler").exists());
    assert_eq!(bench.paths(), ["sohbetler 2/c.md"]);

    for id in &removal.ids {
        bench.vault.restore(id).expect("restored");
    }
    assert_eq!(
        bench.paths(),
        ["sohbetler 2/c.md", "sohbetler/a.md", "sohbetler/eski/b.md"]
    );
    assert_eq!(bench.on_disk("sohbetler/eski/b.md"), "b");
}

#[test]
fn removed_folder_stays_with_what_is_no_note() {
    let bench = bench("klasor-kalir");
    bench.put("proje/a.md", "a");
    bench.put("proje/resimler/ev.png", "resim");
    bench.put("proje/boş/b.md", "b");

    let removal = bench.vault.remove_folder("proje").expect("removed");

    assert_eq!(removal.ids.len(), 2);
    assert!(removal.stays);
    assert_eq!(bench.on_disk("proje/resimler/ev.png"), "resim");
    assert!(!bench.folder.join("proje/boş").exists());
}

#[test]
fn only_a_folder_of_the_vault_is_removed() {
    let bench = bench("klasor-disari");
    bench.put("a.md", "a");
    let outside = bench.around.join("disarida");
    fs::create_dir(&outside).expect("the folder is made");

    for path in ["", ".", "..", "../disarida", "/", ".phoenix", "yok"] {
        let removal = bench.vault.remove_folder(path).expect("answered");
        assert_eq!(removal.ids.len(), 0, "{path:?}");
    }

    assert!(outside.exists());
    assert_eq!(bench.paths(), ["a.md"]);
}

#[test]
fn removed_and_overwritten_versions_come_back() {
    let bench = bench("cop");
    bench.put("kararlar/a.md", "bir");
    let first = bench.version("kararlar/a.md");
    bench.write("kararlar/a.md", "iki", Some(&first));
    let second = bench.version("kararlar/a.md");

    assert_eq!(
        bench
            .vault
            .remove("kararlar/a.md", &first)
            .expect("answered"),
        VaultRemoval::Changed
    );
    let removed = bench.vault.remove("kararlar/a.md", &second);
    let Ok(VaultRemoval::Removed { id }) = removed else {
        panic!("unexpected answer: {removed:?}");
    };

    assert_eq!(bench.paths(), Vec::<String>::new());
    let versions = bench.vault.versions().expect("listed");
    let told: Vec<_> = versions
        .iter()
        .map(|version| (version.path.as_str(), version.reason))
        .collect();
    assert_eq!(
        told,
        [
            ("kararlar/a.md", VaultVersionReason::Removed),
            ("kararlar/a.md", VaultVersionReason::Overwritten),
        ]
    );

    let restored = bench.vault.restore(&id).expect("restored");
    assert_eq!(restored.as_deref(), Some("kararlar/a.md"));
    assert_eq!(bench.on_disk("kararlar/a.md"), "iki");
    bench.vault.restore(&versions[1].id).expect("restored");
    assert_eq!(bench.on_disk("kararlar/a.md"), "bir");

    // What stood there went to the trash; nothing has left it.
    let after = bench.vault.versions().expect("listed");
    assert_eq!(after.len(), 3);
    assert!(versions.iter().all(|version| after.contains(version)));
}

#[test]
fn deleted_version_is_gone_for_good_and_the_others_stay() {
    let bench = bench("cop-bosalt");
    for path in ["a.md", "b.md", "c.md"] {
        bench.put(path, path);
        let version = bench.version(path);
        bench.vault.remove(path, &version).expect("removed");
    }
    let listed = || bench.vault.versions().expect("listed");
    let [c, b, a] = &listed()[..] else {
        panic!("three versions are in the trash");
    };

    let ids = [c.id.clone(), "9-9".to_owned(), a.id.clone()];
    bench.vault.delete_versions(&ids).expect("deleted");

    assert_eq!(listed(), std::slice::from_ref(b));
    assert_eq!(bench.vault.restore(&a.id).expect("answered"), None);
    let left = fs::read_dir(bench.folder.join(".phoenix/trash")).expect("the trash is there");
    assert_eq!(left.count(), 2, "a note and its label");
}

#[test]
fn deleting_touches_nothing_but_versions() {
    let bench = bench("cop-disi");
    bench.put("a.md", "x");
    for name in ["b.md", "trash/baska.md", "trash/baska.json", "trash/0-1.md"] {
        bench.put(&format!(".phoenix/{name}"), "x");
    }

    let ids = ["../b", "../../a", "baska", "0-1", ""].map(str::to_owned);
    bench.vault.delete_versions(&ids).expect("answered");

    for name in [
        "a.md",
        ".phoenix/b.md",
        ".phoenix/trash/baska.md",
        ".phoenix/trash/0-1.md",
    ] {
        assert_eq!(bench.on_disk(name), "x", "{name}");
    }
}

#[test]
fn version_id_names_nothing_but_a_version() {
    let bench = bench("cop-kimlik");
    bench.put("a.md", "x");
    bench.put(".phoenix/b.md", "x");
    bench.put(
        ".phoenix/b.json",
        r#"{"path":"c.md","at_ms":1,"reason":"removed"}"#,
    );
    bench.put(".phoenix/trash/0-1.md", "x");
    bench.put(
        ".phoenix/trash/0-1.json",
        r#"{"path":"../c.md","at_ms":1,"reason":"removed"}"#,
    );
    bench.put(".phoenix/trash/bozuk.json", "{");

    for id in ["../b", "..", "", "a", "0-1", "9-9"] {
        assert_eq!(bench.vault.restore(id).expect("answered"), None, "{id:?}");
    }
    assert!(!bench.around.join("c.md").exists());
}

#[test]
fn note_with_a_key_is_not_written_and_its_line_is_told() {
    let bench = bench("sir");
    bench.put("a.md", "ilk");
    let version = bench.version("a.md");
    let text = format!("bir\niki\nanahtar {KEY}\n");

    for (path, based_on) in [("a.md", Some(version.as_str())), ("yeni/b.md", None)] {
        let written = bench.write(path, &text, based_on);
        assert_eq!(written, VaultWrite::HoldsSecret { line: 3 });
        assert!(!format!("{written:?}").contains("ghp_"));
    }

    assert_eq!(bench.on_disk("a.md"), "ilk");
    assert!(!bench.folder.join("yeni").exists());
    assert_eq!(bench.vault.versions().expect("listed"), []);
    assert_eq!(
        bench.write(&format!("{KEY}.md"), "x", None),
        VaultWrite::InvalidName
    );
}

#[test]
fn key_another_program_wrote_is_hidden_wherever_the_note_is_shown() {
    let bench = bench("sir-disaridan");
    bench.put("a.md", &format!("ilk satır\n[[b {KEY}]] parola: {KEY}\n"));
    bench.put(&format!("{KEY}.md"), "x");

    let note = bench.read("a.md");
    // The text that came is without the key; written back, it would lose it.
    let back = bench.write("a.md", "ilk satır", Some(&note.version));
    assert_eq!(back, VaultWrite::HoldsSecret { line: 2 });
    assert!(bench.on_disk("a.md").contains(KEY));
    let hits = bench.vault.search("satır", 10).expect("searched");
    let found = bench.vault.search("ghp_AbCdEf", 10).expect("searched");

    assert_eq!(note.secret_line, Some(2));
    assert!(note.text.contains(MASK));
    assert_eq!(hits.len(), 1);
    assert_eq!(found, []);
    let shown = format!("{note:?}{hits:?}{:?}", bench.vault.list());
    assert!(!shown.contains("ghp_"), "{shown}");
}

#[test]
fn vault_that_keeps_secrets_shows_and_writes_them_as_they_are() {
    let Bench { vault, .. } = bench("sir-kalsin");
    let vault = vault.keeping_secrets(true);
    let text = format!("ilk satır\nparola: {KEY}\n");

    let written = vault.write("a.md", &text, None).expect("written");
    let VaultWrite::Saved { version, .. } = written else {
        panic!("nobody looks for one: {written:?}");
    };
    let note = vault.read("a.md").expect("read").expect("it is there");
    assert_eq!((note.text, note.secret_line), (text.clone(), None));

    let more = format!("{text}üç\n");
    let again = vault.write("a.md", &more, Some(&version)).expect("written");
    assert!(matches!(again, VaultWrite::Saved { .. }), "{again:?}");
}

#[test]
fn search_finds_turkish_words_in_text_and_names() {
    let bench = bench("arama");
    bench.put("a.md", "Isparta'da ölçüm yapıldı");
    bench.put("Ölçüm günlüğü.md", "\n\nboş gün");
    bench.put("c.md", "başka konu");

    let found = |query: &str| -> Vec<String> {
        let hits = bench.vault.search(query, 10).expect("searched");
        hits.into_iter().map(|hit| hit.path).collect()
    };

    assert_eq!(found("OLCUM"), ["Ölçüm günlüğü.md", "a.md"]);
    assert_eq!(found("ısparta ÖLÇÜM"), ["a.md"]);
    assert_eq!(found("günlüğü boş"), ["Ölçüm günlüğü.md"]);
    assert_eq!(found("yok"), Vec::<String>::new());
    assert_eq!(found("  "), Vec::<String>::new());
    let hits = bench.vault.search("olcum", 1).expect("searched");
    assert_eq!(hits.len(), 1);
    assert_eq!(hits[0].snippet[0].text, "boş gün");
}

#[test]
fn links_and_the_way_back_are_resolved() {
    let bench = bench("baglar");
    bench.put(
        "kararlar/ADR-001.md",
        "bkz. [[adr-002|arayüz]], [[yok]], [[ADR-001]]",
    );
    bench.put("kararlar/ADR-002.md", "`[[ADR-001]]`");
    bench.put("günlük.md", "[[kararlar/ADR-001#Karar]] [[ADR-001]]");

    let first = bench.read("kararlar/ADR-001.md");
    let listing = bench.vault.list().expect("listed");

    let links: Vec<_> = first
        .links
        .iter()
        .map(|link| (link.target.as_str(), link.path.as_deref()))
        .collect();
    assert_eq!(
        links,
        [
            ("adr-002", Some("kararlar/ADR-002.md")),
            ("yok", None),
            ("ADR-001", Some("kararlar/ADR-001.md")),
        ]
    );
    assert_eq!(first.linked_from, ["günlük.md"]);
    let edges: Vec<_> = listing
        .notes
        .iter()
        .map(|note| (note.path.as_str(), note.links.len()))
        .collect();
    assert_eq!(
        edges,
        [
            ("günlük.md", 1),
            ("kararlar/ADR-001.md", 1),
            ("kararlar/ADR-002.md", 0)
        ]
    );
    assert_eq!(listing.folders, ["kararlar"]);
}

#[test]
fn file_that_is_no_text_or_too_large_is_left_out_and_said() {
    let bench = bench("buyuk");
    let long = "a".repeat(usize::try_from(NOTE_LIMIT).expect("fits") + 1);
    bench.put("uzun.md", &long);
    fs::write(bench.folder.join("resim.md"), [0xff, 0xfe, 0x00]).expect("written");
    bench.put("resim.png", "x");
    bench.put("a.md", "x");

    let listing = bench.vault.list().expect("listed");

    assert_eq!(listing.notes.len(), 1);
    assert_eq!(listing.left_out, 2);
    assert!(bench.vault.read("uzun.md").expect("answered").is_none());
    assert!(bench.vault.read("resim.md").expect("answered").is_none());
    assert_eq!(bench.write("b.md", &long, None), VaultWrite::TooLarge);
}

#[test]
fn vault_needs_a_folder_that_is_there() {
    let bench = bench("yok");
    bench.put("a.md", "x");

    assert!(Vault::open(&bench.around.join("yok")).is_err());
    assert!(Vault::open(&bench.folder.join("a.md")).is_err());
}

/// The times are printed; the limits only catch a change of kind, such as
/// reading every note again for every request.
#[test]
fn two_thousand_notes_are_listed_and_searched_at_once() {
    const NOTES: usize = 2_000;
    let bench = bench("iki-bin");
    let filler = "Bu satır bir notun olağan uzunluğunda durması için yazıldı.\n".repeat(60);
    for number in 0..NOTES {
        let (next, far) = ((number + 1) % NOTES, (number * 7) % NOTES);
        bench.put(
            &format!("küme {}/not {number}.md", number % 12),
            &format!("# Not {number}\n[[not {next}]] [[not {far}]]\n{filler}"),
        );
    }
    bench.put("küme 0/not 1500.md", "içinde ığdır geçen tek not");

    let timed = |what: &str, work: &dyn Fn() -> usize| {
        let started = Instant::now();
        let count = work();
        let taken = started.elapsed();
        println!("{what}: {taken:?}");
        (count, taken)
    };
    let list = || bench.vault.list().expect("listed").notes.len();
    let (first, first_time) = timed("first list", &list);
    let (again, again_time) = timed("list again", &list);
    let search = |word: &'static str| {
        let vault = &bench.vault;
        move || vault.search(word, 100).expect("searched").len()
    };
    let (rare, rare_time) = timed("search, one hit", &search("IĞDIR"));
    let (common, common_time) = timed("search, every note", &search("olağan"));
    let (_, read_time) = timed("read with links back", &|| {
        bench.read("küme 0/not 0.md").linked_from.len()
    });

    assert_eq!((first, again, rare, common), (NOTES, NOTES, 1, 100));
    for (time, limit_ms) in [
        (first_time, 20_000),
        (again_time, 2_000),
        (rare_time, 5_000),
        (common_time, 5_000),
        (read_time, 2_000),
    ] {
        assert!(time.as_millis() < limit_ms, "{time:?}");
    }
}
