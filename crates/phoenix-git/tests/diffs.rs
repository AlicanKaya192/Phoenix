mod common;

use common::{Folder, commit, git, try_git, write};
use phoenix_git::{ChangeKind, DiffError, FileDiff, LineKind, MAX_LINES_PER_FILE, diff};
use std::fs;

fn file<'a>(files: &'a [FileDiff], path: &str) -> &'a FileDiff {
    files
        .iter()
        .find(|file| file.path == path)
        .unwrap_or_else(|| panic!("{path} is not in {files:#?}"))
}

#[test]
fn a_changed_file_is_given_line_by_line() {
    let folder = Folder::new();
    let repo = folder.repository();
    let name = "belgeler/çok özel ığü.md";
    write(&repo, name, "başlık\nyeni metin\nson");

    let files = diff(&repo, "HEAD").expect("they are compared");

    assert_eq!(files.len(), 1);
    let file = file(&files, name);
    assert_eq!(file.status, ChangeKind::Modified);
    assert_eq!((file.added, file.removed), (2, 1));
    assert!(!file.binary && !file.hidden && !file.truncated);
    let hunk = &file.hunks[0];
    assert_eq!((hunk.old_start, hunk.old_count), (1, 2));
    assert_eq!((hunk.new_start, hunk.new_count), (1, 3));
    let lines: Vec<_> = hunk
        .lines
        .iter()
        .map(|line| (line.old_line, line.new_line, line.kind, line.text.as_str()))
        .collect();
    assert_eq!(
        lines,
        [
            (Some(1), Some(1), LineKind::Context, "başlık"),
            (Some(2), None, LineKind::Removed, "metin"),
            (None, Some(2), LineKind::Added, "yeni metin"),
            (None, Some(3), LineKind::Added, "son"),
            (None, None, LineKind::NoFinalNewline, ""),
        ]
    );
}

#[test]
fn new_moved_removed_and_binary_files_are_told_apart() {
    let folder = Folder::new();
    let repo = folder.repository();
    write(&repo, "eski ad.txt", "1\n2\n3\n4\n5\n6\n7\n8\n");
    write(&repo, "gidecek.txt", "bye\n");
    write(&repo, "resim.bin", [0, 1, 2]);
    write(&repo, "-tire.txt", "dash\n");
    commit(&repo, "more");
    git(&repo, &["mv", "eski ad.txt", "yeni ad.txt"]);
    write(&repo, "yeni ad.txt", "1\n2\n3\n4\n5\n6\n7\n8\n9\n");
    fs::remove_file(repo.join("gidecek.txt")).expect("the test's file goes");
    write(&repo, "resim.bin", [0, 9]);
    write(&repo, "-tire.txt", "dash dash\n");
    write(&repo, "izlenmeyen ş.txt", "one\r\ntwo");
    write(&repo, "yeni.bin", [0, 1]);
    write(&repo, "boş.txt", "");

    let files = diff(&repo, "main").expect("they are compared");

    let told: Vec<_> = files
        .iter()
        .map(|f| (f.path.as_str(), f.status, f.added, f.removed, f.binary))
        .collect();
    assert_eq!(
        told,
        [
            ("-tire.txt", ChangeKind::Modified, 1, 1, false),
            ("boş.txt", ChangeKind::Added, 0, 0, false),
            ("gidecek.txt", ChangeKind::Removed, 0, 1, false),
            ("izlenmeyen ş.txt", ChangeKind::Added, 2, 0, false),
            ("resim.bin", ChangeKind::Modified, 0, 0, true),
            ("yeni ad.txt", ChangeKind::Renamed, 1, 0, false),
            ("yeni.bin", ChangeKind::Added, 0, 0, true),
        ]
    );
    assert_eq!(
        file(&files, "yeni ad.txt").old_path.as_deref(),
        Some("eski ad.txt")
    );
    let untracked = &file(&files, "izlenmeyen ş.txt").hunks[0];
    assert_eq!((untracked.new_start, untracked.new_count), (1, 2));
    assert_eq!(untracked.lines[0].text, "one\r");
    assert_eq!(untracked.lines[2].kind, LineKind::NoFinalNewline);
}

