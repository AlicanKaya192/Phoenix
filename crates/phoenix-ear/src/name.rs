//! Whether somebody called Phoenix by its name, by what a small model made
//! of the sound. It writes the name in many ways: `Finix`, `Pho-nix`,
//! `Heyefynix`.

/// What may stand before the name.
const BEFORE: &[&str] = &[
    "hey",
    "hei",
    "ey",
    "ok",
    "okay",
    "tamam",
    "merhaba",
    "selam",
    "hi",
    "hello",
    "evet",
    "hayır",
    "ya",
    "yaa",
    "şey",
    "bak",
    "peki",
    "hadi",
    "haydi",
    "alo",
    "şimdi",
    "eee",
    "yes",
    "no",
    "so",
    "well",
    "now",
    "hallo",
    "ja",
    "nein",
    "also",
    "salut",
    "bonjour",
    "allô",
    "oui",
    "non",
    "euh",
    "halo",
    "hai",
    "tidak",
    "oi",
    "olá",
    "sim",
    "não",
    "привет",
    "эй",
    "да",
    "нет",
    "ну",
    "окей",
    "ねえ",
    "はい",
    "やあ",
    "네",
    "야",
    "저기",
    "안녕",
    "你好",
    "嘿",
    "喂",
    "好",
];
/// The name as a model writes it that thinks in other letters.
const IN_OTHER_LETTERS: &[&str] = &[
    "феникс",
    "финикс",
    "фоеникс",
    "フェニックス",
    "フィニックス",
    "フェニクス",
    "피닉스",
    "페닉스",
    "피니스",
    "凤凰",
    "鳳凰",
    "菲尼克斯",
    "费尼克斯",
    "菲尼斯",
];
/// Whoever says no more than this before the name, and then stops for a
/// breath, turns to Phoenix: "Dur bir dakika, Phoenix".
const WORDS_BEFORE_A_COMMA: usize = 3;
/// `Hey Phoenix` and what a model may take it for.
const LONGEST_CALL: usize = 13;
/// The sounds of the name without its vowels.
/// As it is written.
pub const NAME: &str = "Phoenix";
const NAMES: &[&str] = &["fnks", "pnks"];
/// What is left of it when its beginning was not made out: `Hoonix`.
const ALMOST_NAME: &str = "nks";

/// What was said after the name; `None` when nobody was called. Only at the
/// start is it a call: later it is a word in what people talk about.
pub fn after_name(said: &str) -> Option<&str> {
    if let Some(rest) = after_other_letters(said) {
        return Some(rest);
    }
    let words = words(said);
    let first = words.iter().take_while(|(_, word)| is_before(word)).count();
    // The name in one word, or taken apart into two.
    (1..=2).find_map(|length| {
        let name = words.get(first..first + length)?;
        let whole: String = name.iter().map(|(_, word)| *word).collect();
        let (at, last) = name.last()?;
        // "Pho nix" and "Fin iks" are the name taken apart, "fena kısa" is not.
        let is_apart = length == 1
            || last
                .to_lowercase()
                .starts_with(|it| "naeıioöuü".contains(it));
        (is_apart && is_name(&whole)).then(|| rest(&said[at + last.len()..]))
    })
}

/// Where no space stands between the words, what is wanted follows at once:
/// `フェニックス電卓を開いて`.
fn after_other_letters(said: &str) -> Option<&str> {
    let mut from = said.trim_start_matches(|it: char| !it.is_alphanumeric());
    while let Some((_, word)) = words(from).first().filter(|(_, word)| is_before(word)) {
        from = from[word.len()..].trim_start_matches(|it: char| !it.is_alphanumeric());
    }
    let lower = from.to_lowercase();
    // "Phoenix電卓を開いて": its own letters end where those of the others begin.
    let is_latin = |it: char| it.is_ascii_alphabetic();
    let latin = &lower[..lower.find(|it| !is_latin(it)).unwrap_or(0)];
    let name = if is_name(latin) && lower[latin.len()..].starts_with(char::is_alphabetic) {
        latin
    } else {
        IN_OTHER_LETTERS.iter().find(|it| lower.starts_with(**it))?
    };
    let after = from.get(name.len()..)?;
    // "Фениксу" is what is talked about.
    let is_call = !name.starts_with(is_cyrillic) || !after.starts_with(is_cyrillic);
    is_call.then(|| rest(after))
}

