//! What is read of an answer, piece by piece.

use crate::reading::is_short_for;

/// The models for every language were made for no more at once.
#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) const LONGEST: usize = 300;
/// So the first words come soon.
const LONGEST_FIRST: usize = 120;

/// The answer in pieces that are read one after the other, at the ends of
/// sentences where there are any. None is longer than `longest`.
pub fn pieces(text: &str, longest: usize) -> Vec<String> {
    let mut pieces: Vec<String> = Vec::new();
    for sentence in text.lines().flat_map(sentences) {
        for part in within(sentence, longest) {
            let longest = if pieces.len() <= 1 {
                LONGEST_FIRST.min(longest)
            } else {
                longest
            };
            match pieces.last_mut() {
                Some(last) if last.chars().count() + part.chars().count() < longest => {
                    last.push(' ');
                    last.push_str(&part);
                }
                _ => pieces.push(part),
            }
        }
    }
    pieces
}

fn sentences(line: &str) -> Vec<&str> {
    let mut found = Vec::new();
    let mut from = 0;
    let mut before = ' ';
    for (at, letter) in line.char_indices() {
        let ends = matches!(before, '.' | '!' | '?' | '…')
            && !line[from..at]
                .split_whitespace()
                .last()
                .is_some_and(is_short_for);
        // In Japanese and Chinese no space follows.
        let ends = ends || matches!(before, '。' | '！' | '？') && !"」』”’）".contains(letter);
        if ends && (letter.is_whitespace() || !matches!(before, '.' | '!' | '?' | '…')) {
            found.push(line[from..at].trim());
            from = at;
        }
        before = letter;
    }
    found.push(line[from..].trim());
    found.retain(|it| !it.is_empty());
    found
}

/// A sentence that is too long, where one breathes in it, or else at its
/// words.
fn within(sentence: &str, longest: usize) -> Vec<String> {
    let mut parts = Vec::new();
    let mut rest: Vec<&str> = sentence.split_whitespace().collect();
    loop {
        let mut length = 0;
        let fit = rest
            .iter()
            .take_while(|word| {
                length += word.chars().count() + 1;
                length <= longest
            })
            .count();
        if fit == rest.len() {
            parts.push(rest.join(" "));
            return parts;
        }
        let breath = rest[..fit]
            .iter()
            .rposition(|word| word.ends_with([',', ';', ':']))
            .map(|at| at + 1);
        // A word that is too long by itself has to go somewhere.
        let after = rest.split_off(breath.unwrap_or(fit).max(1));
        parts.push(rest.join(" "));
        rest = after;
    }
}

/// An answer without what only the eye makes something of: signs of its form,
/// addresses and code.
pub fn plain(text: &str) -> String {
    let mut lines = Vec::new();
    let mut is_code = false;
    for line in text.lines() {
        let line = line.trim();
        if line.starts_with("```") || line.starts_with("~~~") {
            is_code = !is_code;
        } else if !is_code && !is_rule(line) {
            lines.push(spoken_line(line));
        }
    }
    lines.retain(|line| !line.is_empty());
    lines.join("\n")
}

/// A line that only separates, also that below the head of a table.
fn is_rule(line: &str) -> bool {
    line.len() >= 3 && line.chars().all(|it| "-*_=|: ".contains(it))
}

fn spoken_line(line: &str) -> String {
    let line = line.trim_start_matches(['#', '>', ' ']);
    let line = ["- [ ] ", "- [x] ", "- ", "* ", "+ ", "• "]
        .iter()
        .find_map(|mark| line.strip_prefix(mark))
        .unwrap_or(line);
    // Between two numbers it is said; elsewhere it is a sign of the form.
    let line = without_addresses(&names_of_links(line)).replace(" * ", " × ");
    let line: String = line
        .chars()
        .filter(|it| !matches!(it, '*' | '`' | '~') && !is_picture(*it))
        .map(|it| if matches!(it, '_' | '|') { ' ' } else { it })
        .collect();
    let line = line.split_whitespace().collect::<Vec<_>>().join(" ");
    if line.chars().any(char::is_alphanumeric) {
        ended(line)
    } else {
        String::new()
    }
}

