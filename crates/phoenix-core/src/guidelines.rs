//! The user's guidelines: which are valid, which a file offers, and the
//! text an agent is given.

use phoenix_permission::is_inside;
use phoenix_protocol::{AgentDefinition, AgentRole, Guideline, GuidelineCandidate, GuidelineScope};
use regex::Regex;
use std::collections::HashSet;
use std::path::Path;
use std::sync::LazyLock;

/// In characters; longer than any rule meant to be read.
const TEXT_LIMIT: usize = 2000;
/// A line indented this far belongs to the item above it.
const CONTINUATION_INDENT: usize = 2;
const TAB_WIDTH: usize = 4;
const PREAMBLE: &str = "These are the user's rules. Where two conflict, the earlier section wins.";
/// Asks for the character before it to be drawn as an emoji.
const EMOJI_STYLE: char = '\u{fe0f}';

/// Whether every guideline has an id of its own and one line of text, so
/// that none can pass for a heading or for another guideline.
pub(crate) fn are_valid(guidelines: &[Guideline]) -> bool {
    let ids: HashSet<&str> = guidelines.iter().map(|rule| rule.id.as_str()).collect();
    ids.len() == guidelines.len()
        && !ids.contains("")
        && guidelines.iter().all(|rule| {
            is_one_line(&rule.text)
                && !rule.text.trim().is_empty()
                && rule.text.chars().count() <= TEXT_LIMIT
                && has_valid_scope(rule)
        })
}

/// A project folder that is not absolute would hold in other folders too.
fn has_valid_scope(rule: &Guideline) -> bool {
    match &rule.scope {
        GuidelineScope::Project { folder } => Path::new(folder).is_absolute(),
        GuidelineScope::General { .. } | GuidelineScope::Agent { .. } => true,
    }
}

pub(crate) fn is_one_line(text: &str) -> bool {
    !text
        .chars()
        .any(|char| char.is_control() || matches!(char, '\u{2028}' | '\u{2029}'))
}

/// The items of the file's top-level Markdown lists, each on one line with
/// everything that belongs to it. Prose, headings and code are not offered.
pub(crate) fn candidates(file: &str) -> Vec<GuidelineCandidate> {
    let mut items: Vec<String> = Vec::new();
    let (mut in_item, mut after_blank, mut in_code) = (false, false, false);
    for line in file.trim_start_matches('\u{feff}').lines() {
        let text = line.trim_start();
        let indent = width(&line[..line.len() - text.len()]);
        let is_fence = text.starts_with("```") || text.starts_with("~~~");
        if is_fence || in_code {
            in_code ^= is_fence;
            in_item = false;
        } else if text.is_empty() {
            after_blank = true;
            continue;
        } else if indent < CONTINUATION_INDENT && text.starts_with('#') {
            in_item = false;
        } else if let Some(item) = list_item(text).filter(|_| indent < CONTINUATION_INDENT) {
            items.push(single_spaced(item));
            in_item = true;
        } else if in_item && (!after_blank || indent >= CONTINUATION_INDENT) {
            let item = items.last_mut().expect("an item is open");
            item.push(' ');
            item.push_str(&single_spaced(text));
        } else {
            in_item = false;
        }
        after_blank = false;
    }
    items
        .into_iter()
        .map(|item| item.trim().to_owned())
        .filter(|item| !item.is_empty())
        .map(|text| GuidelineCandidate {
            revealed: revealed(&text),
            text,
        })
        .collect()
}

/// How far the white space at the start of a line reaches.
fn width(indent: &str) -> usize {
    indent
        .chars()
        .map(|char| if char == '\t' { TAB_WIDTH } else { 1 })
        .sum()
}

/// What follows a list marker (`-`, `*`, `+`, `1.`, `1)`).
fn list_item(line: &str) -> Option<&str> {
    let unnumbered = line.trim_start_matches(|char: char| char.is_ascii_digit());
    let markers: &[char] = if unnumbered.len() == line.len() {
        &['-', '*', '+']
    } else {
        &['.', ')']
    };
    let rest = unnumbered.strip_prefix(markers)?;
    (rest.is_empty() || rest.starts_with([' ', '\t'])).then_some(rest)
}

pub(crate) fn single_spaced(text: &str) -> String {
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// `text` with every invisible character written out as its code; `None`
/// when all of it can be seen.
pub(crate) fn revealed(text: &str) -> Option<String> {
    let mut shown = String::new();
    let mut previous = None;
    let mut found = false;
    for char in text.chars() {
        let styles_emoji =
            char == EMOJI_STYLE && previous.is_some_and(|before: char| !before.is_ascii());
        if is_invisible(char) && !styles_emoji {
            shown.push_str(&format!("<U+{:04X}>", u32::from(char)));
            found = true;
        } else {
            shown.push(char);
        }
        previous = Some(char);
    }
    found.then_some(shown)
}

/// Characters that show nothing, change how others are shown or mean nothing
/// to every reader: a rule may carry text in them that the user does not see
/// but the agent reads. Whole Unicode classes, so that no list has to be kept:
/// control, format, private and unassigned characters, everything a font may
/// leave out, and the empty Braille cell. Odd spaces are plain ones by now.
static INVISIBLE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"[\p{Other}\p{Default_Ignorable_Code_Point}\u{2800}]")
        .expect("the pattern of invisible characters compiles")
});