fn is_cyrillic(letter: char) -> bool {
    ('\u{400}'..='\u{4ff}').contains(&letter)
}

/// The same where something else was said before the call, by the user or by
/// somebody in the room: it is one where it begins a sentence of its own, and
/// bears no ending. "Saat kaç? Phoenix, ışığı aç" is, "dün Phoenix'i açtım" is
/// not.
pub fn after_call(said: &str) -> Option<&str> {
    let begins = said.char_indices().filter_map(|(at, char)| match char {
        '.' | '?' | '!' | '…' | '。' | '？' | '！' => Some(at + char.len_utf8()),
        ',' if words(&said[..at]).len() <= WORDS_BEFORE_A_COMMA => Some(at + 1),
        _ => None,
    });
    let mut rest = after_name(said).or_else(|| {
        begins
            .map(|at| &said[at..])
            .find_map(|part| after_name(part).filter(|_| !bears_an_ending(part)))
    })?;
    // Called again and again, it is called once.
    while let Some(after) = after_name(rest) {
        rest = after;
    }
    Some(rest)
}

/// Whether the name in it is no call but what is talked about: `Phoenix'i`.
fn bears_an_ending(said: &str) -> bool {
    words(said)
        .iter()
        .take(3)
        .any(|(at, word)| is_name(word) && said[at + word.len()..].starts_with(['\'', '’']))
}

/// What is left without a call at the start that was written down as some
/// other word; all of it when none stands apart there.
pub fn without_first(said: &str) -> &str {
    let said = said.trim();
    if let Some((_, first)) = words(said).first().filter(|(at, _)| *at == 0)
        && first.chars().count() <= LONGEST_CALL
        && sounds(first).ends_with(ALMOST_NAME)
    {
        return rest(&said[first.len()..]);
    }
    let Some((call, wanted)) = said.split_once([',', '.', '!']) else {
        return said;
    };
    let is_short = words(call).len() <= 2 && call.chars().count() <= LONGEST_CALL;
    let wanted = wanted.trim();
    if is_short && !wanted.is_empty() {
        wanted
    } else {
        said
    }
}

/// Each word and where it begins.
fn words(said: &str) -> Vec<(usize, &str)> {
    said.split(|char: char| !char.is_alphanumeric())
        .filter(|word| !word.is_empty())
        .map(|word| (word.as_ptr() as usize - said.as_ptr() as usize, word))
        .collect()
}

fn is_before(word: &str) -> bool {
    BEFORE.contains(&word.to_lowercase().as_str())
}

/// A word without its vowels, by how it sounds.
fn sounds(word: &str) -> String {
    let lowered = word.to_lowercase().replace("ph", "f").replace('x', "ks");
    lowered
        .chars()
        .filter(|char| !"aeıioöuüyéèêëïî\u{307}".contains(*char))
        .collect()
}

fn is_name(word: &str) -> bool {
    let sounds = sounds(word);
    // `Hey` runs into the name when it is said fast.
    let own = sounds.strip_prefix('h').unwrap_or(&sounds);
    // It ends with its last sound: "panikse" goes on.
    let is_whole = !word.to_lowercase().ends_with(|it| "aeıioöuüé".contains(it));
    is_whole && NAMES.contains(&own) && word.chars().count() > own.len()
}

