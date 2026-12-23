//! Reads style rules down to the properties, values and functions listed
//! here. What is not listed is left out, never repaired.

use super::address::is_outside;

const PROPERTIES: &[&str] = &[
    "accent-color",
    "align-content",
    "align-items",
    "align-self",
    "background",
    "background-color",
    "border",
    "border-bottom",
    "border-bottom-color",
    "border-collapse",
    "border-color",
    "border-left",
    "border-left-color",
    "border-radius",
    "border-right",
    "border-right-color",
    "border-spacing",
    "border-style",
    "border-top",
    "border-top-color",
    "border-width",
    "box-shadow",
    "box-sizing",
    "color",
    "column-gap",
    "display",
    "flex",
    "flex-basis",
    "flex-direction",
    "flex-flow",
    "flex-grow",
    "flex-shrink",
    "flex-wrap",
    "font",
    "font-family",
    "font-size",
    "font-style",
    "font-variant-numeric",
    "font-weight",
    "gap",
    "grid-auto-flow",
    "grid-column",
    "grid-row",
    "grid-template-columns",
    "grid-template-rows",
    "height",
    "justify-content",
    "justify-items",
    "justify-self",
    "letter-spacing",
    "line-height",
    "list-style",
    "list-style-type",
    "margin",
    "margin-bottom",
    "margin-left",
    "margin-right",
    "margin-top",
    "max-height",
    "max-width",
    "min-height",
    "min-width",
    "opacity",
    "order",
    "overflow",
    "overflow-wrap",
    "overflow-x",
    "overflow-y",
    "padding",
    "padding-bottom",
    "padding-left",
    "padding-right",
    "padding-top",
    "place-items",
    "row-gap",
    "table-layout",
    "text-align",
    "text-decoration",
    "text-overflow",
    "text-transform",
    "vertical-align",
    "white-space",
    "width",
    "word-break",
];
/// None of them fetches anything.
const FUNCTIONS: &[&str] = &[
    "calc",
    "clamp",
    "color-mix",
    "hsl",
    "hsla",
    "linear-gradient",
    "max",
    "min",
    "minmax",
    "radial-gradient",
    "repeat",
    "rgb",
    "rgba",
    "var",
];
const VALUE_SIGNS: &str = " #%.,()+-*/_!";
const SELECTOR_SIGNS: &str = " _-.#*:>+~,()";
/// In bytes, for one value and one selector.
const LONGEST: usize = 300;

#[derive(Debug, Default, PartialEq, Eq)]
pub(super) struct Rules {
    pub text: String,
    /// Some of it is not in `text`.
    pub left_out: bool,
    /// An address outside the page was among that.
    pub held_address: bool,
}

/// What is left of a style sheet.
pub(super) fn sheet(css: &str) -> Rules {
    let css = without_comments(css);
    let mut rules = Rules {
        held_address: holds_address(&css),
        ..Rules::default()
    };
    let mut rest = css.trim_start();
    while !rest.is_empty() {
        let body = rest.find('{');
        let end = rest.find(';');
        // `@import "…";` ends without a block.
        if rest.starts_with('@') && end.is_some_and(|end| body.is_none_or(|body| end < body)) {
            rules.left_out = true;
            rest = rest[end.expect("just found") + 1..].trim_start();
            continue;
        }
        let Some(body) = body else {
            rules.left_out = true;
            break;
        };
        let (block, after) = block(&rest[body + 1..]);
        let selector = rest[..body].trim();
        if is_selector(selector) && !block.contains('{') {
            let kept = declarations(block);
            rules.left_out |= kept.left_out;
            if !kept.text.is_empty() {
                rules
                    .text
                    .push_str(&format!("{selector} {{ {} }}\n", kept.text));
            }
        } else {
            rules.left_out = true;
        }
        rest = after.trim_start();
    }
    rules
}

/// What is left of the declarations between two braces or in an attribute.
pub(super) fn declarations(css: &str) -> Rules {
    let css = without_comments(css);
    let mut rules = Rules {
        held_address: holds_address(&css),
        ..Rules::default()
    };
    let mut kept = Vec::new();
    for declaration in css.split(';').map(str::trim) {
        if declaration.is_empty() {
            continue;
        }
        let known = declaration.split_once(':').and_then(|(name, value)| {
            let (name, value) = (name.trim().to_ascii_lowercase(), value.trim());
            (PROPERTIES.contains(&name.as_str()) && is_value(value))
                .then(|| format!("{name}: {value}"))
        });
        match known {
            Some(known) => kept.push(known),
            None => rules.left_out = true,
        }
    }
    rules.text = kept.join("; ");
    rules
}

/// Up to the brace that closes the block, and what comes after it.
fn block(css: &str) -> (&str, &str) {
    let mut depth = 1;
    for (at, sign) in css.char_indices() {
        match sign {
            '{' => depth += 1,
            '}' => depth -= 1,
            _ => {}
        }
        if depth == 0 {
            return (&css[..at], &css[at + 1..]);
        }
    }
    (css, "")
}

