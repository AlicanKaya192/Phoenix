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

/// Of words somebody said it was more certain, spoken fast and at a distance
/// as well; of those it made up for noise nearly never. Told that commands
/// come, it writes one: "Play music.", "Открой", or a yes.
#[cfg_attr(not(hears), allow(dead_code))]
const HARDLY_SAID: f32 = -0.55;
/// Of more than two words some are right even then, and the agent makes sense
/// of them; not so any more from here on.
#[cfg_attr(not(hears), allow(dead_code))]
const NOT_SAID: f32 = -0.9;

/// The same for what is said to Phoenix, where a yes made of noise would let
/// an agent go on.
#[cfg_attr(not(hears), allow(dead_code))]
pub fn is_no_wish(said: &str, certainty: f32) -> bool {
    is_made_up(said)
        || is_noise(said, certainty)
        || certainty < NOT_SAID
        || (certainty < HARDLY_SAID && is_short(said))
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

/// No more than two words; Chinese and Japanese have no space between them.
#[cfg_attr(not(hears), allow(dead_code))]
fn is_short(said: &str) -> bool {
    let is_joined = |it: char| ('\u{3040}'..='\u{9fff}').contains(&it);
    said.split_whitespace().count() <= 2 && said.chars().filter(|it| is_joined(*it)).count() <= 6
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
            ("Play music.", -0.6),
            ("打开计算器。", -0.57),
            ("Открой", -0.77),
            ("네.", -0.95),
            ("A gente vai fazer isso.", -0.97),
            ("...", -0.58),
        ] {
            assert!(is_no_wish(made_up, certainty), "{made_up}");
        }
        for (said, certainty) in [
            ("Naber?", -0.249),
            ("Play music.", -0.4),
            ("Phoenix, sesibras kız biraz.", -0.585),
            ("元気?今何してるの?", -0.6),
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