/// Without the comma after the name, or an ending the name bears: `'i`.
fn rest(said: &str) -> &str {
    let said = match said.strip_prefix(['\'', '’']) {
        Some(ending) => ending.trim_start_matches(char::is_alphanumeric),
        None => said,
    };
    said.trim_start_matches(|char: char| !char.is_alphanumeric())
        .trim_end()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn name_is_heard_however_it_is_written_down() {
        for said in [
            "Phoenix.",
            "Phonix",
            "Pho-nix.",
            "Fin iks",
            "Finyx",
            "FİNİKS",
            "Hey Phoenix!",
            "Hefinex",
            "Heyefynix",
            "Tamam, Feniks",
            "Punix,",
        ] {
            assert_eq!(after_name(said), Some(""), "{said}");
        }
    }

    #[test]
    fn what_follows_the_name_is_handed_on_as_it_was_said() {
        for (said, wanted) in [
            ("Finix, Paint'i aç ve ev çiz.", "Paint'i aç ve ev çiz."),
            ("Hey Phoenix, what time is it?", "what time is it?"),
            ("Phoenix saat kaç", "saat kaç"),
            ("Phoenix'i kapat", "kapat"),
            ("Phoenix. Işığı aç! Phoenix", "Işığı aç! Phoenix"),
        ] {
            assert_eq!(after_name(said), Some(wanted), "{said}");
        }
    }

    #[test]
    fn name_is_known_in_the_letters_of_other_languages() {
        for (said, wanted) in [
            ("Феникс, открой калькулятор", Some("открой калькулятор")),
            ("Эй, Феникс, который час?", Some("который час?")),
            ("Фениксу два года", None),
            ("フェニックス、電卓を開いて", Some("電卓を開いて")),
            ("フェニックス電卓を開いて", Some("電卓を開いて")),
            ("피닉스, 계산기를 열어 줘", Some("계산기를 열어 줘")),
            ("Phoenix電卓を開いて", Some("電卓を開いて")),
            ("凤凰，打开计算器", Some("打开计算器")),
            ("Phoenix，打开计算器", Some("打开计算器")),
            ("今日は天気がいい", None),
            ("Hallo Phoenix, wie spät ist es?", Some("wie spät ist es?")),
        ] {
            assert_eq!(after_name(said), wanted, "{said}");
        }
        assert_eq!(after_call("今何時。フェニックス、止めて"), Some("止めて"));
    }

    #[test]
    fn call_that_was_taken_for_another_word_is_left_out() {
        for (said, wanted) in [
            (
                "Hoonix Türkiye'nin başkenti neresi?",
                "Türkiye'nin başkenti neresi?",
            ),
            ("Onyx, saat kaç?", "saat kaç?"),
            ("Bunu iç, saat kaç?", "saat kaç?"),
            ("Bugün hava nasıl?", "Bugün hava nasıl?"),
            ("Matematikçiniks nedir", "Matematikçiniks nedir"),
        ] {
            assert_eq!(without_first(said), wanted, "{said}");
        }
    }

    #[test]
    fn call_after_something_else_is_one_where_it_stands_on_its_own() {
        for (said, wanted) in [
            ("Saat kaç? Phoenix.", Some("")),
            ("Evet. Phoenix, dur.", Some("dur.")),
            ("Evet Phoenix dur", Some("dur")),
            ("Dur bir dakika, Phoenix, sesi kıs.", Some("sesi kıs.")),
            ("Geliyorum abi. Hey Phoenix saat kaç?", Some("saat kaç?")),
            ("Phoenix, Phoenix. Phoenix!", Some("")),
            ("Dün akşam Phoenix'i açtım", None),
            ("Açtım. Phoenix'i kapatma dedi.", None),
            (
                "Sonra dün arkadaşlarla uzun uzun oturduk, Phoenix güzel",
                None,
            ),
            ("Bunu Phoenix yaptı.", None),
        ] {
            assert_eq!(after_call(said), wanted, "{said}");
        }
    }

    #[test]
    fn talk_is_no_call_also_when_the_name_comes_up_in_it() {
        for said in [
            "",
            "...",
            "Fikir güzel ama fizik ödevi bitmedi.",
            "Klinikten aradılar, teknik servis gelecek.",
            "Fonksiyon yazdım",
            "Fnks",
            "Dün akşam Phoenix'i açtım",
            "Finans, ekonomi",
            "Hey hey",
            "Fena kısa olmuş",
            "Panikse gerek yok",
        ] {
            assert_eq!(after_name(said), None, "{said}");
        }
    }
}
