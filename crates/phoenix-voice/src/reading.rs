//! What is written in digits and signs, in the words one says for it. The
//! voice takes a sign for whatever it likes, and swallows some. Whatever none
//! of this knows stays as it is: a word is never left out.

use crate::counted::in_words;
use crate::numbers::{
    Tongue, behind_the_point, in_order, named, one_by_one, whole, with_ending, year_in_english,
};

const OPENS: &str = "([{\"'“‘«";
const CLOSES: &str = ".,;:!?)]}\"'”’»…";
const DASHES: [char; 4] = ['-', '–', '—', '−'];
const APOSTROPHES: [char; 2] = ['\'', '’'];

/// What is counted: its sign, and its name in Turkish, for one and for more in
/// English.
const UNITS: &[(&[&str], &str, &str, &str)] = &[
    (&["₺", "TL", "TRY"], "lira", "lira", "lira"),
    (&["$", "USD"], "dolar", "dollar", "dollars"),
    (&["€", "EUR"], "euro", "euro", "euros"),
    (&["£", "GBP"], "sterlin", "pound", "pounds"),
    (&["°C", "°", "ºC", "℃"], "derece", "degree", "degrees"),
    (
        &["°F"],
        "derece fahrenhayt",
        "degree Fahrenheit",
        "degrees Fahrenheit",
    ),
    (&["km"], "kilometre", "kilometer", "kilometers"),
    (&["m"], "metre", "meter", "meters"),
    (&["cm"], "santimetre", "centimeter", "centimeters"),
    (&["mm"], "milimetre", "millimeter", "millimeters"),
    (&["m²"], "metrekare", "square meter", "square meters"),
    (
        &["km²"],
        "kilometrekare",
        "square kilometer",
        "square kilometers",
    ),
    (&["kg"], "kilogram", "kilogram", "kilograms"),
    (&["g", "gr"], "gram", "gram", "grams"),
    (&["ml", "mL"], "mililitre", "milliliter", "milliliters"),
    (&["KB", "kB"], "kilobayt", "kilobyte", "kilobytes"),
    (&["MB"], "megabayt", "megabyte", "megabytes"),
    (&["GB"], "gigabayt", "gigabyte", "gigabytes"),
    (&["TB"], "terabayt", "terabyte", "terabytes"),
    (
        &["Mbps", "Mb/s"],
        "megabit",
        "megabit per second",
        "megabits per second",
    ),
    (&["Hz"], "herz", "hertz", "hertz"),
    (&["MHz"], "megaherz", "megahertz", "megahertz"),
    (&["GHz"], "gigaherz", "gigahertz", "gigahertz"),
    (&["W"], "vat", "watt", "watts"),
    (&["kW"], "kilovat", "kilowatt", "kilowatts"),
    (&["kWh"], "kilovat saat", "kilowatt hour", "kilowatt hours"),
    (&["px"], "piksel", "pixel", "pixels"),
    (&["ms"], "milisaniye", "millisecond", "milliseconds"),
    (&["sn"], "saniye", "second", "seconds"),
    (&["dk"], "dakika", "minute", "minutes"),
    (&["sa"], "saat", "hour", "hours"),
];
/// In Turkish the hour is said before the number: "saatte yüz yirmi kilometre".
const SPEEDS: [&str; 3] = ["km/sa", "km/h", "km/s"];
/// They stand between a number and what it counts.
const BIG: [&str; 9] = [
    "bin", "milyon", "milyar", "trilyon", "thousand", "million", "billion", "trillion", "yüz",
];
const MONTHS: [(&str, &str); 12] = [
    ("ocak", "January"),
    ("şubat", "February"),
    ("mart", "March"),
    ("nisan", "April"),
    ("mayıs", "May"),
    ("haziran", "June"),
    ("temmuz", "July"),
    ("ağustos", "August"),
    ("eylül", "September"),
    ("ekim", "October"),
    ("kasım", "November"),
    ("aralık", "December"),
];
/// Written short, with a point that ends no sentence.
const SHORT_IN_TURKISH: &[(&str, &str)] = &[
    ("dr", "doktor"),
    ("prof", "profesör"),
    ("doç", "doçent"),
    ("av", "avukat"),
    ("sn", "sayın"),
    ("örn", "örneğin"),
    ("bkz", "bakınız"),
    ("vb", "ve benzeri"),
    ("vs", "vesaire"),
];
const SHORT_IN_ENGLISH: &[(&str, &str)] = &[
    ("dr", "doctor"),
    ("mr", "mister"),
    ("mrs", "missus"),
    ("prof", "professor"),
    ("vs", "versus"),
    ("etc", "et cetera"),
    ("e.g", "for example"),
    ("i.e", "that is"),
];
/// Said letter by letter although they could be read as a word.
const LETTERS_ALL_THE_SAME: [&str; 3] = ["AB", "ABD", "USB"];