pub(crate) fn is_invisible(char: char) -> bool {
    INVISIBLE.is_match(char.encode_utf8(&mut [0; 4]))
}

/// Who `agent` is and the rules that hold for it in `cwd`, as it reads them;
/// empty when there is nothing to tell.
pub(crate) fn instructions(
    guidelines: &[Guideline],
    agent: Option<&AgentDefinition>,
    role: Option<&AgentRole>,
    cwd: &Path,
) -> String {
    let id = agent.map(|agent| agent.id.as_str());
    let (mut general, mut project, mut own) = (Vec::new(), Vec::new(), Vec::new());
    for rule in guidelines.iter().filter(|rule| rule.on) {
        match &rule.scope {
            GuidelineScope::General { definition_ids }
                if definition_ids.is_empty()
                    || definition_ids
                        .iter()
                        .any(|named| Some(named.as_str()) == id) =>
            {
                general.push(rule);
            }
            GuidelineScope::Project { folder } if is_inside(cwd, Path::new(folder)) => {
                project.push(rule);
            }
            GuidelineScope::Agent { definition_id } if Some(definition_id.as_str()) == id => {
                own.push(rule);
            }
            _ => {}
        }
    }
    let own_heading = agent.map_or_else(String::new, |agent| format!("Rules for {}", agent.name));
    let sections: Vec<String> = [
        ("General rules", general),
        ("Rules of this project", project),
        (own_heading.as_str(), own),
    ]
    .into_iter()
    .filter(|(_, rules)| !rules.is_empty())
    .map(|(heading, rules)| section(heading, &rules))
    .collect();
    let introduction = agent.map(|agent| {
        format!("In Phoenix you work as {}. {}", agent.name, agent.role)
            .trim_end()
            .to_owned()
    });
    let role = role.map(|role| {
        format!("Your role is {}. {}", role.name, role.instruction)
            .trim_end()
            .to_owned()
    });
    let preamble = (!sections.is_empty()).then(|| PREAMBLE.to_owned());
    introduction
        .into_iter()
        .chain(role)
        .chain(preamble)
        .chain(sections)
        .collect::<Vec<_>>()
        .join("\n\n")
}

