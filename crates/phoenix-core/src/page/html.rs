//! Reads markup down to the elements and attributes listed here.
//!
//! It is no browser's parser and need not agree with one: what comes out is
//! written anew from the lists, so a page read differently elsewhere can only
//! look different. A sign that opens nothing it understands is plain text.

use super::address::is_outside;
use super::css;
use phoenix_protocol::AppPart;
use std::collections::BTreeMap;

const ELEMENTS: &[&str] = &[
    "abbr",
    "article",
    "aside",
    "b",
    "blockquote",
    "br",
    "caption",
    "center",
    "code",
    "col",
    "colgroup",
    "dd",
    "del",
    "details",
    "div",
    "dl",
    "dt",
    "em",
    "figcaption",
    "figure",
    "font",
    "footer",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "header",
    "hr",
    "i",
    "ins",
    "kbd",
    "li",
    "main",
    "mark",
    "meter",
    "ol",
    "p",
    "pre",
    "progress",
    "q",
    "s",
    "samp",
    "section",
    "small",
    "span",
    "strong",
    "sub",
    "summary",
    "sup",
    "table",
    "tbody",
    "td",
    "tfoot",
    "th",
    "thead",
    "time",
    "tr",
    "u",
    "ul",
    "var",
    "wbr",
];
/// The ones of them that never close.
const VOID: &[&str] = &["br", "col", "hr", "wbr"];
/// Left out with everything in them: a browser reads it as something else
/// than the page's own text.
const WITH_CONTENT: &[&str] = &[
    "applet",
    "audio",
    "canvas",
    "iframe",
    "math",
    "noembed",
    "noframes",
    "noscript",
    "object",
    "plaintext",
    "script",
    "select",
    "svg",
    "template",
    "textarea",
    "title",
    "video",
    "xmp",
];
/// Tags every page has around it; leaving them out loses nothing.
const AROUND_THE_PAGE: &[&str] = &["body", "head", "html", "meta", "title"];

/// Free text, on every element.
const TEXT_ATTRIBUTES: &[&str] = &["class", "dir", "id", "lang", "title"];
/// One word, number or colour, on every element.
const PLAIN_ATTRIBUTES: &[&str] = &[
    "align",
    "bgcolor",
    "border",
    "cellpadding",
    "cellspacing",
    "color",
    "colspan",
    "face",
    "height",
    "high",
    "low",
    "max",
    "min",
    "open",
    "optimum",
    "reversed",
    "rowspan",
    "scope",
    "size",
    "span",
    "start",
    "type",
    "valign",
    "value",
    "width",
];
/// Where an element names a place to load or go to. Every one is left out.
const ADDRESS_ATTRIBUTES: &[&str] = &[
    "action",
    "background",
    "cite",
    "data",
    "formaction",
    "href",
    "longdesc",
    "manifest",
    "ping",
    "poster",
    "src",
    "srcset",
    "xlink:href",
];
const LONGEST_PLAIN_VALUE: usize = 80;
/// In bytes. More than any tag needs, and it bounds how far each `<` is
/// followed.
const LONGEST_TAG: usize = 4096;
const MOST_ATTRIBUTES: usize = 32;
/// Elements within elements; a browser gives up at a few hundred.
const DEEPEST: usize = 64;

/// Named characters a page is likely to use; any other stays as written.
const NAMED: &[(&str, char)] = &[
    ("amp", '&'),
    ("apos", '\''),
    ("bull", '•'),
    ("check", '✓'),
    ("copy", '©'),
    ("deg", '°'),
    ("gt", '>'),
    ("hellip", '…'),
    ("laquo", '«'),
    ("larr", '←'),
    ("lt", '<'),
    ("mdash", '—'),
    ("middot", '·'),
    ("minus", '−'),
    ("nbsp", '\u{a0}'),
    ("ndash", '–'),
    ("quot", '"'),
    ("raquo", '»'),
    ("rarr", '→'),
    ("times", '×'),
];
const LONGEST_REFERENCE: usize = 10;

#[derive(Debug, Default)]
pub(super) struct Reading {
    pub parts: Vec<AppPart>,
    pub style: String,
    pub link_removed: bool,
    /// Something else than an address was left out too, or instead.
    pub left_out: bool,
}

struct Tag {
    name: String,
    attributes: Vec<(String, String)>,
}