/// `text` as it is said in `language`, line by line.
pub fn read_out(text: &str, language: &str) -> String {
    let tongue = match language {
        "tr" => Tongue::Turkish,
        "en" => Tongue::English,
        _ => return in_words(text, language),
    };
    let lines: Vec<String> = text.lines().map(|line| read_line(line, tongue)).collect();
    lines.join("\n")
}

/// Whether the point after that word belongs to it and ends no sentence.
pub fn is_short_for(word: &str) -> bool {
    let word = word.to_lowercase();
    let word = word.trim_start_matches(|it| OPENS.contains(it));
    SHORT_IN_TURKISH
        .iter()
        .chain(SHORT_IN_ENGLISH)
        .any(|(short, _)| word.strip_suffix('.') == Some(short))
}

fn read_line(line: &str, tongue: Tongue) -> String {
    let words: Vec<Word> = line.split_whitespace().map(Word::of).collect();
    let mut said = Vec::new();
    let mut at = 0;
    while at < words.len() {
        let (word, used) = say(&words, at, tongue);
        if !word.is_empty() {
            said.push(word);
        }
        at += used;
    }
    said.join(" ")
}

/// A word without the marks around it.
#[derive(Debug, Clone, Copy)]
struct Word<'a> {
    before: &'a str,
    core: &'a str,
    after: &'a str,
}

impl<'a> Word<'a> {
    fn of(word: &'a str) -> Self {
        let inner = word.trim_start_matches(|it| OPENS.contains(it));
        let before = &word[..word.len() - inner.len()];
        let core = inner.trim_end_matches(|it| CLOSES.contains(it));
        Self {
            before,
            core,
            after: &inner[core.len()..],
        }
    }

    fn is_number(&self) -> bool {
        self.core
            .chars()
            .find(|it| !DASHES.contains(it))
            .is_some_and(|it| it.is_ascii_digit())
    }

    fn begins(&self, how: impl Fn(char) -> bool) -> bool {
        self.before.is_empty() && self.core.starts_with(how)
    }

    fn with(&self, said: &str) -> String {
        format!("{}{said}{}", self.before, self.after)
    }
}

/// What is said for the word there, and how many words that was.
fn say(words: &[Word], at: usize, tongue: Tongue) -> (String, usize) {
    let word = words[at];
    let next = words.get(at + 1);
    let before = at.checked_sub(1).map(|at| &words[at]);
    let is_digits = !word.core.is_empty() && word.core.chars().all(|it| it.is_ascii_digit());
    if is_digits && word.after == "." && word.before.is_empty() {
        let number = whole(word.core, tongue);
        // "3. çeyrekte" goes on with a small letter, "1. Süt" is of a list.
        if tongue == Tongue::Turkish && next.is_some_and(|it| it.begins(char::is_lowercase)) {
            return (in_order(&number, tongue), 1);
        }
        if at == 0 && next.is_some() {
            return (format!("{number},"), 1);
        }
    }
    if let Some(said) = written_short(&word, next, tongue) {
        return (said, 1);
    }
    let between = before.is_some_and(Word::is_number) && next.is_some_and(Word::is_number);
    if let Some(sign) = sign(word.core, between, tongue) {
        return (word.with(sign), 1);
    }
    if let Some((said, more)) = amount(&word, before, next, words.get(at + 2), tongue) {
        return (said, 1 + more);
    }
    if let Some((name, place)) = word.core.split_once('@')
        && !name.is_empty()
        && place.contains('.')
    {
        let (at, point) = match tongue {
            Tongue::Turkish => ("et", "nokta"),
            Tongue::English => ("at", "dot"),
        };
        let said = format!("{name} {at} {place}").replace('.', &format!(" {point} "));
        return (word.with(&mixed(&said, tongue)), 1);
    }
    let has_digits = word.core.chars().any(|it| it.is_ascii_digit());
    if has_digits || is_said_in_letters(word.core, tongue) {
        return (word.with(&mixed(word.core, tongue)), 1);
    }
    (word.with(word.core), 1)
}

