//! The files of the page, as the desktop app has put them down.

use std::fs;
use std::path::Path;

const FIRST: &str = "index.html";
/// The page's files stand at most this deep.
const DEEPEST: usize = 3;
/// More than any file of the page has, in bytes.
const LARGEST: u64 = 32 * 1024 * 1024;

pub(super) struct File {
    pub kind: &'static str,
    pub bytes: Vec<u8>,
}

/// The file at `path` of an address; `None` for one that is not the page's.
pub(super) fn read(folder: &Path, path: &str) -> Option<File> {
    let path = path.strip_prefix('/')?;
    let path = if path.is_empty() { FIRST } else { path };
    let parts: Vec<&str> = path.split('/').collect();
    if parts.len() > DEEPEST || !parts.iter().all(|part| is_plain(part)) {
        return None;
    }
    let kind = kind_of(parts.last()?)?;
    let file = parts
        .iter()
        .fold(folder.to_owned(), |place, part| place.join(part));
    let metadata = fs::symlink_metadata(&file).ok()?;
    if !metadata.is_file() || metadata.len() > LARGEST {
        return None;
    }
    let bytes = fs::read(file).ok()?;
    Some(File { kind, bytes })
}

/// No name that a system reads as another place.
fn is_plain(part: &str) -> bool {
    !part.is_empty()
        && !part.starts_with('.')
        && !part.ends_with('.')
        && part
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'.' | b'-' | b'_'))
}

fn kind_of(name: &str) -> Option<&'static str> {
    Some(match name.rsplit_once('.')?.1 {
        "html" => "text/html; charset=utf-8",
        "js" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "json" => "application/json",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "ico" => "image/x-icon",
        "woff2" => "font/woff2",
        "woff" => "font/woff",
        "wasm" => "application/wasm",
        _ => return None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn nothing_but_the_page_is_read() {
        let root = std::env::temp_dir();
        let folder = phoenix_testkit::fresh_dir(&root.to_string_lossy(), "web-dosyalari");
        fs::create_dir_all(folder.join("web/assets")).expect("made");
        for (name, text) in [
            ("web/index.html", "sayfa"),
            ("web/assets/a-B_1.js", "kod"),
            ("web/.gizli.js", "gizli"),
            ("web/kayit.db", "kayit"),
            ("disarida.js", "disarida"),
        ] {
            fs::write(folder.join(name), text).expect("written");
        }
        let web = folder.join("web");
        let text = |path: &str| read(&web, path).map(|file| String::from_utf8(file.bytes).unwrap());

        assert_eq!(text("/").as_deref(), Some("sayfa"));
        assert_eq!(text("/assets/a-B_1.js").as_deref(), Some("kod"));
        for path in [
            "",
            "/../disarida.js",
            "/assets/../../disarida.js",
            "/%2e%2e/disarida.js",
            "/..\\disarida.js",
            "/C:/Windows/win.ini",
            "//disarida.js",
            "/.gizli.js",
            "/kayit.db",
            "/assets",
            "/yok.js",
            "/index.html.",
            "/index.html::$DATA",
        ] {
            assert!(text(path).is_none(), "{path}");
        }
    }
}
