//! Hides secret-shaped text before it reaches the event log, the journal or
//! a client.

use regex::{Captures, Regex};
use serde_json::Value;
use std::borrow::Cow;
use std::sync::LazyLock;

/// As in the pattern of an assigned one.
const SHORTEST_SECRET: usize = 6;

/// What a masked secret is replaced with. Language-neutral on purpose.
pub const MASK: &str = "••••••••";

/// Where a token may begin: at the start of a word, or right after a line
/// break written as `\n`, whose letter would count as part of the word.
const WORD_START: &str = r"\\(?:[nrt]|u[0-9A-Fa-f]{4})|\b";

/// Private key blocks, including the lines between the markers,
/// or those that follow where the rest was cut off.
const PRIVATE_KEY_PATTERN: &str = concat!(
    r"-----BEGIN [A-Z ]*PRIVATE KEY-----",
    r"(?:[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----|(?:(?:\s|\\[nr])*[A-Za-z0-9+/=]{16,})+)",
);

/// Token formats that are secrets wherever they appear.
const TOKEN_PATTERNS: &[&str] = &[
    // Anthropic and OpenAI API keys.
    r"sk-[A-Za-z0-9_-]{20,}",
    // GitHub tokens.
    r"gh[pousr]_[A-Za-z0-9]{30,}",
    r"github_pat_[A-Za-z0-9_]{22,}",
    // AWS access key ids.
    r"AKIA[0-9A-Z]{16}\b",
    // Slack tokens.
    r"xox[abprs]-[A-Za-z0-9-]{10,}",
    // Google API keys.
    r"AIza[0-9A-Za-z_-]{35}",
    // Keys of Phoenix's own local API.
    r"phx_[a-z]+_[A-Za-z0-9]{40,}",
    // Stripe.
    r"[rs]k_(?:live|test)_[A-Za-z0-9]{10,}",
    // Hugging Face, Groq, xAI and NVIDIA.
    r"hf_[A-Za-z0-9]{30,}",
    r"gsk_[A-Za-z0-9]{40,}",
    r"xai-[A-Za-z0-9]{40,}",
    r"nvapi-[A-Za-z0-9_-]{40,}",
    // JSON Web Tokens.
    r"eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}",
];

/// Bots of Telegram, whose addresses hold the token right after "bot". Not
/// among the others: all of those begin with fixed letters, which are found
/// many times faster than a digit.
const BOT_PATTERN: &str = r"(?:bot)?[0-9]{8,10}:AA[A-Za-z0-9_-]{33}";

/// `Authorization: Bearer <token>`; the scheme stays, the token goes.
const BEARER_PATTERN: &str = r"bearer\s+)[A-Za-z0-9._~+/-]{20,}=*";

/// `Authorization: Basic <name and password in base64>`. Only after the
/// header's name, as "basic" is also an ordinary word.
const BASIC_PATTERN: &str = r#"authorization["']?\s*[:=]\s*["']?basic\s+)[A-Za-z0-9+/_-]{4,}=*"#;

/// `scheme://name:password@host`; only the password goes.
const ADDRESS_PATTERN: &str = r#"(?i)([a-z][a-z0-9+.-]*://[^\s/:@"'<>]*:)[^\s/"'<>]+(?P<after>@)"#;

/// `Cookie: name=value; ...`, which may log anybody in; all of them go.
const COOKIE_PATTERN: &str = r#"cookie\\*["']?\s*:\s*\\*["']?)[^\s=;:"'\\]+=[^"'\r\n\\]+"#;

/// The ends of names whose value is a secret.
const SECRET_NAME: &str = concat!(
    r"(?:api[_-]?key|secret(?:[_-]?(?:access[_-]?)?key)?|token|password|passwd",
    r"|parola|şifre|sifre)",
);

/// `name = value` where the name ends in a word that says the value is a
/// secret (`API_KEY`, `client_secret`, `db_parola`). The name and the
/// separator stay readable; only the value is hidden. Names that merely
/// contain such a word (`max_tokens`, `tokenizer`) are left alone. JSON inside
/// of other text has a backslash before each of its quotes.
const ASSIGNED_VALUE: &str = concat!(
    r#"\\*["']?\s*[:=]\s*)("#,
    r#""(?:[^"\\\n]|\\.){6,}"|"[^"\n]{6,}"|'[^'\n]{6,}'"#,
    r#"|\\+"[^"\n]{6,}\\"|[^\s"',;]{6,})"#,
);