fn written_short(word: &Word, next: Option<&Word>, tongue: Tongue) -> Option<String> {
    let rest = word.after.strip_prefix('.')?;
    let known = match tongue {
        Tongue::Turkish => SHORT_IN_TURKISH,
        Tongue::English => SHORT_IN_ENGLISH,
    };
    let written = word.core.to_lowercase();
    let (_, said) = known.iter().find(|(short, _)| *short == written)?;
    // The last one of a text ends its sentence as well.
    let point = if next.is_none() { "." } else { "" };
    Some(format!("{}{said}{point}{rest}", word.before))
}

fn sign(core: &str, is_between_numbers: bool, tongue: Tongue) -> Option<&'static str> {
    let (turkish, english) = match core {
        "&" => ("ve", "and"),
        "=" => ("eşittir", "equals"),
        _ if !is_between_numbers => return None,
        "+" => ("artı", "plus"),
        "-" | "−" => ("eksi", "minus"),
        "–" | "—" => ("ila", "to"),
        "×" | "*" | "x" => ("çarpı", "times"),
        "÷" | "/" => ("bölü", "over"),
        _ => return None,
    };
    Some(match tongue {
        Tongue::Turkish => turkish,
        Tongue::English => english,
    })
}

fn unit(
    sign: &str,
) -> Option<&'static (
    &'static [&'static str],
    &'static str,
    &'static str,
    &'static str,
)> {
    UNITS.iter().find(|(signs, ..)| signs.contains(&sign))
}

/// "TL'ye" into "TL" and "ye".
fn apart(core: &str) -> (&str, &str) {
    match core.split_once(APOSTROPHES) {
        Some((base, ending)) if !ending.is_empty() && ending.chars().all(char::is_alphabetic) => {
            (base, ending)
        }
        _ => (core, ""),
    }
}

fn ended(said: &str, ending: &str, tongue: Tongue) -> String {
    match (tongue, ending) {
        (_, "") => said.to_owned(),
        (Tongue::Turkish, _) if is_of_a_row(ending) => in_order(said, tongue),
        (Tongue::Turkish, _) => with_ending(said, ending, false),
        (Tongue::English, _) => format!("{said}'{ending}"),
    }
}

/// "5'inci"
fn is_of_a_row(ending: &str) -> bool {
    let plain = ending.replace(['ı', 'u', 'ü'], "i");
    plain == "inci" || plain == "nci"
}

