//! Names that are not said as Turkish would read them.

/// The programs and sites one speaks of with Phoenix, as they are written and
/// as they are said.
const NAMES: &[(&str, &str)] = &[
    ("phoenix", "finiks"),
    ("claude", "klod"),
    ("codex", "kodeks"),
    ("gemini", "cemini"),
    ("openai", "opın ey ay"),
    ("google", "gugıl"),
    ("chrome", "krom"),
    ("edge", "ec"),
    ("firefox", "fayrfoks"),
    ("youtube", "yutup"),
    ("spotify", "spotifay"),
    ("netflix", "netfliks"),
    ("paint", "peynt"),
    ("word", "vörd"),
    ("excel", "eksel"),
    ("powerpoint", "pavırpoynt"),
    ("windows", "vindovs"),
    ("github", "githab"),
    ("discord", "diskord"),
    ("whatsapp", "vatsap"),
    ("instagram", "instagram"),
    ("facebook", "feysbuk"),
    ("steam", "stim"),
    ("python", "paytın"),
    ("obsidian", "obsidyen"),
];

/// `text` with those names spelled as they sound; what is put behind one
/// stays: "Paint'i" is "peynt'i".
pub fn as_said_in_turkish(text: &str) -> String {
    text.split(' ').map(word).collect::<Vec<_>>().join(" ")
}

fn word(word: &str) -> String {
    let from = word.find(char::is_alphanumeric).unwrap_or(word.len());
    let (before, rest) = word.split_at(from);
    let to = rest
        .find(|it: char| !it.is_alphanumeric())
        .unwrap_or(rest.len());
    let (name, after) = rest.split_at(to);
    NAMES
        .iter()
        .find(|(written, _)| name.eq_ignore_ascii_case(written))
        .map_or_else(
            || word.to_owned(),
            |(_, said)| format!("{before}{said}{after}"),
        )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_whole_names_are_spelled_as_they_sound() {
        for (text, said) in [
            ("Paint'i açtım.", "peynt'i açtım."),
            ("(YouTube) ve CLAUDE,", "(yutup) ve klod,"),
            ("Wordpress açık", "Wordpress açık"),
            ("Ödev — hazır", "Ödev — hazır"),
            ("", ""),
        ] {
            assert_eq!(as_said_in_turkish(text), said);
        }
    }
}
