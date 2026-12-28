//! How an English word sounds, in letters as Turkish reads them.

/// Words the rules below would get wrong, and that are said often.
const IRREGULAR: &[(&str, &str)] = &[
    ("a", "e"),
    ("above", "ıbav"),
    ("again", "ıgen"),
    ("all", "ol"),
    ("and", "end"),
    ("any", "eni"),
    ("apple", "epıl"),
    ("are", "ar"),
    ("audio", "odiyo"),
    ("ball", "bol"),
    ("be", "bii"),
    ("because", "bikoz"),
    ("black", "blek"),
    ("blood", "blad"),
    ("body", "badi"),
    ("both", "bot"),
    ("bread", "bred"),
    ("break", "breyk"),
    ("build", "bild"),
    ("business", "biznıs"),
    ("busy", "bizi"),
    ("buy", "bay"),
    ("call", "kol"),
    ("chat", "çet"),
    ("child", "çayld"),
    ("city", "siti"),
    ("cloud", "klavd"),
    ("college", "kalıc"),
    ("color", "kalır"),
    ("come", "kam"),
    ("company", "kampıni"),
    ("computer", "kımpyutır"),
    ("country", "kantri"),
    ("dead", "ded"),
    ("design", "dizayn"),
    ("do", "du"),
    ("does", "daz"),
    ("done", "dan"),
    ("door", "dor"),
    ("double", "dabıl"),
    ("english", "ingliş"),
    ("every", "evri"),
    ("eye", "ay"),
    ("find", "faynd"),
    ("floor", "flor"),
    ("football", "futbol"),
    ("four", "for"),
    ("framework", "freymvörk"),
    ("free", "fri"),
    ("friend", "frend"),
    ("get", "get"),
    ("gift", "gift"),
    ("girl", "görl"),
    ("give", "giv"),
    ("glove", "glav"),
    ("go", "go"),
    ("gold", "gold"),
    ("great", "greyt"),
    ("group", "grup"),
    ("guide", "gayd"),
    ("have", "hev"),
    ("head", "hed"),
    ("hello", "helo"),
    ("home", "hom"),
    ("homework", "homvörk"),
    ("house", "havs"),
    ("human", "hyumın"),
    ("i", "ay"),
    ("idea", "aydiya"),
    ("island", "aylınd"),
    ("kind", "kaynd"),
    ("learn", "lörn"),
    ("learning", "lörning"),
    ("live", "layv"),
    ("love", "lav"),
    ("machine", "mışiin"),
    ("many", "meni"),
    ("media", "midya"),
    ("mind", "maynd"),
    ("minecraft", "maynkraft"),
    ("money", "mani"),
    ("mother", "madır"),
    ("move", "muv"),
    ("movie", "muvi"),
    ("music", "myuzik"),
    ("new", "nyu"),
    ("none", "nan"),
    ("ocean", "oşın"),
    ("of", "ov"),
    ("office", "ofis"),
    ("old", "old"),
    ("once", "vans"),
    ("one", "van"),
    ("online", "onlayn"),
    ("only", "onli"),
    ("open", "opın"),
    ("other", "adır"),
    ("people", "pipıl"),
    ("photo", "foto"),
    ("pro", "pro"),
    ("project", "procekt"),
    ("quiet", "kvayıt"),
    ("radio", "reydiyo"),
    ("ready", "redi"),
    ("said", "sed"),
    ("say", "sey"),
    ("science", "sayıns"),
    ("shoe", "şu"),
    ("simple", "simpıl"),
    ("small", "smol"),
    ("social", "soşıl"),
    ("software", "softver"),
    ("some", "sam"),
    ("son", "san"),
    ("soul", "sol"),
    ("sound", "savnd"),
    ("special", "speşıl"),
    ("station", "steyşın"),
    ("stranger", "streyncır"),
    ("studio", "studyo"),
    ("super", "supır"),
    ("sure", "şur"),
    ("tall", "tol"),
    ("team", "tim"),
    ("that", "det"),
    ("the", "dı"),
    ("their", "der"),
    ("there", "der"),
    ("they", "dey"),
    ("this", "dis"),
    ("those", "doz"),
    ("time", "taym"),
    ("to", "tu"),
    ("together", "tugedır"),
    ("touch", "taç"),
    ("trouble", "trabıl"),
    ("turkey", "törki"),
    ("two", "tu"),
    ("ultimate", "altimıt"),
    ("video", "vidyo"),
    ("visual", "vijuıl"),
    ("wall", "vol"),
    ("war", "vor"),
    ("was", "voz"),
    ("water", "votır"),
    ("were", "vör"),
    ("what", "vat"),
    ("who", "hu"),
    ("wild", "vayld"),
    ("woman", "vumın"),
    ("women", "vimın"),
    ("word", "vörd"),
    ("work", "vörk"),
    ("world", "vörld"),
    ("you", "yu"),
    ("young", "yang"),
    ("your", "yor"),
    ("zero", "ziro"),
];