/// Card numbers as they are written: together or in the groups of the card.
/// Whether it is one is told by its digits.
const CARD_PATTERN: &str = concat!(
    r"\b(?:(?:[2-6][0-9]{3}|9792)(?:[0-9]{12}|(?: [0-9]{4}){3}|(?:-[0-9]{4}){3})",
    r"|3[47][0-9]{2}(?:[0-9]{11}| [0-9]{6} [0-9]{5}|-[0-9]{6}-[0-9]{5}))\b",
);

static TOKENS: LazyLock<Regex> = LazyLock::new(|| {
    let tokens = TOKEN_PATTERNS.join("|");
    Regex::new(&format!("({WORD_START})(?:{tokens})|{PRIVATE_KEY_PATTERN}"))
        .expect("token patterns compile")
});
static BOT: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(&format!("({WORD_START}){BOT_PATTERN}")).expect("bot pattern compiles")
});
static BEARER: LazyLock<Regex> = LazyLock::new(|| after_word_start(BEARER_PATTERN));
static BASIC: LazyLock<Regex> = LazyLock::new(|| after_word_start(BASIC_PATTERN));
static COOKIE: LazyLock<Regex> = LazyLock::new(|| after_word_start(COOKIE_PATTERN));
static ADDRESS: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(ADDRESS_PATTERN).expect("address pattern compiles"));
static ASSIGNMENT: LazyLock<Regex> = LazyLock::new(|| {
    let assignment = format!(r"(?i)\b([A-Za-z0-9_-]*{SECRET_NAME}{ASSIGNED_VALUE}");
    Regex::new(&assignment).expect("assignment pattern compiles")
});
static NAME: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(&format!(r"(?i)^[A-Za-z0-9_-]*{SECRET_NAME}$")).expect("name pattern compiles")
});
static CARD: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(CARD_PATTERN).expect("card pattern compiles"));

/// In the order they are applied.
fn patterns() -> [&'static Regex; 8] {
    [
        &TOKENS,
        &BOT,
        &BEARER,
        &BASIC,
        &ADDRESS,
        &COOKIE,
        &ASSIGNMENT,
        &CARD,
    ]
}

/// Whether what a pattern found is a secret by more than its shape.
fn is_meant(pattern: &Regex, found: &Captures, text: &str) -> bool {
    let is_card_there = || {
        let whole = found.get(0).expect("a match has a place");
        is_card(text, whole.start(), whole.end())
    };
    !std::ptr::eq(pattern, &*CARD) || is_card_there()
}

/// Whether the digits there add up as those of a card do, and are no part of
/// another number or name, nor a number of JSON, which would be none after.
fn is_card(text: &str, start: usize, end: usize) -> bool {
    if text[..start].ends_with(['.', ',', '-', ':', '[']) {
        return false;
    }
    let digits = text[start..end]
        .chars()
        .rev()
        .filter_map(|sign| sign.to_digit(10));
    let sum: u32 = digits
        .enumerate()
        .map(|(at, digit)| match (at % 2, digit * 2) {
            (0, _) => digit,
            (_, doubled) if doubled > 9 => doubled - 9,
            (_, doubled) => doubled,
        })
        .sum();
    sum.is_multiple_of(10)
}

/// `rest` closes the group of what stays readable, which opens here.
fn after_word_start(rest: &str) -> Regex {
    Regex::new(&format!("(?i)((?:{WORD_START}){rest}")).expect("header patterns compile")
}

/// Returns `text` with every secret-shaped part replaced by [`MASK`].
pub fn mask_secrets(text: &str) -> Cow<'_, str> {
    let mut masked = Cow::Borrowed(text);
    for pattern in patterns() {
        masked = replace_owned(masked, pattern);
    }
    masked
}

