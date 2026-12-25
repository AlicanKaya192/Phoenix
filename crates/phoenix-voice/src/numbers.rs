//! Numbers in words, in Turkish and in English.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Tongue {
    Turkish,
    English,
}

const TURKISH_ONES: [&str; 10] = [
    "sıfır", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz",
];
const TURKISH_TENS: [&str; 10] = [
    "", "on", "yirmi", "otuz", "kırk", "elli", "altmış", "yetmiş", "seksen", "doksan",
];
const ENGLISH_ONES: [&str; 20] = [
    "zero",
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
    "eleven",
    "twelve",
    "thirteen",
    "fourteen",
    "fifteen",
    "sixteen",
    "seventeen",
    "eighteen",
    "nineteen",
];
const ENGLISH_TENS: [&str; 10] = [
    "", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety",
];
/// Each a thousand times the one before.
const TURKISH_STEPS: [&str; 5] = ["", "bin", "milyon", "milyar", "trilyon"];
const ENGLISH_STEPS: [&str; 5] = ["", "thousand", "million", "billion", "trillion"];
/// No name for more than that.
const MOST: u64 = 1_000_000_000_000_000;

/// A whole number; one digit after the other where it begins with a zero, as
/// that of a telephone, or is too long for a name.
pub fn whole(digits: &str, tongue: Tongue) -> String {
    let is_code = digits.len() > 1 && digits.starts_with('0');
    match digits.parse::<u64>() {
        Ok(number) if !is_code && number < MOST => named(number, tongue),
        _ => one_by_one(digits, tongue),
    }
}

pub fn one_by_one(digits: &str, tongue: Tongue) -> String {
    let words: Vec<&str> = digits
        .chars()
        .filter_map(|digit| digit.to_digit(10))
        .map(|digit| match tongue {
            Tongue::Turkish => TURKISH_ONES[digit as usize],
            Tongue::English => ENGLISH_ONES[digit as usize],
        })
        .collect();
    words.join(" ")
}

/// What stands behind the point: "on dokuz", "sıfır beş"; in English one digit
/// after the other.
pub fn behind_the_point(digits: &str, tongue: Tongue) -> String {
    let rest = digits.trim_start_matches('0');
    if tongue == Tongue::English || digits.len() > 3 || rest.is_empty() {
        return one_by_one(digits, tongue);
    }
    let zeros = "sıfır ".repeat(digits.len() - rest.len());
    zeros + &whole(rest, tongue)
}

pub fn named(number: u64, tongue: Tongue) -> String {
    if number == 0 {
        return one_by_one("0", tongue);
    }
    let mut parts = Vec::new();
    let mut left = number;
    for step in 0..5 {
        let here = left % 1_000;
        left /= 1_000;
        if here == 0 {
            continue;
        }
        let steps = match tongue {
            Tongue::Turkish => TURKISH_STEPS,
            Tongue::English => ENGLISH_STEPS,
        };
        let name = match tongue {
            // One says "bin", and not "bir bin".
            Tongue::Turkish if step == 1 && here == 1 => String::new(),
            Tongue::Turkish => below_a_thousand_in_turkish(here as usize),
            Tongue::English => below_a_thousand_in_english(here as usize),
        };
        parts.push(format!("{name} {}", steps[step]).trim().to_owned());
    }
    parts.reverse();
    parts.join(" ")
}

fn below_a_thousand_in_turkish(number: usize) -> String {
    let (hundreds, tens, ones) = (number / 100, number / 10 % 10, number % 10);
    let mut words = Vec::new();
    if hundreds > 1 {
        words.push(TURKISH_ONES[hundreds]);
    }
    if hundreds > 0 {
        words.push("yüz");
    }
    if tens > 0 {
        words.push(TURKISH_TENS[tens]);
    }
    if ones > 0 {
        words.push(TURKISH_ONES[ones]);
    }
    words.join(" ")
}

fn below_a_thousand_in_english(number: usize) -> String {
    let (hundreds, rest) = (number / 100, number % 100);
    let mut words = Vec::new();
    if hundreds > 0 {
        words.push(format!("{} hundred", ENGLISH_ONES[hundreds]));
    }
    if rest >= 20 && rest % 10 > 0 {
        let (tens, ones) = (ENGLISH_TENS[rest / 10], ENGLISH_ONES[rest % 10]);
        words.push(format!("{tens}-{ones}"));
    } else if rest >= 20 {
        words.push(ENGLISH_TENS[rest / 10].to_owned());
    } else if rest > 0 {
        words.push(ENGLISH_ONES[rest].to_owned());
    }
    words.join(" ")
}

/// "Twenty twenty-six"; the years around a round one are said as numbers.
pub fn year_in_english(year: u64) -> String {
    let (first, last) = (year / 100, year % 100);
    let name = |number| named(number, Tongue::English);
    match last {
        _ if first.is_multiple_of(10) && last < 10 => name(year),
        0 => format!("{} hundred", name(first)),
        1..10 => format!("{} oh {}", name(first), name(last)),
        _ => format!("{} {}", name(first), name(last)),
    }
}

