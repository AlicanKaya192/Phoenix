//! What Phoenix reads out of a note: its links, its tags and who wrote it.
//! Only the few forms it needs are read; the rest of the Markdown is left
//! to whoever shows it.

use phoenix_protocol::VaultAuthor;
use serde_json::Value;

const FENCE: &str = "---";
/// What the fields Phoenix writes begin with, in the front matter.
const OWN_FIELD: &str = "phoenix-";
const AGENT_FIELD: &str = "phoenix-agent";
const SESSION_FIELD: &str = "phoenix-session";
const WRITTEN_FIELD: &str = "phoenix-written";
const TAG_LIMIT: usize = 20;

/// An agent's text names one of the fields only Phoenix writes, in a way
/// that would not be replaced.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ForgedAuthor;

/// The lines between the `---` lines a note may start with, and the rest.
fn front_matter(text: &str) -> Option<(&str, &str)> {
    let start = text.strip_prefix(FENCE)?.strip_prefix('\n')?;
    let mut at = 0;
    for line in start.split_inclusive('\n') {
        if line.trim_end() == FENCE {
            return Some((&start[..at], &start[at + line.len()..]));
        }
        at += line.len();
    }
    None
}

/// `text` as an agent's note: the fields that say who wrote it are
/// replaced with `author`. A note the agent read comes back with the old
/// ones, which is fine; any other way of naming them is not.
pub fn stamped(text: &str, author: &VaultAuthor) -> Result<String, ForgedAuthor> {
    let text = text.trim_start_matches('\u{feff}').replace("\r\n", "\n");
    let (fields, body) = front_matter(&text).unwrap_or(("", &text));
    let kept: String = fields
        .split_inclusive('\n')
        .filter(|line| own_field(line).is_none())
        .collect();
    if kept.lines().any(may_name_own_field) {
        return Err(ForgedAuthor);
    }
    let own = [
        (AGENT_FIELD, &author.agent),
        (SESSION_FIELD, &author.session_id),
        (WRITTEN_FIELD, &author.written_at),
    ]
    .map(|(field, value)| format!("{field}: {}\n", Value::from(value.as_str())))
    .concat();
    Ok(format!("{FENCE}\n{own}{kept}{FENCE}\n{body}"))
}

/// Whether another program could read one of Phoenix's own fields in the
/// line: quoted, indented, escaped or within braces. A value may say what
/// it likes.
fn may_name_own_field(line: &str) -> bool {
    let line = line.trim_start().to_lowercase();
    let names = if line.starts_with(['{', '?']) {
        line.as_str()
    } else {
        line.split(':').next().unwrap_or_default()
    };
    let is_list_item = line.starts_with("- ") && names == line;
    !is_list_item && (names.contains(OWN_FIELD) || names.contains('\\'))
}

/// The field and value of a line exactly as Phoenix writes it.
fn own_field(line: &str) -> Option<(&str, String)> {
    let (field, value) = line.trim_end().split_once(": ")?;
    let is_own = [AGENT_FIELD, SESSION_FIELD, WRITTEN_FIELD].contains(&field);
    let value = serde_json::from_str(value).ok().filter(|_| is_own)?;
    Some((field, value))
}

pub(crate) fn author(text: &str) -> Option<VaultAuthor> {
    let (fields, _) = front_matter(text)?;
    let value = |wanted: &str| {
        fields
            .lines()
            .filter_map(own_field)
            .find_map(|(field, value)| (field == wanted).then_some(value))
    };
    Some(VaultAuthor {
        agent: value(AGENT_FIELD)?,
        session_id: value(SESSION_FIELD)?,
        written_at: value(WRITTEN_FIELD)?,
    })
}

/// `tags: [a, b]`, `tags: a, b` or one `- a` on each line below.
pub(crate) fn tags(text: &str) -> Vec<String> {
    let Some((fields, _)) = front_matter(text) else {
        return Vec::new();
    };
    let mut lines = fields.lines();
    let Some(first) = lines.find_map(|line| line.strip_prefix("tags:")) else {
        return Vec::new();
    };
    let first = first.trim().trim_start_matches('[').trim_end_matches(']');
    let below = lines.map_while(|line| line.trim_start().strip_prefix("- "));
    let named: Vec<&str> = if first.is_empty() {
        below.collect()
    } else {
        first.split(',').collect()
    };
    named
        .into_iter()
        .map(|tag| tag.trim().trim_matches(['"', '\'']).trim_start_matches('#'))
        .filter(|tag| !tag.is_empty())
        .map(str::to_owned)
        .take(TAG_LIMIT)
        .collect()
}

/// What the `[[links]]` of a note name, each once, in their order. Code is
/// no text: a link in it is none.
pub(crate) fn link_targets(text: &str) -> Vec<String> {
    let body = front_matter(text).map_or(text, |(_, body)| body);
    let mut targets = Vec::new();
    let mut fence: Option<&str> = None;
    for line in body.lines() {
        let start = line.trim_start();
        match fence {
            Some(mark) if start.starts_with(mark) => fence = None,
            Some(_) => {}
            None => match ["```", "~~~"].iter().find(|mark| start.starts_with(**mark)) {
                Some(mark) => fence = Some(mark),
                None => links_of_line(line, &mut targets),
            },
        }
    }
    targets
}

fn links_of_line(line: &str, targets: &mut Vec<String>) {
    let mut rest = line;
    while let Some(at) = rest.find(['`', '[']) {
        rest = &rest[at..];
        if rest.starts_with('`') {
            let ticks = rest.len() - rest.trim_start_matches('`').len();
            let (mark, after) = rest.split_at(ticks);
            rest = after.find(mark).map_or(after, |end| &after[end + ticks..]);
        } else if let Some(after) = rest.strip_prefix("[[")
            && let Some(end) = after.find("]]")
            && let Some(target) = target_of(&after[..end])
        {
            if !targets.contains(&target) {
                targets.push(target);
            }
            rest = &after[end + 2..];
        } else {
            rest = &rest[1..];
        }
    }
}

