//! Names and English words in a Turkish sentence, which are not said as
//! Turkish would read them.

use crate::english::sounds_like;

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

/// Letters no Turkish word has beside each other, or at all.
const NOT_TURKISH: &[&str] = &[
    "q", "w", "x", "ck", "ph", "ee", "oo", "ou", "tch", "ght", "tion", "sch",
];
const NOT_TURKISH_AT_THE_START: &[&str] = &["sh", "th", "ch", "kn"];
const NOT_TURKISH_AT_THE_END: &[&str] = &[
    "sh", "th", "ch", "ll", "ss", "gh", "ny", "ly", "dy", "ry", "ty", "ky", "ing",
];
/// Turkish all the same, by how they begin.
const TURKISH: &str = "koo zool reel reesk teess müteess miting doping holding brifing smoking \
     karting";
/// English words in the names of games, groups, songs and programs that look
/// like Turkish ones. Those that are Turkish as well, such as "top", "red" and
/// "boy", are left out.
const ENGLISH: &str = "action alien android angel battle best big bird blue board build camera \
     car center champion channel chat city classic clean club code coin cold combat company \
     control cyber dance dark day dead death desktop devil digital dragon dream drive driver \
     earth effect epic escape evil family fast fighter file fire first force forest fortnite \
     future galaxy game gamer gamers games gaming garden ghost girl golden guard guitar hard \
     heart hello hero heroes home hot human hunter ice iron island jump just king kingdom last \
     league legend legends life light line lion little live lost love magic mail map media \
     minecraft mobile monster music never new news night old online open over people pirate \
     play player players point power prime prince pro project punk race racing remote rise river \
     road rock royal run runner save science scream sea search secret service silent simulator smart \
     social song space steal steel stone store storm strike strong studio survival system team \
     theme time tomb travel true ultimate united video village voice war warrior water wild wind \
     winter wolf world zero zombie zone";
/// Small words of English that are said with others only.
const BETWEEN: &[&str] = &[
    "be", "the", "of", "to", "my", "you", "and", "for", "is", "we", "our",
];

/// `text` with those spelled as they sound; what is put behind one stays:
/// "Paint'i" is "peynt'i".
pub fn as_said_in_turkish(text: &str) -> String {
    let words: Vec<Word> = text.split(' ').map(Word::of).collect();
    let mut is_english: Vec<bool> = words.iter().map(Word::looks_english).collect();
    // A name of several words is English as a whole: "Be Quiet Gamer Zone".
    let mut from = 0;
    while from < words.len() {
        let mut to = from + 1;
        while to < words.len() && words[to - 1].goes_on_with(&words[to]) {
            to += 1;
        }
        // More than half of them: a Turkish name may have one such word in it,
        // and "Phoenix Ajan" is none.
        let found = words[from..to]
            .iter()
            .filter(|it| it.known().is_none() && it.looks_english())
            .count();
        if found * 2 > to - from {
            is_english[from..to].fill(true);
        }
        from = to;
    }
    for at in 0..words.len() {
        let is_beside = |other: Option<usize>| {
            other.is_some_and(|it| words.get(it).is_some_and(Word::looks_english))
        };
        if BETWEEN.contains(&words[at].small.as_str())
            && (is_beside(at.checked_sub(1)) || is_beside(Some(at + 1)))
        {
            is_english[at] = true;
        }
    }
    let said: Vec<String> = words
        .iter()
        .zip(is_english)
        .map(|(word, is_english)| word.said(is_english))
        .collect();
    said.join(" ")
}

/// A word without what is around it and put behind it.
struct Word<'a> {
    before: &'a str,
    name: &'a str,
    after: &'a str,
    small: String,
}

impl<'a> Word<'a> {
    fn of(word: &'a str) -> Self {
        let from = word.find(char::is_alphanumeric).unwrap_or(word.len());
        let (before, rest) = word.split_at(from);
        let to = rest
            .find(|it: char| !it.is_alphanumeric())
            .unwrap_or(rest.len());
        let (name, after) = rest.split_at(to);
        Self {
            before,
            name,
            after,
            small: name.to_ascii_lowercase(),
        }
    }

