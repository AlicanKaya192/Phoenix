//! How hard a model works on an answer, in the words of its agent's CLI.

const LONGEST_NAME: usize = 20;

/// What can be chosen of the efforts a CLI lists for a model, from the least
/// on; `None` when there is nothing to choose between.
pub fn efforts_to_choose(levels: impl IntoIterator<Item = String>) -> Option<Vec<String>> {
    let levels: Vec<String> = levels
        .into_iter()
        .filter(|level| is_effort(level))
        .collect();
    (levels.len() > 1).then_some(levels)
}

/// Whether `text` can be handed to an agent's CLI as an effort: one word,
/// never readable as an option.
pub fn is_effort(text: &str) -> bool {
    text.len() <= LONGEST_NAME
        && text.starts_with(|first: char| first.is_ascii_lowercase())
        && text
            .chars()
            .all(|char| char.is_ascii_lowercase() || char.is_ascii_digit() || "-_".contains(char))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_a_plain_word_is_an_effort() {
        for word in ["low", "xhigh", "extra-high", "level_2"] {
            assert!(is_effort(word), "{word}");
        }
        let too_long = "a".repeat(LONGEST_NAME + 1);
        for text in [
            "", "--effort", "-low", "high max", "high\n", "High", "a;b", "2", &too_long,
        ] {
            assert!(!is_effort(text), "{text:?}");
        }
    }

    #[test]
    fn what_cannot_be_chosen_is_not_offered() {
        let offered = |levels: &[&str]| efforts_to_choose(levels.iter().map(|&one| one.to_owned()));
        let two = Some(vec!["low".to_owned(), "high".to_owned()]);
        assert_eq!(offered(&["low", "--x", "high"]), two);
        assert_eq!(offered(&["high", "--x"]), None);
        assert_eq!(offered(&[]), None);
    }
}
