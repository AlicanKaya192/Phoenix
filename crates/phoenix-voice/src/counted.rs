//! Numbers in words, in the languages beside Turkish and English. Their voice
//! reads a small number as it should, and makes something else of a long one.

struct Speech {
    /// Between the thousands, and before what is less than one.
    group: char,
    comma: char,
    /// What is said for that, and for the point of a version.
    comma_word: &'static str,
    point_word: &'static str,
    percent: &'static str,
    /// Before the number, and not behind it.
    is_percent_first: bool,
    /// Between the hour and the minute, and behind them.
    hour: &'static str,
    minute: &'static str,
    /// No space stands between the words.
    is_joined: bool,
    name: fn(u64) -> String,
}

const MOST: u64 = 1_000_000_000;
/// So long a number is one of a telephone.
const LONGEST: usize = 9;

fn speech(language: &str) -> Option<Speech> {
    let spoken = |group, comma, words: [&'static str; 5], name| Speech {
        group,
        comma,
        comma_word: words[0],
        point_word: words[1],
        percent: words[2],
        is_percent_first: false,
        hour: words[3],
        minute: words[4],
        is_joined: false,
        name,
    };
    Some(match language {
        "de" => spoken('.', ',', ["Komma", "Punkt", "Prozent", "Uhr", ""], german),
        "fr" => spoken(
            '\u{a0}',
            ',',
            ["virgule", "point", "pour cent", "heures", ""],
            french,
        ),
        "id" => spoken('.', ',', ["koma", "titik", "persen", "", ""], indonesian),
        "pt" => spoken(
            '.',
            ',',
            ["vírgula", "ponto", "por cento", "e", ""],
            portuguese,
        ),
        "ru" => spoken(
            '\u{a0}',
            ',',
            ["запятая", "точка", "процентов", "", ""],
            russian,
        ),
        "ja" => Speech {
            is_joined: true,
            ..spoken(
                ',',
                '.',
                ["点", "点", "パーセント", "時", "分"],
                |it| eastern(it, &JAPANESE),
            )
        },
        "ko" => Speech {
            is_joined: true,
            ..spoken(',', '.', ["점", "점", "퍼센트", "시 ", "분"], |it| {
                eastern(it, &KOREAN)
            })
        },
        "zh" => Speech {
            is_joined: true,
            is_percent_first: true,
            ..spoken(',', '.', ["点", "点", "百分之", "点", "分"], |it| {
                eastern(it, &CHINESE)
            })
        },
        _ => return None,
    })
}

/// `text` with its numbers, times and shares in words; as it is in a language
/// that is not known here.
pub fn in_words(text: &str, language: &str) -> String {
    let Some(speech) = speech(language) else {
        return text.to_owned();
    };
    let letters: Vec<char> = text.chars().collect();
    let mut out = String::new();
    let mut at = 0;
    while let Some(letter) = letters.get(at) {
        if !letter.is_ascii_digit() {
            out.push(*letter);
            at += 1;
            continue;
        }
        let (words, used) = speech.number(&letters[at..]);
        at += used;
        // Of "GPT5" and "5GB" the letters stay beside the words, not in them.
        if !speech.is_joined && out.ends_with(char::is_alphanumeric) {
            out.push(' ');
        }
        out.push_str(&words);
        let is_word_next = letters.get(at).is_some_and(|it| it.is_alphanumeric());
        if !speech.is_joined && is_word_next {
            out.push(' ');
        }
    }
    out
}

impl Speech {
    /// What begins with a digit there, and of how many letters it is.
    fn number(&self, letters: &[char]) -> (String, usize) {
        if let Some((time, used)) = self.time(letters) {
            return (time, used);
        }
        let mut digits = digits_at(letters);
        let mut used = digits.len();
        while self.is_group(letters.get(used)) && is_three(&letters[used + 1..]) {
            digits.push_str(&digits_at(&letters[used + 1..used + 4]));
            used += 4;
        }
        let mut words = self.whole(&digits);
        while let Some(sign) = letters.get(used).filter(|it| matches!(it, '.' | ',')) {
            let behind = digits_at(&letters[used + 1..]);
            if behind.is_empty() {
                break;
            }
            let word = if *sign == self.comma {
                self.comma_word
            } else {
                self.point_word
            };
            let behind_words = if behind.len() > 2 || behind.starts_with('0') {
                self.one_by_one(&behind)
            } else {
                self.whole(&behind)
            };
            words = self.join(&[&words, word, &behind_words]);
            used += 1 + behind.len();
        }
        let space = usize::from(letters.get(used).is_some_and(|it| it.is_whitespace()));
        if letters.get(used + space) == Some(&'%') {
            used += space + 1;
            words = if self.is_percent_first {
                self.join(&[self.percent, &words])
            } else {
                self.join(&[&words, self.percent])
            };
        }
        (words, used)
    }

