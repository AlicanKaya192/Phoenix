//! T32: of what the phone's app keeps, Android's backup takes the key the
//! computer knows the phone by and nothing else, only where the backup is
//! encrypted with what the user unlocks the phone with, and hands nothing to
//! another phone that is set up from this one.
//!
//! Whether a phone takes over what another one kept is tried in the tests of
//! `phoenix-phone`.

use std::fs;
use std::path::{Path, PathBuf};

const APP: &str = "apps/mobile/src-tauri/gen/android/app/src/main";
/// Where Android keeps an app's private files, and all that is in them.
const DOMAINS: [&str; 9] = [
    "root",
    "file",
    "database",
    "sharedpref",
    "external",
    "device_root",
    "device_file",
    "device_database",
    "device_sharedpref",
];

fn read(path: &str) -> String {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).ancestors().nth(2);
    let file: PathBuf = root.expect("the tests stand in the repository").join(path);
    fs::read_to_string(&file).unwrap_or_else(|why| panic!("{}: {why}", file.display()))
}

/// What stands between the opening and the closing of `tag`.
fn inside<'a>(text: &'a str, tag: &str) -> &'a str {
    let from = text.find(&format!("<{tag}")).expect("the part is there");
    let to = text.find(&format!("</{tag}>")).expect("the part ends");
    &text[from..to]
}

fn kept_file() -> String {
    let source = read("crates/phoenix-phone/src/kept.rs");
    let line = source.lines().find(|line| line.starts_with("const FILE"));
    let name = line.and_then(|line| line.split('"').nth(1));
    name.expect("the phone names the file it keeps").to_owned()
}

#[test]
fn manifest_names_the_rules_for_every_android() {
    let manifest = read(&format!("{APP}/AndroidManifest.xml"));
    assert!(manifest.contains(r#"android:allowBackup="true""#));
    assert!(manifest.contains(r#"android:fullBackupContent="@xml/backup_rules""#));
    assert!(manifest.contains(r#"android:dataExtractionRules="@xml/data_extraction_rules""#));
}

#[test]
fn only_the_key_is_backed_up_and_only_where_the_backup_is_encrypted() {
    let key = format!(r#"<include domain="root" path="{}""#, kept_file());

    let rules = read(&format!("{APP}/res/xml/data_extraction_rules.xml"));
    let cloud = inside(&rules, "cloud-backup");
    assert!(cloud.contains(r#"disableIfNoEncryptionCapabilities="true""#));
    assert_eq!(cloud.matches("<include").count(), 1);
    assert!(cloud.contains(&format!("{key} />")));

    let older = read(&format!("{APP}/res/xml/backup_rules.xml"));
    assert_eq!(older.matches("<include").count(), 1);
    assert!(older.contains(&format!(r#"{key} requireFlags="clientSideEncryption" />"#)));
}

#[test]
fn nothing_is_handed_to_a_phone_that_is_set_up_from_this_one() {
    let rules = read(&format!("{APP}/res/xml/data_extraction_rules.xml"));
    let transfer = inside(&rules, "device-transfer");
    assert_eq!(transfer.matches("<include").count(), 0);
    for domain in DOMAINS {
        let left_out = format!(r#"<exclude domain="{domain}" path="." />"#);
        assert!(transfer.contains(&left_out), "{domain} is handed over");
    }
}