#[derive(Default)]
struct Reader {
    reading: Reading,
    /// Text not yet put into a part; what is left out in between does not
    /// part it, so a secret cannot be broken up that way.
    text: String,
    open: Vec<String>,
    /// No comment ends from here on; looking again would find the same.
    no_comment_ends: bool,
}

pub(super) fn read(html: &str) -> Reading {
    let mut reader = Reader::default();
    let mut rest = html;
    while let Some(at) = rest.find('<') {
        reader.text.push_str(&decoded(&rest[..at]));
        rest = match reader.markup(&rest[at..]) {
            Some(after) => after,
            None => {
                reader.text.push('<');
                &rest[at + 1..]
            }
        };
    }
    reader.text.push_str(&decoded(rest));
    while !reader.open.is_empty() {
        reader.close_last();
    }
    reader.end_text();
    reader.reading
}

impl Reader {
    /// What comes after the markup `html` begins with; `None` when it is not
    /// markup this reader understands.
    fn markup<'a>(&mut self, html: &'a str) -> Option<&'a str> {
        let inside = &html[1..];
        if let Some(comment) = inside.strip_prefix("!--") {
            return self.comment(comment);
        }
        if let Some(name) = inside.strip_prefix('/') {
            let (tag, after) = tag(name)?;
            if let Some(at) = self.open.iter().rposition(|open| *open == tag.name) {
                while self.open.len() > at {
                    self.close_last();
                }
            }
            return Some(after);
        }
        if inside.starts_with(['!', '?']) {
            return Some(&inside[within_a_tag(inside).find('>')? + 1..]);
        }
        let (tag, after) = tag(inside)?;
        Some(self.element(tag, after))
    }

    fn comment<'a>(&mut self, comment: &'a str) -> Option<&'a str> {
        if self.no_comment_ends {
            return None;
        }
        let after = comment.split_once("-->").map(|(_, after)| after);
        self.no_comment_ends = after.is_none();
        after
    }

    /// Takes the element in or leaves it out; gives what to read next.
    fn element<'a>(&mut self, tag: Tag, after: &'a str) -> &'a str {
        let leads_out = |(name, value): &(String, String)| match name.as_str() {
            // `<meta http-equiv="refresh" content="0; url=…">`
            "content" => {
                let lower = value.to_ascii_lowercase();
                lower
                    .split_once("url=")
                    .is_some_and(|(_, address)| is_outside(address.trim_start_matches(['"', '\''])))
            }
            name => ADDRESS_ATTRIBUTES.contains(&name) && is_outside(value),
        };
        self.reading.link_removed |= tag.attributes.iter().any(leads_out);
        let name = tag.name.as_str();
        if name == "style" {
            let (css, after) = content(name, after);
            let rules = css::sheet(css);
            self.reading.style.push_str(&rules.text);
            self.reading.left_out |= rules.left_out;
            self.reading.link_removed |= rules.held_address;
            return after;
        }
        let is_known = ELEMENTS.contains(&name) && self.open.len() < DEEPEST;
        self.reading.left_out |= !is_known && !AROUND_THE_PAGE.contains(&name);
        if WITH_CONTENT.contains(&name) {
            return content(name, after).1;
        }
        if is_known {
            self.open(tag);
        }
        after
    }

    fn open(&mut self, tag: Tag) {
        self.end_text();
        let mut attributes = BTreeMap::new();
        for (name, value) in tag.attributes {
            let kept = match name.as_str() {
                "style" => {
                    let rules = css::declarations(&value);
                    self.reading.left_out |= rules.left_out;
                    self.reading.link_removed |= rules.held_address;
                    (!rules.text.is_empty()).then_some(rules.text)
                }
                name if TEXT_ATTRIBUTES.contains(&name) => Some(value),
                name if PLAIN_ATTRIBUTES.contains(&name) && is_plain(&value) => Some(value),
                _ => {
                    self.reading.left_out = true;
                    None
                }
            };
            if let Some(value) = kept {
                // The first of two with one name holds, as in a browser.
                attributes.entry(name).or_insert(value);
            }
        }
        if !VOID.contains(&tag.name.as_str()) {
            self.open.push(tag.name.clone());
        }
        self.reading.parts.push(AppPart::Open {
            tag: tag.name,
            attributes,
        });
    }

    fn close_last(&mut self) {
        self.end_text();
        if let Some(tag) = self.open.pop() {
            self.reading.parts.push(AppPart::Close { tag });
        }
    }

    fn end_text(&mut self) {
        if !self.text.is_empty() {
            let text = std::mem::take(&mut self.text);
            self.reading.parts.push(AppPart::Text { text });
        }
    }
}