    /// "14:35".
    fn time(&self, letters: &[char]) -> Option<(String, usize)> {
        let hour = digits_at(letters);
        let is_colon = letters.get(hour.len()) == Some(&':');
        let minute = digits_at(letters.get(hour.len() + 1..)?);
        if !is_colon || hour.len() > 2 || minute.len() != 2 || minute.parse::<u8>().ok()? > 59 {
            return None;
        }
        let mut used = hour.len() + 1 + minute.len();
        // "14:35 Uhr" has the word already.
        let rest: String = letters[used..].iter().take(4).collect();
        if !self.hour.is_empty() && rest.trim_end() == format!(" {}", self.hour) {
            used += 1 + self.hour.chars().count();
        }
        let hour = self.whole(&hour);
        Some(if minute == "00" {
            (self.join(&[&hour, self.hour.trim_end()]), used)
        } else {
            let minute = self.whole(minute.trim_start_matches('0'));
            (self.join(&[&hour, self.hour, &minute, self.minute]), used)
        })
    }

    fn is_group(&self, sign: Option<&char>) -> bool {
        sign.is_some_and(|it| {
            *it == self.group || (self.group == '\u{a0}' && matches!(it, ' ' | '\u{202f}'))
        })
    }

    fn whole(&self, digits: &str) -> String {
        let is_code = digits.len() > 1 && digits.starts_with('0') || digits.len() > LONGEST;
        match digits.parse::<u64>() {
            Ok(number) if !is_code && number < MOST => (self.name)(number),
            _ => self.one_by_one(digits),
        }
    }

    fn one_by_one(&self, digits: &str) -> String {
        let words: Vec<String> = digits
            .bytes()
            .map(|it| (self.name)(u64::from(it - b'0')))
            .collect();
        let words: Vec<&str> = words.iter().map(String::as_str).collect();
        self.join(&words)
    }

    fn join(&self, words: &[&str]) -> String {
        let words: Vec<&str> = words.iter().filter(|it| !it.is_empty()).copied().collect();
        words.join(if self.is_joined { "" } else { " " })
    }
}

fn digits_at(letters: &[char]) -> String {
    letters
        .iter()
        .take_while(|it| it.is_ascii_digit())
        .collect()
}

/// Exactly three digits, as there are between two groups.
fn is_three(letters: &[char]) -> bool {
    digits_at(letters).len() == 3
}

const GERMAN: [&str; 20] = [
    "null",
    "eins",
    "zwei",
    "drei",
    "vier",
    "fünf",
    "sechs",
    "sieben",
    "acht",
    "neun",
    "zehn",
    "elf",
    "zwölf",
    "dreizehn",
    "vierzehn",
    "fünfzehn",
    "sechzehn",
    "siebzehn",
    "achtzehn",
    "neunzehn",
];
const GERMAN_TENS: [&str; 10] = [
    "", "", "zwanzig", "dreißig", "vierzig", "fünfzig", "sechzig", "siebzig", "achtzig", "neunzig",
];

fn german(number: u64) -> String {
    /// `is_last` has the "s" of "eins" at its end.
    fn below(number: u64, is_last: bool) -> String {
        let one = |it: u64| if it == 1 { "ein" } else { GERMAN[it as usize] };
        match number {
            1 if !is_last => "ein".to_owned(),
            0..20 => GERMAN[number as usize].to_owned(),
            20..100 if number.is_multiple_of(10) => GERMAN_TENS[number as usize / 10].to_owned(),
            20..100 => format!(
                "{}und{}",
                one(number % 10),
                GERMAN_TENS[number as usize / 10]
            ),
            _ => {
                let rest = number % 100;
                let rest = if rest == 0 {
                    String::new()
                } else {
                    below(rest, is_last)
                };
                format!("{}hundert{rest}", one(number / 100))
            }
        }
    }
    let (millions, thousands, rest) = steps(number);
    let mut words = Vec::new();
    match millions {
        0 => {}
        1 => words.push("eine Million".to_owned()),
        _ => words.push(format!("{} Millionen", below(millions, false))),
    }
    let mut last = String::new();
    if thousands > 0 {
        last = format!("{}tausend", below(thousands, false));
    }
    if rest > 0 || number == 0 {
        last += &below(rest, true);
    }
    if !last.is_empty() {
        words.push(last);
    }
    words.join(" ")
}

