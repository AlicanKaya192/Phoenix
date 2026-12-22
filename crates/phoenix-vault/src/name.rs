//! Names of notes and folders: only those every system can keep, so a
//! vault can be carried from one computer to another.

/// Longest name of one file or folder, in bytes; every system keeps this
/// much.
pub(crate) const NAME_LIMIT: usize = 200;
/// Most folders a note may be deep.
pub(crate) const DEPTH_LIMIT: usize = 16;
const EXTENSION: &str = ".md";
/// Names Windows gives to devices, with any extension.
const DEVICES: &[&str] = &["con", "prn", "aux", "nul", "conin$", "conout$"];
/// The same, followed by one digit.
const NUMBERED_DEVICES: &[&str] = &["com", "lpt"];

/// Where a note is, seen from the vault's folder: `kararlar/ADR-001.md`.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct NotePath(String);

impl NotePath {
    /// `None` for a path that leads elsewhere, is hidden, is no Markdown
    /// file, or has a name some system cannot keep.
    pub fn parse(text: &str) -> Option<Self> {
        let parts: Vec<&str> = text.split('/').collect();
        let file = parts.last()?;
        let fits = parts.len() <= DEPTH_LIMIT + 1
            && parts.iter().all(|part| is_portable(part))
            && is_note(file);
        fits.then(|| Self(text.to_owned()))
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }

    /// The names of the folders on the way, then the file's.
    pub(crate) fn parts(&self) -> (Vec<&str>, &str) {
        let mut parts: Vec<&str> = self.0.split('/').collect();
        let file = parts.pop().unwrap_or_default();
        (parts, file)
    }

    /// The same place with another file name.
    pub(crate) fn beside(&self, file: &str) -> Self {
        match self.0.rsplit_once('/') {
            Some((folder, _)) => Self(format!("{folder}/{file}")),
            None => Self(file.to_owned()),
        }
    }
}

pub(crate) fn is_note(name: &str) -> bool {
    without_extension(name).is_some_and(|stem| !stem.trim().is_empty())
}

/// The name without `.md`, in any letter case.
pub(crate) fn without_extension(name: &str) -> Option<&str> {
    let at = name.len().checked_sub(EXTENSION.len())?;
    let (stem, extension) = (name.get(..at)?, name.get(at..)?);
    extension.eq_ignore_ascii_case(EXTENSION).then_some(stem)
}