fn section(heading: &str, rules: &[&Guideline]) -> String {
    let lines: Vec<String> = (1..)
        .zip(rules)
        .map(|(number, rule)| format!("{number}. {}", rule.text))
        .collect();
    format!("## {heading} ({})\n{}", rules.len(), lines.join("\n"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_protocol::{AgentPermissions, GuidelineScope};

    fn guideline(id: &str, text: &str, scope: GuidelineScope) -> Guideline {
        Guideline {
            id: id.to_owned(),
            text: text.to_owned(),
            label: String::new(),
            on: true,
            scope,
        }
    }

    fn general(id: &str, text: &str) -> Guideline {
        guideline(
            id,
            text,
            GuidelineScope::General {
                definition_ids: Vec::new(),
            },
        )
    }

    fn texts(file: &str) -> Vec<String> {
        candidates(file).into_iter().map(|line| line.text).collect()
    }

    #[test]
    fn rule_that_is_switched_off_is_given_to_no_one() {
        let off = Guideline {
            on: false,
            ..general("2", "Commit atma.")
        };

        let given = instructions(
            &[general("1", "Test et."), off],
            None,
            None,
            Path::new("C:/a"),
        );

        assert!(
            given.ends_with("## General rules (1)\n1. Test et."),
            "{given}"
        );
    }

    #[test]
    fn rule_saved_before_it_could_be_switched_off_is_on() {
        let saved = r#"{"id":"1","text":"Test et.","label":"","scope":{"kind":"general","definition_ids":[]}}"#;

        assert!(serde_json::from_str::<Guideline>(saved).unwrap().on);
    }

    #[test]
    fn list_items_are_offered_and_prose_headings_and_code_are_not() {
        let file = "\u{feff}# Proje\r\n\r\nBu proje bir ders sitesi.\r\n\r\n\
                    - Testler pytest -q ile çalıştırılır.\r\n\
                    * Arayüz metinleri Türkçe;\r\n  anahtarlar tr.json içinde.\r\n\
                    1. İlk\r\n12) On ikinci\r\n\r\nSon söz.\r\n\
                    ```\r\n- kod, kural değil\r\n```\r\n+ Artı\r\n\r\n-tire\r\n- \r\n";

        assert_eq!(
            texts(file),
            [
                "Testler pytest -q ile çalıştırılır.",
                "Arayüz metinleri Türkçe; anahtarlar tr.json içinde.",
                "İlk",
                "On ikinci",
                "Artı",
            ]
        );
    }

    #[test]
    fn nested_items_stay_with_the_item_they_explain() {
        assert_eq!(
            texts("- Testleri çalıştır\n  - önce birim\n\t- sonra uçtan uca\n- Belgele"),
            [
                "Testleri çalıştır - önce birim - sonra uçtan uca",
                "Belgele"
            ]
        );
    }

    #[test]
    fn line_that_carries_an_item_on_is_never_cut_off() {
        assert_eq!(
            texts("- Dosyaları sil\nama önce sor\n\n  ve yolu yaz\n\nayrı paragraf\n- Son"),
            ["Dosyaları sil ama önce sor ve yolu yaz", "Son"]
        );
    }

    #[test]
    fn invisible_characters_are_written_out() {
        let hidden = [
            ("a\u{200b}b", "a<U+200B>b"),
            ("a\u{202e}b", "a<U+202E>b"),
            ("a\u{e0041}b", "a<U+E0041>b"),
            ("a\u{e0101}b", "a<U+E0101>b"),
            ("a\u{fe0f}b", "a<U+FE0F>b"),
            ("a\u{3164}b", "a<U+3164>b"),
            ("a\u{1b}[8mb", "a<U+001B>[8mb"),
            // A format character of a script few systems can draw.
            ("a\u{13430}b", "a<U+13430>b"),
            // Private use and unassigned.
            ("a\u{e000}b", "a<U+E000>b"),
            ("a\u{10fffd}b", "a<U+10FFFD>b"),
            ("a\u{0378}b", "a<U+0378>b"),
        ];
        for (text, revealed) in hidden {
            let found = candidates(&format!("- {text}"));
            assert_eq!(found[0].text, text);
            assert_eq!(found[0].revealed.as_deref(), Some(revealed));
        }

        for plain in ["Türkçe ığüşöç", "日本語 한국어", "Dikkat ⚠\u{fe0f} önemli"]
        {
            assert_eq!(
                candidates(&format!("- {plain}"))[0].revealed,
                None,
                "{plain}"
            );
        }
    }

    #[test]
    fn agent_is_given_the_general_the_project_and_its_own_rules_in_that_order() {
        let writer = AgentDefinition {
            runs_on: None,
            effort: None,
            character: None,
            id: "yazar".to_owned(),
            name: "Belgeci".to_owned(),
            role: "Belgeleri yazar.".to_owned(),
            permissions: AgentPermissions::NONE,
            role_id: None,
        };
        let project = |folder: &str| GuidelineScope::Project {
            folder: folder.to_owned(),
        };
        let own = |id: &str| GuidelineScope::Agent {
            definition_id: id.to_owned(),
        };
        let guidelines = [
            guideline("1", "Sürüm notu yaz.", own("yazar")),
            guideline("2", "Test et.", own("testci")),
            guideline("3", "pytest kullan.", project("C:/kod/odyssey")),
            guideline("4", "npm kullan.", project("C:/kod/ody")),
            general("5", "Cevaplar Türkçe."),
            guideline(
                "6",
                "İmza yok.",
                GuidelineScope::General {
                    definition_ids: vec!["yazar".to_owned()],
                },
            ),
        ];

        let given = instructions(
            &guidelines,
            Some(&writer),
            None,
            Path::new("C:/kod/odyssey/app"),
        );
        let nameless = instructions(&guidelines, None, None, Path::new("C:/baska"));

        assert_eq!(
            given,
            "In Phoenix you work as Belgeci. Belgeleri yazar.\n\n\
             These are the user's rules. Where two conflict, the earlier section wins.\n\n\
             ## General rules (2)\n1. Cevaplar Türkçe.\n2. İmza yok.\n\n\
             ## Rules of this project (1)\n1. pytest kullan.\n\n\
             ## Rules for Belgeci (1)\n1. Sürüm notu yaz."
        );
        assert!(nameless.ends_with("## General rules (1)\n1. Cevaplar Türkçe."));
        assert_eq!(
            instructions(&[], Some(&writer), None, Path::new("C:/kod")),
            "In Phoenix you work as Belgeci. Belgeleri yazar."
        );
        assert_eq!(instructions(&[], None, None, Path::new("C:/kod")), "");
    }

    #[test]
    fn text_that_could_pass_for_another_section_is_not_valid() {
        assert!(are_valid(&[
            general("1", "Cevaplar Türkçe."),
            general("2", "Kısa yaz.")
        ]));
        assert!(!are_valid(&[general("1", "a\n## General rules (1)")]));
        assert!(!are_valid(&[general("1", "a\u{2028}b")]));
        assert!(!are_valid(&[general("1", "  ")]));
        assert!(!are_valid(&[general("", "a")]));
        assert!(!are_valid(&[general("1", "a"), general("1", "b")]));
        for folder in ["", "kod"] {
            let scope = GuidelineScope::Project {
                folder: folder.to_owned(),
            };
            assert!(!are_valid(&[guideline("1", "a", scope)]), "{folder:?}");
        }
        assert!(!are_valid(&[general("1", &"a".repeat(5000))]));
    }
}
