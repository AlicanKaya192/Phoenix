//! The endings a word takes in the languages of the window, so that a rule
//! about "test" is also one about "tests", "testleri" and "тесты". Which
//! language a text is in is not asked: a word is looked at in all of them.
//! Only endings that seldom make another word are here.

use regex::Regex;
use std::sync::LazyLock;

/// The endings of nouns, one after another ("-ler-imiz-den"), and those that
/// make a noun of a verb ("-me-si"). `A` stands for a and e, `I` for ı, i, u
/// and ü.
const ENDINGS: &str = concat!(
    r"^(?:mAk?)?(?:lAr)?(?:ImIz|InIz|Im|In|[sy]?I|m|n)?",
    r"(?:n?I|[yn]?A|n?[dt]An?|n?In|y?lA)?(?:ki)?$"
);
static AFTER_BACK: LazyLock<Regex> = LazyLock::new(|| endings("a", "[ıu]"));
static AFTER_FRONT: LazyLock<Regex> = LazyLock::new(|| endings("e", "[iü]"));

fn endings(open: &str, closed: &str) -> Regex {
    let pattern = ENDINGS.replace('A', open).replace('I', closed);
    Regex::new(&pattern).expect("the pattern of endings compiles")
}

/// Whether `word` is `stem` with one or more Turkish endings.
pub(crate) fn is_turkish_form(word: &str, stem: &str) -> bool {
    word.strip_prefix(stem)
        .is_some_and(|ending| is_an_ending(ending, stem))
}

/// Whether `ending` is one that Turkish puts after `stem`. Its vowels follow
/// the last one there, so that "plane" is no "plan"; words from other
/// languages that end in `l` go either way, as "kontrolü" does.
fn is_an_ending(ending: &str, stem: &str) -> bool {
    let last = stem.chars().rev().find(|char| "aıoueiöü".contains(*char));
    let is_free = last.is_none() || stem.ends_with('l');
    let is_back = last.is_some_and(|vowel| "aıou".contains(vowel));
    ((is_back || is_free) && AFTER_BACK.is_match(ending))
        || ((!is_back || is_free) && AFTER_FRONT.is_match(ending))
}

/// In letters. What is shorter turns into another word too easily.
const SHORTEST_STEM: usize = 3;
/// Put behind a word as it stands.
const ADDED: &[&str] = &[
    // English, French, Portuguese and German
    "s", "es", "d", "ed", "ing", "en", // Indonesian
    "nya", "kan", "lah", // Russian
    "а", "у", "ом", "е", "ы", "и", "ов", "ам", "ами", "ах", // Korean
    "을", "를", "이", "가", "은", "는", "의", "에", "에서", "에게", "으로", "로", "와", "과", "도",
    "만", "까지", "부터", "들", "들을", "들이", "들은",
];
/// What the end of a word turns into.
const CHANGED: &[(&str, &[&str])] = &[
    ("y", &["ies", "ied"]),
    ("e", &["ing"]),
    ("al", &["aux"]),
    ("ão", &["ões"]),
    ("а", &["ы", "и", "у", "е", "ой", "ам", "ами", "ах"]),
    ("я", &["и", "ю", "е", "ей", "ям", "ями", "ях"]),
    (
        "ь",
        &["и", "я", "ю", "е", "ем", "ью", "ей", "ям", "ями", "ях"],
    ),
    ("й", &["я", "ю", "е", "и", "ем", "ев", "ям", "ями", "ях"]),
    ("о", &["а", "у", "е", "ом", "ам", "ами", "ах"]),
];

/// Whether `word` is `stem` as one of the other languages bends it.
pub(crate) fn is_other_form(word: &str, stem: &str) -> bool {
    if stem.chars().count() < SHORTEST_STEM {
        return false;
    }
    let is_added = word.strip_prefix(stem).is_some_and(|ending| {
        // "e" is there already: "change", "changed".
        (ending != "d" || stem.ends_with('e')) && ADDED.contains(&ending)
            || is_doubled(ending, stem)
    });
    is_added
        || CHANGED.iter().any(|(end, forms)| {
            let kept = stem.strip_suffix(end);
            let bent = kept.and_then(|kept| word.strip_prefix(kept));
            bent.is_some_and(|bent| forms.contains(&bent))
        })
}

/// "plan", "planned": the last letter comes twice.
fn is_doubled(ending: &str, stem: &str) -> bool {
    let twice = stem.chars().next_back().filter(char::is_ascii_lowercase);
    twice
        .and_then(|letter| ending.strip_prefix(letter))
        .is_some_and(|ending| matches!(ending, "ed" | "ing"))
}
