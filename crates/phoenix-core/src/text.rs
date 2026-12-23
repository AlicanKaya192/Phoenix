//! Text that came from elsewhere, made fit for the window.

use crate::guidelines::{is_invisible, single_spaced};

/// One line of the text, without what does not show, cut to `limit` letters.
/// `hide` takes the secrets out of it.
pub(crate) fn one_line(text: &str, limit: usize, hide: impl Fn(&str) -> String) -> String {
    let visible: String = text
        .chars()
        .filter(|char| char.is_whitespace() || !is_invisible(*char))
        .collect();
    // Before anything is cut: a part of a secret would not be recognised.
    let words = single_spaced(&hide(&visible));
    if words.chars().count() <= limit {
        return words;
    }
    let start: String = words.chars().take(limit - 1).collect();
    format!("{}…", start.trim_end())
}