/// A comment that never ends takes the rest with it, as in a browser.
fn without_comments(css: &str) -> String {
    let mut kept = String::new();
    let mut rest = css;
    while let Some(start) = rest.find("/*") {
        kept.push_str(&rest[..start]);
        kept.push(' ');
        rest = match rest[start + 2..].split_once("*/") {
            Some((_, after)) => after,
            None => "",
        };
    }
    kept.push_str(rest);
    kept
}

fn is_selector(text: &str) -> bool {
    let is_known = |sign: char| {
        sign.is_ascii_alphanumeric() || sign.is_ascii_whitespace() || SELECTOR_SIGNS.contains(sign)
    };
    (1..=LONGEST).contains(&text.len()) && text.chars().all(is_known)
}

/// Letters, digits and a few signs, with no function but a known one. An
/// escape or a quote is none of them, so nothing can be spelled around.
fn is_value(text: &str) -> bool {
    let is_known = |sign: char| {
        sign.is_ascii_alphanumeric() || sign.is_ascii_whitespace() || VALUE_SIGNS.contains(sign)
    };
    (1..=LONGEST).contains(&text.len())
        && text.chars().all(is_known)
        && text.match_indices('(').all(|(at, _)| {
            let before = &text[..at];
            let name = before
                .rfind(|sign: char| !sign.is_ascii_alphanumeric() && sign != '-')
                .map_or(before, |sign| &before[sign + 1..]);
            // A bare bracket groups a sum inside `calc`.
            name.is_empty() || FUNCTIONS.contains(&name.to_ascii_lowercase().as_str())
        })
}

fn holds_address(css: &str) -> bool {
    let lower = css.to_ascii_lowercase();
    ["url(", "@import"].iter().any(|before| {
        lower.match_indices(before).any(|(at, _)| {
            let address = lower[at + before.len()..].trim_start();
            is_outside(address.trim_start_matches(['"', '\'']))
        })
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn known_rules_stay_as_they_were_written() {
        let css = ".satir, td > b { color: var(--phoenix-fg); width: calc(100% - (2 * 4px)) }";

        let rules = sheet(css);

        assert_eq!(
            rules.text,
            ".satir, td > b { color: var(--phoenix-fg); width: calc(100% - (2 * 4px)) }\n"
        );
        assert!(!rules.left_out && !rules.held_address);
    }

    #[test]
    fn anything_that_could_fetch_is_left_out_and_noticed() {
        for css in [
            "a { background: url(https://dis.example/x.png) }",
            "a { background: URL( 'https://dis.example/x.png' ) }",
            "a { background: url(//dis.example/x) }",
            "@import url(https://dis.example/a.css); a { x: y }",
            "@import 'https://dis.example/a.css'; a { x: y }",
            "@font-face { font-family: x; src: url(https://dis.example/f) }",
            "@media screen { a { background: url(https://dis.example/x) } }",
        ] {
            let rules = sheet(css);
            assert_eq!(rules.text, "", "{css}");
            assert!(rules.left_out && rules.held_address, "{css}");
        }
    }

    /// Ways to write a function so that a list of bad words misses it.
    #[test]
    fn unknown_functions_escapes_and_quotes_are_left_out() {
        for value in [
            r"u\72l(x)",
            r"\75 rl(x)",
            "image-set(x 1x)",
            "image(x)",
            "src(x)",
            "expression(alert(1))",
            "env(x)",
            "attr(title)",
            "u/**/rl(x)",
            "'</style><b>'",
            "red}</style>",
            "a:b",
        ] {
            let rules = declarations(&format!("color: {value}; opacity: 1"));
            assert_eq!(rules.text, "opacity: 1", "{value}");
            assert!(rules.left_out, "{value}");
        }
    }

    #[test]
    fn properties_that_are_not_on_the_list_are_left_out() {
        for name in ["position", "behavior", "-moz-binding", "content", "--x", ""] {
            let rules = declarations(&format!("{name}: red"));
            assert_eq!(rules.text, "", "{name}");
            assert!(rules.left_out, "{name}");
        }
    }

    #[test]
    fn sheet_that_is_cut_short_or_nested_ends_without_the_broken_part() {
        assert_eq!(sheet("a { color: red").text, "a { color: red }\n");
        assert_eq!(sheet("a { color: red } b").text, "a { color: red }\n");
        assert_eq!(
            sheet("a { b { color: red } } i { color: red }").text,
            "i { color: red }\n"
        );
        assert_eq!(sheet("/* a { color: red }").text, "");
        assert_eq!(sheet("a[href^=x] { color: red }").text, "");
        assert_eq!(sheet("}}} a { color: red }").text, "");
        assert_eq!(sheet(";;@;@x").text, "");
    }
}