/// Where the first secret-shaped part of `text` begins, in bytes; `None`
/// exactly when [`mask_secrets`] would leave the text as it is.
pub fn first_secret(text: &str) -> Option<usize> {
    // Their first group is what stays readable before the secret; a private
    // key block and a card have nothing before them.
    patterns()
        .into_iter()
        .filter_map(|pattern| {
            let mut all = pattern.captures_iter(text);
            let found = all.find(|found| is_meant(pattern, found, text))?;
            let readable = found.get(1).map(|group| group.end());
            readable.or_else(|| found.get(0).map(|whole| whole.start()))
        })
        .min()
}

/// Whether a secret is still readable in `text`. Unlike [`first_secret`] it
/// takes text that went through the mask for what it is: `password: ••••••••`
/// looks like an assigned secret itself.
pub fn holds_secret(text: &str) -> bool {
    patterns().into_iter().any(|pattern| {
        pattern.captures_iter(text).any(|found| {
            let readable = found.get(1).map_or(0, |group| group.len());
            is_meant(pattern, &found, text) && !is_masked(&found[0][readable..])
        })
    })
}

fn is_masked(value: &str) -> bool {
    value
        .trim_start_matches(['\\', '"', '\''])
        .starts_with(MASK)
}

/// Whether the name of a field alone says that its text is a secret. A short
/// one is no more taken for one here than after `=`.
fn is_named_secret(name: &str, value: &Value) -> bool {
    value
        .as_str()
        .is_some_and(|text| text.chars().count() >= SHORTEST_SECRET && !is_masked(text))
        && NAME.is_match(name)
}

/// The same for every string inside a JSON value, object keys included.
pub fn json_holds_secret(value: &Value) -> bool {
    match value {
        Value::String(text) => holds_secret(text),
        Value::Array(items) => items.iter().any(json_holds_secret),
        Value::Object(fields) => fields.iter().any(|(key, field)| {
            holds_secret(key) || is_named_secret(key, field) || json_holds_secret(field)
        }),
        Value::Null | Value::Bool(_) | Value::Number(_) => false,
    }
}

/// Masks every string inside a JSON value, object keys included.
pub fn mask_json(value: &mut Value) {
    match value {
        Value::String(text) => {
            if let Cow::Owned(masked) = mask_secrets(text) {
                *text = masked;
            }
        }
        Value::Array(items) => items.iter_mut().for_each(mask_json),
        Value::Object(fields) => {
            let masked_fields = std::mem::take(fields)
                .into_iter()
                .map(|(key, mut field)| {
                    if is_named_secret(&key, &field) {
                        field = Value::String(MASK.to_owned());
                    } else {
                        mask_json(&mut field);
                    }
                    (mask_secrets(&key).into_owned(), field)
                })
                .collect();
            *fields = masked_fields;
        }
        Value::Null | Value::Bool(_) | Value::Number(_) => {}
    }
}