const FRENCH: [&str; 17] = [
    "zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze",
    "douze", "treize", "quatorze", "quinze", "seize",
];
const FRENCH_TENS: [&str; 10] = [
    "",
    "dix",
    "vingt",
    "trente",
    "quarante",
    "cinquante",
    "soixante",
    "soixante",
    "quatre-vingt",
    "quatre-vingt",
];

fn french(number: u64) -> String {
    fn below(number: u64) -> String {
        match number {
            0..17 => FRENCH[number as usize].to_owned(),
            17..20 => format!("dix-{}", FRENCH[number as usize - 10]),
            80 => "quatre-vingts".to_owned(),
            20..100 => {
                let tens = number / 10;
                // Seventy is sixty and ten.
                let ones = if matches!(tens, 7 | 9) {
                    number % 10 + 10
                } else {
                    number % 10
                };
                let name = FRENCH_TENS[tens as usize];
                match ones {
                    0 => name.to_owned(),
                    1 | 11 if tens < 8 => format!("{name} et {}", below(ones)),
                    _ => format!("{name}-{}", below(ones)),
                }
            }
            _ => {
                let (hundreds, rest) = (number / 100, number % 100);
                let name = match (hundreds, rest) {
                    (1, _) => "cent".to_owned(),
                    (_, 0) => format!("{} cents", FRENCH[hundreds as usize]),
                    _ => format!("{} cent", FRENCH[hundreds as usize]),
                };
                if rest == 0 {
                    name
                } else {
                    format!("{name} {}", below(rest))
                }
            }
        }
    }
    let (millions, thousands, rest) = steps(number);
    let mut words = Vec::new();
    match millions {
        0 => {}
        1 => words.push("un million".to_owned()),
        _ => words.push(format!("{} millions", below(millions))),
    }
    match thousands {
        0 => {}
        1 => words.push("mille".to_owned()),
        _ => words.push(format!("{} mille", below(thousands))),
    }
    if rest > 0 || number == 0 {
        words.push(below(rest));
    }
    words.join(" ")
}

const INDONESIAN: [&str; 12] = [
    "nol", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan",
    "sepuluh", "sebelas",
];

fn indonesian(number: u64) -> String {
    let with = |name: String, rest: u64| match rest {
        0 => name,
        _ => format!("{name} {}", indonesian(rest)),
    };
    match number {
        0..12 => INDONESIAN[number as usize].to_owned(),
        12..20 => format!("{} belas", INDONESIAN[number as usize - 10]),
        20..100 => with(
            format!("{} puluh", INDONESIAN[number as usize / 10]),
            number % 10,
        ),
        100..200 => with("seratus".to_owned(), number % 100),
        200..1_000 => with(
            format!("{} ratus", INDONESIAN[number as usize / 100]),
            number % 100,
        ),
        1_000..2_000 => with("seribu".to_owned(), number % 1_000),
        2_000..1_000_000 => with(
            format!("{} ribu", indonesian(number / 1_000)),
            number % 1_000,
        ),
        _ => with(
            format!("{} juta", indonesian(number / 1_000_000)),
            number % 1_000_000,
        ),
    }
}

const PORTUGUESE: [&str; 20] = [
    "zero",
    "um",
    "dois",
    "três",
    "quatro",
    "cinco",
    "seis",
    "sete",
    "oito",
    "nove",
    "dez",
    "onze",
    "doze",
    "treze",
    "catorze",
    "quinze",
    "dezesseis",
    "dezessete",
    "dezoito",
    "dezenove",
];
const PORTUGUESE_TENS: [&str; 10] = [
    "",
    "",
    "vinte",
    "trinta",
    "quarenta",
    "cinquenta",
    "sessenta",
    "setenta",
    "oitenta",
    "noventa",
];
const PORTUGUESE_HUNDREDS: [&str; 10] = [
    "",
    "cento",
    "duzentos",
    "trezentos",
    "quatrocentos",
    "quinhentos",
    "seiscentos",
    "setecentos",
    "oitocentos",
    "novecentos",
];

