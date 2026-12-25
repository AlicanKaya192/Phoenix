//! The languages Phoenix can be dictated to in: those of its own interface.

/// The letters of each and the word the model has for it. See `lang_to_id`
/// in its `generation_config.json`.
const LANGUAGES: [(&str, i64); 10] = [
    ("tr", 50_268),
    ("en", 50_259),
    ("de", 50_261),
    ("fr", 50_265),
    ("id", 50_275),
    ("ja", 50_266),
    ("ko", 50_264),
    ("pt", 50_267),
    ("ru", 50_263),
    ("zh", 50_260),
];

/// The letters again, once it is known that they are one of these.
pub fn known(letters: &str) -> Option<&'static str> {
    find(letters).map(|(letters, _)| letters)
}

#[cfg_attr(not(hears), allow(dead_code))]
pub(crate) fn word_of(letters: &str) -> Option<i64> {
    find(letters).map(|(_, word)| word)
}

fn find(letters: &str) -> Option<(&'static str, i64)> {
    LANGUAGES.into_iter().find(|(it, _)| *it == letters)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_language_of_the_interface_is_known_and_no_other() {
        for letters in ["tr", "en", "de", "fr", "id", "ja", "ko", "pt", "ru", "zh"] {
            assert_eq!(known(letters), Some(letters));
        }
        assert_eq!(known("pt-BR"), None);
        assert_eq!(known("xx"), None);
        // One word too far, and it writes Turkish in Polish.
        assert_eq!(word_of("tr"), Some(50_268));
        assert_eq!(word_of("id"), Some(50_275));
    }
}