/// What the element `name` holds, and what comes after it; the whole rest
/// when it never closes.
fn content<'a>(name: &str, html: &'a str) -> (&'a str, &'a str) {
    for (at, _) in html.match_indices("</") {
        let after = &html[at + 2..];
        let closes = after
            .get(..name.len())
            .is_some_and(|found| found.eq_ignore_ascii_case(name))
            && !after[name.len()..].starts_with(is_name_sign);
        if closes {
            let end = after.find('>').map_or(after.len(), |end| end + 1);
            return (&html[..at], &after[end..]);
        }
    }
    (html, "")
}

/// Reads a tag from its name to its `>`; `None` when anything in it is out
/// of the ordinary.
fn tag(html: &str) -> Option<(Tag, &str)> {
    let (name, mut rest) = name(html)?;
    let mut attributes = Vec::new();
    loop {
        let next = rest.trim_start();
        let is_apart = next.len() < rest.len();
        if let Some(after) = next.strip_prefix("/>").or_else(|| next.strip_prefix('>')) {
            return Some((Tag { name, attributes }, after));
        }
        let is_too_long = html.len() - next.len() > LONGEST_TAG;
        if !is_apart || is_too_long || attributes.len() == MOST_ATTRIBUTES {
            return None;
        }
        let (attribute, after) = self::name(next)?;
        let (value, after) = match after.trim_start().strip_prefix('=') {
            Some(value) => attribute_value(value.trim_start())?,
            None => ("", after),
        };
        attributes.push((attribute, decoded(value)));
        rest = after;
    }
}

fn attribute_value(html: &str) -> Option<(&str, &str)> {
    for quote in ['"', '\''] {
        if let Some(quoted) = html.strip_prefix(quote) {
            let end = within_a_tag(quoted).find(quote)?;
            return Some((&quoted[..end], &quoted[end + 1..]));
        }
    }
    let end = html.find(|sign: char| sign.is_whitespace() || sign == '>')?;
    let value = &html[..end];
    let is_clear = !value.is_empty() && !value.contains(['"', '\'', '<', '=', '`']);
    is_clear.then_some((value, &html[end..]))
}

/// A name in small letters, and what follows it.
fn name(html: &str) -> Option<(String, &str)> {
    let end = html.find(|sign| !is_name_sign(sign)).unwrap_or(html.len());
    let name = &html[..end];
    name.starts_with(|first: char| first.is_ascii_alphabetic())
        .then(|| (name.to_ascii_lowercase(), &html[end..]))
}

fn is_name_sign(sign: char) -> bool {
    sign.is_ascii_alphanumeric() || "-_:".contains(sign)
}

fn is_plain(value: &str) -> bool {
    value.len() <= LONGEST_PLAIN_VALUE
        && value
            .chars()
            .all(|sign| sign.is_ascii_alphanumeric() || " #%.,+-".contains(sign))
}

/// The beginning of `html`, as far as a tag may reach.
fn within_a_tag(html: &str) -> &str {
    let mut end = html.len().min(LONGEST_TAG);
    while !html.is_char_boundary(end) {
        end -= 1;
    }
    &html[..end]
}

/// The text as it is read, with its character references put in and without
/// control characters. A reference nobody knows stays as it is written.
fn decoded(text: &str) -> String {
    let mut plain = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(at) = rest.find('&') {
        plain.push_str(&rest[..at]);
        let reference = &rest[at + 1..];
        match referenced(reference) {
            Some((char, after)) => {
                plain.push(char);
                rest = after;
            }
            None => {
                plain.push('&');
                rest = reference;
            }
        }
    }
    plain.push_str(rest);
    plain.retain(|char| !char.is_control() || matches!(char, '\n' | '\t'));
    plain
}

