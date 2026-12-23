//! Finding words in messages the way a person types them: case, Turkish
//! dotted and dotless i and the usual accents make no difference.

use phoenix_protocol::SnippetPart;

/// How much of the message is shown before and after the first word found.
const BEFORE: usize = 40;
const AFTER: usize = 140;
const CUT: char = '…';

/// The words searched for. A message matches when it holds every one.
#[derive(Debug, Clone)]
pub struct SearchWords(Vec<Vec<char>>);

impl SearchWords {
    /// `None` when `query` holds no word to look for.
    pub fn new(query: &str) -> Option<Self> {
        let words: Vec<Vec<char>> = query
            .split_whitespace()
            .map(|word| word.chars().map(folded).collect())
            .collect();
        (!words.is_empty()).then_some(Self(words))
    }

    /// The part of `text` around the first word found, cut to fit one line;
    /// `None` when a word is missing.
    pub fn snippet(&self, text: &str) -> Option<Vec<SnippetPart>> {
        let shown: Vec<char> = text.chars().map(on_one_line).collect();
        let searched: Vec<char> = shown.iter().copied().map(folded).collect();
        let first = self.first_in(&searched)?;

        let start = first.saturating_sub(BEFORE);
        let end = (first + AFTER).min(shown.len());
        let mut is_hit = vec![false; shown.len()];
        for word in &self.0 {
            let mut from = start;
            while let Some(at) = find(&searched[..end], word, from) {
                is_hit[at..at + word.len()].fill(true);
                from = at + word.len();
            }
        }

        let mut parts: Vec<SnippetPart> = Vec::new();
        let mut push = |letter: char, hit: bool| match parts.last_mut() {
            Some(part) if part.hit == hit => part.text.push(letter),
            _ => parts.push(SnippetPart {
                text: letter.to_string(),
                hit,
            }),
        };
        if start > 0 {
            push(CUT, false);
        }
        for at in start..end {
            push(shown[at], is_hit[at]);
        }
        if end < shown.len() {
            push(CUT, false);
        }
        Some(parts)
    }
}

impl SearchWords {
    /// Where the first word found begins in `text`, in characters; `None`
    /// when a word is missing.
    pub fn first_place(&self, text: &str) -> Option<usize> {
        let searched: Vec<char> = text.chars().map(on_one_line).map(folded).collect();
        self.first_in(&searched)
    }

    fn first_in(&self, searched: &[char]) -> Option<usize> {
        self.0.iter().try_fold(usize::MAX, |first, word| {
            find(searched, word, 0).map(|at| at.min(first))
        })
    }
}

fn find(text: &[char], word: &[char], from: usize) -> Option<usize> {
    text.get(from..)?
        .windows(word.len())
        .position(|window| window == word)
        .map(|at| from + at)
}

fn on_one_line(letter: char) -> char {
    if letter.is_whitespace() { ' ' } else { letter }
}

/// One letter for one letter, so a place in the folded text is the same
/// place in the text shown.
fn folded(letter: char) -> char {
    match letter.to_lowercase().next().unwrap_or(letter) {
        'ı' | 'î' | 'í' | 'ì' | 'ï' => 'i',
        'ç' | 'ć' => 'c',
        'ğ' => 'g',
        'ö' | 'ô' | 'ó' | 'ò' | 'õ' => 'o',
        'ş' => 's',
        'ü' | 'û' | 'ú' | 'ù' => 'u',
        'â' | 'ä' | 'á' | 'à' | 'ã' => 'a',
        'é' | 'è' | 'ê' | 'ë' => 'e',
        'ñ' => 'n',
        lower => lower,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The snippet with what was found in brackets.
    fn found(query: &str, text: &str) -> Option<String> {
        let parts = SearchWords::new(query)?.snippet(text)?;
        Some(
            parts
                .iter()
                .map(|part| match part.hit {
                    true => format!("[{}]", part.text),
                    false => part.text.clone(),
                })
                .collect(),
        )
    }

    #[test]
    fn turkish_letters_are_found_however_they_are_typed() {
        for (query, text, expected) in [
            (
                "kaydırma",
                "Sayfa KAYDIRMA hatası",
                "Sayfa [KAYDIRMA] hatası",
            ),
            ("kaydirma", "kaydırma", "[kaydırma]"),
            (
                "istanbul",
                "İSTANBUL ve ISTANBUL",
                "[İSTANBUL] ve [ISTANBUL]",
            ),
            ("ŞİFRE", "şifre alanı", "[şifre] alanı"),
            ("olcum", "Ölçüm bitti", "[Ölçüm] bitti"),
        ] {
            assert_eq!(found(query, text).as_deref(), Some(expected), "{query}");
        }
        assert_eq!(found("ölçü", "olmadı"), None);
    }

    #[test]
    fn every_word_must_be_in_the_message_in_any_order() {
        assert_eq!(
            found("test  geri", "geri tuşunun testi, geri dön").as_deref(),
            Some("[geri] tuşunun [test]i, [geri] dön")
        );
        assert_eq!(found("geri yok", "geri tuşu"), None);
        assert!(SearchWords::new("  \n ").is_none());
    }

    #[test]
    fn long_message_is_cut_around_the_first_word_and_kept_on_one_line() {
        let text = format!("{}\nbulunan söz\n{}", "a".repeat(300), "b".repeat(300));

        let shown = found("bulunan", &text).expect("the word is there");

        assert!(shown.starts_with("…aaa"), "{shown}");
        assert!(shown.contains("a [bulunan] söz b"), "{shown}");
        assert!(shown.ends_with("b…"), "{shown}");
        assert!(shown.chars().count() < 200, "{shown}");
    }
}