fn portuguese(number: u64) -> String {
    fn below(number: u64) -> String {
        let and = |name: &str, rest: u64| match rest {
            0 => name.to_owned(),
            _ => format!("{name} e {}", below(rest)),
        };
        match number {
            0..20 => PORTUGUESE[number as usize].to_owned(),
            20..100 => and(PORTUGUESE_TENS[number as usize / 10], number % 10),
            100 => "cem".to_owned(),
            _ => and(PORTUGUESE_HUNDREDS[number as usize / 100], number % 100),
        }
    }
    let (millions, thousands, rest) = steps(number);
    let mut words = Vec::new();
    match millions {
        0 => {}
        1 => words.push("um milhão".to_owned()),
        _ => words.push(format!("{} milhões", below(millions))),
    }
    match thousands {
        0 => {}
        1 => words.push("mil".to_owned()),
        _ => words.push(format!("{} mil", below(thousands))),
    }
    if rest > 0 || number == 0 {
        // "Mil e duzentos", but "mil duzentos e cinquenta".
        let is_round = rest < 100 || rest.is_multiple_of(100);
        let and = if is_round && !words.is_empty() {
            "e "
        } else {
            ""
        };
        words.push(format!("{and}{}", below(rest)));
    }
    words.join(" ")
}

const RUSSIAN: [&str; 20] = [
    "ноль",
    "один",
    "два",
    "три",
    "четыре",
    "пять",
    "шесть",
    "семь",
    "восемь",
    "девять",
    "десять",
    "одиннадцать",
    "двенадцать",
    "тринадцать",
    "четырнадцать",
    "пятнадцать",
    "шестнадцать",
    "семнадцать",
    "восемнадцать",
    "девятнадцать",
];
const RUSSIAN_TENS: [&str; 10] = [
    "",
    "",
    "двадцать",
    "тридцать",
    "сорок",
    "пятьдесят",
    "шестьдесят",
    "семьдесят",
    "восемьдесят",
    "девяносто",
];
const RUSSIAN_HUNDREDS: [&str; 10] = [
    "",
    "сто",
    "двести",
    "триста",
    "четыреста",
    "пятьсот",
    "шестьсот",
    "семьсот",
    "восемьсот",
    "девятьсот",
];