/// Each line is a sentence of its own, or a list is read in one breath.
fn ended(mut line: String) -> String {
    if line.ends_with(char::is_alphanumeric) || line.ends_with([')', '"', '\'', '”']) {
        line.push('.');
    }
    line
}

/// `[name](address)` becomes `name`.
fn names_of_links(line: &str) -> String {
    let mut out = String::new();
    let mut rest = line;
    while let Some(from) = rest.find('[') {
        let link = rest[from + 1..].split_once("](").and_then(|(name, after)| {
            (!name.contains('['))
                .then(|| after.split_once(')'))
                .flatten()
                .map(|(_, after)| (name, after))
        });
        let Some((name, after)) = link else {
            out.push_str(&rest[..=from]);
            rest = &rest[from + 1..];
            continue;
        };
        out.push_str(rest[..from].trim_end_matches('!'));
        out.push_str(name);
        rest = after;
    }
    out + rest
}

fn without_addresses(line: &str) -> String {
    line.split(' ')
        .filter(|word| !is_address(word))
        .collect::<Vec<_>>()
        .join(" ")
}

/// A page with its path, or the path of a file. The name of a page alone is
/// said as well as any other.
fn is_address(word: &str) -> bool {
    let word = word.trim_start_matches(['(', '"', '\'', '`', '<']);
    // A day, a share or a time has no letter in it.
    if !word.contains(char::is_alphabetic) {
        return false;
    }
    let host = word.split_once('/').map(|(host, _)| host);
    let is_drive = |it: &str| it.starts_with(|first: char| first.is_ascii_alphabetic());
    word.contains("://")
        || word.starts_with("www.")
        || word.get(1..3) == Some(":\\") && is_drive(word)
        || word.get(1..3) == Some(":/") && is_drive(word)
        || host.is_some_and(|host| host.contains('.') && !host.ends_with('.'))
        || word.starts_with("~/")
        || word.matches(['/', '\\']).count() >= 2
}

fn is_picture(letter: char) -> bool {
    matches!(letter, '\u{2190}'..='\u{21ff}' | '\u{2300}'..='\u{23ff}' | '\u{2500}'..='\u{2bff}'
        | '\u{fe0f}' | '\u{200d}' | '\u{1f000}'..='\u{1faff}')
}

const TURKISH: &[&str] = &[
    "ve", "bir", "bu", "için", "da", "de", "ile", "mi", "mı", "ne", "var", "yok", "çok", "ama",
    "şu", "daha", "gibi", "değil", "evet", "hayır", "tamam", "ben", "sen", "olarak", "şu", "an",
    // "On" is a word of both; what stands beside it is not.
    "saat", "yüzde", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz", "yirmi", "otuz",
    "kırk", "elli", "lira", "derece",
];
const ENGLISH: &[&str] = &[
    "the", "and", "is", "are", "to", "of", "a", "in", "it", "you", "i", "that", "for", "with",
    "this", "not", "have", "was", "on", "yes", "no", "your", "can", "what",
];

