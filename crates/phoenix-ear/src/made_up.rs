//! What the model writes where nobody says anything: it learned from films,
//! and there such sentences stand over silence and noise.

/// By their letters alone.
const MADE_UP: &[&str] = &[
    "izlediğiniziçinteşekkürederim",
    "izlediğiniziçinteşekkürederiz",
    "izlediğiniziçinteşekkürler",
    "beniizlediğiniziçinteşekkürederim",
    "dinlediğiniziçinteşekkürederim",
    "dinlediğiniziçinteşekkürler",
    "aboneolmayıunutmayın",
    "birsonrakivideodagörüşmeküzere",
    "altyazımk",
    "altyazı",
    "thanksforwatching",
    "thankyouforwatching",
    "thankyousomuchforwatching",
    "pleasesubscribe",
    "dontforgettosubscribe",
    "subtitlesbytheamaraorgcommunity",
];

pub fn is_made_up(said: &str) -> bool {
    let letters: String = said
        .replace('İ', "i")
        .to_lowercase()
        .chars()
        .filter(|it| it.is_alphabetic())
        .collect();
    MADE_UP.contains(&letters.as_str())
}
