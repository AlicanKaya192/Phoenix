//! A file's text on its way to the editor and back. The editor knows only
//! line feeds; what the file had at the end of each line and before the
//! first stays as it was.

const BYTE_ORDER_MARK: &str = "\u{feff}";
const LINE_FEED: &str = "\n";

/// The text of a file; `None` when the bytes are no text.
pub(super) fn decoded(bytes: &[u8]) -> Option<&str> {
    std::str::from_utf8(bytes).ok().filter(|text| is_text(text))
}

pub(super) fn is_text(text: &str) -> bool {
    !text.contains('\0')
}

/// As the editor holds it.
pub(super) fn for_editor(text: &str) -> String {
    without_mark(text).replace("\r\n", "\n").replace('\r', "\n")
}

/// `edited` as it goes into the file that holds `old`. Lines nobody touched
/// keep their own ending; the others get the one most of the file has.
pub(super) fn for_file(old: &str, edited: &str) -> String {
    let edited = for_editor(edited);
    let old_lines = lines(without_mark(old));
    let new_lines = lines(&edited);
    let is_same = |(old, new): &(&Line, &Line)| old.text == new.text;
    let before = old_lines.iter().zip(&new_lines).take_while(is_same).count();
    let after = old_lines[before..]
        .iter()
        .rev()
        .zip(new_lines[before..].iter().rev())
        .take_while(is_same)
        .count();
    let usual = usual_ending(&old_lines);
    let mut file = String::new();
    if old.starts_with(BYTE_ORDER_MARK) {
        file.push_str(BYTE_ORDER_MARK);
    }
    for (at, line) in new_lines.iter().enumerate() {
        let kept = if at < before {
            Some(&old_lines[at])
        } else if at >= new_lines.len() - after {
            Some(&old_lines[old_lines.len() - (new_lines.len() - at)])
        } else {
            None
        };
        file.push_str(line.text);
        if !line.ending.is_empty() {
            let ending = kept.map_or("", |old| old.ending);
            file.push_str(if ending.is_empty() { usual } else { ending });
        }
    }
    file
}

/// A line and what ends it: nothing, for a last line without an ending.
#[derive(Debug, PartialEq, Eq)]
struct Line<'a> {
    text: &'a str,
    ending: &'a str,
}

fn lines(text: &str) -> Vec<Line<'_>> {
    let mut lines = Vec::new();
    let mut rest = text;
    while !rest.is_empty() {
        let end = rest.find(['\r', '\n']).unwrap_or(rest.len());
        let length = if rest[end..].starts_with("\r\n") {
            2
        } else {
            usize::from(end < rest.len())
        };
        lines.push(Line {
            text: &rest[..end],
            ending: &rest[end..end + length],
        });
        rest = &rest[end + length..];
    }
    lines
}

fn usual_ending<'a>(lines: &[Line<'a>]) -> &'a str {
    let count = |ending: &str| lines.iter().filter(|line| line.ending == ending).count();
    ["\r\n", "\r"]
        .into_iter()
        .filter(|ending| count(ending) > count(LINE_FEED))
        .max_by_key(|ending| count(ending))
        .unwrap_or(LINE_FEED)
}

fn without_mark(text: &str) -> &str {
    text.strip_prefix(BYTE_ORDER_MARK).unwrap_or(text)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_change_keeps_the_mark_and_the_line_endings_of_the_file() {
        for (old, edited, expected) in [
            ("a\nb\n", "a\nc\n", "a\nc\n"),
            ("a\r\nb\r\n", "a\nc\nd\n", "a\r\nc\r\nd\r\n"),
            ("\u{feff}a\r\nb", "a\nc", "\u{feff}a\r\nc"),
            ("a\rb\r", "a\nx\nb\n", "a\rx\rb\r"),
            // Only the lines in between may change.
            ("a\r\nb\nc\r\nd\n", "a\nX\nc\nd\n", "a\r\nX\nc\r\nd\n"),
            ("a\r\nb\r\nc\n", "yeni\na\nb\nc\n", "yeni\r\na\r\nb\r\nc\n"),
            ("a\r\nb\r\nc\n", "a\nc\n", "a\r\nc\n"),
            // The last line gets an ending when the user gives it one.
            ("a\r\nb", "a\nb\n", "a\r\nb\r\n"),
            ("a\r\nb\r\n", "a\nb", "a\r\nb"),
            ("", "a\nb\n", "a\nb\n"),
            ("a\r\n", "", ""),
            ("a\r\na\r\na\r\n", "a\na\n", "a\r\na\r\n"),
        ] {
            assert_eq!(for_file(old, edited), expected, "{old:?} -> {edited:?}");
        }
    }

    #[test]
    fn a_text_nobody_changed_gives_the_same_bytes() {
        for old in [
            "",
            "\u{feff}",
            "a",
            "a\r\n\r\nb\n\rc\r",
            "\u{feff}---\r\nname: x\r\n---\n",
        ] {
            assert_eq!(for_file(old, &for_editor(old)), old, "{old:?}");
        }
    }

    #[test]
    fn bytes_that_are_no_text_are_told_apart() {
        assert_eq!(decoded("ışık".as_bytes()), Some("ışık"));
        assert_eq!(decoded(b"a\0b"), None);
        assert_eq!(decoded(&[0xff, 0xfe, 0x61, 0x00]), None);
    }
}