/// A number with all that belongs to it: its sign, what it counts and an
/// ending; also a time, a day, or two numbers with something between them.
fn amount(
    word: &Word,
    before: Option<&Word>,
    next: Option<&Word>,
    after_next: Option<&Word>,
    tongue: Tongue,
) -> Option<(String, usize)> {
    let (base, mut ending) = apart(word.core);
    let is_turkish = tongue == Tongue::Turkish;
    let mut opening = Vec::new();
    let mut left = base;
    if let Some(rest) = left.strip_prefix(['~', '≈']) {
        opening.push(if is_turkish { "yaklaşık" } else { "about" });
        left = rest;
    }
    if let Some(rest) = left.strip_prefix(['-', '−']) {
        opening.push(if is_turkish { "eksi" } else { "minus" });
        left = rest;
    } else if let Some(rest) = left.strip_prefix('+') {
        opening.push(if is_turkish { "artı" } else { "plus" });
        left = rest;
    }
    let mut is_share = false;
    let mut counted = None;
    if let Some(rest) = left.strip_prefix('%').or_else(|| left.strip_suffix('%')) {
        is_share = true;
        left = rest;
    } else if let Some((sign, rest)) = split_first(left)
        && let Some(money) = unit(sign)
    {
        counted = Some(money);
        left = rest;
    }
    if !left.starts_with(|it: char| it.is_ascii_digit()) {
        return version(left, tongue).map(|said| (word.with(&ended(&said, ending, tongue)), 0));
    }
    let mut is_speed = false;
    let digits_end = left
        .rfind(|it: char| it.is_ascii_digit())
        .map_or(0, |at| at + 1);
    let (number, attached) = left.split_at(digits_end);
    if !attached.is_empty() {
        if SPEEDS.contains(&attached) {
            is_speed = true;
        } else if counted.is_none()
            && let Some(it) = unit(attached)
        {
            counted = Some(it);
        } else if (is_turkish && is_of_a_row(attached))
            || (!is_turkish && ["st", "nd", "rd", "th"].contains(&attached))
        {
            let said = in_order(&count(number, false, tongue)?, tongue);
            return Some((word.with(&said), 0));
        } else {
            return None;
        }
    }
    // What the number counts may stand apart from it.
    let mut used = 0;
    let mut end = word.after;
    let mut big = "";
    if attached.is_empty() && word.after.is_empty() && ending.is_empty() {
        let mut following = next;
        if let Some(it) = following
            && counted.is_some()
            && it.before.is_empty()
            && BIG.contains(&it.core)
        {
            big = it.core;
            end = it.after;
            used += 1;
            following = after_next.filter(|_| it.after.is_empty());
        }
        if counted.is_none()
            && !is_share
            && let Some(it) = following.filter(|it| it.before.is_empty())
        {
            let (sign, sign_ending) = apart(it.core);
            let known = unit(sign);
            if known.is_some() || SPEEDS.contains(&sign) || sign == "%" {
                counted = known;
                is_speed = SPEEDS.contains(&sign);
                is_share = sign == "%";
                ending = sign_ending;
                end = it.after;
                used += 1;
            }
        }
    }
    let is_measure = is_share || counted.is_some() || is_speed;
    let is_hour = before.is_some_and(|it| it.core.to_lowercase().starts_with("saat"));
    let is_year_there = before.is_some_and(|it| tells_of_a_year(it.core));
    let mut said = day(number, tongue)
        .or_else(|| hour(number, is_hour, tongue))
        .or_else(|| two(number, is_measure, tongue))
        .or_else(|| year(number, is_year_there && !is_measure, tongue))
        .or_else(|| count(number, is_measure, tongue))
        .or_else(|| parts(number, tongue))?;
    let is_one = said == "one";
    if !big.is_empty() {
        said = format!("{said} {big}");
    }
    let mut opening = opening.join(" ");
    let mut add = |word: &str| {
        if !opening.is_empty() {
            opening.push(' ');
        }
        opening.push_str(word);
    };
    if is_share {
        // Somebody wrote "yüzde %5".
        let is_said = before.is_some_and(|it| it.core.to_lowercase() == "yüzde");
        if is_turkish && !is_said {
            add("yüzde");
        } else if !is_turkish {
            said.push_str(" percent");
        }
    }
    if is_speed {
        if is_turkish {
            add("saatte");
            said.push_str(" kilometre");
        } else {
            said.push_str(" kilometers per hour");
        }
    } else if let Some((_, turkish, one, more)) = counted {
        said.push(' ');
        said.push_str(match tongue {
            Tongue::Turkish => turkish,
            Tongue::English if is_one => one,
            Tongue::English => more,
        });
    }
    let said = ended(&said, ending, tongue);
    let space = if opening.is_empty() { "" } else { " " };
    Some((format!("{}{opening}{space}{said}{end}", word.before), used))
}

/// The first letter and the rest.
fn split_first(text: &str) -> Option<(&str, &str)> {
    let first = text.chars().next()?;
    Some(text.split_at(first.len_utf8()))
}

fn tells_of_a_year(word: &str) -> bool {
    let word = word.to_lowercase();
    ["in", "since", "until", "by", "of", "year", "from"].contains(&word.as_str())
        || MONTHS.iter().any(|(_, name)| name.to_lowercase() == word)
}