/// Whether every system can keep a file or folder of this name, and means
/// it by that name. Names with a dot in front are hidden: they belong to
/// Phoenix's own folder and to other programs.
pub(crate) fn is_portable(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= NAME_LIMIT
        && !name.starts_with(['.', ' '])
        && !name.ends_with(['.', ' '])
        && !name
            .chars()
            .any(|char| char.is_control() || r#"<>:"/\|?*"#.contains(char))
        && !is_device(name)
        && !is_short_name(name)
}

/// `NUL.md` opens the device, not a file.
fn is_device(name: &str) -> bool {
    let stem = name.split('.').next().unwrap_or(name);
    let stem = stem.trim_end().to_lowercase();
    if DEVICES.contains(&stem.as_str()) {
        return true;
    }
    NUMBERED_DEVICES.iter().any(|device| {
        stem.strip_prefix(device).is_some_and(|number| {
            let mut digits = number.chars();
            // Windows reads the raised digits as digits here.
            digits
                .next()
                .is_some_and(|digit| digit.is_ascii_digit() || "¹²³".contains(digit))
                && digits.next().is_none()
        })
    })
}

/// The short name Windows gives a long one, such as `PHOENI~1`: it would
/// open a file or folder that has another name in every list.
fn is_short_name(name: &str) -> bool {
    let (stem, extension) = name.split_once('.').unwrap_or((name, ""));
    stem.chars().count() <= 8
        && extension.chars().count() <= 3
        && stem.rsplit_once('~').is_some_and(|(_, number)| {
            !number.is_empty() && number.bytes().all(|byte| byte.is_ascii_digit())
        })
}

/// The same for two names that Windows and macOS keep as one: letter case
/// makes no difference, but the Turkish `ı` and `İ` are letters of their
/// own, as they are to Windows.
pub(crate) fn file_key(name: &str) -> String {
    composed(name)
        .chars()
        .flat_map(|char| {
            let own = matches!(char, 'ı' | 'İ');
            own.then_some(char)
                .into_iter()
                .chain(char.to_lowercase().filter(move |_| !own))
        })
        .collect()
}

/// The same for two spellings of one word in a link, whichever of the
/// four letters i is typed.
pub(crate) fn link_key(name: &str) -> String {
    composed(name)
        .chars()
        .flat_map(char::to_lowercase)
        .filter(|char| *char != '\u{307}')
        .map(|char| if char == 'ı' { 'i' } else { char })
        .collect()
}

/// Letters that macOS may hand over as a letter and a mark, as one.
fn composed(name: &str) -> String {
    let mut text = String::with_capacity(name.len());
    for char in name.chars() {
        let joined = text.chars().last().and_then(|last| joined(last, char));
        match joined {
            Some(letter) => {
                text.pop();
                text.push(letter);
            }
            None => text.push(char),
        }
    }
    text
}

/// The letters of the languages Phoenix speaks that are written with the
/// commonest marks. A letter not here stays apart, and only matches itself.
fn joined(letter: char, mark: char) -> Option<char> {
    const JOINED: &[(char, &str, &str)] = &[
        ('\u{300}', "aeiouAEIOU", "àèìòùÀÈÌÒÙ"),
        ('\u{301}', "aeiouAEIOU", "áéíóúÁÉÍÓÚ"),
        ('\u{302}', "aeiouAEIOU", "âêîôûÂÊÎÔÛ"),
        ('\u{303}', "aonAON", "ãõñÃÕÑ"),
        ('\u{306}', "gGиИ", "ğĞйЙ"),
        ('\u{307}', "I", "İ"),
        ('\u{308}', "aeiouAEIOUеЕ", "äëïöüÄËÏÖÜёЁ"),
        ('\u{327}', "csCS", "çşÇŞ"),
    ];
    let (_, plain, whole) = JOINED.iter().find(|(of, _, _)| *of == mark)?;
    let at = plain.chars().position(|char| char == letter)?;
    whole.chars().nth(at)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ordinary_names_in_any_language_are_notes() {
        for path in [
            "a.md",
            "kararlar/ADR-001 Rust çekirdek.md",
            "günlük/2026-12-22.md",
            "İğne ışığı/ŞÖYLE.MD",
            "笔记/会议.md",
            "a.b/c.d.md",
            "console.md",
            "com10.md",
            "nulls/auxiliary.md",
            "yaklaşık ~5 dakika.md",
        ] {
            assert!(NotePath::parse(path).is_some(), "{path}");
        }
    }

    #[test]
    fn paths_that_lead_elsewhere_are_no_notes() {
        for path in [
            "",
            "/a.md",
            "//server/share/a.md",
            "../a.md",
            "a/../../b.md",
            "a/./b.md",
            "a//b.md",
            "a/",
            "C:/a.md",
            "C:a.md",
            r"..\a.md",
            r"a\b.md",
            r"\\?\C:\a.md",
            "~/../a.md/",
        ] {
            assert_eq!(NotePath::parse(path), None, "{path:?}");
        }
    }

    #[test]
    fn names_windows_reads_as_something_else_are_no_notes() {
        for path in [
            "CON.md",
            "con/a.md",
            "nul.tar.md",
            "Aux .md",
            "COM1.md",
            "lpt9/x.md",
            "com¹.md",
            "CONIN$.md",
            "a:gizli.md",
            "a.md:gizli",
            "a.md::$DATA",
            "klasör./a.md",
            "klasör /a.md",
            "a.md.",
            "a.md ",
            "a?.md",
            "a\u{0}.md",
            "a\nb.md",
            "PHOENI~1/a.md",
            "GIT~2/a.md",
        ] {
            assert_eq!(NotePath::parse(path), None, "{path:?}");
        }
    }

    #[test]
    fn hidden_and_other_files_are_no_notes() {
        for path in [
            ".phoenix/a.md",
            "a/.git/b.md",
            ".md",
            " .md",
            "a.txt",
            "a",
            "md",
            &format!("{}.md", "a".repeat(NAME_LIMIT)),
            &format!("{}a.md", "k/".repeat(DEPTH_LIMIT + 1)),
        ] {
            assert_eq!(NotePath::parse(path), None, "{path:?}");
        }
    }

    #[test]
    fn letter_case_makes_no_other_file_and_turkish_i_does() {
        assert_eq!(file_key("KARARLAR.md"), file_key("kararlar.md"));
        assert_eq!(file_key("Ölçüm"), file_key("ÖLÇÜM"));
        assert_eq!(file_key("g\u{306}ün"), file_key("ĞÜN"));
        assert_ne!(file_key("ılık"), file_key("ilik"));
        assert_ne!(file_key("İlik"), file_key("ilik"));
        assert_ne!(file_key("ol"), file_key("öl"));
    }

    #[test]
    fn link_finds_the_word_however_its_i_is_typed() {
        for other in ["ISPARTA", "Isparta", "ısparta", "isparta", "İsparta"] {
            assert_eq!(link_key(other), "isparta", "{other}");
        }
        assert_ne!(link_key("ol"), link_key("öl"));
    }
}