/// What stands at the end of a word, and how it sounds there.
const ENDINGS: &[(&str, &str)] = &[
    ("ations", "eyşınz"),
    ("ation", "eyşın"),
    ("tions", "şınz"),
    ("tion", "şın"),
    ("ssion", "şın"),
    ("sion", "jın"),
    ("tures", "çırz"),
    ("ture", "çır"),
    ("cious", "şıs"),
    ("tious", "şıs"),
    ("ous", "ıs"),
    ("ness", "nıs"),
    ("less", "lıs"),
    ("ment", "mınt"),
    ("able", "ebıl"),
    ("ible", "ibıl"),
    ("ers", "ırz"),
    ("er", "ır"),
    ("ors", "ırz"),
    ("or", "ır"),
    ("ings", "ingz"),
    ("ing", "ing"),
    ("ey", "i"),
    ("ow", "o"),
    ("ie", "i"),
];

/// What letters that stand together sound like, the longer ones first.
const TOGETHER: &[(&str, &str)] = &[
    ("ough", "o"),
    ("augh", "o"),
    ("eigh", "ey"),
    ("igh", "ay"),
    ("tch", "ç"),
    ("dge", "c"),
    ("sch", "sk"),
    ("ear", "ir"),
    ("eer", "ir"),
    ("air", "er"),
    ("oor", "or"),
    ("our", "or"),
    ("oar", "or"),
    ("wor", "vör"),
    ("war", "vor"),
    ("ck", "k"),
    ("ch", "ç"),
    ("sh", "ş"),
    ("ph", "f"),
    ("th", "t"),
    ("wh", "v"),
    ("gh", "g"),
    ("qu", "kv"),
    ("ee", "i"),
    ("ea", "i"),
    ("oo", "u"),
    ("ou", "av"),
    ("ow", "av"),
    ("oa", "o"),
    ("ai", "ey"),
    ("ay", "ey"),
    ("ei", "ey"),
    ("ey", "ey"),
    ("oi", "oy"),
    ("oy", "oy"),
    ("au", "o"),
    ("aw", "o"),
    ("ew", "yu"),
    ("ue", "u"),
    ("ui", "u"),
    ("ie", "i"),
    ("ar", "ar"),
    ("er", "ör"),
    ("ir", "ör"),
    ("ur", "ör"),
    ("or", "or"),
];
const SILENT_AT_THE_START: &[(&str, &str)] = &[("kn", "n"), ("wr", "r"), ("ps", "s"), ("x", "z")];

/// `word` in small letters without marks.
pub fn sounds_like(word: &str) -> String {
    if let Some((_, said)) = IRREGULAR.iter().find(|(written, _)| *written == word) {
        return (*said).to_owned();
    }
    // More than one of an irregular one.
    if let Some(one) = word.strip_suffix('s').filter(|one| one.len() > 2)
        && let Some((_, said)) = IRREGULAR.iter().find(|(written, _)| *written == one)
    {
        return format!("{said}{}", if ends_softly(said) { "z" } else { "s" });
    }
    let (body, ending) = ENDINGS
        .iter()
        .find_map(|(written, said)| {
            let body = word.strip_suffix(written)?;
            body.contains(is_vowel).then_some((body, *said))
        })
        .unwrap_or((word, ""));
    let opens = ending.starts_with(['ı', 'i', 'e']);
    format!("{}{ending}", by_letters(body, opens, ending.is_empty()))
}

fn is_vowel(letter: char) -> bool {
    matches!(letter, 'a' | 'e' | 'i' | 'o' | 'u' | 'y')
}

fn ends_softly(said: &str) -> bool {
    !said.ends_with(['p', 't', 'k', 'f', 's', 'ş', 'ç'])
}