fn year(digits: &str, is_one: bool, tongue: Tongue) -> Option<String> {
    let year: u64 = digits.parse().ok()?;
    let is_likely = (1_100..2_100).contains(&year) && digits.len() == 4;
    (is_one && is_likely && tongue == Tongue::English).then(|| year_in_english(year))
}

fn numbers<const N: usize>(text: &str, sign: char) -> Option<[u64; N]> {
    let parts: Vec<&str> = text.split(sign).collect();
    let parts: [&str; N] = parts.try_into().ok()?;
    let mut out = [0; N];
    for (place, part) in out.iter_mut().zip(parts) {
        if part.is_empty() || !part.chars().all(|it| it.is_ascii_digit()) {
            return None;
        }
        *place = part.parse().ok()?;
    }
    Some(out)
}

fn day(written: &str, tongue: Tongue) -> Option<String> {
    let from_the_year = numbers::<3>(written, '-').map(|[year, month, day]| [day, month, year]);
    let [day, month, year] = from_the_year
        .or_else(|| numbers::<3>(written, '.'))
        .or_else(|| numbers::<3>(written, '/'))?;
    // In America the month comes first.
    let (day, month) = if month > 12 && tongue == Tongue::English {
        (month, day)
    } else {
        (day, month)
    };
    let is_one = (1..=31).contains(&day) && (1..=12).contains(&month);
    if !is_one || !(1_000..10_000).contains(&year) {
        return None;
    }
    let (turkish, english) = MONTHS[month as usize - 1];
    Some(match tongue {
        Tongue::Turkish => format!("{} {turkish} {}", named(day, tongue), named(year, tongue)),
        Tongue::English => format!(
            "{english} {}, {}",
            in_order(&named(day, tongue), tongue),
            year_in_english(year)
        ),
    })
}

/// "14:30"; with a point only where it says before that it is an hour.
fn hour(written: &str, is_said_before: bool, tongue: Tongue) -> Option<String> {
    let of = |written: &str| {
        let (hour, minute) = written.split_once(if written.contains(':') {
            ':'
        } else if is_said_before && tongue == Tongue::Turkish {
            '.'
        } else {
            return None;
        })?;
        let [hours, minutes] = numbers::<2>(&format!("{hour}:{minute}"), ':')?;
        (hour.len() <= 2 && minute.len() == 2 && hours < 24 && minutes < 60).then_some(())?;
        let name = named(hours, tongue);
        Some(match (minutes, tongue) {
            (0, Tongue::Turkish) => name,
            (0, Tongue::English) => format!("{name} o'clock"),
            (1..10, Tongue::English) => format!("{name} oh {}", named(minutes, tongue)),
            _ => format!("{name} {}", whole(minute, tongue)),
        })
    };
    if let Some((from, to)) = written.split_once(DASHES) {
        return Some(format!("{} {} {}", of(from)?, to_word(tongue), of(to)?));
    }
    of(written)
}

fn to_word(tongue: Tongue) -> &'static str {
    match tongue {
        Tongue::Turkish => "ila",
        Tongue::English => "to",
    }
}

/// "10-15", "3-1" or "3/4".
fn two(written: &str, is_measure: bool, tongue: Tongue) -> Option<String> {
    let of = |number: &str| count(number, is_measure, tongue);
    if let Some((above, below)) = written.split_once('/') {
        let sign = match tongue {
            Tongue::Turkish => "bölü",
            Tongue::English => "over",
        };
        return Some(format!("{} {sign} {}", of(above)?, of(below)?));
    }
    let (from, to) = written.split_once(DASHES)?;
    if [from, to]
        .iter()
        .any(|it| it.len() > 1 && it.starts_with('0') && !it.contains(['.', ',']))
    {
        return None;
    }
    if let (Some(from), Some(to)) = (year(from, true, tongue), year(to, true, tongue)) {
        return Some(format!("{from} {} {to}", to_word(tongue)));
    }
    let (first, second) = (of(from)?, of(to)?);
    let is_less = match (from.parse::<u64>(), to.parse::<u64>()) {
        (Ok(from), Ok(to)) => from < to,
        _ => true,
    };
    // Nobody counts down: that is how a game ended.
    Some(if is_less {
        format!("{first} {} {second}", to_word(tongue))
    } else {
        format!("{first} {second}")
    })
}

