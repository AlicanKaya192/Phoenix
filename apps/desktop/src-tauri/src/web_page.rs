//! The page for a tab of the user's own browser: the shell puts the window's
//! files where the core gives them out from, and opens the core's address.

use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Url};

/// As the core names it (`WEB_PAGE_FOLDER` of `phoenixd`).
const FOLDER: &str = "web";
/// Where the core may listen (`WEB_PAGE_PORTS` of `phoenixd`).
const PORTS: [u16; 5] = [47804, 47814, 47824, 47834, 47844];

/// The files the window itself is made of, by their paths.
pub fn files(app: &AppHandle) -> Vec<(PathBuf, Vec<u8>)> {
    let resolver = app.asset_resolver();
    resolver
        .iter()
        .filter_map(|(path, _)| {
            let asset = resolver.get(path.to_string())?;
            Some((PathBuf::from(path.trim_start_matches('/')), asset.bytes))
        })
        .collect()
}

/// Puts the files there anew: an earlier version may have left others.
pub fn prepare(data_dir: &Path, files: &[(PathBuf, Vec<u8>)]) -> Result<(), String> {
    let failed = |error| format!("Sayfanın dosyaları hazırlanamadı: {error}");
    let folder = data_dir.join(FOLDER);
    if fs::symlink_metadata(&folder).is_ok() {
        fs::remove_dir_all(&folder).map_err(failed)?;
    }
    for (path, bytes) in files {
        let file = folder.join(path);
        if let Some(parent) = file.parent() {
            fs::create_dir_all(parent).map_err(failed)?;
        }
        fs::write(file, bytes).map_err(failed)?;
    }
    Ok(())
}

/// After an update the page must not be the one of the version before.
pub fn refresh(data_dir: &Path, files: impl FnOnce() -> Vec<(PathBuf, Vec<u8>)>) {
    if data_dir.join(FOLDER).is_dir() {
        // Where it fails the core gives out what is there; the user is told
        // when they open the page anew.
        let _ = prepare(data_dir, &files());
    }
}

/// Accepts only what the core gives to open a tab with. Any other address of
/// this computer could be another program's.
pub fn own_address(candidate: &str) -> Result<Url, String> {
    let refused = || "Yalnızca Phoenix'in kendi adresi açılabilir.".to_owned();
    let url = Url::parse(candidate).map_err(|_| refused())?;
    let is_own = url.scheme() == "http"
        && url.host_str() == Some("127.0.0.1")
        && url.port().is_some_and(|port| PORTS.contains(&port))
        && url.path() == "/"
        && url.query().is_none()
        && url.username().is_empty()
        && url.password().is_none()
        && url.fragment().is_some_and(is_invitation);
    if is_own { Ok(url) } else { Err(refused()) }
}

/// The code, and the language and theme the page starts with.
fn is_invitation(fragment: &str) -> bool {
    !fragment.is_empty()
        && fragment
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'/' | b'-' | b'_'))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_cores_own_address_with_an_invitation_is_opened() {
        assert!(own_address("http://127.0.0.1:47804/#ab12/pt-BR/phoenix").is_ok());
        for other in [
            "http://127.0.0.1:47804/",
            "http://127.0.0.1:47804/#",
            "http://127.0.0.1:47804/baska#ab12",
            "http://127.0.0.1:47804/?a=b#ab12",
            "http://127.0.0.1:47804/#ab12%20--x",
            "http://127.0.0.1:47804/#ab\"12",
            "http://127.0.0.1:8080/#ab12",
            "http://127.0.0.1/#ab12",
            "http://biri@127.0.0.1:47804/#ab12",
            "http://localhost:47804/#ab12",
            "http://evil.example:47804/#ab12",
            "https://127.0.0.1:47804/#ab12",
            "file:///C:/Windows/System32/calc.exe#ab12",
            "",
        ] {
            assert!(own_address(other).is_err(), "{other}");
        }
    }

    #[test]
    fn page_is_put_there_anew_and_nothing_is_there_before_the_user_wants_it() {
        let root = std::env::temp_dir().join(format!("phoenix-web-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).expect("made");
        let page = |text: &str| {
            vec![
                (PathBuf::from("index.html"), text.as_bytes().to_vec()),
                (PathBuf::from("assets/a.js"), b"kod".to_vec()),
            ]
        };

        refresh(&root, || unreachable!("nobody asked for the page"));
        assert!(!root.join(FOLDER).exists());

        prepare(&root, &page("eski")).expect("prepared");
        fs::write(root.join("web/assets/artik.js"), "eski").expect("written");
        refresh(&root, || page("yeni"));

        let read = |name: &str| fs::read_to_string(root.join(FOLDER).join(name)).ok();
        assert_eq!(read("index.html").as_deref(), Some("yeni"));
        assert_eq!(read("assets/a.js").as_deref(), Some("kod"));
        assert_eq!(read("assets/artik.js"), None);
        fs::remove_dir_all(&root).expect("removed");
    }
}