fn russian(number: u64) -> String {
    fn below(number: u64, is_thousands: bool) -> String {
        let mut words = vec![RUSSIAN_HUNDREDS[number as usize / 100]];
        let mut rest = number as usize % 100;
        if rest >= 20 {
            words.push(RUSSIAN_TENS[rest / 10]);
            rest %= 10;
        }
        if rest > 0 {
            words.push(match rest {
                1 if is_thousands => "одна",
                2 if is_thousands => "две",
                _ => RUSSIAN[rest],
            });
        }
        words.retain(|it| !it.is_empty());
        words.join(" ")
    }
    /// One, some and many of them have an ending each.
    fn counted(number: u64, names: [&'static str; 3]) -> &'static str {
        match (number % 10, number % 100) {
            (_, 11..=14) => names[2],
            (1, _) => names[0],
            (2..=4, _) => names[1],
            _ => names[2],
        }
    }
    if number == 0 {
        return RUSSIAN[0].to_owned();
    }
    let (millions, thousands, rest) = steps(number);
    let mut words = Vec::new();
    if millions > 0 {
        let name = counted(millions, ["миллион", "миллиона", "миллионов"]);
        words.push(format!("{} {name}", below(millions, false)));
    }
    if thousands > 0 {
        let name = counted(thousands, ["тысяча", "тысячи", "тысяч"]);
        words.push(format!("{} {name}", below(thousands, true)));
    }
    if rest > 0 {
        words.push(below(rest, false));
    }
    words.join(" ")
}

/// Millions, thousands and what is left.
fn steps(number: u64) -> (u64, u64, u64) {
    (number / 1_000_000, number / 1_000 % 1_000, number % 1_000)
}

/// Counted by tens of thousands.
struct Eastern {
    ones: [&'static str; 10],
    /// Ten, a hundred and a thousand; ten thousand; a hundred million.
    tens: [&'static str; 3],
    wan: &'static str,
    /// "One" is said before a hundred too, and a gap has a word.
    is_chinese: bool,
}

const JAPANESE: Eastern = Eastern {
    ones: ["ゼロ", "一", "二", "三", "四", "五", "六", "七", "八", "九"],
    tens: ["十", "百", "千"],
    wan: "万",
    is_chinese: false,
};
const KOREAN: Eastern = Eastern {
    ones: ["영", "일", "이", "삼", "사", "오", "육", "칠", "팔", "구"],
    tens: ["십", "백", "천"],
    wan: "만",
    is_chinese: false,
};
const CHINESE: Eastern = Eastern {
    ones: ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九"],
    tens: ["十", "百", "千"],
    wan: "万",
    is_chinese: true,
};

fn eastern(number: u64, words: &Eastern) -> String {
    fn below(number: u64, words: &Eastern) -> String {
        let mut out = String::new();
        let mut is_gap = false;
        for place in (0..4).rev() {
            let digit = number / 10_u64.pow(place) % 10;
            if digit == 0 {
                is_gap = !out.is_empty();
                continue;
            }
            if is_gap && words.is_chinese {
                out.push_str(words.ones[0]);
            }
            is_gap = false;
            let is_silent =
                digit == 1 && place > 0 && (!words.is_chinese || (place == 1 && out.is_empty()));
            if !is_silent {
                out.push_str(words.ones[digit as usize]);
            }
            if place > 0 {
                out.push_str(words.tens[place as usize - 1]);
            }
        }
        out
    }
    let (wan, rest) = (number / 10_000, number % 10_000);
    if number == 0 {
        return words.ones[0].to_owned();
    }
    if wan == 0 {
        return below(rest, words);
    }
    let before = if wan == 1 && words.wan == "만" {
        String::new()
    } else {
        eastern(wan, words)
    };
    let gap = if words.is_chinese && rest > 0 && rest < 1_000 {
        words.ones[0]
    } else {
        ""
    };
    let after = if rest == 0 {
        String::new()
    } else {
        below(rest, words)
    };
    format!("{before}{}{gap}{after}", words.wan)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn numbers_are_said_as_each_language_has_them() {
        for (language, text, said) in [
            ("de", "1.250 Zeilen", "eintausendzweihundertfünfzig Zeilen"),
            (
                "de",
                "Es ist 14:35 Uhr.",
                "Es ist vierzehn Uhr fünfunddreißig.",
            ),
            ("de", "um 9:00", "um neun Uhr"),
            (
                "de",
                "Opus 5.6 kostet 2,5 % mehr",
                "Opus fünf Punkt sechs kostet zwei Komma fünf Prozent mehr",
            ),
            ("de", "2.000.001", "zwei Millionen eins"),
            (
                "fr",
                "71, 80, 91, 200",
                "soixante et onze, quatre-vingts, quatre-vingt-onze, deux cents",
            ),
            ("fr", "1 250 lignes", "mille deux cent cinquante lignes"),
            ("fr", "Il est 14:35.", "Il est quatorze heures trente-cinq."),
            (
                "id",
                "1250 baris, 45 %",
                "seribu dua ratus lima puluh baris, empat puluh lima persen",
            ),
            ("id", "Pukul 14:35.", "Pukul empat belas tiga puluh lima."),
            ("pt", "1.250 linhas", "mil duzentos e cinquenta linhas"),
            ("pt", "1200", "mil e duzentos"),
            ("pt", "São 14:35", "São catorze e trinta e cinco"),
            ("ru", "1250 строк", "одна тысяча двести пятьдесят строк"),
            ("ru", "22 000", "двадцать две тысячи"),
            ("ja", "1250行、14:35", "千二百五十行、十四時三十五分"),
            ("ja", "10000", "一万"),
            ("ko", "1250줄, 45%", "천이백오십줄, 사십오퍼센트"),
            ("zh", "1250行，45%", "一千二百五十行，百分之四十五"),
            ("zh", "10203", "一万零二百零三"),
            ("zh", "Opus 5.6", "Opus 五点六"),
            ("de", "0171 5", "null eins sieben eins fünf"),
            ("en", "1250", "1250"),
        ] {
            assert_eq!(in_words(text, language), said, "{language}: {text}");
        }
    }
}