fn version(written: &str, tongue: Tongue) -> Option<String> {
    let numbers = written.strip_prefix(['v', 'V'])?;
    let said = parts(numbers, tongue)?;
    Some(match tongue {
        Tongue::Turkish => format!("sürüm {said}"),
        Tongue::English => format!("version {said}"),
    })
}

/// "1.2.3" as "bir nokta iki nokta üç".
fn parts(written: &str, tongue: Tongue) -> Option<String> {
    let parts: Option<Vec<String>> = written
        .split('.')
        .map(|part| {
            let is_one = !part.is_empty() && part.chars().all(|it| it.is_ascii_digit());
            is_one.then(|| whole(part, tongue))
        })
        .collect();
    let point = match tongue {
        Tongue::Turkish => " nokta ",
        Tongue::English => " point ",
    };
    Some(parts?.join(point))
}

/// One number, as it is written in that language: "11.073,5" or "11,073.5".
fn count(written: &str, is_measure: bool, tongue: Tongue) -> Option<String> {
    let (groups, point) = match tongue {
        Tongue::Turkish => ('.', ','),
        Tongue::English => (',', '.'),
    };
    if !written.starts_with(|it: char| it.is_ascii_digit()) {
        return None;
    }
    let without = |sign: char, text: &str| -> Option<String> {
        if text.contains(sign) {
            let parts: Vec<&str> = text.split(sign).collect();
            let is_grouped = !parts[0].starts_with('0')
                && (1..=3).contains(&parts[0].len())
                && parts[1..].iter().all(|part| part.len() == 3);
            if !is_grouped {
                return None;
            }
        }
        let digits: String = text.chars().filter(|it| *it != sign).collect();
        digits
            .chars()
            .all(|it| it.is_ascii_digit())
            .then_some(digits)
    };
    if let Some(digits) = without(groups, written) {
        return Some(whole(&digits, tongue));
    }
    // Of the other language, where it cannot be anything else.
    if written.matches(point).count() > 1
        && let Some(digits) = without(point, written)
    {
        return Some(whole(&digits, tongue));
    }
    let comma = match tongue {
        Tongue::Turkish => "virgül",
        Tongue::English => "point",
    };
    let (sign, name) = if written.contains(point) {
        (point, comma)
    } else if tongue == Tongue::Turkish && written.matches('.').count() == 1 {
        ('.', if is_measure { comma } else { "nokta" })
    } else {
        return None;
    };
    let (before, behind) = written.split_once(sign)?;
    let before = without(groups, before)?;
    if behind.is_empty() || !behind.chars().all(|it| it.is_ascii_digit()) {
        return None;
    }
    let before = match before.as_str() {
        // "0,05" begins with a zero and is no telephone.
        "0" => one_by_one("0", tongue),
        digits => whole(digits, tongue),
    };
    Some(format!(
        "{before} {name} {}",
        behind_the_point(behind, tongue)
    ))
}

/// Letters and digits in one word, each by itself: "GPT-5", "A4", "3:1".
fn mixed(core: &str, tongue: Tongue) -> String {
    let (base, ending) = apart(core);
    let mut said: Vec<String> = Vec::new();
    let mut letters = base.chars().peekable();
    while let Some(letter) = letters.next() {
        if letter.is_ascii_digit() {
            let mut run = String::from(letter);
            while let Some(digit) = letters.next_if(char::is_ascii_digit) {
                run.push(digit);
            }
            said.push(whole(&run, tongue));
        } else if letter.is_alphabetic() {
            let mut run = String::from(letter);
            while let Some(more) = letters.next_if(|it| it.is_alphabetic()) {
                run.push(more);
            }
            said.push(in_letters(&run, tongue).unwrap_or(run));
        } else if letter.is_whitespace() || "-–—:/_\\".contains(letter) {
            // A breath is all one hears of it.
        } else if matches!(letter, '.' | ',') {
            let is_point = letter == '.' || tongue == Tongue::English;
            said.push(match tongue {
                Tongue::Turkish if is_point => "nokta".to_owned(),
                Tongue::Turkish => "virgül".to_owned(),
                Tongue::English => "point".to_owned(),
            });
        } else {
            said.push(letter.to_string());
        }
    }
    if let Some(last) = said.last_mut() {
        *last = ended(last, ending, tongue);
    }
    said.join(" ")
}