#[test]
fn a_file_of_keys_is_named_and_not_shown() {
    let folder = Folder::new();
    let repo = folder.repository();
    write(&repo, "alt/.env", "OLD=secret-marker\n");
    write(&repo, "taşınan.pem", "secret-marker 1\nsecret-marker 2\n");
    commit(&repo, "keys");
    write(&repo, "alt/.env", "NEW=secret-marker\n");
    git(&repo, &["mv", "taşınan.pem", "Taşınmış.PEM"]);
    write(&repo, ".env.local", "secret-marker\n");

    let files = diff(&repo, "HEAD").expect("they are compared");

    assert_eq!(files.len(), 4, "each is named once");
    assert!(files.iter().all(|f| f.hidden && f.hunks.is_empty()));
    assert!(files.iter().all(|f| (f.added, f.removed) == (0, 0)));
    assert_eq!(file(&files, "alt/.env").status, ChangeKind::Modified);
    assert_eq!(file(&files, ".env.local").status, ChangeKind::Added);
    assert!(!format!("{files:?}").contains("secret-marker"));
}

#[test]
fn a_very_large_change_is_cut_and_says_so() {
    let folder = Folder::new();
    let repo = folder.repository();
    let lines = "line\n".repeat(MAX_LINES_PER_FILE + 100);
    write(&repo, "a.txt", &lines);
    write(&repo, "yeni.txt", &lines);
    write(&repo, "tek satır.txt", "x".repeat(1_000_000));
    write(&repo, "z.txt", "short\n");

    let files = diff(&repo, "HEAD").expect("they are compared");

    for name in ["a.txt", "yeni.txt"] {
        let file = file(&files, name);
        assert!(file.truncated);
        assert_eq!(file.added as usize, MAX_LINES_PER_FILE + 100);
        let shown: usize = file.hunks.iter().map(|hunk| hunk.lines.len()).sum();
        assert_eq!(shown, MAX_LINES_PER_FILE);
    }
    let long = file(&files, "tek satır.txt");
    assert!(long.truncated && long.hunks[0].lines[0].text.len() < 10_000);
    assert!(!file(&files, "z.txt").truncated);
}

#[test]
fn a_worktree_is_compared_with_where_it_left_the_base() {
    let folder = Folder::new();
    let repo = folder.repository();
    git(&repo, &["checkout", "-q", "-b", "fix"]);
    write(&repo, "fix.txt", "fix\n");
    commit(&repo, "fix");
    git(&repo, &["checkout", "-q", "main"]);
    write(&repo, "main.txt", "main moved\n");
    commit(&repo, "main");
    git(&repo, &["checkout", "-q", "fix"]);

    let files = diff(&repo, "main").expect("they are compared");

    assert_eq!(files.len(), 1);
    assert_eq!(files[0].path, "fix.txt");
}

#[test]
fn a_repository_without_commits_shows_everything_as_new() {
    let folder = Folder::new();
    let repo = folder.sub("yeni depo");
    git(&repo, &["init", "-q"]);
    write(&repo, "staged.txt", "one\n");
    git(&repo, &["add", "staged.txt"]);
    write(&repo, "a.txt", "one\n");

    let files = diff(&repo, "HEAD").expect("they are compared");

    assert_eq!(files.len(), 2);
    assert!(
        files
            .iter()
            .all(|f| f.status == ChangeKind::Added && f.added == 1)
    );
}

#[test]
fn lines_that_look_like_a_patch_are_only_text() {
    let folder = Folder::new();
    let repo = folder.repository();
    let text = "diff --git a/x b/x\n@@ -1,1 +1,1 @@\n--- a/x\n+++ b/x\n\\ No newline\n";
    write(&repo, "a.txt", text);
    write(&repo, "b.txt", "tracked\n");
    git(&repo, &["add", "b.txt"]);

    let files = diff(&repo, "HEAD").expect("they are compared");

    let added: Vec<_> = file(&files, "a.txt").hunks[0]
        .lines
        .iter()
        .filter(|line| line.kind == LineKind::Added)
        .map(|line| line.text.as_str())
        .collect();
    assert_eq!(added, text.lines().collect::<Vec<_>>());
    assert_eq!(file(&files, "b.txt").hunks[0].lines[0].text, "tracked");
}