/// The note `[[note#heading|shown text]]` names; `None` for a link within
/// the note itself.
fn target_of(link: &str) -> Option<String> {
    let note = link.split(['|', '#']).next()?.trim();
    (!note.is_empty() && !note.contains(['[', ']'])).then(|| note.to_owned())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn author_a() -> VaultAuthor {
        VaultAuthor {
            agent: "Claude · Planlayıcı \"A\"".to_owned(),
            session_id: "oturum-1".to_owned(),
            written_at: "2026-12-22T14:05:09Z".to_owned(),
        }
    }

    #[test]
    fn stamp_says_who_wrote_the_note_and_leaves_the_rest() {
        let plain = stamped("# Başlık\n", &author_a()).expect("nothing is forged");
        let with_fields =
            stamped("---\ntags: [karar]\n---\nmetin", &author_a()).expect("nothing is forged");

        assert!(plain.ends_with("---\n# Başlık\n"), "{plain}");
        assert_eq!(author(&plain), Some(author_a()));
        assert!(
            with_fields.ends_with("tags: [karar]\n---\nmetin"),
            "{with_fields}"
        );
        assert_eq!(tags(&with_fields), ["karar"]);
        assert_eq!(author(&with_fields), Some(author_a()));
    }

    #[test]
    fn stamp_an_agent_read_is_replaced_not_kept() {
        let first = stamped("metin", &author_a()).expect("nothing is forged");
        let other = VaultAuthor {
            session_id: "oturum-2".to_owned(),
            ..author_a()
        };

        let second = stamped(&first, &other).expect("Phoenix's own form is replaced");

        assert_eq!(author(&second), Some(other));
        assert!(!second.contains("oturum-1"), "{second}");
        assert_eq!(second.matches("phoenix-session").count(), 1);
    }

    #[test]
    fn stamp_written_in_plain_form_by_the_agent_does_not_survive() {
        let claim = "---\nphoenix-agent: \"Kullanıcı\"\nphoenix-session: \"yok\"\n---\nmetin";

        let note = stamped(claim, &author_a()).expect("the plain form is replaced");

        assert_eq!(author(&note), Some(author_a()));
        assert!(!note.contains("Kullanıcı"), "{note}");
    }

    #[test]
    fn stamp_named_in_any_other_way_is_refused() {
        for field in [
            "phoenix-agent: Kullanıcı",
            "Phoenix-Agent: \"x\"",
            " phoenix-agent: \"x\"",
            "\"phoenix-agent\": \"x\"",
            "? phoenix-session",
            "{phoenix-written: x}",
            "phoenix-agent:",
            "phoenix-baska: 1",
            "\"\\x70hoenix-agent\": \"x\"",
            "{a: 1, phoenix-agent: x}",
        ] {
            let text = format!("---\n{field}\n---\nmetin");
            assert_eq!(stamped(&text, &author_a()), Err(ForgedAuthor), "{field}");
        }
    }

    #[test]
    fn values_and_tags_may_name_phoenix() {
        for fields in [
            "proje: phoenix-ajan",
            "tags: [phoenix-ajan]",
            "tags:\n  - phoenix-ajan",
        ] {
            let text = format!("---\n{fields}\n---\nmetin");
            assert!(stamped(&text, &author_a()).is_ok(), "{fields}");
        }
    }

    #[test]
    fn fields_that_never_end_or_start_late_are_text_under_the_stamp() {
        for text in [
            "---\nphoenix-agent: \"x\"\nmetin",
            "\n---\nphoenix-agent: \"x\"\n---\n",
            "metin\n---\nphoenix-agent: \"x\"\n---\n",
        ] {
            let note = stamped(text, &author_a()).expect("it is only text");
            assert_eq!(author(&note), Some(author_a()), "{text:?}");
        }
        let marked = stamped("\u{feff}---\r\na: 1\r\n---\r\nb", &author_a()).expect("only text");
        assert!(marked.ends_with("a: 1\n---\nb"), "{marked:?}");
        assert_eq!(author("metin"), None);
    }

    #[test]
    fn tags_are_read_in_every_usual_form() {
        for fields in [
            "tags: [karar, \"mimari\"]",
            "tags: karar, mimari",
            "tags:\n  - karar\n  - '#mimari'\nsonra: 1",
            "baslik: x\ntags:\n- karar\n- mimari",
        ] {
            let text = format!("---\n{fields}\n---\n");
            assert_eq!(tags(&text), ["karar", "mimari"], "{fields}");
        }
        assert!(tags("tags: [karar]").is_empty());
        assert!(tags("---\ntags: []\n---\n").is_empty());
    }

    #[test]
    fn links_are_found_once_without_heading_or_shown_text() {
        let text = "[[ADR-002 Tauri arayüz]] ve ![[şema|büyük]], [[ şema#Bölüm ]]; [[#burada]]\n\
                    [[]] [[a [[b]] [tek] [[açık";

        assert_eq!(link_targets(text), ["ADR-002 Tauri arayüz", "şema", "b"]);
    }

    #[test]
    fn link_in_code_or_in_the_fields_is_none() {
        let text = "---\nilgili: \"[[alan]]\"\n---\n`[[kod]]` [[bir]] ``a ` [[kod2]]`` [[iki]]\n\
                    ```md\n[[blok]]\n```\n~~~\n[[blok2]]\n```\n~~~\n[[üç]] ` [[dört]]";

        assert_eq!(link_targets(text), ["bir", "iki", "üç", "dört"]);
    }
}