    fn known(&self) -> Option<&'static str> {
        NAMES
            .iter()
            .find(|(written, _)| self.small == *written)
            .map(|(_, said)| *said)
    }

    /// It may be English at all. What is all in large letters is spelled out,
    /// or said as it is.
    fn is_plain(&self) -> bool {
        let is_short_for =
            self.name.len() > 1 && self.name.chars().all(|it| it.is_ascii_uppercase());
        !is_short_for
            && self.small.contains(['a', 'e', 'i', 'o', 'u', 'y'])
            && self.small.chars().all(|it| it.is_ascii_alphabetic())
    }

    fn looks_english(&self) -> bool {
        let small = self.small.as_str();
        if self.known().is_some() {
            return true;
        }
        if !self.is_plain() || TURKISH.split_whitespace().any(|it| small.starts_with(it)) {
            return false;
        }
        ENGLISH.split_whitespace().any(|it| it == small)
            || small.len() > 2
                && (NOT_TURKISH.iter().any(|it| small.contains(it))
                    || NOT_TURKISH_AT_THE_START
                        .iter()
                        .any(|it| small.starts_with(it))
                    || NOT_TURKISH_AT_THE_END.iter().any(|it| small.ends_with(it)))
    }

    /// Whether both belong to one name, by their large letters.
    fn goes_on_with(&self, next: &Self) -> bool {
        let is_large =
            |it: &Self| it.is_plain() && it.name.starts_with(|it: char| it.is_uppercase());
        is_large(self) && is_large(next) && self.after.is_empty() && next.before.is_empty()
    }

    fn said(&self, is_english: bool) -> String {
        let Self { before, after, .. } = self;
        match self.known() {
            Some(said) => format!("{before}{said}{after}"),
            None if is_english => format!("{before}{}{after}", sounds_like(&self.small)),
            None => format!("{before}{}{after}", self.name),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_are_spelled_as_they_sound() {
        for (text, said) in [
            ("Paint'i açtım.", "peynt'i açtım."),
            ("(YouTube) ve CLAUDE,", "(yutup) ve klod,"),
            ("Ödev — hazır", "Ödev — hazır"),
            ("", ""),
        ] {
            assert_eq!(as_said_in_turkish(text), said);
        }
    }

    #[test]
    fn english_in_a_turkish_sentence_is_said_as_english() {
        for (text, said) in [
            (
                "WhatsApp'ta Be Quiet Gamer Zone grubunu açtım.",
                "vatsap'ta bii kvayıt geymır zon grubunu açtım.",
            ),
            (
                "be quiet gamer zone'a yazdım.",
                "bii kvayıt geymır zon'a yazdım.",
            ),
            ("Dark Souls oyununu aç", "dark solz oyununu aç"),
            ("Bunu cloud'a yükledim.", "Bunu klavd'a yükledim."),
        ] {
            assert_eq!(as_said_in_turkish(text), said);
        }
    }

    #[test]
    fn turkish_stays_as_it_is() {
        for text in [
            "Gece bölge müdürüne belge verdim, sadece on lira tuttu.",
            "Ersen Parlak bir şey yazdı, ben de baktım.",
            "Ali Kaya ve Ayşe Demir geldi. En iyi son dakika golü.",
            "Stok bitti; spor salonunda staj yaptı, derece aldı.",
            "Kahvaltıda peynir, zeytin, domates ve bir bardak çay vardı.",
            "Üç tane al, birini at, onu da it.",
            "Şimdi Radar Son açık.",
            "TBMM ve ABD açıkladı, Star TV yayınladı.",
            "Kuzey bölgesinde ideal bir seans; top oynadı, red oyu verdi.",
            "Reel faiz ve koordinasyon toplantısı, miting ve holding.",
            "Boyu uzun, sesi güzel; art niyetli değil. Final maçı modern sahada.",
        ] {
            assert_eq!(as_said_in_turkish(text), text);
        }
    }
}