/// `opens`: a vowel follows what is left of the word, so that the one before
/// its last letter is long, as in "gam-er". `is_whole`: nothing follows.
fn by_letters(word: &str, opens: bool, is_whole: bool) -> String {
    let letters: Vec<char> = word.chars().collect();
    let mut said = String::new();
    let mut at = 0;
    if let Some((written, sound)) = SILENT_AT_THE_START
        .iter()
        .find(|(written, _)| word.starts_with(written))
    {
        said.push_str(sound);
        at = written.len();
    }
    while at < letters.len() {
        let rest: String = letters[at..].iter().collect();
        let together = TOGETHER
            .iter()
            .find(|(written, _)| rest.starts_with(written) && is_together(&letters, at, written));
        if let Some((written, sound)) = together {
            said.push_str(sound);
            at += written.len();
            continue;
        }
        let letter = letters[at];
        let next = letters.get(at + 1).copied();
        let is_last = next.is_none();
        let has_vowel_before = letters[..at].iter().any(|it| is_vowel(*it));
        if is_whole && rest == "le" && at > 0 && !is_vowel(letters[at - 1]) {
            said.push_str("ıl");
            break;
        }
        match letter {
            'e' if is_whole && is_last && has_vowel_before => {}
            'e' if is_whole && rest == "es" && has_vowel_before => {
                said.push(if ends_softly(&said) { 'z' } else { 's' });
                break;
            }
            'e' if is_whole && rest == "ed" && has_vowel_before => {
                said.push_str(if said.ends_with(['t', 'd']) {
                    "ıd"
                } else {
                    "d"
                });
                break;
            }
            'y' if at == 0 => said.push('y'),
            'y' if is_last => said.push_str(if has_vowel_before { "i" } else { "ay" }),
            _ if is_vowel(letter) => {
                let is_long = is_long(&letters, at, opens, is_whole);
                said.push_str(match (letter, is_long) {
                    ('a', true) => "ey",
                    ('a' | 'e', false) => "e",
                    ('i' | 'y', true) => "ay",
                    ('o', _) => "o",
                    ('u', true) => "u",
                    ('u', false) => "a",
                    _ => "i",
                });
            }
            'c' => said.push(if matches!(next, Some('e' | 'i' | 'y')) {
                's'
            } else {
                'k'
            }),
            'g' if at > 0 && matches!(next, Some('e' | 'y')) => said.push('c'),
            'g' if opens && is_last && at > 1 && letters[at - 1] != 'g' && ends_softly(&said) => {
                said.push('g');
            }
            'j' => said.push('c'),
            'q' => said.push('k'),
            'w' => said.push('v'),
            'x' => said.push_str("ks"),
            's' if is_last
                && at > 0
                && is_whole
                && ends_softly(&said)
                && letters[at - 1] != 's' =>
            {
                said.push('z');
            }
            's' if at > 0 && is_vowel(letters[at - 1]) && next.map_or(opens, is_vowel) => {
                said.push('z');
            }
            other if other.is_ascii_alphabetic() => said.push(other),
            _ => {}
        }
        // Two of a kind are one.
        at += if next == Some(letter) && !is_vowel(letter) {
            2
        } else {
            1
        };
    }
    said
}

/// "er" before another vowel is no "ör": "se-ri-es".
fn is_together(letters: &[char], at: usize, written: &str) -> bool {
    let after = letters.get(at + written.len()).copied();
    match written {
        "er" | "ir" | "ur" | "ar" | "or" => !after.is_some_and(|it| is_vowel(it) || it == 'r'),
        _ => true,
    }
}

/// One letter stands between this vowel and the next one: "zo-ne", "dri-ver".
fn is_long(letters: &[char], at: usize, opens: bool, is_whole: bool) -> bool {
    let is_alone = |it: Option<&char>| it.is_some_and(|it| !is_vowel(*it) && *it != 'x');
    match letters.len() - at {
        // "he", "go", "hi".
        1 => is_whole && !letters[..at].iter().any(|it| is_vowel(*it)),
        2 => opens && is_alone(letters.get(at + 1)),
        3 => is_whole && is_alone(letters.get(at + 1)) && letters[at + 2] == 'e',
        4 => {
            is_whole
                && is_alone(letters.get(at + 1))
                && letters[at + 2] == 'e'
                && matches!(letters[at + 3], 's' | 'd')
        }
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn words_are_written_as_they_sound() {
        for (word, said) in [
            ("be", "bii"),
            ("quiet", "kvayıt"),
            ("gamer", "geymır"),
            ("zone", "zon"),
            ("game", "geym"),
            ("games", "geymz"),
            ("driver", "drayvır"),
            ("player", "pleyır"),
            ("dark", "dark"),
            ("souls", "solz"),
            ("light", "layt"),
            ("night", "nayt"),
            ("black", "blek"),
            ("queen", "kvin"),
            ("station", "steyşın"),
            ("dream", "drim"),
            ("house", "havs"),
            ("quick", "kvik"),
            ("shop", "şop"),
            ("street", "strit"),
            ("fighter", "faytır"),
            ("the", "dı"),
            ("summer", "samır"),
            ("running", "raning"),
            ("little", "litıl"),
            ("sky", "skay"),
            ("happy", "hepi"),
            ("knight", "nayt"),
            ("church", "çörç"),
            ("wanted", "ventıd"),
        ] {
            assert_eq!(sounds_like(word), said, "{word}");
        }
    }
}
