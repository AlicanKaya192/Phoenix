//! What the phone keeps, when its folder comes back from a backup: on the
//! phone that wrote it, and on another one.

use phoenix_phone::Kept;
use std::path::{Path, PathBuf};

fn folder(name: &str) -> PathBuf {
    phoenix_testkit::fresh_dir(env!("CARGO_TARGET_TMPDIR"), name)
}

fn key_in(folder: &Path, phone: Option<&str>) -> String {
    let kept = Kept::open(folder, phone).expect("it opens");
    kept.key().public().to_string()
}

#[test]
fn phone_is_the_same_one_after_its_app_was_put_back() {
    let folder = folder("kept-ayni-telefon");
    let key = key_in(&folder, Some("this phone"));
    assert_eq!(key_in(&folder, Some("this phone")), key);
}

#[test]
fn what_another_phone_kept_makes_no_second_one_of_it() {
    let folder = folder("kept-baska-telefon");
    let key = key_in(&folder, Some("this phone"));
    let other = key_in(&folder, Some("another phone"));
    assert_ne!(other, key);
    // It is that phone's from then on.
    assert_eq!(key_in(&folder, Some("another phone")), other);
    assert_ne!(key_in(&folder, Some("this phone")), other);
}

#[test]
fn what_an_app_before_the_backup_kept_stays_with_the_phone_it_is_on() {
    let folder = folder("kept-eski-uygulama");
    let key = key_in(&folder, None);
    assert_eq!(key_in(&folder, Some("this phone")), key);
    assert_ne!(key_in(&folder, Some("another phone")), key);
}