#[test]
fn the_users_diff_settings_do_not_change_the_answer() {
    let folder = Folder::new();
    let repo = folder.repository();
    write(&repo, "a.txt", "one\n\nthree\n");
    let expected = diff(&repo, "HEAD").expect("they are compared");
    for (key, value) in [
        ("diff.noprefix", "true"),
        ("diff.mnemonicPrefix", "true"),
        ("diff.context", "0"),
        ("diff.suppressBlankEmpty", "true"),
        ("diff.wordRegex", "."),
        ("diff.orderFile", "nowhere"),
        ("diff.renames", "false"),
        ("color.diff", "always"),
        ("color.ui", "always"),
        ("core.pager", "false"),
    ] {
        git(&repo, &["config", key, value]);
    }

    assert_eq!(diff(&repo, "HEAD").expect("they are compared"), expected);
}

#[test]
fn what_cannot_be_a_base_is_refused() {
    let folder = Folder::new();
    let repo = folder.repository();

    for base in ["", "nowhere", "--output=x", "-O/dev/null"] {
        assert!(matches!(
            diff(&repo, base),
            Err(DiffError::UnknownBase { .. })
        ));
    }
    assert!(!repo.join("x").exists());
}

#[test]
fn the_index_is_not_refreshed() {
    let folder = Folder::new();
    let repo = folder.repository();
    let index = repo.join(".git/index");
    // The same content written again leaves the index out of date.
    write(&repo, "a.txt", "one\ntwo\nthree\n");
    let before = fs::read(&index).expect("the index is read");

    let files = diff(&repo, "HEAD").expect("they are compared");

    assert!(files.is_empty());
    assert_eq!(fs::read(&index).expect("the index is read"), before);
}

#[test]
fn a_file_in_conflict_is_shown_as_it_is() {
    let folder = Folder::new();
    let repo = folder.repository();
    git(&repo, &["checkout", "-q", "-b", "other"]);
    write(&repo, "a.txt", "theirs\n");
    commit(&repo, "theirs");
    git(&repo, &["checkout", "-q", "main"]);
    write(&repo, "a.txt", "ours\n");
    write(&repo, "z.txt", "ours\n");
    commit(&repo, "ours");
    assert!(!try_git(&repo, &["merge", "other"]).status.success());
    write(&repo, "z.txt", "changed\n");

    let files = diff(&repo, "HEAD").expect("they are compared");

    assert_eq!(files.len(), 2);
    assert_eq!(file(&files, "a.txt").status, ChangeKind::Modified);
    let after = &file(&files, "z.txt").hunks[0].lines;
    assert_eq!(after[1].text, "changed");
}

#[test]
fn a_submodule_that_became_a_file_does_not_shift_the_files_after_it() {
    let folder = Folder::new();
    let repo = folder.repository();
    let commit_id = git(&repo, &["rev-parse", "HEAD"]);
    let entry = format!("160000,{commit_id},modül");
    git(&repo, &["update-index", "--add", "--cacheinfo", &entry]);
    git(&repo, &["commit", "-q", "-m", "submodule"]);
    git(&repo, &["update-index", "--force-remove", "modül"]);
    write(&repo, "modül", "now a file\n");
    write(&repo, "z.txt", "last\n");
    git(&repo, &["add", "modül", "z.txt"]);

    let files = diff(&repo, "HEAD").expect("they are compared");

    assert_eq!(files.len(), 2);
    assert_eq!(file(&files, "modül").hunks.len(), 2);
    assert_eq!(file(&files, "z.txt").hunks[0].lines[0].text, "last");
}

#[test]
fn a_repository_that_claims_the_folder_around_it_is_refused() {
    let folder = Folder::new();
    let repo = folder.repository();
    write(&folder.sub("komşu"), "özel.txt", "not of this repository");
    git(&repo, &["config", "core.worktree", "../.."]);

    assert!(matches!(
        diff(&repo, "HEAD"),
        Err(DiffError::OutsideRepository)
    ));
}

#[test]
fn a_folder_inside_a_repository_gives_the_whole_repository() {
    let folder = Folder::new();
    let repo = folder.repository();
    write(&repo, "a.txt", "changed\n");

    let files = diff(&repo.join("belgeler"), "HEAD").expect("they are compared");

    assert_eq!(files[0].path, "a.txt");
}