fn replace_owned<'t>(text: Cow<'t, str>, pattern: &Regex) -> Cow<'t, str> {
    let mut is_changed = false;
    let masked = pattern.replace_all(&text, |found: &Captures| {
        if !is_meant(pattern, found, &text) {
            return found[0].to_owned();
        }
        is_changed = true;
        let before = found.get(1).map_or("", |group| group.as_str());
        let after = found.name("after").map_or("", |group| group.as_str());
        format!("{before}{MASK}{after}")
    });
    match masked {
        Cow::Owned(masked) if is_changed => Cow::Owned(masked),
        _ => text,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    /// Secret-shaped samples; none of them is a real credential.
    const SECRET_SAMPLES: &[&str] = &[
        "sk-ant-api03-AbCdEfGhIjKlMnOpQrStUvWxYz0123456789",
        "sk-proj-AbCdEfGhIjKlMnOpQrStUvWxYz0123456789",
        "ghp_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789",
        "github_pat_11ABCDEFG0AbCdEfGhIjKl_MnOpQrStUvWxYz",
        "AKIAIOSFODNN7EXAMPLE",
        "xoxb-123456789012-AbCdEfGhIjKl",
        "AIzaSyA1234567890abcdefghijklmnopqrstuv",
        "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.c2lnbmF0dXJlLXBhcnQ",
        "phx_read_0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
        "hf_AbCdEfGhIjKlMnOpQrStUvWxYzAbCdEfGh",
        "gsk_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789AbCdEfGhIjKlMnOp",
        "xai-AbCdEfGhIjKlMnOpQrStUvWxYz0123456789AbCdEfGh",
        "nvapi-AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-AbCdEfGh",
        "123456789:AAEhBOweik9ai2o01abcdefghijklmnopqr",
        "bot123456789:AAEhBOweik9ai2o01abcdefghijklmnopqr",
        // The numbers the card companies give for tests.
        "4111111111111111",
        "5555 5555 5555 4444",
        "3782-822463-10005",
    ];

    #[test]
    fn every_known_token_format_is_masked() {
        for secret in SECRET_SAMPLES {
            let text = format!("önce {secret} sonra");
            assert_eq!(
                mask_secrets(&text),
                format!("önce {MASK} sonra"),
                "{secret}"
            );
        }
    }

    /// Text that holds other text as code writes it, such as a file of JSON.
    #[test]
    fn secret_right_after_an_escaped_line_break_is_masked_too() {
        let key = format!("sk-{}", "a1".repeat(12));
        for escape in ["\\n", "\\r\\n", "\\t", "\\u000a"] {
            for (secret, readable) in [
                (key.clone(), ""),
                (format!("AKIA{}", "A1".repeat(8)), ""),
                (format!("Bearer {}", "b2".repeat(12)), "Bearer "),
                (
                    format!("Authorization: Basic {}", "c3".repeat(6)),
                    "Authorization: Basic ",
                ),
            ] {
                let text = format!("ilk satır{escape}{secret}");

                assert_eq!(
                    mask_secrets(&text),
                    format!("ilk satır{escape}{readable}{MASK}"),
                    "{text}"
                );
                let begins = "ilk satır".len() + escape.len() + readable.len();
                assert_eq!(first_secret(&text), Some(begins), "{text}");
            }
        }
        // A backslash alone is a folder's, and so is what follows it.
        let path = r"C:\new\task-list";
        assert_eq!(mask_secrets(path), path);
    }

    #[test]
    fn first_secret_is_told_by_where_it_begins() {
        for secret in SECRET_SAMPLES {
            let text = format!("önce {secret} sonra {secret}");
            assert_eq!(first_secret(&text), Some("önce ".len()), "{secret}");
        }
        for (text, before) in [
            ("a\nparola:\n  hunter2hunter2", "a\nparola:\n  "),
            (
                "Authorization: Bearer abcdefghijklmnopqrstuvwxyz012345",
                "Authorization: Bearer ",
            ),
            ("Authorization: Basic YWQ6cGFyb2xh", "Authorization: Basic "),
        ] {
            assert_eq!(first_secret(text), Some(before.len()), "{text}");
        }
        assert_eq!(first_secret("password reset page"), None);
    }

    #[test]
    fn private_key_block_is_masked_as_a_whole() {
        let text = "a\n-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaA==\nAAAA\n-----END OPENSSH PRIVATE KEY-----\nz";
        assert_eq!(mask_secrets(text), format!("a\n{MASK}\nz"));
    }

    #[test]
    fn private_key_whose_end_was_cut_off_is_masked_as_far_as_it_goes() {
        let line = "b3BlbnNzaC1rZXktdjEAAAAA";
        for between in ["\n", "\\n"] {
            let text = format!("a -----BEGIN PRIVATE KEY-----{between}{line}{between}{line}");
            assert_eq!(mask_secrets(&text), format!("a {MASK}"));
        }
        // Only named, as in a text about them.
        let text = "It begins with -----BEGIN PRIVATE KEY----- and so on.";
        assert_eq!(mask_secrets(text), text);
    }

    /// Put together here, so that no tool takes this file for one with a key.
    #[test]
    fn key_of_stripe_is_masked() {
        for start in ["sk_live_", "sk_test_", "rk_live_"] {
            let text = format!("önce {start}{} sonra", "a1B2".repeat(6));
            assert_eq!(mask_secrets(&text), format!("önce {MASK} sonra"));
        }
    }

    #[test]
    fn password_in_an_address_is_masked_and_the_rest_stays() {
        for (text, expected) in [
            (
                "postgres://ali:hunter2@localhost:5432/db",
                format!("postgres://ali:{MASK}@localhost:5432/db"),
            ),
            (
                "git clone https://x:a@b@example.com/a.git",
                format!("git clone https://x:{MASK}@example.com/a.git"),
            ),
            ("redis://:gizli@redis", format!("redis://:{MASK}@redis")),
        ] {
            assert_eq!(mask_secrets(text), expected);
            assert!(holds_secret(text) && !holds_secret(&expected), "{text}");
            assert_eq!(mask_secrets(&expected), expected);
        }
        for text in [
            "http://localhost:1420/@fs/a.ts",
            "https://example.com:8080/@ali",
            "https://www.npmjs.com/package/@types/node",
        ] {
            assert_eq!(mask_secrets(text), text);
            assert_eq!(first_secret(text), None);
        }
    }

    #[test]
    fn cookies_are_masked_and_the_header_stays() {
        for (text, expected) in [
            (
                "curl -H 'Cookie: oturum=abc; dil=tr' x",
                format!("curl -H 'Cookie: {MASK}' x"),
            ),
            (
                "Set-Cookie: sid=1; HttpOnly\nServer: a",
                format!("Set-Cookie: {MASK}\nServer: a"),
            ),
            (
                r#"{\"cookie\": \"sid=abc\"}"#,
                format!(r#"{{\"cookie\": \"{MASK}\"}}"#),
            ),
        ] {
            assert_eq!(mask_secrets(text), expected);
        }
        let text = "cookie: a small file, cookie = read(name)";
        assert_eq!(mask_secrets(text), text);
    }

    #[test]
    fn number_is_a_card_only_when_it_adds_up_and_stands_alone() {
        for text in [
            "4111111111111112",
            "0.4111111111111111",
            "41111111111111110000",
            "1735200000000000",
            "4111 1111-1111 1111",
            "id-4111111111111111",
            r#"{"a":4111111111111111,"b":[4111111111111111]}"#,
        ] {
            assert!(matches!(mask_secrets(text), Cow::Borrowed(_)), "{text}");
            assert!(!holds_secret(text), "{text}");
            assert_eq!(first_secret(text), None, "{text}");
        }
        // One that is none does not hide the one after it.
        let text = "4111111111111112 4111111111111111";
        assert_eq!(mask_secrets(text), format!("4111111111111112 {MASK}"));
        assert_eq!(first_secret(text), Some(17));
    }

    #[test]
    fn bearer_token_is_masked_and_the_scheme_stays() {
        let masked = mask_secrets("Authorization: Bearer abcdefghijklmnopqrstuvwxyz012345");
        assert_eq!(masked, format!("Authorization: Bearer {MASK}"));
    }

    #[test]
    fn basic_credentials_are_masked_and_the_scheme_stays() {
        for (text, expected) in [
            (
                "> Authorization: Basic YWQ6cGFyb2xh",
                format!("> Authorization: Basic {MASK}"),
            ),
            (
                "authorization=basic YTpi",
                format!("authorization=basic {MASK}"),
            ),
            (
                r#"{"Authorization": "Basic YWQ6cGFyb2xhMQ=="}"#,
                format!(r#"{{"Authorization": "Basic {MASK}"}}"#),
            ),
        ] {
            assert_eq!(mask_secrets(text), expected, "{text}");
        }
        assert_eq!(
            mask_secrets("a basic understanding"),
            "a basic understanding"
        );
    }

    #[test]
    fn assigned_secret_is_masked_and_its_name_stays() {
        let cases = [
            ("API_KEY=hunter2hunter2", format!("API_KEY={MASK}")),
            ("password: \"correct horse\"", format!("password: {MASK}")),
            ("db_parola = 'çok gizli'", format!("db_parola = {MASK}")),
            (
                "{\"client_secret\": \"abc123def\"}",
                format!("{{\"client_secret\": {MASK}}}"),
            ),
            // The backslash before the last quote goes with the value.
            (
                r#"{\"password\": \"hunter2hunter2\", \"a\": 1}"#,
                format!(r#"{{\"password\": {MASK}, \"a\": 1}}"#),
            ),
            (
                r#"password: "bir\"iki uc dort" b"#,
                format!("password: {MASK} b"),
            ),
            (
                "AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG",
                format!("AWS_SECRET_ACCESS_KEY={MASK}"),
            ),
        ];
        for (text, expected) in cases {
            assert_eq!(mask_secrets(text), expected, "{text}");
        }
    }

    /// The settings are masked as the text they are kept as.
    #[test]
    fn json_with_a_quoted_secret_in_a_string_is_still_json() {
        for text in [
            r#"token = "hunter2hunter2" son"#,
            r#"token = "hunter2hunter2"#,
            "Cookie: a=b; c=d",
            "postgres://ali:hunter2@localhost",
            "4111111111111111",
        ] {
            let saved = json!([{ "text": text }]).to_string();
            let read: Result<Value, _> = serde_json::from_str(&mask_secrets(&saved));
            assert!(read.is_ok(), "{}", mask_secrets(&saved));
        }
    }

    #[test]
    fn ordinary_text_is_returned_untouched() {
        let texts = [
            "pytest tests/test_geri_tusu.py -q",
            "The token bucket refills every second.",
            "password reset page",
            "commit 098fb37a1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f",
            "max_tokens=128000",
            "tokenizer = AutoTokenizer.from_pretrained(name)",
        ];
        for text in texts {
            assert!(matches!(mask_secrets(text), Cow::Borrowed(_)), "{text}");
        }
    }

    #[test]
    fn a_secret_is_seen_until_it_is_masked_and_not_after() {
        let private_key =
            "-----BEGIN OPENSSH PRIVATE KEY-----\nAAAA\n-----END OPENSSH PRIVATE KEY-----";
        let samples = SECRET_SAMPLES.iter().copied().chain([
            private_key,
            "Authorization: Bearer abcdefghijklmnopqrstuvwxyz012345",
            "Authorization: Basic YWQ6cGFyb2xh",
            "API_KEY=hunter2hunter2",
            "password: \"correct horse\"",
            "db_parola = 'çok gizli'",
            // The mask takes the brace for a part of the value the second
            // time, so masking again would change it.
            "{\"client_secret\": \"abc123def\"}",
            "TOKEN=abcdef123456 password=hunter2hunter2",
        ]);
        for sample in samples {
            assert!(holds_secret(sample), "{sample}");
            assert!(!holds_secret(&mask_secrets(sample)), "{sample}");
        }
        assert!(holds_secret(&format!(
            "a_token={MASK} b_token=hunter2hunter2"
        )));
        assert!(!holds_secret("password reset page"));
    }

    #[test]
    fn secret_is_seen_in_a_key_and_at_any_depth_of_json() {
        let secret = "TOKEN=abcdef123456";
        for value in [
            json!([{ "env": secret }]),
            json!({ secret: 1 }),
            json!([{ "db_password": "hunter2" }]),
        ] {
            assert!(json_holds_secret(&value), "{value}");
            let mut masked = value;
            mask_json(&mut masked);
            assert!(!json_holds_secret(&masked), "{masked}");
        }
        for value in [
            json!({ "password": "kısa" }),
            json!({ "password": null, "max_tokens": "hunter2" }),
        ] {
            assert!(!json_holds_secret(&value), "{value}");
            let mut masked = value.clone();
            mask_json(&mut masked);
            assert_eq!(masked, value);
        }
    }

    #[test]
    fn json_strings_are_masked_at_any_depth() {
        let mut value = json!({
            "command": "curl -H 'Authorization: Bearer abcdefghijklmnopqrstuvwxyz012345'",
            "nested": [{"env": "TOKEN=abcdef123456"}, 7, null],
            "api_key": "hunter2",
        });
        mask_json(&mut value);
        assert_eq!(
            value,
            json!({
                "command": format!("curl -H 'Authorization: Bearer {MASK}'"),
                "nested": [{"env": format!("TOKEN={MASK}")}, 7, null],
                "api_key": MASK,
            })
        );
    }
}