/// Whether an answer is Turkish or English; `meant` where it does not show.
pub fn language_of<'a>(text: &str, meant: &'a str) -> &'a str {
    // The words of other languages are not known here, and some are English
    // ones too: "was" and "in" are German.
    if !matches!(meant, "tr" | "en") {
        return meant;
    }
    let words: Vec<String> = text
        .split(|it: char| !it.is_alphanumeric())
        .map(str::to_lowercase)
        .collect();
    let count = |known: &[&str]| {
        words
            .iter()
            .filter(|it| known.contains(&it.as_str()))
            .count()
    };
    let is_turkish = text
        .chars()
        .filter(|it| "ğĞşŞıİçÇöÖüÜ".contains(*it))
        .count();
    match (count(TURKISH) + is_turkish).cmp(&count(ENGLISH)) {
        std::cmp::Ordering::Greater => "tr",
        std::cmp::Ordering::Less => "en",
        std::cmp::Ordering::Equal => meant,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn addresses_and_paths_are_left_out_and_what_only_looks_like_one_is_read() {
        for (text, read) in [
            ("Sayfayı açtım: github.com/ornek/phoenix", "Sayfayı açtım:"),
            ("www.ornek.com açık.", "açık."),
            ("Resim `C:\\Resimler\\ev.png` içinde.", "Resim içinde."),
            ("Not src/ada/Ada.tsx dosyasında.", "Not dosyasında."),
            (
                "github.com açık ve/veya hazır.",
                "github.com açık ve/veya hazır.",
            ),
            ("3/4 oldu.", "3/4 oldu."),
            ("25/12/2026 günü", "25/12/2026 günü."),
            ("11.073/11.500 puan", "11.073/11.500 puan."),
            ("5 * 3 = 15", "5 × 3 = 15."),
        ] {
            assert_eq!(plain(text), read);
        }
    }

    #[test]
    fn first_piece_is_short_and_none_is_too_long() {
        let sentence = "Bu cümle okunacak kadar uzun, ama o kadar da değil.";
        let text = [sentence; 20].join(" ");

        let pieces = pieces(&text, LONGEST);

        assert!(pieces[0].chars().count() <= LONGEST_FIRST);
        assert!(pieces.iter().all(|it| it.chars().count() <= LONGEST));
        assert_eq!(pieces.join(" "), text);
    }

    #[test]
    fn sentence_without_an_end_is_read_in_parts() {
        let text = ["kelime"; 200].join(" ");

        let pieces = pieces(&text, LONGEST);

        assert!(pieces.len() > 1);
        assert!(pieces.iter().all(|it| it.chars().count() <= LONGEST));
        assert_eq!(pieces.join(" "), text);
        assert_eq!(super::pieces(" \n ", LONGEST), Vec::<String>::new());
    }

    #[test]
    fn sentence_that_is_too_long_is_parted_where_one_breathes() {
        let text = "Önce dosyayı açtım, sonra adını değiştirdim ve kaydettim.";
        assert_eq!(
            pieces(text, 45),
            [
                "Önce dosyayı açtım,",
                "sonra adını değiştirdim ve kaydettim."
            ]
        );
        assert_eq!(pieces("çekoslovakyalı bir", 5), ["çekoslovakyalı", "bir"]);
    }

    #[test]
    fn point_inside_a_number_ends_no_sentence() {
        assert_eq!(
            sentences("Sürüm 3.14 çıktı. Kur!"),
            ["Sürüm 3.14 çıktı.", "Kur!"]
        );
        assert_eq!(
            sentences("Dr. Ahmet geldi. Otur."),
            ["Dr. Ahmet geldi.", "Otur."]
        );
    }

    #[test]
    fn only_what_can_be_said_is_left() {
        let answer = "## Bitti ✅\n\n**Paint** açık; `ev.png` [burada](C:/ev.png).\n- süt\n- ekmek\n\n---\n```sh\nrm -rf x\n```\n| Ad | Yaş |\n|---|---|\nBak: https://ornek.com/a_b şimdi";

        assert_eq!(
            plain(answer),
            "Bitti.\nPaint açık; ev.png burada.\nsüt.\nekmek.\nAd Yaş.\nBak: şimdi."
        );
        assert_eq!(plain("a[0] ve [b] kalır"), "a[0] ve [b] kalır.");
    }

    #[test]
    fn language_is_that_of_the_words() {
        assert_eq!(language_of("The file is ready.", "tr"), "en");
        assert_eq!(language_of("Dosya hazır, bakabilirsin.", "en"), "tr");
        assert_eq!(language_of("Saat 12:00", "en"), "tr");
        assert_eq!(language_of("Saat on iki.", "tr"), "tr");
        assert_eq!(language_of("Turn it on.", "tr"), "en");
        assert_eq!(language_of("Paint", "tr"), "tr");
        assert_eq!(language_of("Paint", "en"), "en");
        assert_eq!(language_of("Was ist in der Datei?", "de"), "de");
    }
}
