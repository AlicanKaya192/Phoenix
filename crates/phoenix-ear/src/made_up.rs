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
    "untertitelungdeszdf",
    "soustitragesociétéradiocanada",
    "ご視聴ありがとうございました",
    "продолжениеследует",
    "субтитрысделалdimatorzok",
    "优优独播剧场yoyotelevisionseriesexclusive",
];
/// What it writes for keys, breath and hiss, and people say as well.
#[cfg_attr(not(hears), allow(dead_code))]
const MAYBE_MADE_UP: &[&str] = &[
    "evet",
    "you",
    "thankyou",
    "vielendank",
    "amen",
    "musik",
    "terimakasih",
    "はい",
    "감사합니다",
    "obrigado",
    "eaí",
    "спасибо",
    "好",
];
/// The mean logarithm of how likely its words were to the model. Said by
/// somebody, those above were at -0.21 or higher; made up for keys and hiss,
/// at -0.34 or lower in all languages but Indonesian.
#[cfg_attr(not(hears), allow(dead_code))]
const UNSURE: f32 = -0.3;

pub fn is_made_up(said: &str) -> bool {
    MADE_UP.contains(&letters(said).as_str())
}

/// Whether nobody said this, going by how certain the model was of it.
#[cfg_attr(not(hears), allow(dead_code))]
pub fn is_noise(said: &str, certainty: f32) -> bool {
    let letters = letters(said);
    let is_empty = !said.chars().any(char::is_alphanumeric);
    is_empty || (certainty < UNSURE && MAYBE_MADE_UP.contains(&letters.as_str()))
}

/// By these alone it is known again, however it is written.
fn letters(said: &str) -> String {
    said.replace('İ', "i")
        .to_lowercase()
        .chars()
        .filter(|it| it.is_alphabetic())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn end_of_a_film_is_never_said_in_any_language() {
        for made_up in [
            "Untertitelung des ZDF, 2020",
            "Sous-titrage Société Radio-Canada",
            "ご視聴ありがとうございました",
            "Продолжение следует...",
            "Altyazı M.K.",
        ] {
            assert!(is_made_up(made_up), "{made_up}");
        }
        assert!(!is_made_up("Vielen Dank."));
    }

    #[test]
    fn thanks_are_noise_only_when_the_model_was_not_certain() {
        for (said, by_somebody, for_noise) in [
            ("Vielen Dank.", -0.146, -0.679),
            ("감사합니다.", -0.026, -0.524),
            ("はい", -0.206, -0.337),
            ("Evet.", -0.063, -0.624),
        ] {
            assert!(!is_noise(said, by_somebody), "{said}");
            assert!(is_noise(said, for_noise), "{said}");
        }
        // The model is as unsure of other short words, and people say those.
        assert!(!is_noise("좋아요.", -0.517));
        assert!(!is_noise("125", -0.9));
        assert!(is_noise("...", -0.01));
    }
}