fn is_said_in_letters(core: &str, tongue: Tongue) -> bool {
    core.split(|it: char| !it.is_alphabetic())
        .any(|part| in_letters(part, tongue).is_some())
}

/// "TCMB" is "te ce me be": nobody can read it as a word.
fn in_letters(word: &str, tongue: Tongue) -> Option<String> {
    if tongue == Tongue::English {
        return None;
    }
    if word == "GPT" {
        return Some("ci pi ti".to_owned());
    }
    let count = word.chars().count();
    let is_short = (2..=6).contains(&count) && word.chars().all(char::is_uppercase);
    let has_vowel = word.contains(['A', 'E', 'I', 'İ', 'O', 'Ö', 'U', 'Ü']);
    let is_roman = word.chars().all(|it| "XV".contains(it));
    if !is_short || is_roman || has_vowel && !LETTERS_ALL_THE_SAME.contains(&word) {
        return None;
    }
    let names: Vec<&str> = word.chars().map(letter_in_turkish).collect();
    Some(names.join(" "))
}

fn letter_in_turkish(letter: char) -> &'static str {
    match letter {
        'A' => "a",
        'B' => "be",
        'C' => "ce",
        'Ç' => "çe",
        'D' => "de",
        'E' => "e",
        'F' => "fe",
        'G' => "ge",
        'Ğ' => "yumuşak ge",
        'H' => "he",
        'I' => "ı",
        'İ' => "i",
        'J' => "je",
        'K' => "ke",
        'L' => "le",
        'M' => "me",
        'N' => "ne",
        'O' => "o",
        'Ö' => "ö",
        'P' => "pe",
        'Q' => "kü",
        'R' => "re",
        'S' => "se",
        'Ş' => "şe",
        'T' => "te",
        'U' => "u",
        'Ü' => "ü",
        'V' => "ve",
        'W' => "çift ve",
        'X' => "iks",
        'Y' => "ye",
        'Z' => "ze",
        _ => "",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn all(language: &str, table: &[(&str, &str)]) {
        for (written, said) in table {
            assert_eq!(read_out(written, language), *said, "{written}");
        }
    }

    #[test]
    fn turkish_is_read_as_one_says_it() {
        all(
            "tr",
            &[
                (
                    "BIST 100 endeksi günü yüzde 0,19 düşüşle 11.073 puandan kapattı.",
                    "BIST yüz endeksi günü yüzde sıfır virgül on dokuz düşüşle on bir bin yetmiş üç puandan kapattı.",
                ),
                ("dolar 51,63 lira.", "dolar elli bir virgül altmış üç lira."),
                ("%0,19", "yüzde sıfır virgül on dokuz"),
                ("yüzde %5", "yüzde beş"),
                ("%0,05", "yüzde sıfır virgül sıfır beş"),
                ("%5'i", "yüzde beşi"),
                ("5 % arttı", "yüzde beş arttı"),
                ("1.250.000 TL", "bir milyon iki yüz elli bin lira"),
                ("1.250,50 TL", "bin iki yüz elli virgül elli lira"),
                ("₺51,63", "elli bir virgül altmış üç lira"),
                ("$3.5", "üç virgül beş dolar"),
                ("€1,08", "bir virgül sıfır sekiz euro"),
                ("100 TL'ye", "yüz liraya"),
                ("(100 TL'den, 5$'a)", "(yüz liradan, beş dolara)"),
                ("4,5 milyar dolar", "dört virgül beş milyar dolar"),
                ("$4,5 milyar.", "dört virgül beş milyar dolar."),
                ("saat 14:30", "saat on dört otuz"),
                ("09:05", "dokuz sıfır beş"),
                ("saat 14.30'da", "saat on dört otuzda"),
                ("Saat 12:00", "Saat on iki"),
                ("14:00-15:30 arası", "on dört ila on beş otuz arası"),
                ("25.12.2026", "yirmi beş aralık iki bin yirmi altı"),
                ("25/12/2026", "yirmi beş aralık iki bin yirmi altı"),
                ("2026-12-25", "yirmi beş aralık iki bin yirmi altı"),
                (
                    "45.13.2026",
                    "kırk beş nokta on üç nokta iki bin yirmi altı",
                ),
                ("3. çeyrekte", "üçüncü çeyrekte"),
                ("Takım 4. sırada", "Takım dördüncü sırada"),
                ("1. Süt", "bir, Süt"),
                ("Puanı 5. Sonra durdu.", "Puanı beş. Sonra durdu."),
                ("2026'da", "iki bin yirmi altıda"),
                ("4'ü", "dördü"),
                ("5'inci", "beşinci"),
                ("1923'te", "bin dokuz yüz yirmi üçte"),
                ("10-15 dakika", "on ila on beş dakika"),
                (
                    "2024–2026 arası",
                    "iki bin yirmi dört ila iki bin yirmi altı arası",
                ),
                ("maç 3-1 bitti", "maç üç bir bitti"),
                ("-5 derece", "eksi beş derece"),
                ("22 °C", "yirmi iki derece"),
                ("36,6°C", "otuz altı virgül altı derece"),
                ("120 km/sa", "saatte yüz yirmi kilometre"),
                ("16 GB'ye", "on altı gigabayta"),
                ("GPT-5", "ci pi ti beş"),
                ("v1.2.3", "sürüm bir nokta iki nokta üç"),
                ("3.14", "üç nokta on dört"),
                ("TCMB'nin", "te ce me benin"),
                ("AB’nin", "a benin"),
                ("TÜİK", "TÜİK"),
                ("Dr. Ahmet", "doktor Ahmet"),
                ("ali@ornek.com", "ali et ornek nokta com"),
                ("~50 kişi", "yaklaşık elli kişi"),
                ("5 × 3 = 15", "beş çarpı üç eşittir on beş"),
                (
                    "11.073/11.500",
                    "on bir bin yetmiş üç bölü on bir bin beş yüz",
                ),
                (
                    "0532 555 44 33",
                    "sıfır beş üç iki beş yüz elli beş kırk dört otuz üç",
                ),
                ("1.000", "bin"),
                ("A4 kağıt, 3D", "A dört kağıt, üç D"),
                ("iPhone 15 Pro", "iPhone on beş Pro"),
            ],
        );
    }

    #[test]
    fn english_is_read_as_one_says_it() {
        all(
            "en",
            &[
                ("11,073 points", "eleven thousand seventy-three points"),
                ("0.19%", "zero point one nine percent"),
                ("$3.50", "three point five zero dollars"),
                ("$1", "one dollar"),
                (
                    "$1,250,000",
                    "one million two hundred fifty thousand dollars",
                ),
                ("$4.5 billion", "four point five billion dollars"),
                ("14:30", "fourteen thirty"),
                ("at 9:05.", "at nine oh five."),
                ("3rd", "third"),
                ("the 21st", "the twenty-first"),
                ("10-15 minutes", "ten to fifteen minutes"),
                ("-5°C", "minus five degrees"),
                ("v1.2.3", "version one point two point three"),
                ("2024–2026", "twenty twenty-four to twenty twenty-six"),
                ("in 2026", "in twenty twenty-six"),
                ("2048 files", "two thousand forty-eight files"),
                ("12/25/2026", "December twenty-fifth, twenty twenty-six"),
                ("Dr. Smith & Co.", "doctor Smith and Co."),
            ],
        );
    }

    #[test]
    fn no_digit_is_left_and_no_word_is_lost() {
        for written in [
            "x86_64 ve ~/a1/b2",
            "1,2,3",
            "7:3:1",
            "12.345.67",
            "%",
            "%%5",
            "5'5'5",
            "٣ ve ½",
            "--5--",
            "3..4",
            "#42!",
            "1e9",
            "192.168.1.1:8080",
        ] {
            for language in ["tr", "en"] {
                let said = read_out(written, language);
                assert!(
                    !said.contains(|it: char| it.is_ascii_digit()),
                    "{written}: {said}"
                );
                assert!(!said.is_empty(), "{written}");
            }
        }
        for plain in ["Merhaba, nasılsın?", "It's done.", "“Evet” dedi…", ""] {
            assert_eq!(read_out(plain, "tr"), plain);
        }
    }
}