fn referenced(text: &str) -> Option<(char, &str)> {
    if let Some(number) = text.strip_prefix('#') {
        let hex = number.strip_prefix(['x', 'X']);
        let (digits, radix) = hex.map_or((number, 10), |digits| (digits, 16));
        let end = digits
            .find(|sign: char| !sign.is_digit(radix))
            .unwrap_or(digits.len());
        let code = u32::from_str_radix(&digits[..end], radix).ok()?;
        let after = &digits[end..];
        return Some((
            char::from_u32(code).unwrap_or(char::REPLACEMENT_CHARACTER),
            after.strip_prefix(';').unwrap_or(after),
        ));
    }
    let end = text
        .char_indices()
        .take(LONGEST_REFERENCE)
        .find_map(|(at, sign)| (sign == ';').then_some(at))?;
    let (_, char) = NAMED.iter().find(|(name, _)| *name == &text[..end])?;
    Some((*char, &text[end + 1..]))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The parts written the way the window writes them, to be read at a
    /// glance.
    fn written(parts: &[AppPart]) -> String {
        let part = |part: &AppPart| match part {
            AppPart::Text { text } => text.replace('&', "&amp;").replace('<', "&lt;"),
            AppPart::Close { tag } => format!("</{tag}>"),
            AppPart::Open { tag, attributes } => {
                let attributes: String = attributes
                    .iter()
                    .map(|(name, value)| format!(" {name}=\"{}\"", value.replace('"', "&quot;")))
                    .collect();
                format!("<{tag}{attributes}>")
            }
        };
        parts.iter().map(part).collect()
    }

    fn cleaned(html: &str) -> String {
        written(&read(html).parts)
    }

    #[test]
    fn known_elements_and_attributes_come_through() {
        let html = concat!(
            r##"<table width="100%" class=liste><tr bgcolor='#ff0000'><td colspan=2>4 geçti<br>"##,
            r#"<progress value="3" max="8"></progress></td></tr></table>"#,
        );

        let reading = read(html);

        assert_eq!(
            written(&reading.parts),
            concat!(
                r##"<table class="liste" width="100%"><tr bgcolor="#ff0000"><td colspan="2">4 geçti<br>"##,
                r#"<progress max="8" value="3"></progress></td></tr></table>"#,
            )
        );
        assert!(!reading.left_out && !reading.link_removed);
    }

    #[test]
    fn page_around_the_content_is_no_loss() {
        let html = "<!doctype html><html><head><meta charset=utf-8><title>x</title></head><body><p>a</p></body></html>";

        let reading = read(html);

        assert_eq!(written(&reading.parts), "<p>a</p>");
        assert!(!reading.left_out);
    }

    #[test]
    fn element_that_is_not_listed_goes_and_its_text_stays() {
        for (html, left) in [
            (r#"<a href="https://dis.example">Aç</a>"#, "Aç"),
            (
                r#"<form action="/x"><input value=1><button>Gönder</button></form>"#,
                "Gönder",
            ),
            (
                r#"<img src="https://dis.example/x.png" onerror=alert(1)>a"#,
                "a",
            ),
            (r#"<link rel=stylesheet href="//dis.example/a.css">a"#, "a"),
            (r#"<base href="https://dis.example/">a"#, "a"),
            (r#"<embed src=x>a"#, "a"),
            ("<marquee>a</marquee>", "a"),
        ] {
            let reading = read(html);
            assert_eq!(written(&reading.parts), left, "{html}");
            assert!(reading.left_out, "{html}");
        }
    }

    #[test]
    fn element_that_runs_or_loads_goes_with_everything_in_it() {
        for html in [
            "<script>alert(1)</script>",
            "<SCRIPT src=//dis.example/x.js></SCRIPT >",
            "<script>'</scripty>'<b>x</b></script>",
            "<script>alert(1)",
            "<iframe srcdoc='<b>x</b>'><b>x</b></iframe>",
            "<object data=x><b>x</b></object>",
            "<svg><style><b>x</b></style><script>1</script></svg>",
            "<math><mtext>x</mtext></math>",
            "<noscript><b>x</b></noscript>",
            "<template><b>x</b></template>",
            "<textarea><b>x</b></textarea>",
            "<xmp><b>x</b></xmp>",
        ] {
            let reading = read(html);
            assert_eq!(reading.parts, [], "{html}");
            assert!(reading.left_out, "{html}");
        }
    }

    #[test]
    fn attribute_that_is_not_listed_goes() {
        for attribute in [
            "onclick=\"alert(1)\"",
            "OnMouseOver='alert(1)'",
            "href=\"javascript:alert(1)\"",
            "src=x",
            "background=\"https://dis.example/x.png\"",
            "accesskey=x",
            "autofocus",
            "tabindex=1",
            "popover",
            "is=x",
            "slot=x",
            "width=\"url(x)\"",
            "color=\"expression(1)\"",
        ] {
            let reading = read(&format!("<p {attribute}>a</p>"));
            assert_eq!(written(&reading.parts), "<p>a</p>", "{attribute}");
            assert!(reading.left_out, "{attribute}");
        }
    }

    /// Markup it is not sure of is shown, not guessed at.
    #[test]
    fn markup_out_of_the_ordinary_is_plain_text() {
        for html in [
            "a < b",
            "<",
            "</",
            "<3",
            "<p",
            "<p class=\"a>b",
            "<p class=\"a\"id=b>",
            "<p @click=x>",
            "<p a=b=c>",
            "<p a=`x`>",
            "<p/onclick=x>",
            "<!-- x",
            "<!x",
            "<\u{0}script>",
        ] {
            let parts = read(html).parts;
            assert!(
                matches!(parts.as_slice(), [AppPart::Text { text }] if text.starts_with('<') || text == "a < b"),
                "{html:?}: {parts:?}"
            );
        }
        assert_eq!(cleaned("<p <b>x</b>"), "&lt;p <b>x</b>");
    }

    /// Text that only looks like markup once it is decoded stays text.
    #[test]
    fn written_out_references_never_become_markup() {
        let parts = read("&lt;script&gt;&#60;b&#x3E;&#60b&bilinmeyen;&").parts;

        assert_eq!(
            parts,
            [AppPart::Text {
                text: "<script><b><b&bilinmeyen;&".to_owned()
            }]
        );
    }

    #[test]
    fn every_element_closes_in_order() {
        assert_eq!(cleaned("<div><b>a"), "<div><b>a</b></div>");
        assert_eq!(cleaned("<div><b>a</div>b</b>"), "<div><b>a</b></div>b");
        assert_eq!(cleaned("a</p></font></body>b"), "ab");
        assert_eq!(cleaned("<br></br><hr/>"), "<br><hr>");
    }

    #[test]
    fn elements_nested_too_deep_are_left_out_and_their_text_stays() {
        let deep = DEEPEST + 5;
        let html = format!("{}a", "<div>".repeat(deep));

        let reading = read(&html);

        let opened = reading
            .parts
            .iter()
            .filter(|part| matches!(part, AppPart::Open { .. }));
        assert_eq!(opened.count(), DEEPEST);
        assert!(reading.left_out && written(&reading.parts).contains('a'));
    }

    #[test]
    fn address_that_leads_out_is_noticed_wherever_it_is() {
        for html in [
            "<a href=https://dis.example>a</a>",
            "<a href='&#104;ttps://dis.example'>a</a>",
            "<area href=//dis.example>",
            "<form action=https://dis.example></form>",
            "<button formaction=https://dis.example>a</button>",
            "<img srcset='https://dis.example/x 2x'>",
            "<iframe src=https://dis.example></iframe>",
            "<meta http-equiv=refresh content='0; URL=https://dis.example'>",
            "<p style='background: url(https://dis.example/x)'>a</p>",
            "<style>p { background: url(https://dis.example/x) }</style>",
        ] {
            assert!(read(html).link_removed, "{html}");
        }
        for html in [
            "<a href='#ust'>a</a>",
            "<p title='https://dis.example'>a</p>",
            "https://dis.example",
        ] {
            assert!(!read(html).link_removed, "{html}");
        }
    }

    #[test]
    fn style_sheets_are_put_together_apart_from_the_parts() {
        let reading = read(
            "<style>b { color: red }</style><b>a</b><STYLE>i { position: fixed; opacity: 1 }</STYLE>",
        );

        assert_eq!(reading.style, "b { color: red }\ni { opacity: 1 }\n");
        assert_eq!(written(&reading.parts), "<b>a</b>");
        assert!(reading.left_out);
    }

    /// Whatever stands between its halves and is not shown does not part it.
    #[test]
    fn text_parted_by_something_left_out_is_one_text() {
        for html in [
            "ab<!-- x -->cd",
            "ab<a>cd</a>",
            "ab<script>x</script>cd",
            "a&#98;cd",
        ] {
            assert_eq!(
                read(html).parts,
                [AppPart::Text {
                    text: "abcd".to_owned()
                }],
                "{html}"
            );
        }
    }

    /// The most a page may hold, of the kinds that make a reader start over
    /// again and again.
    #[test]
    fn page_made_to_take_long_is_read_in_good_time() {
        let started = std::time::Instant::now();
        for piece in [
            "<",
            "<!--",
            "<!",
            "<p a=\"",
            "<p a a a a a a",
            "</",
            "<script",
            "&#",
            "<style>/*",
        ] {
            read(&piece.repeat(128 * 1024 / piece.len()));
        }
        assert!(started.elapsed().as_secs() < 5, "{:?}", started.elapsed());
    }
}