/// "Üçüncü", "third": the last word of a number takes the ending.
pub fn in_order(number: &str, tongue: Tongue) -> String {
    match tongue {
        Tongue::Turkish => {
            let ending = match last_vowel(number) {
                Some('a' | 'ı') => ['ı', 'n', 'c', 'ı'],
                Some('o' | 'u') => ['u', 'n', 'c', 'u'],
                Some('ö' | 'ü') => ['ü', 'n', 'c', 'ü'],
                _ => ['i', 'n', 'c', 'i'],
            };
            with_ending(number, &ending.iter().collect::<String>(), true)
        }
        Tongue::English => {
            let at = number.rfind([' ', '-']).map_or(0, |at| at + 1);
            let (before, last) = number.split_at(at);
            let last = match last {
                "one" => "first".to_owned(),
                "two" => "second".to_owned(),
                "three" => "third".to_owned(),
                "five" => "fifth".to_owned(),
                "eight" => "eighth".to_owned(),
                "nine" => "ninth".to_owned(),
                "twelve" => "twelfth".to_owned(),
                _ => match last.strip_suffix('y') {
                    Some(most) => format!("{most}ieth"),
                    None => format!("{last}th"),
                },
            };
            format!("{before}{last}")
        }
    }
}

fn is_vowel(letter: char) -> bool {
    "aeıioöuü".contains(letter)
}

fn last_vowel(word: &str) -> Option<char> {
    word.chars().rev().find(|letter| is_vowel(*letter))
}

/// The word with an ending that was written after its sign or its digits:
/// "TL'ye" is "liraya", "4'ü" is "dördü". The ending follows the vowels and
/// the last letter of the word it stands at now. `falls`: its first vowel goes
/// after another one, as in "ikinci".
pub fn with_ending(word: &str, ending: &str, falls: bool) -> String {
    let ending = ending.to_lowercase();
    let mut letters: Vec<char> = ending.chars().collect();
    let ends_in_vowel = word.ends_with(is_vowel);
    // The letter that only parts two vowels: "ye", "nin", "si".
    let parts = matches!(letters.as_slice(), ['y' | 'n' | 's', second, ..] if is_vowel(*second));
    if parts && !ends_in_vowel {
        letters.remove(0);
    } else if ends_in_vowel && letters.first().is_some_and(|it| is_vowel(*it)) {
        if falls {
            letters.remove(0);
        } else {
            letters.insert(0, 'y');
        }
    }
    let is_hard = word.ends_with(|it: char| "fstkçşhp".contains(it));
    match letters.first_mut() {
        Some(first) if *first == 'd' && is_hard => *first = 't',
        Some(first) if *first == 't' && !is_hard => *first = 'd',
        _ => {}
    }
    let mut before = last_vowel(word).unwrap_or('e');
    for letter in &mut letters {
        *letter = match *letter {
            'a' | 'e' => {
                if "aıou".contains(before) {
                    'a'
                } else {
                    'e'
                }
            }
            'ı' | 'i' | 'u' | 'ü' => match before {
                'a' | 'ı' => 'ı',
                'o' | 'u' => 'u',
                'ö' | 'ü' => 'ü',
                _ => 'i',
            },
            other => other,
        };
        if is_vowel(*letter) {
            before = *letter;
        }
    }
    let softens = word.ends_with("dört") && letters.first().is_some_and(|it| is_vowel(*it));
    let word = if softens {
        format!("{}d", &word[..word.len() - 1])
    } else {
        word.to_owned()
    };
    word + &letters.iter().collect::<String>()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn numbers_have_their_names() {
        for (digits, turkish, english) in [
            ("0", "sıfır", "zero"),
            ("19", "on dokuz", "nineteen"),
            ("100", "yüz", "one hundred"),
            ("1000", "bin", "one thousand"),
            ("1001", "bin bir", "one thousand one"),
            (
                "11073",
                "on bir bin yetmiş üç",
                "eleven thousand seventy-three",
            ),
            (
                "1250000",
                "bir milyon iki yüz elli bin",
                "one million two hundred fifty thousand",
            ),
            ("0532", "sıfır beş üç iki", "zero five three two"),
        ] {
            assert_eq!(whole(digits, Tongue::Turkish), turkish);
            assert_eq!(whole(digits, Tongue::English), english);
        }
        assert_eq!(
            whole(&"9".repeat(17), Tongue::Turkish).split(' ').count(),
            17
        );
    }

    #[test]
    fn each_has_its_place_in_a_row() {
        for (number, place) in [
            ("bir", "birinci"),
            ("iki", "ikinci"),
            ("üç", "üçüncü"),
            ("dört", "dördüncü"),
            ("altı", "altıncı"),
            ("dokuz", "dokuzuncu"),
            ("yirmi", "yirminci"),
            ("kırk", "kırkıncı"),
            ("yüz", "yüzüncü"),
        ] {
            assert_eq!(in_order(number, Tongue::Turkish), place);
        }
        for (number, place) in [
            ("one", "first"),
            ("twenty-three", "twenty-third"),
            ("twenty", "twentieth"),
            ("eleven", "eleventh"),
        ] {
            assert_eq!(in_order(number, Tongue::English), place);
        }
    }

    #[test]
    fn ending_follows_the_word_it_stands_at() {
        for (word, ending, whole) in [
            ("lira", "ye", "liraya"),
            ("lira", "nin", "liranın"),
            ("lira", "den", "liradan"),
            ("gigabayt", "ye", "gigabayta"),
            ("gigabayt", "dan", "gigabayttan"),
            ("dolar", "ı", "doları"),
            ("dört", "ü", "dördü"),
            ("dört", "te", "dörtte"),
            ("altı", "da", "altıda"),
            ("üç", "ten", "üçten"),
            ("doksan", "larda", "doksanlarda"),
        ] {
            assert_eq!(with_ending(word, ending, false), whole);
        }
    }

    #[test]
    fn years_are_said_in_two_halves() {
        for (year, said) in [
            (2026, "twenty twenty-six"),
            (1999, "nineteen ninety-nine"),
            (1905, "nineteen oh five"),
            (1900, "nineteen hundred"),
            (2000, "two thousand"),
            (2005, "two thousand five"),
        ] {
            assert_eq!(year_in_english(year), said);
        }
    }
}
