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
    "субтитрысоздавалdimatorzok",
    "优优独播剧场yoyotelevisionseriesexclusive",
    "请不吝点赞订阅转发打赏支持明镜与点点",
    "acidadenobrasil",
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

/// Of words somebody said it was more certain than this, spoken fast and at a
/// distance as well. What is not clear above it is for the agent, which makes
/// sense of much: "Klo target" is "Klod'a geç".
#[cfg_attr(not(hears), allow(dead_code))]
const NOT_SAID: f32 = -0.9;
/// What lets an agent go on has to be heard clearly.
#[cfg_attr(not(hears), allow(dead_code))]
const YES: &[&str] = &[
    "tamam", "olur", "yes", "yeah", "okay", "ok", "ja", "oui", "ya", "sim", "да", "네", "예", "응",
    "うん", "是", "是的", "好的", "对", "可以",
];

/// The same for what is said to Phoenix, where a noise is not to be a yes.
#[cfg_attr(not(hears), allow(dead_code))]
pub fn is_no_wish(said: &str, certainty: f32) -> bool {
    is_made_up(said)
        || is_noise(said, certainty)
        || certainty < NOT_SAID
        || (certainty < UNSURE && YES.contains(&letters(said).as_str()))
}

/// Words it was told it knows best of all: said by somebody, and fast, they
/// were at -0.28 or higher, and made up for a noise at -0.42 or lower.
#[cfg_attr(not(hears), allow(dead_code))]
const ECHO: f32 = -0.35;

/// Whether these are words the model was told, for want of any it heard.
#[cfg_attr(not(hears), allow(dead_code))]
pub fn is_echo(said: &str, certainty: f32, told: &str) -> bool {
    certainty < ECHO && letters(told).contains(&letters(said))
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
    fn a_wish_is_nothing_a_noise_was_taken_for() {
        // As measured for hiss, hum and knocks, in the other languages.
        for (made_up, certainty) in [
            ("Terima kasih.", -0.6),
            ("네.", -0.95),
            ("Ja.", -0.5),
            ("A gente vai fazer isso.", -0.97),
            ("...", -0.58),
        ] {
            assert!(is_no_wish(made_up, certainty), "{made_up}");
        }
        for (said, certainty) in [
            ("Naber?", -0.249),
            ("Ja.", -0.1),
            ("Klo target.", -0.7),
            ("Phoenix, sesibras kız.", -0.585),
        ] {
            assert!(!is_no_wish(said, certainty), "{said}");
        }
    }

    #[test]
    fn what_the_model_was_told_was_said_only_where_it_is_certain() {
        let told = " Phoenix, naber? Play music on Spotify.";
        assert!(is_echo("Play music on Spotify.", -0.42, told));
        assert!(!is_echo("Play music on Spotify.", -0.08, told));
        assert!(!is_echo("Naber?", -0.28, told));
        assert!(!is_echo("Play music on the radio.", -0.42, told));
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
